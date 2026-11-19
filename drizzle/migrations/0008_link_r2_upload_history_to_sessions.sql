ALTER TABLE public.r2_upload_history
  ADD COLUMN session_id UUID REFERENCES public.r2_upload_sessions(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX r2_upload_history_session_id_unique_idx
  ON public.r2_upload_history (session_id)
  WHERE session_id IS NOT NULL;