import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Send, Bell, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const AdminNotifications = () => {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("notifications").insert({
      title,
      message,
      sent_count: 0,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    toast({
      title: "নোটিফিকেশন পাঠানো হয়েছে! ✅",
      description: `"${title}" সফলভাবে পাঠানো হয়েছে।`,
    });
    setTitle("");
    setMessage("");
    queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
  };

  const handleDelete = async (id: string) => {
    await supabase.from("notifications").delete().eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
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

        <div className="mt-8">
          <h3 className="font-display text-xl tracking-wide mb-4">সাম্প্রতিক নোটিফিকেশন</h3>
          <div className="space-y-3">
            {notifications.map((notif) => (
              <div key={notif.id} className="glass rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Bell className="text-primary" size={18} />
                  <div>
                    <p className="text-sm font-medium">{notif.title}</p>
                    <p className="text-xs text-muted-foreground">{notif.message}</p>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      {new Date(notif.created_at).toLocaleDateString("bn-BD")}
                    </p>
                  </div>
                </div>
                <button onClick={() => handleDelete(notif.id)} className="text-destructive hover:opacity-70">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            {notifications.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">কোনো নোটিফিকেশন নেই</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminNotifications;
