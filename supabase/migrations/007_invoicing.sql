-- Add two-stage quoting and invoicing fields to jobs table
ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS quote_stage text DEFAULT 'estimate',
  ADD COLUMN IF NOT EXISTS invoice_amount numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS invoice_sent_at timestamptz DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS invoice_paid_at timestamptz DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS invoice_status text DEFAULT 'none';

COMMENT ON COLUMN jobs.quote_stage IS 'estimate = initial AI quote, final = after site visit';
COMMENT ON COLUMN jobs.invoice_status IS 'none, sent, paid';

-- Deprecate callout_fee column (keep data, stop using)
COMMENT ON COLUMN ai_training.callout_fee IS 'DEPRECATED — callout fees removed from flow. Column kept for data preservation.';
