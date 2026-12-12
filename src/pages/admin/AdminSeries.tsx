import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, Plus, Edit, Trash2, ArrowLeft, Star, Clapperboard } from "lucide-react";
import { motion } from "framer-motion";
import { useSeries } from "@/context/SeriesContext";
import { useToast } from "@/hooks/use-toast";

const AdminSeries = () => {
  const { allSeries, deleteSeries, isLoading } = useSeries();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "Running" | "Completed">("all");
  const [deleting, setDeleting] = useState<string | null>(null);

  const filtered = allSeries.filter((s) => {
    const matchSearch = s.title.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "all" || s.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const handleDelete = async (id: string, title: string) => {
    setDeleting(id);
    try {
      await deleteSeries(id);
      toast({ title: "ডিলিট হয়েছে! 🗑️", description: `"${title}" মুছে ফেলা হয়েছে।` });
    } catch {
      toast({ title: "ত্রুটি!", description: "ডিলিট করতে সমস্যা হয়েছে।", variant: "destructive" });
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link to="/admin/dashboard" className="text-muted-foreground hover:text-foreground"><ArrowLeft size={18} /></Link>
          <h2 className="font-display text-lg tracking-wide">সিরিজ ম্যানেজমেন্ট</h2>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/admin/movies/add" className="flex items-center gap-1.5 bg-secondary text-foreground px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-secondary/80 transition-colors">
            <Clapperboard size={13} /> মুভি যোগ
          </Link>
          <Link to="/admin/series/add" className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-xs font-medium hover:opacity-90 transition-opacity">
            <Plus size={13} /> যোগ করুন
          </Link>
        </div>
      </header>

      <div className="p-3 lg:p-6 space-y-4">
        {/* Search & Filter */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
            <input type="text" placeholder="সার্চ..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-secondary border border-border rounded-lg pl-8 pr-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
          </div>
          <div className="flex gap-1">
            {(["all", "Running", "Completed"] as const).map((status) => (
              <button key={status} onClick={() => setFilterStatus(status)}
                className={`px-2.5 py-2 rounded-lg text-[10px] font-medium transition-colors ${filterStatus === status ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                {status === "all" ? "সব" : status === "Running" ? "চলমান" : "সম্পন্ন"}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-16 text-muted-foreground text-sm">লোড হচ্ছে...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground text-sm">কোনো সিরিজ নেই</div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
            {filtered.map((series, i) => (
              <motion.div key={series.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }}
                className="glass rounded-lg overflow-hidden group">
                <div className="relative">
                  <img src={series.thumbnail} alt={series.title} className="w-full h-20 object-cover" />
                  <span className={`absolute top-1 right-1 text-[7px] px-1 py-0.5 rounded font-bold ${
                    series.status === "Running" ? "bg-green-500/80 text-white" : "bg-blue-500/80 text-white"
                  }`}>
                    {series.status === "Running" ? "চলমান" : "সম্পন্ন"}
                  </span>
                </div>
                <div className="p-1.5 space-y-1">
                  <h3 className="font-medium text-[10px] leading-tight line-clamp-1">{series.title}</h3>
                  <div className="flex items-center gap-1 text-[8px] text-muted-foreground">
                    <Star size={7} className="fill-yellow-500 text-yellow-500" /> {series.rating}
                    <span>· {series.seasons.length}সি</span>
                  </div>
                  <div className="flex gap-1">
                    <Link to={`/admin/series/edit/${series.id}`} className="flex-1 flex items-center justify-center gap-0.5 bg-secondary text-foreground py-1 rounded text-[8px] hover:bg-secondary/80 transition-colors">
                      <Edit size={8} /> এডিট
                    </Link>
                    <button onClick={() => handleDelete(series.id, series.title)} disabled={deleting === series.id}
                      className="flex items-center justify-center bg-destructive/10 text-destructive px-1.5 py-1 rounded text-[8px] hover:bg-destructive/20 transition-colors disabled:opacity-50">
                      <Trash2 size={8} />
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
