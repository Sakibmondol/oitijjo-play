CREATE OR REPLACE FUNCTION public.r2_save_connection_server(
  _id UUID,
  _storage_name TEXT,
  _account_id TEXT,
  _bucket_name TEXT,
  _endpoint_url TEXT,
  _encrypted_credentials TEXT,
  _is_enabled BOOLEAN,
  _priority INTEGER
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE saved_id UUID;
BEGIN
  IF _id IS NULL THEN
    INSERT INTO public.r2_storage_connections (storage_name, account_id, bucket_name, endpoint_url, encrypted_credentials, is_enabled, priority, connection_status)
    VALUES (_storage_name, _account_id, _bucket_name, _endpoint_url, _encrypted_credentials, _is_enabled, _priority, 'untested')
    RETURNING id INTO saved_id;
  ELSE
    UPDATE public.r2_storage_connections
      SET storage_name = _storage_name,
          account_id = _account_id,
          bucket_name = _bucket_name,
          endpoint_url = _endpoint_url,
          encrypted_credentials = _encrypted_credentials,
          is_enabled = _is_enabled,
          priority = _priority,
          updated_at = now()
      WHERE id = _id AND archived_at IS NULL
      RETURNING id INTO saved_id;
    IF saved_id IS NULL THEN RAISE EXCEPTION 'Storage connection not found' USING ERRCODE = 'P0002'; END IF;
  END IF;
  RETURN saved_id;
END;
$$;
REVOKE ALL ON FUNCTION public.r2_save_connection_server(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_save_connection_server(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) TO service_role;
REVOKE ALL ON FUNCTION public.r2_save_connection(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_save_connection(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) TO service_role;

CREATE OR REPLACE FUNCTION public.r2_archive_connection_server(_id UUID)
RETURNS TABLE(archived BOOLEAN, movie_count BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE existing_count BIGINT;
DECLARE active_upload_count BIGINT;
BEGIN
  SELECT count(*) INTO active_upload_count
    FROM public.r2_upload_sessions
    WHERE storage_connection_id = _id AND upload_status IN ('uploading', 'paused', 'failed');
  IF active_upload_count > 0 THEN
    RAISE EXCEPTION 'Cancel or finish active uploads before archiving this storage' USING ERRCODE = '55000';
  END IF;
  SELECT count(*) INTO existing_count FROM public.r2_movies WHERE storage_connection_id = _id;
  UPDATE public.r2_storage_connections
    SET is_enabled = FALSE, archived_at = now(), updated_at = now()
    WHERE id = _id AND archived_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Storage connection not found' USING ERRCODE = 'P0002'; END IF;
  RETURN QUERY SELECT TRUE, existing_count;
END;
$$;
REVOKE ALL ON FUNCTION public.r2_archive_connection_server(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_archive_connection_server(UUID) TO service_role;
REVOKE ALL ON FUNCTION public.r2_archive_connection(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_archive_connection(UUID) TO service_role;