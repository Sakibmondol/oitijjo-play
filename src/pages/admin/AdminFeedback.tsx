import { Link } from "react-router-dom";
import { ArrowLeft, MessageSquare, Star, Flag } from "lucide-react";
import { motion } from "framer-motion";

const mockFeedback = [
  { id: "1", user: "রাহুল ইসলাম", series: "ছায়া", type: "review", rating: 5, message: "অসাধারণ সিরিজ! প্রতিটি এপিসোড শ্বাসরুদ্ধকর।", date: "2026-03-20" },
  { id: "2", user: "তানিয়া আক্তার", series: "পলাতক", type: "report", rating: 0, message: "ভিডিও লোড হচ্ছে না, দয়া করে ঠিক করুন।", date: "2026-03-19" },
  { id: "3", user: "সাকিব হাসান", series: "প্রেমের রঙ", type: "review", rating: 4, message: "সুন্দর গল্প, তবে শেষটা আরেকটু ভালো হতে পারতো।", date: "2026-03-18" },
  { id: "4", user: "মিতু রহমান", series: "ভূতুড়ে বাড়ি", type: "report", rating: 0, message: "সাবটাইটেল সিংক হচ্ছে না।", date: "2026-03-17" },
];

const AdminFeedback = () => {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 lg:px-8 py-4 flex items-center gap-3">
        <Link to="/admin/dashboard" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </Link>
        <h2 className="font-display text-2xl tracking-wide">ফিডব্যাক ও রিপোর্ট</h2>
      </header>

      <div className="p-4 lg:p-8 space-y-4">
        {mockFeedback.map((fb, i) => (
          <motion.div
            key={fb.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="glass rounded-2xl p-5"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                {fb.type === "review" ? (
                  <MessageSquare className="text-primary" size={18} />
                ) : (
                  <Flag className="text-destructive" size={18} />
                )}
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                  fb.type === "review"
                    ? "bg-primary/10 text-primary"
                    : "bg-destructive/10 text-destructive"
                }`}>
                  {fb.type === "review" ? "রিভিউ" : "রিপোর্ট"}
                </span>
              </div>
              <span className="text-xs text-muted-foreground">{fb.date}</span>
            </div>
            <p className="text-foreground mb-2">{fb.message}</p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span>👤 {fb.user}</span>
              <span>🎬 {fb.series}</span>
              {fb.type === "review" && (
                <span className="text-yellow-400">
                  {"⭐".repeat(fb.rating)}
                </span>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default AdminFeedback;
