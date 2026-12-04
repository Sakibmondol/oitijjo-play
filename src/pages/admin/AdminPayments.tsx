import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Film, Users, MessageSquare, Bell, DollarSign,
  LogOut, Menu, X, Megaphone, PlayCircle, CreditCard, CheckCircle2, XCircle, Clock, Loader2, HardDrive
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { adminAuth as supabase } from "@/lib/admin-auth";
import { toast } from "sonner";

const sidebarItems = [
  { icon: LayoutDashboard, label: "ড্যাশবোর্ড", path: "/admin/dashboard" },
  { icon: Film, label: "সিরিজ", path: "/admin/series" },
  { icon: Users, label: "ইউজার", path: "/admin/users" },
  { icon: MessageSquare, label: "ফিডব্যাক", path: "/admin/feedback" },
  { icon: Bell, label: "নোটিফিকেশন", path: "/admin/notifications" },
  { icon: DollarSign, label: "আর্নিংস", path: "/admin/earnings" },
  { icon: Megaphone, label: "অ্যাডস", path: "/admin/ads" },
  { icon: PlayCircle, label: "Watch Ads", path: "/admin/watch-ads" },
  { icon: CreditCard, label: "পেমেন্ট", path: "/admin/payments" },
  { icon: HardDrive, label: "R2 স্টোরেজ", path: "/admin/storage" },
  { icon: CreditCard, label: "পেমেন্ট সেটিংস", path: "/admin/payment-settings" },
];

interface PaymentRow {
  id: string;
  user_id: string;
  plan_id: string;
  amount: number;
  bkash_trx_id: string;
  bkash_number: string;
  status: string;
  admin_note: string | null;
  created_at: string;
}

interface PlanRow {
  id: string;
  name_bn: string;
  duration_days: number;
}

