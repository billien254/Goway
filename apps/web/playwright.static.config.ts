import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests',
  testMatch:['pilot.spec.ts','pwa.spec.ts','static-isolation.browser.ts'],
  workers:1,
  use:{baseURL:'http://127.0.0.1:3116',launchOptions:process.env.GOWAY_CHROMIUM?{executablePath:process.env.GOWAY_CHROMIUM}:{}},
  webServer:{command:'node ../../scripts/serve-static-pilot.mjs',url:'http://127.0.0.1:3116',timeout:30000,reuseExistingServer:false},
});
