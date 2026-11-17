import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Film, Users, MessageSquare, Bell, DollarSign,
  LogOut, Menu, X, Megaphone, PlayCircle, CreditCard, Crown, Package,
  Plus, Edit2, Trash2, Save, XCircle, HardDrive
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { adminAuth as supabase } from "@/lib/admin-auth";
import { toast } from "sonner";

const sidebarItems = [
  { icon: LayoutDashboard, label: "ড্যাশবোর্ড", path: "/admin/dashboard" },
  { icon: Film, label: "সিরিজ", path: "/admin/series" },
  { icon: Users, label: "ইউজার", path: "/admin/users" },
  { icon: Crown, label: "প্রিমিয়াম মেম্বার", path: "/admin/premium-members" },
  { icon: MessageSquare, label: "ফিডব্যাক", path: "/admin/feedback" },
  { icon: Bell, label: "নোটিফিকেশন", path: "/admin/notifications" },
  { icon: DollarSign, label: "আর্নিংস", path: "/admin/earnings" },
  { icon: Megaphone, label: "অ্যাডস", path: "/admin/ads" },
  { icon: PlayCircle, label: "Watch Ads", path: "/admin/watch-ads" },
  { icon: CreditCard, label: "পেমেন্ট", path: "/admin/payments" },
  { icon: Package, label: "প্যাকেজ সেটিংস", path: "/admin/packages" },
  { icon: HardDrive, label: "R2 স্টোরেজ", path: "/admin/storage" },
];

interface Plan {
  id: string;
  name: string;
  name_bn: string;
  price: number;
  duration_days: number;
  plan_type: string;
  features: string[];
  is_active: boolean;
}

const emptyPlan = {
  name: "",
  name_bn: "",
  price: 0,
  duration_days: 30,
  plan_type: "monthly",
  features: [] as string[],
  is_active: true,
};

