-- Customers table for customer-side login
create table if not exists customers (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text,
  phone text,
  created_at timestamptz not null default now()
);

-- RLS
alter table customers enable row level security;

create policy "Customers can view own profile"
  on customers for select
  using (id = auth.uid());

create policy "Customers can update own profile"
  on customers for update
  using (id = auth.uid());

create policy "Customers can insert own profile"
  on customers for insert
  with check (id = auth.uid());

-- Add customer_id to jobs table to link jobs to customer accounts
alter table jobs add column if not exists customer_id uuid references customers(id);

-- Index for customer lookups
create index if not exists idx_jobs_customer_id on jobs(customer_id);

-- Customers can view their own jobs
create policy "Customers can view their jobs"
  on jobs for select
  using (customer_id = auth.uid());

-- Drop old customer message policies from 010 and recreate with customer_id
drop policy if exists "Customers can view messages on their jobs" on messages;
drop policy if exists "Customers can send messages" on messages;

create policy "Customers can view messages on their jobs"
  on messages for select
  using (
    job_id in (select id from jobs where customer_id = auth.uid())
  );

create policy "Customers can send messages on their jobs"
  on messages for insert
  with check (
    sender_type = 'customer' and
    job_id in (select id from jobs where customer_id = auth.uid())
  );
