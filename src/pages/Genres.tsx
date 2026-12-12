import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SeriesCard from "@/components/SeriesCard";
import { useSeries } from "@/context/SeriesContext";
import { collectGenres, genreKey, seriesInGenre } from "@/lib/genres";
import { motion } from "framer-motion";

const Genres = () => {
  const { allSeries, isLoading } = useSeries();
  const [searchParams] = useSearchParams();
  const categoryFromUrl = searchParams.get("category");
  // Genres are free text in the admin form; group spellings like "Drama" /
  // "drama" into one category so a series lands in its genre's place.
  const genreGroups = collectGenres(allSeries);
  const [selectedKey, setSelectedKey] = useState<string | null>(
    categoryFromUrl ? genreKey(categoryFromUrl) : null,
  );

  useEffect(() => {
    if (categoryFromUrl) setSelectedKey(genreKey(categoryFromUrl));
  }, [categoryFromUrl]);

  const selectedGenre = genreGroups.find((g) => g.key === selectedKey) ?? null;
  const filtered = selectedGenre
    ? seriesInGenre(allSeries, selectedGenre.key)
    : allSeries;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-20 pb-10 container mx-auto px-4">
        <h1 className="font-display text-2xl tracking-wide text-foreground mb-4">📂 ক্যাটাগরি</h1>

        {/* Category pills */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          <button onClick={() => setSelectedKey(null)}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors ${!selectedGenre ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>
            সব
          </button>
          {genreGroups.map((genre) => {
            const count = seriesInGenre(allSeries, genre.key).length;
            return (
              <button key={genre.key} onClick={() => setSelectedKey(genre.key)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors ${selectedGenre?.key === genre.key ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>
                {genre.label} <span className="opacity-60">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Selected Category Header */}
        {selectedGenre && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="mb-4 p-3 glass rounded-xl flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg">{selectedGenre.label}</h2>
              <p className="text-[10px] text-muted-foreground">{filtered.length} সিরিজ পাওয়া গেছে</p>
            </div>
            <button onClick={() => setSelectedKey(null)} className="text-[10px] text-primary hover:underline">সব দেখুন</button>
          </motion.div>
        )}

        {isLoading ? (
          <div className="text-center py-16 text-muted-foreground text-sm">লোড হচ্ছে...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground text-sm">কোনো সিরিজ পাওয়া যায়নি</div>
        ) : selectedGenre ? (
          /* Show filtered grid */
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
            {filtered.map((s, i) => (
              <SeriesCard key={s.id} series={s} index={i} />
            ))}
          </div>
        ) : (
          /* Show all categories with their series */
          <div className="space-y-6">
            {genreGroups.map((genre) => {
              const genreSeries = seriesInGenre(allSeries, genre.key);
              if (genreSeries.length === 0) return null;
              return (
                <div key={genre.key}>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-display text-base">{genre.label}</h3>
                    <button onClick={() => setSelectedKey(genre.key)} className="text-[10px] text-primary hover:underline">
                      সব দেখুন ({genreSeries.length}) →
                    </button>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                    {genreSeries.slice(0, 5).map((s, i) => (
                      <SeriesCard key={s.id} series={s} index={i} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default Genres;
