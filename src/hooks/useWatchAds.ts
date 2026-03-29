import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface WatchAd {
  id: string;
  title: string;
  ad_url: string;
  video_url: string;
  thumbnail: string;
  is_active: boolean;
  priority: number;
  views: number;
  clicks: number;
  ad_duration: number;
  created_at: string;
  updated_at: string;
}

export function useWatchAds() {
  const queryClient = useQueryClient();

  const { data: watchAds = [], isLoading } = useQuery({
    queryKey: ["watch_ads"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("watch_ads" as any)
        .select("*")
        .order("priority", { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as WatchAd[];
    },
  });

  const activeWatchAds = watchAds.filter((a) => a.is_active);

  const addWatchAd = async (ad: Partial<WatchAd>) => {
    const { error } = await supabase.from("watch_ads" as any).insert(ad as any);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["watch_ads"] });
  };

  const updateWatchAd = async (id: string, updates: Partial<WatchAd>) => {
    const { error } = await supabase.from("watch_ads" as any).update(updates as any).eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["watch_ads"] });
  };

  const deleteWatchAd = async (id: string) => {
    const { error } = await supabase.from("watch_ads" as any).delete().eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["watch_ads"] });
  };

  const trackView = async (id: string) => {
    try {
      const { data } = await (supabase.from("watch_ads" as any).select("views").eq("id", id).single() as any);
      if (data) await (supabase.from("watch_ads" as any).update({ views: ((data as any).views || 0) + 1 }).eq("id", id) as any);
    } catch {}
  };

  const trackClick = async (id: string) => {
    try {
      const { data } = await (supabase.from("watch_ads" as any).select("clicks").eq("id", id).single() as any);
      if (data) await (supabase.from("watch_ads" as any).update({ clicks: ((data as any).clicks || 0) + 1 }).eq("id", id) as any);
    } catch {}
  };

  // Get a random active watch ad
  const getRandomAd = (): WatchAd | null => {
    if (activeWatchAds.length === 0) return null;
    const idx = Math.floor(Math.random() * activeWatchAds.length);
    return activeWatchAds[idx];
  };

  return { watchAds, activeWatchAds, isLoading, addWatchAd, updateWatchAd, deleteWatchAd, trackView, trackClick, getRandomAd };
}
