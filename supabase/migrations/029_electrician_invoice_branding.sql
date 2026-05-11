-- SPT-217 — electrician invoice branding (colour + icon).
--
-- Lets each electrician pick a brand colour + an icon glyph that
-- gets applied to their customer-facing invoice header. Stored on
-- the `electricians` row so a guest customer (no auth) reading the
-- invoice URL can pull the right branding via the public read RLS.
--
-- Defaults match the app's accent (iOS blue, flash icon) so existing
-- electricians don't suddenly look unbranded — they get a sensible
-- default and can pick something else from Settings later.

ALTER TABLE public.electricians
  ADD COLUMN IF NOT EXISTS invoice_brand_color TEXT DEFAULT '#007AFF',
  ADD COLUMN IF NOT EXISTS invoice_brand_icon TEXT DEFAULT 'flash';

COMMENT ON COLUMN public.electricians.invoice_brand_color IS
  'Hex colour applied to the customer-facing invoice header. SPT-217.';
COMMENT ON COLUMN public.electricians.invoice_brand_icon IS
  'Ionicons glyph name (e.g. flash, bolt, hammer) shown on invoice header. SPT-217.';
