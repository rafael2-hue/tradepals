-- WEB-412 — company-first accounts.
--
-- Accounts become company-based rather than personal. These columns are all
-- NULLABLE so existing electrician rows keep working untouched (no backfill,
-- no data migration) — the company shape only applies to NEW signups, which
-- populate them at account-bootstrap time. Existing logins are unaffected.
--
--   company_email   — the business contact email shown on quotes/invoices,
--                     distinct from the auth login email in `email`.
--   company_number  — Companies House / business registration number (OPTIONAL).
--   based_city      — the city the company is based in.
--   operating_city  — the city / area the company operates in.
--   first_name      — the owner's first name (contact_name is kept in sync).
--   last_name       — the owner's last name.

ALTER TABLE public.electricians
  ADD COLUMN IF NOT EXISTS company_email  text,
  ADD COLUMN IF NOT EXISTS company_number text,
  ADD COLUMN IF NOT EXISTS based_city     text,
  ADD COLUMN IF NOT EXISTS operating_city text,
  ADD COLUMN IF NOT EXISTS first_name     text,
  ADD COLUMN IF NOT EXISTS last_name      text;

COMMENT ON COLUMN public.electricians.company_email  IS 'Business contact email (company-based accounts, WEB-412); distinct from auth email.';
COMMENT ON COLUMN public.electricians.company_number IS 'Company registration number, optional (WEB-412).';
COMMENT ON COLUMN public.electricians.based_city     IS 'City the company is based in (WEB-412).';
COMMENT ON COLUMN public.electricians.operating_city IS 'City / area the company operates in (WEB-412).';
COMMENT ON COLUMN public.electricians.first_name     IS 'Owner first name (WEB-412); contact_name kept in sync.';
COMMENT ON COLUMN public.electricians.last_name      IS 'Owner last name (WEB-412).';
