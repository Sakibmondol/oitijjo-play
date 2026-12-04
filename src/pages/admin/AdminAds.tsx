import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Eye, MousePointer, ToggleLeft, ToggleRight, Edit2, Image, Video, Megaphone, X, BarChart3 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAds, Ad } from "@/hooks/useAds";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { fromDatetimeLocalValue, toDatetimeLocalValue } from "@/lib/datetime-local";
import { canTargetSeriesAtPosition } from "@/lib/ad-targeting";
import { useSeries } from "@/context/SeriesContext";
import AdPositionPreview from "@/components/admin/AdPositionPreview";

const adTypes = [
  { value: "banner", label: "ব্যানার", icon: Image },
  { value: "video", label: "ভিডিও", icon: Video },
  { value: "popup", label: "পপ-আপ", icon: Megaphone },
];

const adPositions = [
  { value: "homepage_top", label: "হোমপেজ টপ" },
  { value: "homepage_middle", label: "হোমপেজ মিডল" },
  { value: "player_top", label: "প্লেয়ার পেজ টপ" },
  { value: "player_bottom", label: "প্লেয়ার পেজ বটম" },
  { value: "sidebar", label: "সাইডবার" },
  { value: "between_content", label: "কন্টেন্টের মাঝে" },
];

const adNetworks = [
  { value: "custom", label: "কাস্টম" },
  { value: "adsense", label: "Google AdSense" },
  { value: "other", label: "অন্যান্য" },
];

const emptyAd: Partial<Ad> = {
  title: "",
  type: "banner",
  position: "homepage_top",
  series_id: null,
  image_url: "",
  video_url: "",
  link_url: "",
  is_active: true,
  ad_network: "custom",
  ad_code: "",
  priority: 0,
};

