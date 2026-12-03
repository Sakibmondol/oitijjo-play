import {useEffect,useState} from 'react';
import {adminAuth} from '@/lib/admin-auth';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
export function B2MoviePicker({value,onChange}:{value:string;onChange:(id:string)=>void}) {
 const [movies,setMovies]=useState<{id:string;title:string}[]>([]);const [error,setError]=useState(false);
 useEffect(()=>{let active=true;void adminAuth.functions.invoke('b2-customer-playback',{body:{action:'list-movies'}}).then(({data,error})=>{if(active){setMovies(data?.movies??[]);setError(Boolean(error));}});return()=>{active=false;};},[value]);
 return <div className="space-y-1"><label className="text-[10px] text-muted-foreground">B2 ভিডিও (ঐচ্ছিক)</label><Select value={value||'none'} onValueChange={v=>{if(v)onChange(v==='none'?'':v);}}><SelectTrigger aria-label="B2 পর্বের ভিডিও" className="h-9 text-xs"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="none">B2 ভিডিও নয়</SelectItem>{value&&!movies.some(m=>m.id===value)&&<SelectItem value={value}>আপলোড করা B2 ভিডিও</SelectItem>}{movies.map(m=><SelectItem value={m.id} key={m.id}>{m.title}</SelectItem>)}</SelectContent></Select>{error&&<p className="text-[10px] text-destructive">B2 তালিকা আনা যায়নি।</p>}</div>;
}