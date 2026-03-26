import { Crown, Check } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const plans = [
  {
    name: "ফ্রি",
    price: "০",
    features: ["বেসিক সিরিজ দেখুন", "বিজ্ঞাপনসহ", "SD কোয়ালিটি"],
    highlighted: false,
  },
  {
    name: "প্রিমিয়াম",
    price: "১৯৯",
    features: ["সব সিরিজ আনলিমিটেড", "বিজ্ঞাপন মুক্ত", "HD কোয়ালিটি", "ডাউনলোড সুবিধা", "আগে নতুন এপিসোড"],
    highlighted: true,
  },
];

const Premium = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-20 pb-10 container mx-auto px-4">
        <div className="text-center mb-10">
          <Crown className="mx-auto text-primary mb-3" size={40} />
          <h1 className="font-display text-3xl tracking-wide text-foreground mb-2">প্রিমিয়াম প্ল্যান</h1>
          <p className="text-muted-foreground text-sm">সেরা অভিজ্ঞতার জন্য প্রিমিয়ামে আপগ্রেড করুন</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {plans.map((plan) => (
            <div key={plan.name}
              className={`rounded-2xl p-6 border ${plan.highlighted ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "border-border bg-secondary"}`}>
              <h3 className="font-display text-xl text-foreground mb-1">{plan.name}</h3>
              <p className="text-3xl font-bold text-foreground mb-4">৳{plan.price}<span className="text-sm text-muted-foreground font-normal">/মাস</span></p>
              <ul className="space-y-2 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-foreground/80">
                    <Check size={14} className="text-primary" /> {f}
                  </li>
                ))}
              </ul>
              <button className={`w-full py-2.5 rounded-xl text-sm font-medium transition-colors ${plan.highlighted ? "bg-primary text-primary-foreground hover:opacity-90" : "bg-secondary border border-border text-foreground hover:bg-secondary/80"}`}>
                {plan.highlighted ? "আপগ্রেড করুন" : "বর্তমান প্ল্যান"}
              </button>
            </div>
          ))}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Premium;
