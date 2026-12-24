begin;

-- GoWay-issued trial only, not an Apple/Google subscription or a payment flow.
-- No default eligibility: only a privileged operator can preauthorize a
-- specific synthetic subject in the isolated test environment.
create function private.pilot_trial_expiry(p_start timestamptz)
returns timestamptz language sql stable strict set search_path = ''
as $$
  select ((p_start at time zone 'Africa/Nairobi') + interval '1 month')
    at time zone 'Africa/Nairobi'
$$;
revoke all on function private.pilot_trial_expiry(timestamptz) from public, anon, authenticated;

create table private.pilot_trial_candidates (
  scope text not null check (scope in ('personal','organization')),
  personal_id uuid references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  subject_id uuid generated always as (coalesce(personal_id,organization_id)) stored,
  eligible boolean not null,
  started_at timestamptz,
  expires_at timestamptz,
  primary key (scope, subject_id),
  check ((scope = 'personal' and personal_id is not null and organization_id is null)
    or (scope = 'organization' and organization_id is not null and personal_id is null)),
  check ((started_at is null and expires_at is null)
    or (started_at is not null and expires_at is not null
        and pg_catalog.isfinite(started_at) and pg_catalog.isfinite(expires_at)
        and expires_at = private.pilot_trial_expiry(started_at)))
);
alter table private.pilot_trial_candidates enable row level security;
revoke all on private.pilot_trial_candidates from public, anon, authenticated;

-- The clock parameter is available only to private SQL and isolated tests.
-- The authenticated entry points always take time from PostgreSQL.
create function private.pilot_trial_snapshot(
  p_scope text, p_eligible boolean, p_started_at timestamptz,
  p_expires_at timestamptz, p_now timestamptz
) returns jsonb language sql stable set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'scope', p_scope,
    'status', case
      when p_eligible is null then 'unknown'
      when not p_eligible then 'ineligible'
      when p_started_at is null then 'ready'
      when p_now is null or p_now < p_started_at then 'unavailable'
      when p_now >= p_expires_at then 'expired'
      else 'active'
    end,
    'started_at', p_started_at,
    'expires_at', p_expires_at,
    'trial_active', coalesce(p_eligible and p_now >= p_started_at and p_now < p_expires_at, false),
    'auto_renews', false,
    'charges', false
  )
$$;
revoke all on function private.pilot_trial_snapshot(text,boolean,timestamptz,timestamptz,timestamptz)
  from public, anon, authenticated;

-- Authenticated users never supply a personal ID, eligibility, clock or plan.
-- Membership is independently required, and only an admin may start an
-- organization trial. Status is visible to active members, not outsiders.
create function private.pilot_trial_access(p_scope text, p_organization_id uuid, p_start boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  member_role text;
  candidate private.pilot_trial_candidates%rowtype;
  subject uuid;
  observed_at timestamptz;
begin
  perform 1 from auth.users u where u.id = actor for key share;
  if not found then
    raise exception 'Trial unavailable or access denied' using errcode = '42501';
  end if;

  if p_scope = 'personal' and p_organization_id is null then
    subject := actor;
  elsif p_scope = 'organization' and p_organization_id is not null then
    select m.role into member_role from public.memberships m
    where m.organization_id = p_organization_id and m.user_id = actor and m.active
    for share;
    if member_role is null or member_role not in ('admin','dispatcher','driver')
      or (p_start and member_role <> 'admin') then
      raise exception 'Trial unavailable or access denied' using errcode = '42501';
    end if;
    subject := p_organization_id;
  else
    raise exception 'Invalid trial scope' using errcode = '22023';
  end if;

  -- Lock one existing eligibility row, then determine server time. No
  -- client creates a row; retries never reset a started or expired grant.
  select c.* into candidate from private.pilot_trial_candidates c
  where c.scope = p_scope and c.subject_id = subject for update;
  observed_at := pg_catalog.clock_timestamp();

  if not found then
    return private.pilot_trial_snapshot(p_scope, null, null, null, observed_at);
  end if;

  if p_start and candidate.eligible and candidate.started_at is null then
    update private.pilot_trial_candidates c
    set started_at = observed_at, expires_at = private.pilot_trial_expiry(observed_at)
    where c.scope = p_scope and c.subject_id = subject returning c.* into candidate;
  end if;
  return private.pilot_trial_snapshot(p_scope, candidate.eligible,
    candidate.started_at, candidate.expires_at, observed_at);
end
$$;
revoke all on function private.pilot_trial_access(text,uuid,boolean) from public, anon, authenticated;

create function public.pilot_trial_status(p_scope text, p_organization_id uuid default null)
returns jsonb language sql security definer set search_path = ''
as $$ select private.pilot_trial_access(p_scope, p_organization_id, false) $$;
create function public.start_pilot_trial(p_scope text, p_organization_id uuid default null)
returns jsonb language sql security definer set search_path = ''
as $$ select private.pilot_trial_access(p_scope, p_organization_id, true) $$;
revoke all on function public.pilot_trial_status(text,uuid), public.start_pilot_trial(text,uuid)
  from public, anon, authenticated;
grant execute on function public.pilot_trial_status(text,uuid), public.start_pilot_trial(text,uuid) to authenticated;
commit;
