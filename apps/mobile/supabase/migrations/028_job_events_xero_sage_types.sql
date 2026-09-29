-- SPT-191 / SPT-192 — extend job_events.type CHECK with the
-- per-provider diagnostic breadcrumb types for Xero and Sage. Same
-- shape as freeagent_* (added in migration 027): each provider's push
-- pipeline emits {provider}_push_attempt / _skipped / _succeeded /
-- _failed events that get filtered out of the user-facing Activity
-- timeline (loadJobEvents in src/lib/job-events.ts) and read via the
-- pipeline's `recent_events` operator diag mode.
--
-- Drop + re-add the constraint with all 7 new event types appended.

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
    -- SPT-181 FreeAgent-push diagnostic breadcrumbs (migration 027)
    'freeagent_invoke_attempt',
    'freeagent_invoke_response',
    'freeagent_invoke_threw',
    'freeagent_push_attempt',
    'freeagent_push_skipped',
    'freeagent_push_succeeded',
    'freeagent_push_failed',
    -- SPT-191 Xero-push diagnostic breadcrumbs
    'xero_push_attempt',
    'xero_push_skipped',
    'xero_push_succeeded',
    'xero_push_failed',
    -- SPT-192 Sage-push diagnostic breadcrumbs (filed ahead so we
    -- don't have to touch this constraint twice)
    'sage_push_attempt',
    'sage_push_skipped',
    'sage_push_succeeded',
    'sage_push_failed',
    -- QuickBooks placeholder for the eventual SPT-155 expansion
    'quickbooks_push_attempt',
    'quickbooks_push_skipped',
    'quickbooks_push_succeeded',
    'quickbooks_push_failed'
  ));
