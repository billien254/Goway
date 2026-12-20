import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests', workers: 1,
  use: { baseURL: 'http://127.0.0.1:3110', launchOptions: process.env.GOWAY_CHROMIUM ? { executablePath: process.env.GOWAY_CHROMIUM } : {} },
  webServer: { command: 'npm run start -- --hostname 127.0.0.1 --port 3110', url: 'http://127.0.0.1:3110', timeout: 30000, env: { GOWAY_STAGING_SIGN_IN: '', GOWAY_STAGING_ORIGIN: '', GOWAY_SUPABASE_URL: '', GOWAY_SUPABASE_PUBLISHABLE_KEY: '' } },
});
