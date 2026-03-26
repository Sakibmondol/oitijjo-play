-- Create series table
CREATE TABLE public.series (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  thumbnail TEXT NOT NULL DEFAULT '',
  genre TEXT[] NOT NULL DEFAULT '{}',
  rating NUMERIC NOT NULL DEFAULT 0,
  release_date DATE NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'Running' CHECK (status IN ('Running', 'Completed')),
  views INTEGER NOT NULL DEFAULT 0,
  is_trending BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create seasons table
CREATE TABLE public.seasons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  series_id UUID NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  title TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create episodes table
CREATE TABLE public.episodes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  title TEXT NOT NULL,
  duration TEXT NOT NULL DEFAULT '',
  thumbnail TEXT NOT NULL DEFAULT '',
  is_premium BOOLEAN NOT NULL DEFAULT false,
  video_url TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;

-- Public read access
CREATE POLICY "Anyone can view series" ON public.series FOR SELECT USING (true);
CREATE POLICY "Anyone can view seasons" ON public.seasons FOR SELECT USING (true);
CREATE POLICY "Anyone can view episodes" ON public.episodes FOR SELECT USING (true);

-- Write access (open for now)
CREATE POLICY "Allow insert series" ON public.series FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow update series" ON public.series FOR UPDATE USING (true);
CREATE POLICY "Allow delete series" ON public.series FOR DELETE USING (true);

CREATE POLICY "Allow insert seasons" ON public.seasons FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow update seasons" ON public.seasons FOR UPDATE USING (true);
CREATE POLICY "Allow delete seasons" ON public.seasons FOR DELETE USING (true);

CREATE POLICY "Allow insert episodes" ON public.episodes FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow update episodes" ON public.episodes FOR UPDATE USING (true);
CREATE POLICY "Allow delete episodes" ON public.episodes FOR DELETE USING (true);

-- Indexes
CREATE INDEX idx_seasons_series_id ON public.seasons(series_id);
CREATE INDEX idx_episodes_season_id ON public.episodes(season_id);

-- Updated at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_series_updated_at
  BEFORE UPDATE ON public.series
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE series;
ALTER PUBLICATION supabase_realtime ADD TABLE seasons;
ALTER PUBLICATION supabase_realtime ADD TABLE episodes;