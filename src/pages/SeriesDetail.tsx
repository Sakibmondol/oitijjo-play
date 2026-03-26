import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Star, Play, Lock, Clock, Calendar, Download } from "lucide-react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { seriesData } from "@/data/series";

const SeriesDetail = () => {
  const { id } = useParams();
  const series = seriesData.find((s) => s.id === id);

  if (!series) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="font-display text-4xl text-foreground mb-4">সিরিজ পাওয়া যায়নি</h1>
          <Link to="/" className="text-primary hover:underline text-sm">হোমে ফিরে যান</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <div className="relative h-[50vh] min-h-[400px]">
        <img src={series.thumbnail} alt={series.title} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/30" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/80 to-transparent" />
      </div>

      <div className="container mx-auto px-4 -mt-40 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-6 transition-colors">
            <ArrowLeft size={14} /> ফিরে যান
          </Link>

          <div className="flex flex-col md:flex-row gap-8">
            <div className="w-48 md:w-56 flex-shrink-0">
              <img
                src={series.thumbnail}
                alt={series.title}
                className="w-full aspect-[2/3] object-cover rounded-xl shadow-[var(--shadow-card)]"
              />
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                {series.genre.map((g) => (
                  <span key={g} className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-[10px] font-medium">
                    {g}
                  </span>
                ))}
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  series.status === "Running" ? "bg-green-500/20 text-green-400" : "bg-muted text-muted-foreground"
                }`}>
                  {series.status === "Running" ? "চলমান" : "সম্পন্ন"}
                </span>
              </div>

              <h1 className="font-display text-4xl md:text-6xl text-foreground mb-3">{series.title}</h1>

              <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                <span className="flex items-center gap-1">
                  <Star size={14} className="fill-yellow-500 text-yellow-500" /> {series.rating}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar size={14} /> {new Date(series.releaseDate).toLocaleDateString("bn-BD")}
                </span>
                <span>{series.episodes.length} এপিসোড</span>
                <span>{(series.views / 1000).toFixed(0)}K ভিউ</span>
              </div>

              <p className="text-foreground/70 text-sm leading-relaxed max-w-lg mb-6">{series.description}</p>

              <div className="flex gap-3">
                <button className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:brightness-110 transition-all">
                  <Play size={16} /> দেখুন
                </button>
                <button className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-secondary text-secondary-foreground font-semibold text-sm hover:bg-secondary/80 transition-all">
                  <Download size={16} /> ডাউনলোড
                </button>
              </div>
            </div>
          </div>

          {/* Episodes */}
          <div className="mt-12">
            <h2 className="font-display text-2xl md:text-3xl text-foreground mb-6">EPISODES</h2>
            <div className="flex flex-col gap-3">
              {series.episodes.map((ep, i) => (
                <motion.div
                  key={ep.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="flex items-center gap-4 p-4 rounded-xl bg-card border border-border hover:border-primary/30 transition-colors group cursor-pointer"
                >
                  <div className="relative w-28 md:w-36 aspect-video rounded-lg overflow-hidden flex-shrink-0">
                    <img src={ep.thumbnail} alt={ep.title} className="w-full h-full object-cover" loading="lazy" />
                    <div className="absolute inset-0 flex items-center justify-center bg-background/40 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Play size={24} className="text-primary" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground font-mono">E{String(ep.number).padStart(2, "0")}</span>
                      {ep.isPremium && <Lock size={12} className="text-yellow-500" />}
                    </div>
                    <h3 className="text-sm font-medium text-foreground truncate">{ep.title}</h3>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                      <Clock size={10} /> {ep.duration}
                    </span>
                  </div>
                  {ep.isPremium ? (
                    <span className="px-3 py-1 rounded-lg bg-yellow-500/10 text-yellow-500 text-[10px] font-bold hidden sm:block">
                      PREMIUM
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-lg bg-green-500/10 text-green-400 text-[10px] font-bold hidden sm:block">
                      FREE
                    </span>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>

      <Footer />
    </div>
  );
};

export default SeriesDetail;
