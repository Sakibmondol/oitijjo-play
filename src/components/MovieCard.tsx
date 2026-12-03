import { Link } from "react-router-dom";
import { Film, Lock, Play } from "lucide-react";
import type { UnifiedMovie } from "@/hooks/useMovieCatalog";

const MovieCard = ({ movie }: { movie: UnifiedMovie }) => (
  <Link to={`/movies/${movie.provider === 'b2' ? 'b2/' : ''}${movie.id}`} className="group block min-w-0">
    <div className="relative mb-2 aspect-[2/3] overflow-hidden rounded-md bg-secondary">
      {movie.poster_url ? <img src={movie.poster_url} alt={movie.title} loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-muted-foreground"><Film size={28} /></div>}
      {movie.is_premium && <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-sm bg-background/90 px-2 py-1 text-[10px] font-semibold text-primary"><Lock size={10} /> VIP</span>}
      <span className="absolute inset-0 flex items-center justify-center bg-background/40 opacity-0 transition-opacity group-hover:opacity-100"><Play className="text-primary" size={30} /></span>
    </div>
    <h3 className="line-clamp-1 text-sm font-semibold" title={movie.title}>{movie.title}</h3>
  </Link>
);

export default MovieCard;
