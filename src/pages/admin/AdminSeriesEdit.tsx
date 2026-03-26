import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Upload, ChevronDown, ChevronUp, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useSeries } from "@/context/SeriesContext";
import type { Season } from "@/data/series";

interface EpisodeForm {
  title: string;
  duration: string;
  isPremium: boolean;
  videoUrl: string;
}

interface SeasonForm {
  title: string;
  episodes: EpisodeForm[];
  isOpen: boolean;
}

const AdminSeriesEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { allSeries, updateSeries } = useSeries();
  const series = allSeries.find((s) => s.id === id);

  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [status, setStatus] = useState<"Running" | "Completed">("Running");
  const [rating, setRating] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [seasons, setSeasons] = useState<SeasonForm[]>([]);

  useEffect(() => {
    if (!series) return;
    setTitle(series.title);
    setGenre(series.genre.join(", "));
    setReleaseDate(series.releaseDate);
    setStatus(series.status);
    setRating(String(series.rating));
    setDescription(series.description);
    setThumbnailPreview(series.thumbnail);
    setSeasons(
      series.seasons.map((s) => ({
        title: s.title,
        isOpen: false,
        episodes: s.episodes.map((ep) => ({
          title: ep.title,
          duration: ep.duration,
          isPremium: ep.isPremium,
          videoUrl: ep.videoUrl || "",
        })),
      }))
    );
  }, [series]);

  if (!series) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">সিরিজ পাওয়া যায়নি</p>
      </div>
    );
  }

  const addSeason = () => {
    setSeasons([
      ...seasons,
      { title: `সিজন ${seasons.length + 1}`, isOpen: true, episodes: [{ title: "", duration: "", isPremium: false, videoUrl: "" }] },
    ]);
  };

  const removeSeason = (sIndex: number) => {
    if (seasons.length <= 1) return;
    setSeasons(seasons.filter((_, i) => i !== sIndex));
  };

  const toggleSeason = (sIndex: number) => {
    setSeasons(seasons.map((s, i) => (i === sIndex ? { ...s, isOpen: !s.isOpen } : s)));
  };

  const updateSeasonTitle = (sIndex: number, value: string) => {
    setSeasons(seasons.map((s, i) => (i === sIndex ? { ...s, title: value } : s)));
  };

  const addEpisode = (sIndex: number) => {
    setSeasons(
      seasons.map((s, i) =>
        i === sIndex ? { ...s, episodes: [...s.episodes, { title: "", duration: "", isPremium: false, videoUrl: "" }] } : s
      )
    );
  };

  const removeEpisode = (sIndex: number, eIndex: number) => {
    setSeasons(
      seasons.map((s, i) => (i === sIndex ? { ...s, episodes: s.episodes.filter((_, j) => j !== eIndex) } : s))
    );
  };

  const updateEpisode = (sIndex: number, eIndex: number, field: string, value: string | boolean) => {
    setSeasons(
      seasons.map((s, i) =>
        i === sIndex
          ? { ...s, episodes: s.episodes.map((ep, j) => (j === eIndex ? { ...ep, [field]: value } : ep)) }
          : s
      )
    );
  };

  const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setThumbnailPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const builtSeasons: Season[] = seasons.map((s, sIndex) => ({
      id: `${series.id}-s${sIndex + 1}`,
      number: sIndex + 1,
      title: s.title || `সিজন ${sIndex + 1}`,
      episodes: s.episodes
        .filter((ep) => ep.title)
        .map((ep, eIndex) => ({
          id: `${series.id}-${sIndex + 1}-${eIndex + 1}`,
          number: eIndex + 1,
          title: ep.title,
          duration: ep.duration || "0 min",
          thumbnail: thumbnailPreview || series.thumbnail,
          isPremium: ep.isPremium,
          videoUrl: ep.videoUrl || undefined,
        })),
    }));

    updateSeries(series.id, {
      title,
      description,
      thumbnail: thumbnailPreview || series.thumbnail,
      genre: genre.split(",").map((g) => g.trim()).filter(Boolean),
      rating: parseFloat(rating) || 0,
      releaseDate,
      status,
      seasons: builtSeasons,
    });

    toast({
      title: "সিরিজ আপডেট হয়েছে! ✅",
      description: `"${title}" সফলভাবে আপডেট করা হয়েছে।`,
    });
    navigate("/admin/series");
  };

  const inputClass = "w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary";
  const smallInputClass = "bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 lg:px-8 py-4 flex items-center gap-3">
        <Link to="/admin/series" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </Link>
        <h2 className="font-display text-2xl tracking-wide">সিরিজ এডিট করুন</h2>
      </header>

      <div className="p-4 lg:p-8 max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="glass rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg">সিরিজের তথ্য</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">সিরিজের নাম</label>
                <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">জনরা</label>
                <input required type="text" value={genre} onChange={(e) => setGenre(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">রিলিজ তারিখ</label>
                <input required type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">স্ট্যাটাস</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as "Running" | "Completed")} className={inputClass}>
                  <option value="Running">চলমান</option>
                  <option value="Completed">সম্পন্ন</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">রেটিং</label>
                <input required type="number" step="0.1" min="0" max="5" value={rating} onChange={(e) => setRating(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">বর্ণনা</label>
              <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
                className={`${inputClass} resize-none`} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">থাম্বনেইল</label>
              <label className="flex items-center gap-2 bg-secondary border border-dashed border-border rounded-xl px-4 py-6 justify-center cursor-pointer hover:border-primary/50 transition-colors">
                <Upload size={18} className="text-muted-foreground" />
                <span className="text-sm text-muted-foreground">নতুন ইমেজ আপলোড করুন</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleThumbnailChange} />
              </label>
              {thumbnailPreview && <img src={thumbnailPreview} alt="Preview" className="mt-3 w-32 h-20 object-cover rounded-lg" />}
            </div>
          </div>

          {/* Seasons & Episodes */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg">সিজন ও এপিসোড</h3>
              <button type="button" onClick={addSeason} className="flex items-center gap-1.5 text-sm text-primary hover:underline font-medium">
                <Plus size={14} /> নতুন সিজন যোগ করুন
              </button>
            </div>

            {seasons.map((season, sIndex) => (
              <div key={sIndex} className="glass rounded-2xl overflow-hidden">
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-secondary/30 transition-colors"
                  onClick={() => toggleSeason(sIndex)}
                >
                  <div className="flex items-center gap-3">
                    {season.isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    <input
                      type="text"
                      value={season.title}
                      onChange={(e) => { e.stopPropagation(); updateSeasonTitle(sIndex, e.target.value); }}
                      onClick={(e) => e.stopPropagation()}
                      className="bg-transparent text-foreground font-semibold text-sm focus:outline-none border-b border-transparent focus:border-primary"
                    />
                    <span className="text-xs text-muted-foreground">({season.episodes.length} এপিসোড)</span>
                  </div>
                  {seasons.length > 1 && (
                    <button type="button" onClick={(e) => { e.stopPropagation(); removeSeason(sIndex); }} className="text-destructive hover:bg-destructive/10 p-1.5 rounded-lg">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                {season.isOpen && (
                  <div className="p-4 pt-0 space-y-3">
                    {season.episodes.map((ep, eIndex) => (
                      <div key={eIndex} className="bg-secondary/50 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-primary">এপিসোড {eIndex + 1}</span>
                          {season.episodes.length > 1 && (
                            <button type="button" onClick={() => removeEpisode(sIndex, eIndex)} className="text-destructive hover:bg-destructive/10 p-1 rounded-lg">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input type="text" placeholder="এপিসোডের নাম" value={ep.title}
                            onChange={(e) => updateEpisode(sIndex, eIndex, "title", e.target.value)} className={smallInputClass} />
                          <input type="text" placeholder="সময়কাল (45 min)" value={ep.duration}
                            onChange={(e) => updateEpisode(sIndex, eIndex, "duration", e.target.value)} className={smallInputClass} />
                          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                            <input type="checkbox" checked={ep.isPremium}
                              onChange={(e) => updateEpisode(sIndex, eIndex, "isPremium", e.target.checked)} className="accent-primary" />
                            প্রিমিয়াম
                          </label>
                        </div>
                        <input type="text" placeholder="ভিডিও লিংক / স্ট্রিমিং URL" value={ep.videoUrl}
                          onChange={(e) => updateEpisode(sIndex, eIndex, "videoUrl", e.target.value)}
                          className={`w-full ${smallInputClass}`} />
                      </div>
                    ))}
                    <button type="button" onClick={() => addEpisode(sIndex)}
                      className="flex items-center gap-1.5 text-sm text-primary hover:underline w-full justify-center py-2">
                      <Plus size={14} /> এপিসোড যোগ করুন
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <button type="submit" className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground font-semibold py-3 rounded-xl hover:opacity-90 transition-opacity">
            <Save size={18} /> আপডেট সেভ করুন
          </button>
        </form>
      </div>
    </div>
  );
};

export default AdminSeriesEdit;
