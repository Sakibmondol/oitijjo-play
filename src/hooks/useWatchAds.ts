import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { adminAuth } from "@/lib/admin-auth";
import type { Database } from "@/integrations/supabase/types";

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

type WatchAdInsert = Database["public"]["Tables"]["watch_ads"]["Insert"];

export function useWatchAds() {
  const queryClient = useQueryClient();

  const { data: watchAds = [], isLoading } = useQuery({
    queryKey: ["watch_ads"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("watch_ads")
        .select("*")
        .order("priority", { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as WatchAd[];
    },
  });

  const activeWatchAds = watchAds.filter((a) => a.is_active);

  const addWatchAd = async (ad: WatchAdInsert) => {
    const { error } = await adminAuth.from("watch_ads").insert(ad);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["watch_ads"] });
  };

  const updateWatchAd = async (id: string, updates: Partial<WatchAd>) => {
    const { error } = await adminAuth.from("watch_ads").update(updates).eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["watch_ads"] });
  };

  const deleteWatchAd = async (id: string) => {
    const { error } = await adminAuth.from("watch_ads").delete().eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["watch_ads"] });
  };

  const trackView = async (id: string) => {
    try {
      await supabase.rpc("increment_watch_ad_view", { _id: id });
    } catch {
      // Ad impression tracking is best-effort and must not interrupt playback.
    }
  };

  const trackClick = async (id: string) => {
    try {
      await supabase.rpc("increment_watch_ad_click", { _id: id });
    } catch {
      // Ad click tracking is best-effort and must not interrupt navigation.
    }
  };

  // Get a random active watch ad
  const getRandomAd = (): WatchAd | null => {
    if (activeWatchAds.length === 0) return null;
    const idx = Math.floor(Math.random() * activeWatchAds.length);
    return activeWatchAds[idx];
  };

  return { watchAds, activeWatchAds, isLoading, addWatchAd, updateWatchAd, deleteWatchAd, trackView, trackClick, getRandomAd };
}
