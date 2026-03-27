
-- Create storage buckets for media files
INSERT INTO storage.buckets (id, name, public) VALUES ('videos', 'videos', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('images', 'images', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('ads', 'ads', true);

-- RLS policies for videos bucket
CREATE POLICY "Anyone can view videos" ON storage.objects FOR SELECT USING (bucket_id = 'videos');
CREATE POLICY "Anyone can upload videos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'videos');
CREATE POLICY "Anyone can update videos" ON storage.objects FOR UPDATE USING (bucket_id = 'videos');
CREATE POLICY "Anyone can delete videos" ON storage.objects FOR DELETE USING (bucket_id = 'videos');

-- RLS policies for images bucket
CREATE POLICY "Anyone can view images" ON storage.objects FOR SELECT USING (bucket_id = 'images');
CREATE POLICY "Anyone can upload images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'images');
CREATE POLICY "Anyone can update images" ON storage.objects FOR UPDATE USING (bucket_id = 'images');
CREATE POLICY "Anyone can delete images" ON storage.objects FOR DELETE USING (bucket_id = 'images');

-- RLS policies for ads bucket
CREATE POLICY "Anyone can view ads files" ON storage.objects FOR SELECT USING (bucket_id = 'ads');
CREATE POLICY "Anyone can upload ads files" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'ads');
CREATE POLICY "Anyone can update ads files" ON storage.objects FOR UPDATE USING (bucket_id = 'ads');
CREATE POLICY "Anyone can delete ads files" ON storage.objects FOR DELETE USING (bucket_id = 'ads');
