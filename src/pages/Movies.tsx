import { Link } from "react-router-dom";
import { Film, LoaderCircle } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import MovieCard from "@/components/MovieCard";
import { Button } from "@/components/ui/button";
import { useMovieCatalog } from "@/hooks/useMovieCatalog";

const Movies = () => {
  const { movies, isLoading, isError, refetch, user } = useMovieCatalog();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6">
        <header className="mb-7 flex items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><Film size={15} /> সিনেমা সংগ্রহ</p>
            <h1 className="font-display text-3xl">মুভি</h1>
          </div>
          <span className="text-xs text-muted-foreground">{movies.length.toLocaleString("bn-BD")}টি শিরোনাম</span>
        </header>
        {!user && <div className="mb-5 flex items-center justify-between gap-3 rounded-md border border-border px-4 py-3"><p className="text-xs text-muted-foreground">মুভি চালাতে লগইন করতে হবে।</p><Button asChild variant="outline" size="sm"><Link to="/auth">লগইন করুন</Link></Button></div>}
        {isLoading ? <div className="flex min-h-48 items-center justify-center text-muted-foreground"><LoaderCircle className="mr-2 animate-spin" size={18} /> তালিকা লোড হচ্ছে…</div>
          : isError ? <div role="alert" className="flex flex-col items-center gap-3 border-y border-border py-12 text-center"><p className="text-sm text-destructive">মুভির তালিকা আনা যায়নি।</p><Button variant="outline" size="sm" onClick={() => void refetch()}>আবার চেষ্টা করুন</Button></div>
          : movies.length === 0 ? <div className="border-y border-border py-16 text-center"><Film className="mx-auto mb-3 text-muted-foreground" size={30} /><p className="text-sm">এখনো কোনো মুভি যোগ হয়নি।</p></div>
          : <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">{movies.map((m) => <MovieCard key={m.id} movie={m} />)}</div>}
      </main>
      <Footer />
    </div>
  );
};

export default Movies;
