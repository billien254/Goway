import Link from 'next/link';
import { currentStagingConfig } from '../../server/staging-client';
import { SignInForm } from './forms';

export const dynamic = 'force-dynamic';

export default async function StagingSignIn({ searchParams }: { searchParams: Promise<{ ended?: string }> }) {
  const enabled = !!currentStagingConfig();
  return <main className="stage-shell">
    <Link href="/">Back to fixture demo</Link>
    <section className="card">
      <p className="label">GOWAY · INVITATION-ONLY STAGING</p>
      <h1>Staging sign-in</h1>
      {enabled ? <>
        <p>Use a test account assigned by your staging administrator. Do not enter customer data.</p>
        {(await searchParams).ended === 'browser' && <p role="status">Signed out of this browser. The server could not confirm remote session revocation.</p>}
        <details className="stage-help"><summary>Getting started with staging</summary><p>Use the fictional email and password your administrator assigned. After signing in, load your workspaces and select one you are authorized to use. Do not enter real customer information; there is no public signup. If access is denied, contact your administrator instead of retrying repeatedly.</p></details>
        <SignInForm />
      </> : <p>Staging sign-in is not enabled.</p>}
    </section>
  </main>;
}
