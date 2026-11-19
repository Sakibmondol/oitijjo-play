GRANT SELECT, INSERT, UPDATE ON public.r2_upload_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.r2_upload_history TO authenticated;
GRANT ALL ON public.r2_upload_sessions TO service_role;
GRANT ALL ON public.r2_upload_history TO service_role;
DROP POLICY IF EXISTS "Admins manage R2 upload sessions" ON public.r2_upload_sessions;
CREATE POLICY "Admins manage R2 upload sessions" ON public.r2_upload_sessions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins manage R2 upload history" ON public.r2_upload_history;
CREATE POLICY "Admins manage R2 upload history" ON public.r2_upload_history FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.r2_set_connection_enabled(_id UUID, _enabled BOOLEAN)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.r2_storage_connections
    SET is_enabled = _enabled, updated_at = now()
    WHERE id = _id AND archived_at IS NULL;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.r2_set_connection_enabled(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.r2_set_connection_enabled(UUID, BOOLEAN) TO authenticated;