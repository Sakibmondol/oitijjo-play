import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Send, Bell } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { seriesData } from "@/data/series";

const AdminNotifications = () => {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [selectedSeries, setSelectedSeries] = useState("");
  const { toast } = useToast();

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      title: "নোটিফিকেশন পাঠানো হয়েছে! ✅",
      description: `"${title}" সফলভাবে সব ইউজারদের কাছে পাঠানো হয়েছে।`,
    });
    setTitle("");
    setMessage("");
    setSelectedSeries("");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 lg:px-8 py-4 flex items-center gap-3">
        <Link to="/admin/dashboard" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </Link>
        <h2 className="font-display text-2xl tracking-wide">নোটিফিকেশন পাঠান</h2>
      </header>

      <div className="p-4 lg:p-8 max-w-2xl">
        <form onSubmit={handleSend} className="glass rounded-2xl p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium mb-2">সিরিজ সিলেক্ট করুন</label>
            <select
              value={selectedSeries}
              onChange={(e) => setSelectedSeries(e.target.value)}
              className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">সব ইউজার</option>
              {seriesData.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">নোটিফিকেশন টাইটেল</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: নতুন এপিসোড রিলিজ!"
              required
              className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">মেসেজ</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="নোটিফিকেশন মেসেজ লিখুন..."
              required
              rows={4}
              className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>

          <button
            type="submit"
            className="flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-xl text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Send size={16} />
            নোটিফিকেশন পাঠান
          </button>
        </form>

        {/* Recent Notifications */}
        <div className="mt-8">
          <h3 className="font-display text-xl tracking-wide mb-4">সাম্প্রতিক নোটিফিকেশন</h3>
          <div className="space-y-3">
            {[
              { title: "নতুন এপিসোড: ছায়া পর্ব ৫", date: "2026-03-25", count: 1200 },
              { title: "প্রিমিয়াম অফার: ৫০% ছাড়!", date: "2026-03-20", count: 3500 },
              { title: "নতুন সিরিজ: নক্ষত্রলোক", date: "2026-03-15", count: 2800 },
            ].map((notif, i) => (
              <div key={i} className="glass rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Bell className="text-primary" size={18} />
                  <div>
                    <p className="text-sm font-medium">{notif.title}</p>
                    <p className="text-xs text-muted-foreground">{notif.date}</p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">{notif.count} জনকে পাঠানো</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminNotifications;
