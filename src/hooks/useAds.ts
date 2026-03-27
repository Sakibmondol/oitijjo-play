import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Ad {
  id: string;
  title: string;
  type: "banner" | "video" | "popup";
  position: string;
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
    const { error } = await supabase.from("ads" as any).insert(ad as any);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["ads"] });
  };

  const updateAd = async (id: string, updates: Partial<Ad>) => {
    const { error } = await supabase.from("ads" as any).update(updates as any).eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["ads"] });
  };

  const deleteAd = async (id: string) => {
    const { error } = await supabase.from("ads" as any).delete().eq("id", id);
    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["ads"] });
  };

  const trackView = async (id: string) => {
    await supabase.rpc("increment_ad_views" as any, { ad_id: id } as any).catch(() => {
      // fallback: manual increment
      supabase.from("ads" as any).select("views").eq("id", id).single().then(({ data }: any) => {
        if (data) supabase.from("ads" as any).update({ views: (data.views || 0) + 1 } as any).eq("id", id);
      });
    });
  };

  const trackClick = async (id: string) => {
    await supabase.rpc("increment_ad_clicks" as any, { ad_id: id } as any).catch(() => {
      supabase.from("ads" as any).select("clicks").eq("id", id).single().then(({ data }: any) => {
        if (data) supabase.from("ads" as any).update({ clicks: (data.clicks || 0) + 1 } as any).eq("id", id);
      });
    });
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
