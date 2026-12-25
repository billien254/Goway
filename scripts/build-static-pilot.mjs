import { createHash } from 'node:crypto';
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Build the fictional home screen in a fresh project, not the dynamic web app.
// This is a local/offline build command only: no deploy, account or provider.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const target = join(dist, 'goway-static-pilot');
const checksum = join(dist, 'goway-static-pilot.sha256');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const require = createRequire(join(root, 'package.json'));
const sources = [
  'app/layout.tsx', 'app/page.tsx', 'app/Pilot.tsx', 'app/PilotInstall.tsx', 'app/style.css',
  'public/goway-pilot.webmanifest', 'public/pilot-icons/apple-touch-180.png',
  'public/pilot-icons/icon-192.png', 'public/pilot-icons/icon-512.png', 'public/pilot-icons/maskable-512.png',
].map(file => [join('apps/web',file),file]);
sources.push(['packages/domain/src/index.ts','domain/index.ts'],['scripts/static-pilot/_headers','public/_headers']);
const forbidden = /GOWAY_STAGING_|GOWAY_SUPABASE_|EXPO_PUBLIC_GOWAY_|__Host-goway-stage-session|record_trip_completion|sb_publishable_|sb_secret_|sbp_[a-z0-9]{30}|\.supabase\.co|\/auth\/v1\/token|\/rest\/v1\/rpc\/|\/staging\/workspace|\/api\/workspace/i;
const lock = JSON.parse(await readFile(join(root,'package-lock.json'),'utf8'));
const web = JSON.parse(await readFile(join(root,'apps/web/package.json'),'utf8'));
const dependencies = Object.fromEntries(['next','react','react-dom'].map(name => {
  const version = web.dependencies[name];
  if (lock.packages['node_modules/' + name]?.version !== version ||
      require(name + '/package.json').version !== version) throw Error('Run npm ci from the repository root first: ' + name);
  return [name,version];
}));
await mkdir(dist,{recursive:true});
if (!(await lstat(dist)).isDirectory() || (await lstat(dist)).isSymbolicLink()) throw Error('dist must be a real directory');
const work = await mkdtemp(join(dist,'static-pilot-build-'));
try {
  for (const [source,dest] of sources) {
    const path = join(root,source);
    const stats = await lstat(path);
    if (!stats.isFile() || stats.isSymbolicLink()) throw Error('Invalid static pilot source: ' + source);
    await mkdir(dirname(join(work,dest)),{recursive:true});
    await copyFile(path,join(work,dest));
  }
  await writeFile(join(work,'package.json'),JSON.stringify({name:'goway-static-pilot-build',private:true,version:'0.1.0',dependencies}));
  const tsconfig = JSON.parse(await readFile(join(root,'apps/web/tsconfig.json'),'utf8'));
  tsconfig.compilerOptions.paths = {'@goway/domain':['./domain/index.ts']};
  await writeFile(join(work,'tsconfig.json'),JSON.stringify(tsconfig));
  await writeFile(join(work,'next.config.mjs'), 'export default '+JSON.stringify({output:'export',poweredByHeader:false,experimental:{cpus:2},turbopack:{root}})+';\n');
  // Use only explicitly needed execution variables, not any application config,
  // public env variables, service keys, credentials or .env files from the shell.
  // Installed dependencies come from the root lockfile, not another npm install.
  const env = Object.fromEntries(['PATH','SystemRoot','WINDIR','TEMP','TMP','TMPDIR','LANG','LC_ALL']
    .filter(key => process.env[key] !== undefined).map(key => [key,process.env[key]]));
  Object.assign(env,{CI:'1',NEXT_TELEMETRY_DISABLED:'1',NODE_ENV:'production',
    HOME:work,USERPROFILE:work,XDG_CONFIG_HOME:join(work,'config'),XDG_CACHE_HOME:join(work,'cache')});
  const result = spawnSync(process.execPath,[require.resolve('next/dist/bin/next'),'build'],{cwd:work,env,stdio:'inherit'});
  if (result.error || result.status !== 0) throw Error('Static export failed; no new artifact published locally');
  const out = join(work,'out');
  // Permit only static presentation files and generated Next client/RSC assets.
  // The output is not a copy of .next, the build project or the repository.
  const hashes = [];
  let bytes = 0, largest = 0;
  async function inspect(dir) {
    for (const entry of await readdir(dir,{withFileTypes:true})) {
      const path = join(dir,entry.name);
      const rel = relative(out,path).replaceAll('\\','/');
      if (entry.isSymbolicLink()) throw Error('Unexpected symlink: ' + rel);
      if (entry.isDirectory()) {
        if (!/^(_next(?:\/.*)?|_not-found(?:\/.*)?|pilot-icons)$/.test(rel)) throw Error('Unexpected export directory: ' + rel);
        await inspect(path);
        continue;
      }
      if (!entry.isFile() || !( /^(index|404|_not-found)\.html$/.test(rel) ||
          /^(_next\/static\/[^/]+\/|_next\/static\/chunks\/).+\.(js|css|woff2|json)$/.test(rel) ||
          /^(?:_not-found\/)?__next\.[a-zA-Z0-9_.-]+\.txt$/.test(rel) ||
          // Windows Next export uses a nested segment for this exact not-found RSC file.
          rel === '_not-found/__next._not-found/__PAGE__.txt' ||
          /^(?:index|_not-found)\.txt$/.test(rel) ||
          rel === '_headers' ||
          rel === 'goway-pilot.webmanifest' ||
          /^pilot-icons\/(apple-touch-180|icon-192|icon-512|maskable-512)\.png$/.test(rel))) throw Error('Unexpected export file: ' + rel);
      const data = await readFile(path);
      if (!/\.(png|woff2)$/.test(rel) && forbidden.test(data.toString('utf8'))) throw Error('Unexpected protected-service marker: ' + rel);
      bytes += data.length; largest = Math.max(largest,data.length);
      hashes.push([rel,sha(data)]);
    }
  }
  await inspect(out);
  const names = new Set(hashes.map(([file])=>file));
  for (const file of ['index.html','404.html',...sources.filter(([,d])=>d.startsWith('public/')).map(([,d])=>d.slice(7))])
    if (!names.has(file)) throw Error('Missing required export file: ' + file);
  if (hashes.length > 20000 || largest > 25*1024*1024) throw Error('Static assets exceed candidate free host limits');
  hashes.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  // Replace only the named generated output after successful inspection.
  for (const path of [target,checksum]) {
    const stat = await lstat(path).catch(error=>{if(error.code==='ENOENT')return null;throw error;});
    if (stat?.isSymbolicLink()) throw Error('Refusing to replace symlink: ' + path);
  }
  await rm(target,{recursive:true,force:true});
  await rename(out,target);
  await writeFile(checksum,hashes.map(([file,digest])=>digest+'  '+file).join('\n')+'\n');
  console.log('Static fictional pilot ready locally:', hashes.length,'files,',bytes,'bytes, largest',largest,'bytes');
  console.log('Only publish the reviewed static folder after separate owner approval. SHA-256 manifest:',relative(root,checksum));
} finally {
  await rm(work,{recursive:true,force:true});
}
