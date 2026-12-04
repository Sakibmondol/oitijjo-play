import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Film, Users, MessageSquare, Bell, DollarSign,
  LogOut, Menu, X, Megaphone, PlayCircle, CreditCard, Loader2, Save, Plus, Trash2, Settings, HardDrive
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
  { icon: Settings, label: "পেমেন্ট সেটিংস", path: "/admin/payment-settings" },
];

interface PaymentSetting {
  id: string;
  method: string;
  account_number: string;
  account_name: string;
  is_active: boolean;
}

const AdminPaymentSettings = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settings, setSettings] = useState<PaymentSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => { fetchSettings(); }, []);

  const fetchSettings = async () => {
    const { data } = await supabase.from("payment_settings").select("*").order("created_at");
    setSettings((data as unknown as PaymentSetting[]) || []);
    setLoading(false);
  };

  const handleUpdate = async (item: PaymentSetting) => {
    setSaving(item.id);
    try {
      await supabase.from("payment_settings").update({
        account_number: item.account_number,
        account_name: item.account_name,
        is_active: item.is_active,
      }).eq("id", item.id);
      toast.success("সেভ হয়েছে!");
      fetchSettings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "সমস্যা হয়েছে");
    } finally {
      setSaving(null);
    }
  };

  const handleAdd = async () => {
    await supabase.from("payment_settings").insert({
      method: "bkash",
      account_number: "01XXXXXXXXX",
      account_name: "",
      is_active: false,
    });
    fetchSettings();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("payment_settings").delete().eq("id", id);
    toast.success("ডিলিট হয়েছে");
    fetchSettings();
  };

  const updateField = <K extends keyof PaymentSetting>(id: string, field: K, value: PaymentSetting[K]) => {
    setSettings((prev) => prev.map((s) => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleLogout = () => {
    localStorage.removeItem("adminLoggedIn");
    navigate("/admin");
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
            <h2 className="font-display text-lg tracking-wide">পেমেন্ট সেটিংস</h2>
          </div>
          <button onClick={handleAdd} className="flex items-center gap-1 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-xs font-medium hover:opacity-90">
            <Plus size={14} /> নতুন যোগ করুন
          </button>
        </header>

        <div className="p-3 lg:p-6 space-y-4">
          <p className="text-xs text-muted-foreground">
            এখানে bKash/নগদ নম্বর সেট করুন যেখানে কাস্টমাররা টাকা পাঠাবে। অ্যাক্টিভ নম্বরগুলো পেমেন্ট পেজে দেখাবে।
          </p>

          {loading ? (
            <div className="text-center py-10"><Loader2 className="animate-spin mx-auto text-muted-foreground" /></div>
          ) : settings.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">কোনো পেমেন্ট মেথড নেই</div>
          ) : (
            <div className="space-y-3">
              {settings.map((item) => (
                <motion.div key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="glass rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <select
                        value={item.method}
                        onChange={(e) => updateField(item.id, "method", e.target.value)}
                        className="bg-secondary border border-border rounded-lg px-2 py-1.5 text-xs text-foreground"
                      >
                        <option value="bkash">bKash</option>
                        <option value="nagad">নগদ</option>
                        <option value="rocket">রকেট</option>
                      </select>
                      <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.is_active}
                          onChange={(e) => updateField(item.id, "is_active", e.target.checked)}
                          className="rounded"
                        />
                        অ্যাক্টিভ
                      </label>
                    </div>
                    <button onClick={() => handleDelete(item.id)} className="text-destructive hover:bg-destructive/10 p-1.5 rounded-lg">
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground mb-0.5 block">অ্যাকাউন্ট নম্বর</label>
                      <input
                        type="tel"
                        value={item.account_number}
                        onChange={(e) => updateField(item.id, "account_number", e.target.value)}
                        className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground"
                        placeholder="01XXXXXXXXX"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground mb-0.5 block">অ্যাকাউন্ট নাম (ঐচ্ছিক)</label>
                      <input
                        type="text"
                        value={item.account_name}
                        onChange={(e) => updateField(item.id, "account_name", e.target.value)}
                        className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground"
                        placeholder="নাম"
                      />
                    </div>
                  </div>

                  <button
                    onClick={() => handleUpdate(item)}
                    disabled={saving === item.id}
                    className="flex items-center gap-1 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-xs font-medium hover:opacity-90 disabled:opacity-50"
                  >
                    {saving === item.id ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                    সেভ করুন
                  </button>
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

export default AdminPaymentSettings;
