CREATE OR REPLACE FUNCTION public.r2_get_connection_runtime_server(_id UUID)
RETURNS TABLE(encrypted_credentials TEXT, account_id TEXT, bucket_name TEXT, endpoint_url TEXT)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.encrypted_credentials, c.account_id, c.bucket_name, c.endpoint_url
  FROM public.r2_storage_connections c
  WHERE c.id = _id AND c.archived_at IS NULL;
$$;
REVOKE ALL ON FUNCTION public.r2_get_connection_runtime_server(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_get_connection_runtime_server(UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.r2_update_connection_status_server(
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
REVOKE ALL ON FUNCTION public.r2_update_connection_status_server(UUID, TEXT, BIGINT, BIGINT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_update_connection_status_server(UUID, TEXT, BIGINT, BIGINT, TIMESTAMPTZ) TO service_role;