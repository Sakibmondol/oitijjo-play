import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="border-t border-border bg-card/50 mt-12">
      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <h3 className="font-display text-2xl text-gradient mb-4">CINESTREAM</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              বাংলা ওয়েব সিরিজের সেরা প্ল্যাটফর্ম। সেরা গল্প, সেরা অভিনয়।
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-3">ব্রাউজ</h4>
            <div className="flex flex-col gap-2">
              <Link to="/" className="text-xs text-muted-foreground hover:text-foreground transition-colors">হোম</Link>
              <Link to="/series" className="text-xs text-muted-foreground hover:text-foreground transition-colors">সব সিরিজ</Link>
              <Link to="/genres" className="text-xs text-muted-foreground hover:text-foreground transition-colors">জনরা</Link>
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-3">অ্যাকাউন্ট</h4>
            <div className="flex flex-col gap-2">
              <Link to="/login" className="text-xs text-muted-foreground hover:text-foreground transition-colors">লগইন</Link>
              <Link to="/signup" className="text-xs text-muted-foreground hover:text-foreground transition-colors">সাইনআপ</Link>
              <Link to="/pricing" className="text-xs text-muted-foreground hover:text-foreground transition-colors">প্রিমিয়াম</Link>
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-3">সাপোর্ট</h4>
            <div className="flex flex-col gap-2">
              <Link to="/contact" className="text-xs text-muted-foreground hover:text-foreground transition-colors">যোগাযোগ</Link>
              <Link to="/faq" className="text-xs text-muted-foreground hover:text-foreground transition-colors">FAQ</Link>
              <Link to="/privacy" className="text-xs text-muted-foreground hover:text-foreground transition-colors">গোপনীয়তা</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-border mt-8 pt-6 text-center">
          <p className="text-xs text-muted-foreground">© 2026 CineStream. সর্বস্বত্ব সংরক্ষিত।</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
