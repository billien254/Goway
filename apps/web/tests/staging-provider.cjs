// Installed only in the local browser test server process. No network provider is contacted.
const realFetch = globalThis.fetch;
const origin = 'https://gowayfixture.supabase.co';
const tripId = '1ac32a9f-6ad0-42e1-a429-672954d67c00';
let trip = { id: tripId, planned_start: '2026-12-19T20:55:00Z', planned_end: '2026-12-19T21:10:00Z', actual_start: null, actual_end: null, distance_km: null, fuel_liters: null, fuel_cost_kes_cents: null };
let savedPayload;
let personalStarted = false;
let earlyFailure = false;
let earlyFailureDelivered = false;
let retriedAccess = false;
const actor = '6cf04d60-2da8-4b53-8394-ec8cd8097fe1';
const alpha = '83bc0d09-6f84-40b2-b9aa-104b5fe3a680';
const beta = '9e0a7118-e94e-4443-adc4-3d9e96a39d36';
const user = { id: actor, email: 'pilot@example.test', aud: 'authenticated', role: 'authenticated', user_metadata: {} };
const segment = object => Buffer.from(JSON.stringify(object)).toString('base64url');
const response = (body, status = 200) => Response.json(body, { status });
// The adapter only recognizes the exact synthetic tokens it issues.
const startedAt = Math.floor(Date.now() / 1000);
const token = (exp, fixture) => [segment({ alg: 'HS256', typ: 'JWT' }),
  segment({ sub: actor, exp, fixture }), 'testfixture'].join('.');
