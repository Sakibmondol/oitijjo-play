import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { adminAuth } from "@/lib/admin-auth";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type MovieOption = { id: string; title: string; description: string; poster_url: string; is_premium: boolean };

export function R2MoviePicker({ value, onChange }: { value: string; onChange: (movieId: string) => void }) {
  const [movies, setMovies] = useState<MovieOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const loadMovies = async () => {
      try {
        const { data, error: queryError } = await adminAuth.functions.invoke("r2-customer-playback", { body: { action: "list-movies" } });
        if (!active) return;
        if (queryError) setError(true);
        else setMovies(Array.isArray(data?.movies) ? data.movies as MovieOption[] : []);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadMovies();
    return () => { active = false; };
  }, [value]);

  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-medium text-muted-foreground">R2 মুভি (ঐচ্ছিক)</label>
      <Select value={value || "external"} onValueChange={(next) => { if (next) onChange(next === "external" ? "" : next); }}>
        <SelectTrigger aria-label="R2 মুভি বেছে নিন" className="h-9 text-xs">
          <SelectValue placeholder={loading ? "মুভি লোড হচ্ছে…" : "R2 মুভি বেছে নিন"} />
        </SelectTrigger>
        <SelectContent className="max-h-[70vh]">
          <SelectItem value="external">আগের ভিডিও লিংক</SelectItem>
          {value && !movies.some((movie) => movie.id === value) && <SelectItem value={value}>আপলোড করা পর্বের ভিডিও</SelectItem>}
          {movies.map((movie) => <SelectItem key={movie.id} value={movie.id}><span className="flex min-w-0 items-center gap-2"><span className="grid h-9 w-7 shrink-0 place-items-center overflow-hidden bg-secondary">{movie.poster_url ? <img src={movie.poster_url} alt="" className="h-full w-full object-cover" /> : null}</span><span className="min-w-0"><span className="block truncate">{movie.title}{movie.is_premium ? " · VIP" : ""}</span>{movie.description ? <span className="block truncate text-[10px] text-muted-foreground">{movie.description}</span> : null}</span></span></SelectItem>)}
        </SelectContent>
      </Select>
      {loading && <p className="flex items-center gap-1 text-[10px] text-muted-foreground"><LoaderCircle size={11} className="animate-spin" /> লোড হচ্ছে…</p>}
      {error && <p className="text-[10px] text-destructive">মুভি তালিকা আনা যায়নি; পুরোনো ভিডিও লিংক অপরিবর্তিত থাকবে।</p>}
      {!loading && !error && movies.length === 0 && <p className="text-[10px] text-muted-foreground">প্রথমে R2 স্টোরেজে মুভি আপলোড করুন।</p>}
      {!loading && movies.length > 0 && <p className="text-[10px] text-muted-foreground">কোনো movie বাছলে তার পাশে দেওয়া পুরোনো URL fallback হিসেবে থাকবে।</p>}
    </div>
  );
}