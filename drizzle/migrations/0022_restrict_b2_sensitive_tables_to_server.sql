REVOKE ALL ON public.storage_credentials, public.b2_movies, public.storage_uploads FROM public, anon, authenticated;
GRANT ALL ON public.storage_credentials, public.b2_movies, public.storage_uploads TO service_role;
REVOKE ALL ON public.storage_buckets, public.storage_usage, public.storage_providers FROM public, anon, authenticated;
GRANT SELECT ON public.storage_buckets, public.storage_usage, public.storage_providers TO authenticated;
GRANT ALL ON public.storage_buckets, public.storage_usage, public.storage_providers TO service_role;