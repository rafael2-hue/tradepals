-- SPT-85 — refund recovery after payout.
--
-- Two changes:
--
-- 1. Add 'refund_reversal_failed' to the job_events type check so the
--    webhook can record when a Stripe transfer reversal fails (usually
--    because the connected account has already paid out to the bank).
--
-- 2. Add jobs.requires_manual_recovery so the admin can filter on
--    jobs where TradePals needs to chase the money back manually.

-- 1 ── extend job_events type constraint
alter table job_events drop constraint if exists job_events_type_check;

alter table job_events
  add constraint job_events_type_check
  check (type in (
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
    'refund_reversal_failed',
    'certificate_linked',
    'job_completed',
    'referral_claimed',
    'referral_sent'
  ));

-- 2 ── jobs.requires_manual_recovery
alter table jobs
  add column if not exists requires_manual_recovery boolean not null default false;

create index if not exists idx_jobs_requires_manual_recovery
  on jobs(requires_manual_recovery)
  where requires_manual_recovery = true;
