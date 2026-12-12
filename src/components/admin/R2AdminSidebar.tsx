import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Film,
  Clapperboard,
  Users,
  Crown,
  MessageSquare,
  Bell,
  DollarSign,
  Megaphone,
  PlayCircle,
  CreditCard,
  Package,
  Settings,
  HardDrive,
  ArrowLeftRight,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { adminAuth } from "@/lib/admin-auth";
import { Button } from "@/components/ui/button";
import { StorageUploadDialog } from '@/components/admin/StorageUploadDialog';

type StorageNavItem = { id: string; storage_name: string; is_enabled: boolean; connection_status: string };
const STORAGE_NAV_EVENT = "r2-storage-connections-updated";

const sidebarItems = [
  { icon: LayoutDashboard, label: "ড্যাশবোর্ড", path: "/admin/dashboard" },
  { icon: Film, label: "সিরিজ", path: "/admin/series" },
  { icon: Clapperboard, label: "মুভি", path: "/admin/movies/add" },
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
  { icon: HardDrive, label: "Backblaze B2", path: "/admin/b2-storage" },
  { icon: HardDrive, label: "TeraBox", path: "/admin/terabox-storage" },
  { icon: ArrowLeftRight, label: "প্রজেক্ট স্থানান্তর", path: "/admin/project-transfers" },
  { icon: Settings, label: "সেটিংস", path: "/admin/settings" },
];

export function R2AdminSidebar({ children, activeConnectionId }: { children: React.ReactNode; activeConnectionId?: string }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [uploadOpen,setUploadOpen]=useState(false);
  const [storageItems, setStorageItems] = useState<StorageNavItem[]>([]);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const loadStorageItems = async () => {
      const { data: { session } } = await adminAuth.auth.getSession();
      if (!session?.access_token) return;
      const { data, error } = await adminAuth.functions.invoke("r2-storage-manager", {
        body: { action: "connection-nav" },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (active && !error && data && Array.isArray(data.connections)) setStorageItems(data.connections as StorageNavItem[]);
    };
    void loadStorageItems();
    window.addEventListener(STORAGE_NAV_EVENT, loadStorageItems);
    return () => { active = false; window.removeEventListener(STORAGE_NAV_EVENT, loadStorageItems); };
  }, [activeConnectionId]);

  const handleLogout = async () => {
    await adminAuth.auth.signOut();
    navigate("/admin");
  };

  return (
    <div className="min-h-screen bg-background flex">
      <aside className={`fixed inset-y-0 left-0 z-50 w-56 bg-card border-r border-border transform transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 lg:static`}>
        <div className="p-4 border-b border-border flex items-center justify-between">
          <Link to="/" className="font-display text-xl text-gradient">CINESTREAM</Link>
          <Button type="button" variant="ghost" size="icon" aria-label="মেনু বন্ধ করুন" onClick={() => setSidebarOpen(false)} className="lg:hidden text-muted-foreground"><X size={18} /></Button>
        </div>
        <nav className="p-2 space-y-0.5">
          <Button type="button" variant="outline" className="mb-2 w-full text-xs" onClick={()=>setUploadOpen(true)}><HardDrive size={14}/>R2 / B2 ভিডিও আপলোড</Button>
          {sidebarItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium transition-colors ${location.pathname === item.path ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-secondary"}`}
            >
              <item.icon size={15} />
              {item.label}
            </Link>
          ))}
          {storageItems.filter((item) => item.is_enabled).map((item) => {
            const path = `/admin/storage/${item.id}`;
            const selected = activeConnectionId === item.id || location.pathname === path;
            return (
              <Link
                key={item.id}
                to={path}
                onClick={() => setSidebarOpen(false)}
                className={`ml-4 flex min-w-0 items-center gap-2 border-l border-border px-3 py-2 text-[11px] font-medium transition-colors ${selected ? "text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
              >
                <HardDrive size={13} className="shrink-0" />
                <span className="truncate">{item.storage_name}</span>
              </Link>
            );
          })}
        </nav>
        <div className="absolute bottom-3 left-2 right-2">
          <button type="button" onClick={handleLogout} className="flex items-center gap-2 w-full px-3 py-2.5 rounded-md text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors">
            <LogOut size={15} /> লগআউট
          </button>
        </div>
      </aside>
      <main className="flex-1 min-w-0 lg:ml-0">
        <header className="sticky top-0 z-40 glass border-b border-border px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" size="icon" aria-label="মেনু খুলুন" onClick={() => setSidebarOpen(true)} className="lg:hidden text-foreground"><Menu size={20} /></Button>
            <h2 className="font-display text-lg tracking-wide">{location.pathname.startsWith('/admin/terabox-storage') ? 'TeraBox' : location.pathname.startsWith('/admin/b2-storage') ? 'Backblaze B2' : 'R2 স্টোরেজ'}</h2>
          </div>
          <Link to="/admin/series" className="text-xs text-muted-foreground hover:text-foreground">সিরিজে ফিরুন</Link>
        </header>
        {children}
      </main>
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-background/60 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>
      <StorageUploadDialog withGenre open={uploadOpen} onClose={()=>setUploadOpen(false)} onComplete={()=>setUploadOpen(false)}/>
    </div>
  );
}