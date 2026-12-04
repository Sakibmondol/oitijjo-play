import { createContext, useContext, ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { adminAuth } from "@/lib/admin-auth";
import type { Series, Season, Episode } from "@/data/series";

interface SeriesContextType {
  allSeries: Series[];
  isLoading: boolean;
  addSeries: (series: Omit<Series, "id">) => Promise<string>;
  deleteSeries: (id: string) => Promise<void>;
  updateSeries: (id: string, updated: Partial<Series>) => Promise<void>;
  refetch: () => void;
}

const SeriesContext = createContext<SeriesContextType | undefined>(undefined);

// Helper to fetch full series with seasons and episodes
async function fetchAllSeries(): Promise<Series[]> {
  const { data: seriesRows, error: sErr } = await supabase
    .from("series")
    .select("*")
    .order("created_at", { ascending: false });
  if (sErr) throw sErr;

  const { data: seasonRows, error: seErr } = await supabase
    .from("seasons")
    .select("*")
    .order("number");
  if (seErr) throw seErr;

  const { data: episodeRows, error: epErr } = await supabase
    .from("episodes")
    .select("*")
    .order("number");
  if (epErr) throw epErr;

  return (seriesRows || []).map((s) => {
    const seasons: Season[] = (seasonRows || [])
      .filter((se) => se.series_id === s.id)
      .map((se) => ({
        id: se.id,
        number: se.number,
        title: se.title,
        episodes: (episodeRows || [])
          .filter((ep) => ep.season_id === se.id)
          .map((ep) => ({
            id: ep.id,
            number: ep.number,
            title: ep.title,
            duration: ep.duration,
            thumbnail: ep.thumbnail || s.thumbnail || "/placeholder.svg",
            isPremium: ep.is_premium,
            videoUrl: ep.video_url || undefined,
            r2MovieId: ep.r2_movie_id || undefined,
            b2MovieId: ep.b2_movie_id || undefined,
          })),
      }));

    return {
      id: s.id,
      title: s.title,
      description: s.description,
      thumbnail: s.thumbnail || "/placeholder.svg",
      genre: s.genre || [],
      rating: Number(s.rating),
      releaseDate: s.release_date,
      status: s.status as "Running" | "Completed",
      views: s.views,
      isTrending: s.is_trending,
      isHomeBanner: s.is_home_banner ?? false,
      seasons,
    };
  });
}

export const SeriesProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();

  const { data: allSeries = [], isLoading, refetch } = useQuery({
    queryKey: ["series"],
    queryFn: fetchAllSeries,
  });

  // Realtime subscription
  const channelRef = useQuery({
    queryKey: ["series-realtime-setup"],
    queryFn: () => {
      const channel = supabase
        .channel("series-changes")
        .on("postgres_changes", { event: "*", schema: "public", table: "series" }, () => {
          queryClient.invalidateQueries({ queryKey: ["series"] });
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "seasons" }, () => {
          queryClient.invalidateQueries({ queryKey: ["series"] });
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "episodes" }, () => {
          queryClient.invalidateQueries({ queryKey: ["series"] });
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "ads" }, () => {
          queryClient.invalidateQueries({ queryKey: ["ads"] });
        })
        .subscribe();
      return true;
    },
    staleTime: Infinity,
  });

  const addSeries = async (series: Omit<Series, "id">): Promise<string> => {
    // Insert series
    const { data: newSeries, error: sErr } = await adminAuth
      .from("series")
      .insert({
        title: series.title,
        description: series.description,
        thumbnail: series.thumbnail,
        genre: series.genre,
        rating: series.rating,
        release_date: series.releaseDate,
        status: series.status,
        views: series.views || 0,
        is_trending: series.isTrending || false,
        is_home_banner: series.isHomeBanner ?? false,
      })
      .select()
      .single();
    if (sErr) throw sErr;

    // Insert seasons and episodes
    for (const season of series.seasons) {
      const { data: newSeason, error: seErr } = await adminAuth
        .from("seasons")
        .insert({
          series_id: newSeries.id,
          number: season.number,
          title: season.title,
        })
        .select()
        .single();
      if (seErr) throw seErr;

      if (season.episodes.length > 0) {
        const epInserts = season.episodes.map((ep) => ({
          season_id: newSeason.id,
          number: ep.number,
          title: ep.title,
          duration: ep.duration,
          thumbnail: ep.thumbnail || "",
          is_premium: ep.isPremium,
          video_url: ep.videoUrl || "",
          r2_movie_id: ep.r2MovieId || null,
          b2_movie_id: ep.b2MovieId || null,
        }));
        const { error: epErr } = await adminAuth.from("episodes").insert(epInserts);
        if (epErr) throw epErr;
      }
    }

    queryClient.invalidateQueries({ queryKey: ["series"] });
    return newSeries.id;
  };

  const deleteSeries = async (id: string) => {
    const { error } = await adminAuth.from("series").delete().eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["series"] });
  };

  const updateSeries = async (id: string, updated: Partial<Series>) => {
    // Update series table
    const seriesUpdate: Record<string, unknown> = {};
    if (updated.title !== undefined) seriesUpdate.title = updated.title;
    if (updated.description !== undefined) seriesUpdate.description = updated.description;
    if (updated.thumbnail !== undefined) seriesUpdate.thumbnail = updated.thumbnail;
    if (updated.genre !== undefined) seriesUpdate.genre = updated.genre;
    if (updated.rating !== undefined) seriesUpdate.rating = updated.rating;
    if (updated.releaseDate !== undefined) seriesUpdate.release_date = updated.releaseDate;
    if (updated.status !== undefined) seriesUpdate.status = updated.status;
    if (updated.isHomeBanner !== undefined) seriesUpdate.is_home_banner = updated.isHomeBanner;

    if (Object.keys(seriesUpdate).length > 0) {
      const { error } = await adminAuth.from("series").update(seriesUpdate).eq("id", id);
      if (error) throw error;
    }

    // If seasons are updated, delete old and re-insert
    if (updated.seasons) {
      // Delete existing seasons (cascade deletes episodes)
      await adminAuth.from("seasons").delete().eq("series_id", id);

      for (const season of updated.seasons) {
        const { data: newSeason, error: seErr } = await adminAuth
          .from("seasons")
          .insert({
            series_id: id,
            number: season.number,
            title: season.title,
          })
          .select()
          .single();
        if (seErr) throw seErr;

        if (season.episodes.length > 0) {
          const epInserts = season.episodes.map((ep) => ({
            season_id: newSeason.id,
            number: ep.number,
            title: ep.title,
            duration: ep.duration,
            thumbnail: ep.thumbnail || "",
            is_premium: ep.isPremium,
            video_url: ep.videoUrl || "",
            r2_movie_id: ep.r2MovieId || null,
            b2_movie_id: ep.b2MovieId || null,
          }));
          const { error: epErr } = await adminAuth.from("episodes").insert(epInserts);
          if (epErr) throw epErr;
        }
      }
    }

    queryClient.invalidateQueries({ queryKey: ["series"] });
  };

  return (
    <SeriesContext.Provider value={{ allSeries, isLoading, addSeries, deleteSeries, updateSeries, refetch }}>
      {children}
    </SeriesContext.Provider>
  );
};

export const useSeries = () => {
  const ctx = useContext(SeriesContext);
  if (!ctx) throw new Error("useSeries must be used within SeriesProvider");
  return ctx;
};
