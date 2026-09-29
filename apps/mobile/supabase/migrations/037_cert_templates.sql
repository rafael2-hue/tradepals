-- SPT-323 — scanned-cert template + fill tables.
--
-- New parallel cert flow (the SPT-328 pivot). Electrician uploads their
-- own IET-sourced cert (photo via camera or PDF via Files picker),
-- Gemini Vision extracts a field schema, electrician fills it via voice
-- or manual entry, exports as a flattened PDF.
--
-- Two tables — TEMPLATES are reusable definitions (one upload, fill
-- many times), FILLS are individual completed cert instances:
--
--   cert_templates       — what the source cert looks like + its fields
--   cert_template_fills  — one row per filled instance (the actual cert
--                          the electrician completed for a job)
--
-- The existing eicr_certificates table + its hardcoded EICR/EIC/MEIWC
-- templates are intentionally left untouched. They keep working in
-- parallel until the team decides to retire / migrate them.

-- ──────────────────────────────────────────────────────────────────────
-- cert_templates — per-electrician template library
-- ──────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS cert_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  electrician_id uuid NOT NULL REFERENCES electricians(id) ON DELETE CASCADE,
  -- Display name set by the electrician when they upload ("My EICR",
  -- "NICEIC Minor Works", etc.). Free-text, not a controlled vocab —
  -- the legal authority is the source PDF, not anything we label it.
  name text NOT NULL,
  -- Path within the cert-templates Supabase Storage bucket. Always
  -- scoped under <electrician_id>/<template_id>/<filename> so the
  -- Storage RLS policies can enforce per-user access by path prefix.
  source_path text NOT NULL,
  -- 'image' (JPEG/PNG from camera) or 'pdf' (Files picker). PDFs are
  -- rendered as page-1 images for the in-app overlay; multi-page PDFs
  -- are out of scope for v1.
  source_kind text NOT NULL CHECK (source_kind IN ('image', 'pdf')),
  -- AI-extracted field schema. Shape:
  --   [{ key: string,
  --      label: string,
  --      hint?: string,
  --      type: 'text'|'date'|'number'|'checkbox'|'signature',
  --      position?: { x: number, y: number, w: number, h: number }
  --                     -- normalised 0..1 coordinates on the source image
  --   }, ...]
  -- Position is optional for v1 (Phase 1 renders fields as a flat
  -- list); Phase 2 uses position for the visual overlay.
  fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cert_templates_electrician_id
  ON cert_templates(electrician_id);

ALTER TABLE cert_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Electrician reads own templates"
  ON cert_templates FOR SELECT
  USING (electrician_id = auth.uid());

CREATE POLICY "Electrician inserts own templates"
  ON cert_templates FOR INSERT
  WITH CHECK (electrician_id = auth.uid());

CREATE POLICY "Electrician updates own templates"
  ON cert_templates FOR UPDATE
  USING (electrician_id = auth.uid())
  WITH CHECK (electrician_id = auth.uid());

CREATE POLICY "Electrician deletes own templates"
  ON cert_templates FOR DELETE
  USING (electrician_id = auth.uid());

-- ──────────────────────────────────────────────────────────────────────
-- cert_template_fills — one row per filled cert instance
-- ──────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS cert_template_fills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES cert_templates(id) ON DELETE CASCADE,
  electrician_id uuid NOT NULL REFERENCES electricians(id) ON DELETE CASCADE,
  -- Optional job link — same pattern as eicr_certificates.job_id, lets
  -- the electrician attach this completed cert to a specific job. Null
  -- for standalone certs filed outside of a job context.
  job_id uuid REFERENCES jobs(id) ON DELETE SET NULL,
  -- Filled values keyed by the field `key` defined in cert_templates.fields.
  -- Strings for text/date/number, booleans for checkbox, base64 PNG
  -- data URLs for signature fields (matches eicr_certificates.signatures).
  values jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cert_template_fills_electrician_id
  ON cert_template_fills(electrician_id);
CREATE INDEX IF NOT EXISTS idx_cert_template_fills_template_id
  ON cert_template_fills(template_id);
CREATE INDEX IF NOT EXISTS idx_cert_template_fills_job_id
  ON cert_template_fills(job_id)
  WHERE job_id IS NOT NULL;

ALTER TABLE cert_template_fills ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Electrician reads own fills"
  ON cert_template_fills FOR SELECT
  USING (electrician_id = auth.uid());

CREATE POLICY "Electrician inserts own fills"
  ON cert_template_fills FOR INSERT
  WITH CHECK (electrician_id = auth.uid());

CREATE POLICY "Electrician updates own fills"
  ON cert_template_fills FOR UPDATE
  USING (electrician_id = auth.uid())
  WITH CHECK (electrician_id = auth.uid());

CREATE POLICY "Electrician deletes own fills"
  ON cert_template_fills FOR DELETE
  USING (electrician_id = auth.uid());

-- ──────────────────────────────────────────────────────────────────────
-- Storage bucket: cert-templates
-- ──────────────────────────────────────────────────────────────────────
-- Private bucket (signed URLs only). Path convention:
--   <electrician_id>/<template_id>/source.<ext>
-- Storage RLS policies enforce per-user access by matching the first
-- path segment against auth.uid().

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'cert-templates',
  'cert-templates',
  false,
  15728640,  -- 15 MB limit per file
  ARRAY['image/jpeg', 'image/png', 'image/heic', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
  SET file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS — electrician can read/write only within their own
-- folder. First path segment must equal auth.uid().
CREATE POLICY "Electrician reads own cert-templates objects"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'cert-templates'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Electrician writes own cert-templates objects"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'cert-templates'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Electrician updates own cert-templates objects"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'cert-templates'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Electrician deletes own cert-templates objects"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'cert-templates'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
