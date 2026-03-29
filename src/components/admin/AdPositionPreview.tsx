import { motion } from "framer-motion";

interface AdPositionPreviewProps {
  position: string;
  imageUrl?: string;
}

const positionData: Record<string, { label: string; description: string }> = {
  homepage_top: {
    label: "হোমপেজ টপ",
    description: "হিরো ব্যানারের ঠিক নিচে, ক্যাটাগরি সেকশনের আগে",
  },
  homepage_middle: {
    label: "হোমপেজ মিডল",
    description: "ট্রেন্ডিং সিরিজ রো-এর পরে, জনপ্রিয় সিরিজের আগে",
  },
  between_content: {
    label: "কন্টেন্টের মাঝে",
    description: "নতুন রিলিজের পরে, চলমান সিরিজের আগে",
  },
  player_top: {
    label: "প্লেয়ার পেজ টপ",
    description: "সিরিজ বিবরণের নিচে, সিজন সিলেক্টরের আগে",
  },
  player_bottom: {
    label: "প্লেয়ার পেজ বটম",
    description: "এপিসোড লিস্টের একদম নিচে",
  },
  sidebar: {
    label: "সাইডবার",
    description: "পেজের নিচে / ডানপাশে (ডেস্কটপে)",
  },
};

const AdPositionPreview = ({ position, imageUrl }: AdPositionPreviewProps) => {
  const info = positionData[position] || { label: position, description: "" };

  return (
    <div className="rounded-xl border border-border overflow-hidden bg-secondary/50">
      <div className="px-3 py-1.5 bg-secondary border-b border-border flex items-center justify-between">
        <span className="text-[10px] font-semibold text-foreground">{info.label}</span>
        <span className="text-[9px] text-muted-foreground">{info.description}</span>
      </div>

      {/* Mini layout mockup */}
      <div className="p-3">
        {position === "homepage_top" && <HomepageTopPreview imageUrl={imageUrl} />}
        {position === "homepage_middle" && <HomepageMiddlePreview imageUrl={imageUrl} />}
        {position === "between_content" && <BetweenContentPreview imageUrl={imageUrl} />}
        {position === "player_top" && <PlayerTopPreview imageUrl={imageUrl} />}
        {position === "player_bottom" && <PlayerBottomPreview imageUrl={imageUrl} />}
        {position === "sidebar" && <SidebarPreview imageUrl={imageUrl} />}
      </div>
    </div>
  );
};

const AdSlot = ({ imageUrl, label = "আপনার অ্যাড" }: { imageUrl?: string; label?: string }) => (
  <motion.div
    animate={{ opacity: [0.7, 1, 0.7] }}
    transition={{ duration: 2, repeat: Infinity }}
    className="rounded-md border-2 border-dashed border-primary/60 bg-primary/5 overflow-hidden"
  >
    {imageUrl ? (
      <img src={imageUrl} alt="ad preview" className="w-full h-10 object-cover" />
    ) : (
      <div className="h-10 flex items-center justify-center">
        <span className="text-[9px] font-bold text-primary">{label}</span>
      </div>
    )}
  </motion.div>
);

const PlaceholderBlock = ({ text, className = "" }: { text: string; className?: string }) => (
  <div className={`rounded bg-muted/60 flex items-center justify-center ${className}`}>
    <span className="text-[7px] text-muted-foreground">{text}</span>
  </div>
);

const HomepageTopPreview = ({ imageUrl }: { imageUrl?: string }) => (
  <div className="space-y-1.5">
    <PlaceholderBlock text="হিরো ব্যানার" className="h-8" />
    <AdSlot imageUrl={imageUrl} />
    <PlaceholderBlock text="ক্যাটাগরি" className="h-4" />
    <PlaceholderBlock text="🔥 ট্রেন্ডিং" className="h-6" />
  </div>
);

const HomepageMiddlePreview = ({ imageUrl }: { imageUrl?: string }) => (
  <div className="space-y-1.5">
    <PlaceholderBlock text="🔥 ট্রেন্ডিং" className="h-6" />
    <AdSlot imageUrl={imageUrl} />
    <PlaceholderBlock text="⭐ জনপ্রিয়" className="h-6" />
  </div>
);

const BetweenContentPreview = ({ imageUrl }: { imageUrl?: string }) => (
  <div className="space-y-1.5">
    <PlaceholderBlock text="🆕 নতুন রিলিজ" className="h-6" />
    <AdSlot imageUrl={imageUrl} />
    <PlaceholderBlock text="▶️ চলমান সিরিজ" className="h-6" />
  </div>
);

const PlayerTopPreview = ({ imageUrl }: { imageUrl?: string }) => (
  <div className="space-y-1.5">
    <PlaceholderBlock text="সিরিজ ইনফো / বিবরণ" className="h-8" />
    <AdSlot imageUrl={imageUrl} />
    <PlaceholderBlock text="সিজন ১ • ৬ এপিসোড" className="h-4" />
    <PlaceholderBlock text="এপিসোড লিস্ট" className="h-6" />
  </div>
);

const PlayerBottomPreview = ({ imageUrl }: { imageUrl?: string }) => (
  <div className="space-y-1.5">
    <PlaceholderBlock text="সিজন সিলেক্টর" className="h-4" />
    <PlaceholderBlock text="এপিসোড ১" className="h-4" />
    <PlaceholderBlock text="এপিসোড ২" className="h-4" />
    <AdSlot imageUrl={imageUrl} />
  </div>
);

const SidebarPreview = ({ imageUrl }: { imageUrl?: string }) => (
  <div className="flex gap-2">
    <div className="flex-1 space-y-1.5">
      <PlaceholderBlock text="মূল কন্টেন্ট" className="h-16" />
    </div>
    <div className="w-1/3">
      <AdSlot imageUrl={imageUrl} label="সাইডবার অ্যাড" />
    </div>
  </div>
);

export default AdPositionPreview;
