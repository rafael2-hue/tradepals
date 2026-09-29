-- SPT-232 follow-up — extend invoice branding (migration 029) with
-- a secondary colour + custom Pay-button text.
--
-- The original 029 collected a single brand colour + an icon glyph
-- (the icon glyph has since been retired from the picker — see
-- InvoiceBrandingScreen header comment). The picker now offers two
-- colours (primary drives the Pay button + header accents,
-- secondary drives the divider line / line work) plus an optional
-- override for the customer-facing Pay button label.

ALTER TABLE public.electricians
  ADD COLUMN IF NOT EXISTS invoice_secondary_color TEXT DEFAULT '#0D0D0D',
  ADD COLUMN IF NOT EXISTS invoice_button_text TEXT;

COMMENT ON COLUMN public.electricians.invoice_secondary_color IS
  'Hex colour for invoice divider lines + secondary accents. Defaults to onyx. SPT-232 / SPT-233.';
COMMENT ON COLUMN public.electricians.invoice_button_text IS
  'Override label for the customer-facing Pay button. NULL = fall back to auto "Pay £{amount}". SPT-232.';
