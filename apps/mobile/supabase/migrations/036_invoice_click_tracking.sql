-- SPT-310 — track when the customer clicks the invoice payment link.
--
-- Approach: every paid invoice gets a short opaque token (`jobs.pay_token`).
-- The email + SMS body link to a redirect URL (`/functions/v1/pay-redirect
-- ?token=<X>`) instead of the raw Stripe Checkout URL. The redirect edge
-- function logs the click + 302s to the real Stripe URL. Replaces the
-- abandoned email-open-pixel approach (SPT-283) — pixel tracking hurts
-- deliverability with no upside; the click signal is stronger and free.
--
-- Also extends the job_events type check constraint with
-- 'invoice_link_clicked' so the redirect can append an event the existing
-- JobDetail timeline picks up automatically.

-- ──────────────────────────────────────────────────────────────────────
-- pay_token column on jobs
-- ──────────────────────────────────────────────────────────────────────

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS pay_token text;

CREATE UNIQUE INDEX IF NOT EXISTS jobs_pay_token_unique
  ON jobs(pay_token)
  WHERE pay_token IS NOT NULL;

COMMENT ON COLUMN jobs.pay_token IS
  'SPT-310 — opaque token for the customer-facing payment redirect URL. Set by send-invoice when a payment link is minted. Null until first invoice send.';

-- ──────────────────────────────────────────────────────────────────────
-- Extend job_events type enum — preserve every existing type
-- ──────────────────────────────────────────────────────────────────────
--
-- IMPORTANT: this constraint is the union of every type ever introduced.
-- Migrations 019, 020, 027, 028 all touched it. The list below preserves
-- everything they added (including 'refund_reversal_failed' from 020,
-- which migration 028 accidentally dropped — at the time it didn't break
-- because no live rows used that type, but they exist now). Adding
-- 'invoice_link_clicked' for SPT-310.

ALTER TABLE job_events
  DROP CONSTRAINT IF EXISTS job_events_type_check;

ALTER TABLE job_events
  ADD CONSTRAINT job_events_type_check
  CHECK (type IN (
    -- Original lifecycle (migration 019)
    'lead_created',
    'quote_sent',
    'quote_accepted',
    'invoice_sent',
    'payment_started',
    'payment_succeeded',
    'payment_failed',
    'payout_held',
    'payout_sent',
    'referrer_payout_sent',
    'refund_initiated',
    'refund_reversed',
    'certificate_linked',
    'job_completed',
    'referral_claimed',
    'referral_sent',
    -- SPT-85 refund recovery (migration 020)
    'refund_reversal_failed',
    -- SPT-181 FreeAgent-push diagnostic breadcrumbs (migration 027)
    'freeagent_invoke_attempt',
    'freeagent_invoke_response',
    'freeagent_invoke_threw',
    'freeagent_push_attempt',
    'freeagent_push_skipped',
    'freeagent_push_succeeded',
    'freeagent_push_failed',
    -- SPT-191 Xero-push (migration 028)
    'xero_push_attempt',
    'xero_push_skipped',
    'xero_push_succeeded',
    'xero_push_failed',
    -- SPT-192 Sage-push (migration 028)
    'sage_push_attempt',
    'sage_push_skipped',
    'sage_push_succeeded',
    'sage_push_failed',
    -- SPT-155 QuickBooks placeholder (migration 028)
    'quickbooks_push_attempt',
    'quickbooks_push_skipped',
    'quickbooks_push_succeeded',
    'quickbooks_push_failed',
    -- SPT-310 — customer clicked the invoice payment link
    'invoice_link_clicked'
  ));
