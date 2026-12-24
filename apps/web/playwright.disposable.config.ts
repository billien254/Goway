import { defineConfig } from '@playwright/test';
if(process.env.GOWAY_BROWSER_DISPOSABLE!=='1') throw Error('Run only through disposable fixture harness.');
export default defineConfig({
  testDir:'./tests', testMatch:process.env.GOWAY_TRIAL_BROWSER_DISPOSABLE==='1' ? 'disposable-trial.browser.ts' : 'disposable-trip.browser.ts', workers:1, retries:0,
  use:{baseURL:'http://127.0.0.1:3114',timezoneId:'America/Los_Angeles',trace:'off',screenshot:'off',video:'off',
    launchOptions:{executablePath:process.env.GOWAY_CHROMIUM || undefined,
      env:{PATH:process.env.PATH,HOME:process.env.HOME,XDG_CACHE_HOME:process.env.XDG_CACHE_HOME}}},
  webServer:{command:'node ./tests/disposable-server.cjs',url:'http://127.0.0.1:3114/staging',reuseExistingServer:false,timeout:30000},
});
