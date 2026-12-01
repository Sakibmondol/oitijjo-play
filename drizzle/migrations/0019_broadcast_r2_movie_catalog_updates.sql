CREATE OR REPLACE FUNCTION public.broadcast_r2_movies_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_rows) THEN
    PERFORM realtime.send(pg_catalog.jsonb_build_object('changed', true), 'catalog_changed', 'r2-movies', true);
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.broadcast_r2_movies_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_rows) THEN
    PERFORM realtime.send(pg_catalog.jsonb_build_object('changed', true), 'catalog_changed', 'r2-movies', true);
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.broadcast_r2_movies_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM old_rows) THEN
    PERFORM realtime.send(pg_catalog.jsonb_build_object('changed', true), 'catalog_changed', 'r2-movies', true);
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER r2_movies_broadcast_insert
AFTER INSERT ON public.r2_movies
REFERENCING NEW TABLE AS new_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.broadcast_r2_movies_insert();

CREATE TRIGGER r2_movies_broadcast_update
AFTER UPDATE ON public.r2_movies
REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.broadcast_r2_movies_update();

CREATE TRIGGER r2_movies_broadcast_delete
AFTER DELETE ON public.r2_movies
REFERENCING OLD TABLE AS old_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.broadcast_r2_movies_delete();

CREATE POLICY "Public catalog viewers receive R2 movie change notices"
ON realtime.messages
FOR SELECT
TO anon, authenticated
USING (realtime.topic() = 'r2-movies');