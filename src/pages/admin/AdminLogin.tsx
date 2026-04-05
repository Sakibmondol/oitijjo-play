import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, User } from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { adminAuth } from "@/lib/admin-auth";

const AdminLogin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    let isMounted = true;

    const checkAdmin = async () => {
      const { data: { session } } = await adminAuth.auth.getSession();

      if (!session?.user) {
        if (isMounted) setCheckingSession(false);
        return;
      }

      const { data } = await adminAuth
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .eq("role", "admin")
        .maybeSingle();

      if (!isMounted) return;

      if (data) {
        navigate("/admin/dashboard");
        return;
      }

      await adminAuth.auth.signOut();
      setCheckingSession(false);
    };

    void checkAdmin();

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { data, error } = await adminAuth.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      toast({
        title: "লগইন ব্যর্থ",
        description: "ইমেইল বা পাসওয়ার্ড ভুল হয়েছে।",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    const { data: roleData } = await adminAuth
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      toast({
        title: "অ্যাক্সেস নেই",
        description: "এই অ্যাকাউন্টের অ্যাডমিন অ্যাক্সেস নেই। শুধুমাত্র অ্যাডমিন ইমেইল দিয়ে লগইন করুন।",
        variant: "destructive",
      });
      await adminAuth.auth.signOut();
      setLoading(false);
      return;
    }

    navigate("/admin/dashboard");
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md glass rounded-2xl p-8"
      >
        <div className="text-center mb-8">
          <h1 className="font-display text-4xl text-gradient mb-2">CINESTREAM</h1>
          <p className="text-muted-foreground text-sm">অ্যাডমিন প্যানেলে লগইন করুন</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
            <input
              type="email"
              placeholder="অ্যাডমিন ইমেইল"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-secondary border border-border rounded-xl pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              required
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
            <input
              type="password"
              placeholder="পাসওয়ার্ড"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-secondary border border-border rounded-xl pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading || checkingSession}
            className="w-full bg-primary text-primary-foreground font-semibold py-3 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {checkingSession ? "চেক হচ্ছে..." : loading ? "লগইন হচ্ছে..." : "লগইন করুন"}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default AdminLogin;
