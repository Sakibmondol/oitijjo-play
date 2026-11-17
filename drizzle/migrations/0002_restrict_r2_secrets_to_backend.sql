REVOKE ALL PRIVILEGES ON TABLE public.r2_storage_connections FROM anon, authenticated;
GRANT SELECT (id, storage_name, account_id, bucket_name, endpoint_url, is_enabled, priority, connection_status, last_tested_at, usage_bytes, object_count, usage_checked_at, created_at, updated_at, archived_at) ON public.r2_storage_connections TO authenticated;
GRANT ALL ON public.r2_storage_connections TO service_role;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.r2_movies FROM anon, authenticated;
GRANT SELECT ON public.r2_movies TO authenticated;
GRANT ALL ON public.r2_movies TO service_role;
DROP POLICY "Signed-in users can view movie catalog" ON public.r2_movies;
CREATE POLICY "Signed-in users can view uploaded movie catalog" ON public.r2_movies
  FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL AND upload_status = 'uploaded');

REVOKE ALL PRIVILEGES ON TABLE public.r2_upload_sessions FROM anon, authenticated;
GRANT ALL ON public.r2_upload_sessions TO service_role;
REVOKE ALL PRIVILEGES ON TABLE public.r2_upload_history FROM anon, authenticated;
GRANT ALL ON public.r2_upload_history TO service_role;