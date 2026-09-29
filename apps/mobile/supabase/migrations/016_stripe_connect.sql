-- SPT-79 — Stripe Custom Connect (eBay-style holding model).
--
-- Platform holds customer payments on its own balance. Electricians are paid
-- out net of platform commission + referrer fee via Stripe Transfers on our
-- schedule (default T+3 days). Electricians never see Stripe directly — bank
-- details + personal details are captured in-app and pushed to a Custom
-- Connect account we create on their behalf.
--
-- Monetary amounts in new columns are stored in pence (integer) to avoid
-- floating-point drift at settlement. Existing amount columns are left alone
-- in this migration.

-- ─────────────────────────────────────────────────────────────────────────
-- electricians — Connect account + bank details
-- ─────────────────────────────────────────────────────────────────────────

alter table electricians
  add column if not exists stripe_account_id text unique,
  add column if not exists stripe_charges_enabled boolean not null default false,
  add column if not exists stripe_payouts_enabled boolean not null default false,
  add column if not exists stripe_requirements_due text[] not null default '{}',
  add column if not exists stripe_services_agreement_accepted_at timestamptz,
  add column if not exists stripe_services_agreement_ip text,
  add column if not exists bank_last4 text,
  add column if not exists bank_sort_code_last2 text;

create index if not exists idx_electricians_stripe_account_id
  on electricians(stripe_account_id);

-- ─────────────────────────────────────────────────────────────────────────
-- jobs — payment intent tracking + settlement breakdown + payout scheduling
-- ─────────────────────────────────────────────────────────────────────────

alter table jobs
  add column if not exists stripe_payment_intent_id text,
  add column if not exists stripe_checkout_session_id text,
  add column if not exists invoice_total_pence integer,
  add column if not exists platform_fee_pence integer,
  add column if not exists referrer_fee_pence integer,
  add column if not exists electrician_payout_pence integer,
  add column if not exists paid_at timestamptz,
  add column if not exists payout_eligible_at timestamptz,
  add column if not exists payout_at timestamptz,
  add column if not exists payout_stripe_transfer_id text,
  add column if not exists refunded_at timestamptz;

create index if not exists idx_jobs_stripe_payment_intent_id
  on jobs(stripe_payment_intent_id);
create index if not exists idx_jobs_stripe_checkout_session_id
  on jobs(stripe_checkout_session_id);
create index if not exists idx_jobs_payout_eligible
  on jobs(payout_eligible_at)
  where payout_at is null and paid_at is not null;

-- ─────────────────────────────────────────────────────────────────────────
-- referrals — Stripe transfer tracking for referrer payouts
-- ─────────────────────────────────────────────────────────────────────────

alter table referrals
  add column if not exists payout_amount_pence integer,
  add column if not exists payout_eligible_at timestamptz,
  add column if not exists payout_at timestamptz,
  add column if not exists payout_stripe_transfer_id text;

create index if not exists idx_referrals_payout_eligible
  on referrals(payout_eligible_at)
  where payout_at is null and status = 'active';

-- ─────────────────────────────────────────────────────────────────────────
-- RLS — electricians already have their own-row policies; these new columns
-- inherit that. Stripe-sensitive columns (account id, requirements) stay
-- readable to the owner only, which matches existing behaviour.
-- ─────────────────────────────────────────────────────────────────────────
