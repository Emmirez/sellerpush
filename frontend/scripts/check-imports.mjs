// Verifies every relative import in src/ resolves to a real file (run: npm run lint:imports).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = resolve(process.argv[2] || 'src');
const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(jsx?|mjs)$/.test(f)) files.push(p);
  }
})(root);

let bad = 0;
const re = /(?:import|export)[^'"]*?from\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g;
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(re)) {
    const spec = m[1] || m[2];
    const target = resolve(dirname(f), spec);
    if (!existsSync(target)) { console.error(`✗ ${f.replace(root, 'src')} → ${spec}`); bad += 1; }
  }
}
console.log(bad ? `${bad} broken import(s)` : `✓ ${files.length} files, all relative imports resolve`);
process.exit(bad ? 1 : 0);
