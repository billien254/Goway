// Read local CLI status from stdin; never log the JSON or export credentials to CI.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

try {
  const { API_URL, DB_URL, ANON_KEY, SERVICE_ROLE_KEY } = JSON.parse(readFileSync(0, 'utf8'));
  const env = { PATH: process.env.PATH, GOWAY_DISPOSABLE_SUPABASE: '1' };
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
    { env, timeout: 120_000, encoding: 'utf8' });
  if (run.status !== 0 || run.stdout.trim() !== 'Disposable Supabase workspace and trip completion integration passed.') {
    // Deliberately omit raw output from the public CI log. Run the harness manually
    // on a private local runner if more diagnostic detail is needed.
    // Only known phase labels, never assertions, raw output, credentials or tokens.
    const phase = run.stderr?.match(/^Disposable fixture phase failed: (fixture-setup|workspace-access|rpc-access|rpc-validation|rpc-recording|rpc-concurrency|rpc-persistence|revocation|cleanup)$/m)?.[1];
    if (phase) console.error('Disposable fixture phase failed: ' + phase);
    throw new Error('Workspace harness failed');
  }
  console.log('Disposable Supabase workspace and trip completion integration passed.');
} catch {
  console.error('Local workspace test failed. Check the CLI status and rerun locally for diagnostic detail.');
  process.exitCode = 1;
}
