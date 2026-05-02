-- SPT-154 / SPT-155 — Accounting integrations storage.
--
-- One row per (electrician, provider). Provider strings: 'freeagent',
-- 'xero', 'quickbooks', etc. SPT-154 ships FreeAgent first; the table
-- shape is deliberately provider-agnostic so Xero / QuickBooks reuse
-- the same schema (per the SPT-155 architecture note).
--
-- Tokens (access + refresh) are persisted server-side. RLS lets the
-- electrician see / disconnect their own integration; only the
-- service-role edge functions ever read the raw tokens to call the
-- third-party API.
--
-- `account_id` holds the provider's account identifier (FreeAgent
-- returns this on first authenticate; needed for some endpoints).
-- `metadata` is provider-specific scratch (e.g. FreeAgent permission
-- level, sandbox vs production flag).
--
-- jobs.external_ids is a jsonb sidecar keyed by provider so we can
-- record the remote invoice / bill IDs per provider for idempotency
-- without adding columns per integration. Shape:
--   { "freeagent": { "invoice_id": "...", "fee_bill_id": "...",
--                    "referrer_bill_id": "...", "credit_note_id": "..." } }

create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  electrician_id uuid not null references public.electricians(id) on delete cascade,
  provider text not null check (provider in ('freeagent', 'xero', 'quickbooks', 'wave')),
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  account_id text,
  status text not null default 'connected'
    check (status in ('connected', 'broken', 'disconnected')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (electrician_id, provider)
);

create index if not exists integrations_electrician_idx
  on public.integrations (electrician_id);

create index if not exists integrations_provider_status_idx
  on public.integrations (provider, status)
  where status = 'connected';

alter table public.integrations enable row level security;

-- Electrician can read / update / delete their own integration row.
-- INSERT is service-role only — token rows are minted by the OAuth
-- callback edge function, never directly by the client.
create policy "integrations_select_own"
  on public.integrations for select
  using (electrician_id = auth.uid());

create policy "integrations_update_own"
  on public.integrations for update
  using (electrician_id = auth.uid())
  with check (electrician_id = auth.uid());

create policy "integrations_delete_own"
  on public.integrations for delete
  using (electrician_id = auth.uid());

-- Auto-bump updated_at on any change.
create or replace function public.tg_integrations_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_integrations_touch_updated_at on public.integrations;
create trigger trg_integrations_touch_updated_at
  before update on public.integrations
  for each row execute function public.tg_integrations_touch_updated_at();

-- jobs.external_ids — per-provider remote-record IDs for idempotency.
alter table public.jobs
  add column if not exists external_ids jsonb not null default '{}'::jsonb;
