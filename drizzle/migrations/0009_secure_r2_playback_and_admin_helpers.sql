CREATE OR REPLACE FUNCTION public.r2_get_playback_target_for_user(
  _movie_id UUID,
  _episode_id UUID,
  _user_id UUID
)
RETURNS TABLE(
  storage_connection_id UUID,
  bucket_name TEXT,
  object_key TEXT,
  encrypted_credentials TEXT,
  account_id TEXT,
  endpoint_url TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE needs_premium BOOLEAN;
DECLARE has_active_subscription BOOLEAN;
BEGIN
  IF _user_id IS NULL THEN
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
      WHERE s.user_id = _user_id AND s.is_active = TRUE
        AND s.starts_at <= now() AND s.expires_at > now()
    ) INTO has_active_subscription;
    IF NOT has_active_subscription THEN RAISE EXCEPTION 'Active premium subscription required' USING ERRCODE = '42501'; END IF;
  END IF;
  RETURN QUERY SELECT m.storage_connection_id, m.bucket_name, m.object_key, c.encrypted_credentials, c.account_id, c.endpoint_url
    FROM public.r2_movies m
    JOIN public.r2_storage_connections c ON c.id = m.storage_connection_id
    WHERE m.id = _movie_id AND m.upload_status = 'uploaded' AND c.is_enabled = TRUE AND c.archived_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Movie storage is unavailable' USING ERRCODE = 'P0002'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.r2_get_playback_target_for_user(UUID, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_get_playback_target_for_user(UUID, UUID, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.r2_get_playback_target(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_get_playback_target(UUID, UUID) TO service_role;
REVOKE ALL ON FUNCTION public.r2_get_connection_runtime(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_get_connection_runtime(UUID) TO service_role;
REVOKE ALL ON FUNCTION public.r2_get_movie_runtime(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_get_movie_runtime(UUID) TO service_role;
REVOKE ALL ON FUNCTION public.r2_archive_connection(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_archive_connection(UUID) TO service_role;
REVOKE ALL ON FUNCTION public.r2_save_connection(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_save_connection(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) TO service_role;
REVOKE ALL ON FUNCTION public.r2_update_connection_status(UUID, TEXT, BIGINT, BIGINT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_update_connection_status(UUID, TEXT, BIGINT, BIGINT, TIMESTAMPTZ) TO service_role;
REVOKE ALL ON FUNCTION public.r2_list_movies_admin(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_list_movies_admin(UUID) TO service_role;