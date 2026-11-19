ALTER TABLE public.r2_upload_sessions
  ADD COLUMN file_last_modified BIGINT NOT NULL DEFAULT 0;