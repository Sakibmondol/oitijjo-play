import { Link } from "react-router-dom";
import { ArrowUpRight, Cloud, LoaderCircle, ShieldCheck } from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { R2AdminSidebar } from "@/components/admin/R2AdminSidebar";
import { Button } from "@/components/ui/button";

const capabilities = [
  ["অ্যাপের অনুমোদন", "যাচাই বাকি", "TeraBox থেকে Client ID, Client Secret ও Private Secret পেতে আলাদা আবেদন দরকার।"],
  ["অ্যাকাউন্ট সংযোগ", "যুক্ত নয়", "অনুমোদিত অ্যাপ দিয়ে লগইন ও অ্যাকাউন্টের অনুমতি যাচাই বাকি। কোনো চাবি বা টোকেন এখানে সংরক্ষিত নেই।"],
  ["ভিডিও আপলোড", "চালু নয়", "অফিসিয়াল পদ্ধতিতে প্রস্তুতি, অংশ আপলোড ও ফাইল সম্পন্ন করার ব্যবস্থা আছে; এই অ্যাকাউন্টে পরীক্ষা বাকি।"],
  ["ফাইলের সীমা", "নিশ্চিত নয়", "সর্বোচ্চ ফাইলের আকার ও অ্যাকাউন্টের আপলোড সীমা নিশ্চিত করা বাকি।"],
  ["ভিডিও চালানো", "পরীক্ষা বাকি", "অফিসিয়াল HLS ভিডিও পদ্ধতি আছে; আসল ভিডিও চালানো ও সামনে-পেছনে যাওয়া যাচাই বাকি।"],
  ["ডাউনলোড", "সরাসরি লিংক বন্ধ", "অফিসিয়াল ডাউনলোড লিংকে অ্যাকাউন্টের টোকেন লাগে; দর্শকদের সেই লিংক দেওয়া হবে না।"],
];

export default function AdminTeraBoxStorage() {
  const { isAdmin, checking } = useAdminAuth();
  if (checking) return <div className="grid min-h-screen place-items-center bg-background"><LoaderCircle className="animate-spin text-primary" aria-label="লোড হচ্ছে" /></div>;
  if (!isAdmin) return null;

  return <R2AdminSidebar>
    <div className="space-y-6 p-4 lg:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-3xl">TeraBox Storage</h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Cloud size={16} />সংযোগ চালু নয় · অনুমোদন যাচাই বাকি</p>
        </div>
        <Button variant="outline" asChild><a href="https://www.terabox.com/integrations/docs?lang=en" target="_blank" rel="noopener noreferrer">অফিসিয়াল নির্দেশনা<ArrowUpRight size={16} /></a></Button>
      </header>
      <nav aria-label="স্টোরেজ প্রদানকারী" className="flex flex-wrap gap-4 border-b border-border pb-3 text-sm">
        <Link to="/admin/storage" className="text-muted-foreground hover:text-foreground">Cloudflare R2</Link>
        <Link to="/admin/b2-storage" className="text-muted-foreground hover:text-foreground">Backblaze B2</Link>
        <span className="font-semibold text-primary" aria-current="page">TeraBox</span>
      </nav>
      <section aria-labelledby="terabox-status">
        <h2 id="terabox-status" className="font-display text-2xl">সংযুক্তির অবস্থা</h2>
        <dl className="mt-3 divide-y divide-border">
          {capabilities.map(([name, status, detail]) => <div key={name} className="grid gap-2 py-4 sm:grid-cols-[11rem_1fr]">
            <dt className="text-sm font-semibold">{name}</dt>
            <dd className="min-w-0 space-y-1"><p className="text-sm text-muted-foreground">{status}</p><p className="break-words text-xs leading-relaxed text-muted-foreground">{detail}</p></dd>
          </div>)}
        </dl>
      </section>
      <p role="status" className="flex items-start gap-2 border-t border-border pt-4 text-sm text-muted-foreground"><ShieldCheck size={18} className="shrink-0" />অনুমোদন ও আসল সংযোগ যাচাইয়ের আগে TeraBox-এ কোনো ভিডিও আপলোড বা প্রকাশ হবে না। R2 ও B2 অপরিবর্তিত আছে।</p>
    </div>
  </R2AdminSidebar>;
}