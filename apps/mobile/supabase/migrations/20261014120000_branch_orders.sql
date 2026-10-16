-- Branch orders (founder, 14 Oct 2026).
--
-- An electrician orders a job's parts for collection at their wholesaler branch (the
-- web app's job page → "Order parts"), and the branch works each order on its board
-- (/branch/<board_token>, a page left open on the counter computer): Got it → Ready, or
-- Missing … → Collected, each tap telling the electrician. The board also lists the
-- jobs its electricians have started, with their parts, so the branch can have them
-- ready — or order them in — before anyone asks.
--
-- Additive only: three new tables, two triggers and two board functions. Nothing
-- existing changes. Run it before using the feature.
--
-- Add a branch for a pilot (Supabase → SQL editor). `staff` = the counter team's first
-- names, offered as "Who told you about TradePals?" when an electrician joins:
--   insert into public.branches (name, wholesaler, code, order_email, phone, staff)
--   values ('CEF Ruislip', 'CEF', 'cef-ruislip', 'ruislip@example.com', '01895 000000',
--           array['Dan', 'Priya'])
--   returning board_token;
-- Change the team later:
--   update public.branches set staff = array['Dan', 'Priya', 'Sam'] where code = 'cef-ruislip';
-- Board:  https://app.tradepals.co/branch/<board_token>   (the counter — keep it private)
-- Join:   https://app.tradepals.co/dashboard/branch/cef-ruislip   (the QR on the poster)

