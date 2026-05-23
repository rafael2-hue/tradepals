-- SPT-323 phase B step 2 — multi-page cert templates.
--
-- The iOS native document scanner returns N pages from one scan
-- session (a 12-page EICR is one continuous capture, not 12 separate
-- uploads). We want to:
--   * Store every scanned page's source image
--   * Render each in the editor with its own field overlay set
--   * Export as a single N-page PDF
--
-- Schema additions:
--   source_paths text[]  - per-page image paths in the
--                          cert-templates Storage bucket. The old
--                          single-page source_path stays in place so
--                          legacy rows keep rendering; new rows write
--                          to both (source_path = source_paths[1])
--                          until the back-fill is done.
--
-- The fields jsonb already supports per-field pageIndex via the
-- CertField type — no schema-side change needed there. The editor
-- and PDF exporter read pageIndex (default 0) on each field.

ALTER TABLE cert_templates
  ADD COLUMN IF NOT EXISTS source_paths text[] NOT NULL DEFAULT '{}'::text[];

COMMENT ON COLUMN cert_templates.source_paths IS
  'SPT-338 — per-page image paths in the cert-templates bucket. source_paths[0] is the cover / page 1 (same as the legacy source_path column for back-compat). One row in cert_templates = one document (potentially multi-page).';
