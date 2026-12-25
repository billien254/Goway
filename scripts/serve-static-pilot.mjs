// A deliberately local-only static test server, not production hosting.
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifiedPilot } from './verify-static-pilot.mjs';

if (process.versions.node.split('.')[0] !== '24') throw Error('GoWay walkthrough requires Node.js 24.');
const dist = resolve(dirname(fileURLToPath(import.meta.url)),'../dist');
const {files,build} = await verifiedPilot(join(dist,'goway-static-pilot'),join(dist,'goway-static-pilot.sha256'));
const headerLines = files.get('_headers').toString('utf8').trim().split('\n');
if (headerLines.shift()?.trim() !== '/*') throw Error('Expected one static header rule');
const headers = Object.fromEntries(headerLines.map(line=>{
  const i = line.indexOf(':');
  if(i < 1) throw Error('Invalid local header rule');
  return [line.slice(0,i).trim(),line.slice(i+1).trim()];
}));
const types = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.txt':'text/plain; charset=utf-8','.json':'application/json',
  '.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
const port = 3116;
const server = createServer((req,res)=>{
  try {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1:'+port);
    const name = decodeURIComponent(url.pathname).slice(1) || 'index.html';
    const readable = req.method==='GET'||req.method==='HEAD';
    const isBuild = readable && name === '__goway_build.json';
    const found = readable && name !== '_headers' && !name.includes('\\') && !!types[extname(name)] && files.has(name);
    const data = isBuild ? Buffer.from(JSON.stringify({build,scope:'fictional-local-only'})+'\n') : files.get(found?name:'404.html');
    res.writeHead(isBuild||found ? 200 : 404,{...headers,'Content-Type':isBuild?types['.json']:found?types[extname(name)]:types['.html'],
      'X-GoWay-Pilot-Build':build,'Cache-Control':'no-store','Content-Length':data.length});
    res.end(req.method==='HEAD'?undefined:data);
  } catch {
    res.writeHead(400,{'Content-Type':'text/plain','Cache-Control':'no-store'});
    res.end('Invalid request');
  }
});
server.on('error',error=>{
  console.error(error.code === 'EADDRINUSE'
    ? 'GoWay could not start: port 3116 is already in use. Close the previous preview yourself, then retry. Do not open the old page.'
    : 'GoWay could not start: '+error.message);
  process.exitCode = 1;
});
server.listen(port,'127.0.0.1',()=>{
  console.log('GoWay verified build: '+build);
  console.log('READY: http://127.0.0.1:'+port+'/');
  console.log('Fictional local demo only. Check /__goway_build.json in your browser to confirm the build. Press Ctrl+C to stop.');
});
