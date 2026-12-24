// A deliberately local-only static test server, not production hosting.
import { createServer } from 'node:http';
import { readFile, lstat } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)),'../dist/goway-static-pilot');
if (!(await lstat(root)).isDirectory()) throw Error('Build the static pilot first.');
const headerLines = (await readFile(join(root,'_headers'),'utf8')).trim().split('\n');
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
createServer(async(req,res)=>{
  try {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1:'+port);
    let name = decodeURIComponent(url.pathname);
    if (name === '/') name='/index.html';
    const path = resolve(root,'.'+name);
    // No directory listings, symlinks, control files or application API.
    const inside = path.startsWith(root+sep) && !name.includes('\\') && !name.includes('\0') && name !== '/_headers';
    const file = inside && types[extname(path)] && await lstat(path).catch(()=>null);
    const found = (req.method==='GET'||req.method==='HEAD') && !!file && file.isFile() && !file.isSymbolicLink();
    const status = found ? 200 : 404;
    const data = await readFile(found?path:join(root,'404.html'));
    res.writeHead(status,{...headers,'Content-Type':found?types[extname(path)]:'text/html; charset=utf-8',
      'Cache-Control':'public, max-age=0, must-revalidate','Content-Length':data.length});
    res.end(req.method==='HEAD'?undefined:data);
  } catch {
    res.writeHead(400,{'Content-Type':'text/plain','Cache-Control':'no-store'});
    res.end('Invalid request');
  }
}).listen(port,'127.0.0.1',()=>console.log('Local static GoWay fixture at http://127.0.0.1:'+port));
