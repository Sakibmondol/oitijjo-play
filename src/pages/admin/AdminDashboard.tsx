import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Film, Users, MessageSquare, Bell, DollarSign,
  LogOut, Menu, X, TrendingUp, Eye, Star, Plus
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { seriesData } from "@/data/series";

const sidebarItems = [
  { icon: LayoutDashboard, label: "ড্যাশবোর্ড", path: "/admin/dashboard" },
  { icon: Film, label: "সিরিজ ম্যানেজ", path: "/admin/series" },
  { icon: Users, label: "ইউজার ম্যানেজ", path: "/admin/users" },
  { icon: MessageSquare, label: "ফিডব্যাক", path: "/admin/feedback" },
  { icon: Bell, label: "নোটিফিকেশন", path: "/admin/notifications" },
  { icon: DollarSign, label: "আর্নিংস", path: "/admin/earnings" },
];

const AdminDashboard = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    localStorage.removeItem("adminLoggedIn");
    navigate("/admin");
  };

  const totalViews = seriesData.reduce((sum, s) => sum + s.views, 0);
  const totalEpisodes = seriesData.reduce((sum, s) => sum + s.episodes.length, 0);

  const stats = [
    { label: "মোট সিরিজ", value: seriesData.length, icon: Film, color: "text-primary" },
    { label: "মোট ভিউজ", value: `${(totalViews / 1000).toFixed(0)}K`, icon: Eye, color: "text-accent" },
    { label: "মোট এপিসোড", value: totalEpisodes, icon: Star, color: "text-yellow-400" },
    { label: "মোট আয়", value: "৳45,200", icon: DollarSign, color: "text-green-400" },
  ];

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border transform transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 lg:static`}>
        <div className="p-5 border-b border-border flex items-center justify-between">
          <Link to="/" className="font-display text-2xl text-gradient">CINESTREAM</Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-muted-foreground">
            <X size={20} />
          </button>
        </div>
        <nav className="p-4 space-y-1">
          {sidebarItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                location.pathname === item.path
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              }`}
            >
              <item.icon size={18} />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="absolute bottom-4 left-4 right-4">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut size={18} />
            লগআউট
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:ml-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-40 glass border-b border-border px-4 lg:px-8 py-4 flex items-center justify-between">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-foreground">
            <Menu size={24} />
          </button>
          <h2 className="font-display text-2xl tracking-wide">অ্যাডমিন ড্যাশবোর্ড</h2>
          <div className="flex items-center gap-3">
            <Link
              to="/admin/series/add"
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium hover:opacity-90 transition-opacity"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">নতুন সিরিজ</span>
            </Link>
          </div>
        </header>

        <div className="p-4 lg:p-8 space-y-8">
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="glass rounded-2xl p-5"
              >
                <div className="flex items-center justify-between mb-3">
                  <stat.icon className={stat.color} size={22} />
                  <TrendingUp className="text-green-400" size={14} />
                </div>
                <p className="font-display text-3xl">{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
              </motion.div>
            ))}
          </div>

          {/* Recent Series */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-xl tracking-wide">সাম্প্রতিক সিরিজ</h3>
              <Link to="/admin/series" className="text-sm text-primary hover:underline">সব দেখুন</Link>
            </div>
            <div className="glass rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left px-5 py-3 text-muted-foreground font-medium">সিরিজ</th>
                      <th className="text-left px-5 py-3 text-muted-foreground font-medium hidden sm:table-cell">জনরা</th>
                      <th className="text-left px-5 py-3 text-muted-foreground font-medium">স্ট্যাটাস</th>
                      <th className="text-left px-5 py-3 text-muted-foreground font-medium hidden sm:table-cell">ভিউজ</th>
                      <th className="text-left px-5 py-3 text-muted-foreground font-medium">রেটিং</th>
                    </tr>
                  </thead>
                  <tbody>
                    {seriesData.map((series) => (
                      <tr key={series.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <img src={series.thumbnail} alt={series.title} className="w-10 h-10 rounded-lg object-cover" />
                            <span className="font-medium">{series.title}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3 hidden sm:table-cell text-muted-foreground">{series.genre.join(", ")}</td>
                        <td className="px-5 py-3">
                          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                            series.status === "Running"
                              ? "bg-green-500/10 text-green-400"
                              : "bg-blue-500/10 text-blue-400"
                          }`}>
                            {series.status === "Running" ? "চলমান" : "সম্পন্ন"}
                          </span>
                        </td>
                        <td className="px-5 py-3 hidden sm:table-cell text-muted-foreground">{(series.views / 1000).toFixed(0)}K</td>
                        <td className="px-5 py-3">
                          <span className="text-yellow-400">⭐ {series.rating}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div>
            <h3 className="font-display text-xl tracking-wide mb-4">দ্রুত অ্যাকশন</h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "নতুন সিরিজ যোগ", icon: Film, path: "/admin/series/add" },
                { label: "ইউজার ম্যানেজ", icon: Users, path: "/admin/users" },
                { label: "ফিডব্যাক দেখুন", icon: MessageSquare, path: "/admin/feedback" },
                { label: "নোটিফিকেশন পাঠান", icon: Bell, path: "/admin/notifications" },
              ].map((action) => (
                <Link
                  key={action.path}
                  to={action.path}
                  className="glass rounded-2xl p-5 hover:bg-secondary/50 transition-colors text-center group"
                >
                  <action.icon className="mx-auto mb-3 text-muted-foreground group-hover:text-primary transition-colors" size={28} />
                  <p className="text-sm font-medium">{action.label}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Overlay for mobile sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-background/60 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminDashboard;