-- ── Branches ──────────────────────────────────────────────────────────────────
create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  wholesaler text,
  code text not null unique check (code ~ '^[a-z0-9-]{3,40}$'),
  -- The board's private link. Two v4 UUIDs: 244 random bits.
  board_token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  order_email text,
  phone text,
  opens_at time not null default '07:00',
  closes_at time not null default '17:00',
  active boolean not null default true,
  -- The counter team's first names (founder, 15 Oct 2026): who told an electrician about
  -- TradePals, and each person's score on the board.
  staff text[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.branches add column if not exists staff text[] not null default '{}';

alter table public.branches enable row level security;
-- Signed-in electricians can find and pick an active branch, but never read its board link.
revoke all on public.branches from anon, authenticated;
grant select (id, name, wholesaler, code, order_email, phone, opens_at, closes_at, active, staff)
  on public.branches to authenticated;
drop policy if exists "Signed-in users see active branches" on public.branches;
create policy "Signed-in users see active branches"
  on public.branches for select to authenticated
  using (active);

-- ── An electrician's branch ───────────────────────────────────────────────────
create table if not exists public.branch_customers (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  electrician_id uuid not null references public.electricians(id) on delete cascade,
  trade_account text,
  -- Whether the branch may see this electrician's started jobs and their parts (never
  -- the customer's name or address).
  share_upcoming boolean not null default true,
  -- Which of the counter team told them about TradePals (one of branches.staff), or null.
  referred_by text check (char_length(referred_by) <= 60),
  created_at timestamptz not null default now(),
  unique (branch_id, electrician_id)
);
alter table public.branch_customers add column if not exists referred_by text
  check (char_length(referred_by) <= 60);
create index if not exists branch_customers_electrician_idx on public.branch_customers (electrician_id);

alter table public.branch_customers enable row level security;
revoke all on public.branch_customers from anon;
drop policy if exists "Electricians manage their own branch links" on public.branch_customers;
create policy "Electricians manage their own branch links"
  on public.branch_customers for all to authenticated
  using (electrician_id = auth.uid())
  with check (electrician_id = auth.uid());

-- ── Orders for collection ─────────────────────────────────────────────────────
create table if not exists public.branch_orders (
  id uuid primary key default gen_random_uuid(),
  -- What the counter and the electrician say to each other: six letters/digits.
  ref text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  branch_id uuid not null references public.branches(id) on delete cascade,
  electrician_id uuid not null references public.electricians(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  -- [{ "name": "2.5mm² twin and earth (m)", "qty": 50 }]
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  collect_at timestamptz,
  note text,
  -- Who's collecting, as it was when they ordered: business, name, phone, trade account.
  contact jsonb not null default '{}'::jsonb,
  status text not null default 'sent'
    check (status in ('sent', 'seen', 'ready', 'missing', 'collected', 'cancelled')),
  branch_note text,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  ready_at timestamptz,
  collected_at timestamptz,
  nudged_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists branch_orders_branch_idx on public.branch_orders (branch_id, created_at desc);
create index if not exists branch_orders_electrician_idx on public.branch_orders (electrician_id, created_at desc);
create index if not exists branch_orders_job_idx on public.branch_orders (job_id);

alter table public.branch_orders enable row level security;
revoke all on public.branch_orders from anon;
drop policy if exists "Electricians read their own orders" on public.branch_orders;
create policy "Electricians read their own orders"
  on public.branch_orders for select to authenticated
  using (electrician_id = auth.uid());
drop policy if exists "Electricians place their own orders" on public.branch_orders;
create policy "Electricians place their own orders"
  on public.branch_orders for insert to authenticated
  with check (
    electrician_id = auth.uid()
    and status = 'sent'
    -- Only to a branch they've joined (the QR at its counter), and only while it's live.
    and exists (
      select 1 from public.branch_customers bc
      join public.branches b on b.id = bc.branch_id
      where bc.branch_id = branch_orders.branch_id and bc.electrician_id = auth.uid() and b.active
    )
    -- Only for a job they can see (the jobs table's own rules decide).
    and (job_id is null or exists (select 1 from public.jobs j where j.id = job_id))
  );
drop policy if exists "Electricians update their own orders" on public.branch_orders;
create policy "Electricians update their own orders"
  on public.branch_orders for update to authenticated
  using (electrician_id = auth.uid())
  with check (electrician_id = auth.uid());

-- What the counter reads about who's ordering comes from the electrician's own record
-- and their link to the branch, never from what the app sent, so nobody can put
-- another business's name on an order.
create or replace function public.branch_orders_contact()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    select jsonb_build_object(
      'business', coalesce(e.business_name, ''),
      'name', coalesce(e.contact_name, ''),
      'phone', coalesce(e.phone, ''),
      'trade_account', coalesce((
        select bc.trade_account from public.branch_customers bc
        where bc.branch_id = new.branch_id and bc.electrician_id = new.electrician_id
      ), '')
    )
    into new.contact
    from public.electricians e
    where e.id = new.electrician_id;
  end if;
  return new;
end;
$$;

drop trigger if exists branch_orders_contact on public.branch_orders;
create trigger branch_orders_contact
  before insert on public.branch_orders
  for each row execute function public.branch_orders_contact();

-- An electrician may cancel an order or record a nudge; only the branch (through the
-- board functions below, which run as the owner) moves it on.
create or replace function public.branch_orders_guard()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if current_user in ('authenticated', 'anon') then
    if new.status is distinct from old.status and new.status <> 'cancelled' then
      raise exception 'Only the branch can change this order''s status';
    end if;
    if old.status in ('collected', 'cancelled') and new.status is distinct from old.status then
      raise exception 'This order is closed';
    end if;
    if new.items is distinct from old.items
       or new.branch_id is distinct from old.branch_id
       or new.electrician_id is distinct from old.electrician_id
       or new.branch_note is distinct from old.branch_note
       or new.seen_at is distinct from old.seen_at
       or new.ready_at is distinct from old.ready_at
       or new.collected_at is distinct from old.collected_at then
      raise exception 'This order can''t be changed now';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists branch_orders_guard on public.branch_orders;
create trigger branch_orders_guard
  before update on public.branch_orders
  for each row execute function public.branch_orders_guard();

-- ── The board ─────────────────────────────────────────────────────────────────
-- Everything the counter's board shows, for whoever holds the board link: the branch,
-- its recent orders, and the started jobs of electricians who share them — with the
-- job's title, date and parts, never the customer's name or address.
create or replace function public.branch_board(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  b public.branches;
  v_orders jsonb;
  v_upcoming jsonb := '[]'::jsonb;
  v_signups jsonb;
begin
  if p_token is null or length(p_token) < 32 then
    return null;
  end if;
  select * into b from public.branches where board_token = p_token and active;
  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(to_jsonb(o) order by o.created_at desc), '[]'::jsonb) into v_orders
  from (
    select id, ref, job_id, items, collect_at, note, contact, status, branch_note,
           created_at, seen_at, ready_at, collected_at, nudged_at
    from public.branch_orders
    where branch_id = b.id
      and (status not in ('collected', 'cancelled') or updated_at > now() - interval '24 hours')
    order by created_at desc
    limit 200
  ) o;

  -- This month's sign-ups (London time) by who told them, and how many of those have
  -- ordered: the counter team's scores.
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'joined', t.joined, 'ordered', t.ordered)
                            order by t.ordered desc, t.joined desc, t.name), '[]'::jsonb)
    into v_signups
  from (
    select coalesce(nullif(btrim(bc.referred_by), ''), '') as name,
           count(*) as joined,
           count(*) filter (where exists (
             select 1 from public.branch_orders o
             where o.branch_id = b.id and o.electrician_id = bc.electrician_id and o.status <> 'cancelled'
           )) as ordered
    from public.branch_customers bc
    where bc.branch_id = b.id
      and bc.created_at >= (date_trunc('month', now() at time zone 'Europe/London') at time zone 'Europe/London')
    group by 1
  ) t;

  -- The jobs list reads the electricians' own tables, so a surprise there (a renamed
  -- column, a date that won't read) empties this list, never the whole board.
  begin
    select coalesce(jsonb_agg(s.item order by s.sort_at nulls last), '[]'::jsonb) into v_upcoming
    from (
      select
        j.scheduled_at::timestamptz as sort_at,
        jsonb_build_object(
          'job_id', j.id,
          'when', j.scheduled_at::timestamptz,
          'status', j.work_status,
          'title', coalesce(
            nullif(btrim(j.official_quote ->> 'job_summary'), ''),
            nullif(btrim(j.quote ->> 'job_summary'), ''),
            'Job'
          ),
          'business', coalesce(nullif(btrim(e.business_name), ''), nullif(btrim(e.contact_name), ''), 'An electrician'),
          'parts', (
            select coalesce(jsonb_agg(jsonb_build_object(
              'name', btrim(m ->> 'name'),
              'qty', case when (m ->> 'quantity') ~ '^[0-9]+(\.[0-9]+)?$' then (m ->> 'quantity')::numeric else 1 end
            )), '[]'::jsonb)
            from jsonb_array_elements(
              case
                when jsonb_typeof(j.official_quote -> 'materials') = 'array'
                     and jsonb_array_length(j.official_quote -> 'materials') > 0 then j.official_quote -> 'materials'
                when jsonb_typeof(j.quote -> 'materials') = 'array' then j.quote -> 'materials'
                else '[]'::jsonb
              end
            ) m
            where jsonb_typeof(m) = 'object' and coalesce(btrim(m ->> 'name'), '') <> ''
          ),
          'ordered', exists (
            select 1 from public.branch_orders o2
            where o2.job_id = j.id and o2.branch_id = b.id and o2.status <> 'cancelled'
          )
        ) as item
      from public.branch_customers bc
      join public.electricians e on e.id = bc.electrician_id
      join public.jobs j on j.electrician_id = bc.electrician_id
      where bc.branch_id = b.id
        and bc.share_upcoming
        and coalesce(j.archived, false) = false
        and j.work_status in ('scheduled', 'on_the_way', 'on_site', 'in_progress', 'awaiting_parts')
        and (j.scheduled_at is null
             or j.scheduled_at::timestamptz between now() - interval '1 day' and now() + interval '21 days')
      order by j.scheduled_at::timestamptz nulls last
      limit 100
    ) s;
  exception when others then
    v_upcoming := '[]'::jsonb;
  end;

  return jsonb_build_object(
    'branch', jsonb_build_object(
      'id', b.id, 'name', b.name, 'wholesaler', b.wholesaler, 'phone', b.phone,
      'opens_at', b.opens_at, 'closes_at', b.closes_at, 'staff', to_jsonb(b.staff)
    ),
    'orders', v_orders,
    'upcoming', v_upcoming,
    'signups', v_signups
  );
end;
$$;

-- The counter moves an order on: seen ("Got it"), ready, missing (with what and when),
-- collected. Each change is also left in the electrician's notifications, and the
-- result carries who to email about Ready / Part missing (`notify`): the board's server
-- code sends that email and keeps the address out of the counter's browser.
create or replace function public.branch_set_order_status(
  p_token text,
  p_order uuid,
  p_status text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.branches;
  o public.branch_orders;
  msg text;
  v_email text;
begin
  if p_token is null or length(p_token) < 32 then
    raise exception 'Unknown board';
  end if;
  select * into b from public.branches where board_token = p_token and active;
  if not found then
    raise exception 'Unknown board';
  end if;
  if p_status not in ('seen', 'ready', 'missing', 'collected') then
    raise exception 'Unknown status';
  end if;

  update public.branch_orders set
    status = p_status,
    branch_note = case
      when p_status = 'missing' then nullif(btrim(left(coalesce(p_note, ''), 300)), '')
      else branch_note
    end,
    seen_at = coalesce(seen_at, now()),
    ready_at = case when p_status = 'ready' then now() else ready_at end,
    collected_at = case when p_status = 'collected' then now() else collected_at end
  where id = p_order
    and branch_id = b.id
    and status <> 'cancelled'
  returning * into o;
  if not found then
    raise exception 'Order not found';
  end if;

  msg := case p_status
    when 'seen' then b.name || ' has your order ' || o.ref || '.'
    when 'ready' then 'Your parts are ready to collect at ' || b.name || ' (' || o.ref || ').'
    when 'missing' then b.name || ', order ' || o.ref || ': '
      || coalesce(nullif(rtrim(o.branch_note, '. '), ''), 'some parts aren''t in yet') || '.'
    else null
  end;
  if msg is not null then
    -- Best effort: the order's own status is what counts, so a notification that can't
    -- be written never undoes the counter's tap.
    begin
      insert into public.notifications (recipient_id, type, job_id, body)
      values (o.electrician_id, 'branch_order', o.job_id, msg);
    exception when others then
      null;
    end;
  end if;

  -- Best effort too: an account without an email just isn't emailed.
  begin
    select nullif(btrim(e.email), '') into v_email from public.electricians e where e.id = o.electrician_id;
  exception when others then
    v_email := null;
  end;

  return (to_jsonb(o) - 'electrician_id') || jsonb_build_object('notify', jsonb_build_object(
    'email', v_email,
    'branch', b.name,
    'branch_code', b.code,
    'branch_phone', b.phone,
    'branch_email', b.order_email
  ));
end;
$$;

revoke all on function public.branch_board(text) from public;
revoke all on function public.branch_set_order_status(text, uuid, text, text) from public;
grant execute on function public.branch_board(text) to anon, authenticated;
grant execute on function public.branch_set_order_status(text, uuid, text, text) to anon, authenticated;
