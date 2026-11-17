import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Film, Users, MessageSquare, Bell, DollarSign,
  LogOut, Menu, X, Megaphone, PlayCircle, CreditCard, Crown, Clock, UserCheck, Package, HardDrive
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { adminAuth as supabase } from "@/lib/admin-auth";
import { useNavigate } from "react-router-dom";

const sidebarItems = [
  { icon: LayoutDashboard, label: "ড্যাশবোর্ড", path: "/admin/dashboard" },
  { icon: Film, label: "সিরিজ", path: "/admin/series" },
  { icon: Users, label: "ইউজার", path: "/admin/users" },
  { icon: Crown, label: "প্রিমিয়াম মেম্বার", path: "/admin/premium-members" },
  { icon: MessageSquare, label: "ফিডব্যাক", path: "/admin/feedback" },
  { icon: Bell, label: "নোটিফিকেশন", path: "/admin/notifications" },
  { icon: DollarSign, label: "আর্নিংস", path: "/admin/earnings" },
  { icon: Megaphone, label: "অ্যাডস", path: "/admin/ads" },
  { icon: PlayCircle, label: "Watch Ads", path: "/admin/watch-ads" },
  { icon: CreditCard, label: "পেমেন্ট", path: "/admin/payments" },
  { icon: Package, label: "প্যাকেজ সেটিংস", path: "/admin/packages" },
  { icon: HardDrive, label: "R2 স্টোরেজ", path: "/admin/storage" },
];

interface PremiumMember {
  id: string;
  user_id: string;
  plan_id: string;
  starts_at: string;
  expires_at: string;
  is_active: boolean;
  display_name: string | null;
  email: string | null;
  plan_name: string | null;
}

function getTimeRemaining(expiresAt: string) {
  const now = new Date().getTime();
  const expiry = new Date(expiresAt).getTime();
  const diff = expiry - now;

  if (diff <= 0) return { expired: true, text: "মেয়াদ শেষ", days: 0, hours: 0, minutes: 0, seconds: 0 };

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  return { expired: false, text: `${days}দিন ${hours}ঘ ${minutes}মি ${seconds}সে`, days, hours, minutes, seconds };
}

