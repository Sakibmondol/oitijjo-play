import { Heart } from "lucide-react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SeriesCard from "@/components/SeriesCard";
import { useAuth } from "@/context/AuthContext";
import { useWatchlist } from "@/hooks/useWatchlist";
import { useSeries } from "@/context/SeriesContext";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";

const Watchlist = () => {
  const { user, loading: authLoading } = useAuth();
  const { watchlist, loading } = useWatchlist();
  const { allSeries } = useSeries();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [user, authLoading, navigate]);

  const savedSeries = allSeries.filter((s) => watchlist.includes(s.id));

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="pt-20 flex items-center justify-center text-muted-foreground">লোড হচ্ছে...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-20 pb-10 container mx-auto px-4">
        <div className="flex items-center gap-2 mb-6">
          <Heart className="text-primary" size={24} />
          <h1 className="font-display text-2xl tracking-wide">আমার ওয়াচলিস্ট</h1>
        </div>

        {savedSeries.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-20">
            <Heart className="mx-auto text-muted-foreground mb-3" size={40} />
            <p className="text-muted-foreground text-sm">আপনার ওয়াচলিস্ট খালি</p>
            <p className="text-muted-foreground text-xs mt-1">সিরিজে ❤️ বাটন চেপে ওয়াচলিস্টে যোগ করুন</p>
          </motion.div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {savedSeries.map((series, i) => (
              <SeriesCard key={series.id} series={series} index={i} />
            ))}
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default Watchlist;
