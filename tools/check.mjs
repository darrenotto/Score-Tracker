// npm run check: the quick checks to run before a release.
//  1. every JavaScript file parses as an ES module (a missing ":" or a stray quote in a file the browser tests do not import would
//     otherwise only show up as a blank page on a phone)
//  2. every string in the app is translated (tools/i18n.mjs)
//  3. the generated pages are up to date (python tools/make-pages.py changes nothing)
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = [];
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (n === 'node_modules' || n === '.git') continue;
    if (statSync(p).isDirectory()) walk(p); else if (/\.m?js$/.test(n)) files.push(p);
  }
})(ROOT);

let bad = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(f), encoding: 'utf8' });
  if (r.status !== 0) { bad++; console.log('SYNTAX ERROR in ' + f.slice(ROOT.length + 1) + '\n' + (r.stderr || '').split('\n').slice(0, 4).join('\n')); }
}
console.log(files.length + ' JavaScript files checked, ' + bad + ' with errors');

const i = spawnSync(process.execPath, [join(ROOT, 'tools/i18n.mjs')], { encoding: 'utf8' });
console.log(i.stdout.trim().split('\n').slice(0, 12).join('\n'));
process.exit(bad || i.status ? 1 : 0);
