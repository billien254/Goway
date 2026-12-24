// Read local CLI status from stdin; never log the JSON or export credentials to CI.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

try {
  const { API_URL, DB_URL, ANON_KEY, SERVICE_ROLE_KEY } = JSON.parse(readFileSync(0, 'utf8'));
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, GOWAY_DISPOSABLE_SUPABASE: '1' };
  const browser = process.env.GOWAY_BROWSER_DISPOSABLE === '1';
  if (browser) env.GOWAY_BROWSER_DISPOSABLE = '1';
  const trial = process.env.GOWAY_TRIAL_DISPOSABLE === '1';
  if (trial) env.GOWAY_TRIAL_DISPOSABLE = '1';
  const nativeIdentity=process.env.GOWAY_NATIVE_IDENTITY_DISPOSABLE==='1';
  if(nativeIdentity) env.GOWAY_NATIVE_IDENTITY_DISPOSABLE='1';
  const nativeCompletion=process.env.GOWAY_NATIVE_COMPLETION_DISPOSABLE==='1';
  if(nativeCompletion){if(!nativeIdentity)throw Error('Native completion requires native identity fixtures');env.GOWAY_NATIVE_COMPLETION_DISPOSABLE='1';}
  const trialBrowser=process.env.GOWAY_TRIAL_BROWSER_DISPOSABLE==='1';
  if (trialBrowser) { if(!trial) throw Error('Trial browser requires trial fixtures'); env.GOWAY_TRIAL_BROWSER_DISPOSABLE='1'; }
  for (const [key, value] of Object.entries({
    GOWAY_LOCAL_API_URL: API_URL,
    GOWAY_LOCAL_DB_URL: DB_URL,
    GOWAY_LOCAL_ANON_KEY: ANON_KEY,
    GOWAY_LOCAL_SERVICE_ROLE_KEY: SERVICE_ROLE_KEY,
  })) {
    if (typeof value !== 'string' || !value) throw new Error('Missing local CLI value');
    env[key] = value;
  }
  const run = spawnSync(process.execPath, ['supabase/integration/workspace.local.mjs'],
    { env, timeout: trialBrowser ? 420_000 : browser || trial || nativeIdentity ? 300_000 : 120_000, encoding: 'utf8' });
  const expected = 'Disposable Supabase workspace and trip completion integration passed.' + (browser ? '\nDisposable Auth/PostgREST browser trip integration passed.' : '') +
    (trial ? '\nDisposable Auth/PostgREST trial grant integration passed.' : '') +
    (trialBrowser ? '\nDisposable Auth/PostgREST browser trial integration passed.' : '') +
    (nativeIdentity ? '\nDisposable Auth/PostgREST native session controller integration passed.' : '') +
    (nativeCompletion ? '\nDisposable Auth/PostgREST native trip completion replay and persisted readback passed.' : '');
  if (run.status !== 0 || run.stdout.trim() !== expected) {
    // Deliberately omit raw output from the public CI log. Run the harness manually
    // on a private local runner if more diagnostic detail is needed.
    // Only known phase labels, never assertions, raw output, credentials or tokens.
    const phase = run.stderr?.match(/^Disposable fixture phase failed: (fixture-setup|workspace-access|rpc-access|rpc-validation|rpc-recording|rpc-concurrency|rpc-persistence|trial-setup|trial-access|trial-concurrency|trial-persistence|trial-revocation|trial-browser-setup|trial-browser-recording|trial-browser-revocation|browser-recording|browser-revocation|native-identity|revocation|cleanup)$/m)?.[1];
    if (phase) console.error('Disposable fixture phase failed: ' + phase);
    const checkpoint=run.stderr?.match(/^Disposable browser checkpoint: (startup|driver-signin|driver-workspace|driver-input|driver-first-save|driver-replay|driver-reload|dispatcher-read|foreign-read|revoked-read|trial-admin-signin|trial-personal-ready|trial-personal-start|trial-personal-retry|trial-personal-refresh|trial-org-start|trial-org-switch|trial-driver-read|trial-foreign-read|trial-revoked-read)$/m)?.[1];
    if(checkpoint) console.error('Disposable browser checkpoint: '+checkpoint);
    const nativeCheckpoint=run.stderr?.match(/^Disposable native checkpoint: (native-cold-start|native-signin-a|native-open-alpha|native-alpha-trips|native-revocation|native-signout-a|native-signin-b|native-beta-trips|native-midread-role|native-role-change|native-temporary|native-signout-b|native-driver-c|native-complete-denied|native-complete-uncertain|native-complete-replay|native-complete-readback|native-state-boundary|native-cold-reopen)$/m)?.[1];
    if(nativeCheckpoint) console.error('Disposable native checkpoint: '+nativeCheckpoint);
    throw new Error('Workspace harness failed');
  }
  console.log(expected);
} catch {
  console.error('Local workspace test failed. Check the CLI status and rerun locally for diagnostic detail.');
  process.exitCode = 1;
}
