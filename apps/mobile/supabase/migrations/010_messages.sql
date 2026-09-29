-- Messages table for in-app chat between electrician and customer
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id) on delete cascade,
  electrician_id uuid not null references electricians(id) on delete cascade,
  sender_type text not null check (sender_type in ('electrician', 'customer')),
  body text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Index for fast conversation loading
create index idx_messages_job_id on messages(job_id, created_at asc);

-- RLS
alter table messages enable row level security;

-- Electricians can read/write messages on their own jobs
create policy "Electricians can view their messages"
  on messages for select
  using (electrician_id = auth.uid());

create policy "Electricians can send messages"
  on messages for insert
  with check (electrician_id = auth.uid() and sender_type = 'electrician');

-- Customers (anon) can read/write messages on jobs they created
create policy "Customers can view messages on their jobs"
  on messages for select
  using (
    job_id in (select id from jobs where customer_push_token is not null)
  );

create policy "Customers can send messages"
  on messages for insert
  with check (sender_type = 'customer');

-- Allow electricians to mark messages as read
create policy "Electricians can update read status"
  on messages for update
  using (electrician_id = auth.uid())
  with check (electrician_id = auth.uid());

-- Enable realtime
alter publication supabase_realtime add table messages;
