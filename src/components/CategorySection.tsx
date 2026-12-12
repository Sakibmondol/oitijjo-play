import { Link } from "react-router-dom";
import { useSeries } from "@/context/SeriesContext";
import { useMovieCatalog } from "@/hooks/useMovieCatalog";
import { collectGenres, collectMovieGenres, genreKey, mergeGenreGroups, moviesInGenre, seriesInGenre } from "@/lib/genres";
import { motion } from "framer-motion";
import { Film, Sword, Heart, Laugh, Ghost, Flame, Sparkles, Drama, Clapperboard } from "lucide-react";

const categoryStyles: Record<string, { gradient: string; icon: React.ElementType }> = {
  "Thriller": { gradient: "from-red-900/90 to-red-600/70", icon: Flame },
  "Drama": { gradient: "from-purple-900/90 to-purple-600/70", icon: Drama },
  "Romance": { gradient: "from-pink-900/90 to-pink-500/70", icon: Heart },
  "Comedy": { gradient: "from-yellow-900/90 to-yellow-600/70", icon: Laugh },
  "Horror": { gradient: "from-gray-900/90 to-gray-600/70", icon: Ghost },
  "Action": { gradient: "from-orange-900/90 to-orange-600/70", icon: Sword },
  "Fantasy": { gradient: "from-indigo-900/90 to-indigo-500/70", icon: Sparkles },
  "Mystery": { gradient: "from-teal-900/90 to-teal-600/70", icon: Ghost },
  "Sci-Fi": { gradient: "from-cyan-900/90 to-cyan-500/70", icon: Sparkles },
  "Crime": { gradient: "from-slate-900/90 to-slate-600/70", icon: Sword },
};

const defaultStyle = { gradient: "from-primary/80 to-accent/60", icon: Clapperboard };

const stylesByKey = Object.fromEntries(
  Object.entries(categoryStyles).map(([name, style]) => [genreKey(name), style]),
);

const CategorySection = () => {
  const { allSeries } = useSeries();
  const { movies } = useMovieCatalog();
  // Group admin genre spellings ("Drama" / "drama") into one category card.
  // Movie genres join the same category list; the Genres page keeps series
  // and movies in separate sections under the category.
  const genreGroups = mergeGenreGroups(collectGenres(allSeries), collectMovieGenres(movies));

  if (genreGroups.length === 0) return null;

  return (
    <section className="py-6">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl md:text-2xl tracking-wide text-foreground">📂 ক্যাটাগরি</h2>
          <Link to="/genres" className="text-[10px] text-primary hover:underline font-medium">সব দেখুন →</Link>
        </div>

        <div className="flex gap-2.5 overflow-x-auto scrollbar-hide pb-2">
          {genreGroups.map((genre, i) => {
            const style = stylesByKey[genre.key] || defaultStyle;
            const Icon = style.icon;
            const inGenre = seriesInGenre(allSeries, genre.key);
            const moviesInThisGenre = moviesInGenre(movies, genre.key);
            const countText = [
              inGenre.length > 0 ? `${inGenre.length} সিরিজ` : "",
              moviesInThisGenre.length > 0 ? `${moviesInThisGenre.length} মুভি` : "",
            ].filter(Boolean).join(" · ");
            // Get a thumbnail from a series in this genre, else a movie poster
            const thumb = inGenre[0]?.thumbnail || moviesInThisGenre[0]?.poster_url;

            return (
              <motion.div
                key={genre.key}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
              >
                <Link
                  to={`/genres?category=${encodeURIComponent(genre.label)}`}
                  className="relative block w-28 h-36 rounded-xl overflow-hidden flex-shrink-0 group"
                >
                  {/* Background thumbnail */}
                  {thumb && <img src={thumb} alt={genre.label} className="absolute inset-0 w-full h-full object-cover" />}
                  {/* Gradient overlay */}
                  <div className={`absolute inset-0 bg-gradient-to-t ${style.gradient}`} />
                  {/* Content */}
                  <div className="relative h-full flex flex-col items-center justify-center text-center p-2">
                    <div className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                      <Icon size={20} className="text-white" />
                    </div>
                    <span className="text-white text-xs font-bold leading-tight">{genre.label}</span>
                    <span className="text-white/60 text-[9px] mt-0.5">{countText}</span>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default CategorySection;
