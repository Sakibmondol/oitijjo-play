CREATE OR REPLACE FUNCTION public.r2_save_connection(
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
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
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
REVOKE ALL ON FUNCTION public.r2_save_connection(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.r2_save_connection(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) TO authenticated;

CREATE OR REPLACE FUNCTION public.r2_get_connection_runtime(_id UUID)
RETURNS TABLE(encrypted_credentials TEXT, account_id TEXT, bucket_name TEXT, endpoint_url TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT c.encrypted_credentials, c.account_id, c.bucket_name, c.endpoint_url
    FROM public.r2_storage_connections c WHERE c.id = _id AND c.archived_at IS NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.r2_get_connection_runtime(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.r2_get_connection_runtime(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.r2_archive_connection(_id UUID)
RETURNS TABLE(archived BOOLEAN, movie_count BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE existing_count BIGINT;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  SELECT count(*) INTO existing_count FROM public.r2_movies WHERE storage_connection_id = _id;
  UPDATE public.r2_storage_connections
    SET is_enabled = FALSE, archived_at = now(), updated_at = now()
    WHERE id = _id AND archived_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Storage connection not found' USING ERRCODE = 'P0002'; END IF;
  RETURN QUERY SELECT TRUE, existing_count;
END;
$$;
REVOKE ALL ON FUNCTION public.r2_archive_connection(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.r2_archive_connection(UUID) TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.r2_movies TO authenticated;
CREATE POLICY "Admins create movie catalog entries" ON public.r2_movies FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins update movie catalog entries" ON public.r2_movies FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins delete movie catalog entries" ON public.r2_movies FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

GRANT SELECT, INSERT, UPDATE ON public.r2_upload_sessions TO authenticated;
DROP POLICY "Admins manage R2 upload sessions" ON public.r2_upload_sessions;
CREATE POLICY "Admins manage R2 upload sessions" ON public.r2_upload_sessions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
GRANT SELECT, INSERT, UPDATE ON public.r2_upload_history TO authenticated;
DROP POLICY "Admins manage R2 upload history" ON public.r2_upload_history;
CREATE POLICY "Admins manage R2 upload history" ON public.r2_upload_history FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));