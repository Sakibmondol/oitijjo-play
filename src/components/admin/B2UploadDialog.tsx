import {useEffect,useRef,useState} from 'react';
import {CloudUpload,LoaderCircle,X} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Progress} from '@/components/ui/progress';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {b2Request,b2FileError,chooseB2Bucket,uploadB2File,type B2Bucket,type B2Upload} from '@/lib/b2-storage';
import {formatR2Bytes} from '@/lib/r2-storage';
import {useQueryClient} from '@tanstack/react-query';

export function B2UploadDialog({open,onClose,onComplete,title:defaultTitle='',posterUrl='',isPremium=false,bucketId='',resume,mediaKind='video',movieId}:{open:boolean;onClose:()=>void;onComplete:(id:string)=>void;title?:string;posterUrl?:string;isPremium?:boolean;bucketId?:string;resume?:B2Upload;mediaKind?:'video'|'poster'|'thumbnail'|'subtitle';movieId?:string}) {
 const queryClient=useQueryClient();
 const [buckets,setBuckets]=useState<B2Bucket[]>([]);const [selected,setSelected]=useState(bucketId||'auto');const [file,setFile]=useState<File|null>(null);const [title,setTitle]=useState(defaultTitle);const [genre,setGenre]=useState('');const [premium,setPremium]=useState(isPremium);const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(false);const [session,setSession]=useState('');const [error,setError]=useState('');const [percent,setPercent]=useState(0);const [speed,setSpeed]=useState(0);const control=useRef<AbortController|null>(null);
 useEffect(()=>{if(!open)return;setLoading(true);setError('');setFile(null);setSession(resume?.id??'');setTitle(defaultTitle||resume?.title||'');setGenre('');setPremium(isPremium);setSelected(resume?.bucket_id||bucketId||'auto');setPercent(0);void b2Request({action:'list'}).then(r=>setBuckets(r.buckets??[])).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[open]);
 const upload=async()=>{
  if(!file||busy)return;const chosen=selected==='auto'?chooseB2Bucket(buckets,file.size):buckets.find(b=>b.id===selected);if(!chosen){setError('চালু ও যাচাইকৃত স্টোরেজ বেছে নিন।');return;}
  setBusy(true);setError('');const abort=new AbortController();control.current=abort;
  try {
   let currentResume=resume;
   if(session&&!resume){const list=await b2Request({action:'list'});currentResume=list.uploads?.find(u=>u.id===session);}
   const result=await uploadB2File(file,{bucketId:chosen.id,title:title.trim()||file.name.replace(/\.[^.]*$/,''),isPremium:premium,posterUrl,mediaKind,...(mediaKind==='video'?{genre:genre.trim()}:{})},abort.signal,(p,s)=>{setPercent(p);setSpeed(s);},setSession,currentResume);
   if(mediaKind!=='video'&&movieId&&result.sessionId)await b2Request({action:'attach-asset',movieId,sessionId:result.sessionId});
   setSession('');void queryClient.invalidateQueries({queryKey:['b2-movies']});onComplete(result.movie?.id||movieId||'');toast.success(mediaKind==='video'?'B2 ভিডিও সংরক্ষিত হয়েছে।':'মুভির ফাইল যুক্ত হয়েছে।');
  } catch(e){setError(abort.signal.aborted?'আপলোড বিরতিতে আছে। একই ফাইল দিয়ে আবার চালান।':e instanceof Error?e.message:'আপলোড ব্যর্থ হয়েছে।');}
  finally{setBusy(false);control.current=null;}
 };
 const cancel=async()=>{if(busy)return;if(session){try{await b2Request({action:'upload-cancel',sessionId:session});}catch(e){setError(e instanceof Error?e.message:'বাতিল হয়নি।');return;}}onClose();};
 return <Dialog open={open} onOpenChange={v=>{if(!v&&!busy&&!session)onClose();}}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg"><DialogHeader><DialogTitle>Backblaze B2 আপলোড</DialogTitle><DialogDescription>{mediaKind==='video'?'ভিডিও':mediaKind==='subtitle'?'সাবটাইটেল (WebVTT)':mediaKind==='poster'?'পোস্টার':'থাম্বনেইল'}</DialogDescription></DialogHeader>
 {loading?<LoaderCircle className="animate-spin"/>:<div className="space-y-3">
 <Select value={selected} onValueChange={setSelected} disabled={busy||Boolean(session)||mediaKind!=='video'}><SelectTrigger aria-label="B2 আপলোড স্টোরেজ"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="auto">স্বয়ংক্রিয় নির্বাচন</SelectItem>{buckets.filter(b=>b.is_enabled).map(b=><SelectItem key={b.id} value={b.id}>{b.storage_name} · {b.bucket_name}</SelectItem>)}</SelectContent></Select>
 <Input aria-label="আপলোডের নাম" value={title} onChange={e=>setTitle(e.target.value)} disabled={busy||Boolean(session)} placeholder="মুভির নাম"/>
 {mediaKind==='video'&&!resume&&<Input aria-label="মুভির জনরা" value={genre} onChange={e=>setGenre(e.target.value)} disabled={busy||Boolean(session)} placeholder="জনরা (Action)" maxLength={100} className="h-11"/>}
 {mediaKind==='video'&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={premium} onChange={e=>setPremium(e.target.checked)} disabled={busy||Boolean(session)}/>VIP</label>}
 <Input aria-label="B2 ফাইল" type="file" accept={mediaKind==='video'?'.mp4,.m4v,.mov,.webm,.mkv,.avi':mediaKind==='subtitle'?'.vtt':'.jpg,.jpeg,.png,.webp'} disabled={busy} onChange={e=>{const f=e.target.files?.[0]??null;const invalid=f?b2FileError(f,mediaKind):null;setError(invalid??'');setFile(invalid?null:f);}}/>
 {file&&<p className="break-words text-xs text-muted-foreground">{file.name} · {formatR2Bytes(file.size)}</p>}
 {(busy||percent>0)&&<div className="space-y-2"><Progress value={percent}/><p role="status" className="text-xs text-muted-foreground">{percent}% · {formatR2Bytes(speed)}/s</p></div>}
 {error&&<p role="alert" className="break-words text-xs text-destructive">{error}</p>}
 </div>}
 <DialogFooter className="gap-2">{busy?<Button type="button" variant="outline" onClick={()=>control.current?.abort()} disabled={percent>=99}><X size={14}/>বিরতি</Button>:<Button type="button" variant="outline" onClick={()=>void cancel()}>{session?'আপলোড বাতিল':'এখন নয়'}</Button>}<Button type="button" disabled={busy||loading||!file} onClick={()=>void upload()}>{busy?<LoaderCircle className="animate-spin" size={14}/>:<CloudUpload size={14}/>} {busy?'আপলোড হচ্ছে…':session?'চালিয়ে যান':'আপলোড করুন'}</Button></DialogFooter>
 </DialogContent></Dialog>;
}