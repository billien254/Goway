'use server';

import { redirect } from 'next/navigation';
import { stagingClient } from '../../../server/staging-client';
import { validOrgId, validWorkspaceName } from '../../../server/staging-config';
import { resolveWorkspace } from '../../../server/workspace';

type Notice = { message?: string };
type Choice = { id: string; name: string };
type Workspace = Choice & { role: string };
const temporary = 'Staging is unavailable. Try again later.';
const signInRejected = 'Could not sign in with those details.';
const signInThrottled = 'Too many sign-in attempts. Wait a few minutes and try again.';
const signInRequired = 'Sign in again before opening a workspace.';

export async function signIn(_previous: Notice, form: FormData): Promise<Notice> {
  const stage = await stagingClient();
  if (!stage) return { message: temporary };
  const email = form.get('email');
  const password = form.get('password');
  if (typeof email !== 'string' || email.length > 254 || !email.trim() ||
      typeof password !== 'string' || password.length < 1 || password.length > 256) {
    return { message: 'Enter your staging email and password.' };
  }
  try {
    const { data, error } = await stage.client.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      // Use provider categories and statuses only; never expose provider messages or account state.
      if (error.status === 429 || error.code === 'over_request_rate_limit') return { message: signInThrottled };
      if (error.name === 'AuthRetryableFetchError' || error.code === 'request_timeout' ||
          error.code === 'unexpected_failure' || (error.status !== undefined && error.status >= 500)) {
        return { message: temporary };
      }
      return { message: signInRejected };
    }
    if (!data.session) return { message: temporary };
  } catch { return { message: temporary }; }
  redirect('/staging/workspace');
}

export async function listWorkspaces(): Promise<Notice & { choices?: Choice[] }> {
  const stage = await stagingClient();
  if (!stage) return { message: temporary };
  try {
    const { data, error } = await stage.client.auth.getUser();
    if (error || !validOrgId(data.user?.id)) return { message: signInRequired };
    // Explicit self lookup plus database RLS, even for users whose roles allow reading peers.
    const memberships = await stage.client.from('memberships').select('organization_id')
      .eq('user_id', data.user.id).eq('active', true).order('organization_id').limit(51);
    if (memberships.error || !memberships.data) return { message: temporary };
    const ids = memberships.data.map(row => row.organization_id).filter(validOrgId);
    if (ids.length > 50) return { message: 'More than 50 workspaces are assigned. Contact the staging administrator.' };
    if (!ids.length) return { choices: [] };
    const orgs = await stage.client.from('organizations').select('id,name').in('id', ids).order('name').limit(50);
    if (orgs.error || !orgs.data) return { message: temporary };
    return { choices: orgs.data.filter((org): org is Choice =>
      validOrgId(org.id) && ids.includes(org.id) && validWorkspaceName(org.name))
      .map(({ id, name }) => ({ id, name })) };
  } catch { return { message: temporary }; }
}

export async function selectWorkspace(_previous: Notice, form: FormData): Promise<Notice & { workspace?: Workspace }> {
  const id = form.get('organizationId');
  if (!validOrgId(id)) return { message: 'Select an assigned workspace.' };
  const stage = await stagingClient();
  if (!stage) return { message: temporary };
  try {
    // Use the session only to retrieve its opaque bearer. The existing resolver authenticates
    // it against Auth and freshly checks memberships through PostgREST before returning anything.
    const { data } = await stage.client.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { message: signInRequired };
    const url = new URL('/api/workspace', stage.config.site);
    url.searchParams.set('organizationId', id);
    const response = await resolveWorkspace(new Request(url, {
      headers: { authorization: 'Bearer ' + token },
    }), stage.config.provider);
    if (response.ok) return await response.json();
    if (response.status === 401) return { message: signInRequired };
    if (response.status === 403) return { message: 'This workspace is not available to your account.' };
    return { message: temporary };
  } catch { return { message: temporary }; }
}

export async function signOut(_previous: Notice): Promise<Notice> {
  const stage = await stagingClient();
  if (!stage) return { message: temporary };
  let remote = false;
  try {
    const { error } = await stage.client.auth.signOut({ scope: 'local' });
    remote = !error;
  } catch { /* Clear this browser even when the provider is unavailable. */ }
  finally { stage.clearSession(); }
  redirect(remote ? '/staging' : '/staging?ended=browser');
}
