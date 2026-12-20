import assert from 'node:assert/strict';
import test from 'node:test';
import { stagingConfig, validOrgId, validWorkspaceName } from './staging-config.ts';

const env = { GOWAY_STAGING_SIGN_IN: '1', GOWAY_STAGING_ORIGIN: 'https://staging.example.test',
  GOWAY_SUPABASE_URL: 'https://pilot.supabase.co', GOWAY_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abcdefghijklmnop' };

test('staging requires an explicit opt-in, canonical site and publishable provider config', () => {
  assert.equal(stagingConfig(env)?.site, env.GOWAY_STAGING_ORIGIN);
  assert.equal(stagingConfig({ ...env, GOWAY_STAGING_SIGN_IN: '0' }), null);
  assert.equal(stagingConfig({ ...env, GOWAY_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_example' }), null);
  assert.equal(stagingConfig({ ...env, GOWAY_SUPABASE_URL: 'http://127.0.0.1:54321' }), null);
  for (const site of ['https://staging.example.test/path','https://staging.example.test/#fragment',
    'https://staging.example.test/?q=1','https://foo:bar@staging.example.test','http://staging.example.test',
    'http://localhost:3112','https://']) {
    assert.equal(stagingConfig({ ...env, GOWAY_STAGING_ORIGIN: site }), null, site);
  }
  assert.equal(stagingConfig({ ...env, GOWAY_STAGING_ORIGIN: 'http://127.0.0.1:3112' })?.site,
    'http://127.0.0.1:3112');
});

test('workspace fields must be well-formed and bounded', () => {
  assert.equal(validOrgId('223a0000-441b-4de0-8700-0020c16bc230'), true);
  assert.equal(validOrgId('x,or(*)'), false);
  assert.equal(validWorkspaceName('  '), false);
  assert.equal(validWorkspaceName('a'.repeat(121)), false);
  assert.equal(validWorkspaceName('Synthetic Alpha'), true);
});
