-- 090_retire_vestigial_customers.sql — WEB-259
--
-- Retire the vestigial `customers` table and the `customer_id` columns.
--
-- Background
-- ---------
-- `contacts` (WEB-248) is the single source of truth for customers. The old
-- `customers` table + customer-side auth login (migrations 011 / 012) is unused:
-- customer self-quote is now anonymous / web-only (SPT-459), so no customer ever
-- gets an auth-users row. That makes `jobs.customer_id` (FK -> customers) and, if
-- it exists, `documents.customer_id` vestigial. The task states the `customers`
-- table is empty (0 rows).
--
-- Web app dependency check (WEB-259, this repo): NONE. Grep found zero reads or
-- writes of `customer_id` or the `customers` table anywhere in ~/sitepilot. All
-- customer UI reads `contacts`; `documents` is accessed only via `electrician_id`.
--
-- ============================================================================
-- ⚠️  DO NOT APPLY TO PROD UNTIL `delete-account` IS UPDATED + REDEPLOYED.  ⚠️
--
-- The `delete-account` edge function (…/sitepilot-mobile/supabase/functions/
-- delete-account/index.ts) still references BOTH objects this migration drops:
--
--     await supabase.from('jobs').delete().eq('customer_id', userId);   // ~line 63
--     await supabase.from('customers').delete().eq('id', userId);        // ~line 70
--
-- Those two lines are legacy no-ops (customers have no auth rows) and the calls
-- do not check `.error`, so the swallowed error means account deletion would
-- most likely still succeed after the drop — but relying on a silently-ignored
-- error on a launch-critical GDPR path is fragile. FIX FIRST: delete those two
-- lines and redeploy `delete-account`, THEN apply this migration. That edge
-- function lives in the mobile repo and is out of scope for this branch — it is
-- flagged here, not changed.
-- ============================================================================
--
-- DEPLOY NOTES
--   • Provisional number 090. The canonical migration sequence lives in the
--     mobile repo (…/sitepilot-mobile/supabase/migrations — through 059, with
--     052–058 + others owned by in-flight branches; prod also carries untracked
--     migrations). Renumber to the next free slot when folding in. Do NOT apply
--     until the sequence + the delete-account fix above are reconciled.
--   • Destructive + effectively irreversible (drops columns + a table). Verify
--     `select count(*) from public.customers;` is 0 and
--     `select count(*) from public.jobs where customer_id is not null;` is 0
--     before applying.
--
-- Idempotent (IF EXISTS guards) and ordered so the column/table drops do not
-- fail on dependent policies, indexes, or the foreign key.

begin;

-- 1. Drop the RLS policies that reference jobs.customer_id — otherwise dropping
--    the column fails with a "cannot drop ... other objects depend on it" error.
drop policy if exists "Customers can view their jobs" on public.jobs;

do $$
begin
  if to_regclass('public.messages') is not null then
    execute 'drop policy if exists "Customers can view messages on their jobs" on public.messages';
    execute 'drop policy if exists "Customers can send messages on their jobs" on public.messages';
  end if;
end $$;

-- 2. Drop the customer-lookup index on jobs.
drop index if exists public.idx_jobs_customer_id;

-- 3. Drop jobs.customer_id (also removes its FK -> customers).
alter table public.jobs drop column if exists customer_id;

-- 4. Drop documents.customer_id if present. It is NOT in the tracked migrations
--    (the `documents` table came from an untracked prod migration), so this is
--    guarded to be a no-op when the column was never added. If this fails on an
--    unknown dependent object, investigate before forcing.
do $$
begin
  if to_regclass('public.documents') is not null then
    execute 'alter table public.documents drop column if exists customer_id';
  end if;
end $$;

-- 5. Drop the customers table. Its own policies (011 / 012) drop with it; the
--    only FK into it (jobs.customer_id) was removed in step 3.
drop table if exists public.customers;

commit;