const activeUntil = startedAt + 3600;
const expiredAt = startedAt - 60;
const access = token(activeUntil, 'initial');
const rotatedAccess = token(activeUntil, 'rotated');
const expiredAccess = token(expiredAt, 'expired');
const session = (access_token, refresh_token, expires_at) => response({ access_token, refresh_token,
  token_type: 'bearer', expires_at, expires_in: 3600, user });
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== origin) return realFetch(input, init);
  const req = new Request(input, init);
  if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password' && req.method === 'POST') {
    const { email, password } = await req.json();
    if (email === user.email) {
      if (password === 'fixture-signin-throttled') return Response.json({
        code: 'over_request_rate_limit', msg: 'private-fixture-provider-detail',
      }, { status: 429, headers: { 'X-Supabase-Api-Version': '2024-01-01' } });
      if (password === 'fixture-signin-unavailable') return response({ msg: 'private-fixture-provider-detail' }, 503);
      if (password === 'fixture-only-password') return session(access, 'fixture-initial', activeUntil);
      if (password === 'fixture-refresh-success') return session(expiredAccess, 'fixture-expiring', expiredAt);
      if (password === 'fixture-refresh-rejected') return session(expiredAccess, 'fixture-revoked', expiredAt);
    }
    return response({ msg: 'Invalid login credentials' }, 400);
  }
  if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'refresh_token' && req.method === 'POST') {
    const { refresh_token } = await req.json();
    if (refresh_token === 'fixture-expiring') return session(rotatedAccess, 'fixture-rotated', activeUntil);
    return Response.json({ code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }, {
      status: 400, headers: { 'X-Supabase-Api-Version': '2024-01-01' },
    });
  }
  const bearer = req.headers.get('authorization');
  const renewed = bearer === 'Bearer ' + rotatedAccess;
  if (!renewed && bearer !== 'Bearer ' + access) return response({ msg: 'Invalid session' }, 401);
  if (url.pathname === '/auth/v1/user' && req.method === 'GET') return response(user);
  if (url.pathname === '/auth/v1/logout' && req.method === 'POST') return new Response(null, { status: 204 });
  if (url.pathname === '/rest/v1/memberships' && url.searchParams.get('user_id') === 'eq.' + actor &&
      url.searchParams.get('active') === 'eq.true') {
    const org = url.searchParams.get('organization_id');
    // Beta models an assignment seen while listing, then revoked before selection.
    if (!org) return response(renewed ? [{ organization_id: alpha }] :
      [{ organization_id: alpha }, { organization_id: beta }]);
    if (!renewed && org === 'eq.' + alpha && earlyFailure && !earlyFailureDelivered) {
      earlyFailureDelivered = true;
      return response({ message: 'private-fixture-provider-detail' }, 500);
    }
    if (!renewed && earlyFailureDelivered) retriedAccess = true;
    return response(org === 'eq.' + alpha ? [{ organization_id: alpha, user_id: actor, active: true, role: renewed ? 'driver' : 'dispatcher' }] : []);
  }
  if (url.pathname === '/rest/v1/organizations') {
    if (url.searchParams.get('id') === 'eq.' + alpha) return response([{ id: alpha, name: 'Fixture Alpha' }]);
    const selection = url.searchParams.get('id');
    if (selection === 'in.(' + alpha + ')') return response([{ id: alpha, name: 'Fixture Alpha' }]);
    if (selection === 'in.(' + alpha + ',' + beta + ')') return response([{ id: alpha, name: 'Fixture Alpha' },
      { id: beta, name: 'Fixture Beta' }]);
  }
  if (url.pathname === '/rest/v1/trips' && req.method === 'GET' && url.searchParams.get('organization_id') === 'eq.' + alpha) {
    if (renewed && url.searchParams.get('driver_id') !== 'eq.' + actor) return response({ msg: 'Missing driver filter' }, 400);
    if (!renewed && !earlyFailureDelivered) earlyFailure = true;
    return response([trip]);
  }
  if (['/rest/v1/rpc/pilot_trial_status','/rest/v1/rpc/start_pilot_trial'].includes(url.pathname) && req.method === 'POST') {
    const payload = await req.json();
    if (Object.keys(payload).sort().join(',') !== 'p_organization_id,p_scope') return response({code:'22023'},400);
    const start = url.pathname.endsWith('/start_pilot_trial');
    const personal = payload.p_scope === 'personal' && payload.p_organization_id === null;
    const organization = payload.p_scope === 'organization' && payload.p_organization_id === alpha;
    if (!personal && !organization || organization && start) return response({code:'42501'},403);
    const snapshot = (status, started_at=null, expires_at=null) => response({
      scope:payload.p_scope,status,started_at,expires_at,trial_active:status==='active',auto_renews:false,charges:false
    });
    if (organization) { await new Promise(resolve=>setTimeout(resolve,300)); return snapshot('ready'); }
    if (start && !personalStarted) {
      personalStarted=true;
      return response({message:'private-fixture-provider-detail'},503);
    }
    return personalStarted ? snapshot('active','2027-01-31T06:00:00.123456+00:00','2027-02-28T06:00:00.123456+00:00') : snapshot('ready');
  }
  if (url.pathname === '/rest/v1/rpc/record_trip_completion' && req.method === 'POST') {
    if (!earlyFailureDelivered || !retriedAccess) return response({ code: '22023' }, 400);
    const payload = await req.json();
    if (payload.p_organization_id !== alpha || payload.p_trip_id !== tripId) return response({ code: '42501' }, 403);
    if (savedPayload) {
      return JSON.stringify(payload) === savedPayload ? response('already_recorded') : response({ code: '23505' }, 409);
    }
    // Validate actual wire values rather than merely accepting any request. Commit the synthetic
    // record, then simulate a lost/unconfirmed response. The retry must be byte-equivalent.
    if (payload.p_actual_start !== '2026-12-19T20:55:00.000Z' || payload.p_actual_end !== '2026-12-19T21:10:00.000Z' ||
        payload.p_distance_km !== 120 || payload.p_fuel_liters !== 12 || payload.p_fuel_cost_kes_cents !== 216000) {
      return response({ code: '22023' }, 400);
    }
    savedPayload = JSON.stringify(payload);
    trip = { ...trip, actual_start: payload.p_actual_start, actual_end: payload.p_actual_end,
      distance_km: payload.p_distance_km, fuel_liters: payload.p_fuel_liters, fuel_cost_kes_cents: payload.p_fuel_cost_kes_cents };
    return response({ message: 'private-fixture-provider-detail' }, 503);
  }
  return response({ msg: 'Unrecognized test request' }, 500);
};
