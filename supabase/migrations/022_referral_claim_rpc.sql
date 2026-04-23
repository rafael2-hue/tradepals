-- SPT-91 — atomic referral claim.
--
-- Prior to this, send-referral (match path) and claim-invite (invite path)
-- did two separate writes: INSERT into referrals, then UPDATE jobs. If the
-- second write failed / was interrupted, the referrals row landed but
-- jobs.electrician_id stayed pointing at the original owner — so the
-- referred job kept showing up on the old owner's Jobs list and in their
-- ReferJob picker. This RPC bundles both writes into a single transaction
-- so either both land or neither does.

create or replace function public.claim_referral(
  p_job_id uuid,
  p_referrer_id uuid,
  p_referee_id uuid,
  p_referee_email text,
  p_commission_rate numeric,
  p_note text default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_referral_id uuid;
begin
  insert into public.referrals (
    job_id,
    referrer_id,
    referee_email,
    referee_id,
    status,
    referrer_commission_rate,
    note,
    claimed_at
  ) values (
    p_job_id,
    p_referrer_id,
    p_referee_email,
    p_referee_id,
    'active',
    p_commission_rate,
    p_note,
    now()
  )
  returning id into v_referral_id;

  update public.jobs
     set electrician_id = p_referee_id,
         referred_by    = p_referrer_id
   where id = p_job_id;

  return v_referral_id;
end;
$$;

grant execute on function public.claim_referral(uuid, uuid, uuid, text, numeric, text) to service_role;
