-- SPT-189 — extend job_events.type CHECK constraint with the SPT-181
-- diagnostic breadcrumbs.
--
-- The constraint set in migration 019 only allowed 16 specific lifecycle
-- types. The freeagent_* breadcrumbs added by stripe-webhook +
-- push-to-freeagent (freeagent_invoke_attempt, freeagent_invoke_response,
-- freeagent_invoke_threw, freeagent_push_attempt, freeagent_push_skipped,
-- freeagent_push_succeeded, freeagent_push_failed) were silently failing
-- the constraint and the writeJobEvent helper was logging the error but
-- swallowing it — so the diag scaffolding was inert.
--
-- Drop + re-add the check with the expanded list. Existing rows are
-- already valid (none of them carry freeagent_* values), so the alter is
-- non-blocking.

alter table public.job_events drop constraint if exists job_events_type_check;

alter table public.job_events
  add constraint job_events_type_check check (type in (
    -- Original 16 lifecycle types from migration 019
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
    -- SPT-181 FA-push diagnostic breadcrumbs (operator-facing, not
    -- rendered in the user-facing JobDetail Activity timeline)
    'freeagent_invoke_attempt',
    'freeagent_invoke_response',
    'freeagent_invoke_threw',
    'freeagent_push_attempt',
    'freeagent_push_skipped',
    'freeagent_push_succeeded',
    'freeagent_push_failed'
  ));
