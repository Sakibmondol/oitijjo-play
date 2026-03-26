import { Play, Plus, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import heroBanner from "@/assets/hero-banner.jpg";

const HeroBanner = () => {
  return (
    <section className="relative h-[85vh] min-h-[600px] w-full overflow-hidden">
      <img
        src={heroBanner}
        alt="Featured series banner"
        className="absolute inset-0 w-full h-full object-cover"
        width={1920}
        height={1080}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-background/80 via-transparent to-transparent" />

      <div className="relative container mx-auto px-4 h-full flex items-end pb-20">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="max-w-xl"
        >
          <div className="flex items-center gap-2 mb-3">
            <span className="px-2 py-0.5 rounded bg-primary/20 text-primary text-xs font-semibold">TRENDING</span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Star size={12} className="fill-yellow-500 text-yellow-500" /> 4.8
            </span>
            <span className="text-xs text-muted-foreground">2025</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-display tracking-wide text-foreground mb-4">
            ছায়া
          </h1>
          <p className="text-foreground/70 text-sm md:text-base leading-relaxed mb-6 max-w-md">
            একটি রহস্যময় শহরে হারিয়ে যাওয়া এক তরুণীর গল্প। অন্ধকারের আড়ালে লুকিয়ে থাকা সত্য উন্মোচনের এক শ্বাসরুদ্ধকর যাত্রা।
          </p>

          <div className="flex items-center gap-3">
            <Link
              to="/series/1"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:brightness-110 transition-all"
            >
              <Play size={18} /> দেখুন
            </Link>
            <button className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-secondary text-secondary-foreground font-semibold text-sm hover:bg-secondary/80 transition-all">
              <Plus size={18} /> তালিকায় যোগ করুন
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroBanner;
