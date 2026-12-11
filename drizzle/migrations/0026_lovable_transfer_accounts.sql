CREATE TABLE public.lovable_transfer_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (char_length(btrim(email)) BETWEEN 3 AND 320),
  encrypted_api_key text NOT NULL,
  key_last4 text CHECK (key_last4 IS NULL OR char_length(key_last4) = 4),
  status text NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'error')),
  last_verified_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.lovable_transfer_accounts TO service_role;
ALTER TABLE public.lovable_transfer_accounts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.project_transfer_records
  ADD COLUMN source_account_id uuid REFERENCES public.lovable_transfer_accounts(id) ON DELETE SET NULL,
  ADD COLUMN destination_account_id uuid REFERENCES public.lovable_transfer_accounts(id) ON DELETE SET NULL,
  ADD COLUMN error_detail text,
  ADD COLUMN verified_at timestamptz;

ALTER TABLE public.project_transfer_records
  DROP CONSTRAINT project_transfer_records_status_check,
  ADD CONSTRAINT project_transfer_records_status_check
    CHECK (status IN ('pending_manual_transfer', 'awaiting_destination_verification', 'cancelled', 'verified', 'verification_failed'));

ALTER TABLE public.project_transfer_events
  DROP CONSTRAINT project_transfer_events_event_type_check,
  ADD CONSTRAINT project_transfer_events_event_type_check
    CHECK (event_type IN ('created', 'manual_transfer_reported', 'cancelled', 'account_connected', 'account_removed', 'destination_verified', 'verification_failed', 'verification_retried', 'transfer_verified'));

CREATE INDEX lovable_transfer_accounts_created_idx ON public.lovable_transfer_accounts (created_at DESC);
CREATE INDEX project_transfer_records_destination_account_idx ON public.project_transfer_records (destination_account_id);
