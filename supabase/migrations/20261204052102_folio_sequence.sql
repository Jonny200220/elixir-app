-- Atomic folio numbers (EM-0001, EM-0002, ...) that stay unique under concurrent bookings.
create sequence public.appointment_folio_seq as integer minvalue 1;

create function public.next_appointment_folio()
returns integer
language sql
volatile
security invoker
set search_path = ''
as $$
  select nextval('public.appointment_folio_seq')::integer
$$;

-- Keeps the sequence ahead of imported or seeded folios.
create function public.sync_appointment_folio_seq()
returns integer
language sql
volatile
security invoker
set search_path = ''
as $$
  select setval(
    'public.appointment_folio_seq',
    greatest(1, coalesce((select max(substring(folio from '(\d+)$')::integer) from public.appointments), 0)),
    exists (select 1 from public.appointments)
  )::integer
$$;

-- Server-only (secret key). Never callable by anon or signed-in users.
revoke all on sequence public.appointment_folio_seq from public, anon, authenticated;
revoke all on function public.next_appointment_folio() from public, anon, authenticated;
revoke all on function public.sync_appointment_folio_seq() from public, anon, authenticated;
grant usage on sequence public.appointment_folio_seq to service_role;
grant execute on function public.next_appointment_folio() to service_role;
grant execute on function public.sync_appointment_folio_seq() to service_role;

-- Filled by the appointments_set_ranges trigger; defaults keep client inserts typed as optional.
alter table public.appointments alter column professional_range set default 'empty'::tstzrange;
