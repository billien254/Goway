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
      <WorkspaceForms tripRecording={process.env.GOWAY_STAGING_TRIP_COMPLETION === '1'} trial={process.env.GOWAY_STAGING_TRIAL === '1'} />
    </section>
  </main>;
}
