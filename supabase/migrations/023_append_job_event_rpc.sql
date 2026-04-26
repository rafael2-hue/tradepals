-- SPT-116 — append_job_event RPC.
--
-- Migration 019 deliberately gave job_events no INSERT policy because
-- service-role webhooks/cron own the timeline. But the actual "Invoice
-- sent" moment is a client action (the electrician taps Send in
-- JobDetailScreen → lib/storage.ts:sendJobInvoice). Without an RLS
-- bypass, every invoice_sent insert silently failed and JobDetail's
-- Activity section showed "No activity yet" even after dispatch.
--
-- This RPC matches the SPT-91 pattern (claim_referral): SECURITY DEFINER,
-- caller-identity check, narrow signature. The function:
--   • verifies the caller is the current electrician on the job
--   • inserts the event row with created_by = auth.uid()
--   • returns the new event id
--
-- Same RPC can be used for any other client-side event we add later
-- (certificate_linked, manual job_completed, etc.) without granting a
-- broader INSERT policy.

create or replace function public.append_job_event(
  p_job_id uuid,
  p_type text,
  p_title text,
  p_body text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_occurred_at timestamptz default now()
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_job_owner uuid;
  v_event_id uuid;
begin
  select electrician_id into v_job_owner
  from jobs
  where id = p_job_id;

  if v_job_owner is null then
    raise exception 'Job not found' using errcode = 'P0002';
  end if;

  if v_job_owner <> auth.uid() then
    raise exception 'Not authorised to append events for this job'
      using errcode = '42501';
  end if;

  insert into job_events (job_id, type, title, body, metadata, occurred_at, created_by)
  values (p_job_id, p_type, p_title, p_body, p_metadata, p_occurred_at, auth.uid())
  returning id into v_event_id;

  return v_event_id;
end;
$$;

grant execute on function public.append_job_event(
  uuid, text, text, text, jsonb, timestamptz
) to authenticated;
