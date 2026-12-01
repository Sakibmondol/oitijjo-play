import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink, Film, LoaderCircle, Lock, Play } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";

type CatalogMovie = {
  id: string;
  title: string;
  description: string;
  poster_url: string;
  file_size: number;
  is_premium: boolean;
  uploaded_at: string;
};

const MOVIES_QUERY_KEY = ["r2-movies"] as const;

async function fetchMovieCatalog(): Promise<CatalogMovie[]> {
  const { data, error } = await supabase.functions.invoke("r2-customer-playback", { body: { action: "list-movies" } });
  if (error) throw new Error(error.message || "মুভির তালিকা আনা যায়নি।");
  if (!Array.isArray(data?.movies)) throw new Error("মুভির তালিকার উত্তর সঠিক নয়।");
  return data.movies as CatalogMovie[];
}

async function requestMovieLink(movieId: string) {
  const { data, error } = await supabase.functions.invoke("r2-customer-playback", { body: { movieId } });
  if (error) {
    let message = error.message;
    if ("context" in error && error.context instanceof Response) {
      const detail = await error.context.clone().json().catch(() => null) as { error?: string } | null;
      message = detail?.error || message;
    }
    throw new Error(message);
  }
  if (!data || typeof data.url !== "string") throw new Error("ভিডিওর নিরাপদ লিংক তৈরি হয়নি।");
  return data.url as string;
}

const Movies = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: movies = [], isLoading: loading, isError, refetch } = useQuery({
    queryKey: MOVIES_QUERY_KEY,
    queryFn: fetchMovieCatalog,
    staleTime: 30_000,
    retry: 1,
    enabled: Boolean(user),
  });
  const [openingId, setOpeningId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let hasSubscribed = false;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const queueRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void queryClient.invalidateQueries({ queryKey: MOVIES_QUERY_KEY });
      }, 150);
    };
    const channel = supabase.channel("r2-movies", { config: { private: true } })
      .on("broadcast", { event: "catalog_changed" }, queueRefresh)
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (hasSubscribed) {
          void queryClient.invalidateQueries({ queryKey: MOVIES_QUERY_KEY });
          return;
        }
        hasSubscribed = true;
        const queryState = queryClient.getQueryState(MOVIES_QUERY_KEY);
        const stale = !queryState?.dataUpdatedAt || Date.now() - queryState.dataUpdatedAt > 10_000;
        if (stale && queryState?.fetchStatus !== "fetching") {
          void queryClient.invalidateQueries({ queryKey: MOVIES_QUERY_KEY });
        }
      });
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      void supabase.removeChannel(channel);
    };
  }, [queryClient, user?.id]);

  const watchMovie = async (movie: CatalogMovie) => {
    if (!user) { toast.error("মুভি দেখতে আগে লগইন করুন।"); navigate("/auth"); return; }
    const blank = window.open("about:blank", "_blank");
    if (blank) blank.opener = null;
    setOpeningId(movie.id);
    try {
      const url = await requestMovieLink(movie.id);
      if (blank) blank.location.replace(url);
      else window.location.assign(url);
    } catch (error) {
      blank?.close();
      toast.error(error instanceof Error ? error.message : "ভিডিও চালু করা যায়নি।");
    } finally { setOpeningId(null); }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6">
        <header className="mb-7 flex items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><Film size={15} /> সিনেমা সংগ্রহ</p>
            <h1 className="font-display text-3xl">মুভি</h1>
          </div>
          <span className="text-xs text-muted-foreground">{movies.length.toLocaleString("bn-BD")}টি শিরোনাম</span>
        </header>
        {loading ? <div className="flex min-h-48 items-center justify-center text-muted-foreground"><LoaderCircle className="mr-2 animate-spin" size={18} /> তালিকা লোড হচ্ছে…</div>
          : !user ? <div className="flex flex-col items-center gap-3 border-y border-border py-12 text-center"><p className="text-sm">মুভির তালিকা দেখতে আগে লগইন করুন।</p><Button variant="outline" size="sm" onClick={() => navigate("/auth")}>লগইন করুন</Button></div>
          : isError ? <div role="alert" className="flex flex-col items-center gap-3 border-y border-border py-12 text-center"><p className="text-sm text-destructive">মুভির তালিকা আনা যায়নি।</p><Button variant="outline" size="sm" onClick={() => void refetch()}>আবার চেষ্টা করুন</Button></div>
          : movies.length === 0 ? <div className="border-y border-border py-16 text-center"><Film className="mx-auto mb-3 text-muted-foreground" size={30} /><p className="text-sm">এখনো কোনো মুভি যোগ হয়নি।</p></div>
            : <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {movies.map((movie) => (
                <article key={movie.id} className="min-w-0">
                  <div className="relative mb-2 aspect-[2/3] overflow-hidden rounded-md bg-secondary">
                    {movie.poster_url ? <img src={movie.poster_url} alt={movie.title} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted-foreground"><Film size={28} /></div>}
                    {movie.is_premium && <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-sm bg-background/90 px-2 py-1 text-[10px] font-semibold text-primary"><Lock size={10} /> VIP</span>}
                  </div>
                  <h2 className="line-clamp-1 text-sm font-semibold" title={movie.title}>{movie.title}</h2>
                  {movie.description && <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{movie.description}</p>}
                  <Button size="sm" className="mt-2 w-full" onClick={() => void watchMovie(movie)} disabled={openingId === movie.id}>
                    {openingId === movie.id ? <LoaderCircle className="animate-spin" /> : <><Play size={14} /> <span>দেখুন</span></>}
                    <ExternalLink size={12} />
                  </Button>
                </article>
              ))}
            </div>}
      </main>
      <Footer />
    </div>
  );
};

export default Movies;