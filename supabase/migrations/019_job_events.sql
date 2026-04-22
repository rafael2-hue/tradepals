-- SPT-86 — job_events: append-only lifecycle timeline for every job.
--
-- One row per significant event (lead created, quote sent, invoice sent,
-- payment authorised, payout sent, refund initiated, etc.). Rendered as a
-- Stripe-style timeline on JobDetailScreen and used as the source of truth
-- for "what the system did on the electrician's behalf".
--
-- Event writes happen from:
--   • stripe-webhook (payment lifecycle)
--   • issue-payouts (payout transfers)
--   • send-invoice (invoice dispatched)
--   • capture-payment (commission split recorded)
--   • claim-invite (referral claimed)
--   • client-side on quote creation, certificate linking, manual status changes
--
-- Append-only on purpose — no updates, no deletes (except cascade on job delete).
-- If an event is "wrong", write a corrective event, don't mutate the past.

create table if not exists job_events (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id) on delete cascade,
  -- Machine-readable event kind. Clients match on this to pick an icon +
  -- semantic colour. Unknown kinds render with a neutral fallback.
  type text not null check (type in (
    'lead_created',
    'quote_sent',
    'quote_accepted',
    'invoice_sent',
    'payment_started',
    'payment_succeeded',
    'payment_failed',
    'payout_held',
    'payout_sent',
    'referrer_payout_sent',
    'refund_initiated',
    'refund_reversed',
    'certificate_linked',
    'job_completed',
    'referral_claimed',
    'referral_sent'
  )),
  -- Short bold line shown in the UI. Can be a humanised default for the type
  -- or overridden with specific copy ("Sent to john@example.com").
  title text not null,
  -- Optional supporting body line ("Paid via Apple Pay • £792.50").
  body text,
  -- Structured data. Keep PII-free when possible; reserved keys we consume:
  --   stripe_transfer_id, stripe_payment_intent, stripe_charge_id,
  --   amount_pence, channel (email|sms|push), referrer_id, referee_id,
  --   certificate_id, certificate_type
  metadata jsonb not null default '{}'::jsonb,
  -- When the event actually happened (not when we wrote the row). Webhook
  -- handlers pass the provider timestamp here so backfills / replays don't
  -- distort the timeline.
  occurred_at timestamptz not null default now(),
  -- Who/what triggered the event. 'system' for webhooks + cron, or an
  -- electrician uuid for manual actions. Nullable because some early
  -- backfill events have no known actor.
  created_by uuid references electricians(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_job_events_job_id on job_events(job_id);
create index if not exists idx_job_events_occurred_at on job_events(occurred_at desc);
create index if not exists idx_job_events_type on job_events(type);

alter table job_events enable row level security;

-- Electrician currently assigned to the job can read its events.
create policy "Electrician reads events for their jobs"
  on job_events for select
  using (
    job_id in (select id from jobs where electrician_id = auth.uid())
  );

-- Referrer of the job can also read its events (so they can follow the lead
-- after passing it).
create policy "Referrer reads events for jobs they passed"
  on job_events for select
  using (
    job_id in (
      select job_id from referrals where referrer_id = auth.uid()
    )
  );

-- Inserts are done by service-role only (edge functions + cron). Clients
-- don't write events directly — they call an edge function which writes.
-- No policy for insert = authenticated users can't insert, service-role
-- bypasses RLS anyway.

-- ─────────────────────────────────────────────────────────────────────────
-- Backfill — seed a 'lead_created' event for every existing job so the
-- timeline isn't empty on first load. Idempotent.
-- ─────────────────────────────────────────────────────────────────────────

insert into job_events (job_id, type, title, occurred_at, created_at)
select
  j.id,
  'lead_created',
  case
    when j.customer_name is not null and length(j.customer_name) > 0
      then 'Lead created · ' || j.customer_name
    else 'Lead created'
  end,
  coalesce(j.created_at, now()),
  coalesce(j.created_at, now())
from jobs j
where not exists (
  select 1 from job_events e
  where e.job_id = j.id and e.type = 'lead_created'
);
