import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Film, Users, MessageSquare, Bell, DollarSign,
  LogOut, Menu, X, TrendingUp, Eye, Star, Plus, Megaphone, PlayCircle, CreditCard, Crown, Package, Settings, HardDrive, Clapperboard
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useSeries } from "@/context/SeriesContext";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { adminAuth } from "@/lib/admin-auth";

const sidebarItems = [
  { icon: LayoutDashboard, label: "ড্যাশবোর্ড", path: "/admin/dashboard" },
  { icon: Film, label: "সিরিজ", path: "/admin/series" },
  { icon: Clapperboard, label: "মুভি", path: "/admin/movies/add" },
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
  { icon: HardDrive, label: "Backblaze B2", path: "/admin/b2-storage" },
  { icon: HardDrive, label: "TeraBox", path: "/admin/terabox-storage" },
  { icon: Settings, label: "সেটিংস", path: "/admin/settings" },
];

const AdminDashboard = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { allSeries } = useSeries();

  const { isAdmin, checking } = useAdminAuth();

  const handleLogout = async () => {
    await adminAuth.auth.signOut();
    navigate("/admin");
  };

  if (checking) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">লোড হচ্ছে...</div>;
  }

  const totalViews = allSeries.reduce((sum, s) => sum + s.views, 0);
  const totalEpisodes = allSeries.reduce((sum, s) => sum + s.seasons.reduce((sSum, season) => sSum + season.episodes.length, 0), 0);

  const stats = [
    { label: "সিরিজ", value: allSeries.length, icon: Film, color: "text-primary" },
    { label: "ভিউজ", value: `${(totalViews / 1000).toFixed(0)}K`, icon: Eye, color: "text-accent" },
    { label: "এপিসোড", value: totalEpisodes, icon: Star, color: "text-yellow-400" },
    { label: "আয়", value: "৳45.2K", icon: DollarSign, color: "text-green-400" },
  ];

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
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                location.pathname === item.path
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              }`}
            >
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
            <h2 className="font-display text-lg tracking-wide">ড্যাশবোর্ড</h2>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/admin/movies/add" className="flex items-center gap-1.5 bg-secondary text-foreground px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-secondary/80 transition-colors">
              <Clapperboard size={14} /> নতুন মুভি
            </Link>
            <Link to="/admin/series/add" className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-xs font-medium hover:opacity-90 transition-opacity">
              <Plus size={14} /> নতুন সিরিজ
            </Link>
          </div>
        </header>

        <div className="p-3 lg:p-6 space-y-5">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {stats.map((stat, i) => (
              <motion.div key={stat.label} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
                className="glass rounded-xl p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <stat.icon className={stat.color} size={18} />
                  <TrendingUp className="text-green-400" size={11} />
                </div>
                <p className="font-display text-2xl">{stat.value}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{stat.label}</p>
              </motion.div>
            ))}
          </div>

          {/* Recent Series Table */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-display text-sm tracking-wide">সাম্প্রতিক সিরিজ</h3>
              <Link to="/admin/series" className="text-[10px] text-primary hover:underline">সব দেখুন →</Link>
            </div>
            <div className="glass rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left px-3 py-2 text-muted-foreground font-medium">সিরিজ</th>
                      <th className="text-left px-3 py-2 text-muted-foreground font-medium hidden sm:table-cell">জনরা</th>
                      <th className="text-left px-3 py-2 text-muted-foreground font-medium">স্ট্যাটাস</th>
                      <th className="text-left px-3 py-2 text-muted-foreground font-medium">রেটিং</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allSeries.slice(0, 6).map((series) => (
                      <tr key={series.id} className="border-b border-border/30 hover:bg-secondary/30 transition-colors">
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <img src={series.thumbnail} alt={series.title} className="w-8 h-8 rounded-md object-cover" />
                            <span className="font-medium text-xs line-clamp-1">{series.title}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 hidden sm:table-cell text-muted-foreground text-[10px]">{series.genre.slice(0, 2).join(", ")}</td>
                        <td className="px-3 py-2">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${
                            series.status === "Running" ? "bg-green-500/10 text-green-400" : "bg-blue-500/10 text-blue-400"
                          }`}>
                            {series.status === "Running" ? "চলমান" : "সম্পন্ন"}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-yellow-400 text-[10px]">⭐ {series.rating}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div>
            <h3 className="font-display text-sm tracking-wide mb-2.5">দ্রুত অ্যাকশন</h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {[
                { label: "সিরিজ যোগ", icon: Film, path: "/admin/series/add" },
                { label: "মুভি যোগ", icon: Clapperboard, path: "/admin/movies/add" },
                { label: "ইউজার", icon: Users, path: "/admin/users" },
                { label: "ফিডব্যাক", icon: MessageSquare, path: "/admin/feedback" },
                { label: "নোটিফিকেশন", icon: Bell, path: "/admin/notifications" },
              ].map((action) => (
                <Link key={action.path} to={action.path} className="glass rounded-xl p-3 hover:bg-secondary/50 transition-colors text-center group">
                  <action.icon className="mx-auto mb-1.5 text-muted-foreground group-hover:text-primary transition-colors" size={20} />
                  <p className="text-[10px] font-medium">{action.label}</p>
                </Link>
              ))}
            </div>
          </div>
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

export default AdminDashboard;
