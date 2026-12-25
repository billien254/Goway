// Verify the exact static artifact before packaging or listening on loopback.
import { createHash } from 'node:crypto';
import { lstat, readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export async function verifiedPilot(root, manifestPath) {
  const rootStat = await lstat(root);
  const manifestStat = await lstat(manifestPath);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink() || !manifestStat.isFile() || manifestStat.isSymbolicLink()) {
    throw Error('Expected real fixture directory and checksum manifest.');
  }
  const manifest = await readFile(manifestPath);
  const expected = new Map(), folded = new Set();
  for (const line of manifest.toString('utf8').trimEnd().split('\n')) {
    const match = /^([a-f0-9]{64})  ([a-zA-Z0-9_.\/-]+)$/.exec(line);
    if (!match) throw Error('Invalid checksum manifest.');
    const [, digest, name] = match;
    if (name.split('/').some(part => !part || part === '.' || part === '..' || part.endsWith('.')) ||
        folded.has(name.toLowerCase())) throw Error('Invalid or duplicate asset path: ' + name);
    folded.add(name.toLowerCase());
    expected.set(name, digest);
  }
  if (!expected.has('index.html') || !expected.has('404.html') || !expected.has('_headers') || expected.size > 20000)
    throw Error('Incomplete fixture checksum manifest.');
  const files = new Map();
  let total = 0;
  async function scan(dir) {
    for (const entry of await readdir(dir, {withFileTypes:true})) {
      const path = join(dir,entry.name);
      const name = relative(root,path).replaceAll('\\','/');
      if (entry.isSymbolicLink()) throw Error('Unexpected symlink: ' + name);
      if (entry.isDirectory()) {
        await scan(path);
      } else {
        if (!entry.isFile() || !expected.has(name)) throw Error('Unexpected asset: ' + name);
        const stat = await lstat(path);
        if (!stat.isFile() || stat.isSymbolicLink() || total + stat.size > 16*1024*1024) throw Error('Invalid or oversized fixture: ' + name);
        const data = await readFile(path);
        total += data.length;
        if (total > 16*1024*1024 || sha256(data) !== expected.get(name)) throw Error('Checksum mismatch: ' + name);
        files.set(name,data);
      }
    }
  }
  await scan(root);
  if (files.size !== expected.size) throw Error('Fixture asset missing.');
  return {files, manifest, build: sha256(manifest)};
}
