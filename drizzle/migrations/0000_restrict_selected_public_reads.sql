DROP POLICY IF EXISTS "Anyone can view notifications" ON public.notifications;
CREATE POLICY "Signed-in users can view notifications" ON public.notifications
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated users view payment settings" ON public.payment_settings;
CREATE POLICY "Users can view active payment settings" ON public.payment_settings
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND is_active = true);

DROP POLICY IF EXISTS "Anyone can view watch_ads" ON public.watch_ads;
CREATE POLICY "Signed-in users can view active watch ads" ON public.watch_ads
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND is_active = true);

DROP POLICY IF EXISTS "Anyone can view seasons" ON public.seasons;
CREATE POLICY "Signed-in users can view seasons" ON public.seasons
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Anyone can view episodes" ON public.episodes;
CREATE POLICY "Signed-in users can view episodes" ON public.episodes
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);