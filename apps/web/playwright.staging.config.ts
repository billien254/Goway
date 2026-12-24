import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests', testMatch: 'staging-enabled.browser.ts', workers: 1,
  use: { baseURL: 'http://127.0.0.1:3112', timezoneId: process.env.GOWAY_TEST_BROWSER_TZ ?? 'America/Los_Angeles',
    launchOptions: process.env.GOWAY_CHROMIUM ? { executablePath: process.env.GOWAY_CHROMIUM } : {} },
  webServer: { command: 'node --require ./tests/staging-provider.cjs ../../node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3112',
    url: 'http://127.0.0.1:3112/staging', timeout: 30000,
    env: { GOWAY_STAGING_SIGN_IN: '1', GOWAY_STAGING_TRIP_COMPLETION: '1', GOWAY_STAGING_TRIAL: process.env.GOWAY_TEST_TRIAL_DISABLED === '1' ? '0' : '1', GOWAY_STAGING_ORIGIN: 'http://127.0.0.1:3112',
      GOWAY_SUPABASE_URL: 'https://gowayfixture.supabase.co', GOWAY_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_syntheticfixtureonly' } },
});
