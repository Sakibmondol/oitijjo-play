import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { authenticated, B2Error, runtime, server, signed, uuid } from '../_shared/b2.ts';
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST')return json({error:'POST প্রয়োজন।'},405);
  try {
    const body=await req.json();
    if(body?.action==='list-movies') {
      z.object({action:z.literal('list-movies')}).strict().parse(body);
      const {data,error}=await server().from('b2_movies').select('id,title,description,poster_url,file_size,is_premium,uploaded_at').eq('upload_status','uploaded').order('uploaded_at',{ascending:false});
      if(error)throw new B2Error('B2 মুভি তালিকা আনা যায়নি।',500);
      return json({movies:data??[]});
    }
    const input=z.object({movieId:uuid,episodeId:uuid.optional()}).strict().parse(body);
    const {db,user}=await authenticated(req);
    const {data,error}=await db.rpc('b2_playback_target',{_movie_id:input.movieId,_episode_id:input.episodeId??null,_user_id:user.id});
    if(error||!data?.[0])throw new B2Error(error?.message??'ভিডিও পাওয়া যায়নি।',error?.code==='42501'?403:404);
    const target=data[0];const b=await runtime(db,target.bucket_id);
    return json({url:await signed(b,target.object_key),expiresIn:900,subtitleUrl:target.subtitle_key?await signed(b,target.subtitle_key):null});
  } catch(e){return json({error:e instanceof z.ZodError?'অনুরোধের তথ্য সঠিক নয়।':e instanceof B2Error?e.message:'B2 ভিডিও সেবা ব্যর্থ হয়েছে।'},e instanceof B2Error?e.status:e instanceof z.ZodError?400:502);}
});