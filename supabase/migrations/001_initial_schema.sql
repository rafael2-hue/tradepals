-- QuotePilot Database Schema
-- Run this in the Supabase SQL Editor

-- Electricians (extends Supabase auth.users)
create table electricians (
  id uuid primary key references auth.users(id) on delete cascade,
  business_name text not null,
  contact_name text not null,
  phone text,
  email text not null,
  slug text unique not null,
  logo_url text,
  service_area text,
  created_at timestamptz default now()
);

-- AI Training Data (per electrician)
create table ai_training (
  id uuid primary key default gen_random_uuid(),
  electrician_id uuid unique references electricians(id) on delete cascade,
  hourly_rate numeric,
  callout_fee numeric,
  services jsonb not null default '[]',
  custom_instructions text,
  updated_at timestamptz default now()
);

-- Jobs (quotes + deposit holds + completions)
create table jobs (
  id uuid primary key default gen_random_uuid(),
  electrician_id uuid not null references electricians(id) on delete cascade,
  customer_name text,
  customer_phone text,
  customer_email text,
  source text not null check (source in ('live', 'manual')),
  quote jsonb not null,
  equipment jsonb default '[]',
  conversation jsonb default '[]',
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'held', 'captured', 'released', 'refunded')),
  payment_intent_id text,
  amount_held numeric,
  urgency text check (urgency in ('routine', 'soon', 'urgent')),
  created_at timestamptz default now(),
  completed_at timestamptz
);

-- Push tokens for notifications
create table push_tokens (
  id uuid primary key default gen_random_uuid(),
  electrician_id uuid not null references electricians(id) on delete cascade,
  expo_push_token text not null,
  platform text,
  created_at timestamptz default now(),
  unique(electrician_id, expo_push_token)
);

-- Indexes
create index idx_jobs_electrician on jobs(electrician_id);
create index idx_jobs_payment_status on jobs(payment_status);
create index idx_jobs_created_at on jobs(created_at desc);
create index idx_push_tokens_electrician on push_tokens(electrician_id);

-- Row Level Security
alter table electricians enable row level security;
alter table ai_training enable row level security;
alter table jobs enable row level security;
alter table push_tokens enable row level security;

-- Electricians: users can only access their own profile
create policy "Users can view own profile"
  on electricians for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on electricians for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on electricians for insert
  with check (auth.uid() = id);

-- AI Training: users can only access their own training data
create policy "Users can view own training"
  on ai_training for select
  using (electrician_id = auth.uid());

create policy "Users can upsert own training"
  on ai_training for insert
  with check (electrician_id = auth.uid());

create policy "Users can update own training"
  on ai_training for update
  using (electrician_id = auth.uid());

-- Jobs: users can only access their own jobs
create policy "Users can view own jobs"
  on jobs for select
  using (electrician_id = auth.uid());

create policy "Users can insert own jobs"
  on jobs for insert
  with check (electrician_id = auth.uid());

create policy "Users can update own jobs"
  on jobs for update
  using (electrician_id = auth.uid());

-- Jobs: allow anonymous inserts (customers creating jobs via quote flow)
create policy "Anyone can create a job"
  on jobs for insert
  with check (true);

-- Push tokens: users can manage their own tokens
create policy "Users can manage own push tokens"
  on push_tokens for all
  using (electrician_id = auth.uid());

-- Enable realtime for jobs table (for electrician notifications)
alter publication supabase_realtime add table jobs;

-- Function to generate a unique slug from business name
create or replace function generate_slug(name text)
returns text as $$
declare
  base_slug text;
  final_slug text;
  counter int := 0;
begin
  base_slug := lower(regexp_replace(trim(name), '[^a-zA-Z0-9]+', '-', 'g'));
  base_slug := trim(both '-' from base_slug);
  final_slug := base_slug;

  while exists (select 1 from electricians where slug = final_slug) loop
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  end loop;

  return final_slug;
end;
$$ language plpgsql;
