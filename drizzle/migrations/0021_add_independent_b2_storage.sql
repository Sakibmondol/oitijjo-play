CREATE TABLE public.storage_providers (id text PRIMARY KEY, name text NOT NULL);
GRANT SELECT ON public.storage_providers TO authenticated; GRANT ALL ON public.storage_providers TO service_role;
ALTER TABLE public.storage_providers ENABLE ROW LEVEL SECURITY;
CREATE POLICY providers_admin ON public.storage_providers FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
INSERT INTO public.storage_providers VALUES ('b2','Backblaze B2');
CREATE TABLE public.storage_buckets (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider_id text NOT NULL REFERENCES public.storage_providers(id), storage_name text NOT NULL, bucket_name text NOT NULL, bucket_id text NOT NULL, endpoint_url text NOT NULL, region text NOT NULL, cdn_url text NOT NULL DEFAULT '', is_enabled boolean NOT NULL DEFAULT true, priority integer NOT NULL DEFAULT 0, capacity_bytes bigint, warning_bytes bigint, connection_status text NOT NULL DEFAULT 'untested', last_sync_at timestamptz, archived_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(provider_id,endpoint_url,bucket_name));
GRANT SELECT ON public.storage_buckets TO authenticated; GRANT ALL ON public.storage_buckets TO service_role;
ALTER TABLE public.storage_buckets ENABLE ROW LEVEL SECURITY;
CREATE POLICY buckets_admin ON public.storage_buckets FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE TABLE public.storage_credentials (bucket_id uuid PRIMARY KEY REFERENCES public.storage_buckets(id) ON DELETE CASCADE, encrypted_credentials text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.storage_credentials TO service_role;
ALTER TABLE public.storage_credentials ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.storage_usage (bucket_id uuid PRIMARY KEY REFERENCES public.storage_buckets(id), storage_bytes bigint, file_count bigint, measured_at timestamptz NOT NULL DEFAULT now(), warning_active boolean NOT NULL DEFAULT false);
GRANT SELECT ON public.storage_usage TO authenticated; GRANT ALL ON public.storage_usage TO service_role;
ALTER TABLE public.storage_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY usage_admin ON public.storage_usage FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE TABLE public.b2_movies (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), storage_bucket_id uuid NOT NULL REFERENCES public.storage_buckets(id), object_key text NOT NULL, title text NOT NULL, description text NOT NULL DEFAULT '', poster_url text NOT NULL DEFAULT '', thumbnail_url text NOT NULL DEFAULT '', subtitle_key text, file_size bigint NOT NULL, file_type text NOT NULL DEFAULT 'video/mp4', is_premium boolean NOT NULL DEFAULT false, upload_status text NOT NULL DEFAULT 'uploaded', uploaded_at timestamptz NOT NULL DEFAULT now(), UNIQUE(storage_bucket_id,object_key));
GRANT ALL ON public.b2_movies TO service_role;
ALTER TABLE public.b2_movies ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.storage_uploads (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id uuid NOT NULL REFERENCES public.storage_buckets(id), user_id uuid NOT NULL, file_name text NOT NULL, file_size bigint NOT NULL, file_last_modified bigint NOT NULL, content_type text NOT NULL, object_key text NOT NULL, upload_id text NOT NULL, chunk_size bigint NOT NULL, uploaded_parts jsonb NOT NULL DEFAULT '[]', status text NOT NULL DEFAULT 'uploading', media_kind text NOT NULL DEFAULT 'video', title text NOT NULL, description text NOT NULL DEFAULT '', poster_url text NOT NULL DEFAULT '', thumbnail_url text NOT NULL DEFAULT '', is_premium boolean NOT NULL DEFAULT false, movie_id uuid REFERENCES public.b2_movies(id), last_error text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.storage_uploads TO service_role;
ALTER TABLE public.storage_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ADD COLUMN b2_movie_id uuid REFERENCES public.b2_movies(id) ON DELETE SET NULL;
CREATE INDEX b2_movies_bucket_idx ON public.b2_movies(storage_bucket_id);
CREATE INDEX storage_uploads_bucket_idx ON public.storage_uploads(bucket_id);
CREATE INDEX episodes_b2_movie_idx ON public.episodes(b2_movie_id);
CREATE INDEX storage_uploads_movie_idx ON public.storage_uploads(movie_id);
CREATE OR REPLACE FUNCTION public.b2_playback_target(_movie_id uuid, _episode_id uuid, _user_id uuid)
RETURNS TABLE(bucket_id uuid, object_key text, subtitle_key text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE premium boolean;
BEGIN
IF _user_id IS NULL THEN RAISE EXCEPTION 'Sign-in required' USING ERRCODE='42501'; END IF;
SELECT m.is_premium INTO premium FROM public.b2_movies m WHERE m.id=_movie_id AND m.upload_status='uploaded';
IF NOT FOUND THEN RAISE EXCEPTION 'Movie not found' USING ERRCODE='P0002'; END IF;
IF _episode_id IS NOT NULL THEN
 IF NOT EXISTS(SELECT 1 FROM public.episodes e WHERE e.id=_episode_id AND e.b2_movie_id=_movie_id) THEN RAISE EXCEPTION 'Episode mismatch' USING ERRCODE='22023'; END IF;
 SELECT premium OR e.is_premium INTO premium FROM public.episodes e WHERE e.id=_episode_id;
END IF;
IF premium AND NOT EXISTS(SELECT 1 FROM public.user_subscriptions s WHERE s.user_id=_user_id AND s.is_active AND s.starts_at<=now() AND s.expires_at>now()) THEN RAISE EXCEPTION 'Active premium subscription required' USING ERRCODE='42501'; END IF;
RETURN QUERY SELECT m.storage_bucket_id,m.object_key,m.subtitle_key FROM public.b2_movies m JOIN public.storage_buckets b ON b.id=m.storage_bucket_id WHERE m.id=_movie_id AND b.is_enabled AND b.archived_at IS NULL;
IF NOT FOUND THEN RAISE EXCEPTION 'Storage unavailable' USING ERRCODE='P0002'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.b2_playback_target(uuid,uuid,uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.b2_playback_target(uuid,uuid,uuid) TO service_role;