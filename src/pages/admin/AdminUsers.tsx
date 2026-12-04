import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Film, Users, MessageSquare, Bell, DollarSign,
  LogOut, Menu, X, Megaphone, PlayCircle, CreditCard, Crown, Search, Crown as CrownIcon,
  Edit, Key, Save, Eye, EyeOff, Settings, Package, HardDrive
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { adminAuth } from "@/lib/admin-auth";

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
  { icon: Settings, label: "সেটিংস", path: "/admin/settings" },
];

interface UserProfile {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  created_at: string;
  is_premium: boolean;
}

const AdminUsers = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Edit states
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editMode, setEditMode] = useState<"name" | "password" | null>(null);
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const { isAdmin, checking: adminChecking } = useAdminAuth();

  const handleLogout = async () => {
    await adminAuth.auth.signOut();
    navigate("/admin");
  };

  useEffect(() => {
    if (!adminChecking && isAdmin) {
      void fetchUsers();
    }
  }, [adminChecking, isAdmin]);

  const fetchUsers = async () => {
    setLoading(true);
    const { data: profiles } = await adminAuth
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });

    const { data: subs } = await adminAuth
      .from("user_subscriptions")
      .select("user_id")
      .eq("is_active", true)
      .gte("expires_at", new Date().toISOString());

    const premiumUserIds = new Set(subs?.map(s => s.user_id) || []);

    const result: UserProfile[] = (profiles || []).map(p => ({
      id: p.id,
      user_id: p.user_id,
      display_name: p.display_name,
      avatar_url: p.avatar_url,
      phone: p.phone,
      created_at: p.created_at,
      is_premium: premiumUserIds.has(p.user_id),
    }));

    setUsers(result);
    setLoading(false);
  };

  const openEditName = (user: UserProfile) => {
    setEditingUser(user);
    setEditMode("name");
    setNewName(user.display_name || "");
  };

  const openEditPassword = (user: UserProfile) => {
    setEditingUser(user);
    setEditMode("password");
    setNewPassword("");
    setShowPassword(false);
  };

  const closeEdit = () => {
    setEditingUser(null);
    setEditMode(null);
    setNewName("");
    setNewPassword("");
  };

  const handleSaveName = async () => {
    if (!editingUser || !newName.trim()) return;
    setSaving(true);
    try {
      const { data: { session } } = await adminAuth.auth.getSession();
      const { data, error } = await adminAuth.functions.invoke("admin-update-user", {
        body: { user_id: editingUser.user_id, action: "update_name", display_name: newName.trim() },
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: "সফল!", description: "ইউজারের নাম পরিবর্তন হয়েছে।" });
      closeEdit();
      fetchUsers();
    } catch (err) {
      toast({ title: "ব্যর্থ", description: err instanceof Error ? err.message : "নাম পরিবর্তন করা যায়নি।", variant: "destructive" });
    }
    setSaving(false);
  };

  const handleSavePassword = async () => {
    if (!editingUser || newPassword.length < 6) {
      toast({ title: "ব্যর্থ", description: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { data: { session } } = await adminAuth.auth.getSession();
      const { data, error } = await adminAuth.functions.invoke("admin-update-user", {
        body: { user_id: editingUser.user_id, action: "update_password", password: newPassword },
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: "সফল!", description: "পাসওয়ার্ড পরিবর্তন হয়েছে।" });
      closeEdit();
    } catch (err) {
      toast({ title: "ব্যর্থ", description: err instanceof Error ? err.message : "পাসওয়ার্ড পরিবর্তন করা যায়নি।", variant: "destructive" });
    }
    setSaving(false);
  };

  const filteredUsers = users.filter(u =>
    (u.display_name || "").toLowerCase().includes(search.toLowerCase()) ||
    (u.phone || "").includes(search)
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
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
              <Users size={20} /> ইউজার ম্যানেজমেন্ট
            </h2>
          </div>
          <span className="text-xs text-muted-foreground">{users.length} জন ইউজার</span>
        </header>

        <div className="p-3 lg:p-6 space-y-4">
          {/* Search */}
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম বা ফোন দিয়ে সার্চ..."
              className="w-full bg-secondary border border-border rounded-xl pl-9 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {loading ? (
            <div className="text-center py-10 text-muted-foreground text-sm">লোড হচ্ছে...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-10">
              <Users size={48} className="mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground text-sm">কোনো ইউজার পাওয়া যায়নি</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredUsers.map((user, i) => (
                <motion.div key={user.id}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="glass rounded-xl p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center shrink-0 overflow-hidden">
                      {user.avatar_url ? (
                        <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Users size={16} className="text-muted-foreground" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-sm truncate">{user.display_name || "Unknown"}</span>
                        {user.is_premium && <CrownIcon size={12} className="text-yellow-400 shrink-0" />}
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        {user.phone || "ফোন নেই"} • যোগদান: {new Date(user.created_at).toLocaleDateString("bn-BD")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => openEditName(user)}
                      className="p-1.5 rounded-lg bg-secondary hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                      title="নাম পরিবর্তন"
                    >
                      <Edit size={14} />
                    </button>
                    <button
                      onClick={() => openEditPassword(user)}
                      className="p-1.5 rounded-lg bg-secondary hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                      title="পাসওয়ার্ড পরিবর্তন"
                    >
                      <Key size={14} />
                    </button>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                      user.is_premium
                        ? "bg-yellow-500/10 text-yellow-400"
                        : "bg-secondary text-muted-foreground"
                    }`}>
                      {user.is_premium ? "প্রিমিয়াম" : "ফ্রি"}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Edit Modal */}
      <AnimatePresence>
        {editingUser && editMode && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/70 backdrop-blur-sm z-[60] flex items-center justify-center px-4"
            onClick={closeEdit}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass rounded-2xl p-5 w-full max-w-sm space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center overflow-hidden">
                  {editingUser.avatar_url ? (
                    <img src={editingUser.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Users size={18} className="text-muted-foreground" />
                  )}
                </div>
                <div>
                  <p className="font-medium text-sm">{editingUser.display_name || "Unknown"}</p>
                  <p className="text-[10px] text-muted-foreground">{editingUser.phone || "ফোন নেই"}</p>
                </div>
              </div>

              {editMode === "name" && (
                <>
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Edit size={15} /> নাম পরিবর্তন করুন
                  </h3>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="নতুন নাম লিখুন"
                    className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <div className="flex gap-2">
                    <button onClick={closeEdit} className="flex-1 py-2.5 rounded-xl border border-border text-sm text-muted-foreground hover:bg-secondary transition-colors">
                      বাতিল
                    </button>
                    <button onClick={handleSaveName} disabled={saving || !newName.trim()}
                      className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-1.5">
                      <Save size={14} /> {saving ? "সেভ হচ্ছে..." : "সেভ করুন"}
                    </button>
                  </div>
                </>
              )}

              {editMode === "password" && (
                <>
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Key size={15} /> পাসওয়ার্ড পরিবর্তন করুন
                  </h3>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
                      className="w-full bg-secondary border border-border rounded-xl px-4 pr-10 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={closeEdit} className="flex-1 py-2.5 rounded-xl border border-border text-sm text-muted-foreground hover:bg-secondary transition-colors">
                      বাতিল
                    </button>
                    <button onClick={handleSavePassword} disabled={saving || newPassword.length < 6}
                      className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-1.5">
                      <Save size={14} /> {saving ? "সেভ হচ্ছে..." : "সেভ করুন"}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {sidebarOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-background/60 backdrop-blur-sm z-40 lg:hidden" />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminUsers;