const AdminAds = () => {
  const { ads, isLoading, addAd, updateAd, deleteAd } = useAds();
  const { allSeries } = useSeries();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<Ad>>(emptyAd);

  const handleSubmit = async () => {
    const adTitle = form.title;
    if (!adTitle) { toast.error("টাইটেল দিন"); return; }
    if (form.series_id && !canTargetSeriesAtPosition(form.position || "")) {
      toast.error("সিরিজ নির্দিষ্ট বিজ্ঞাপনের জন্য প্লেয়ার পেজ টপ, বটম বা সাইডবার বেছে নিন");
      return;
    }
    try {
      if (editId) {
        await updateAd(editId, form);
        toast.success("অ্যাড আপডেট হয়েছে");
      } else {
        await addAd({ ...form, title: adTitle });
        toast.success("অ্যাড যোগ হয়েছে");
      }
      setShowForm(false);
      setEditId(null);
      setForm(emptyAd);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "বিজ্ঞাপন সংরক্ষণে সমস্যা হয়েছে");
    }
  };

  const handleEdit = (ad: Ad) => {
    setForm(ad);
    setEditId(ad.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("ডিলিট করতে চান?")) return;
    try {
      await deleteAd(id);
      toast.success("ডিলিট হয়েছে");
    } catch (e) { toast.error(e instanceof Error ? e.message : "বিজ্ঞাপন মুছতে সমস্যা হয়েছে"); }
  };

  const handleToggle = async (ad: Ad) => {
    await updateAd(ad.id, { is_active: !ad.is_active });
    toast.success(ad.is_active ? "অ্যাড বন্ধ হয়েছে" : "অ্যাড চালু হয়েছে");
  };

  const totalViews = ads.reduce((s, a) => s + a.views, 0);
  const totalClicks = ads.reduce((s, a) => s + a.clicks, 0);
  const avgCTR = totalViews > 0 ? ((totalClicks / totalViews) * 100).toFixed(1) : "0";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/admin/dashboard" className="text-muted-foreground hover:text-foreground"><ArrowLeft size={18} /></Link>
          <h2 className="font-display text-lg tracking-wide">অ্যাডস ম্যানেজমেন্ট</h2>
        </div>
        <button onClick={() => { setForm(emptyAd); setEditId(null); setShowForm(true); }} className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-xs font-medium">
          <Plus size={14} /> নতুন অ্যাড
        </button>
      </header>

      <div className="p-3 lg:p-6 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            { label: "মোট অ্যাডস", value: ads.length, icon: Megaphone, color: "text-primary" },
            { label: "মোট ভিউ", value: totalViews.toLocaleString(), icon: Eye, color: "text-accent" },
            { label: "মোট ক্লিক", value: totalClicks.toLocaleString(), icon: MousePointer, color: "text-green-400" },
            { label: "গড় CTR", value: `${avgCTR}%`, icon: ToggleRight, color: "text-yellow-400" },
          ].map((stat, i) => (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="glass rounded-xl p-3">
              <stat.icon className={stat.color} size={16} />
              <p className="font-display text-xl mt-1">{stat.value}</p>
              <p className="text-[10px] text-muted-foreground">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Performance Chart */}
        {ads.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
            className="glass rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 size={16} className="text-primary" />
              <h3 className="font-display text-sm">অ্যাডস পারফরম্যান্স</h3>
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ads.map(a => ({
                  name: a.title.length > 10 ? a.title.slice(0, 10) + "…" : a.title,
                  ভিউ: a.views,
                  ক্লিক: a.clicks,
                }))} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="ভিউ" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ক্লিক" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {/* CTR per ad */}
            <div className="mt-3 space-y-1.5">
              <p className="text-[10px] text-muted-foreground font-medium">প্রতিটি অ্যাডের CTR</p>
              {ads.map(ad => {
                const ctr = ad.views > 0 ? ((ad.clicks / ad.views) * 100) : 0;
                return (
                  <div key={ad.id} className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground truncate w-24">{ad.title}</span>
                    <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${Math.min(ctr, 100)}%` }} />
                    </div>
                    <span className="text-[10px] font-medium w-10 text-right">{ctr.toFixed(1)}%</span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Ads List */}
        <div className="space-y-2">
          {isLoading && <p className="text-center text-muted-foreground text-xs py-8">লোড হচ্ছে...</p>}
          {!isLoading && ads.length === 0 && <p className="text-center text-muted-foreground text-xs py-8">কোনো অ্যাড নেই</p>}
          {ads.map((ad, i) => (
            <motion.div key={ad.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}
              className="glass rounded-xl p-3 flex items-center gap-3">
              {/* Preview */}
              <div className="w-16 h-12 rounded-lg overflow-hidden bg-secondary flex-shrink-0">
                {ad.image_url ? (
                  <img src={ad.image_url} alt={ad.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    {ad.type === "video" ? <Video size={16} className="text-muted-foreground" /> : <Image size={16} className="text-muted-foreground" />}
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-semibold truncate">{ad.title}</h3>
                  <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-bold ${ad.is_active ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"}`}>
                    {ad.is_active ? "চালু" : "বন্ধ"}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
                  <span>{adTypes.find(t => t.value === ad.type)?.label || ad.type}</span>
                  <span>•</span>
                  <span>{adPositions.find(p => p.value === ad.position)?.label || ad.position}</span>
                  <span>•</span>
                  <span>{ad.series_id ? `সিরিজ: ${allSeries.find((series) => series.id === ad.series_id)?.title || "অজানা সিরিজ"}` : "সাধারণ বিজ্ঞাপন"}</span>
                  <span>•</span>
                  <span className="flex items-center gap-0.5"><Eye size={8} />{ad.views}</span>
                  <span className="flex items-center gap-0.5"><MousePointer size={8} />{ad.clicks}</span>
                  <span>{ad.views > 0 ? ((ad.clicks / ad.views) * 100).toFixed(1) : 0}% CTR</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button onClick={() => handleToggle(ad)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
                  {ad.is_active ? <ToggleRight size={16} className="text-green-400" /> : <ToggleLeft size={16} className="text-muted-foreground" />}
                </button>
                <button onClick={() => handleEdit(ad)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
                  <Edit2 size={14} className="text-muted-foreground" />
                </button>
                <button onClick={() => handleDelete(ad.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors">
                  <Trash2 size={14} className="text-destructive" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Add/Edit Form Modal */}
      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={() => setShowForm(false)}>
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-card border border-border rounded-t-2xl sm:rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base">{editId ? "অ্যাড এডিট" : "নতুন অ্যাড"}</h3>
                <button onClick={() => setShowForm(false)}><X size={18} /></button>
              </div>

              <input value={form.title || ""} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="অ্যাড টাইটেল" className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs" />

              {/* Type */}
              <div>
                <label className="text-[10px] text-muted-foreground mb-1 block">ধরন</label>
                <div className="flex gap-2">
                  {adTypes.map(t => (
                    <button key={t.value} onClick={() => setForm({ ...form, type: t.value as Ad["type"] })}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium border transition-all ${form.type === t.value ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}>
                      <t.icon size={13} /> {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Position */}
              <div>
                <label className="text-[10px] text-muted-foreground mb-1 block">পজিশন</label>
                <select value={form.position || "homepage_top"} onChange={e => setForm({ ...form, position: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs">
                  {adPositions.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-muted-foreground mb-1 block">কোন সিরিজে দেখাবেন</label>
                <select value={form.series_id || ""} onChange={e => setForm({ ...form, series_id: e.target.value || null })} className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs">
                  <option value="">সাধারণ বিজ্ঞাপন — সব সিরিজে</option>
                  {allSeries.map(series => <option key={series.id} value={series.id}>{series.title}</option>)}
                </select>
                <p className="mt-1 text-[10px] text-muted-foreground">নির্দিষ্ট সিরিজের বিজ্ঞাপনের জন্য প্লেয়ার পেজ টপ, বটম বা সাইডবার পজিশন বেছে নিন।</p>
              </div>

              {/* Position Preview */}
              <AdPositionPreview position={form.position || "homepage_top"} imageUrl={form.image_url || undefined} />

              {/* Network */}
              <div>
                <label className="text-[10px] text-muted-foreground mb-1 block">অ্যাড নেটওয়ার্ক</label>
                <select value={form.ad_network || "custom"} onChange={e => setForm({ ...form, ad_network: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs">
                  {adNetworks.map(n => <option key={n.value} value={n.value}>{n.label}</option>)}
                </select>
              </div>

              {form.ad_network === "custom" ? (
                <>
                  <input value={form.image_url || ""} onChange={e => setForm({ ...form, image_url: e.target.value })} placeholder="ইমেজ URL" className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs" />
                  {form.type === "video" && (
                    <input value={form.video_url || ""} onChange={e => setForm({ ...form, video_url: e.target.value })} placeholder="ভিডিও URL" className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs" />
                  )}
                  <input value={form.link_url || ""} onChange={e => setForm({ ...form, link_url: e.target.value })} placeholder="ক্লিক লিংক URL" className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs" />
                </>
              ) : (
                <textarea value={form.ad_code || ""} onChange={e => setForm({ ...form, ad_code: e.target.value })} placeholder="অ্যাড কোড পেস্ট করুন (HTML/JS)" rows={4} className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs font-mono" />
              )}

              {/* Schedule */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-muted-foreground mb-1 block">শুরু (ঐচ্ছিক)</label>
                  <input
                    type="datetime-local"
                    value={toDatetimeLocalValue(form.schedule_start)}
                    onChange={e => setForm({ ...form, schedule_start: fromDatetimeLocalValue(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground mb-1 block">শেষ (ঐচ্ছিক)</label>
                  <input
                    type="datetime-local"
                    value={toDatetimeLocalValue(form.schedule_end)}
                    onChange={e => setForm({ ...form, schedule_end: fromDatetimeLocalValue(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs"
                  />
                </div>
              </div>

              <input type="number" value={form.priority || 0} onChange={e => setForm({ ...form, priority: Number(e.target.value) })} placeholder="প্রায়োরিটি (বেশি = আগে দেখাবে)" className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-xs" />

              {/* Preview */}
              {form.image_url && (
                <div className="rounded-lg overflow-hidden border border-border">
                  <img src={form.image_url} alt="preview" className="w-full h-24 object-cover" />
                </div>
              )}

              <button onClick={handleSubmit} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-semibold text-xs">
                {editId ? "আপডেট করুন" : "অ্যাড যোগ করুন"}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminAds;
