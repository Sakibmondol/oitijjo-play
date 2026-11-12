import { Link } from "react-router-dom";
import { ArrowLeft, DollarSign, TrendingUp, CreditCard, Users, Download, FileText } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

const earningsData = [
  { month: "জানুয়ারি", amount: 12500 },
  { month: "ফেব্রুয়ারি", amount: 18300 },
  { month: "মার্চ", amount: 45200 },
];

const transactions = [
  { id: "1", user: "রাহুল ইসলাম", plan: "Premium Monthly", amount: 299, date: "2026-03-25", method: "bKash" },
  { id: "2", user: "আরিফ চৌধুরী", plan: "Premium Yearly", amount: 2499, date: "2026-03-24", method: "Nagad" },
  { id: "3", user: "তানিয়া আক্তার", plan: "Premium Monthly", amount: 299, date: "2026-03-23", method: "Card" },
  { id: "4", user: "সাকিব হাসান", plan: "Premium Monthly", amount: 299, date: "2026-03-22", method: "bKash" },
];

const AdminEarnings = () => {
  const totalEarnings = earningsData.reduce((sum, e) => sum + e.amount, 0);
  const stats = [
    { label: "মোট আয়", value: `৳${totalEarnings.toLocaleString()}`, icon: DollarSign, color: "text-green-400" },
    { label: "এই মাসে", value: "৳45,200", icon: TrendingUp, color: "text-primary" },
    { label: "প্রিমিয়াম ইউজার", value: "128", icon: Users, color: "text-accent" },
    { label: "পেমেন্ট সংখ্যা", value: "342", icon: CreditCard, color: "text-yellow-400" },
  ];

  const exportCsv = () => {
    const rows: Array<Array<string | number>> = [
      ["আর্নিংস রিপোর্ট"],
      [],
      ["সারসংক্ষেপ"],
      ["বিবরণ", "পরিমাণ"],
      ...stats.map(({ label, value }) => [label, value]),
      [],
      ["মাসিক আয়"],
      ["মাস", "পরিমাণ"],
      ...earningsData.map(({ month, amount }) => [month, amount]),
      [],
      ["সাম্প্রতিক লেনদেন"],
      ["ইউজার", "প্ল্যান", "পরিমাণ", "পদ্ধতি", "তারিখ"],
      ...transactions.map(({ user, plan, amount, method, date }) => [user, plan, amount, method, date]),
    ];
    const csv = rows
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "earnings-report.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  const exportPdf = () => window.print();

  return (
    <div className="earnings-report min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 lg:px-8 py-4 flex flex-wrap items-center gap-3">
        <Link to="/admin/dashboard" className="earnings-back-link text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </Link>
        <h2 className="font-display text-2xl tracking-wide flex-1">আর্নিংস রিপোর্ট</h2>
        <div className="earnings-export-actions flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={exportCsv}>
            <Download aria-hidden="true" /> CSV
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={exportPdf}>
            <FileText aria-hidden="true" /> PDF
          </Button>
        </div>
      </header>

      <div className="p-4 lg:p-8 space-y-8">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="glass rounded-2xl p-5"
            >
              <stat.icon className={stat.color} size={22} />
              <p className="font-display text-3xl mt-3">{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Monthly Earnings */}
        <div className="glass rounded-2xl p-6">
          <h3 className="font-display text-xl tracking-wide mb-4">মাসিক আয়</h3>
          <div className="space-y-3">
            {earningsData.map((data) => (
              <div key={data.month} className="flex items-center gap-4">
                <span className="text-sm text-muted-foreground w-24">{data.month}</span>
                <div className="flex-1 bg-secondary rounded-full h-4 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(data.amount / 50000) * 100}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="h-full rounded-full"
                    style={{ background: "var(--gradient-accent)" }}
                  />
                </div>
                <span className="text-sm font-medium w-20 text-right">৳{data.amount.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Transactions */}
        <div>
          <h3 className="font-display text-xl tracking-wide mb-4">সাম্প্রতিক লেনদেন</h3>
          <div className="glass rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-5 py-3 text-muted-foreground font-medium">ইউজার</th>
                    <th className="text-left px-5 py-3 text-muted-foreground font-medium hidden sm:table-cell">প্ল্যান</th>
                    <th className="text-left px-5 py-3 text-muted-foreground font-medium">পরিমাণ</th>
                    <th className="text-left px-5 py-3 text-muted-foreground font-medium hidden sm:table-cell">পদ্ধতি</th>
                    <th className="text-left px-5 py-3 text-muted-foreground font-medium">তারিখ</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                      <td className="px-5 py-3 font-medium">{tx.user}</td>
                      <td className="px-5 py-3 hidden sm:table-cell text-muted-foreground">{tx.plan}</td>
                      <td className="px-5 py-3 text-green-400 font-medium">৳{tx.amount}</td>
                      <td className="px-5 py-3 hidden sm:table-cell text-muted-foreground">{tx.method}</td>
                      <td className="px-5 py-3 text-muted-foreground">{tx.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminEarnings;
