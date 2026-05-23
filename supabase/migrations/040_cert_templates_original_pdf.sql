-- SPT-323 phase B step 4 — original-PDF ingest.
--
-- When the electrician picks an existing PDF (e.g. an NICEIC EICR they
-- received from the assessor), we want two things at the same time:
--
--   1. A rasterized image of every page, so the editor canvas can show
--      the page and the user can drop tap-to-type fields on top. These
--      go into cert_templates.source_paths[] (added in migration 039).
--
--   2. The original PDF itself, so the final export can copy the
--      original pages into a new PDF (preserving vector text, branding,
--      watermarks etc.) and overlay AcroForm widgets at the tracked
--      positions, instead of redrawing the rasterized image at A4 size
--      and losing the original quality.
--
-- This migration adds the column that points to the original PDF blob.
-- It's nullable — purely-image templates (scan / camera roll) leave it
-- empty and the exporter falls back to its existing image-overlay path.

ALTER TABLE cert_templates
  ADD COLUMN IF NOT EXISTS original_pdf_path text;

COMMENT ON COLUMN cert_templates.original_pdf_path IS
  'SPT-339 — Storage path inside cert-templates bucket for the original PDF (when the cert was ingested from an existing PDF, not scanned/photographed). If set, the PDF exporter uses it as the page base and overlays form widgets on top, preserving the source document''s vector text and branding.';
