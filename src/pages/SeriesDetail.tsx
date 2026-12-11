import { useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Star, Play, Lock, Clock, Calendar, Download, ChevronDown, Eye, Heart, LoaderCircle, X } from "lucide-react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AdBanner from "@/components/AdBanner";
import { useSeries } from "@/context/SeriesContext";
import { usePremium } from "@/hooks/usePremium";
import { useWatchlist } from "@/hooks/useWatchlist";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Episode } from "@/data/series";

const SeriesDetail = () => {
  const { id } = useParams();
  const { allSeries } = useSeries();
  const series = allSeries.find((s) => s.id === id);
  const navigate = useNavigate();
  const { isPremium } = usePremium();
  const { user } = useAuth();
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  const isFav = id ? isInWatchlist(id) : false;
  const [selectedSeason, setSelectedSeason] = useState(0);
  const [selectedEpisode, setSelectedEpisode] = useState(0);
  const [seasonDropdownOpen, setSeasonDropdownOpen] = useState(false);
  const [player, setPlayer] = useState<{ episodeId: string; title: string; poster?: string; src?: string; subtitle?: string | null; b2?: boolean; error?: string } | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const playRequest = useRef(0);

  const functionError = async (error: unknown, fallback: string) => {
    if (error && typeof error === "object" && "context" in error && (error as { context: unknown }).context instanceof Response) {
      const detail = await ((error as { context: Response }).context.clone().json().catch(() => null)) as { error?: string } | null;
      if (detail?.error) return detail.error;
    }
    return fallback;
  };

  // Stored (R2/B2) episodes play inside the page, like movies — the video link is never shown.
  const playInApp = async (episode: Episode) => {
    const request = ++playRequest.current;
    setPlayer({ episodeId: episode.id, title: episode.title, poster: episode.thumbnail });
    requestAnimationFrame(() => playerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
    const fn = episode.b2MovieId ? "b2-customer-playback" : "r2-customer-playback";
    const { data, error } = await supabase.functions.invoke(fn, {
      body: { movieId: episode.b2MovieId || episode.r2MovieId, episodeId: episode.id },
    });
    if (request !== playRequest.current) return;
    if (error || !data || typeof data.url !== "string") {
      const message = await functionError(error, "ভিডিও চালু করা যায়নি।");
      setPlayer({ episodeId: episode.id, title: episode.title, poster: episode.thumbnail, error: message });
      return;
    }
    setPlayer({ episodeId: episode.id, title: episode.title, poster: episode.thumbnail, src: data.url, subtitle: data.subtitleUrl ?? null, b2: Boolean(episode.b2MovieId) });
  };

  const handleWatch = async (episode: Episode | undefined) => {
    if (!episode?.videoUrl && !episode?.r2MovieId && !episode?.b2MovieId) return;
    if (episode?.isPremium && !isPremium) {
      toast.error("এটি VIP কন্টেন্ট। প্রিমিয়াম সাবস্ক্রিপশন কিনুন!");
      navigate("/pricing");
      return;
    }
    if (!user) {
      toast.error("ভিডিও দেখতে আগে লগইন করুন।");
      navigate("/auth");
      return;
    }

    if (episode.r2MovieId || episode.b2MovieId) { await playInApp(episode); return; }
    const videoUrl = episode.videoUrl;
    if (!videoUrl) return;
    if (isPremium) window.open(videoUrl, "_blank", "noopener,noreferrer");
    else navigate(`/watch?video=${encodeURIComponent(videoUrl)}`);
  };

  if (!series) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="font-display text-3xl text-foreground mb-3">সিরিজ পাওয়া যায়নি</h1>
          <Link to="/" className="text-primary hover:underline text-sm">হোমে ফিরে যান</Link>
        </div>
      </div>
    );
  }

  const currentSeason = series.seasons[selectedSeason];
  const currentEp = currentSeason?.episodes[selectedEpisode];
  const totalEpisodes = series.seasons.reduce((sum, s) => sum + s.episodes.length, 0);

  const handleSeasonChange = (index: number) => {
    setSelectedSeason(index);
    setSelectedEpisode(0);
    setSeasonDropdownOpen(false);
  };

  // Tapping a number button or a list row selects that episode AND plays it,
  // so the featured card and the in-app player follow the tap.
  const handleSelectEpisode = (index: number, episode: Episode) => {
    setSelectedEpisode(index);
    void handleWatch(episode);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Compact Hero Banner */}
      <div className="relative h-[35vh] min-h-[250px]">
        <img src={series.thumbnail} alt={series.title} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/20" />
      </div>

      <div className="px-4 -mt-28 relative z-10 max-w-4xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>

          {/* Series Info - Compact Layout */}
          <div className="flex gap-4">
            <img src={series.thumbnail} alt={series.title} className="w-28 h-40 object-cover rounded-xl shadow-lg flex-shrink-0" />

            <div className="flex-1 min-w-0 pt-2">
              <h1 className="font-display text-2xl md:text-3xl text-foreground leading-tight line-clamp-2">{series.title}</h1>

              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="flex items-center gap-0.5 text-xs text-yellow-500">
                  <Star size={11} className="fill-yellow-500" /> {series.rating}
                </span>
                <span className="text-border">•</span>
                <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                  <Calendar size={10} /> {new Date(series.releaseDate).getFullYear()}
                </span>
                <span className="text-border">•</span>
                <span className="text-[10px] text-muted-foreground">{series.seasons.length} সিজন</span>
                <span className="text-border">•</span>
                <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                  <Eye size={10} /> {(series.views / 1000).toFixed(0)}K
                </span>
              </div>

              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                {series.genre.map((g) => (
                  <span key={g} className="px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground text-[9px] font-medium">{g}</span>
                ))}
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${series.status === "Running" ? "bg-green-500/20 text-green-400" : "bg-muted text-muted-foreground"}`}>
                  {series.status === "Running" ? "চলমান" : "সম্পন্ন"}
                </span>
              </div>

              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => void handleWatch(currentEp)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground font-semibold text-xs hover:brightness-110 transition-all"
                >
                  <Play size={13} /> দেখুন
                </button>
                <button className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold text-xs hover:bg-secondary/80 transition-all">
                  <Download size={13} /> ডাউনলোড
                </button>
                <button
                  onClick={() => {
                    if (!user) { toast.error("প্রথমে লগইন করুন!"); navigate("/auth"); return; }
                    if (id) { toggleWatchlist(id); toast.success(isFav ? "ওয়াচলিস্ট থেকে সরানো হয়েছে" : "ওয়াচলিস্টে যোগ হয়েছে"); }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-xs transition-all ${isFav ? "bg-red-500/20 text-red-400" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"}`}
                >
                  <Heart size={13} className={isFav ? "fill-red-500" : ""} />
                </button>
              </div>
            </div>
          </div>

          {/* Description */}
          <p className="text-foreground/60 text-xs leading-relaxed mt-4 line-clamp-3">{series.description}</p>

          {/* Player Page Top Ad */}
          <div className="mt-3"><AdBanner position="player_top" seriesId={series.id} /></div>

          {/* Season & Episode Section */}
          <div className="mt-6">
            {/* Season Selector */}
            <div className="flex items-center justify-between mb-3">
              <div className="relative">
                <button
                  onClick={() => setSeasonDropdownOpen(!seasonDropdownOpen)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-secondary text-foreground text-xs font-semibold hover:bg-secondary/80 transition-all"
                >
                  সিজন {currentSeason?.number} <ChevronDown size={14} className={`transition-transform ${seasonDropdownOpen ? "rotate-180" : ""}`} />
                </button>
                {seasonDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="absolute top-full left-0 mt-1 bg-card border border-border rounded-lg shadow-lg z-20 overflow-hidden min-w-[120px]"
                  >
                    {series.seasons.map((season, i) => (
                      <button
                        key={season.id}
                        onClick={() => handleSeasonChange(i)}
                        className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                          selectedSeason === i ? "bg-primary/10 text-primary font-semibold" : "text-foreground hover:bg-secondary"
                        }`}
                      >
                        সিজন {season.number}
                      </button>
                    ))}
                  </motion.div>
                )}
              </div>
              <span className="text-[10px] text-muted-foreground">{currentSeason?.episodes.length} এপিসোড</span>
            </div>

            {/* Episode Number Grid */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              {currentSeason?.episodes.map((ep, i) => (
                <button
                  key={ep.id}
                  onClick={() => handleSelectEpisode(i, ep)}
                  className={`relative w-10 h-10 rounded-lg text-xs font-bold flex items-center justify-center transition-all ${
                    selectedEpisode === i
                      ? "bg-primary text-primary-foreground scale-110 shadow-md"
                      : ep.isPremium
                        ? "bg-yellow-500/15 text-yellow-400 border border-yellow-500/30 hover:bg-yellow-500/25"
                        : "bg-secondary text-foreground hover:bg-secondary/80"
                  }`}
                >
                  {ep.isPremium && (
                    <Lock size={7} className="absolute top-0.5 right-0.5 text-yellow-500" />
                  )}
                  {ep.number}
                </button>
              ))}
            </div>

            {/* In-app player for stored episodes */}
            {player && (
              <div ref={playerRef} className="mb-4">
                <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
                  {player.src ? (
                    <video key={player.src} src={player.src} crossOrigin={player.b2 ? "anonymous" : undefined} controls autoPlay playsInline controlsList="nodownload"
                      onContextMenu={(e) => e.preventDefault()} poster={player.poster || undefined} className="h-full w-full">
                      {player.subtitle && <track src={player.subtitle} kind="subtitles" srcLang="bn" label="সাবটাইটেল" />}
                    </video>
                  ) : player.error ? (
                    <div role="alert" className="flex h-full items-center justify-center px-6 text-center text-sm text-foreground">{player.error}</div>
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground"><LoaderCircle className="mr-2 animate-spin" size={18} /> ভিডিও লোড হচ্ছে…</div>
                  )}
                  <button onClick={() => { playRequest.current++; setPlayer(null); }} aria-label="প্লেয়ার বন্ধ করুন"
                    className="absolute right-2 top-2 rounded-full bg-background/70 p-1.5 text-foreground hover:bg-background">
                    <X size={14} />
                  </button>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-foreground line-clamp-1">এখন চলছে: {player.title}</p>
              </div>
            )}

            {/* Selected Episode Card */}
            {currentEp && (
              <motion.div
                key={currentEp.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="glass rounded-xl p-3 mb-4"
              >
                <div className="flex items-center gap-3">
                  <div className="relative w-28 aspect-video rounded-lg overflow-hidden flex-shrink-0">
                    <img src={currentEp.thumbnail} alt={currentEp.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 flex items-center justify-center bg-background/40">
                      <Play size={22} className="text-primary" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-[10px] text-muted-foreground font-mono">E{String(currentEp.number).padStart(2, "0")}</span>
                      {currentEp.isPremium ? (
                        <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-yellow-500/10 text-yellow-500 text-[9px] font-bold">
                          <Lock size={8} /> PREMIUM
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-green-500/10 text-green-400 text-[9px] font-bold">FREE</span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-foreground line-clamp-1">{currentEp.title}</h3>
                    <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground mt-0.5">
                      <Clock size={9} /> {currentEp.duration}
                    </span>
                    <div className="flex gap-1.5 mt-2">
                      <button
                        onClick={() => void handleWatch(currentEp)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-[10px] font-semibold hover:brightness-110 transition-all"
                      >
                        <Play size={10} /> {currentEp.videoUrl || currentEp.r2MovieId || currentEp.b2MovieId ? "Watch Now" : "ভিডিও নেই"}
                      </button>
                      {!currentEp.isPremium && currentEp.videoUrl && !currentEp.r2MovieId && !currentEp.b2MovieId && (
                        <a href={currentEp.videoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-secondary text-secondary-foreground text-[10px] font-semibold hover:bg-secondary/80 transition-all">
                          <Download size={10} /> ডাউনলোড
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* All Episodes List - Compact */}
            <div className="flex flex-col gap-1.5">
              {currentSeason?.episodes.map((ep, i) => (
                <motion.div
                  key={ep.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.04 }}
                  onClick={() => handleSelectEpisode(i, ep)}
                  className={`flex items-center gap-3 p-2.5 rounded-lg border transition-all cursor-pointer ${
                    selectedEpisode === i
                      ? "bg-primary/5 border-primary/40"
                      : "bg-card/50 border-border/50 hover:border-primary/20"
                  }`}
                >
                  <div className="w-6 text-center font-bold text-sm text-muted-foreground">{ep.number}</div>
                  <div className="relative w-20 aspect-video rounded-md overflow-hidden flex-shrink-0">
                    <img src={ep.thumbnail} alt={ep.title} className="w-full h-full object-cover" loading="lazy" />
                    <div className="absolute inset-0 flex items-center justify-center bg-background/30 opacity-0 hover:opacity-100 transition-opacity">
                      <Play size={16} className="text-primary" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-xs font-medium text-foreground truncate">{ep.title}</h3>
                    <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                      <Clock size={8} /> {ep.duration}
                    </span>
                  </div>
                  {ep.isPremium ? (
                    <Lock size={11} className="text-yellow-500 flex-shrink-0" />
                  ) : (
                    <span className="text-[8px] text-green-400 font-bold flex-shrink-0">FREE</span>
                  )}
                </motion.div>
              ))}
            </div>

            {/* Player Page Bottom Ad */}
            <div className="mt-4"><AdBanner position="player_bottom" seriesId={series.id} /></div>
          </div>
        </motion.div>
      </div>

      <div className="px-4 mt-6 max-w-4xl mx-auto lg:max-w-sm lg:ml-auto">
        <AdBanner position="sidebar" seriesId={series.id} />
      </div>

      <Footer />
    </div>
  );
};

export default SeriesDetail;
