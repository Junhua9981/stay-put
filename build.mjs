import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
const base = { bundle: true, minify: true, target: ['es2020', 'safari15'], logLevel: 'warning' };
await build({ ...base, entryPoints: ['src/index.ts'], format: 'esm', outfile: 'dist/index.js' });
await build({ ...base, entryPoints: ['src/auto.ts'], format: 'iife', outfile: 'dist/auto.js' });
for (const f of ['index.js', 'auto.js']) {
  const size = gzipSync(readFileSync('dist/' + f)).length;
  console.log(f, size, 'bytes gzip');
  if (size > 2048) throw new Error(f + ' is over the 2 KB budget');
}
