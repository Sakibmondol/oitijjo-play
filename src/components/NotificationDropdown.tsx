import { useState, useRef, useEffect } from "react";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const NotificationDropdown = () => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: notifications = [], isLoading, isError } = useQuery({
    queryKey: ["customer-notifications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000, // refetch every 30s
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "এইমাত্র";
    if (mins < 60) return `${mins} মিনিট আগে`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} ঘণ্টা আগে`;
    const days = Math.floor(hrs / 24);
    return `${days} দিন আগে`;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="নোটিফিকেশন"
        aria-expanded={isOpen}
        className="p-2.5 rounded-lg text-foreground/70 hover:text-foreground hover:bg-secondary transition-colors relative"
      >
        <Bell size={20} />
        {notifications.length > 0 && (
          <span className="absolute top-1 right-1 w-2 h-2 bg-primary rounded-full" />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            // On mobile the bell sits well left of the screen edge (heart,
            // avatar and menu buttons follow it), so a 320px panel anchored
            // to the bell overflowed past the left edge and clipped the
            // text. Pin the panel to both screen edges on small screens;
            // from sm up there is room to anchor it to the bell as before.
            className="fixed left-4 right-4 top-[4.5rem] z-50 max-h-[calc(100dvh_-_6rem)] origin-top overflow-y-auto rounded-xl border border-border bg-card text-card-foreground shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 sm:max-h-96 sm:origin-top-right"
          >
            <div className="p-3 border-b border-border">
              <h3 className="text-sm font-semibold font-body text-foreground">নোটিফিকেশন</h3>
            </div>

            {isLoading ? (
              <div className="p-6 text-center text-sm text-foreground/70">
                লোড হচ্ছে...
              </div>
            ) : isError ? (
              <div className="p-6 text-center text-sm text-foreground/70">
                নোটিফিকেশন লোড করা যায়নি, পরে আবার চেষ্টা করুন
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-foreground/70">
                কোনো নোটিফিকেশন নেই
              </div>
            ) : (
              <div className="divide-y divide-border">
                {notifications.map((notif) => (
                  <div key={notif.id} className="p-3 hover:bg-secondary/50 transition-colors">
                    <p className="text-sm font-medium text-foreground break-words">{notif.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 break-words">{notif.message}</p>
                    <p className="text-[10px] text-muted-foreground/70 mt-1">{timeAgo(notif.created_at)}</p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationDropdown;
