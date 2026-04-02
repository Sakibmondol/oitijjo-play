import { Star, Play, Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import type { Series } from "@/data/series";
import { useWatchlist } from "@/hooks/useWatchlist";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface SeriesCardProps {
  series: Series;
  index?: number;
}

const SeriesCard = ({ series, index = 0 }: SeriesCardProps) => {
  const { user } = useAuth();
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  const navigate = useNavigate();
  const isFav = isInWatchlist(series.id);

  const handleFav = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) { toast.error("প্রথমে লগইন করুন!"); navigate("/auth"); return; }
    await toggleWatchlist(series.id);
    toast.success(isFav ? "ওয়াচলিস্ট থেকে সরানো হয়েছে" : "ওয়াচলিস্টে যোগ হয়েছে");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
      viewport={{ once: true }}
    >
      <Link to={`/series/${series.id}`} className="group block">
        <div className="relative aspect-[2/3] rounded-lg overflow-hidden card-hover">
          <img
            src={series.thumbnail}
            alt={series.title}
            loading="lazy"
            className="w-full h-full object-cover"
            width={640}
            height={960}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

          {/* Favorite Button */}
          <button onClick={handleFav} className="absolute top-1.5 right-1.5 z-10 p-1 rounded-full bg-background/60 backdrop-blur-sm hover:bg-background/80 transition-colors">
            <Heart size={12} className={isFav ? "fill-red-500 text-red-500" : "text-foreground/70"} />
          </button>
          
          <div className="absolute bottom-0 left-0 right-0 p-2 translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
            <div className="flex items-center gap-1 mb-1">
              <Play size={10} className="text-primary" />
              <span className="text-[10px] text-foreground/80">{series.seasons.reduce((sum, s) => sum + s.episodes.length, 0)} এপিসোড</span>
            </div>
          </div>

          {series.isTrending && (
            <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-primary/90 text-primary-foreground text-[8px] font-bold uppercase">
              Trending
            </div>
          )}

          {series.status === "Running" && (
            <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_6px_2px_rgba(34,197,94,0.4)]" />
          )}
        </div>

        <div className="mt-1.5 px-0.5">
          <h3 className="font-semibold text-foreground text-[11px] leading-tight line-clamp-1">{series.title}</h3>
          <div className="flex items-center gap-1 mt-0.5">
            <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
              <Star size={8} className="fill-yellow-500 text-yellow-500" />
              {series.rating}
            </span>
            <span className="text-[10px] text-muted-foreground">·</span>
            <span className="text-[10px] text-muted-foreground">{series.genre[0]}</span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};

export default SeriesCard;