const AdminPremiumMembers = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [members, setMembers] = useState<PremiumMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setTick] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("adminLoggedIn");
    navigate("/admin");
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  // Countdown ticker - update every second
  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchMembers = async () => {
    setLoading(true);
    // Get all active subscriptions
    const { data: subs } = await supabase
      .from("user_subscriptions")
      .select("*")
      .eq("is_active", true)
      .order("expires_at", { ascending: true });

    if (!subs || subs.length === 0) {
      setMembers([]);
      setLoading(false);
      return;
    }

    // Get profiles for these users
    const userIds = [...new Set(subs.map(s => s.user_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, display_name")
      .in("user_id", userIds);

    // Get plan names
    const planIds = [...new Set(subs.map(s => s.plan_id))];
    const { data: plans } = await supabase
      .from("subscription_plans")
      .select("id, name_bn")
      .in("id", planIds);

    const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);
    const planMap = new Map(plans?.map(p => [p.id, p]) || []);

    const result: PremiumMember[] = subs.map(s => ({
      id: s.id,
      user_id: s.user_id,
      plan_id: s.plan_id,
      starts_at: s.starts_at,
      expires_at: s.expires_at,
      is_active: s.is_active,
      display_name: profileMap.get(s.user_id)?.display_name || "Unknown",
      email: null,
      plan_name: planMap.get(s.plan_id)?.name_bn || "Unknown Plan",
    }));

    setMembers(result);
    setLoading(false);
  };

  const handleDeactivate = async (subId: string) => {
    await supabase
      .from("user_subscriptions")
      .update({ is_active: false })
      .eq("id", subId);
    fetchMembers();
  };

  const activeMembers = members.filter(m => {
    const remaining = getTimeRemaining(m.expires_at);
    return !remaining.expired;
  });

  const expiredMembers = members.filter(m => {
    const remaining = getTimeRemaining(m.expires_at);
    return remaining.expired;
  });

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-56 bg-card border-r border-border transform transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 lg:static`}>
        <div className="p-4 border-b border-border flex items-center justify-between">
          <Link to="/" className="font-display text-xl text-gradient">CINESTREAM</Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-muted-foreground"><X size={18} /></button>
        </div>
        <nav className="p-2 space-y-0.5">
          {sidebarItems.map((item) => (
            <Link key={item.path} to={item.path}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                location.pathname === item.path ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              }`}>
              <item.icon size={15} />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="absolute bottom-3 left-2 right-2">
          <button onClick={handleLogout} className="flex items-center gap-2 w-full px-3 py-2.5 rounded-lg text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors">
            <LogOut size={15} /> লগআউট
          </button>
        </div>
      </aside>

      <main className="flex-1 lg:ml-0">
        <header className="sticky top-0 z-40 glass border-b border-border px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-foreground"><Menu size={20} /></button>
            <h2 className="font-display text-lg tracking-wide flex items-center gap-2">
              <Crown size={20} className="text-yellow-400" /> প্রিমিয়াম মেম্বার
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <UserCheck size={14} className="text-green-400" />
            <span>{activeMembers.length} অ্যাক্টিভ</span>
          </div>
        </header>

        <div className="p-3 lg:p-6 space-y-5">
          {loading ? (
            <div className="text-center py-10 text-muted-foreground text-sm">লোড হচ্ছে...</div>
          ) : members.length === 0 ? (
            <div className="text-center py-10">
              <Crown size={48} className="mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground text-sm">কোনো প্রিমিয়াম মেম্বার নেই</p>
            </div>
          ) : (
            <>
              {/* Active Premium Members */}
              {activeMembers.length > 0 && (
                <div>
                  <h3 className="font-display text-sm tracking-wide mb-2.5 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-400"></span>
                    অ্যাক্টিভ প্রিমিয়াম ({activeMembers.length})
                  </h3>
                  <div className="space-y-2">
                    {activeMembers.map((member) => {
                      const remaining = getTimeRemaining(member.expires_at);
                      return (
                        <motion.div key={member.id}
                          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                          className="glass rounded-xl p-3 border border-yellow-500/20">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <Crown size={14} className="text-yellow-400 shrink-0" />
                                <span className="font-medium text-sm truncate">{member.display_name}</span>
                              </div>
                              <p className="text-[10px] text-muted-foreground mb-1.5">
                                প্ল্যান: <span className="text-primary">{member.plan_name}</span>
                              </p>
                              <div className="flex items-center gap-1.5">
                                <Clock size={11} className="text-yellow-400" />
                                <span className="text-[11px] font-mono text-yellow-400">{remaining.text}</span>
                              </div>
                              <div className="mt-1.5 w-full bg-secondary rounded-full h-1.5">
                                <div
                                  className="bg-gradient-to-r from-yellow-400 to-primary h-1.5 rounded-full transition-all"
                                  style={{
                                    width: `${Math.max(5, Math.min(100, (
                                      (new Date(member.expires_at).getTime() - Date.now()) /
                                      (new Date(member.expires_at).getTime() - new Date(member.starts_at).getTime())
                                    ) * 100))}%`
                                  }}
                                />
                              </div>
                              <div className="flex justify-between mt-1 text-[9px] text-muted-foreground">
                                <span>শুরু: {new Date(member.starts_at).toLocaleDateString("bn-BD")}</span>
                                <span>শেষ: {new Date(member.expires_at).toLocaleDateString("bn-BD")}</span>
                              </div>
                            </div>
                            <button
                              onClick={() => handleDeactivate(member.id)}
                              className="text-[9px] px-2 py-1 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors shrink-0"
                            >
                              নিষ্ক্রিয়
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Expired Members */}
              {expiredMembers.length > 0 && (
                <div>
                  <h3 className="font-display text-sm tracking-wide mb-2.5 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-400"></span>
                    মেয়াদ শেষ ({expiredMembers.length})
                  </h3>
                  <div className="space-y-2">
                    {expiredMembers.map((member) => (
                      <div key={member.id} className="glass rounded-xl p-3 opacity-60">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-medium text-xs">{member.display_name}</span>
                            <p className="text-[10px] text-muted-foreground">
                              {member.plan_name} • শেষ: {new Date(member.expires_at).toLocaleDateString("bn-BD")}
                            </p>
                          </div>
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-red-500/10 text-red-400">ফ্রি মেম্বার</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <AnimatePresence>
        {sidebarOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-background/60 backdrop-blur-sm z-40 lg:hidden" />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminPremiumMembers;
