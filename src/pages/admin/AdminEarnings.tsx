import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CreditCard, Download, DollarSign, FileText, LoaderCircle, RefreshCw, TrendingUp, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminAuth } from "@/lib/admin-auth";
import { buildEarningsCsv, getEarningsSummary, getMonthlyEarnings, type EarningsPayment } from "@/lib/earnings-report";
import { useAdminAuth } from "@/hooks/useAdminAuth";

const formatCurrency = (amount: number) => `৳${amount.toLocaleString("bn-BD")}`;

const AdminEarnings = () => {
  const { isAdmin, checking } = useAdminAuth();
  const [payments, setPayments] = useState<EarningsPayment[]>([]);
  const [activeSubscribers, setActiveSubscribers] = useState(0);
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: { session } } = await adminAuth.auth.getSession();
      if (!session?.access_token) throw new Error("অ্যাডমিন হিসেবে আবার প্রবেশ করুন।");
      const { data, error: functionError } = await adminAuth.functions.invoke("admin-earnings-report", {
        body: {},
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (functionError) {
        if ("context" in functionError && functionError.context instanceof Response) {
          const details = await functionError.context.clone().json().catch(() => null) as { error?: string } | null;
          throw new Error(details?.error || functionError.message);
        }
        throw new Error(functionError.message);
      }
      const report = data as { payments?: EarningsPayment[]; activeSubscribers?: number; generatedAt?: string } | null;
      if (!report || !Array.isArray(report.payments) || typeof report.activeSubscribers !== "number" || typeof report.generatedAt !== "string") {
        throw new Error("আর্নিংস রিপোর্টের তথ্য সম্পূর্ণ নয়।");
      }
      if (!Number.isFinite(new Date(report.generatedAt).getTime()) || !Number.isSafeInteger(report.activeSubscribers)) throw new Error("আর্নিংস রিপোর্টের তথ্য সম্পূর্ণ নয়।");
      setPayments(report.payments);
      setActiveSubscribers(report.activeSubscribers);
      setGeneratedAt(new Date(report.generatedAt));
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "আর্নিংস রিপোর্ট আনা যায়নি।";
      setPayments([]);
      setActiveSubscribers(0);
      setGeneratedAt(null);
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) void loadReport();
  }, [isAdmin, loadReport]);

  const summary = useMemo(() => getEarningsSummary(payments, generatedAt ?? new Date()), [payments, generatedAt]);
  const monthly = useMemo(() => getMonthlyEarnings(payments, generatedAt ?? new Date()), [payments, generatedAt]);
  const maxMonthly = Math.max(1, ...monthly.map(({ amount }) => amount));
  const paidRows = useMemo(() => payments.filter((payment) => payment.status === "approved"), [payments]);

  const exportCsv = () => {
    const csv = buildEarningsCsv(payments, monthly, generatedAt ?? new Date(), activeSubscribers);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "earnings-report.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  if (!checking && !isAdmin) return null;

  if (checking || loading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> আর্নিংস রিপোর্ট লোড হচ্ছে…</div>;
  }

  return (
    <main className="earnings-report min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 glass border-b border-border px-4 py-4 lg:px-8">
        <div className="flex items-start gap-3">
          <Link to="/admin/dashboard" aria-label="অ্যাডমিন ড্যাশবোর্ডে ফিরুন" className="earnings-back-link mt-1 shrink-0 text-muted-foreground hover:text-foreground"><ArrowLeft size={20} /></Link>
          <div className="min-w-0 flex-1"><h1 className="font-display text-2xl">আর্নিংস রিপোর্ট</h1><p className="mt-1 text-xs leading-relaxed text-muted-foreground">শুধু অ্যাপ্রুভড পেমেন্টকে আয় হিসেবে গণনা করা হয়েছে</p></div>
        </div>
        <div className="earnings-export-actions mt-3 flex flex-wrap gap-2 pl-8 sm:justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => void loadReport()} disabled={loading}><RefreshCw size={15} /> রিফ্রেশ</Button>
          <Button type="button" variant="outline" size="sm" onClick={exportCsv} disabled={Boolean(error)}><Download size={15} /> CSV</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()} disabled={Boolean(error)}><FileText size={15} /> PDF</Button>
        </div>
      </header>

      <div className="space-y-8 p-4 lg:p-8">
        {error && <section role="alert" className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-destructive bg-destructive/5 p-4"><p className="text-sm text-destructive">{error}</p><Button type="button" variant="outline" size="sm" onClick={() => void loadReport()}>আবার চেষ্টা করুন</Button></section>}
        {generatedAt && <p className="text-right text-[11px] text-muted-foreground">সর্বশেষ হিসাব: {generatedAt.toLocaleString("bn-BD")}</p>}

        <section aria-label="আয়ের সারসংক্ষেপ" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "মোট আয়", value: formatCurrency(summary.totalRevenue), icon: DollarSign, color: "text-primary" },
            { label: "এই মাসে", value: formatCurrency(summary.thisMonthRevenue), icon: TrendingUp, color: "text-accent" },
            { label: "সক্রিয় প্রিমিয়াম সদস্য", value: activeSubscribers.toLocaleString("bn-BD"), icon: Users, color: "text-primary" },
            { label: "অ্যাপ্রুভড পেমেন্ট", value: summary.approvedPayments.toLocaleString("bn-BD"), icon: CreditCard, color: "text-accent" },
          ].map((stat) => <article key={stat.label} className="border border-border p-4"><stat.icon size={19} className={stat.color} /><p className="mt-2 break-words font-display text-2xl">{stat.value}</p><p className="mt-1 text-xs text-muted-foreground">{stat.label}</p></article>)}
        </section>

        <section className="border-b border-border pb-6">
          <h2 className="mb-4 font-display text-xl">গত ৬ মাসের আয়</h2>
          <div className="space-y-3">
            {monthly.map((month) => <div key={month.key} className="grid grid-cols-[5rem_minmax(0,1fr)_6rem] items-center gap-3">
              <span className="text-xs text-muted-foreground">{month.label}</span>
              <div className="h-3 overflow-hidden bg-secondary" role="img" aria-label={`${month.label}: ${formatCurrency(month.amount)}`}><div className="h-full bg-primary" style={{ width: `${month.amount === 0 ? 0 : Math.max(3, month.amount / maxMonthly * 100)}%` }} /></div>
              <span className="text-right text-xs font-medium">{formatCurrency(month.amount)}</span>
            </div>)}
          </div>
        </section>

        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><h2 className="font-display text-xl">পেমেন্ট রেকর্ড</h2><p className="text-xs text-muted-foreground">{payments.length.toLocaleString("bn-BD")}টি রেকর্ড · {summary.approvedPayments.toLocaleString("bn-BD")}টি অ্যাপ্রুভড</p></div><p className="text-[11px] text-muted-foreground">PDF-এ সব পেমেন্ট থাকবে</p></div>
          {payments.length === 0 ? <p className="border-y border-border py-12 text-center text-sm text-muted-foreground">এখনো কোনো পেমেন্ট নেই।</p> : <div className="overflow-x-auto border-y border-border"><table className="w-full min-w-[680px] text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="px-3 py-3 font-medium">ইউজার</th><th className="px-3 py-3 font-medium">প্ল্যান</th><th className="px-3 py-3 font-medium">পরিমাণ</th><th className="px-3 py-3 font-medium">অবস্থা</th><th className="px-3 py-3 font-medium">TrxID</th><th className="px-3 py-3 font-medium">তারিখ</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id} className="border-b border-border/60"><td className="px-3 py-3 font-medium">{payment.userName}</td><td className="px-3 py-3 text-muted-foreground">{payment.planName}</td><td className="px-3 py-3 font-medium">{formatCurrency(payment.amount)}</td><td className="px-3 py-3"><span className={payment.status === "approved" ? "text-accent" : "text-muted-foreground"}>{payment.status === "approved" ? "অ্যাপ্রুভড" : payment.status === "rejected" ? "রিজেক্টেড" : "পেন্ডিং"}</span></td><td className="px-3 py-3 text-muted-foreground">{payment.transactionId}</td><td className="px-3 py-3 text-muted-foreground">{new Date(payment.createdAt).toLocaleDateString("bn-BD")}</td></tr>)}</tbody></table></div>}
        </section>
        <p className="text-[11px] text-muted-foreground">আয়ের মোটে {paidRows.length.toLocaleString("bn-BD")}টি অ্যাপ্রুভড পেমেন্ট অন্তর্ভুক্ত; পেন্ডিং ও রিজেক্টেড পেমেন্ট আয় নয়।</p>
      </div>
    </main>
  );
};

export default AdminEarnings;