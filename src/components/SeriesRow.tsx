import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import SeriesCard from "./SeriesCard";
import type { Series } from "@/data/series";

interface SeriesRowProps {
  title: string;
  series: Series[];
  viewAllLink?: string;
}

const SeriesRow = ({ title, series, viewAllLink }: SeriesRowProps) => {
  return (
    <section className="py-8">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-2xl md:text-3xl tracking-wide text-foreground">
            {title}
          </h2>
          {viewAllLink && (
            <Link
              to={viewAllLink}
              className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 font-medium transition-colors"
            >
              সব দেখুন <ChevronRight size={14} />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {series.map((s, i) => (
            <SeriesCard key={s.id} series={s} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default SeriesRow;
