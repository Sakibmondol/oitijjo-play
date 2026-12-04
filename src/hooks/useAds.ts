import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { adminAuth } from "@/lib/admin-auth";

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

export function useAds(position?: string) {
  const queryClient = useQueryClient();

  const { data: ads = [], isLoading } = useQuery({
    queryKey: ["ads", position],
    queryFn: async () => {
      let query = supabase.from("ads" as any).select("*").order("priority", { ascending: false });
      if (position) {
        query = query.eq("is_active", true).eq("position", position);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as unknown as Ad[];
    },
  });

  const addAd = async (ad: Partial<Ad>) => {
    const { error } = await adminAuth.from("ads" as any).insert(ad as any);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["ads"] });
  };

  const updateAd = async (id: string, updates: Partial<Ad>) => {
    const { error } = await adminAuth.from("ads" as any).update(updates as any).eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["ads"] });
  };

  const deleteAd = async (id: string) => {
    const { error } = await adminAuth.from("ads" as any).delete().eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["ads"] });
  };

  const trackView = async (id: string) => {
    try { await supabase.rpc("increment_ad_view" as any, { _id: id } as any); } catch {}
  };

  const trackClick = async (id: string) => {
    try { await supabase.rpc("increment_ad_click" as any, { _id: id } as any); } catch {}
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
