import { useState, useEffect } from "react";
import { Play, Star, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useSeries } from "@/context/SeriesContext";
import { filterHomeBannerSeries } from "@/lib/home-banner-selection";

const HeroBanner = () => {
  const { allSeries } = useSeries();
  const displaySeries = filterHomeBannerSeries(allSeries).slice(0, 5);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (displaySeries.length <= 1) return;
    const timer = setInterval(() => setCurrent((c) => (c + 1) % displaySeries.length), 5000);
    return () => clearInterval(timer);
  }, [displaySeries.length]);

  const currentIndex = displaySeries.length > 0 ? current % displaySeries.length : 0;
  const series = displaySeries[currentIndex];
  if (!series) return null;

  const prev = () => setCurrent((c) => (c - 1 + displaySeries.length) % displaySeries.length);
  const next = () => setCurrent((c) => (c + 1) % displaySeries.length);

  return (
    <section className="relative h-[75vh] min-h-[420px] w-full overflow-hidden">
      {/* Background Image with crossfade */}
      <AnimatePresence mode="wait">
        <motion.img
          key={series.id}
          src={series.thumbnail}
          alt={series.title}
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8 }}
          className="absolute inset-0 w-full h-full object-cover"
        />
      </AnimatePresence>

      {/* Gradient Overlays */}
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/10" />
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />

      <Link to={`/series/${series.id}`} aria-label={`${series.title} সিরিজ খুলুন`} className="absolute inset-0 z-10 block">
        <span className="sr-only">{series.title}</span>
      </Link>

      {/* Content */}
      <div className="pointer-events-none relative z-20 h-full flex items-end px-4 pb-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={series.id}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5 }}
            className="pointer-events-none max-w-sm"
          >
            {/* Tags */}
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-primary/20 text-primary text-[10px] font-bold tracking-wider">
                ✨ নির্বাচিত
              </span>
              <span className="flex items-center gap-0.5 text-[10px] text-yellow-400">
                <Star size={10} className="fill-yellow-400" /> {series.rating}
              </span>
              <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                <Eye size={10} /> {(series.views / 1000).toFixed(0)}K
              </span>
            </div>

            {/* Title */}
            <h1 className="text-3xl md:text-5xl font-display tracking-wide text-foreground leading-none mb-2">
              {series.title}
            </h1>

            {/* Genre chips */}
            <div className="flex items-center gap-1.5 mb-2">
              {series.genre.slice(0, 3).map((g) => (
                <span key={g} className="px-1.5 py-0.5 rounded bg-secondary/80 text-secondary-foreground text-[9px] font-medium">{g}</span>
              ))}
              <span className="text-[9px] text-muted-foreground">• {series.seasons.length} সিজন</span>
            </div>

            {/* Description */}
            <p className="text-foreground/60 text-xs leading-relaxed mb-4 line-clamp-2">
              {series.description}
            </p>

            {/* CTA */}
            <div className="pointer-events-auto flex items-center gap-2">
              <Link
                to={`/series/${series.id}`}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground font-semibold text-xs hover:brightness-110 transition-all shadow-[var(--shadow-glow)]"
              >
                <Play size={14} /> এখনই দেখুন
              </Link>
              <Link
                to={`/series/${series.id}`}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-secondary/80 text-secondary-foreground font-semibold text-xs hover:bg-secondary transition-all backdrop-blur-sm"
              >
                বিস্তারিত
              </Link>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Navigation Arrows */}
        {displaySeries.length > 1 && (
          <div className="pointer-events-none absolute right-4 bottom-8 flex items-center gap-2">
            <button onClick={prev} className="pointer-events-auto w-8 h-8 rounded-full bg-secondary/60 backdrop-blur-sm flex items-center justify-center text-foreground/70 hover:text-foreground hover:bg-secondary transition-all">
              <ChevronLeft size={16} />
            </button>
            <button onClick={next} className="pointer-events-auto w-8 h-8 rounded-full bg-secondary/60 backdrop-blur-sm flex items-center justify-center text-foreground/70 hover:text-foreground hover:bg-secondary transition-all">
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Dots Indicator */}
      {displaySeries.length > 1 && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
          {displaySeries.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`pointer-events-auto transition-all duration-300 rounded-full ${
                i === currentIndex ? "w-5 h-1.5 bg-primary" : "w-1.5 h-1.5 bg-foreground/30"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default HeroBanner;
