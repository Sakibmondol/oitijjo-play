import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, Menu, X, User, Bell } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="font-display text-3xl tracking-wider text-gradient">
            CINESTREAM
          </Link>

          <div className="hidden md:flex items-center gap-8">
            <Link to="/" className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors">
              হোম
            </Link>
            <Link to="/series" className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors">
              সব সিরিজ
            </Link>
            <Link to="/genres" className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors">
              জনরা
            </Link>
            <Link to="/pricing" className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors">
              প্রিমিয়াম
            </Link>
            <Link to="/admin" className="text-sm font-medium text-primary hover:text-primary/80 transition-colors">
              অ্যাডমিন
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <AnimatePresence>
              {isSearchOpen && (
                <motion.input
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 200, opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  type="text"
                  placeholder="সার্চ করুন..."
                  className="bg-secondary border-none rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              )}
            </AnimatePresence>
            <button
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="p-2 rounded-lg text-foreground/70 hover:text-foreground hover:bg-secondary transition-colors"
            >
              <Search size={20} />
            </button>
            <button className="p-2 rounded-lg text-foreground/70 hover:text-foreground hover:bg-secondary transition-colors relative">
              <Bell size={20} />
              <span className="absolute top-1 right-1 w-2 h-2 bg-primary rounded-full" />
            </button>
            <button className="p-2 rounded-lg text-foreground/70 hover:text-foreground hover:bg-secondary transition-colors">
              <User size={20} />
            </button>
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
              <Link to="/genres" className="text-sm font-medium text-foreground/80 py-2" onClick={() => setIsMenuOpen(false)}>জনরা</Link>
              <Link to="/pricing" className="text-sm font-medium text-foreground/80 py-2" onClick={() => setIsMenuOpen(false)}>প্রিমিয়াম</Link>
              <Link to="/admin" className="text-sm font-medium text-primary py-2" onClick={() => setIsMenuOpen(false)}>অ্যাডমিন</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
