CREATE OR REPLACE FUNCTION public.r2_list_movies_admin_server(_connection_id UUID DEFAULT NULL)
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
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id, m.title, m.description, m.poster_url, m.storage_connection_id,
      m.bucket_name, m.object_key, m.file_size, m.file_type, m.upload_status,
      m.is_premium, m.uploaded_at, m.created_at, m.updated_at
    FROM public.r2_movies m
    WHERE (_connection_id IS NULL OR m.storage_connection_id = _connection_id)
    ORDER BY m.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.r2_list_movies_admin_server(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_list_movies_admin_server(UUID) TO service_role;