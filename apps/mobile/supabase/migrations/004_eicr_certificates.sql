create table eicr_certificates (
  id uuid primary key default gen_random_uuid(),
  electrician_id uuid references electricians(id) not null,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),

  -- Contractor details (auto-filled from electrician profile)
  contractor_name text,
  contractor_address text,
  contractor_phone text,
  contractor_email text,
  contractor_registration text,

  -- Client details
  client_name text,
  client_address text,
  client_phone text,
  client_email text,

  -- Installation details
  installation_address text not null,
  installation_description text,
  installation_occupier text,
  date_of_inspection date,
  date_of_next_inspection date,
  reason_for_inspection text,

  -- Supply characteristics
  supply_type text,
  supply_voltage numeric,
  supply_frequency numeric,
  supply_phases integer,
  supply_protective_device text,
  supply_nominal_current numeric,
  external_loop_impedance numeric,
  prospective_fault_current numeric,

  -- Earthing
  earthing_type text,
  main_earth_conductor_size text,
  main_bonding_conductor_size text,
  water_bonded boolean,
  gas_bonded boolean,
  oil_bonded boolean,
  other_bonding text,

  -- Consumer unit
  consumer_unit_location text,
  consumer_unit_type text,
  consumer_unit_condition text,

  -- Structured data
  circuits jsonb not null default '[]',
  observations jsonb not null default '[]',

  -- Overall
  overall_condition text check (overall_condition in ('satisfactory', 'unsatisfactory')),
  overall_comments text,

  -- Session data
  transcript jsonb default '[]',

  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Indexes
create index idx_eicr_electrician on eicr_certificates(electrician_id);
create index idx_eicr_created on eicr_certificates(created_at desc);
create index idx_eicr_status on eicr_certificates(status);

-- RLS
alter table eicr_certificates enable row level security;

create policy "Electricians can view own EICRs"
  on eicr_certificates for select
  using (electrician_id = auth.uid());

create policy "Electricians can create own EICRs"
  on eicr_certificates for insert
  with check (electrician_id = auth.uid());

create policy "Electricians can update own EICRs"
  on eicr_certificates for update
  using (electrician_id = auth.uid());

create policy "Electricians can delete own EICRs"
  on eicr_certificates for delete
  using (electrician_id = auth.uid());
