import { validOrgId } from './staging-config.ts';

export type TrialScope = 'personal' | 'organization';
export type TrialStatus = 'unknown' | 'ineligible' | 'ready' | 'active' | 'expired' | 'unavailable';
export type TrialSnapshot = {
  scope: TrialScope; status: TrialStatus; started_at: string | null; expires_at: string | null;
  trial_active: boolean; auto_renews: false; charges: false;
};

const statuses = ['unknown','ineligible','ready','active','expired','unavailable'] as const;
const stamp = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
// Retain the original database fractional seconds; Date is only used for converting the zone.
// Nairobi currently has a fixed UTC+03:00 offset. Do not compute grant expiry on the client.
export function eatInstant(value: string): string | null {
  const m = stamp.exec(value);
  if (!m || !Number.isFinite(Date.parse(value))) return null;
  if (!m[1] || !m[3] || new Date(Date.parse(m[1] + 'Z')).toISOString().slice(0,19) !== m[1]) return null;
  const date = new Date(Date.parse(m[1] + m[3]) + 10800000);
  if (!Number.isFinite(date.valueOf())) return null;
  return date.toISOString().slice(0,19).replace('T',' ') + (m[2] ?? '') + ' EAT';
}

export function trialScope(form: FormData): { scope: TrialScope; organization: string | null } | null {
  if (form.getAll('scope').length !== 1 || form.getAll('organizationId').length > 1) return null;
  const scope = form.get('scope');
  const organization = form.get('organizationId');
  if (scope === 'personal' && organization === null) return { scope, organization: null };
  if (scope === 'organization' && validOrgId(organization)) return { scope, organization };
  return null;
}

export function parseTrial(value: unknown, scope: TrialScope): TrialSnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const x = value as Record<string, unknown>;
  if (x.scope !== scope || !statuses.includes(x.status as TrialStatus) ||
      x.auto_renews !== false || x.charges !== false || x.trial_active !== (x.status === 'active')) return null;
  const started = x.started_at, expires = x.expires_at;
  const absent = started === null && expires === null;
  const dated = typeof started === 'string' && typeof expires === 'string' &&
    !!eatInstant(started) && !!eatInstant(expires) && Date.parse(started) < Date.parse(expires);
  if ((!absent && !dated) ||
      (['ready','unknown'].includes(x.status as string) && !absent) ||
      (['active','expired','unavailable'].includes(x.status as string) && !dated)) return null;
  // Return only known fields, never arbitrary provider response data.
  return { scope, status: x.status as TrialStatus, started_at: started as string | null,
    expires_at: expires as string | null, trial_active: x.trial_active as boolean, auto_renews: false, charges: false };
}
