import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Edit2, Eye, MousePointer, Play, ExternalLink, ToggleLeft, ToggleRight } from "lucide-react";
import { useWatchAds, WatchAd } from "@/hooks/useWatchAds";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const AdminWatchAds = () => {
  const { watchAds, isLoading, addWatchAd, updateWatchAd, deleteWatchAd } = useWatchAds();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    ad_url: "",
    video_url: "",
    thumbnail: "",
    ad_duration: 5,
    priority: 0,
  });

  const resetForm = () => {
    setForm({ title: "", ad_url: "", video_url: "", thumbnail: "", ad_duration: 5, priority: 0 });
    setEditId(null);
    setShowForm(false);
  };

  const handleEdit = (ad: WatchAd) => {
    setForm({
      title: ad.title,
      ad_url: ad.ad_url,
      video_url: ad.video_url,
      thumbnail: ad.thumbnail,
      ad_duration: ad.ad_duration,
      priority: ad.priority,
    });
    setEditId(ad.id);
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!form.title || !form.ad_url || !form.video_url) {
      toast.error("টাইটেল, অ্যাড URL এবং ভিডিও URL আবশ্যক!");
      return;
    }
    try {
      if (editId) {
        await updateWatchAd(editId, form);
        toast.success("Watch Ad আপডেট হয়েছে!");
      } else {
        await addWatchAd(form);
        toast.success("Watch Ad যোগ হয়েছে!");
      }
      resetForm();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ত্রুটি হয়েছে");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("মুছে ফেলতে চান?")) return;
    try {
      await deleteWatchAd(id);
      toast.success("মুছে ফেলা হয়েছে!");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "বিজ্ঞাপন মুছতে সমস্যা হয়েছে");
    }
  };

  const toggleActive = async (ad: WatchAd) => {
    await updateWatchAd(ad.id, { is_active: !ad.is_active });
    toast.success(ad.is_active ? "বন্ধ করা হয়েছে" : "চালু করা হয়েছে");
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <Link to="/admin/dashboard" className="p-2 rounded-lg bg-secondary hover:bg-secondary/80">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-foreground">Watch Ads ম্যানেজমেন্ট</h1>
            <p className="text-xs text-muted-foreground">ভিডিও দেখার আগে অ্যাড দেখানোর সিস্টেম</p>
          </div>
        </div>

        {/* Add Button */}
        <Button onClick={() => { resetForm(); setShowForm(!showForm); }} className="mb-4 gap-2" size="sm">
          <Plus size={14} /> নতুন Watch Ad যোগ করুন
        </Button>

        {/* Form */}
        {showForm && (
          <div className="bg-card border border-border rounded-xl p-4 mb-6 space-y-3">
            <h3 className="text-sm font-semibold text-foreground">{editId ? "এডিট করুন" : "নতুন Watch Ad"}</h3>
            
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">টাইটেল *</label>
              <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="অ্যাড টাইটেল" />
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">অ্যাড URL (যেখানে প্রথমে যাবে) *</label>
              <Input value={form.ad_url} onChange={e => setForm({ ...form, ad_url: e.target.value })} placeholder="https://example.com/ad-page" />
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">ভিডিও URL (আসল ভিডিও লিঙ্ক) *</label>
              <Input value={form.video_url} onChange={e => setForm({ ...form, video_url: e.target.value })} placeholder="https://example.com/video" />
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">থাম্বনেইল URL</label>
              <Input value={form.thumbnail} onChange={e => setForm({ ...form, thumbnail: e.target.value })} placeholder="https://example.com/thumb.jpg" />
            </div>

            <div className="flex gap-3">
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">অ্যাড সময় (সেকেন্ড)</label>
                <Input type="number" value={form.ad_duration} onChange={e => setForm({ ...form, ad_duration: Number(e.target.value) })} min={3} max={60} />
              </div>
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">প্রায়োরিটি</label>
                <Input type="number" value={form.priority} onChange={e => setForm({ ...form, priority: Number(e.target.value) })} />
              </div>
            </div>

            {/* Preview */}
            {form.thumbnail && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">প্রিভিউ</label>
                <img src={form.thumbnail} alt="preview" className="w-32 h-20 object-cover rounded-lg border border-border" />
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Button onClick={handleSubmit} size="sm">{editId ? "আপডেট" : "যোগ করুন"}</Button>
              <Button onClick={resetForm} variant="outline" size="sm">বাতিল</Button>
            </div>
          </div>
        )}

        {/* Info Card */}
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 mb-4">
          <p className="text-xs text-foreground/80">
            <strong>কিভাবে কাজ করে:</strong> কাস্টমার ভিডিও দেখতে ক্লিক করলে প্রথমে অ্যাড পেজ দেখাবে ({`>`}সেকেন্ড কাউন্টডাউন), 
            তারপর আসল ভিডিও পেজে রিডাইরেক্ট হবে।
          </p>
        </div>

        {/* List */}
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground text-sm">লোড হচ্ছে...</div>
        ) : watchAds.length === 0 ? (
          <div className="text-center py-12 bg-card border border-border rounded-xl">
            <Play size={32} className="mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">কোনো Watch Ad নেই</p>
          </div>
        ) : (
          <div className="space-y-3">
            {watchAds.map((ad) => (
              <div key={ad.id} className={`bg-card border rounded-xl p-3 transition-all ${ad.is_active ? "border-primary/30" : "border-border opacity-60"}`}>
                <div className="flex items-start gap-3">
                  {/* Thumbnail */}
                  {ad.thumbnail && (
                    <img src={ad.thumbnail} alt={ad.title} className="w-20 h-14 object-cover rounded-lg flex-shrink-0" />
                  )}
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-sm font-semibold text-foreground truncate">{ad.title}</h3>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${ad.is_active ? "bg-green-500/10 text-green-400" : "bg-muted text-muted-foreground"}`}>
                        {ad.is_active ? "চালু" : "বন্ধ"}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground mb-1.5">
                      <span className="flex items-center gap-0.5"><Eye size={9} /> {ad.views} ভিউ</span>
                      <span className="flex items-center gap-0.5"><MousePointer size={9} /> {ad.clicks} ক্লিক</span>
                      <span>⏱ {ad.ad_duration}s</span>
                      <span>⬆ P{ad.priority}</span>
                    </div>

                    <div className="space-y-0.5 text-[10px]">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <ExternalLink size={8} /> 
                        <span className="truncate">অ্যাড: {ad.ad_url}</span>
                      </div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Play size={8} /> 
                        <span className="truncate">ভিডিও: {ad.video_url}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col gap-1.5 flex-shrink-0">
                    <button onClick={() => toggleActive(ad)} className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80">
                      {ad.is_active ? <ToggleRight size={14} className="text-green-400" /> : <ToggleLeft size={14} />}
                    </button>
                    <button onClick={() => handleEdit(ad)} className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80">
                      <Edit2 size={14} />
                    </button>
                    <button onClick={() => handleDelete(ad.id)} className="p-1.5 rounded-lg bg-destructive/10 hover:bg-destructive/20 text-destructive">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminWatchAds;
