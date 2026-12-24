'use client';
import { useActionState, useState } from 'react';
import { TripForms } from './trip-forms';
import { TrialForms } from './trial-forms';
import { listWorkspaces, selectWorkspace, signIn, signOut } from './workspace/actions';

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, {});
  return <form action={action} className="stage-form">
    <label>Staging email<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>
    <label>Password<input name="password" type="password" autoComplete="current-password" maxLength={256} required /></label>
    <button className="primary" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
    {state.message && <p role="status">{state.message}</p>}
  </form>;
}

function WorkspaceSelection({ choices, tripRecording, trial }: { choices: { id: string; name: string }[]; tripRecording: boolean; trial: boolean }) {
  const [selected, select, selecting] = useActionState(selectWorkspace, {});
  const [chosen, setChosen] = useState('');
  const [opened, setOpened] = useState(false);
  const [generation, setGeneration] = useState(0);
  return <>
    <form action={select} onSubmit={() => { setOpened(true); setGeneration(n => n + 1); }} className="stage-form">
      <label>Workspace<select required value={chosen} disabled={selecting} onChange={e => { setOpened(false); setChosen(e.target.value); }} name="organizationId">
        <option value="" disabled>Choose a workspace</option>
        {choices.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
      </select></label>
      <button className="primary" disabled={selecting}>{selecting ? 'Checking access…' : 'Open workspace'}</button>
    </form>
    <div aria-live="polite">
      {opened && !selecting && selected.workspace && selected.workspace.id === chosen && <section className="result">
        <h2>{selected.workspace.name}</h2><p>Workspace role: {selected.workspace.role}</p>
        {trial && <TrialForms key={"trial:" + generation + ":" + selected.workspace.id} scope="organization" organizationId={selected.workspace.id} />}
        {tripRecording ? <TripForms key={generation + ":" + selected.workspace.id} organizationId={selected.workspace.id} /> : <p>Fleet data is not enabled in this preview.</p>}
      </section>}
      {opened && !selecting && selected.message && <p>{selected.message}</p>}
    </div>
  </>;
}

export function WorkspaceForms({ tripRecording, trial }: { tripRecording: boolean; trial: boolean }) {
  const [list, load, loading] = useActionState(listWorkspaces, {});
  const [exit, leave, leaving] = useActionState(signOut, {});
  const [generation, setGeneration] = useState(0);
  return <>
    {trial && !leaving && <TrialForms scope="personal" />}
    <form action={load} onSubmit={() => setGeneration(n => n + 1)}>
      <button disabled={loading || leaving}>{loading ? 'Loading…' : 'Load my workspaces'}</button>
    </form>
    {list.message && <p role="status">{list.message}</p>}
    {list.choices?.length === 0 && <p role="status">No active workspaces are assigned to this account.</p>}
    {!loading && !leaving && !!list.choices?.length && <WorkspaceSelection key={generation} choices={list.choices} tripRecording={tripRecording} trial={trial} />}
    <form action={leave} className="stage-form"><button disabled={leaving}>{leaving ? 'Signing out…' : 'Sign out'}</button></form>
    {exit.message && <p role="status">{exit.message}</p>}
  </>;
}
