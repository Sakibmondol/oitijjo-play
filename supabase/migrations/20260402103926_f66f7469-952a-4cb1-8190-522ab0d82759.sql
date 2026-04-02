
CREATE TABLE public.payment_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  method text NOT NULL DEFAULT 'bkash',
  account_number text NOT NULL,
  account_name text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view payment settings" ON public.payment_settings FOR SELECT USING (true);
CREATE POLICY "Anyone can manage payment settings" ON public.payment_settings FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_payment_settings_updated_at
  BEFORE UPDATE ON public.payment_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default entries
INSERT INTO public.payment_settings (method, account_number, account_name, is_active) VALUES
  ('bkash', '01XXXXXXXXX', 'CineStream', true),
  ('nagad', '01XXXXXXXXX', 'CineStream', false);
