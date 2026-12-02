import Navbar from "@/components/Navbar";
import HeroBanner from "@/components/HeroBanner";
import CategorySection from "@/components/CategorySection";
import SeriesRow from "@/components/SeriesRow";
import Footer from "@/components/Footer";
import AdBanner from "@/components/AdBanner";
import MoviesRow from "@/components/MoviesRow";
import { useSeries } from "@/context/SeriesContext";

const Index = () => {
  const { allSeries } = useSeries();
  const trendingSeries = allSeries.filter((s) => s.isTrending);
  const popularSeries = [...allSeries].sort((a, b) => b.views - a.views);
  const latestSeries = [...allSeries].sort(
    (a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime()
  );
  const runningSeries = allSeries.filter((s) => s.status === "Running");

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <HeroBanner />
      <div className="-mt-4 relative z-10">
        {/* Top Ad */}
        <div className="px-4 mb-3"><AdBanner position="homepage_top" /></div>
        <CategorySection />
        <MoviesRow />
        {allSeries.length > 0 && <SeriesRow title="📺 ওয়েব সিরিজ" series={latestSeries} viewAllLink="/series" />}
        {trendingSeries.length > 0 && <SeriesRow title="🔥 ট্রেন্ডিং" series={trendingSeries} viewAllLink="/series" />}
        {/* Middle Ad */}
        <div className="px-4 my-3"><AdBanner position="homepage_middle" /></div>
        <SeriesRow title="⭐ জনপ্রিয়" series={popularSeries} viewAllLink="/series" />
        <SeriesRow title="🆕 নতুন রিলিজ" series={latestSeries} viewAllLink="/series" />
        {/* Between Content Ad */}
        <div className="px-4 my-3"><AdBanner position="between_content" /></div>
        {runningSeries.length > 0 && <SeriesRow title="▶️ চলমান সিরিজ" series={runningSeries} viewAllLink="/series" />}

        {/* Sidebar Ad */}
        <div className="px-4 mt-4 lg:max-w-sm lg:ml-auto">
          <AdBanner position="sidebar" />
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Index;
