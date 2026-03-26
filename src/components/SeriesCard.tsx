import { Star, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import type { Series } from "@/data/series";

interface SeriesCardProps {
  series: Series;
  index?: number;
}

const SeriesCard = ({ series, index = 0 }: SeriesCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
      viewport={{ once: true }}
    >
      <Link to={`/series/${series.id}`} className="group block">
        <div className="relative aspect-[2/3] rounded-xl overflow-hidden card-hover">
          <img
            src={series.thumbnail}
            alt={series.title}
            loading="lazy"
            className="w-full h-full object-cover"
            width={640}
            height={960}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          
          <div className="absolute bottom-0 left-0 right-0 p-4 translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
            <div className="flex items-center gap-2 mb-1">
              <Play size={14} className="text-primary" />
              <span className="text-xs text-foreground/80">{series.seasons.reduce((sum, s) => sum + s.episodes.length, 0)} এপিসোড</span>
            </div>
          </div>

          {series.isTrending && (
            <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-primary/90 text-primary-foreground text-[10px] font-bold uppercase">
              Trending
            </div>
          )}

          {series.status === "Running" && (
            <div className="absolute top-3 right-3 w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_2px_rgba(34,197,94,0.4)]" />
          )}
        </div>

        <div className="mt-3 px-1">
          <h3 className="font-semibold text-foreground text-sm truncate">{series.title}</h3>
          <div className="flex items-center gap-2 mt-1">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Star size={10} className="fill-yellow-500 text-yellow-500" />
              {series.rating}
            </span>
            <span className="text-xs text-muted-foreground">•</span>
            <span className="text-xs text-muted-foreground">{series.genre[0]}</span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};

export default SeriesCard;
