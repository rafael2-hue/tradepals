-- SPT-83 — idempotency-key retry semantics for issue-payouts.
--
-- When a Stripe transfer fails (insufficient platform balance etc.),
-- the next cron sweep was reusing the same Idempotency-Key and getting
-- Stripe's cached failure back for 24h. These two columns let each row
-- rotate its own idempotency key across retries:
--
--   • payout_retry_count — bumped on every KNOWN Stripe error response.
--     The idempotency key is `${id}-${retry_count}` so a bump = fresh
--     key = fresh attempt on the next sweep.
--
--   • last_payout_error — the last error string we saw, for operator
--     visibility. Cleared on success. Manual recovery = bump
--     payout_retry_count in the admin, next cron picks it up.

alter table jobs
  add column if not exists payout_retry_count integer not null default 0,
  add column if not exists last_payout_error text;

alter table referrals
  add column if not exists payout_retry_count integer not null default 0,
  add column if not exists last_payout_error text;

-- Partial index: operators filtering on "payouts that have retried"
create index if not exists idx_jobs_payout_retrying
  on jobs(payout_retry_count)
  where payout_retry_count > 0;

create index if not exists idx_referrals_payout_retrying
  on referrals(payout_retry_count)
  where payout_retry_count > 0;
