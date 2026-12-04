-- L'Élixir de Miin studio: initial schema.
--
-- Access model
-- - anon: no table access. The public booking portal goes through Server Actions
--   that use the server-only secret key and return sanitized data.
-- - authenticated staff: read-only access through RLS, scoped by role
--   (admin sees everything; worker sees only their own appointments, the clients
--   they attend and the payments of their appointments).
-- - writes: only Server Actions (secret key) after authorization in code.
--   There are no INSERT/UPDATE/DELETE grants for anon or authenticated.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Catalog and people
-- ---------------------------------------------------------------------------

create table public.settings (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.service_categories (
  id text primary key default gen_random_uuid()::text,
  slug text not null unique,
  name text not null
);

create table public.resources (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  type text not null check (type in ('cabin', 'bed', 'equipment', 'shared')),
  exclusive boolean not null default true,
  capacity integer not null default 1 check (capacity > 0),
  active boolean not null default true,
  notes text not null default ''
);

create table public.professionals (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  initials text not null,
  color text not null,
  specialties text[] not null default '{}',
  service_ids text[] not null default '{}',
  schedule jsonb not null,
  modalities text[] not null default '{studio}',
  commission_percent numeric(5, 2) not null default 0 check (commission_percent between 0 and 100),
  active boolean not null default true
);

create table public.services (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  category_id text not null references public.service_categories (id),
  description text not null default '',
  price_cents integer not null check (price_cents >= 0),
  duration_min integer not null check (duration_min > 0),
  prep_min integer not null default 0 check (prep_min >= 0),
  cleanup_min integer not null default 0 check (cleanup_min >= 0),
  modalities text[] not null default '{studio}',
  professional_ids text[] not null default '{}',
  resource_ids text[] not null default '{}',
  variants jsonb not null default '[]',
  image_url text,
  active boolean not null default true,
  public_visible boolean not null default true,
  verified boolean not null default false
);
create index services_category_id_idx on public.services (category_id);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  -- null = signed up but not authorized to use the studio.
  role text check (role in ('admin', 'worker')),
  professional_id text references public.professionals (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint worker_needs_professional check (role is distinct from 'worker' or professional_id is not null)
);
create index profiles_professional_id_idx on public.profiles (professional_id);

create table public.time_blocks (
  id text primary key default gen_random_uuid()::text,
  kind text not null check (kind in ('block', 'break', 'day_off', 'vacation', 'maintenance', 'cleaning')),
  professional_id text references public.professionals (id) on delete cascade,
  resource_id text references public.resources (id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  check (end_at > start_at)
);
create index time_blocks_professional_id_idx on public.time_blocks (professional_id);
create index time_blocks_resource_id_idx on public.time_blocks (resource_id);
create index time_blocks_range_idx on public.time_blocks (start_at, end_at);

create table public.clients (
  id text primary key default gen_random_uuid()::text,
  first_name text not null,
  last_name text not null default '',
  phone text not null,
  phone_digits text generated always as (regexp_replace(phone, '\D', '', 'g')) stored,
  email text,
  birth_date date,
  addresses jsonb not null default '[]',
  tags text[] not null default '{}',
  notes text not null default '',
  preferences text not null default '',
  aesthetic jsonb not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint clients_phone_digits_key unique (phone_digits),
  check (length(regexp_replace(phone, '\D', '', 'g')) >= 10)
);

-- ---------------------------------------------------------------------------
-- Appointments
-- ---------------------------------------------------------------------------

create table public.appointments (
  id text primary key default gen_random_uuid()::text,
  folio text not null unique,
  client_id text not null references public.clients (id),
  service_id text not null references public.services (id),
  variant_id text,
  professional_id text not null references public.professionals (id),
  resource_id text references public.resources (id),
  modality text not null check (modality in ('studio', 'home')),
  address jsonb,
  travel_min integer not null default 0 check (travel_min >= 0),
  start_at timestamptz not null,
  end_at timestamptz not null,
  prep_min integer not null default 0 check (prep_min >= 0),
  cleanup_min integer not null default 0 check (cleanup_min >= 0),
  status text not null check (status in ('pending', 'confirmed', 'arrived', 'in_progress', 'completed', 'cancelled', 'no_show')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'deposit', 'partial', 'paid', 'refunded')),
  source text not null check (source in ('web', 'whatsapp', 'instagram', 'manual', 'other')),
  pricing jsonb not null,
  notes text not null default '',
  reminders jsonb not null,
  status_history jsonb not null default '[]',
  changes jsonb not null default '[]',
  booking_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Maintained by trigger; mirror lib/domain/availability.ts.
  professional_range tstzrange not null,
  resource_range tstzrange,
  check (end_at > start_at),
  check (modality = 'studio' or resource_id is null),
  -- Final guard against double booking under concurrency. Cancelled appointments never block.
  constraint appointments_professional_overlap exclude using gist (
    professional_id with =,
    professional_range with &&
  ) where (status <> 'cancelled'),
  constraint appointments_resource_overlap exclude using gist (
    resource_id with =,
    resource_range with &&
  ) where (status <> 'cancelled' and resource_range is not null)
);
create index appointments_client_id_idx on public.appointments (client_id);
create index appointments_service_id_idx on public.appointments (service_id);
create index appointments_professional_id_idx on public.appointments (professional_id);
create index appointments_resource_id_idx on public.appointments (resource_id);
create index appointments_start_at_idx on public.appointments (start_at);

-- Professional time = [start - prep - travel, end + cleanup + travel)  (travel only for home visits)
-- Resource time     = [start - prep, end + cleanup)  only for exclusive resources in the studio
create function public.set_appointment_ranges()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  travel integer := case when new.modality = 'home' then new.travel_min else 0 end;
  is_exclusive boolean;
begin
  new.professional_range := tstzrange(
    new.start_at - make_interval(mins => new.prep_min + travel),
    new.end_at + make_interval(mins => new.cleanup_min + travel),
    '[)'
  );
  if new.modality = 'studio' and new.resource_id is not null then
    select r.exclusive into is_exclusive from public.resources r where r.id = new.resource_id;
  end if;
  new.resource_range := case
    when coalesce(is_exclusive, false) then
      tstzrange(new.start_at - make_interval(mins => new.prep_min), new.end_at + make_interval(mins => new.cleanup_min), '[)')
    else null
  end;
  return new;
end;
$$;

create trigger appointments_set_ranges
before insert or update of start_at, end_at, prep_min, cleanup_min, travel_min, modality, resource_id
on public.appointments
for each row execute function public.set_appointment_ranges();

create table public.payments (
  id text primary key default gen_random_uuid()::text,
  appointment_id text references public.appointments (id) on delete cascade,
  client_id text not null references public.clients (id),
  amount_cents integer not null check (amount_cents > 0),
  method text not null check (method in ('cash', 'transfer', 'card', 'other')),
  kind text not null check (kind in ('payment', 'refund')),
  note text not null default '',
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index payments_appointment_id_idx on public.payments (appointment_id);
create index payments_client_id_idx on public.payments (client_id);

-- ---------------------------------------------------------------------------
-- Authorization helpers (private schema: not exposed through the Data API)
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- SECURITY DEFINER so policies can read profiles without recursive RLS.
-- They only ever return data about the calling user (auth.uid()).
create function private.staff_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid())
$$;

create function private.staff_professional_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.professional_id from public.profiles p where p.id = (select auth.uid()) and p.role = 'worker'
$$;

revoke all on function private.staff_role() from public;
revoke all on function private.staff_professional_id() from public;
grant execute on function private.staff_role() to authenticated;
grant execute on function private.staff_professional_id() to authenticated;
revoke all on function public.set_appointment_ranges() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Grants and row level security
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;

alter table public.settings enable row level security;
alter table public.service_categories enable row level security;
alter table public.resources enable row level security;
alter table public.professionals enable row level security;
alter table public.services enable row level security;
alter table public.profiles enable row level security;
alter table public.time_blocks enable row level security;
alter table public.clients enable row level security;
alter table public.appointments enable row level security;
alter table public.payments enable row level security;

create policy "staff read settings" on public.settings for select to authenticated
  using ((select private.staff_role()) is not null);
create policy "staff read categories" on public.service_categories for select to authenticated
  using ((select private.staff_role()) is not null);
create policy "staff read resources" on public.resources for select to authenticated
  using ((select private.staff_role()) is not null);
create policy "staff read professionals" on public.professionals for select to authenticated
  using ((select private.staff_role()) is not null);
create policy "staff read services" on public.services for select to authenticated
  using ((select private.staff_role()) is not null);
create policy "staff read time blocks" on public.time_blocks for select to authenticated
  using ((select private.staff_role()) is not null);

create policy "read own profile or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.staff_role()) = 'admin');

create policy "admin or own appointments" on public.appointments for select to authenticated
  using (
    (select private.staff_role()) = 'admin'
    or professional_id = (select private.staff_professional_id())
  );

create policy "admin or attended clients" on public.clients for select to authenticated
  using (
    (select private.staff_role()) = 'admin'
    or exists (
      select 1 from public.appointments a
      where a.client_id = clients.id
        and a.professional_id = (select private.staff_professional_id())
    )
  );

create policy "admin or own appointment payments" on public.payments for select to authenticated
  using (
    (select private.staff_role()) = 'admin'
    or exists (
      select 1 from public.appointments a
      where a.id = payments.appointment_id
        and a.professional_id = (select private.staff_professional_id())
    )
  );

-- New tables created later must not inherit broad grants.
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- Live agenda updates (Realtime respects the SELECT policies above).
alter publication supabase_realtime add table public.appointments, public.time_blocks;
