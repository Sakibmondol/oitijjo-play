CREATE TABLE public.r2_storage_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_name TEXT NOT NULL,
  account_id TEXT NOT NULL,
  bucket_name TEXT NOT NULL,
  endpoint_url TEXT NOT NULL,
  encrypted_credentials TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  priority INTEGER NOT NULL DEFAULT 0,
  connection_status TEXT NOT NULL DEFAULT 'untested',
  last_tested_at TIMESTAMPTZ,
  usage_bytes BIGINT,
  object_count BIGINT,
  usage_checked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  archived_at TIMESTAMPTZ
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.r2_storage_connections TO authenticated;
GRANT ALL ON public.r2_storage_connections TO service_role;
ALTER TABLE public.r2_storage_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage R2 storage connections" ON public.r2_storage_connections
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE INDEX r2_storage_connections_enabled_priority_idx ON public.r2_storage_connections (is_enabled, priority DESC) WHERE archived_at IS NULL;

CREATE TABLE public.r2_movies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  poster_url TEXT NOT NULL DEFAULT '',
  storage_connection_id UUID NOT NULL REFERENCES public.r2_storage_connections(id) ON DELETE RESTRICT,
  bucket_name TEXT NOT NULL,
  object_key TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  file_type TEXT NOT NULL DEFAULT 'video/mp4',
  upload_status TEXT NOT NULL DEFAULT 'uploaded',
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (storage_connection_id, object_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.r2_movies TO authenticated;
GRANT ALL ON public.r2_movies TO service_role;
ALTER TABLE public.r2_movies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can view movie catalog" ON public.r2_movies
  FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage movie catalog" ON public.r2_movies
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX r2_movies_connection_uploaded_idx ON public.r2_movies (storage_connection_id, uploaded_at DESC);

CREATE TABLE public.r2_upload_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_connection_id UUID NOT NULL REFERENCES public.r2_storage_connections(id) ON DELETE RESTRICT,
  movie_id UUID REFERENCES public.r2_movies(id) ON DELETE SET NULL,
  multipart_upload_id TEXT,
  object_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  chunk_size BIGINT NOT NULL,
  upload_status TEXT NOT NULL DEFAULT 'initiated',
  uploaded_parts JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_error TEXT,
  user_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.r2_upload_sessions TO authenticated;
GRANT ALL ON public.r2_upload_sessions TO service_role;
ALTER TABLE public.r2_upload_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage R2 upload sessions" ON public.r2_upload_sessions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX r2_upload_sessions_connection_status_idx ON public.r2_upload_sessions (storage_connection_id, upload_status, updated_at DESC);
CREATE INDEX r2_upload_sessions_user_idx ON public.r2_upload_sessions (user_id, created_at DESC);

CREATE TABLE public.r2_upload_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_connection_id UUID NOT NULL REFERENCES public.r2_storage_connections(id) ON DELETE RESTRICT,
  movie_id UUID REFERENCES public.r2_movies(id) ON DELETE SET NULL,
  status TEXT NOT NULL,
  error_message TEXT,
  file_size BIGINT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.r2_upload_history TO authenticated;
GRANT ALL ON public.r2_upload_history TO service_role;
ALTER TABLE public.r2_upload_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage R2 upload history" ON public.r2_upload_history
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX r2_upload_history_connection_date_idx ON public.r2_upload_history (storage_connection_id, started_at DESC);

ALTER TABLE public.episodes ADD COLUMN r2_movie_id UUID REFERENCES public.r2_movies(id) ON DELETE SET NULL;
CREATE INDEX episodes_r2_movie_id_idx ON public.episodes (r2_movie_id) WHERE r2_movie_id IS NOT NULL;