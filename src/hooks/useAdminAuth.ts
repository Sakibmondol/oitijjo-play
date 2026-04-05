import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { adminAuth } from "@/lib/admin-auth";

export const useAdminAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const checkAdmin = async (currentUser: User | null) => {
      if (!isMounted) return;

      if (!currentUser) {
        setUser(null);
        setIsAdmin(false);
        setChecking(false);
        navigate("/admin");
        return;
      }

      setUser(currentUser);

      const { data } = await adminAuth
        .from("user_roles")
        .select("role")
        .eq("user_id", currentUser.id)
        .eq("role", "admin")
        .maybeSingle();

      if (!isMounted) return;

      if (!data) {
        setIsAdmin(false);
        await adminAuth.auth.signOut();
        navigate("/admin");
      } else {
        setIsAdmin(true);
      }
      setChecking(false);
    };

    adminAuth.auth.getSession().then(({ data: { session } }) => {
      void checkAdmin(session?.user ?? null);
    });

    const { data: { subscription } } = adminAuth.auth.onAuthStateChange((_event, session) => {
      void checkAdmin(session?.user ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  return { isAdmin, checking, user };
};
