-- Two-stage quoting: official quote + parts allocation + customer photos
-- Stage 1 (estimate): customer-initiated, AI-generated
-- Stage 2 (final): electrician-initiated after site visit

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS official_quote JSONB,
  ADD COLUMN IF NOT EXISTS parts_allocation JSONB,
  ADD COLUMN IF NOT EXISTS customer_photos TEXT[],
  ADD COLUMN IF NOT EXISTS customer_push_token TEXT;

-- Preferred supplier for electricians (Screwfix, Toolstation, etc.)
ALTER TABLE ai_training
  ADD COLUMN IF NOT EXISTS preferred_supplier TEXT;

-- Subscription tier tracking
ALTER TABLE electricians
  ADD COLUMN IF NOT EXISTS subscription_tier TEXT DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS quotes_used_this_period INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_period_start TIMESTAMPTZ;

COMMENT ON COLUMN jobs.official_quote IS 'Electrician''s official quote after site visit (stage 2)';
COMMENT ON COLUMN jobs.parts_allocation IS 'Per-material allocation: customer pays or electrician absorbs';
COMMENT ON COLUMN jobs.customer_photos IS 'Photos from customer''s initial quote request';
COMMENT ON COLUMN jobs.customer_push_token IS 'Expo push token for the customer device — used for in-app notifications';
COMMENT ON COLUMN ai_training.preferred_supplier IS 'Electrician''s preferred parts supplier (Screwfix, Toolstation, etc.)';
COMMENT ON COLUMN electricians.subscription_tier IS 'free | starter | pro';
COMMENT ON COLUMN electricians.quotes_used_this_period IS 'Number of official quotes created this billing period';
