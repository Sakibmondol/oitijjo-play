import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";

export function useWatchlist() {
  const { user } = useAuth();
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWatchlist = useCallback(async () => {
    if (!user) { setWatchlist([]); setLoading(false); return; }
    const { data } = await supabase
      .from("watchlist")
      .select("series_id")
      .eq("user_id", user.id);
    setWatchlist((data as any[] || []).map((d: any) => d.series_id));
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchWatchlist(); }, [fetchWatchlist]);

  const isInWatchlist = (seriesId: string) => watchlist.includes(seriesId);

  const toggleWatchlist = async (seriesId: string) => {
    if (!user) return false;
    if (isInWatchlist(seriesId)) {
      await supabase.from("watchlist").delete().eq("user_id", user.id).eq("series_id", seriesId);
      setWatchlist((prev) => prev.filter((id) => id !== seriesId));
    } else {
      await supabase.from("watchlist").insert({ user_id: user.id, series_id: seriesId } as any);
      setWatchlist((prev) => [...prev, seriesId]);
    }
    return true;
  };

  return { watchlist, loading, isInWatchlist, toggleWatchlist };
}
