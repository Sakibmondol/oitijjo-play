import { FunctionsHttpError } from "@supabase/supabase-js";
import { adminAuth } from "@/lib/admin-auth";
import { putEpisodePart } from "@/lib/r2-episode-upload";
import { getR2PartRanges, getR2UploadedBytes } from "@/lib/r2-upload";

export type B2Bucket = { id: string; storage_name: string; bucket_name: string; bucket_id: string; endpoint_url: string; region: string; cdn_url: string; is_enabled: boolean; priority: number; capacity_bytes: number | null; warning_bytes: number | null; connection_status: string; last_sync_at: string | null; storage_usage: { storage_bytes: number; file_count: number; warning_active: boolean } | null };
export type B2Movie = { id: string; title: string; description: string; is_premium: boolean; genre: string | null; file_size: number; storage_bucket_id: string; poster_url: string };
export type B2Upload = { id: string; bucket_id: string; file_name: string; file_size: number; file_last_modified: number; status: string; media_kind: string; movie_id: string | null; uploaded_parts: {partNumber:number;size:number;etag:string}[]; chunk_size: number; title: string; last_error: string | null };
export type B2Response = { provider?:'r2'|'b2'; id?:string; buckets?: B2Bucket[]; movies?: B2Movie[]; uploads?: B2Upload[]; sessionId?: string; chunkSize?: number; uploadedParts?: B2Upload["uploaded_parts"]; url?: string; movie?: {id:string}; completed?: boolean; storage_bytes?: number; file_count?: number; warning?: boolean };
export async function b2Request(body: Record<string, unknown>): Promise<B2Response> {
  const { data: { session } } = await adminAuth.auth.getSession();
  if (!session) throw new Error("অ্যাডমিন হিসেবে লগইন করুন।");
  const { data, error } = await adminAuth.functions.invoke("b2-storage-manager", { body, headers: { Authorization: `Bearer ${session.access_token}` } });
  if (error) {
    const detail = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new Error(detail?.error || error.message);
  }
  if (!data || data.error) throw new Error(data?.error || "B2 থেকে উত্তর পাওয়া যায়নি।");
  return data;
}
export const B2_MAX_FILE_BYTES = 10_000_000_000_000;
export function b2FileError(file: {name:string;size:number},kind="video") {
  const extension=file.name.split('.').pop()?.toLowerCase()??"";
  const extensions=kind==='video'?['mp4','m4v','mov','webm','mkv','avi']:kind==='subtitle'?['vtt']:['jpg','jpeg','png','webp'];
  if(!extensions.includes(extension))return "এই ধরনের ফাইল গ্রহণ করা যাচ্ছে না।";
  if(file.size<=0)return "খালি ফাইল আপলোড করা যাবে না।";
  if(file.size>B2_MAX_FILE_BYTES)return "ফাইলটি Backblaze-এর ১০ TB সীমা অতিক্রম করেছে।";
  return null;
}
export function chooseB2Bucket(buckets:B2Bucket[],size:number) {
  return [...buckets].filter(b=>b.is_enabled&&b.connection_status==='healthy'&&(!b.capacity_bytes || (b.storage_usage && b.storage_usage.storage_bytes+size<=b.capacity_bytes))).sort((a,b)=>b.priority-a.priority)[0]??null;
}
export async function uploadB2File(file: File, body: Record<string,unknown>, signal: AbortSignal, progress: (percent:number,speed:number)=>void, sessionReady:(id:string)=>void, resume?:B2Upload) {
  const validation=b2FileError(file,String(body.mediaKind??'video'));if(validation)throw new Error(validation);
  if(resume && (resume.file_name!==file.name||resume.file_size!==file.size||resume.file_last_modified!==file.lastModified))throw new Error("আবার চালাতে আগের একই ফাইল বেছে নিন।");
  const initial=await b2Request(resume?{action:'upload-refresh',sessionId:resume.id}:{action:'upload-start',...body,fileName:file.name,fileSize:file.size,fileLastModified:file.lastModified,contentType:file.type||'application/octet-stream'});
  const id=initial.sessionId;if(!id)throw new Error('আপলোড সেশন পাওয়া যায়নি।');sessionReady(id);
  const parts=[...(initial.uploadedParts??[])];const started=performance.now();const previous=getR2UploadedBytes(parts);
  try {
    for(const range of getR2PartRanges(file.size,initial.chunkSize??64*1024**2)) {
      if(signal.aborted)throw new DOMException('Paused','AbortError');
      if(parts.some(p=>p.partNumber===range.partNumber))continue;
      const response=await b2Request({action:'upload-part-url',sessionId:id,partNumber:range.partNumber});if(!response.url)throw new Error('ভিডিও অংশের লিংক পাওয়া যায়নি।');
      const blob=file.slice(range.start,range.end,file.type||'application/octet-stream');
      const etag=await putEpisodePart(response.url,blob,loaded=>{const total=getR2UploadedBytes(parts)+loaded;progress(Math.min(99,Math.round(total/file.size*100)),(total-previous)/Math.max(1,(performance.now()-started)/1000));},signal);
      const part={partNumber:range.partNumber,size:blob.size,etag};await b2Request({action:'upload-part-saved',sessionId:id,...part});parts.push(part);
    }
    const complete=await b2Request({action:'upload-complete',sessionId:id});if(!complete.completed)throw new Error('সংরক্ষণ নিশ্চিত করা যায়নি।');progress(100,0);return complete;
  } catch(error) {await b2Request({action:signal.aborted?'upload-pause':'upload-fail',sessionId:id,error:error instanceof Error?error.message:'Upload failed'}).catch(()=>{});throw error;}
}