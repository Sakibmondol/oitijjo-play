import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";

export type CatalogMovie = {
  id: string;
  title: string;
  description: string;
  poster_url: string;
  file_size: number;
  is_premium: boolean;
  uploaded_at: string;
};

export const MOVIES_QUERY_KEY = ["r2-movies"] as const;

async function fetchMovieCatalog(): Promise<CatalogMovie[]> {
  const { data, error } = await supabase.functions.invoke("r2-customer-playback", { body: { action: "list-movies" } });
  if (error) throw new Error(error.message || "মুভির তালিকা আনা যায়নি।");
  if (!Array.isArray(data?.movies)) throw new Error("মুভির তালিকার উত্তর সঠিক নয়।");
  return data.movies as CatalogMovie[];
}

export async function requestMovieStream(movieId: string) {
  const { data, error } = await supabase.functions.invoke("r2-customer-playback", { body: { movieId } });
  if (error) {
    let message = error.message;
    if ("context" in error && error.context instanceof Response) {
      const detail = await error.context.clone().json().catch(() => null) as { error?: string } | null;
      message = detail?.error || message;
    }
    throw new Error(message);
  }
  if (!data || typeof data.url !== "string") throw new Error("ভিডিও চালু করা যায়নি।");
  return data.url as string;
}

export function useR2Movies() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: MOVIES_QUERY_KEY,
    queryFn: fetchMovieCatalog,
    staleTime: 30_000,
    retry: 1,
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (!user) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void queryClient.invalidateQueries({ queryKey: MOVIES_QUERY_KEY }), 150);
    };
    const live = supabase.channel("r2-movies", { config: { private: true } })
      .on("broadcast", { event: "catalog_changed" }, refresh)
      .subscribe();
    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(live);
    };
  }, [queryClient, user?.id]);

  return { ...query, movies: query.data ?? [], user };
}
