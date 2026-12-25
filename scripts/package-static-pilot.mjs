// Prepare a fresh, dependency-free folder from the already-reviewed static build.
// ZIP this folder using the OS archive tool; never package the repository.
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifiedPilot } from './verify-static-pilot.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)),'..');
if (process.argv.length !== 3) throw Error('Usage: node scripts/package-static-pilot.mjs NEW_FOLDER');
const out = resolve(process.argv[2]);
const {files,manifest,build} = await verifiedPilot(join(root,'dist/goway-static-pilot'),join(root,'dist/goway-static-pilot.sha256'));
await mkdir(out); // Never overwrite or merge with an old package.
const assets = join(out,'dist/goway-static-pilot');
await mkdir(assets,{recursive:true});
for (const [name,data] of files) {
  const dest = join(assets,name);
  await mkdir(dirname(dest),{recursive:true});
  await writeFile(dest,data,{flag:'wx'});
}
await writeFile(join(out,'dist/goway-static-pilot.sha256'),manifest,{flag:'wx'});
await mkdir(join(out,'scripts'));
for(const name of ['serve-static-pilot.mjs','verify-static-pilot.mjs'])
  await copyFile(join(root,'scripts',name),join(out,'scripts',name));
await writeFile(join(out,'START-WINDOWS.bat'),[
  '@echo off','setlocal','cd /d "%~dp0" || exit /b 1',
  'where node.exe >nul 2>&1','if errorlevel 1 (',
  '  echo Node.js 24 is required. Install it from https://nodejs.org/ and retry.',
  '  if /i not "%~1"=="--ci" pause','  exit /b 1',')',
  'node scripts\\serve-static-pilot.mjs','set "RC=%ERRORLEVEL%"',
  'if /i not "%~1"=="--ci" pause','exit /b %RC%',''
].join('\r\n'),{flag:'wx'});
await writeFile(join(out,'READ-ME-FIRST.txt'),[
  'GoWay local walkthrough - fictional data only','',
  'Requires Node.js 24; no npm install, account, subscription, or network service is needed to run.',
  'Extract the whole ZIP into a NEW folder. On Windows double-click START-WINDOWS.bat.',
  'Wait for READY before opening the printed URL. Keep the console open during the walkthrough.',
  'If port 3116 is occupied, close your previous preview yourself. Never use an old page as evidence.',
  'Compare the build below to http://127.0.0.1:3116/__goway_build.json (after READY).',
  'Build SHA-256: '+build,
  'Press Ctrl+C or close the console to stop. This does not install an app or host it online.',
  'Personal, Business and Commercial are fictional demo experiences, not live navigation, tracking or billing.',
  'The build checksum detects accidental corruption/mix-ups, not a signed release or third-party authentication.',''
].join('\r\n'),{flag:'wx'});
const checked = await verifiedPilot(assets,join(out,'dist/goway-static-pilot.sha256'));
if(checked.build !== build) throw Error('Package build mismatch.');
console.log('GoWay packaged build: '+build);
