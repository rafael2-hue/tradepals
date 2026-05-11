-- SPT-235 — separate the customer-facing invoice logo from the
-- in-app profile avatar.
--
-- Previously both the InvoiceBrandingScreen and EditDetailsScreen wrote
-- to electricians.logo_url, on the assumption "one company, one logo".
-- In practice the electrician's app-header avatar and what they want
-- shown to customers on an invoice are different decisions — changing
-- one shouldn't silently change the other.
--
-- Adds a dedicated invoice_logo_url column. Backfills it from logo_url
-- so existing electricians don't lose their invoice branding on
-- cutover. Going forward the two columns are written independently.

ALTER TABLE public.electricians
  ADD COLUMN IF NOT EXISTS invoice_logo_url TEXT;

-- Backfill: any electrician who already had a logo_url before this
-- migration was likely seeing it on their invoices too (that was the
-- previous behaviour). Carry it over so cutover is a no-op visually.
-- Only fills NULL invoice_logo_url rows so re-running is idempotent.
UPDATE public.electricians
   SET invoice_logo_url = logo_url
 WHERE invoice_logo_url IS NULL
   AND logo_url IS NOT NULL;

COMMENT ON COLUMN public.electricians.invoice_logo_url IS
  'Public URL for the customer-facing invoice logo. Independent of logo_url (which drives the in-app profile avatar). SPT-235.';
