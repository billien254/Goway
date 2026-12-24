'use client';

import { useActionState } from 'react';
import { accessTrial } from './workspace/trial-actions';
import { eatInstant, type TrialScope } from '../../server/pilot-trial';

const states = {
  unknown: 'No trial has been authorized for this scope.',
  ineligible: 'This scope is not eligible for the trial.',
  ready: 'Ready to start your one-calendar-month trial.',
  active: 'Trial active.',
  expired: 'Trial expired. Your existing pilot records are unchanged.',
  unavailable: 'Trial state unavailable. Check again later.',
};

export function TrialForms({ scope, organizationId }: { scope: TrialScope; organizationId?: string }) {
  const [state, action, pending] = useActionState(accessTrial, {});
  const heading = scope === 'personal' ? 'Personal trial' : 'Organization trial';
  const result = state.result;
  return <section className="result" aria-label={heading}>
    <h3>{heading}</h3>
    <p>Staging only. One calendar month, no payment method, no charge, no automatic renewal. Existing pilot access and records are unchanged.</p>
    <form action={action} className="stage-form">
      <input type="hidden" name="scope" value={scope} />
      {organizationId && <input type="hidden" name="organizationId" value={organizationId} />}
      {state.actor && <input type="hidden" name="expectedActor" value={state.actor} />}
      <button type="submit" name="operation" value="status" disabled={pending}>
        {pending ? 'Checking server…' : result || state.uncertain ? 'Refresh trial status' : 'Check trial status'}
      </button>
      {state.canStart && (result?.status === 'ready' || state.uncertain) &&
        <button className="primary" type="submit" name="operation" value="start" disabled={pending}>
          {state.uncertain ? 'Retry same trial' : 'Start free trial'}
        </button>}
      {!pending && result && <div role="status">
        <p>{states[result.status]}</p>
        {result.started_at && <p>Started: {eatInstant(result.started_at)}</p>}
        {result.expires_at && <p>Expires: {eatInstant(result.expires_at)}</p>}
        {scope === 'organization' && !state.canStart && result.status === 'ready' &&
          <p>Only an authorized organization admin can start the trial.</p>}
        <p>Status is from your last server check; refresh to see current status.</p>
      </div>}
      {!pending && state.message && <p role="status">{state.message}</p>}
    </form>
  </section>;
}