const AdminPayments = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [plans, setPlans] = useState<Record<string, PlanRow>>({});
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [paymentsRes, plansRes] = await Promise.all([
      supabase.from("payments").select("*").order("created_at", { ascending: false }),
      supabase.from("subscription_plans").select("*"),
    ]);
    setPayments((paymentsRes.data as unknown as PaymentRow[]) || []);
    const plansMap: Record<string, PlanRow> = {};
    ((plansRes.data as unknown as PlanRow[]) || []).forEach((p) => { plansMap[p.id] = p; });
    setPlans(plansMap);
    setLoading(false);
  };

  const handleApprove = async (payment: PaymentRow) => {
    setProcessingId(payment.id);
    try {
      // Update payment status
      await supabase.from("payments").update({ status: "approved" }).eq("id", payment.id);

      // Create subscription
      const plan = plans[payment.plan_id];
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + (plan?.duration_days || 30));

      await supabase.from("user_subscriptions").insert({
        user_id: payment.user_id,
        plan_id: payment.plan_id,
        payment_id: payment.id,
        starts_at: new Date().toISOString(),
        expires_at: expiresAt.toISOString(),
        is_active: true,
      });

      toast.success("পেমেন্ট অ্যাপ্রুভ হয়েছে ও সাবস্ক্রিপশন অ্যাক্টিভ হয়েছে!");
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "সমস্যা হয়েছে");
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setProcessingId(id);
    try {
      await supabase.from("payments").update({ status: "rejected" }).eq("id", id);
      toast.success("পেমেন্ট রিজেক্ট হয়েছে");
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "সমস্যা হয়েছে");
    } finally {
      setProcessingId(null);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("adminLoggedIn");
    navigate("/admin");
  };

  const filteredPayments = filter === "all" ? payments : payments.filter((p) => p.status === filter);

  const stats = {
    total: payments.length,
    pending: payments.filter((p) => p.status === "pending").length,
    approved: payments.filter((p) => p.status === "approved").length,
    totalEarnings: payments.filter((p) => p.status === "approved").reduce((s, p) => s + p.amount, 0),
  };

  return (
    <div className="min-h-screen bg-background flex">
      <aside className={`fixed inset-y-0 left-0 z-50 w-56 bg-card border-r border-border transform transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 lg:static`}>
        <div className="p-4 border-b border-border flex items-center justify-between">
          <Link to="/" className="font-display text-xl text-gradient">CINESTREAM</Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-muted-foreground"><X size={18} /></button>
        </div>
        <nav className="p-2 space-y-0.5">
          {sidebarItems.map((item) => (
            <Link key={item.path} to={item.path}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                location.pathname === item.path ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              }`}>
              <item.icon size={15} /> {item.label}
            </Link>
          ))}
        </nav>
        <div className="absolute bottom-3 left-2 right-2">
          <button onClick={handleLogout} className="flex items-center gap-2 w-full px-3 py-2.5 rounded-lg text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors">
            <LogOut size={15} /> লগআউট
          </button>
        </div>
      </aside>

      <main className="flex-1 lg:ml-0">
        <header className="sticky top-0 z-40 glass border-b border-border px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-foreground"><Menu size={20} /></button>
            <h2 className="font-display text-lg tracking-wide">পেমেন্ট ম্যানেজমেন্ট</h2>
          </div>
        </header>

        <div className="p-3 lg:p-6 space-y-5">
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              { label: "মোট পেমেন্ট", value: stats.total, icon: CreditCard, color: "text-primary" },
              { label: "পেন্ডিং", value: stats.pending, icon: Clock, color: "text-yellow-400" },
              { label: "অ্যাপ্রুভড", value: stats.approved, icon: CheckCircle2, color: "text-green-400" },
              { label: "মোট আয়", value: `৳${stats.totalEarnings}`, icon: DollarSign, color: "text-green-400" },
            ].map((stat, i) => (
              <motion.div key={stat.label} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
                className="glass rounded-xl p-3.5">
                <stat.icon className={stat.color} size={18} />
                <p className="font-display text-2xl mt-1">{stat.value}</p>
                <p className="text-[10px] text-muted-foreground">{stat.label}</p>
              </motion.div>
            ))}
          </div>

          {/* Filter */}
          <div className="flex gap-2">
            {[
              { key: "all", label: "সব" },
              { key: "pending", label: "পেন্ডিং" },
              { key: "approved", label: "অ্যাপ্রুভড" },
              { key: "rejected", label: "রিজেক্টেড" },
            ].map((f) => (
              <button key={f.key} onClick={() => setFilter(f.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  filter === f.key ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}>
                {f.label}
              </button>
            ))}
          </div>

          {/* Payments List */}
          {loading ? (
            <div className="text-center py-10 text-muted-foreground"><Loader2 className="animate-spin mx-auto" /></div>
          ) : filteredPayments.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">কোনো পেমেন্ট নেই</div>
          ) : (
            <div className="space-y-2">
              {filteredPayments.map((p) => (
                <motion.div key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="glass rounded-xl p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-semibold">৳{p.amount}</p>
                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-medium ${
                          p.status === "pending" ? "bg-yellow-500/10 text-yellow-400" :
                          p.status === "approved" ? "bg-green-500/10 text-green-400" :
                          "bg-red-500/10 text-red-400"
                        }`}>
                          {p.status === "pending" ? "পেন্ডিং" : p.status === "approved" ? "অ্যাপ্রুভড" : "রিজেক্টেড"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        প্ল্যান: {plans[p.plan_id]?.name_bn || "অজানা"} • bKash: {p.bkash_number} • TrxID: {p.bkash_trx_id}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {new Date(p.created_at).toLocaleString("bn-BD")}
                      </p>
                    </div>

                    {p.status === "pending" && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleApprove(p)}
                          disabled={processingId === p.id}
                          className="flex items-center gap-1 bg-green-500/10 text-green-400 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-green-500/20 disabled:opacity-50"
                        >
                          {processingId === p.id ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                          অ্যাপ্রুভ
                        </button>
                        <button
                          onClick={() => handleReject(p.id)}
                          disabled={processingId === p.id}
                          className="flex items-center gap-1 bg-red-500/10 text-red-400 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-red-500/20 disabled:opacity-50"
                        >
                          <XCircle size={12} /> রিজেক্ট
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </main>

      <AnimatePresence>
        {sidebarOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-background/60 backdrop-blur-sm z-40 lg:hidden" />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminPayments;