const AdminPackages = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(emptyPlan);
  const [featureInput, setFeatureInput] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("adminLoggedIn");
    navigate("/admin");
  };

  useEffect(() => { fetchPlans(); }, []);

  const fetchPlans = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("subscription_plans")
      .select("*")
      .order("price", { ascending: true });
    setPlans((data as unknown as Plan[]) || []);
    setLoading(false);
  };

  const handleEdit = (plan: Plan) => {
    setEditingId(plan.id);
    setForm({
      name: plan.name,
      name_bn: plan.name_bn,
      price: plan.price,
      duration_days: plan.duration_days,
      plan_type: plan.plan_type,
      features: plan.features,
      is_active: plan.is_active,
    });
    setShowAdd(false);
  };

  const handleSave = async () => {
    if (!form.name || !form.name_bn || form.price <= 0) {
      toast.error("সব তথ্য সঠিকভাবে পূরণ করুন!");
      return;
    }

    if (editingId) {
      const { error } = await supabase
        .from("subscription_plans")
        .update({
          name: form.name,
          name_bn: form.name_bn,
          price: form.price,
          duration_days: form.duration_days,
          plan_type: form.plan_type,
          features: form.features,
          is_active: form.is_active,
        } as any)
        .eq("id", editingId);
      if (error) { toast.error("আপডেট ব্যর্থ"); return; }
      toast.success("প্ল্যান আপডেট হয়েছে!");
    } else {
      const { error } = await supabase
        .from("subscription_plans")
        .insert({
          name: form.name,
          name_bn: form.name_bn,
          price: form.price,
          duration_days: form.duration_days,
          plan_type: form.plan_type,
          features: form.features,
          is_active: form.is_active,
        } as any);
      if (error) { toast.error("যোগ করা ব্যর্থ"); return; }
      toast.success("নতুন প্ল্যান যোগ হয়েছে!");
    }

    setEditingId(null);
    setShowAdd(false);
    setForm(emptyPlan);
    fetchPlans();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("এই প্ল্যান ডিলিট করবেন?")) return;
    await supabase.from("subscription_plans").delete().eq("id", id);
    toast.success("প্ল্যান ডিলিট হয়েছে!");
    fetchPlans();
  };

  const handleToggleActive = async (plan: Plan) => {
    await supabase
      .from("subscription_plans")
      .update({ is_active: !plan.is_active } as any)
      .eq("id", plan.id);
    toast.success(plan.is_active ? "প্ল্যান নিষ্ক্রিয়" : "প্ল্যান সক্রিয়");
    fetchPlans();
  };

  const addFeature = () => {
    if (featureInput.trim()) {
      setForm(f => ({ ...f, features: [...f.features, featureInput.trim()] }));
      setFeatureInput("");
    }
  };

  const removeFeature = (idx: number) => {
    setForm(f => ({ ...f, features: f.features.filter((_, i) => i !== idx) }));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setShowAdd(false);
    setForm(emptyPlan);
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
              <item.icon size={15} />
              {item.label}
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
            <h2 className="font-display text-lg tracking-wide flex items-center gap-2">
              <Package size={20} /> প্যাকেজ সেটিংস
            </h2>
          </div>
          <button
            onClick={() => { setShowAdd(true); setEditingId(null); setForm(emptyPlan); }}
            className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-xs font-medium hover:opacity-90"
          >
            <Plus size={14} /> নতুন প্ল্যান
          </button>
        </header>

        <div className="p-3 lg:p-6 space-y-4">
          {/* Add/Edit Form */}
          <AnimatePresence>
            {(showAdd || editingId) && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                className="glass rounded-xl p-4 border border-primary/20 space-y-3">
                <h3 className="font-display text-sm">{editingId ? "প্ল্যান এডিট করুন" : "নতুন প্ল্যান যোগ করুন"}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-muted-foreground mb-1 block">নাম (English)</label>
                    <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm" placeholder="Monthly" />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground mb-1 block">নাম (বাংলা)</label>
                    <input value={form.name_bn} onChange={e => setForm(f => ({ ...f, name_bn: e.target.value }))}
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm" placeholder="মাসিক" />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground mb-1 block">মূল্য (৳)</label>
                    <input type="number" value={form.price} onChange={e => setForm(f => ({ ...f, price: Number(e.target.value) }))}
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm" placeholder="99" />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground mb-1 block">মেয়াদ (দিন)</label>
                    <input type="number" value={form.duration_days} onChange={e => setForm(f => ({ ...f, duration_days: Number(e.target.value) }))}
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm" placeholder="30" />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground mb-1 block">প্ল্যান টাইপ</label>
                    <select value={form.plan_type} onChange={e => setForm(f => ({ ...f, plan_type: e.target.value }))}
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm">
                      <option value="monthly">মাসিক</option>
                      <option value="yearly">বার্ষিক</option>
                      <option value="weekly">সাপ্তাহিক</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pt-5">
                    <input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}
                      className="accent-primary" />
                    <span className="text-xs">সক্রিয়</span>
                  </div>
                </div>

                {/* Features */}
                <div>
                  <label className="text-[10px] text-muted-foreground mb-1 block">ফিচারস</label>
                  <div className="flex gap-2 mb-2">
                    <input value={featureInput} onChange={e => setFeatureInput(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addFeature())}
                      className="flex-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm" placeholder="ফিচার লিখুন..." />
                    <button onClick={addFeature} className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-xs">যোগ</button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {form.features.map((f, i) => (
                      <span key={i} className="bg-secondary text-xs px-2 py-1 rounded-full flex items-center gap-1">
                        {f}
                        <button onClick={() => removeFeature(i)} className="text-destructive"><XCircle size={12} /></button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button onClick={handleSave} className="flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-xs font-medium">
                    <Save size={14} /> সেভ করুন
                  </button>
                  <button onClick={cancelEdit} className="px-4 py-2 rounded-lg text-xs border border-border text-muted-foreground hover:text-foreground">
                    বাতিল
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Plans List */}
          {loading ? (
            <div className="text-center py-10 text-muted-foreground text-sm">লোড হচ্ছে...</div>
          ) : plans.length === 0 ? (
            <div className="text-center py-10">
              <Package size={48} className="mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground text-sm">কোনো প্ল্যান নেই</p>
            </div>
          ) : (
            <div className="space-y-2">
              {plans.map((plan) => (
                <motion.div key={plan.id}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  className={`glass rounded-xl p-4 border ${plan.is_active ? "border-primary/20" : "border-border opacity-60"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Crown size={14} className="text-primary" />
                        <span className="font-medium text-sm">{plan.name_bn}</span>
                        <span className="text-[10px] text-muted-foreground">({plan.name})</span>
                        {!plan.is_active && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-destructive/10 text-destructive">নিষ্ক্রিয়</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                        <span className="text-lg font-bold text-foreground">৳{plan.price}</span>
                        <span>/ {plan.duration_days} দিন</span>
                        <span className="px-1.5 py-0.5 rounded bg-secondary text-[10px]">{plan.plan_type}</span>
                      </div>
                      {plan.features.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {plan.features.map((f, i) => (
                            <span key={i} className="text-[10px] bg-secondary px-2 py-0.5 rounded-full">{f}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button onClick={() => handleToggleActive(plan)}
                        className={`text-[9px] px-2 py-1 rounded-md transition-colors ${
                          plan.is_active ? "bg-green-500/10 text-green-400" : "bg-yellow-500/10 text-yellow-400"
                        }`}>
                        {plan.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}
                      </button>
                      <button onClick={() => handleEdit(plan)}
                        className="p-1.5 rounded-md text-primary hover:bg-primary/10 transition-colors">
                        <Edit2 size={13} />
                      </button>
                      <button onClick={() => handleDelete(plan.id)}
                        className="p-1.5 rounded-md text-destructive hover:bg-destructive/10 transition-colors">
                        <Trash2 size={13} />
                      </button>
                    </div>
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

export default AdminPackages;
