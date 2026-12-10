CREATE TABLE public.project_transfer_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_name text NOT NULL CHECK (char_length(btrim(project_name)) BETWEEN 1 AND 160),
  project_id text CHECK (project_id IS NULL OR char_length(project_id) <= 120),
  destination_email text NOT NULL CHECK (char_length(btrim(destination_email)) BETWEEN 3 AND 320),
  status text NOT NULL DEFAULT 'pending_manual_transfer' CHECK (status IN ('pending_manual_transfer', 'awaiting_destination_verification', 'cancelled')),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.project_transfer_records TO service_role;
ALTER TABLE public.project_transfer_records ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.project_transfer_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id uuid NOT NULL REFERENCES public.project_transfer_records(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('created', 'manual_transfer_reported', 'cancelled')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.project_transfer_events TO service_role;
ALTER TABLE public.project_transfer_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX project_transfer_records_status_created_idx ON public.project_transfer_records (status, created_at DESC);
CREATE INDEX project_transfer_events_transfer_created_idx ON public.project_transfer_events (transfer_id, created_at DESC);