'use server';

import { stagingClient } from '../../../server/staging-client';
import { validOrgId } from '../../../server/staging-config';
import { parseTrial, trialScope, type TrialSnapshot } from '../../../server/pilot-trial';

export type TrialActionState = {
  actor?: string; result?: TrialSnapshot; canStart?: boolean; uncertain?: boolean; message?: string;
};
const denied = 'Trial access is unavailable to this account. Reload staging and sign in again if needed.';
const temporary = 'Trial status is temporarily unavailable. Check again when ready.';
const uncertain = 'Trial start not confirmed. Check the server status or retry the same trial; a retry cannot extend it.';

export async function accessTrial(previous: TrialActionState, form: FormData): Promise<TrialActionState> {
  const target = trialScope(form);
  const operation = form.get('operation');
  const expectedActor = form.get('expectedActor');
  const starting = operation === 'start';
  if (process.env.GOWAY_STAGING_TRIAL !== '1' || !target || form.getAll('operation').length !== 1 ||
      form.getAll('expectedActor').length > 1 || (!starting && operation !== 'status') ||
      (expectedActor !== null && !validOrgId(expectedActor)) || (starting && !validOrgId(expectedActor))) {
    return { message: denied };
  }
  let actor: string | undefined;
  let canStart = false;
  let attempted = false;
  // Preserve ambiguity across a temporary failure of the pre-RPC check, but never expose
  // an old snapshot or enable start after a definitive denial or identity change.
  const unconfirmed = () => ({ actor: actor ?? (validOrgId(expectedActor) ? expectedActor : undefined),
    canStart: true, uncertain: true, message: uncertain });
  const unavailable = () => previous.uncertain && validOrgId(expectedActor) ? unconfirmed() : { message: temporary };
  try {
    const stage = await stagingClient(); // Exact configured Origin and no-store provider fetch.
    if (!stage) return { message: denied };
    const { data, error } = await stage.client.auth.getUser();
    if (error) {
      if (error.status === 401 || error.status === 403 || error.name === 'AuthSessionMissingError' ||
          ['refresh_token_not_found','refresh_token_already_used','session_not_found','bad_jwt'].includes(error.code ?? '')) return { message: denied };
      return unavailable();
    }
    if (!validOrgId(data.user?.id)) return unavailable();
    actor = data.user.id;
    if (expectedActor !== null && expectedActor !== actor) return { message: denied };
    canStart = target.scope === 'personal';
    if (target.scope === 'organization') {
      const rows = await stage.client.from('memberships').select('organization_id,user_id,role,active')
        .eq('organization_id', target.organization!).eq('user_id', actor).eq('active', true).limit(2);
      if (rows.error) return rows.status === 401 || rows.status === 403 ? { message: denied } : unavailable();
      if (!Array.isArray(rows.data)) return unavailable();
      if (rows.data.length === 0) return { message: denied };
      const row = rows.data[0];
      if (rows.data.length !== 1 || !row || row.organization_id !== target.organization || row.user_id !== actor ||
          row.active !== true || !['admin','dispatcher','driver'].includes(row.role)) return unavailable();
      canStart = row.role === 'admin';
    }
    if (starting && !canStart) return { message: denied };
    attempted = starting;
    const rpc = await stage.client.rpc(starting ? 'start_pilot_trial' : 'pilot_trial_status', {
      p_scope: target.scope, p_organization_id: target.organization,
    });
    if (rpc.error?.code === '42501' || rpc.status === 401 || rpc.status === 403) return { message: denied };
    const result = !rpc.error && parseTrial(rpc.data, target.scope);
    if (!result) return attempted ? unconfirmed() : unavailable();
    return { actor, canStart, result };
  } catch { return attempted ? unconfirmed() : unavailable(); }
}
