-- SPT-121 — On-demand cashout RPC + balance summary.
--
-- Two functions:
--
-- 1. electrician_payout_balance(p_electrician_id) → returns one row with
--    `available_now_pence`, `pending_held_pence`, `lifetime_paid_pence`.
--    Sums both job payouts (electrician_payout_pence) and referrer payouts
--    (referrals.payout_amount_pence) so the screen shows a single number.
--
-- 2. claim_eligible_payouts(p_electrician_id) → atomically claims every
--    eligible jobs/referrals row for the caller by setting a sentinel
--    `payout_at = now()` *only after* the edge function has actually fired
--    the Stripe transfer. The function only RETURNS the row ids + amounts
--    that are eligible NOW; the edge fn writes back the transfer id and
--    real `payout_at` on success. This shape keeps the SECURITY DEFINER
--    surface tight (read-only) and lets the edge fn handle Stripe.

-- ─────────────────────────────────────────────────────────────────────
-- Balance summary (read-only)
-- ─────────────────────────────────────────────────────────────────────

create or replace function public.electrician_payout_balance(
  p_electrician_id uuid
)
returns table (
  available_now_pence bigint,
  pending_held_pence bigint,
  lifetime_paid_pence bigint
)
language sql
security definer
set search_path = public
as $$
  with job_buckets as (
    select
      coalesce(sum(case
        when payout_eligible_at <= now() and payout_at is null
        then electrician_payout_pence end), 0)::bigint as available_pence,
      coalesce(sum(case
        when (payout_eligible_at is null or payout_eligible_at > now())
          and payout_at is null
          and paid_at is not null
        then electrician_payout_pence end), 0)::bigint as pending_pence,
      coalesce(sum(case
        when payout_at is not null
        then electrician_payout_pence end), 0)::bigint as lifetime_pence
    from jobs
    where electrician_id = p_electrician_id
      and electrician_payout_pence is not null
      and coalesce(invoice_status, '') <> 'refunded'
  ),
  referral_buckets as (
    select
      coalesce(sum(case
        when payout_eligible_at <= now() and payout_at is null
        then payout_amount_pence end), 0)::bigint as available_pence,
      coalesce(sum(case
        when (payout_eligible_at is null or payout_eligible_at > now())
          and payout_at is null
          and status = 'paid'
        then payout_amount_pence end), 0)::bigint as pending_pence,
      coalesce(sum(case
        when payout_at is not null
        then payout_amount_pence end), 0)::bigint as lifetime_pence
    from referrals
    where referrer_id = p_electrician_id
      and payout_amount_pence is not null
  )
  select
    (j.available_pence + r.available_pence) as available_now_pence,
    (j.pending_pence + r.pending_pence) as pending_held_pence,
    (j.lifetime_pence + r.lifetime_pence) as lifetime_paid_pence
  from job_buckets j, referral_buckets r;
$$;

revoke all on function public.electrician_payout_balance(uuid) from public;
grant execute on function public.electrician_payout_balance(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────────────
-- Eligible payout list (read-only)
-- Returns the rows the request-payout edge function should sweep into a
-- transfer for this electrician. Keeps logic out of the edge function.
-- ─────────────────────────────────────────────────────────────────────

create or replace function public.list_eligible_payouts(
  p_electrician_id uuid
)
returns table (
  source text,         -- 'job' | 'referral'
  row_id uuid,
  amount_pence bigint,
  retry_count integer
)
language sql
security definer
set search_path = public
as $$
  select 'job'::text as source,
         id as row_id,
         electrician_payout_pence::bigint as amount_pence,
         coalesce(payout_retry_count, 0) as retry_count
  from jobs
  where electrician_id = p_electrician_id
    and payout_eligible_at <= now()
    and payout_at is null
    and electrician_payout_pence is not null
    and electrician_payout_pence > 0
    and coalesce(invoice_status, '') <> 'refunded'
  union all
  select 'referral'::text as source,
         id as row_id,
         payout_amount_pence::bigint as amount_pence,
         coalesce(payout_retry_count, 0) as retry_count
  from referrals
  where referrer_id = p_electrician_id
    and payout_eligible_at <= now()
    and payout_at is null
    and status = 'paid'
    and payout_amount_pence is not null
    and payout_amount_pence > 0;
$$;

revoke all on function public.list_eligible_payouts(uuid) from public;
grant execute on function public.list_eligible_payouts(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────────────
-- Payout history (one row per Stripe transfer fired for this electrician)
-- Used by the PayoutsScreen history list.
-- ─────────────────────────────────────────────────────────────────────

create or replace function public.electrician_payout_history(
  p_electrician_id uuid,
  p_limit integer default 50
)
returns table (
  source text,
  row_id uuid,
  amount_pence bigint,
  paid_at timestamptz,
  stripe_transfer_id text
)
language sql
security definer
set search_path = public
as $$
  (select 'job'::text as source,
          id as row_id,
          electrician_payout_pence::bigint as amount_pence,
          payout_at as paid_at,
          payout_stripe_transfer_id as stripe_transfer_id
   from jobs
   where electrician_id = p_electrician_id
     and payout_at is not null)
  union all
  (select 'referral'::text as source,
          id as row_id,
          payout_amount_pence::bigint as amount_pence,
          payout_at as paid_at,
          payout_stripe_transfer_id as stripe_transfer_id
   from referrals
   where referrer_id = p_electrician_id
     and payout_at is not null)
  order by paid_at desc nulls last
  limit p_limit;
$$;

revoke all on function public.electrician_payout_history(uuid, integer) from public;
grant execute on function public.electrician_payout_history(uuid, integer) to authenticated;
