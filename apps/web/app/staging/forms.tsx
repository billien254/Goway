'use client';
import { useActionState, useState } from 'react';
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

function WorkspaceSelection({ choices }: { choices: { id: string; name: string }[] }) {
  const [selected, select, selecting] = useActionState(selectWorkspace, {});
  return <>
    <form action={select} className="stage-form">
      <label>Workspace<select required defaultValue="" name="organizationId">
        <option value="" disabled>Choose a workspace</option>
        {choices.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
      </select></label>
      <button className="primary" disabled={selecting}>{selecting ? 'Checking access…' : 'Open workspace'}</button>
    </form>
    <div aria-live="polite">
      {!selecting && selected.workspace && <section className="result">
        <h2>{selected.workspace.name}</h2><p>Workspace role: {selected.workspace.role}</p>
        <p>Fleet data is not enabled in this preview.</p>
      </section>}
      {!selecting && selected.message && <p>{selected.message}</p>}
    </div>
  </>;
}

export function WorkspaceForms() {
  const [list, load, loading] = useActionState(listWorkspaces, {});
  const [exit, leave, leaving] = useActionState(signOut, {});
  const [generation, setGeneration] = useState(0);
  return <>
    <form action={load} onSubmit={() => setGeneration(n => n + 1)}>
      <button disabled={loading || leaving}>{loading ? 'Loading…' : 'Load my workspaces'}</button>
    </form>
    {list.message && <p role="status">{list.message}</p>}
    {list.choices?.length === 0 && <p role="status">No active workspaces are assigned to this account.</p>}
    {!loading && !leaving && !!list.choices?.length && <WorkspaceSelection key={generation} choices={list.choices} />}
    <form action={leave} className="stage-form"><button disabled={leaving}>{leaving ? 'Signing out…' : 'Sign out'}</button></form>
    {exit.message && <p role="status">{exit.message}</p>}
  </>;
}
