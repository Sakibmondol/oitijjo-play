import { PosterUpload } from "@/components/admin/PosterUpload";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, ChevronDown, ChevronUp, Save, CloudUpload, Sparkles, Clapperboard, Film } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useSeries } from "@/context/SeriesContext";
import type { Season } from "@/data/series";
import BengaliSummaryDraft from "@/components/admin/BengaliSummaryDraft";
import type { SummaryInput } from "@/lib/series-summary";
import { R2MoviePicker } from "@/components/admin/R2MoviePicker";
import { EpisodeR2Upload, type EpisodeUploadTarget } from "@/components/admin/EpisodeR2Upload";
import { Button } from "@/components/ui/button";
import { B2MoviePicker } from "@/components/admin/B2MoviePicker";
import { BulkEpisodeUpload } from "@/components/admin/BulkEpisodeUpload";
import { mergeApprovedEpisodes } from "@/lib/bulk-episode-draft";
import { StorageUploadDialog } from "@/components/admin/StorageUploadDialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface EpisodeForm { title: string; duration: string; isPremium: boolean; videoUrl: string; r2MovieId: string; b2MovieId: string; thumbnail?: string; }
interface SeasonForm { title: string; episodes: EpisodeForm[]; isOpen: boolean; }

const AdminSeriesAdd = ({ defaultType = "series" }: { defaultType?: "movie" | "series" }) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { addSeries } = useSeries();
  // Explicit content-type choice: a movie uploaded through the series form
  // used to become a series with a season selector. Movie mode uploads a
  // standalone catalog movie instead (no seasons/episodes).
  const [contentType, setContentType] = useState<"movie" | "series">(defaultType);
  const [movieUploadOpen, setMovieUploadOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<EpisodeUploadTarget | null>(null);
  const [bulkSeason, setBulkSeason] = useState<number | null>(null);
  const [b2Target, setB2Target] = useState<EpisodeUploadTarget | null>(null);
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [status, setStatus] = useState<"Running" | "Completed">("Running");
  const [isHomeBanner, setIsHomeBanner] = useState(false);
  const [rating, setRating] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [seasons, setSeasons] = useState<SeasonForm[]>([
    { title: "সিজন ১", isOpen: true, episodes: [{ title: "", duration: "", isPremium: false, videoUrl: "", r2MovieId: "", b2MovieId: "" }] },
  ]);

  const addSeasonForm = () => setSeasons([...seasons, { title: `সিজন ${seasons.length + 1}`, isOpen: true, episodes: [{ title: "", duration: "", isPremium: false, videoUrl: "", r2MovieId: "", b2MovieId: "" }] }]);
  const removeSeason = (i: number) => { if (seasons.length > 1) setSeasons(seasons.filter((_, j) => j !== i)); };
  const toggleSeason = (i: number) => setSeasons(seasons.map((s, j) => j === i ? { ...s, isOpen: !s.isOpen } : s));
  const updateSeasonTitle = (i: number, v: string) => setSeasons(seasons.map((s, j) => j === i ? { ...s, title: v } : s));
  const addEpisode = (si: number) => setSeasons(seasons.map((s, i) => i === si ? { ...s, episodes: [...s.episodes, { title: "", duration: "", isPremium: false, videoUrl: "", r2MovieId: "", b2MovieId: "" }] } : s));
  const removeEpisode = (si: number, ei: number) => setSeasons(seasons.map((s, i) => i === si ? { ...s, episodes: s.episodes.filter((_, j) => j !== ei) } : s));
  const updateEpisode = (si: number, ei: number, field: string, value: string | boolean) => setSeasons(current => current.map((s, i) => i === si ? { ...s, episodes: s.episodes.map((ep, j) => j === ei ? { ...ep, [field]: value } : ep) } : s));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadTarget || b2Target) return;
    setSaving(true);
    try {
      const builtSeasons: Season[] = seasons.map((s, si) => ({
        id: `temp-${si}`, number: si + 1, title: s.title || `সিজন ${si + 1}`,
        episodes: s.episodes.filter((ep) => ep.title).map((ep, ei) => ({
          id: `temp-${si}-${ei}`, number: ei + 1, title: ep.title, duration: ep.duration || "0 min",
          thumbnail: ep.thumbnail || thumbnailPreview || "/placeholder.svg", isPremium: ep.isPremium, videoUrl: ep.videoUrl || undefined, r2MovieId: ep.r2MovieId || undefined, b2MovieId: ep.b2MovieId || undefined,
        })),
      }));
      await addSeries({ title, description, thumbnail: thumbnailPreview || "/placeholder.svg", genre: genre.split(",").map((g) => g.trim()).filter(Boolean), rating: parseFloat(rating) || 0, releaseDate, status, views: 0, isTrending: false, isHomeBanner, seasons: builtSeasons });
      toast({ title: "সিরিজ যোগ হয়েছে! ✅", description: `"${title}" সফলভাবে যোগ হয়েছে।` });
      navigate("/admin/series");
    } catch {
      toast({ title: "ত্রুটি!", description: "সিরিজ যোগ করতে সমস্যা হয়েছে।", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const inp = "w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary";
  const sinp = "bg-secondary border border-border rounded-lg px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary";
  const summaryInput: SummaryInput = {
    title,
    genres: genre.split(",").map((value) => value.trim()).filter(Boolean),
    releaseDate,
    status,
    rating: Number.parseFloat(rating) || 0,
    seasons: seasons.map((season) => ({
      title: season.title,
      episodes: season.episodes.filter((episode) => episode.title.trim()).map((episode) => ({
        title: episode.title,
        duration: episode.duration || "তথ্য দেওয়া হয়নি",
        isPremium: episode.isPremium,
      })),
    })),
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 py-3 flex items-center gap-2">
        <Link to={contentType === "movie" ? "/admin/dashboard" : "/admin/series"} className="text-muted-foreground hover:text-foreground"><ArrowLeft size={18} /></Link>
        <h2 className="font-display text-lg tracking-wide">{contentType === "movie" ? "নতুন মুভি" : "নতুন সিরিজ"}</h2>
      </header>

      <div className="p-3 lg:p-6 max-w-2xl">
        {/* Content type: movie uploads must land as standalone movies,
            series uploads as series with seasons/episodes. */}
        <div className="grid grid-cols-2 gap-2 mb-4" role="group" aria-label="কনটেন্টের ধরন">
          <button type="button" aria-pressed={contentType === "movie"} onClick={() => setContentType("movie")} className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${contentType === "movie" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>
            <Clapperboard size={18} /> মুভি
          </button>
          <button type="button" aria-pressed={contentType === "series"} onClick={() => setContentType("series")} className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${contentType === "series" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>
            <Film size={18} /> সিরিজ
          </button>
        </div>

        {contentType === "movie" ? (
          <div className="glass rounded-xl p-4 space-y-3">
            <h3 className="font-display text-sm">মুভি আপলোড</h3>
            <p className="text-xs text-muted-foreground">মুভি হিসেবে আপলোড করলে এটি মুভির তালিকায় ও তার জনরার জায়গায় যাবে — কোনো সিজন বা এপিসোড থাকবে না। আপলোডের সময় মুভির নাম, জনরা ও পোস্টার দিতে পারবেন; ভিডিওটি বেছে নেওয়া স্টোরেজেই (R2 / B2) থাকবে।</p>
            <button type="button" onClick={() => setMovieUploadOpen(true)} className="w-full flex h-12 items-center justify-center gap-2 bg-primary text-primary-foreground font-semibold rounded-xl text-sm hover:opacity-90 transition-opacity">
              <CloudUpload size={18} /> মুভি আপলোড করুন
            </button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Series Info */}
          <div className="glass rounded-xl p-4 space-y-3">
            <h3 className="font-display text-sm">সিরিজের তথ্য</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div><label className="block text-[10px] font-medium mb-1">নাম</label><input required type="text" placeholder="সিরিজের নাম" value={title} onChange={(e) => setTitle(e.target.value)} className={inp} /></div>
              <div><label className="block text-[10px] font-medium mb-1">জনরা</label><input required type="text" placeholder="Thriller, Drama" value={genre} onChange={(e) => setGenre(e.target.value)} className={inp} /></div>
              <div><label className="block text-[10px] font-medium mb-1">তারিখ</label><input required type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} className={inp} /></div>
              <div><label className="block text-[10px] font-medium mb-1">স্ট্যাটাস</label><select value={status} onChange={(e) => setStatus(e.target.value as "Running" | "Completed")} className={inp}><option value="Running">চলমান</option><option value="Completed">সম্পন্ন</option></select></div>
              <div><label className="block text-[10px] font-medium mb-1">রেটিং</label><input required type="number" step="0.1" min="0" max="5" placeholder="4.5" value={rating} onChange={(e) => setRating(e.target.value)} className={inp} /></div>
            </div>
            <div><label className="block text-[10px] font-medium mb-1">বর্ণনা</label><textarea required rows={2} placeholder="সিরিজের বর্ণনা..." value={description} onChange={(e) => setDescription(e.target.value)} className={`${inp} resize-none`} /></div>
            <div>
              <label className="block text-[10px] font-medium mb-1">থাম্বনেইল ছবি</label>
              <div className="mb-2"><PosterUpload value={thumbnailPreview || ""} onChange={setThumbnailPreview} /></div>
              <label className="block text-[10px] text-muted-foreground mb-1">অথবা ছবির লিংক</label>
              <input type="url" placeholder="https://example.com/image.jpg" value={thumbnailPreview || ""} onChange={(e) => setThumbnailPreview(e.target.value)} className={inp} />
              {thumbnailPreview && <img src={thumbnailPreview} alt="Preview" className="mt-2 w-20 h-12 object-cover rounded" onError={(e) => (e.currentTarget.style.display = 'none')} onLoad={(e) => (e.currentTarget.style.display = 'block')} />}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <Label htmlFor="series-home-banner-add" className="text-xs">হোম ব্যানারে রাখুন</Label>
              <Switch id="series-home-banner-add" checked={isHomeBanner} onCheckedChange={setIsHomeBanner} />
            </div>
          </div>

          <BengaliSummaryDraft input={summaryInput} onApprove={setDescription} />

          {/* Seasons */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm">সিজন ও এপিসোড</h3>
              <button type="button" onClick={addSeasonForm} className="flex items-center gap-1 text-[10px] text-primary hover:underline font-medium"><Plus size={12} /> সিজন</button>
            </div>

            {seasons.map((season, si) => (
              <div key={si} className="glass rounded-xl overflow-hidden">
                <div className="flex items-center justify-between p-3 cursor-pointer hover:bg-secondary/30 transition-colors" onClick={() => toggleSeason(si)}>
                  <div className="flex items-center gap-2">
                    {season.isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    <input type="text" value={season.title} onChange={(e) => { e.stopPropagation(); updateSeasonTitle(si, e.target.value); }} onClick={(e) => e.stopPropagation()} className="bg-transparent text-foreground font-semibold text-xs focus:outline-none border-b border-transparent focus:border-primary w-20" />
                    <span className="text-[10px] text-muted-foreground">({season.episodes.length})</span>
                  </div>
                  {seasons.length > 1 && (
                    <button type="button" onClick={(e) => { e.stopPropagation(); removeSeason(si); }} className="text-destructive hover:bg-destructive/10 p-1 rounded"><Trash2 size={12} /></button>
                  )}
                </div>
                {season.isOpen && (
                  <div className="px-3 pb-3 space-y-2">
                    {season.episodes.map((ep, ei) => (
                      <div key={ei} className="bg-secondary/50 rounded-lg p-2.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-medium text-primary">EP {ei + 1}</span>
                          {season.episodes.length > 1 && (
                            <button type="button" onClick={() => removeEpisode(si, ei)} className="text-destructive p-0.5"><Trash2 size={10} /></button>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <input type="text" placeholder="নাম" value={ep.title} onChange={(e) => updateEpisode(si, ei, "title", e.target.value)} className={sinp} />
                          <input type="text" placeholder="45 min" value={ep.duration} onChange={(e) => updateEpisode(si, ei, "duration", e.target.value)} className={sinp} />
                          <label className="flex items-center gap-1 text-[10px] text-muted-foreground cursor-pointer">
                            <input type="checkbox" checked={ep.isPremium} onChange={(e) => updateEpisode(si, ei, "isPremium", e.target.checked)} className="accent-primary w-3 h-3" /> Premium
                          </label>
                        </div>
                        <input type="text" placeholder={ep.r2MovieId ? "আগের লিংক রাখা হয়েছে" : "ভিডিও লিংক URL"} value={ep.videoUrl} onChange={(e) => updateEpisode(si, ei, "videoUrl", e.target.value)} className={`w-full ${sinp}`} />
                        <R2MoviePicker value={ep.r2MovieId} onChange={(r2MovieId) => {
                          updateEpisode(si, ei, "r2MovieId", r2MovieId);
                          if(r2MovieId) updateEpisode(si, ei, "b2MovieId", "");
                        }} />
                        <B2MoviePicker value={ep.b2MovieId} onChange={(id) => { updateEpisode(si, ei, "b2MovieId", id); if(id) updateEpisode(si, ei, "r2MovieId", ""); }} />
                        <Button type="button" variant="outline" size="sm" className="w-full text-xs" onClick={() => setUploadTarget({ season: si, episode: ei, title: `${title || "সিরিজ"} · ${season.title} · ${ep.title || `পর্ব ${ei + 1}`}`, posterUrl: thumbnailPreview || "", isPremium: ep.isPremium })}>
                          <CloudUpload size={14} /> পর্বের ভিডিও R2-তে আপলোড
                        </Button>
                        <Button type="button" variant="outline" size="sm" className="w-full text-xs" onClick={() => setB2Target({ season: si, episode: ei, title: `${title || "সিরিজ"} · ${season.title} · ${ep.title || `পর্ব ${ei + 1}`}`, posterUrl: thumbnailPreview || "", isPremium: ep.isPremium })}><CloudUpload size={14} />R2 / B2 / স্বয়ংক্রিয় আপলোড</Button>
                      </div>
                    ))}
                    <Button type="button" variant="secondary" size="sm" className="w-full text-xs" onClick={() => setBulkSeason(si)}><Sparkles size={14} /> AI দিয়ে একসাথে অনেক পর্ব আপলোড</Button>
                    <button type="button" onClick={() => addEpisode(si)} className="flex items-center gap-1 text-[10px] text-primary hover:underline w-full justify-center py-1.5"><Plus size={11} /> এপিসোড</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <button type="submit" disabled={saving || Boolean(uploadTarget) || Boolean(b2Target)} className="w-full flex items-center justify-center gap-1.5 bg-primary text-primary-foreground font-semibold py-2.5 rounded-xl text-xs hover:opacity-90 transition-opacity disabled:opacity-50">
            <Save size={14} /> {saving ? "সেভ হচ্ছে..." : "সিরিজ সেভ করুন"}
          </button>
        </form>
        )}
      </div>
      <StorageUploadDialog withGenre open={movieUploadOpen} title={title} posterUrl={thumbnailPreview || ""} onClose={() => setMovieUploadOpen(false)} onComplete={() => {
        setMovieUploadOpen(false);
        toast({ title: "মুভি যোগ হয়েছে! ✅", description: "মুভিটি মুভির তালিকায় ও তার জনরার জায়গায় দেখাবে।" });
        navigate("/admin/dashboard");
      }} />
      <StorageUploadDialog open={Boolean(b2Target)} title={b2Target?.title} posterUrl={b2Target?.posterUrl || ""} isPremium={b2Target?.isPremium} onClose={() => setB2Target(null)} onComplete={(id, provider) => {
        if(!b2Target) return;
        setSeasons(current => current.map((season, si) => si === b2Target.season ? { ...season, episodes: season.episodes.map((episode, ei) => ei === b2Target.episode ? { ...episode, title: episode.title || `পর্ব ${ei + 1}`, b2MovieId: provider === "b2" ? id : "", r2MovieId: provider === "r2" ? id : "" } : episode) } : season));
        setB2Target(null);
      }} />
      <BulkEpisodeUpload open={bulkSeason !== null} seriesTitle={title} seasonTitle={bulkSeason !== null ? seasons[bulkSeason]?.title ?? "" : ""} isPremium={false}
        onClose={() => setBulkSeason(null)}
        onApproved={(approved) => {
          const target = bulkSeason;
          if (target === null) return;
          setSeasons((current) => current.map((season, si) => si === target ? { ...season, isOpen: true, episodes: mergeApprovedEpisodes(season.episodes, approved.map((a) => ({
            episodeNumber: a.episodeNumber,
            episode: { title: a.title, duration: a.duration, isPremium: a.isPremium, videoUrl: "", r2MovieId: a.r2MovieId, b2MovieId: "", thumbnail: a.thumbnail },
          }))) } : season));
        }} />
      <EpisodeR2Upload target={uploadTarget} onClose={() => setUploadTarget(null)} onComplete={(movieId) => {
        if (!uploadTarget) return;
        setSeasons((current) => current.map((season, si) => si === uploadTarget.season ? { ...season, episodes: season.episodes.map((episode, ei) => ei === uploadTarget.episode ? { ...episode, title: episode.title || `পর্ব ${ei + 1}`, r2MovieId: movieId, b2MovieId: "" } : episode) } : season));
        setUploadTarget(null);
      }} />
    </div>
  );
};

export default AdminSeriesAdd;
