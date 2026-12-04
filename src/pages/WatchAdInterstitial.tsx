import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useWatchAds, type WatchAd } from "@/hooks/useWatchAds";
import { ExternalLink, Play, Timer } from "lucide-react";
import { motion } from "framer-motion";

const WatchAdInterstitial = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const videoUrl = searchParams.get("video") || "";
  const { activeWatchAds, isLoading, trackView, trackClick } = useWatchAds();

  const [ad, setAd] = useState<WatchAd | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [adClicked, setAdClicked] = useState(false);

  // Pick a random active watch ad on mount
  useEffect(() => {
    if (!isLoading && activeWatchAds.length > 0) {
      const picked = activeWatchAds[Math.floor(Math.random() * activeWatchAds.length)] ?? null;
      setAd(picked);
      setCountdown(picked.ad_duration || 5);
      trackView(picked.id);
    }
  }, [isLoading, activeWatchAds.length]);

  // Countdown timer
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown > 0]);

  // If no watch ads exist, redirect directly to video
  useEffect(() => {
    if (!isLoading && activeWatchAds.length === 0 && videoUrl) {
      window.open(videoUrl, "_blank");
      navigate(-1);
    }
  }, [isLoading, activeWatchAds.length]);

  const handleAdClick = () => {
    if (ad) {
      trackClick(ad.id);
      window.open(ad.ad_url, "_blank");
      setAdClicked(true);
    }
  };

  const handleWatchVideo = () => {
    if (videoUrl) {
      window.open(videoUrl, "_blank");
    }
    navigate(-1);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Timer size={32} className="mx-auto text-primary animate-spin mb-3" />
          <p className="text-sm text-muted-foreground">লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (!ad) return null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Bar */}
      <div className="bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Play size={16} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">ভিডিও দেখুন</span>
        </div>
        <div className="flex items-center gap-2">
          {countdown > 0 ? (
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted text-muted-foreground text-xs font-mono">
              <Timer size={12} /> {countdown}s অপেক্ষা করুন
            </span>
          ) : (
            <motion.button
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              onClick={handleWatchVideo}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-foreground text-xs font-bold hover:brightness-110 transition-all"
            >
              <Play size={12} /> ভিডিও দেখুন
            </motion.button>
          )}
        </div>
      </div>

      {/* Ad Content */}
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg"
        >
          {/* Ad Card */}
          <div
            onClick={handleAdClick}
            className="bg-card border border-border rounded-2xl overflow-hidden cursor-pointer group hover:border-primary/40 transition-all shadow-lg"
          >
            {ad.thumbnail && (
              <div className="relative aspect-video">
                <img src={ad.thumbnail} alt={ad.title} className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform" />
                <div className="absolute top-2 right-2 px-2 py-1 rounded-full bg-background/80 text-[9px] text-muted-foreground">
                  বিজ্ঞাপন
                </div>
                <div className="absolute inset-0 flex items-center justify-center bg-background/20 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ExternalLink size={32} className="text-primary" />
                </div>
              </div>
            )}
            <div className="p-3">
              <h3 className="text-sm font-semibold text-foreground">{ad.title}</h3>
              <p className="text-[10px] text-primary mt-1 flex items-center gap-1">
                <ExternalLink size={9} /> ক্লিক করে দেখুন
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4 w-full">
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-primary rounded-full"
                initial={{ width: "0%" }}
                animate={{ width: countdown <= 0 ? "100%" : `${((ad.ad_duration - countdown) / ad.ad_duration) * 100}%` }}
                transition={{ duration: 1, ease: "linear" }}
              />
            </div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-[10px] text-muted-foreground">
                {countdown > 0 ? `${countdown} সেকেন্ড পর ভিডিও দেখতে পারবেন` : "✅ এখন ভিডিও দেখতে পারবেন!"}
              </span>
              {adClicked && (
                <span className="text-[10px] text-green-400">✓ অ্যাড দেখা হয়েছে</span>
              )}
            </div>
          </div>

          {/* Video Button (when countdown finished) */}
          {countdown <= 0 && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={handleWatchVideo}
              className="w-full mt-4 flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:brightness-110 transition-all"
            >
              <Play size={16} /> এখন ভিডিও দেখুন
            </motion.button>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default WatchAdInterstitial;
