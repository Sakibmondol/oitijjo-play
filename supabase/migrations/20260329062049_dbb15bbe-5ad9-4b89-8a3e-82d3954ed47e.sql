
CREATE TABLE public.watch_ads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  ad_url TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  thumbnail TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  priority INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  ad_duration INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.watch_ads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view watch_ads" ON public.watch_ads FOR SELECT TO public USING (true);
CREATE POLICY "Anyone can insert watch_ads" ON public.watch_ads FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Anyone can update watch_ads" ON public.watch_ads FOR UPDATE TO public USING (true);
CREATE POLICY "Anyone can delete watch_ads" ON public.watch_ads FOR DELETE TO public USING (true);
