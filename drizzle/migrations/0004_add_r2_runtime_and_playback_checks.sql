CREATE OR REPLACE FUNCTION public.r2_update_connection_status(
  _id UUID,
  _status TEXT,
  _usage_bytes BIGINT DEFAULT NULL,
  _object_count BIGINT DEFAULT NULL,
  _checked_at TIMESTAMPTZ DEFAULT now()
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF _status NOT IN ('healthy', 'unhealthy', 'untested') THEN
    RAISE EXCEPTION 'Invalid connection status' USING ERRCODE = '22023';
  END IF;
  UPDATE public.r2_storage_connections
    SET connection_status = _status,
        last_tested_at = _checked_at,
        usage_bytes = COALESCE(_usage_bytes, usage_bytes),
        object_count = COALESCE(_object_count, object_count),
        usage_checked_at = CASE WHEN _usage_bytes IS NOT NULL THEN _checked_at ELSE usage_checked_at END,
        updated_at = now()
    WHERE id = _id AND archived_at IS NULL;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.r2_update_connection_status(UUID, TEXT, BIGINT, BIGINT, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.r2_update_connection_status(UUID, TEXT, BIGINT, BIGINT, TIMESTAMPTZ) TO authenticated;

CREATE OR REPLACE FUNCTION public.r2_get_movie_runtime(_movie_id UUID)
RETURNS TABLE(storage_connection_id UUID, bucket_name TEXT, object_key TEXT, encrypted_credentials TEXT, account_id TEXT, endpoint_url TEXT, is_premium BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT m.storage_connection_id, m.bucket_name, m.object_key, c.encrypted_credentials, c.account_id, c.endpoint_url, m.is_premium
    FROM public.r2_movies m
    JOIN public.r2_storage_connections c ON c.id = m.storage_connection_id
    WHERE m.id = _movie_id AND m.upload_status = 'uploaded';
END;
$$;
REVOKE ALL ON FUNCTION public.r2_get_movie_runtime(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.r2_get_movie_runtime(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.r2_get_playback_target(_movie_id UUID, _episode_id UUID DEFAULT NULL)
RETURNS TABLE(storage_connection_id UUID, bucket_name TEXT, object_key TEXT, encrypted_credentials TEXT, account_id TEXT, endpoint_url TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE needs_premium BOOLEAN;
DECLARE has_active_subscription BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign-in required' USING ERRCODE = '42501';
  END IF;
  SELECT m.is_premium OR COALESCE(e.is_premium, FALSE)
    INTO needs_premium
    FROM public.r2_movies m
    LEFT JOIN public.episodes e ON e.id = _episode_id AND e.r2_movie_id = m.id
    WHERE m.id = _movie_id AND m.upload_status = 'uploaded';
  IF NOT FOUND THEN RAISE EXCEPTION 'Movie not found' USING ERRCODE = 'P0002'; END IF;
  IF _episode_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.episodes e WHERE e.id = _episode_id AND e.r2_movie_id = _movie_id
  ) THEN RAISE EXCEPTION 'Episode does not match movie' USING ERRCODE = '22023'; END IF;
  IF needs_premium THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_subscriptions s
      WHERE s.user_id = auth.uid() AND s.is_active = TRUE
        AND s.starts_at <= now() AND s.expires_at > now()
    ) INTO has_active_subscription;
    IF NOT has_active_subscription THEN RAISE EXCEPTION 'Active premium subscription required' USING ERRCODE = '42501'; END IF;
  END IF;
  RETURN QUERY SELECT m.storage_connection_id, m.bucket_name, m.object_key, c.encrypted_credentials, c.account_id, c.endpoint_url
    FROM public.r2_movies m
    JOIN public.r2_storage_connections c ON c.id = m.storage_connection_id
    WHERE m.id = _movie_id AND m.upload_status = 'uploaded';
END;
$$;
REVOKE ALL ON FUNCTION public.r2_get_playback_target(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.r2_get_playback_target(UUID, UUID) TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.r2_movies FROM anon, authenticated;
GRANT SELECT (id, title, description, poster_url, file_size, file_type, upload_status, is_premium, uploaded_at, created_at, updated_at) ON public.r2_movies TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.r2_movies TO authenticated;
GRANT ALL ON public.r2_movies TO service_role;

CREATE POLICY "Admins can view movie object locations" ON public.r2_movies FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));