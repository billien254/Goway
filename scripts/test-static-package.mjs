// Run against the extracted archive in a fresh path with spaces.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { sha256 } from './verify-static-pilot.mjs';

const cwd = resolve(process.argv[2] ?? '');
const dist = join(cwd,'dist');
const build = sha256(await readFile(join(dist,'goway-static-pilot.sha256')));
const html = join(dist,'goway-static-pilot','index.html');
const original = await readFile(html);
const children = new Set();
function start() {
  const windows = process.platform === 'win32';
  const child = windows ? spawn('cmd.exe',['/d','/s','/c','call START-WINDOWS.bat --ci'],{cwd}) :
    spawn(process.execPath,['scripts/serve-static-pilot.mjs'],{cwd});
  children.add(child);
  let stdout='',stderr='';
  child.stdout.on('data',data=>stdout+=data);
  child.stderr.on('data',data=>stderr+=data);
  const done = new Promise((resolve,reject)=>{
    child.once('error',reject);
    child.once('close',code=>{children.delete(child);resolve(code);});
  });
  const state = () => ({stdout,stderr});
  return {child,done,state};
}
async function until(predicate,what) {
  for(let n=0;n<150;n++) {
    if(await predicate()) return;
    await delay(100);
  }
  throw Error('Timed out: '+what);
}
async function exited(run,pattern) {
  const code = await Promise.race([run.done,delay(15000,undefined,{ref:false}).then(()=>null)]);
  assert.notEqual(code,null,'Process did not exit.');
  assert.notEqual(code,0);
  assert.match(run.state().stderr,pattern);
  assert.doesNotMatch(run.state().stdout,/READY:/);
}
async function stop(run) {
  if(!children.has(run.child)) return;
  if(process.platform==='win32') {
    // Stop only this QA-owned cmd process and its descendants, never an existing server.
    const result = spawnSync('taskkill.exe',['/PID',String(run.child.pid),'/T','/F'],{encoding:'utf8'});
    assert.equal(result.status,0,result.stdout+result.stderr);
  } else run.child.kill('SIGTERM');
  await run.done;
}
try {
  await writeFile(html,Buffer.concat([original,Buffer.from('tamper')]));
  await exited(start(),/Checksum mismatch/);
  await writeFile(html,original);
  await rm(html);
  await exited(start(),/asset missing/);
  await writeFile(html,original);
  const extra=join(dist,'goway-static-pilot','unexpected.txt');
  await writeFile(extra,'not in manifest');
  await exited(start(),/Unexpected asset/);
  await rm(extra);
  console.log('Corrupt, missing, and extra assets refused before listen.');

  const server=start();
  await until(()=>server.state().stdout.includes('READY:'),'ready');
  assert.ok(server.state().stdout.includes(build));
  const endpoint='http://127.0.0.1:3116';
  const receipt=await fetch(endpoint+'/__goway_build.json',{signal:AbortSignal.timeout(5000)});
  assert.equal(receipt.status,200);
  assert.equal(receipt.headers.get('cache-control'),'no-store');
  assert.deepEqual(await receipt.json(),{build,scope:'fictional-local-only'});
  const home=await fetch(endpoint+'/',{signal:AbortSignal.timeout(5000)});
  assert.equal(home.headers.get('x-goway-pilot-build'),build);
  assert.equal(home.headers.get('cache-control'),'no-store');
  assert.equal(sha256(Buffer.from(await home.arrayBuffer())),sha256(original));
  assert.equal((await fetch(endpoint+'/_headers')).status,404);
  assert.equal((await fetch(endpoint+'/staging/workspace')).status,404);
  await exited(start(),/port 3116 is already in use/);
  assert.equal((await (await fetch(endpoint+'/__goway_build.json')).json()).build,build);
  console.log('Exact packaged build served; occupied port refused without stopping the first preview.');
  await stop(server);
  await until(async()=>{try {await fetch(endpoint+'/',{signal:AbortSignal.timeout(500)});return false;}catch{return true;}},'server stopped');
  console.log('Stopping the owned launcher leaves the local preview unavailable.');
} finally {
  for(const child of children) {
    if(process.platform==='win32') spawnSync('taskkill.exe',['/PID',String(child.pid),'/T','/F']);
    else child.kill('SIGTERM');
  }
}
