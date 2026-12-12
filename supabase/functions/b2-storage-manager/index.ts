import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { authenticated, B2Error, bucketSchema, corsRules, decodeXml, decrypt, encrypt, escapeXml, native, nativeAuth, requireCors, runtime, scan, signed, s3, validateEndpoint, xmlText, uuid } from '../_shared/b2.ts';
import {validB2Parts} from '../_shared/b2-rules.ts';

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
const idSchema=z.object({bucketId:uuid});
const sessionSchema=z.object({sessionId:uuid});
const uploadSchema=z.object({bucketId:uuid,fileName:z.string().min(1).max(255),fileSize:z.number().int().positive().max(10_000_000_000_000),fileLastModified:z.number().int().nonnegative(),contentType:z.string().max(100),title:z.string().trim().min(1).max(255),description:z.string().max(10000).default(''),posterUrl:z.union([z.literal(''),z.string().url()]).default(''),thumbnailUrl:z.union([z.literal(''),z.string().url()]).default(''),isPremium:z.boolean().default(false),genre:z.string().trim().max(100).optional().default(''),mediaKind:z.enum(['video','poster','thumbnail','subtitle']).default('video')});
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST')return json({error:'POST প্রয়োজন।'},405);
  try {
    const {db,user}=await authenticated(req,true); const body=await req.json();
    const action=z.string().min(1).max(60).parse(body?.action);
    if(action==='select-storage') {
      const size=z.number().int().positive().max(10_000_000_000_000).parse(body.fileSize);
      const {data:buckets,error}=await db.from('storage_buckets').select('*').eq('provider_id','b2').eq('is_enabled',true).is('archived_at',null).eq('connection_status','healthy');
      if(error)throw new B2Error('স্টোরেজ নির্বাচন ব্যর্থ।',500);
      const {data:r2}=await db.from('r2_storage_connections').select('id,priority,connection_status').eq('is_enabled',true).is('archived_at',null).eq('connection_status','healthy');
      const candidates=[...(buckets??[]).map(b=>({provider:'b2',id:b.id,priority:b.priority})),...(size<=5*1024**3?(r2??[]).map(b=>({provider:'r2',id:b.id,priority:b.priority})):[])].sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
      for(const c of candidates) {
        if(c.provider==='b2') {try{const b=await runtime(db,c.id);if(b.capacity_bytes&&(await scan(b)).storage_bytes+size>b.capacity_bytes)continue;}catch{continue;}}
        return json(c);
      }
      throw new B2Error('উপযুক্ত চালু স্টোরেজ পাওয়া যায়নি। হাতে স্টোরেজ বেছে নিন।',409);
    }
    if(action==='list') {
      const {data:buckets,error}=await db.from('storage_buckets').select('*,storage_usage(*)').eq('provider_id','b2').is('archived_at',null).order('priority',{ascending:false});
      if(error)throw new B2Error('স্টোরেজ তালিকা আনা যায়নি।',500);
      const {data:movies}=await db.from('b2_movies').select('id,title,description,poster_url,is_premium,genre,file_size,storage_bucket_id,uploaded_at').order('uploaded_at',{ascending:false});
      const {data:uploads}=await db.from('storage_uploads').select('id,bucket_id,file_name,file_size,file_last_modified,status,uploaded_parts,chunk_size,title,media_kind,last_error,movie_id,created_at').order('created_at',{ascending:false}).limit(100);
      return json({buckets:buckets??[],movies:movies??[],uploads:uploads??[]});
    }
    if(action==='save') {
      const v=bucketSchema.parse(body); validateEndpoint(v.endpointUrl,v.region);
      if(v.cdnUrl && new URL(v.cdnUrl).protocol!=='https:')throw new B2Error('CDN অবশ্যই HTTPS হতে হবে।');
      let keys;
      if(v.keyId&&v.applicationKey)keys={keyId:v.keyId,applicationKey:v.applicationKey};
      else if(v.id) { const {data:c}=await db.from('storage_credentials').select('encrypted_credentials').eq('bucket_id',v.id).single(); if(!c)throw new B2Error('চাবি দিন।');keys=await decrypt(c.encrypted_credentials); }
      else throw new B2Error('Key ID ও Application Key দিন।');
      const b={endpoint_url:v.endpointUrl,region:v.region,bucket_name:v.bucketName,bucket_id:v.bucketId,keys};
      const auth=await nativeAuth(b as Awaited<ReturnType<typeof runtime>>);
      if(!['listBuckets','listFiles','readFiles','writeFiles'].every(scope=>auth.capabilities.includes(scope)))throw new B2Error('Key-তে listBuckets, listFiles, readFiles ও writeFiles অনুমতি দিন।',403);
      await s3(b as Awaited<ReturnType<typeof runtime>>,'','HEAD');
      await corsRules(b as Awaited<ReturnType<typeof runtime>>);
      if(v.id) { const old=await runtime(db,v.id,true);if(old.bucket_name!==v.bucketName||old.endpoint_url!==v.endpointUrl||old.bucket_id!==v.bucketId) throw new B2Error('বিদ্যমান বাকেটের পরিচয় বদলাবেন না; নতুন স্টোরেজ যোগ করুন।'); }
      const values={provider_id:'b2',storage_name:v.storageName,bucket_name:v.bucketName,bucket_id:v.bucketId,endpoint_url:v.endpointUrl.replace(/\/$/,''),region:v.region,cdn_url:v.cdnUrl,is_enabled:v.isEnabled,priority:v.priority,capacity_bytes:v.capacityBytes,warning_bytes:v.warningBytes,connection_status:'healthy',last_sync_at:new Date().toISOString()};
      const {data:saved,error}=v.id?await db.from('storage_buckets').update(values).eq('id',v.id).select('id').single():await db.from('storage_buckets').insert(values).select('id').single();
      if(error||!saved)throw new B2Error(error?.code==='23505'?'এই বাকেট আগে যুক্ত করা হয়েছে।':'স্টোরেজ সংরক্ষণ করা যায়নি।',409);
      const {error:ce}=await db.from('storage_credentials').upsert({bucket_id:saved.id,encrypted_credentials:await encrypt(keys),updated_at:new Date().toISOString()});
      if(ce) {if(!v.id)await db.from('storage_buckets').delete().eq('id',saved.id);throw new B2Error('চাবি সংরক্ষণ করা যায়নি।',500);}
      return json({id:saved.id,healthy:true});
    }
    if(['test','usage','configure-cors','toggle','disconnect'].includes(action)) {
      const {bucketId}=idSchema.parse(body);const b=await runtime(db,bucketId,true);
      if(action==='toggle'){const enabled=z.boolean().parse(body.enabled);await db.from('storage_buckets').update({is_enabled:enabled}).eq('id',bucketId);return json({saved:true});}
      if(action==='disconnect'){
        z.literal(true).parse(body.confirm);
        const {count}=await db.from('storage_uploads').select('id',{count:'exact',head:true}).eq('bucket_id',bucketId).in('status',['uploading','failed','paused','completing']);
        if(count)throw new B2Error('অসমাপ্ত আপলোড শেষ বা বাতিল করুন।',409);
        // Retain the configuration for existing movies; never delete media.
        await db.from('storage_buckets').update({is_enabled:false,archived_at:new Date().toISOString()}).eq('id',bucketId);return json({disconnected:true});
      }
      if(action==='configure-cors') {
        z.literal(true).parse(body.confirm);const origin=req.headers.get('Origin')??'';
        if(!/^https:\/\//.test(origin)&&origin!=='http://localhost:8080')throw new B2Error('সাইটের ঠিকানা যাচাই করা যায়নি।');
        const rules=await corsRules(b); const name=`movie-app-${new URL(origin).hostname.replace(/[^a-zA-Z0-9]/g,'-').slice(0,65)}`;
        const rule={corsRuleName:name,allowedOrigins:[origin],allowedHeaders:['*'],allowedOperations:['s3_put','s3_get','s3_head'],exposeHeaders:['ETag','Content-Range','Accept-Ranges'],maxAgeSeconds:3600};
        const old=rules.find((r:{corsRuleName:string})=>r.corsRuleName===name);
        const merged=old?{...old,allowedOrigins:[...new Set([...old.allowedOrigins,origin])],allowedHeaders:[...new Set([...old.allowedHeaders,'*'])],allowedOperations:[...new Set([...old.allowedOperations,...rule.allowedOperations])],exposeHeaders:[...new Set([...old.exposeHeaders,...rule.exposeHeaders])]}:rule;
        await native(b,'b2_update_bucket',{bucketId:b.bucket_id,corsRules:[...rules.filter((r:{corsRuleName:string})=>r.corsRuleName!==name),merged]});
        await requireCors(b,origin);return json({configured:true});
      }
      let stats;
      try {await s3(b,'','HEAD');stats=await scan(b);}catch(e){await db.from('storage_buckets').update({connection_status:'unhealthy',last_sync_at:new Date().toISOString()}).eq('id',bucketId);throw e;}
      const warning=Boolean(b.warning_bytes&&stats.storage_bytes>=b.warning_bytes);
      const {error}=await db.from('storage_usage').upsert({bucket_id:bucketId,...stats,measured_at:new Date().toISOString(),warning_active:warning});if(error)throw new B2Error('হিসাব সংরক্ষণ ব্যর্থ।',500);
      await db.from('storage_buckets').update({connection_status:'healthy',last_sync_at:new Date().toISOString()}).eq('id',bucketId);
      return json({healthy:true,...stats,warning,accountUsageAvailable:false});
    }
    if(action==='upload-start') {
      const v=uploadSchema.parse(body);const b=await runtime(db,v.bucketId);
      const ext=v.fileName.split('.').pop()?.toLowerCase()??'';
      const accepted=v.mediaKind==='video'?['mp4','m4v','mov','webm','mkv','avi']:v.mediaKind==='subtitle'?['vtt']:['jpg','jpeg','png','webp'];
      if(!accepted.includes(ext))throw new B2Error('এই ধরনের ফাইল গ্রহণ করা যাচ্ছে না।');
      await requireCors(b,req.headers.get('Origin')??'');
      if(b.capacity_bytes){const usage=await scan(b);if(usage.storage_bytes+v.fileSize>b.capacity_bytes)throw new B2Error('আপনার নির্ধারিত স্টোরেজ সীমা অতিক্রম হবে।',409);}
      const key=`${v.mediaKind}/${crypto.randomUUID()}.${ext}`;
      const contentType=v.mediaKind==='subtitle'?'text/vtt':v.mediaKind==='video'?(ext==='mp4'||ext==='m4v'?'video/mp4':ext==='webm'?'video/webm':v.contentType):ext==='png'?'image/png':ext==='webp'?'image/webp':'image/jpeg';
      const response=await s3(b,key,'POST',{uploads:''},undefined,{'Content-Type':contentType});const uploadId=decodeXml(xmlText(await response.text(),'UploadId'));
      if(!uploadId)throw new B2Error('B2 multipart ID দেয়নি।',502);
      const chunk=Math.max(64*1024**2,Math.ceil(v.fileSize/10000));
      const {data:session,error}=await db.from('storage_uploads').insert({bucket_id:b.id,user_id:user.id,file_name:v.fileName,file_size:v.fileSize,file_last_modified:v.fileLastModified,content_type:contentType,object_key:key,upload_id:uploadId,chunk_size:chunk,title:v.title,description:v.description,poster_url:v.posterUrl,thumbnail_url:v.thumbnailUrl,is_premium:v.isPremium,genre:v.genre||null,media_kind:v.mediaKind}).select('id').single();
      if(error||!session){await s3(b,key,'DELETE',{uploadId});throw new B2Error('আপলোড সেশন সংরক্ষণ করা যায়নি।',500);}
      return json({sessionId:session.id,chunkSize:chunk,uploadedParts:[]});
    }
    if(action.startsWith('upload-')) {
      const {sessionId}=sessionSchema.parse(body);const {data:u,error}=await db.from('storage_uploads').select('*').eq('id',sessionId).single();if(error||!u)throw new B2Error('আপলোড পাওয়া যায়নি।',404);
      const b=await runtime(db,u.bucket_id,action==='upload-cancel');
      if(action==='upload-part-url') {
        if(!['uploading','failed','paused'].includes(u.status))throw new B2Error('আপলোড বন্ধ হয়ে গেছে।',409);
        const part=z.number().int().min(1).max(Math.ceil(u.file_size/u.chunk_size)).parse(body.partNumber);
        await requireCors(b,req.headers.get('Origin')??'');
        await db.from('storage_uploads').update({status:'uploading',last_error:null}).eq('id',sessionId);
        return json({url:await signed(b,u.object_key,'PUT',{uploadId:u.upload_id,partNumber:String(part)})});
      }
      if(action==='upload-part-saved') {
        if(u.status!=='uploading')throw new B2Error('আপলোড চালু নেই।',409);
        const part=z.object({partNumber:z.number().int().min(1).max(Math.ceil(u.file_size/u.chunk_size)),etag:z.string().min(1).max(256),size:z.number().int().positive()}).parse(body);
        const size=Math.min(u.chunk_size,u.file_size-(part.partNumber-1)*u.chunk_size);if(size!==part.size)throw new B2Error('অংশের আকার মিলছে না।');
        const parts=[...u.uploaded_parts.filter((p:{partNumber:number})=>p.partNumber!==part.partNumber),part].sort((a,b)=>a.partNumber-b.partNumber);
        const {error:e}=await db.from('storage_uploads').update({uploaded_parts:parts}).eq('id',sessionId).eq('status','uploading');if(e)throw new B2Error('অংশ সংরক্ষণ ব্যর্থ।',500);return json({saved:true});
      }
      if(action==='upload-refresh') {
        if(!['uploading','failed','paused'].includes(u.status))throw new B2Error('এই আপলোড পুনরায় চালানো যাবে না।',409);
        await requireCors(b,req.headers.get('Origin')??'');return json({sessionId:u.id,chunkSize:u.chunk_size,uploadedParts:u.uploaded_parts});
      }
      if(action==='upload-fail'||action==='upload-pause') {
        if(!['uploading','failed','paused'].includes(u.status))throw new B2Error('আপলোড ইতিমধ্যে বন্ধ।',409);
        const message=z.string().max(1000).optional().parse(body.error);
        await db.from('storage_uploads').update({status:action==='upload-pause'?'paused':'failed',last_error:message??null}).eq('id',sessionId);return json({saved:true});
      }
      if(action==='upload-cancel') {
        if(!['uploading','failed','paused'].includes(u.status))throw new B2Error('সম্পন্ন ভিডিও এভাবে বাতিল করা যাবে না।',409);
        await s3(b,u.object_key,'DELETE',{uploadId:u.upload_id});await db.from('storage_uploads').update({status:'cancelled'}).eq('id',sessionId);return json({cancelled:true});
      }
      if(action==='upload-complete') {
        if(u.status==='completed')return json({completed:true,movie:{id:u.movie_id},sessionId:u.id,mediaKind:u.media_kind});
        if(!['uploading','completing','failed'].includes(u.status))throw new B2Error('আপলোড সম্পন্ন করা যাবে না।',409);
        if(u.status!=='completing') {
          const {data:locked}=await db.from('storage_uploads').update({status:'completing'}).eq('id',u.id).eq('status',u.status).select('id').maybeSingle();if(!locked)throw new B2Error('আপলোড অন্য অনুরোধে সংরক্ষণ হচ্ছে।',409);
        }
        let exists=false;
        try{const head=await s3(b,u.object_key,'HEAD');exists=Number(head.headers.get('content-length'))===u.file_size;}catch(e){if(!(e instanceof B2Error)||e.status!==404)throw e;}
        if(!exists) {
          // Verify parts with B2, not just client-reported ETags.
          const parts:Array<{partNumber:number;etag:string;size:number}>=[];
          let marker='';
          for(let page=0;page<11;page++) {
            const text=await (await s3(b,u.object_key,'GET',{uploadId:u.upload_id,...(marker?{'part-number-marker':marker}:{})})).text();
            parts.push(...[...text.matchAll(/<Part>([\s\S]*?)<\/Part>/g)].map(m=>({partNumber:Number(xmlText(m[1],'PartNumber')),etag:decodeXml(xmlText(m[1],'ETag')),size:Number(xmlText(m[1],'Size'))})));
            if(xmlText(text,'IsTruncated')!=='true')break;
            marker=xmlText(text,'NextPartNumberMarker');if(!marker)throw new B2Error('অংশ যাচাইয়ের উত্তর অসম্পূর্ণ।',502);
          }
          if(!validB2Parts(parts,u.file_size,u.chunk_size))throw new B2Error('সব অংশ আপলোড হয়নি।',409);
          const xml=`<CompleteMultipartUpload>${parts.map(p=>`<Part><PartNumber>${p.partNumber}</PartNumber><ETag>${escapeXml(p.etag)}</ETag></Part>`).join('')}</CompleteMultipartUpload>`;
          const result=await (await s3(b,u.object_key,'POST',{uploadId:u.upload_id},xml)).text();if(result.includes('<Error>'))throw new B2Error(`B2: ${xmlText(result,'Code')}`,502);
          const head=await s3(b,u.object_key,'HEAD');if(Number(head.headers.get('content-length'))!==u.file_size)throw new B2Error('সংরক্ষিত ফাইলের আকার মিলছে না।',409);
        }
        let movieId=null;
        if(u.media_kind==='video') {
          const {data:movie,error:me}=await db.from('b2_movies').upsert({storage_bucket_id:u.bucket_id,object_key:u.object_key,title:u.title,description:u.description,poster_url:u.poster_url,thumbnail_url:u.thumbnail_url,file_size:u.file_size,file_type:u.content_type,is_premium:u.is_premium,genre:typeof u.genre==='string'&&u.genre.trim()?u.genre.trim():null},{onConflict:'storage_bucket_id,object_key'}).select('id').single();if(me||!movie)throw new B2Error('ভিডিও আছে, তথ্য সংরক্ষণ হয়নি; আবার চেষ্টা করুন।',500);movieId=movie.id;
        }
        await db.from('storage_uploads').update({status:'completed',movie_id:movieId,last_error:null}).eq('id',u.id);
        try{const stats=await scan(b);await db.from('storage_usage').upsert({bucket_id:b.id,...stats,measured_at:new Date().toISOString(),warning_active:Boolean(b.warning_bytes&&stats.storage_bytes>=b.warning_bytes)});}catch{/* A completed upload is not rolled back when usage metrics are unavailable. */}
        return json({completed:true,movie:{id:movieId},sessionId:u.id,mediaKind:u.media_kind});
      }
    }
    if(action==='attach-asset') {
      const v=z.object({movieId:uuid,sessionId:uuid}).parse(body);
      const {data:u}=await db.from('storage_uploads').select('*').eq('id',v.sessionId).eq('status','completed').single();if(!u||u.media_kind==='video')throw new B2Error('সম্পন্ন ছবি বা subtitle বেছে নিন।');
      const {data:m}=await db.from('b2_movies').select('storage_bucket_id').eq('id',v.movieId).single();if(!m||m.storage_bucket_id!==u.bucket_id)throw new B2Error('মুভির একই বাকেটে ফাইল আপলোড করুন।');
      const assetUrl=`${Deno.env.get('SUPABASE_URL')}/functions/v1/b2-public-asset?asset=${encodeURIComponent(u.id)}`;
      await db.from('b2_movies').update(u.media_kind==='subtitle'?{subtitle_key:u.object_key}:u.media_kind==='poster'?{poster_url:assetUrl}:{thumbnail_url:assetUrl}).eq('id',v.movieId);
      await db.from('storage_uploads').update({movie_id:v.movieId}).eq('id',u.id);return json({saved:true});
    }
    if(action==='edit-movie') {
      const v=z.object({movieId:uuid,title:z.string().trim().min(1).max(255),description:z.string().max(10000),isPremium:z.boolean(),genre:z.string().trim().max(100).optional()}).parse(body);
      // Only touch genre when the caller sent it, so an older client cannot
      // wipe an assigned genre by omitting the field.
      const {error}=await db.from('b2_movies').update({title:v.title,description:v.description,is_premium:v.isPremium,...(v.genre!==undefined?{genre:v.genre||null}:{})}).eq('id',v.movieId);if(error)throw new B2Error('পরিবর্তন সেভ হয়নি।',500);return json({saved:true});
    }
    throw new B2Error('এই কাজটি গ্রহণ করা যাচ্ছে না।');
  } catch(e){return json({error:e instanceof z.ZodError?'ফর্মের তথ্য সঠিক নয়।':e instanceof B2Error?e.message:'B2 অনুরোধ সম্পন্ন হয়নি।'},e instanceof B2Error?e.status:e instanceof z.ZodError?400:502);}
});