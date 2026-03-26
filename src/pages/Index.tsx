import Navbar from "@/components/Navbar";
import HeroBanner from "@/components/HeroBanner";
import SeriesRow from "@/components/SeriesRow";
import Footer from "@/components/Footer";
import { seriesData } from "@/data/series";

const Index = () => {
  const trendingSeries = seriesData.filter((s) => s.isTrending);
  const popularSeries = [...seriesData].sort((a, b) => b.views - a.views);
  const latestSeries = [...seriesData].sort(
    (a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime()
  );

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <HeroBanner />
      <SeriesRow title="🔥 TRENDING NOW" series={trendingSeries} viewAllLink="/series" />
      <SeriesRow title="⭐ MOST POPULAR" series={popularSeries} viewAllLink="/series" />
      <SeriesRow title="🆕 LATEST RELEASES" series={latestSeries} viewAllLink="/series" />
      <Footer />
    </div>
  );
};

export default Index;
