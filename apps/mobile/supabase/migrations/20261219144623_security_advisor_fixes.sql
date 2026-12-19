-- Security advisor fixes (19 Dec 2026).
--
-- SECURITY DEFINER functions run as their owner and skip RLS, and Postgres
-- grants EXECUTE on every new function to PUBLIC, so the anon key could call
-- all of them. Each one below is limited to the callers it actually has
-- (checked against the web app, the phone app and the edge functions).
--
-- Left alone on purpose:
--   * account_root / account_member_can / is_account_admin / is_project_member:
--     RLS policies written for the PUBLIC role call them, so anon needs EXECUTE
--     or anon queries on jobs/projects would error.
--   * create_guest_job, append_job_event, area_price_estimate: guest flows.
--   * branch_board, branch_set_order_status, check_signup_pass, schedule_feed:
--     public pages gated by a secret token checked inside the function.
--   * share_marketplace_contact and the ai_training_public / share_marketplace
--     views: deliberate public projections of opted-in data.

-- 1. claim_referral moves a job to another electrician. Only the
--    send-referral and claim-invite edge functions (service role) call it.
create or replace function public.claim_referral(
  p_job_id uuid,
  p_referrer_id uuid,
  p_referee_id uuid,
  p_referee_email text,
  p_commission_rate numeric,
  p_note text default null::text
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_referral_id uuid;
begin
  if coalesce(auth.role(), 'service_role') <> 'service_role' then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  -- Authorise the one legitimate owner transfer (Everyone-Earns referral).
  perform set_config('app.job_owner_change_authorized', 'on', true);

  insert into public.referrals (
    job_id, referrer_id, referee_email, referee_id, status,
    referrer_commission_rate, note, claimed_at
  ) values (
    p_job_id, p_referrer_id, p_referee_email, p_referee_id, 'active',
    p_commission_rate, p_note, now()
  )
  returning id into v_referral_id;

  update public.jobs
     set electrician_id = p_referee_id,
         referred_by    = p_referrer_id
   where id = p_job_id;

  return v_referral_id;
end;
$function$;

revoke all on function public.claim_referral(uuid, uuid, uuid, text, numeric, text) from public, anon, authenticated;
grant execute on function public.claim_referral(uuid, uuid, uuid, text, numeric, text) to service_role;

-- 2. Payout read functions: callers may only read their own payouts
--    (web + phone pass the signed-in user's id; request-payout passes the
--    JWT's user id). Anyone else gets zeros / no rows.
create or replace function public.electrician_payout_balance(p_electrician_id uuid)
returns table(available_now_pence bigint, pending_held_pence bigint, lifetime_paid_pence bigint)
language sql
security definer
set search_path to 'public'
as $function$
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
      and (p_electrician_id = auth.uid() or coalesce(auth.role(), 'service_role') = 'service_role')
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
      and (p_electrician_id = auth.uid() or coalesce(auth.role(), 'service_role') = 'service_role')
  )
  select
    (j.available_pence + r.available_pence) as available_now_pence,
    (j.pending_pence + r.pending_pence) as pending_held_pence,
    (j.lifetime_pence + r.lifetime_pence) as lifetime_paid_pence
  from job_buckets j, referral_buckets r;
$function$;

create or replace function public.electrician_payout_history(p_electrician_id uuid, p_limit integer default 50)
returns table(source text, row_id uuid, amount_pence bigint, paid_at timestamp with time zone, stripe_transfer_id text)
language sql
security definer
set search_path to 'public'
as $function$
  (select 'job'::text as source,
          id as row_id,
          electrician_payout_pence::bigint as amount_pence,
          payout_at as paid_at,
          payout_stripe_transfer_id as stripe_transfer_id
   from jobs
   where electrician_id = p_electrician_id
     and payout_at is not null
     and (p_electrician_id = auth.uid() or coalesce(auth.role(), 'service_role') = 'service_role'))
  union all
  (select 'referral'::text as source,
          id as row_id,
          payout_amount_pence::bigint as amount_pence,
          payout_at as paid_at,
          payout_stripe_transfer_id as stripe_transfer_id
   from referrals
   where referrer_id = p_electrician_id
     and payout_at is not null
     and (p_electrician_id = auth.uid() or coalesce(auth.role(), 'service_role') = 'service_role'))
  order by paid_at desc nulls last
  limit p_limit;
$function$;

create or replace function public.list_eligible_payouts(p_electrician_id uuid)
returns table(source text, row_id uuid, amount_pence bigint, retry_count integer)
language sql
security definer
set search_path to 'public'
as $function$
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
    and (p_electrician_id = auth.uid() or coalesce(auth.role(), 'service_role') = 'service_role')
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
    and payout_amount_pence > 0
    and (p_electrician_id = auth.uid() or coalesce(auth.role(), 'service_role') = 'service_role');
$function$;

-- 3. set_job_coords: the customer booking flows call it with the anon key
--    straight after creating the job, so a job stays open to it for its
--    first hour; after that only its electrician, assignee or account admin
--    (or the service role) can move it.
create or replace function public.set_job_coords(p_job_id uuid, p_lat numeric, p_lng numeric, p_verified boolean)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if not coalesce(
    coalesce(auth.role(), 'service_role') = 'service_role'
    or exists (
      select 1 from public.jobs j
      where j.id = p_job_id
        and (
          j.created_at > now() - interval '1 hour'
          or j.electrician_id = auth.uid()
          or j.assigned_to = auth.uid()
          or (public.is_account_admin(auth.uid())
              and public.account_root(j.electrician_id) = public.account_root(auth.uid()))
        )
    ),
    false
  ) then
    raise exception 'not authorized to set coordinates on this job' using errcode = '42501';
  end if;

  update jobs
  set
    customer_lat = coalesce(p_lat, customer_lat),
    customer_lng = coalesce(p_lng, customer_lng),
    customer_address_verified = coalesce(p_verified, customer_address_verified)
  where id = p_job_id;
end;
$function$;

-- 4. Internal-only helpers (called by triggers / edge functions with the
--    service role, never by the apps).
revoke all on function public.find_or_create_contact(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.find_or_create_contact(uuid, text, text, text, text) to service_role;

alter function public.check_and_consume_rate_limit(text, text, integer, integer) set search_path = public, pg_temp;
revoke all on function public.check_and_consume_rate_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_and_consume_rate_limit(text, text, integer, integer) to service_role;

-- 5. Trigger functions. Triggers don't check EXECUTE when they fire, so
--    this only stops them being reachable over the API.
revoke all on function public.enqueue_webhook_deliveries() from public, anon, authenticated;
revoke all on function public.ensure_job_contact() from public, anon, authenticated;
revoke all on function public.guard_job_mutation() from public, anon, authenticated;
revoke all on function public.sync_contact_to_jobs() from public, anon, authenticated;
revoke all on function public.web258_reverse_invoices() from public, anon, authenticated;
revoke all on function public.web258_reverse_payments() from public, anon, authenticated;
revoke all on function public.web258_reverse_quotes() from public, anon, authenticated;
revoke all on function public.web258_sync_from_jobs() from public, anon, authenticated;

-- 6. Signed-in-only RPCs (each checks auth.uid() inside): no anon access.
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.account_staff_avatars()',
    'public.assign_job(uuid, uuid)',
    'public.claim_staff_invite()',
    'public.create_contact(text, text, text, text, text)',
    'public.list_account_staff()',
    'public.merge_contacts(uuid, uuid)',
    'public.notify_job(uuid, text, text)',
    'public.notify_project(uuid, text, text)',
    'public.notify_user(uuid, text, uuid, text)',
    'public.remove_staff(uuid)',
    'public.rotate_calendar_token()',
    'public.set_staff_permission(uuid, text, boolean)',
    'public.set_staff_role(uuid, text)',
    'public.set_work_status(uuid, text)',
    'public.staff_invite_for_me()',
    'public.update_contact(uuid, text, text, text, text, text)',
    'public.web258_write_quote(uuid, text, jsonb)',
    'public.electrician_payout_balance(uuid)',
    'public.electrician_payout_history(uuid, integer)',
    'public.list_eligible_payouts(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;

-- 7. Pin search_path on the remaining functions that had none.
alter function public.branch_orders_contact() set search_path = public, pg_temp;
alter function public.branch_orders_guard() set search_path = public, pg_temp;
alter function public.cleanup_rate_limit_events(integer) set search_path = public, pg_temp;
alter function public.enforce_quote_cap() set search_path = public, pg_temp;
alter function public.generate_slug(text) set search_path = public, pg_temp;
alter function public.tg_integrations_touch_updated_at() set search_path = public, pg_temp;
alter function public.web258_touch_updated_at() set search_path = public, pg_temp;
