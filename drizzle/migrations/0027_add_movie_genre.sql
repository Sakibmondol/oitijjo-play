-- Movie genre: a label the admin assigns per standalone movie. Storage is
-- unchanged (R2 files stay in R2, B2 files stay in B2); genre only decides
-- which genre section of the customer panel a movie appears in, separate
-- from series/drama. Upload sessions carry the genre chosen at upload time
-- so it lands on the movie row when the upload completes.
ALTER TABLE public.r2_movies ADD COLUMN genre text;
ALTER TABLE public.b2_movies ADD COLUMN genre text;
ALTER TABLE public.r2_upload_sessions ADD COLUMN movie_genre text;
ALTER TABLE public.storage_uploads ADD COLUMN genre text;

-- The admin movie inventory reader must return the new column so the edit
-- dialog can show the current genre. Changing the return shape requires
-- dropping the function first; grants are re-applied exactly as before.
DROP FUNCTION IF EXISTS public.r2_list_movies_admin_server(UUID);
CREATE FUNCTION public.r2_list_movies_admin_server(_connection_id UUID DEFAULT NULL)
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
  genre TEXT,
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
      m.is_premium, m.genre, m.uploaded_at, m.created_at, m.updated_at
    FROM public.r2_movies m
    WHERE (_connection_id IS NULL OR m.storage_connection_id = _connection_id)
    ORDER BY m.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.r2_list_movies_admin_server(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2_list_movies_admin_server(UUID) TO service_role;
