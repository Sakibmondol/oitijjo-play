import { createClient } from 'npm:@supabase/supabase-js@2';
import { AwsClient } from 'npm:aws4fetch@1.0.20';
import { z } from 'npm:zod@3.25.76';
import {allowsB2Upload} from './b2-rules.ts';

export class B2Error extends Error { constructor(message: string, public status = 400) { super(message); } }
export const uuid = z.string().uuid();
export const bucketSchema = z.object({
  id: uuid.optional(), storageName: z.string().trim().min(1).max(160), bucketName: z.string().regex(/^[a-zA-Z0-9-]{6,63}$/),
  bucketId: z.string().regex(/^[a-zA-Z0-9]{6,100}$/), region: z.string().regex(/^[a-z]{2}-[a-z]+-\d{3}$/),
  endpointUrl: z.string().url().max(255), cdnUrl: z.union([z.literal(''), z.string().url().max(2048)]).default(''),
  keyId: z.string().min(1).max(200).optional(), applicationKey: z.string().min(1).max(500).optional(),
  priority: z.number().int().min(-10000).max(10000).default(0), isEnabled: z.boolean().default(true),
  capacityBytes: z.number().int().positive().nullable().default(null), warningBytes: z.number().int().positive().nullable().default(null),
});
export function validateEndpoint(endpoint: string, region: string) {
  const u = new URL(endpoint);
  if (u.protocol !== 'https:' || u.hostname !== `s3.${region}.backblazeb2.com` || u.port || u.username || u.password || u.search || u.hash || !['','/'].includes(u.pathname)) throw new B2Error('সঠিক Backblaze S3 endpoint ও region দিন।');
}
export function server() {
  const url = Deno.env.get('SUPABASE_URL'); const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new B2Error('স্টোরেজ সেবা প্রস্তুত নয়।',503);
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function authenticated(request: Request, admin = false) {
  const db = server(); const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i,'');
  if (!token) throw new B2Error('আগে লগইন করুন।',401);
  const {data:{user},error} = await db.auth.getUser(token);
  if (error || !user) throw new B2Error('লগইন যাচাই করা যায়নি।',401);
  if (admin) { const {data,error:roleError} = await db.from('user_roles').select('id').eq('user_id',user.id).eq('role','admin').maybeSingle(); if(roleError || !data) throw new B2Error('অ্যাডমিন অনুমতি প্রয়োজন।',403); }
  return {db,user};
}
type Keys = {keyId:string; applicationKey:string};
const b64 = (value: Uint8Array) => btoa(String.fromCharCode(...value));
const unb64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
async function cryptKey() {
  const raw = Deno.env.get('B2_CREDENTIALS_ENCRYPTION_KEY'); if(!raw) throw new B2Error('B2 encryption প্রস্তুত নয়।',503);
  return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)),'AES-GCM',false,['encrypt','decrypt']);
}
export async function encrypt(keys: Keys) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt({name:'AES-GCM',iv},await cryptKey(),new TextEncoder().encode(JSON.stringify(keys)));
  return `v1:${b64(iv)}:${b64(new Uint8Array(bytes))}`;
}
export async function decrypt(payload:string):Promise<Keys> {
  const [v,iv,data]=payload.split(':'); if(v!=='v1'||!iv||!data) throw new B2Error('সংরক্ষিত B2 চাবি পড়া যায়নি।',503);
  return z.object({keyId:z.string(),applicationKey:z.string()}).parse(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv)},await cryptKey(),unb64(data)))));
}
export async function runtime(db:ReturnType<typeof server>, id:string, allowArchived=false) {
  const {data:b,error}=await db.from('storage_buckets').select('*').eq('id',id).eq('provider_id','b2').maybeSingle();
  if(error||!b || (!allowArchived && (!b.is_enabled||b.archived_at))) throw new B2Error('B2 স্টোরেজটি পাওয়া যাচ্ছে না বা বন্ধ আছে।',404);
  const {data:c,error:ce}=await db.from('storage_credentials').select('encrypted_credentials').eq('bucket_id',id).single();
  if(ce||!c) throw new B2Error('B2 চাবি সংরক্ষিত নেই।',503);
  validateEndpoint(b.endpoint_url,b.region);
  return {...b,keys:await decrypt(c.encrypted_credentials)};
}
export type Runtime = Awaited<ReturnType<typeof runtime>>;
export function signer(b:Runtime) { return new AwsClient({accessKeyId:b.keys.keyId,secretAccessKey:b.keys.applicationKey,service:'s3',region:b.region}); }
export function objectUrl(b:Runtime,key='') { return `${b.endpoint_url.replace(/\/$/,'')}/${encodeURIComponent(b.bucket_name)}/${key.split('/').map(encodeURIComponent).join('/')}`; }
export async function s3(b:Runtime,key:string,method='GET',query:Record<string,string>={},body?:string,headers?:Record<string,string>) {
  const url=new URL(objectUrl(b,key)); for(const [k,v] of Object.entries(query)) url.searchParams.set(k,v);
  const response=await signer(b).fetch(url.toString(),{method,body,signal:AbortSignal.timeout(30000),headers:{...(body?{'Content-Type':'application/xml'}:{}),...headers}});
  if(!response.ok) { const text=await response.text(); const code=/<Code>([^<]+)<\/Code>/.exec(text)?.[1]??'ProviderRequestFailed'; throw new B2Error(`Backblaze অনুরোধ ব্যর্থ [${response.status}]: ${code}`,response.status); }
  return response;
}
export async function signed(b:Runtime,key:string,method='GET',query:Record<string,string>={}) {
  const u=new URL(objectUrl(b,key)); u.searchParams.set('X-Amz-Expires','900'); for(const [k,v] of Object.entries(query))u.searchParams.set(k,v);
  return (await signer(b).sign(new Request(u,{method}),{aws:{signQuery:true}})).url;
}
export const xmlText=(text:string,tag:string)=>new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`).exec(text)?.[1]??'';
export const escapeXml=(s:string)=>s.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]??c));
export const decodeXml=(s:string)=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
export async function nativeAuth(b:Runtime) {
  const r=await fetch('https://api.backblazeb2.com/b2api/v4/b2_authorize_account',{headers:{Authorization:`Basic ${btoa(`${b.keys.keyId}:${b.keys.applicationKey}`)}`},signal:AbortSignal.timeout(30000)});
  if(!r.ok) {const data=await r.json().catch(()=>({})); throw new B2Error(`Backblaze অনুমতি যাচাই ব্যর্থ [${r.status}]: ${typeof data.code==='string'?data.code:'AuthenticationError'}`,r.status);}
  const a=await r.json(); const api=a.apiInfo?.storageApi?.apiUrl;
  if(typeof api!=='string'||!/^https:\/\/api[\w-]*\.backblazeb2\.com$/.test(api)) throw new B2Error('B2 API উত্তর সঠিক নয়।',502);
  return {api,token:a.authorizationToken,accountId:a.accountId,capabilities:a.apiInfo?.storageApi?.allowed?.capabilities??[]};
}
export async function native(b:Runtime,action:string,body:Record<string,unknown>) {
  const auth=await nativeAuth(b);
  const r=await fetch(`${auth.api}/b2api/v3/${action}`,{method:'POST',headers:{Authorization:auth.token,'Content-Type':'application/json'},body:JSON.stringify({accountId:auth.accountId,...body}),signal:AbortSignal.timeout(30000)});
  const data=await r.json(); if(!r.ok) throw new B2Error(`Backblaze [${r.status}]: ${typeof data.code==='string'?data.code:'RequestFailed'}`,r.status);
  return data;
}
export async function corsRules(b:Runtime) {
  const data=await native(b,'b2_list_buckets',{bucketId:b.bucket_id});
  const bucket=data.buckets?.find((v:{bucketId:string})=>v.bucketId===b.bucket_id);
  if(!bucket || bucket.bucketName!==b.bucket_name) throw new B2Error('Bucket ID ও নাম মিলছে না।',400);
  return Array.isArray(bucket.corsRules)?bucket.corsRules:[];
}
export function allowsUpload(rules:Array<Record<string,unknown>>,origin:string) {
  return allowsB2Upload(rules,origin);
}
export async function requireCors(b:Runtime,origin:string) { if(!allowsUpload(await corsRules(b),origin)) throw new B2Error('এই সাইটের B2 আপলোড অনুমতি ও ETag যোগ করুন।',403); }
export async function scan(b:Runtime) {
  let token=''; let bytes=0; let count=0;
  for(let page=0;page<100;page++) {
    const text=await (await s3(b,'','GET',{'list-type':'2',...(token?{'continuation-token':token}:{})})).text();
    for(const match of text.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)){bytes+=Number(xmlText(match[1],'Size'))||0;count++;}
    if(xmlText(text,'IsTruncated')!=='true')return {storage_bytes:bytes,file_count:count};
    token=decodeXml(xmlText(text,'NextContinuationToken')); if(!token)break;
  }
  throw new B2Error('সম্পূর্ণ বাকেট হিসাবের জন্য আরও পৃষ্ঠা দরকার; অসম্পূর্ণ হিসাব দেখানো হয়নি।',422);
}