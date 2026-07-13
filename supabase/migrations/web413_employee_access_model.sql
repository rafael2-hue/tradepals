-- WEB-413 — Employee access model
--
-- The employee model (Inbox · Schedule · Tools · Documents; money hidden) is
-- expressed through per-employee capability grants on `electricians.permissions`.
-- WEB-413 splits the old coarse set so Tools access is independent of quote and
-- invoice/money access. Two NEW capability keys are introduced:
--
--   • create_quotes    — build/send quotes (Quote tool + Quotes)   [owner-only default]
--   • use_certificates — the Certificates tool + tab               [ON by default]
--
-- This migration is ADDITIVE and safe to apply to the shared prod DB: it only
-- widens the allow-list `set_staff_permission()` accepts (so the two new toggles
-- persist) and adds a read-only helper. It changes NO existing policy, so the
-- mobile app and existing grants are unaffected.
--
-- Enforcement lives in three layers (see the ticket):
--   1. Nav / route gating           — src/lib/nav.ts + requireTabAccess
--   2. Server actions + data layer  — src/lib/jobs.ts strips a job's value from the
--                                      READ for money-blind staff (never fetched);
--                                      quote/invoice/money server actions assert the
--                                      capability before doing anything.
--   3. Database (this file + existing guards):
--        • `set_staff_permission()` — below: validates the capability keys.
--        • `guard_job_mutation()`   — ALREADY blocks a non-owner/admin assignee from
--          writing a job's invoice_amount / payment_status / invoice_status /
--          amount_held (the money-WRITE boundary). Left unchanged.

-- ── Extend the capability allow-list with the two new keys ───────────────────
create or replace function public.set_staff_permission(p_staff_id uuid, p_key text, p_value boolean)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_target public.electricians;
  v_allowed text[] := array[
    'view_financials','view_payouts','pass_leads','train_ai',
    'invoice_branding','bank_details','accounting','cert_templates',
    -- WEB-413 — new fine-grained keys.
    'create_quotes','use_certificates'
  ];
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not public.is_account_admin(v_uid) then
    raise exception 'only an account admin can change staff permissions' using errcode = '42501';
  end if;
  if not (p_key = any(v_allowed)) then
    raise exception 'unknown permission key: %', p_key using errcode = '22023';
  end if;

  select * into v_target from public.electricians where id = p_staff_id;
  if not found then
    raise exception 'staff member not found' using errcode = 'P0002';
  end if;
  if public.account_root(v_target.id) is distinct from public.account_root(v_uid) then
    raise exception 'staff member is not in your account' using errcode = '42501';
  end if;
  if v_target.account_role <> 'employee' then
    raise exception 'permissions only apply to employees' using errcode = '22023';
  end if;

  update public.electricians
     set permissions = jsonb_set(coalesce(permissions, '{}'::jsonb), array[p_key], to_jsonb(p_value), true)
   where id = p_staff_id
   returning permissions into v_target.permissions;

  return v_target.permissions;
end;
$function$;

-- ── Reusable capability check (mirrors the app's canCapability) ──────────────
-- Owner/admin always true; an employee is true only where explicitly granted OR
-- where the capability is ON in the default Employee bundle (currently just
-- `use_certificates`). Available for RLS/RPC hardening; nothing depends on it yet.
create or replace function public.account_member_can(p_uid uuid, p_key text)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
  select case
    when public.is_account_admin(p_uid) then true
    when (e.permissions -> p_key) is not null then coalesce((e.permissions ->> p_key)::boolean, false)
    -- Bundle defaults for keys the employee has never had toggled.
    when p_key = 'use_certificates' then true
    else false
  end
  from public.electricians e
  where e.id = p_uid;
$function$;

grant execute on function public.account_member_can(uuid, text) to authenticated;
