import { PosterUpload } from "@/components/admin/PosterUpload";
import {useEffect,useRef,useState} from 'react';
import {CloudUpload,LoaderCircle} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {Progress} from '@/components/ui/progress';
import {b2Request,uploadB2File,type B2Upload} from '@/lib/b2-storage';
import {invokeEpisodeR2,finishEpisodeUpload} from '@/lib/r2-episode-upload';
import {formatR2Bytes} from '@/lib/r2-storage';
import {useQueryClient} from '@tanstack/react-query';

export function StorageUploadDialog({open,onClose,onComplete,title:initialTitle='',posterUrl='',isPremium=false,initialBucketId,withGenre=false}:{open:boolean;onClose:()=>void;onComplete:(id:string,provider:'r2'|'b2')=>void;title?:string;posterUrl?:string;isPremium?:boolean;initialBucketId?:string;withGenre?:boolean}) {
 const queryClient=useQueryClient();
 const [options,setOptions]=useState<{id:string;label:string}[]>([]);const [selected,setSelected]=useState('auto');const [file,setFile]=useState<File|null>(null);const [title,setTitle]=useState(initialTitle);const [genre,setGenre]=useState('');const [premium,setPremium]=useState(isPremium);const [poster,setPoster]=useState(posterUrl);const [loading,setLoading]=useState(false);const [busy,setBusy]=useState(false);const [session,setSession]=useState<{id:string;provider:'r2'|'b2';bucketId:string}|null>(null);const [error,setError]=useState('');const [percent,setPercent]=useState(0);const [speed,setSpeed]=useState(0);const control=useRef<AbortController|null>(null);
 useEffect(()=>{if(!open)return;setLoading(true);setError('');setSession(null);setFile(null);setSelected(initialBucketId?`b2:${initialBucketId}`:'auto');setTitle(initialTitle);setGenre('');setPremium(isPremium);setPoster(posterUrl);setPercent(0);void Promise.allSettled([invokeEpisodeR2({action:'list-connections'}),b2Request({action:'list'})]).then(([r2,b2])=>setOptions([...(r2.status==='fulfilled'?r2.value.connections??[]:[]).filter(b=>b.is_enabled).map(b=>({id:`r2:${b.id}`,label:`Cloudflare R2 · ${b.storage_name}`})),...(b2.status==='fulfilled'?b2.value.buckets??[]:[]).filter(b=>b.is_enabled).map(b=>({id:`b2:${b.id}`,label:`Backblaze B2 · ${b.storage_name}`}))])).finally(()=>setLoading(false));},[open]);
 useEffect(()=>{if(!busy&&!session)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[busy,session]);
 const upload=async()=>{
  if(!file||busy)return;setBusy(true);setError('');const abort=new AbortController();control.current=abort;let current=session;
  try {
   if(!current){let provider:'r2'|'b2';let id:string;
    if(selected==='auto'){const choice=await b2Request({action:'select-storage',fileSize:file.size});if(!choice.id||!choice.provider)throw new Error('স্টোরেজ নির্বাচন ব্যর্থ।');id=choice.id;provider=choice.provider;}
    else {const [p,b]=selected.split(':');if((p!=='r2'&&p!=='b2')||!b)throw new Error('স্টোরেজ বেছে নিন।');provider=p;id=b;}
    current={id:'',provider,bucketId:id};
   }
   const metadata={title:title.trim()||file.name.replace(/\.[^.]*$/,''),posterUrl:poster,isPremium:premium,...(withGenre?{genre:genre.trim()}:{})};
   let movieId='';
   if(current.provider==='b2') {
    let resume:B2Upload|undefined;if(current.id){const list=await b2Request({action:'list'});resume=list.uploads?.find(u=>u.id===current?.id);}
    const result=await uploadB2File(file,{bucketId:current.bucketId,...metadata},abort.signal,(p,s)=>{setPercent(p);setSpeed(s);},id=>{current={id,provider:'b2',bucketId:current?.bucketId??''};setSession(current);},resume);
    movieId=result.movie?.id??'';
   } else {
    const initial=await invokeEpisodeR2(current.id?{action:'upload-refresh',sessionId:current.id}:{action:'upload-start',connectionId:current.bucketId,fileName:file.name,fileSize:file.size,fileLastModified:file.lastModified,contentType:file.type||'video/mp4',chunkSize:64*1024**2,...metadata});
    current={...current,id:initial.sessionId??current.id};setSession(current);if(!current.id)throw new Error('সেশন তৈরি হয়নি।');
    const began=performance.now();
    movieId=await finishEpisodeUpload(current.id,file,initial,abort.signal,p=>{setPercent(p);setSpeed((p/100*file.size)/Math.max(1,(performance.now()-began)/1000));});
   }
   if(!movieId)throw new Error('ভিডিও সংরক্ষণের উত্তর নেই।');
   setSession(null);void queryClient.invalidateQueries({queryKey:[current.provider==='b2'?'b2-movies':'r2-movies']});onComplete(movieId,current.provider);toast.success('ভিডিও সংরক্ষিত হয়েছে।');
  } catch(e){const message=abort.signal.aborted?'আপলোড বিরতিতে আছে; আবার চালাতে পারবেন।':e instanceof Error?e.message:'আপলোড ব্যর্থ।';setError(message);if(current?.provider==='r2'&&current.id)await invokeEpisodeR2({action:'upload-fail',sessionId:current.id,error:message}).catch(()=>{});}
  finally{setBusy(false);control.current=null;}
 };
 const cancel=async()=>{if(session){try{if(session.provider==='b2')await b2Request({action:'upload-cancel',sessionId:session.id});else await invokeEpisodeR2({action:'upload-cancel',sessionId:session.id});}catch(e){setError(e instanceof Error?e.message:'বাতিল হয়নি।');return;}}onClose();};
 return <Dialog open={open} onOpenChange={v=>{if(!v&&!busy&&!session)onClose();}}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg"><DialogHeader><DialogTitle>ভিডিও আপলোড</DialogTitle><DialogDescription>Cloudflare R2 / Backblaze B2</DialogDescription></DialogHeader><Select value={selected} onValueChange={setSelected} disabled={loading||busy||Boolean(session)}><SelectTrigger aria-label="ভিডিও স্টোরেজ প্রদানকারী"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="auto">স্বয়ংক্রিয় নির্বাচন</SelectItem>{options.map(o=><SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>)}</SelectContent></Select><Input aria-label="ভিডিওর নাম" value={title} onChange={e=>setTitle(e.target.value)} disabled={busy||Boolean(session)} placeholder="মুভির নাম"/>{withGenre&&<Input aria-label="মুভির জনরা" value={genre} onChange={e=>setGenre(e.target.value)} disabled={busy||Boolean(session)} placeholder="জনরা (Action)" maxLength={100} className="h-11"/>}<PosterUpload value={poster} onChange={setPoster} disabled={busy||Boolean(session)}/><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={premium} disabled={busy||Boolean(session)} onChange={e=>setPremium(e.target.checked)}/>VIP</label><Input aria-label="স্টোরেজ ভিডিও ফাইল" type="file" accept=".mp4,.m4v,.mov,.webm,.mkv,.avi" disabled={busy||Boolean(session)} onChange={e=>setFile(e.target.files?.[0]??null)}/>{file&&<p className="break-words text-xs text-muted-foreground">{file.name} · {formatR2Bytes(file.size)}</p>}{(busy||percent>0)&&<><Progress value={percent}/><p role="status" className="text-xs text-muted-foreground">{percent}% · {formatR2Bytes(speed)}/s{session?` · ${session.provider.toUpperCase()}`:''}</p></>}{error&&<p role="alert" className="break-words text-xs text-destructive">{error}</p>}<DialogFooter className="gap-2">{busy?<Button type="button" variant="outline" disabled={percent>=99} onClick={()=>control.current?.abort()}>বিরতি</Button>:<Button type="button" variant="outline" onClick={()=>void cancel()}>{session?'আপলোড বাতিল':'এখন নয়'}</Button>}<Button type="button" onClick={()=>void upload()} disabled={busy||loading||!file}>{busy?<LoaderCircle className="animate-spin" size={14}/>:<CloudUpload size={14}/>} {busy?'আপলোড হচ্ছে…':session?'চালিয়ে যান':'আপলোড করুন'}</Button></DialogFooter></DialogContent></Dialog>;
}