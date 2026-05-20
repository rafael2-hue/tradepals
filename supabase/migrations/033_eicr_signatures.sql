-- SPT-292 — signature image data for certificates.
--
-- Adds a jsonb column to eicr_certificates that holds per-role
-- signature data URLs (base64 PNG). The shape is flexible by cert
-- type:
--
--   EICR  -> { "inspector":  "data:image/png;base64,..." }
--   EIC   -> { "designer":   "...",
--              "installer":  "...",
--              "inspector":  "..." }
--   MEIWC -> { "installer":  "..." }
--
-- A jsonb (not separate columns) keeps the schema flexible per cert
-- type without back-and-forth migrations every time a new cert type
-- lands.
--
-- The text-only date fields (inspector_signature_date,
-- authoriser_signature_date, etc.) added in migrations 005 + 008
-- stay as-is — they record WHEN the cert was signed, this column
-- records WHAT was drawn.

ALTER TABLE eicr_certificates
  ADD COLUMN IF NOT EXISTS signatures jsonb;

COMMENT ON COLUMN eicr_certificates.signatures IS
  'SPT-292 — base64 PNG signature data URLs keyed by role (inspector / installer / designer / authoriser). Shape varies per cert type.';
