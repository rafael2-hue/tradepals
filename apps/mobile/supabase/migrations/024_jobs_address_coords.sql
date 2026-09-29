-- SPT-120 — verified address coords on jobs.
--
-- The customer-side quote flow now uses an address-autocomplete picker
-- (AddressAutocomplete component, backed by Nominatim search). When the
-- customer taps a suggestion, we capture the lat/lng and a verified
-- flag. Persisting them on the jobs row means JobDetail's location
-- map renders instantly from stored coords instead of having to
-- re-geocode the free-text address every time the page opens — and the
-- placeholder branch (geocoder couldn't resolve) becomes a rare edge
-- case rather than the norm.
--
-- All three columns are nullable / default false so legacy rows keep
-- working unchanged. The runtime-geocode fallback in
-- LocationMapCard handles unverified rows transparently.

alter table jobs
  add column if not exists customer_lat numeric,
  add column if not exists customer_lng numeric,
  add column if not exists customer_address_verified boolean not null default false;

-- Defensive index — JobDetail loads one job at a time so the existing
-- pk lookup is enough today, but adding a partial index on verified
-- rows keeps "show me all jobs with pinned locations" cheap if we
-- ever want a heatmap of work done in the area.
create index if not exists idx_jobs_customer_address_verified
  on jobs(customer_address_verified)
  where customer_address_verified = true;

-- ─────────────────────────────────────────────────────────────────────
-- set_job_coords RPC — same anonymous-callable pattern as
-- create_guest_job. The customer quote flow runs as anon (no session),
-- and the job has just been minted by create_guest_job, so we can't
-- piggy-back on RLS-based updates. SECURITY DEFINER lets us write the
-- coords from the client without granting a broader UPDATE policy.
--
-- The function is idempotent and won't overwrite verified coords with
-- nulls — passing any null leaves the existing column value intact.
-- ─────────────────────────────────────────────────────────────────────

create or replace function public.set_job_coords(
  p_job_id uuid,
  p_lat numeric,
  p_lng numeric,
  p_verified boolean
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update jobs
  set
    customer_lat = coalesce(p_lat, customer_lat),
    customer_lng = coalesce(p_lng, customer_lng),
    customer_address_verified = coalesce(p_verified, customer_address_verified)
  where id = p_job_id;
end;
$$;

grant execute on function public.set_job_coords(uuid, numeric, numeric, boolean) to anon, authenticated;
