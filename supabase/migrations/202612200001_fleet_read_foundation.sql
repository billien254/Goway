begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.organizations (
  id uuid primary key,
  name text not null check (length(btrim(name)) between 1 and 120)
);
create table public.memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','dispatcher','driver')),
  active boolean not null default true,
  primary key (organization_id, user_id)
);
create index memberships_user_lookup on public.memberships(user_id, organization_id);
create table public.vehicles (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  id uuid not null,
  display_name text not null check (length(btrim(display_name)) between 1 and 100),
  primary key (organization_id, id)
);
create table public.trips (
  organization_id uuid not null,
  id uuid not null,
  vehicle_id uuid not null,
  driver_id uuid not null,
  planned_start timestamptz not null,
  planned_end timestamptz not null check (planned_end >= planned_start),
  actual_start timestamptz,
  actual_end timestamptz check (actual_end is null or (actual_start is not null and actual_end >= actual_start)),
  distance_km numeric(10,2) check (distance_km between 0 and 1000000),
  fuel_liters numeric(10,3) check (fuel_liters between 0 and 100000),
  fuel_cost_kes_cents bigint check (fuel_cost_kes_cents between 0 and 10000000000),
  primary key (organization_id, id),
  foreign key (organization_id, vehicle_id) references public.vehicles(organization_id, id),
  foreign key (organization_id, driver_id) references public.memberships(organization_id, user_id)
);
create index trips_driver_lookup on public.trips(organization_id, driver_id, vehicle_id);

alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.vehicles enable row level security;
alter table public.trips enable row level security;

revoke all on public.organizations, public.memberships, public.vehicles, public.trips from public, anon, authenticated;
grant select on public.organizations, public.memberships, public.vehicles, public.trips to authenticated;

create function private.actor_role(org uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select m.role from public.memberships m
  where m.organization_id = org and m.user_id = auth.uid() and m.active
$$;
revoke all on function private.actor_role(uuid) from public, anon, authenticated;
grant execute on function private.actor_role(uuid) to authenticated;

create policy org_read on public.organizations for select to authenticated
  using (private.actor_role(id) is not null);
create policy membership_read on public.memberships for select to authenticated
  using (private.actor_role(organization_id) in ('admin','dispatcher')
    or (active and user_id = auth.uid()));
create policy trip_read on public.trips for select to authenticated
  using (private.actor_role(organization_id) in ('admin','dispatcher')
    or (private.actor_role(organization_id) = 'driver' and driver_id = auth.uid()));
create policy vehicle_read on public.vehicles for select to authenticated
  using (private.actor_role(organization_id) in ('admin','dispatcher')
    or (private.actor_role(organization_id) = 'driver' and exists (
      select 1 from public.trips t where t.organization_id = vehicles.organization_id
      and t.vehicle_id = vehicles.id and t.driver_id = auth.uid()
    )));
commit;
