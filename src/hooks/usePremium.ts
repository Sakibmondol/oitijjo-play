import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";

export function usePremium() {
  const { user } = useAuth();
  const [isPremium, setIsPremium] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setIsPremium(false);
      setLoading(false);
      return;
    }

    const check = async () => {
      // Deactivate any expired subscriptions
      await supabase
        .from("user_subscriptions")
        .update({ is_active: false })
        .eq("user_id", user.id)
        .eq("is_active", true)
        .lt("expires_at", new Date().toISOString());

      const { data } = await supabase
        .from("user_subscriptions")
        .select("id, expires_at, is_active")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .gte("expires_at", new Date().toISOString())
        .limit(1);
      setIsPremium(!!data && data.length > 0);
      setLoading(false);
    };

    check();
  }, [user]);

  return { isPremium, loading };
}
