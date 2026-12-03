import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { runtime, server, signed, uuid } from '../_shared/b2.ts';
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
  if(req.method!=='GET')return new Response('Method not allowed',{status:405,headers:corsHeaders});
  try {
    const id=uuid.parse(new URL(req.url).searchParams.get('asset'));const db=server();
    const {data:u}=await db.from('storage_uploads').select('bucket_id,object_key,movie_id').eq('id',id).eq('status','completed').in('media_kind',['poster','thumbnail']).single();
    if(!u?.movie_id)throw new Error();
    const {data:m}=await db.from('b2_movies').select('id').eq('id',u.movie_id).eq('upload_status','uploaded').single();if(!m)throw new Error();
    const b=await runtime(db,u.bucket_id);
    return new Response(null,{status:302,headers:{...corsHeaders,Location:await signed(b,u.object_key),'Cache-Control':'private, max-age=60'}});
  } catch {return new Response('Not found',{status:404,headers:corsHeaders});}
});