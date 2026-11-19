REVOKE ALL PRIVILEGES ON TABLE public.r2_upload_sessions FROM anon, authenticated;
GRANT ALL ON TABLE public.r2_upload_sessions TO service_role;
REVOKE ALL PRIVILEGES ON TABLE public.r2_upload_history FROM anon, authenticated;
GRANT ALL ON TABLE public.r2_upload_history TO service_role;
REVOKE ALL PRIVILEGES ON TABLE public.r2_storage_connections FROM anon, authenticated;
GRANT SELECT (id, storage_name, account_id, bucket_name, endpoint_url, is_enabled, priority, connection_status, last_tested_at, usage_bytes, object_count, usage_checked_at, created_at, updated_at, archived_at) ON TABLE public.r2_storage_connections TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.r2_storage_connections TO service_role;

CREATE OR REPLACE FUNCTION public.r2_set_connection_enabled_server(_id UUID, _enabled BOOLEAN)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.r2_storage_connections
    SET is_enabled = _enabled, updated_at = now()
    WHERE id = _id AND archived_at IS NULL;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.r2_set_connection_enabled_server(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_set_connection_enabled_server(UUID, BOOLEAN) TO service_role;