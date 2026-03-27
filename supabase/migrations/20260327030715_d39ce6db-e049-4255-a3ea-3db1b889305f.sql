
CREATE TABLE public.ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  type text NOT NULL DEFAULT 'banner',
  position text NOT NULL DEFAULT 'homepage',
  image_url text NOT NULL DEFAULT '',
  video_url text,
  link_url text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  schedule_start timestamp with time zone,
  schedule_end timestamp with time zone,
  views integer NOT NULL DEFAULT 0,
  clicks integer NOT NULL DEFAULT 0,
  ad_network text DEFAULT 'custom',
  ad_code text,
  priority integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.ads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view ads" ON public.ads FOR SELECT TO public USING (true);
CREATE POLICY "Anyone can insert ads" ON public.ads FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Anyone can update ads" ON public.ads FOR UPDATE TO public USING (true);
CREATE POLICY "Anyone can delete ads" ON public.ads FOR DELETE TO public USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.ads;
