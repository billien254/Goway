begin;

-- Narrow, first-write-only completion of an existing assigned trip.
-- No direct client write grants or new real-data collection are enabled.
create function public.record_trip_completion(
  p_organization_id uuid,
  p_trip_id uuid,
  p_actual_start timestamptz,
  p_actual_end timestamptz,
  p_distance_km numeric,
  p_fuel_liters numeric,
  p_fuel_cost_kes_cents bigint
) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_role text;
  trip public.trips%rowtype;
begin
  -- The membership lock serializes this operation with role changes and
  -- revocation. A missing/disabled membership cannot inspect trip details.
  select m.role into actor_role
  from public.memberships m
  where m.organization_id = p_organization_id
    and m.user_id = actor and m.active
  for share;

  if actor_role is null or actor_role not in ('admin', 'dispatcher', 'driver') then
    raise exception 'Trip unavailable or access denied' using errcode = '42501';
  end if;

  -- Include driver scope in the lookup before locking, rather than lock an
  -- unassigned trip then leak existence through a distinct error or result.
  select t.* into trip
  from public.trips t
  where t.organization_id = p_organization_id and t.id = p_trip_id
    and (actor_role in ('admin', 'dispatcher') or t.driver_id = actor)
  for update;

  if not found then
    raise exception 'Trip unavailable or access denied' using errcode = '42501';
  end if;

  if p_actual_start is null or p_actual_end is null
    or not pg_catalog.isfinite(p_actual_start) or not pg_catalog.isfinite(p_actual_end)
    or p_actual_end < p_actual_start
    or p_actual_end > pg_catalog.clock_timestamp()
    or (p_distance_km is not null and (
      not (p_distance_km between 0 and 1000000)
      or p_distance_km <> pg_catalog.round(p_distance_km, 2)))
    or (p_fuel_liters is not null and (
      not (p_fuel_liters between 0 and 100000)
      or p_fuel_liters <> pg_catalog.round(p_fuel_liters, 3)))
    or (p_fuel_cost_kes_cents is not null and
      not (p_fuel_cost_kes_cents between 0 and 10000000000))
  then
    raise exception 'Invalid trip completion measurements or times' using errcode = '22023';
  end if;

  -- A retry of the same completion succeeds without another write. A late
  -- or contradictory payload cannot rewrite a completed trip.
  if trip.actual_end is not null then
    if trip.actual_start is not distinct from p_actual_start
      and trip.actual_end is not distinct from p_actual_end
      and trip.distance_km is not distinct from p_distance_km
      and trip.fuel_liters is not distinct from p_fuel_liters
      and trip.fuel_cost_kes_cents is not distinct from p_fuel_cost_kes_cents
    then
      return 'already_recorded';
    end if;
    raise exception 'Trip already completed with different values' using errcode = '23505';
  end if;

  -- Preserve any previously recorded start or measurements, even if a late
  -- completion payload has nulls or different values.
  if (trip.actual_start is not null and trip.actual_start is distinct from p_actual_start)
    or (trip.distance_km is not null and trip.distance_km is distinct from p_distance_km)
    or (trip.fuel_liters is not null and trip.fuel_liters is distinct from p_fuel_liters)
    or (trip.fuel_cost_kes_cents is not null and trip.fuel_cost_kes_cents is distinct from p_fuel_cost_kes_cents)
  then
    raise exception 'Completion conflicts with previously recorded values' using errcode = '23505';
  end if;

  update public.trips
  set actual_start = p_actual_start, actual_end = p_actual_end,
      distance_km = p_distance_km, fuel_liters = p_fuel_liters,
      fuel_cost_kes_cents = p_fuel_cost_kes_cents
  where organization_id = p_organization_id and id = p_trip_id;

  return 'recorded';
end;
$$;

revoke all on function public.record_trip_completion(uuid, uuid, timestamptz, timestamptz, numeric, numeric, bigint)
  from public, anon, authenticated;
grant execute on function public.record_trip_completion(uuid, uuid, timestamptz, timestamptz, numeric, numeric, bigint)
  to authenticated;
commit;
