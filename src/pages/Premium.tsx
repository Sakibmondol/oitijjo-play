import { useState, useEffect } from "react";
import { Crown, Check, Smartphone, ArrowRight, Clock, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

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

interface Payment {
  id: string;
  status: string;
  amount: number;
  bkash_trx_id: string;
  created_at: string;
  plan_id: string;
}

interface Subscription {
  id: string;
  expires_at: string;
  is_active: boolean;
  plan_id: string;
}

interface PaymentMethod {
  id: string;
  method: string;
  account_number: string;
  account_name: string;
}

const Premium = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [bkashTrxId, setBkashTrxId] = useState("");
  const [bkashNumber, setBkashNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [myPayments, setMyPayments] = useState<Payment[]>([]);
  const [activeSubscription, setActiveSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans();
    fetchPaymentMethods();
    if (user) {
      fetchMyData();
    } else {
      setLoading(false);
    }
  }, [user]);

  const fetchPaymentMethods = async () => {
    const { data } = await supabase
      .from("payment_settings")
      .select("*")
      .eq("is_active", true);
    setPaymentMethods((data as unknown as PaymentMethod[]) || []);
  };

  const fetchPlans = async () => {
    const { data } = await supabase
      .from("subscription_plans")
      .select("*")
      .eq("is_active", true)
      .order("price", { ascending: true });
    setPlans((data as unknown as Plan[]) || []);
  };

  const fetchMyData = async () => {
    if (!user) return;
    const [paymentsRes, subsRes] = await Promise.all([
      supabase.from("payments").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("user_subscriptions").select("*").eq("user_id", user.id).eq("is_active", true).gte("expires_at", new Date().toISOString()).order("expires_at", { ascending: false }).limit(1),
    ]);
    setMyPayments((paymentsRes.data as unknown as Payment[]) || []);
    const subs = (subsRes.data as unknown as Subscription[]) || [];
    setActiveSubscription(subs.length > 0 ? subs[0] : null);
    setLoading(false);
  };

  const handleSelectPlan = (plan: Plan) => {
    if (!user) {
      toast.error("প্রথমে লগইন করুন!");
      navigate("/auth");
      return;
    }
    if (activeSubscription) {
      toast.info("আপনার ইতিমধ্যে একটি অ্যাক্টিভ সাবস্ক্রিপশন আছে!");
      return;
    }
    setSelectedPlan(plan);
    setShowPaymentForm(true);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedPlan) return;
    if (!bkashTrxId.trim() || !bkashNumber.trim()) {
      toast.error("সব তথ্য পূরণ করুন!");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from("payments").insert({
        user_id: user.id,
        plan_id: selectedPlan.id,
        amount: selectedPlan.price,
        bkash_trx_id: bkashTrxId.trim(),
        bkash_number: bkashNumber.trim(),
        status: "pending",
      });
      if (error) throw error;
      toast.success("পেমেন্ট সাবমিট হয়েছে! অ্যাডমিন ভেরিফাই করলে প্রিমিয়াম অ্যাক্টিভ হবে।");
      setShowPaymentForm(false);
      setBkashTrxId("");
      setBkashNumber("");
      setSelectedPlan(null);
      fetchMyData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "পেমেন্ট সাবমিটে সমস্যা হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending": return <span className="flex items-center gap-1 text-yellow-400 text-xs"><Clock size={12} /> পেন্ডিং</span>;
      case "approved": return <span className="flex items-center gap-1 text-green-400 text-xs"><CheckCircle2 size={12} /> অ্যাপ্রুভড</span>;
      case "rejected": return <span className="flex items-center gap-1 text-red-400 text-xs"><XCircle size={12} /> রিজেক্টেড</span>;
      default: return null;
    }
  };

  const freePlan = {
    name_bn: "ফ্রি",
    price: 0,
    features: ["বেসিক সিরিজ দেখুন", "বিজ্ঞাপনসহ", "SD কোয়ালিটি"],
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-20 pb-10 container mx-auto px-4">
        <div className="text-center mb-10">
          <Crown className="mx-auto text-primary mb-3" size={40} />
          <h1 className="font-display text-3xl tracking-wide text-foreground mb-2">প্রিমিয়াম প্ল্যান</h1>
          <p className="text-muted-foreground text-sm">সেরা অভিজ্ঞতার জন্য প্রিমিয়ামে আপগ্রেড করুন</p>
        </div>

        {/* Active Subscription Banner */}
        {activeSubscription && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto mb-6 bg-green-500/10 border border-green-500/30 rounded-xl p-4 text-center">
            <CheckCircle2 className="mx-auto text-green-400 mb-2" size={24} />
            <p className="text-green-400 font-medium text-sm">আপনার প্রিমিয়াম অ্যাক্টিভ আছে!</p>
            <p className="text-xs text-muted-foreground mt-1">
              মেয়াদ: {new Date(activeSubscription.expires_at).toLocaleDateString("bn-BD")} পর্যন্ত
            </p>
          </motion.div>
        )}

        {/* Plans Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto mb-10">
          {/* Free Plan */}
          <div className="rounded-2xl p-5 border border-border bg-secondary">
            <h3 className="font-display text-xl text-foreground mb-1">{freePlan.name_bn}</h3>
            <p className="text-3xl font-bold text-foreground mb-4">৳০<span className="text-sm text-muted-foreground font-normal">/মাস</span></p>
            <ul className="space-y-2 mb-6">
              {freePlan.features.map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-foreground/80">
                  <Check size={14} className="text-muted-foreground" /> {f}
                </li>
              ))}
            </ul>
            <button disabled className="w-full py-2.5 rounded-xl text-sm font-medium bg-secondary border border-border text-muted-foreground">
              বর্তমান প্ল্যান
            </button>
          </div>

          {/* Dynamic Plans */}
          {plans.map((plan) => (
            <motion.div key={plan.id} whileHover={{ scale: 1.02 }}
              className={`rounded-2xl p-5 border relative overflow-hidden ${
                plan.plan_type === "yearly"
                  ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                  : "border-primary/50 bg-primary/5"
              }`}>
              {plan.plan_type === "yearly" && (
                <div className="absolute top-3 right-3 bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
                  সেরা মূল্য
                </div>
              )}
              <h3 className="font-display text-xl text-foreground mb-1">{plan.name_bn}</h3>
              <p className="text-3xl font-bold text-foreground mb-1">
                ৳{plan.price}
                <span className="text-sm text-muted-foreground font-normal">
                  /{plan.plan_type === "monthly" ? "মাস" : "বছর"}
                </span>
              </p>
              {plan.plan_type === "yearly" && (
                <p className="text-xs text-primary mb-3">৳{Math.round(plan.price / 12)}/মাস</p>
              )}
              <ul className="space-y-2 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-foreground/80">
                    <Check size={14} className="text-primary" /> {f}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => handleSelectPlan(plan)}
                disabled={!!activeSubscription}
                className="w-full py-2.5 rounded-xl text-sm font-medium bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
              >
                আপগ্রেড করুন <ArrowRight size={14} />
              </button>
            </motion.div>
          ))}
        </div>

        {/* Payment Form Modal */}
        <AnimatePresence>
          {showPaymentForm && selectedPlan && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => setShowPaymentForm(false)}
            >
              <motion.div
                initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full"
              >
                <div className="text-center mb-5">
                  <Smartphone className="mx-auto text-pink-500 mb-2" size={32} />
                  <h2 className="font-display text-2xl">bKash পেমেন্ট</h2>
                  <p className="text-muted-foreground text-xs mt-1">{selectedPlan.name_bn} — ৳{selectedPlan.price}</p>
                </div>

                {paymentMethods.map((pm) => (
                  <div key={pm.id} className="bg-pink-500/10 border border-pink-500/30 rounded-xl p-3 mb-2 text-center">
                    <p className="text-[10px] text-muted-foreground mb-0.5">{pm.method === "bkash" ? "bKash" : pm.method === "nagad" ? "নগদ" : "রকেট"} নম্বরে Send Money করুন:</p>
                    <p className="text-lg font-bold text-pink-400">{pm.account_number}</p>
                    {pm.account_name && <p className="text-[10px] text-muted-foreground">{pm.account_name}</p>}
                  </div>
                ))}
                {paymentMethods.length > 0 && (
                  <p className="text-xs text-muted-foreground text-center mb-3">পরিমাণ: <span className="text-foreground font-semibold">৳{selectedPlan.price}</span></p>
                )}

                <form onSubmit={handleSubmitPayment} className="space-y-3">
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">আপনার bKash নম্বর</label>
                    <input
                      type="tel"
                      value={bkashNumber}
                      onChange={(e) => setBkashNumber(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      required
                      className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">bKash ট্রানজেকশন ID</label>
                    <input
                      type="text"
                      value={bkashTrxId}
                      onChange={(e) => setBkashTrxId(e.target.value)}
                      placeholder="যেমন: TRX123ABC456"
                      required
                      className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-pink-500 text-white rounded-xl py-3 text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    {submitting ? "সাবমিট হচ্ছে..." : "পেমেন্ট সাবমিট করুন"}
                  </button>
                </form>

                <button onClick={() => setShowPaymentForm(false)} className="w-full text-center text-xs text-muted-foreground mt-3 hover:text-foreground">
                  বাতিল করুন
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* My Payments History */}
        {user && myPayments.length > 0 && (
          <div className="max-w-2xl mx-auto">
            <h2 className="font-display text-xl mb-3">আমার পেমেন্ট</h2>
            <div className="space-y-2">
              {myPayments.map((p) => (
                <div key={p.id} className="glass rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">৳{p.amount} — {p.bkash_trx_id}</p>
                    <p className="text-[10px] text-muted-foreground">{new Date(p.created_at).toLocaleDateString("bn-BD")}</p>
                  </div>
                  {getStatusBadge(p.status)}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default Premium;
