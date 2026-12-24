import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { currentStagingConfig, sessionName } from '../../../server/staging-client';
import { WorkspaceForms } from '../forms';

export const dynamic = 'force-dynamic';

export default async function StagingWorkspace() {
  if (!currentStagingConfig()) redirect('/staging');
  const jar = await cookies();
  // This is only a display gate for the empty shell. Actions verify identity and RLS.
  if (!jar.has(sessionName) && !jar.has(sessionName + '.0')) redirect('/staging');
  return <main className="stage-shell">
    <Link href="/staging">Staging sign-in</Link>
    <section className="card">
      <p className="label">GOWAY · INVITATION-ONLY STAGING</p>
      <h1>Choose a workspace</h1>
      <p>Load your assigned workspaces. Access is checked again when you open one.</p>
      <details className="stage-help"><summary>Workspace walkthrough</summary><ol>
        <li>Choose Load my workspaces, select your authorized workspace, and choose Open workspace. Refresh to recheck access if a role changes.</li>
        <li>Use only fictional records. Compare planned and actual EAT dates, distance and fuel; unavailable means unknown, not zero. Drivers see assigned records only.</li>
        {process.env.GOWAY_STAGING_TRIP_COMPLETION === '1' && <li>For an authorized open trip, record actual start/end in Nairobi time and measured distance, consumed fuel and attributed cost. Leave unknown metrics blank. If save is not confirmed, retry the same frozen input or inspect the current record.</li>}
        {process.env.GOWAY_STAGING_TRIAL === '1' && <li>Check trial status and start an eligible fictional grant. Organization administrators can start organization trials. Review expiry in EAT; no charge or auto-renewal.</li>}
        <li>Sign out when done. This is synthetic staging, not a live fleet, payments or production account.</li>
      </ol></details>
      <WorkspaceForms tripRecording={process.env.GOWAY_STAGING_TRIP_COMPLETION === '1'} trial={process.env.GOWAY_STAGING_TRIAL === '1'} />
    </section>
  </main>;
}
