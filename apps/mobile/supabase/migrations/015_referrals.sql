-- SPT-41 — Everyone Earns referral mechanism.
--
-- Lets an electrician pass a lead to another electrician by email. If the
-- target email matches an existing electrician account the job is reassigned
-- instantly; if not, a pending_invites row is created and a magic-link email
-- invites the target to sign up. On signup the lead automatically attaches.
--
-- When the customer pays the invoice on a referred job, the existing platform
-- commission still applies first, then a referrer cut (default 10%) is
-- recorded as a ledger entry against the original electrician.

-- ─────────────────────────────────────────────────────────────────────────
-- referrals — the source of truth for a passed lead + payout ledger
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists referrals (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id) on delete cascade,
  referrer_id uuid not null references electricians(id) on delete cascade,
  referee_email text not null,
  referee_id uuid references electricians(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','active','paid','cancelled')),
  referrer_commission_rate numeric not null default 0.10,
  note text,
  payout_amount numeric,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  completed_at timestamptz
);

create index if not exists idx_referrals_job_id on referrals(job_id);
create index if not exists idx_referrals_referrer_id on referrals(referrer_id);
create index if not exists idx_referrals_referee_id on referrals(referee_id);
create index if not exists idx_referrals_referee_email on referrals(lower(referee_email));
create index if not exists idx_referrals_status on referrals(status);

alter table referrals enable row level security;

-- Referrer can see their own referrals (for their ledger + earnings view)
create policy "Electrician can view their outgoing referrals"
  on referrals for select
  using (referrer_id = auth.uid());

-- Referee can see referrals assigned to them (for the "referred to you" context)
create policy "Electrician can view their incoming referrals"
  on referrals for select
  using (referee_id = auth.uid());

-- Only the referrer can insert a referral
create policy "Electrician can create referrals they own"
  on referrals for insert
  with check (referrer_id = auth.uid());

-- Referrer can cancel (update status); referee can update too (accept flow)
create policy "Electrician can update referrals they're part of"
  on referrals for update
  using (referrer_id = auth.uid() or referee_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────
-- pending_invites — used when referee email has no QuotePilot account yet.
-- On signup, a hook claims the invite: the job reassigns, a referrals row is
-- created, and the invite is marked claimed.
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists pending_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  job_id uuid not null references jobs(id) on delete cascade,
  referrer_id uuid not null references electricians(id) on delete cascade,
  referrer_commission_rate numeric not null default 0.10,
  note text,
  invite_token text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  claimed_at timestamptz
);

create unique index if not exists idx_pending_invites_email_job
  on pending_invites(lower(email), job_id)
  where claimed_at is null;

create index if not exists idx_pending_invites_token on pending_invites(invite_token);
create index if not exists idx_pending_invites_email on pending_invites(lower(email));

alter table pending_invites enable row level security;

-- Referrer can view their own pending invites
create policy "Electrician can view their pending invites"
  on pending_invites for select
  using (referrer_id = auth.uid());

-- Referrer can cancel their own pending invites
create policy "Electrician can cancel their pending invites"
  on pending_invites for update
  using (referrer_id = auth.uid());

-- Server-side only for inserts + claim (handled via edge functions / service
-- role); no client-side insert policy by design. Anonymous claim uses the
-- unique invite_token as an unguessable capability.

-- ─────────────────────────────────────────────────────────────────────────
-- jobs.referred_by — convenience pointer for payout splitting at capture time
-- ─────────────────────────────────────────────────────────────────────────

alter table jobs
  add column if not exists referred_by uuid references electricians(id) on delete set null;

create index if not exists idx_jobs_referred_by on jobs(referred_by);

-- ─────────────────────────────────────────────────────────────────────────
-- Referee sees the reassigned job via existing jobs RLS — jobs.electrician_id
-- is updated to the referee on accept / claim, so the standard policy
-- "Electrician can view their own jobs" already covers it. The referrer
-- keeps read access via the referrals table (join on referrals.job_id).
-- ─────────────────────────────────────────────────────────────────────────

create policy "Referrer can view referred jobs"
  on jobs for select
  using (
    referred_by = auth.uid()
    or exists (
      select 1 from referrals r
      where r.job_id = jobs.id and r.referrer_id = auth.uid()
    )
  );
