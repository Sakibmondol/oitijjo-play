import { useEffect, useState } from "react";
import { Link, useParams, useLocation, useSearchParams } from "react-router-dom";
import { ArrowLeft, Film, LoaderCircle, Lock } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import MovieCard from "@/components/MovieCard";
import { Button } from "@/components/ui/button";
import { requestMovieStream } from "@/hooks/useR2Movies";
import {useMovieCatalog} from '@/hooks/useMovieCatalog';
import {supabase} from '@/integrations/supabase/client';

const MovieWatch = () => {
  const { id = "" } = useParams();
  const { movies, isLoading, user } = useMovieCatalog();
  const location=useLocation();
  const [params]=useSearchParams();
  const b2=location.pathname.startsWith('/movies/b2/');
  const episodeId=params.get('episode');
  const [subtitle,setSubtitle]=useState<string|null>(null);
  const movie = movies.find((m) => m.id === id && (b2 ? m.provider === 'b2' : m.provider !== 'b2'));
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSrc(null); setError(null);
    if (!user || !id) return;
    let cancelled = false;
    const stream = b2 ? supabase.functions.invoke('b2-customer-playback',{body:{movieId:id,...(episodeId?{episodeId}:{})}}).then(async({data,error})=>{
      if(error){const detail='context' in error && error.context instanceof Response?await error.context.json().catch(()=>null):null;throw new Error(detail?.error||error.message);}
      if(typeof data?.url!=='string')throw new Error('B2 ভিডিও চালু করা যায়নি।');
      if(!cancelled)setSubtitle(data.subtitleUrl??null);return data.url as string;
    }):requestMovieStream(id);
    stream
      .then((url) => { if (!cancelled) setSrc(url); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "ভিডিও চালু করা যায়নি।"); });
    window.scrollTo({ top: 0 });
    return () => { cancelled = true; };
  }, [id, user?.id,b2,episodeId]);

  const others = movies.filter((m) => m.id !== id);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-20 sm:px-6">
        <Link to="/movies" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft size={14} /> সব মুভি</Link>
        <>
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
              {!user ? (
                <div className="relative flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                  {movie?.poster_url && <img src={movie.poster_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
                  <p className="relative text-sm">মুভি দেখতে আগে লগইন করুন।</p>
                  <Button asChild size="sm" className="relative"><Link to="/auth">লগইন করুন</Link></Button>
                </div>
              ) : src ? (
                <video key={src} src={src} crossOrigin={b2?'anonymous':undefined} controls autoPlay playsInline controlsList="nodownload" disablePictureInPicture={false}
                  onContextMenu={(e) => e.preventDefault()} poster={movie?.poster_url || undefined} className="h-full w-full"
                  onLoadedMetadata={e=>{if(!b2)return;const position=Number(localStorage.getItem(`b2-watch-${id}`));if(position>0&&position<e.currentTarget.duration-5)e.currentTarget.currentTime=position;}}
                  onTimeUpdate={e=>{if(b2&&Number.isFinite(e.currentTarget.currentTime))localStorage.setItem(`b2-watch-${id}`,String(e.currentTarget.currentTime));}}>
                  {subtitle&&<track src={subtitle} kind="subtitles" srcLang="bn" label="সাবটাইটেল"/>}
                </video>
              ) : error ? (
                <div role="alert" className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-sm">
                  {movie?.is_premium && <Lock className="text-primary" />}
                  <p>{error}</p>
                  {movie?.is_premium && <Button asChild size="sm"><Link to="/pricing">প্রিমিয়াম নিন</Link></Button>}
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground"><LoaderCircle className="mr-2 animate-spin" size={18} /> ভিডিও লোড হচ্ছে…</div>
              )}
            </div>
            <section className="mt-4 border-b border-border pb-5">
              <h1 className="font-display text-3xl">{movie?.title ?? (isLoading ? "…" : "মুভি")}</h1>
              {movie?.description && <p className="mt-2 text-sm text-muted-foreground">{movie.description}</p>}
            </section>
            <section className="mt-6">
              <h2 className="mb-4 flex items-center gap-2 font-display text-2xl"><Film size={18} /> আরও মুভি</h2>
              {others.length === 0 ? <p className="text-sm text-muted-foreground">আর কোনো মুভি নেই।</p> : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
                  {others.map((m) => <MovieCard key={m.id} movie={m} />)}
                </div>
              )}
            </section>
        </>
      </main>
      <Footer />
    </div>
  );
};

export default MovieWatch;
