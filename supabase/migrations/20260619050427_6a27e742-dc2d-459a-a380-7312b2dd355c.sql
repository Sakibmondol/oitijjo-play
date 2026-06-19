
DROP POLICY IF EXISTS "Allow insert series" ON public.series;
DROP POLICY IF EXISTS "Allow update series" ON public.series;
DROP POLICY IF EXISTS "Allow delete series" ON public.series;
CREATE POLICY "Admins manage series" ON public.series FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Allow insert seasons" ON public.seasons;
DROP POLICY IF EXISTS "Allow update seasons" ON public.seasons;
DROP POLICY IF EXISTS "Allow delete seasons" ON public.seasons;
CREATE POLICY "Admins manage seasons" ON public.seasons FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Allow insert episodes" ON public.episodes;
DROP POLICY IF EXISTS "Allow update episodes" ON public.episodes;
DROP POLICY IF EXISTS "Allow delete episodes" ON public.episodes;
CREATE POLICY "Admins manage episodes" ON public.episodes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can insert ads" ON public.ads;
DROP POLICY IF EXISTS "Anyone can update ads" ON public.ads;
DROP POLICY IF EXISTS "Anyone can delete ads" ON public.ads;
CREATE POLICY "Admins manage ads" ON public.ads FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can insert watch_ads" ON public.watch_ads;
DROP POLICY IF EXISTS "Anyone can update watch_ads" ON public.watch_ads;
DROP POLICY IF EXISTS "Anyone can delete watch_ads" ON public.watch_ads;
CREATE POLICY "Admins manage watch_ads" ON public.watch_ads FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Anyone can delete notifications" ON public.notifications;
CREATE POLICY "Admins manage notifications" ON public.notifications FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can manage plans" ON public.subscription_plans;
DROP POLICY IF EXISTS "Anyone can delete plans" ON public.subscription_plans;
CREATE POLICY "Admins manage plans" ON public.subscription_plans FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can manage payment settings" ON public.payment_settings;
DROP POLICY IF EXISTS "Anyone can view payment settings" ON public.payment_settings;
CREATE POLICY "Authenticated users view payment settings"
  ON public.payment_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage payment settings"
  ON public.payment_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can view all payments for admin" ON public.payments;
DROP POLICY IF EXISTS "Anyone can update payments" ON public.payments;
CREATE POLICY "Admins view all payments" ON public.payments FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update payments" ON public.payments FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete payments" ON public.payments FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can manage subscriptions" ON public.user_subscriptions;
CREATE POLICY "Admins manage subscriptions" ON public.user_subscriptions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Admins view all profiles" ON public.profiles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can upload videos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update videos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete videos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload ads files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update ads files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete ads files" ON storage.objects;
CREATE POLICY "Admins upload media" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('videos','images','ads') AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update media" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('videos','images','ads') AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete media" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('videos','images','ads') AND public.has_role(auth.uid(), 'admin'));

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.increment_ad_view(_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.ads SET views = COALESCE(views,0) + 1 WHERE id = _id;
$$;
CREATE OR REPLACE FUNCTION public.increment_ad_click(_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.ads SET clicks = COALESCE(clicks,0) + 1 WHERE id = _id;
$$;
CREATE OR REPLACE FUNCTION public.increment_watch_ad_view(_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.watch_ads SET views = COALESCE(views,0) + 1 WHERE id = _id;
$$;
CREATE OR REPLACE FUNCTION public.increment_watch_ad_click(_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.watch_ads SET clicks = COALESCE(clicks,0) + 1 WHERE id = _id;
$$;
REVOKE EXECUTE ON FUNCTION public.increment_ad_view(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.increment_ad_click(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.increment_watch_ad_view(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.increment_watch_ad_click(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_ad_view(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_ad_click(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_watch_ad_view(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_watch_ad_click(uuid) TO anon, authenticated;
