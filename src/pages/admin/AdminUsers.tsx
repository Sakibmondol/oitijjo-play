import { Link } from "react-router-dom";
import { ArrowLeft, Search, Ban, Trash2, Shield } from "lucide-react";
import { motion } from "framer-motion";

const mockUsers = [
  { id: "1", name: "রাহুল ইসলাম", email: "rahul@email.com", plan: "Premium", status: "Active", joinDate: "2025-10-12", views: 342 },
  { id: "2", name: "তানিয়া আক্তার", email: "tania@email.com", plan: "Free", status: "Active", joinDate: "2025-11-05", views: 128 },
  { id: "3", name: "সাকিব হাসান", email: "sakib@email.com", plan: "Premium", status: "Blocked", joinDate: "2025-09-20", views: 567 },
  { id: "4", name: "মিতু রহমান", email: "mitu@email.com", plan: "Free", status: "Active", joinDate: "2026-01-03", views: 89 },
  { id: "5", name: "আরিফ চৌধুরী", email: "arif@email.com", plan: "Premium", status: "Active", joinDate: "2025-08-15", views: 890 },
];

const AdminUsers = () => {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 lg:px-8 py-4 flex items-center gap-3">
        <Link to="/admin/dashboard" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </Link>
        <h2 className="font-display text-2xl tracking-wide">ইউজার ম্যানেজমেন্ট</h2>
      </header>

      <div className="p-4 lg:p-8 space-y-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
          <input
            type="text"
            placeholder="ইউজার সার্চ করুন..."
            className="w-full bg-secondary border border-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="glass rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left px-5 py-3 text-muted-foreground font-medium">নাম</th>
                  <th className="text-left px-5 py-3 text-muted-foreground font-medium hidden md:table-cell">ইমেইল</th>
                  <th className="text-left px-5 py-3 text-muted-foreground font-medium">প্ল্যান</th>
                  <th className="text-left px-5 py-3 text-muted-foreground font-medium">স্ট্যাটাস</th>
                  <th className="text-left px-5 py-3 text-muted-foreground font-medium hidden sm:table-cell">ভিউজ</th>
                  <th className="text-left px-5 py-3 text-muted-foreground font-medium">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {mockUsers.map((user, i) => (
                  <motion.tr
                    key={user.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className="border-b border-border/50 hover:bg-secondary/30 transition-colors"
                  >
                    <td className="px-5 py-3 font-medium">{user.name}</td>
                    <td className="px-5 py-3 hidden md:table-cell text-muted-foreground">{user.email}</td>
                    <td className="px-5 py-3">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                        user.plan === "Premium"
                          ? "bg-primary/10 text-primary"
                          : "bg-secondary text-muted-foreground"
                      }`}>
                        {user.plan}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                        user.status === "Active"
                          ? "bg-green-500/10 text-green-400"
                          : "bg-destructive/10 text-destructive"
                      }`}>
                        {user.status === "Active" ? "সক্রিয়" : "ব্লকড"}
                      </span>
                    </td>
                    <td className="px-5 py-3 hidden sm:table-cell text-muted-foreground">{user.views}</td>
                    <td className="px-5 py-3">
                      <div className="flex gap-2">
                        <button className="p-1.5 rounded-lg text-yellow-400 hover:bg-yellow-400/10 transition-colors" title="Block">
                          <Ban size={15} />
                        </button>
                        <button className="p-1.5 rounded-lg text-destructive hover:bg-destructive/10 transition-colors" title="Delete">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;
