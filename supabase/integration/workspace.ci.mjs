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
    { env, timeout: browser || trial ? 300_000 : 120_000, encoding: 'utf8' });
  const expected = 'Disposable Supabase workspace and trip completion integration passed.' + (browser ? '\nDisposable Auth/PostgREST browser trip integration passed.' : '') +
    (trial ? '\nDisposable Auth/PostgREST trial grant integration passed.' : '');
  if (run.status !== 0 || run.stdout.trim() !== expected) {
    // Deliberately omit raw output from the public CI log. Run the harness manually
    // on a private local runner if more diagnostic detail is needed.
    // Only known phase labels, never assertions, raw output, credentials or tokens.
    const phase = run.stderr?.match(/^Disposable fixture phase failed: (fixture-setup|workspace-access|rpc-access|rpc-validation|rpc-recording|rpc-concurrency|rpc-persistence|trial-setup|trial-access|trial-concurrency|trial-persistence|trial-revocation|browser-recording|browser-revocation|revocation|cleanup)$/m)?.[1];
    if (phase) console.error('Disposable fixture phase failed: ' + phase);
    const checkpoint=run.stderr?.match(/^Disposable browser checkpoint: (startup|driver-signin|driver-workspace|driver-input|driver-first-save|driver-replay|driver-reload|dispatcher-read|foreign-read|revoked-read)$/m)?.[1];
    if(checkpoint) console.error('Disposable browser checkpoint: '+checkpoint);
    throw new Error('Workspace harness failed');
  }
  console.log(expected);
} catch {
  console.error('Local workspace test failed. Check the CLI status and rerun locally for diagnostic detail.');
  process.exitCode = 1;
}
