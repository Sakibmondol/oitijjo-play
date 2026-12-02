import { Link } from "react-router-dom";
import MovieCard from "@/components/MovieCard";
import { useR2Movies } from "@/hooks/useR2Movies";

const MoviesRow = () => {
  const { movies, user } = useR2Movies();
  if (!user || movies.length === 0) return null;
  return (
    <section className="mb-6 px-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-xl">🎬 মুভি</h2>
        <Link to="/movies" className="text-xs text-primary">সব দেখুন</Link>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {movies.slice(0, 15).map((m) => <div key={m.id} className="w-28 shrink-0 sm:w-32"><MovieCard movie={m} /></div>)}
      </div>
    </section>
  );
};

export default MoviesRow;
