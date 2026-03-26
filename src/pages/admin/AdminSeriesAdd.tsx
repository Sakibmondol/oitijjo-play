import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const AdminSeriesAdd = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [episodes, setEpisodes] = useState([{ title: "", duration: "", isPremium: false }]);

  const addEpisode = () => {
    setEpisodes([...episodes, { title: "", duration: "", isPremium: false }]);
  };

  const removeEpisode = (index: number) => {
    setEpisodes(episodes.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      title: "সিরিজ যোগ করা হয়েছে! ✅",
      description: "নতুন সিরিজ সফলভাবে যোগ করা হয়েছে।",
    });
    navigate("/admin/series");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 lg:px-8 py-4 flex items-center gap-3">
        <Link to="/admin/series" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </Link>
        <h2 className="font-display text-2xl tracking-wide">নতুন সিরিজ যোগ করুন</h2>
      </header>

      <div className="p-4 lg:p-8 max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <div className="glass rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg">সিরিজের তথ্য</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">সিরিজের নাম</label>
                <input required type="text" placeholder="সিরিজের নাম লিখুন" className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">জনরা</label>
                <input required type="text" placeholder="Thriller, Drama" className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">রিলিজ তারিখ</label>
                <input required type="date" className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">স্ট্যাটাস</label>
                <select className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary">
                  <option value="Running">চলমান</option>
                  <option value="Completed">সম্পন্ন</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">রেটিং</label>
                <input required type="number" step="0.1" min="0" max="5" placeholder="4.5" className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">বর্ণনা</label>
              <textarea required placeholder="সিরিজের বর্ণনা লিখুন..." rows={3} className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">থাম্বনেইল ইমেজ</label>
                <div className="flex items-center gap-2 bg-secondary border border-dashed border-border rounded-xl px-4 py-6 justify-center cursor-pointer hover:border-primary/50 transition-colors">
                  <Upload size={18} className="text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">ইমেজ আপলোড করুন</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">ব্যানার ইমেজ</label>
                <div className="flex items-center gap-2 bg-secondary border border-dashed border-border rounded-xl px-4 py-6 justify-center cursor-pointer hover:border-primary/50 transition-colors">
                  <Upload size={18} className="text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">ব্যানার আপলোড করুন</span>
                </div>
              </div>
            </div>
          </div>

          {/* Episodes */}
          <div className="glass rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg">এপিসোড সমূহ</h3>
              <button
                type="button"
                onClick={addEpisode}
                className="flex items-center gap-1.5 text-sm text-primary hover:underline"
              >
                <Plus size={14} />
                এপিসোড যোগ করুন
              </button>
            </div>

            {episodes.map((ep, i) => (
              <div key={i} className="bg-secondary/50 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">এপিসোড {i + 1}</span>
                  {episodes.length > 1 && (
                    <button type="button" onClick={() => removeEpisode(i)} className="text-destructive hover:bg-destructive/10 p-1 rounded-lg">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="text" placeholder="এপিসোডের নাম" className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
                  <input type="text" placeholder="সময়কাল (45 min)" className="bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
                  <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                    <input type="checkbox" className="accent-primary" />
                    প্রিমিয়াম
                  </label>
                </div>
                <input type="text" placeholder="ভিডিও লিংক / স্ট্রিমিং URL" className="w-full bg-secondary border border-border rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
            ))}
          </div>

          <button
            type="submit"
            className="w-full bg-primary text-primary-foreground font-semibold py-3 rounded-xl hover:opacity-90 transition-opacity"
          >
            সিরিজ সেভ করুন
          </button>
        </form>
      </div>
    </div>
  );
};

export default AdminSeriesAdd;
