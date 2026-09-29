-- SPT-88 — electricians.verification_status
-- The in-app 6-digit code flow (VerificationScreen + send-verification-email
-- edge fn) writes to this column on success. It was referenced in code but
-- never actually added to the table, so every verify attempt errored with
-- 42703 "column does not exist". This migration adds it with a sane default
-- so existing rows become 'unverified' and new signups land there too.

ALTER TABLE electricians
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'unverified';

-- Lock the value space. Prevents typos / divergent states from creeping in.
ALTER TABLE electricians
  DROP CONSTRAINT IF EXISTS electricians_verification_status_check;

ALTER TABLE electricians
  ADD CONSTRAINT electricians_verification_status_check
  CHECK (verification_status IN ('unverified', 'verified'));
