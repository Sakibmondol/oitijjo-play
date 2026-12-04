import { useEffect, useRef, useState } from "react";
import { useAds, Ad } from "@/hooks/useAds";
import { usePremium } from "@/hooks/usePremium";
import { filterAdsForSeries } from "@/lib/ad-targeting";
import { X } from "lucide-react";

interface AdBannerProps {
  position: string;
  seriesId?: string;
  className?: string;
}

const AdBanner = ({ position, seriesId, className = "" }: AdBannerProps) => {
  const { activeAds, trackView, trackClick } = useAds(position);
  const { isPremium } = usePremium();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const viewedRef = useRef<Set<string>>(new Set());

  // Pick top priority ad not dismissed
  const visibleAds = filterAdsForSeries(activeAds, seriesId).filter(a => !dismissed.includes(a.id));
  const ad = visibleAds[0];

  useEffect(() => {
    if (ad && !viewedRef.current.has(ad.id)) {
      viewedRef.current.add(ad.id);
      trackView(ad.id);
    }
  }, [ad?.id]);

  if (!ad || isPremium) return null;

  const handleClick = () => {
    trackClick(ad.id);
    if (ad.link_url) window.open(ad.link_url, "_blank");
  };

  if (ad.ad_network !== "custom" && ad.ad_code) {
    return (
      <div className={`relative ${className}`}>
        <div dangerouslySetInnerHTML={{ __html: ad.ad_code }} />
      </div>
    );
  }

  if (ad.type === "popup") {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/60 backdrop-blur-sm" onClick={() => setDismissed([...dismissed, ad.id])}>
        <div className="relative max-w-sm w-full mx-4 rounded-2xl overflow-hidden shadow-2xl border border-border" onClick={e => e.stopPropagation()}>
          <button onClick={() => setDismissed([...dismissed, ad.id])} className="absolute top-2 right-2 z-10 bg-background/80 rounded-full p-1">
            <X size={14} />
          </button>
          <div onClick={handleClick} className="cursor-pointer">
            {ad.type === "popup" && ad.image_url && (
              <img src={ad.image_url} alt={ad.title} className="w-full" />
            )}
          </div>
        </div>
      </div>
    );
  }

  if (ad.type === "video" && ad.video_url) {
    return (
      <div className={`relative rounded-xl overflow-hidden ${className}`}>
        <video src={ad.video_url} autoPlay muted loop playsInline className="w-full h-auto max-h-40 object-cover" onClick={handleClick} />
        <span className="absolute top-1 right-1 text-[8px] bg-background/60 text-muted-foreground px-1.5 py-0.5 rounded">বিজ্ঞাপন</span>
      </div>
    );
  }

  // Banner
  return (
    <div className={`relative rounded-xl overflow-hidden cursor-pointer group ${className}`} onClick={handleClick}>
      <img src={ad.image_url} alt={ad.title} className="w-full h-auto max-h-32 object-cover group-hover:scale-[1.02] transition-transform" />
      <span className="absolute top-1 right-1 text-[8px] bg-background/60 text-muted-foreground px-1.5 py-0.5 rounded">বিজ্ঞাপন</span>
    </div>
  );
};

export default AdBanner;
