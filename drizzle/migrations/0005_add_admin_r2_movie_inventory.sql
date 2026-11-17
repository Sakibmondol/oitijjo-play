CREATE OR REPLACE FUNCTION public.r2_list_movies_admin(_connection_id UUID DEFAULT NULL)
RETURNS TABLE(
  id UUID,
  title TEXT,
  description TEXT,
  poster_url TEXT,
  storage_connection_id UUID,
  bucket_name TEXT,
  object_key TEXT,
  file_size BIGINT,
  file_type TEXT,
  upload_status TEXT,
  is_premium BOOLEAN,
  uploaded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT m.id, m.title, m.description, m.poster_url, m.storage_connection_id,
      m.bucket_name, m.object_key, m.file_size, m.file_type, m.upload_status,
      m.is_premium, m.uploaded_at, m.created_at, m.updated_at
    FROM public.r2_movies m
    WHERE _connection_id IS NULL OR m.storage_connection_id = _connection_id
    ORDER BY m.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.r2_list_movies_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.r2_list_movies_admin(UUID) TO authenticated;