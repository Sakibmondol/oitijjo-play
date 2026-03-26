import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, Plus, Edit, Trash2, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import { useSeries } from "@/context/SeriesContext";
import { useToast } from "@/hooks/use-toast";

const AdminSeries = () => {
  const { allSeries, deleteSeries } = useSeries();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "Running" | "Completed">("all");

  const filtered = allSeries.filter((s) => {
    const matchSearch = s.title.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "all" || s.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const handleDelete = (id: string, title: string) => {
    deleteSeries(id);
    toast({
      title: "সিরিজ ডিলিট হয়েছে! 🗑️",
      description: `"${title}" সফলভাবে মুছে ফেলা হয়েছে।`,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 lg:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/admin/dashboard" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft size={20} />
          </Link>
          <h2 className="font-display text-2xl tracking-wide">সিরিজ ম্যানেজমেন্ট</h2>
        </div>
        <Link
          to="/admin/series/add"
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium hover:opacity-90 transition-opacity"
        >
          <Plus size={16} />
          <span className="hidden sm:inline">নতুন সিরিজ</span>
        </Link>
      </header>

      <div className="p-4 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
            <input
              type="text"
              placeholder="সিরিজ সার্চ করুন..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-secondary border border-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex gap-2">
            {(["all", "Running", "Completed"] as const).map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  filterStatus === status
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {status === "all" ? "সব" : status === "Running" ? "চলমান" : "সম্পন্ন"}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <p className="text-lg">কোনো সিরিজ পাওয়া যায়নি</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((series, i) => (
              <motion.div
                key={series.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="glass rounded-2xl overflow-hidden"
              >
                <img src={series.thumbnail} alt={series.title} className="w-full h-40 object-cover" />
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-lg">{series.title}</h3>
                      <p className="text-xs text-muted-foreground">{series.genre.join(", ")}</p>
                    </div>
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                      series.status === "Running"
                        ? "bg-green-500/10 text-green-400"
                        : "bg-blue-500/10 text-blue-400"
                    }`}>
                      {series.status === "Running" ? "চলমান" : "সম্পন্ন"}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>⭐ {series.rating}</span>
                    <span>{series.seasons.reduce((sum, s) => sum + s.episodes.length, 0)} এপিসোড</span>
                    <span>{series.seasons.length} সিজন</span>
                    <span>{(series.views / 1000).toFixed(0)}K ভিউজ</span>
                  </div>
                  <div className="flex gap-2">
                    <Link to={`/admin/series/edit/${series.id}`} className="flex-1 flex items-center justify-center gap-1.5 bg-secondary text-foreground px-3 py-2 rounded-xl text-sm hover:bg-secondary/80 transition-colors">
                      <Edit size={14} />
                      এডিট
                    </Link>
                    <button
                      onClick={() => handleDelete(series.id, series.title)}
                      className="flex items-center justify-center gap-1.5 bg-destructive/10 text-destructive px-3 py-2 rounded-xl text-sm hover:bg-destructive/20 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminSeries;
