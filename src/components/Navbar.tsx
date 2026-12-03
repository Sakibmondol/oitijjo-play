import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Menu, X, User, LogIn, Heart } from "lucide-react";
import NotificationDropdown from "./NotificationDropdown";
import { motion, AnimatePresence } from "framer-motion";
import { useSeries } from "@/context/SeriesContext";
import { useAuth } from "@/context/AuthContext";
import { useMovieCatalog } from "@/hooks/useMovieCatalog";

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const { allSeries } = useSeries();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const searchRef = useRef<HTMLDivElement>(null);

  const filtered = searchQuery.trim()
    ? allSeries.filter((s) =>
        s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.genre.some((g) => g.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : [];
  const { movies } = useMovieCatalog();
  const filteredMovies = searchQuery.trim()
    ? movies.filter((m) => m.title.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 10)
    : [];
  const hasResults = filtered.length > 0 || filteredMovies.length > 0;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (id: string, path = `/series/${id}`) => {
    setSearchQuery("");
    setShowResults(false);
    setIsSearchOpen(false);
    navigate(path);
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="font-display text-3xl tracking-wider text-gradient">
            CINESTREAM
          </Link>

          <div className="hidden md:flex items-center gap-8">
            <Link to="/" className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors">হোম</Link>
            <Link to="/series" className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors">সব সিরিজ</Link>
            <Link to="/movies" className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors">মুভি</Link>
            <Link to="/genres" className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors">জনরা</Link>
            <Link to="/pricing" className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors">প্রিমিয়াম</Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative" ref={searchRef}>
              <AnimatePresence>
                {isSearchOpen && (
                  <motion.input
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 200, opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowResults(true);
                    }}
                    placeholder="সার্চ করুন..."
                    className="bg-secondary border-none rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    autoFocus
                  />
                )}
              </AnimatePresence>

              {showResults && hasResults && isSearchOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 max-h-80 overflow-y-auto bg-card border border-border rounded-xl shadow-xl z-50">
                  {filtered.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => handleSelect(s.id)}
                      className="w-full flex items-center gap-3 p-3 hover:bg-secondary/50 transition-colors text-left"
                    >
                      <img src={s.thumbnail} alt={s.title} className="w-10 h-14 object-cover rounded-md" />
                      <div>
                        <p className="text-sm font-medium text-foreground line-clamp-1">{s.title}</p>
                        <p className="text-[10px] text-muted-foreground">{s.genre.join(", ")}</p>
                      </div>
                    </button>
                  ))}
                  {filteredMovies.map((m) => (
                    <button
                      key={`${m.provider}-${m.id}`}
                      onClick={() => handleSelect(m.id, m.provider === "b2" ? `/movies/b2/${m.id}` : `/movies/${m.id}`)}
                      className="w-full flex items-center gap-3 p-3 hover:bg-secondary/50 transition-colors text-left"
                    >
                      {m.poster_url ? <img src={m.poster_url} alt={m.title} className="w-10 h-14 object-cover rounded-md" /> : <div className="w-10 h-14 rounded-md bg-secondary" />}
                      <div>
                        <p className="text-sm font-medium text-foreground line-clamp-1">{m.title}</p>
                        <p className="text-[10px] text-muted-foreground">মুভি{m.is_premium ? " · VIP" : ""}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {showResults && searchQuery.trim() && !hasResults && isSearchOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-card border border-border rounded-xl shadow-xl z-50 p-4 text-center text-sm text-muted-foreground">
                  কোনো সিরিজ বা মুভি পাওয়া যায়নি
                </div>
              )}
            </div>

            <button
              onClick={() => {
                setIsSearchOpen(!isSearchOpen);
                if (isSearchOpen) {
                  setSearchQuery("");
                  setShowResults(false);
                }
              }}
              className="p-2 rounded-lg text-foreground/70 hover:text-foreground hover:bg-secondary transition-colors"
            >
              <Search size={20} />
            </button>
            <NotificationDropdown />
            {user ? (
              <>
                <Link to="/watchlist" className="p-2 rounded-lg text-foreground/70 hover:text-red-400 hover:bg-secondary transition-colors relative">
                  <Heart size={18} />
                </Link>
                <Link to="/profile" className="p-1 rounded-full border-2 border-primary/40 hover:border-primary transition-colors">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="avatar" className="w-7 h-7 rounded-full object-cover" />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center">
                    <span className="text-xs font-bold text-primary">
                      {profile?.display_name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || "U"}
                    </span>
                  </div>
                )}
              </Link>
              </>
            ) : (
              <Link to="/auth" className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-xs font-medium hover:opacity-90 transition-opacity">
                <LogIn size={14} /> লগইন
              </Link>
            )}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden p-2 rounded-lg text-foreground/70 hover:text-foreground"
            >
              {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden overflow-hidden glass border-t border-border"
          >
            <div className="px-4 py-4 flex flex-col gap-3">
              <Link to="/" className="text-sm font-medium text-foreground/80 py-2" onClick={() => setIsMenuOpen(false)}>হোম</Link>
              <Link to="/series" className="text-sm font-medium text-foreground/80 py-2" onClick={() => setIsMenuOpen(false)}>সব সিরিজ</Link>
              <Link to="/movies" className="text-sm font-medium text-foreground/80 py-2" onClick={() => setIsMenuOpen(false)}>মুভি</Link>
              <Link to="/genres" className="text-sm font-medium text-foreground/80 py-2" onClick={() => setIsMenuOpen(false)}>জনরা</Link>
              <Link to="/pricing" className="text-sm font-medium text-foreground/80 py-2" onClick={() => setIsMenuOpen(false)}>প্রিমিয়াম</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
