import { useState } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SeriesCard from "@/components/SeriesCard";
import { useSeries } from "@/context/SeriesContext";

const Genres = () => {
  const { allSeries, isLoading } = useSeries();
  const allGenres = [...new Set(allSeries.flatMap((s) => s.genre))];
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);

  const filtered = selectedGenre
    ? allSeries.filter((s) => s.genre.includes(selectedGenre))
    : allSeries;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-20 pb-10 container mx-auto px-4">
        <h1 className="font-display text-3xl tracking-wide text-foreground mb-6">জনরা</h1>

        <div className="flex flex-wrap gap-2 mb-6">
          <button onClick={() => setSelectedGenre(null)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${!selectedGenre ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>
            সব
          </button>
          {allGenres.map((genre) => (
            <button key={genre} onClick={() => setSelectedGenre(genre)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${selectedGenre === genre ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>
              {genre}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="text-center py-20 text-muted-foreground">লোড হচ্ছে...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">কোনো সিরিজ পাওয়া যায়নি</div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
            {filtered.map((s, i) => (
              <SeriesCard key={s.id} series={s} index={i} />
            ))}
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default Genres;
