// Strip synthetic login details and any ambient credentials from Next's environment.
const {spawn}=require('node:child_process');
const trial=process.env.GOWAY_TRIAL_BROWSER_DISPOSABLE==='1';
const env={PATH:process.env.PATH,HOME:process.env.HOME,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',
  GOWAY_BROWSER_DISPOSABLE:'1',GOWAY_REAL_PROVIDER_PRELOAD:'1',
  GOWAY_LOCAL_API_URL:process.env.GOWAY_LOCAL_API_URL,GOWAY_LOCAL_ANON_KEY:process.env.GOWAY_LOCAL_ANON_KEY,
  GOWAY_BROWSER_TRIP:process.env.GOWAY_BROWSER_TRIP,GOWAY_STAGING_SIGN_IN:'1',GOWAY_STAGING_TRIP_COMPLETION:trial?'0':'1',
  GOWAY_TRIAL_BROWSER_DISPOSABLE:trial?'1':'0',GOWAY_STAGING_TRIAL:trial?'1':'0',
  GOWAY_STAGING_ORIGIN:'http://127.0.0.1:3114',GOWAY_SUPABASE_URL:'https://gowaydisposable.supabase.co',
  GOWAY_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_disposablefixtureonly'};
if(process.env.GOWAY_BROWSER_DISPOSABLE!=='1') throw Error('Disposable browser opt-in required');
const child=spawn(process.execPath,['--require','./tests/disposable-provider.cjs',
  '../../node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3114'],{env,stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal));
child.on('exit',code=>process.exit(code??1));
