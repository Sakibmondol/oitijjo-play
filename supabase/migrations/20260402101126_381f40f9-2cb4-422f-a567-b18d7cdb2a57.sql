
-- Subscription plans
CREATE TABLE public.subscription_plans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  price NUMERIC NOT NULL,
  duration_days INTEGER NOT NULL,
  plan_type TEXT NOT NULL DEFAULT 'monthly',
  features TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view plans" ON public.subscription_plans FOR SELECT USING (true);
CREATE POLICY "Anyone can manage plans" ON public.subscription_plans FOR ALL USING (true) WITH CHECK (true);

-- Payments
CREATE TABLE public.payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  plan_id UUID REFERENCES public.subscription_plans(id) NOT NULL,
  amount NUMERIC NOT NULL,
  bkash_trx_id TEXT NOT NULL,
  bkash_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_note TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own payments" ON public.payments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own payments" ON public.payments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Anyone can update payments" ON public.payments FOR UPDATE USING (true);
CREATE POLICY "Anyone can view all payments for admin" ON public.payments FOR SELECT USING (true);

-- User subscriptions
CREATE TABLE public.user_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  plan_id UUID REFERENCES public.subscription_plans(id) NOT NULL,
  payment_id UUID REFERENCES public.payments(id),
  starts_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own subscriptions" ON public.user_subscriptions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone can manage subscriptions" ON public.user_subscriptions FOR ALL USING (true) WITH CHECK (true);

-- Insert default plans
INSERT INTO public.subscription_plans (name, name_bn, price, duration_days, plan_type, features) VALUES
('Monthly Premium', 'মাসিক প্রিমিয়াম', 149, 30, 'monthly', ARRAY['সব প্রিমিয়াম কন্টেন্ট', 'অ্যাড-ফ্রি অভিজ্ঞতা', 'HD কোয়ালিটি', 'অফলাইন ডাউনলোড']),
('Yearly Premium', 'বার্ষিক প্রিমিয়াম', 999, 365, 'yearly', ARRAY['সব প্রিমিয়াম কন্টেন্ট', 'অ্যাড-ফ্রি অভিজ্ঞতা', 'HD কোয়ালিটি', 'অফলাইন ডাউনলোড', '৪৪% ছাড়', 'আর্লি অ্যাক্সেস']);
