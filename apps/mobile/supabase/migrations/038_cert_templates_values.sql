-- SPT-323 phase B (merge) — collapse the template-vs-fill split into a
-- single document per cert. The original schema (037) modelled certs
-- as a reusable template (cert_templates) + N filled instances
-- (cert_template_fills). That was speculative; in practice each scan
-- is its own filled document, and the "use a template again" feature
-- is a power-user follow-up we don't need yet.
--
-- Adding a values jsonb column lets cert_templates hold the typed
-- values directly. cert_template_fills stays in place (no destructive
-- changes) for any code still reading it, but the new editor writes
-- straight to cert_templates.values.

ALTER TABLE cert_templates
  ADD COLUMN IF NOT EXISTS values jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Track the in-progress vs completed lifecycle on the same row so the
-- Certs tab can show status pills + sort.
ALTER TABLE cert_templates
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed'));

ALTER TABLE cert_templates
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;

ALTER TABLE cert_templates
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

COMMENT ON COLUMN cert_templates.values IS
  'SPT-323 — typed values keyed by field.key. Same shape as the old cert_template_fills.values column; the editor now writes directly to this row.';
