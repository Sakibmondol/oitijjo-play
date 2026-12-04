import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { adminAuth } from "@/lib/admin-auth";
import type { Database } from "@/integrations/supabase/types";

export interface Ad {
  id: string;
  title: string;
  type: "banner" | "video" | "popup";
  position: string;
  series_id: string | null;
  image_url: string;
  video_url: string | null;
  link_url: string;
  is_active: boolean;
  schedule_start: string | null;
  schedule_end: string | null;
  views: number;
  clicks: number;
  ad_network: string;
  ad_code: string | null;
  priority: number;
  created_at: string;
  updated_at: string;
}

type AdInsert = Database["public"]["Tables"]["ads"]["Insert"];

export function useAds(position?: string) {
  const queryClient = useQueryClient();

  const { data: ads = [], isLoading } = useQuery({
    queryKey: ["ads", position],
    queryFn: async () => {
      let query = supabase.from("ads").select("*").order("priority", { ascending: false });
      if (position) {
        query = query.eq("is_active", true).eq("position", position);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as unknown as Ad[];
    },
  });

  const addAd = async (ad: Partial<Ad>) => {
    if (!ad.title) throw new Error("বিজ্ঞাপনের শিরোনাম প্রয়োজন।");
    const payload: AdInsert = { ...ad, title: ad.title };
    const { error } = await adminAuth.from("ads").insert(payload);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["ads"] });
  };

  const updateAd = async (id: string, updates: Partial<Ad>) => {
    const { error } = await adminAuth.from("ads").update(updates).eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["ads"] });
  };

  const deleteAd = async (id: string) => {
    const { error } = await adminAuth.from("ads").delete().eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["ads"] });
  };

  const trackView = async (id: string) => {
    try {
      await supabase.rpc("increment_ad_view", { _id: id });
    } catch {
      // Ad impression tracking is best-effort and must not interrupt playback.
    }
  };

  const trackClick = async (id: string) => {
    try {
      await supabase.rpc("increment_ad_click", { _id: id });
    } catch {
      // Ad click tracking is best-effort and must not interrupt navigation.
    }
  };

  // Filter by schedule
  const activeAds = ads.filter((ad) => {
    if (!ad.is_active) return false;
    const now = new Date();
    if (ad.schedule_start && new Date(ad.schedule_start) > now) return false;
    if (ad.schedule_end && new Date(ad.schedule_end) < now) return false;
    return true;
  });

  return { ads, activeAds, isLoading, addAd, updateAd, deleteAd, trackView, trackClick };
}
