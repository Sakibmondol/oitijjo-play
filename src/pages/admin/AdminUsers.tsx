import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Film, Users, MessageSquare, Bell, DollarSign,
  LogOut, Menu, X, Megaphone, PlayCircle, CreditCard, Crown, Search, Crown as CrownIcon
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";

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
];

interface UserProfile {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  created_at: string;
  is_premium: boolean;
}

const AdminUsers = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("adminLoggedIn");
    navigate("/admin");
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });

    // Get active subscriptions to determine premium status
    const { data: subs } = await supabase
      .from("user_subscriptions")
      .select("user_id")
      .eq("is_active", true)
      .gte("expires_at", new Date().toISOString());

    const premiumUserIds = new Set(subs?.map(s => s.user_id) || []);

    const result: UserProfile[] = (profiles || []).map(p => ({
      id: p.id,
      user_id: p.user_id,
      display_name: p.display_name,
      avatar_url: p.avatar_url,
      phone: p.phone,
      created_at: p.created_at,
      is_premium: premiumUserIds.has(p.user_id),
    }));

    setUsers(result);
    setLoading(false);
  };

  const filteredUsers = users.filter(u =>
    (u.display_name || "").toLowerCase().includes(search.toLowerCase()) ||
    (u.phone || "").includes(search)
  );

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
              <Users size={20} /> ইউজার ম্যানেজমেন্ট
            </h2>
          </div>
          <span className="text-xs text-muted-foreground">{users.length} জন ইউজার</span>
        </header>

        <div className="p-3 lg:p-6 space-y-4">
          {/* Search */}
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম বা ফোন দিয়ে সার্চ..."
              className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {loading ? (
            <div className="text-center py-10 text-muted-foreground text-sm">লোড হচ্ছে...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-10">
              <Users size={48} className="mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground text-sm">কোনো ইউজার পাওয়া যায়নি</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredUsers.map((user, i) => (
                <motion.div key={user.id}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="glass rounded-xl p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center shrink-0 overflow-hidden">
                      {user.avatar_url ? (
                        <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Users size={16} className="text-muted-foreground" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-sm truncate">{user.display_name || "Unknown"}</span>
                        {user.is_premium && <CrownIcon size={12} className="text-yellow-400 shrink-0" />}
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        {user.phone || "ফোন নেই"} • যোগদান: {new Date(user.created_at).toLocaleDateString("bn-BD")}
                      </p>
                    </div>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                    user.is_premium
                      ? "bg-yellow-500/10 text-yellow-400"
                      : "bg-secondary text-muted-foreground"
                  }`}>
                    {user.is_premium ? "প্রিমিয়াম" : "ফ্রি"}
                  </span>
                </motion.div>
              ))}
            </div>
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

export default AdminUsers;
