import {useQuery} from '@tanstack/react-query';
import {supabase} from '@/integrations/supabase/client';
import {useR2Movies,type CatalogMovie} from '@/hooks/useR2Movies';
export type UnifiedMovie=CatalogMovie&{provider?:'r2'|'b2'};
export function useMovieCatalog(){
 const r2=useR2Movies();
 const b2=useQuery({queryKey:['b2-movies'],queryFn:async()=>{const {data,error}=await supabase.functions.invoke('b2-customer-playback',{body:{action:'list-movies'}});if(error)throw error;if(!Array.isArray(data?.movies))throw new Error('B2 তালিকা পাওয়া যায়নি।');return data.movies as CatalogMovie[];},staleTime:30000,refetchInterval:60000,retry:1});
 const movies:UnifiedMovie[]=[...r2.movies.map(m=>({...m,provider:'r2' as const})),...(b2.data??[]).map(m=>({...m,provider:'b2' as const}))].sort((a,b)=>Date.parse(b.uploaded_at)-Date.parse(a.uploaded_at));
 return {...r2,movies,isLoading:r2.isLoading||b2.isLoading,isError:r2.isError&&b2.isError,partialError:r2.isError||b2.isError,refetch:()=>Promise.all([r2.refetch(),b2.refetch()])};
}