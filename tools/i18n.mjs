// i18n housekeeping:  node tools/i18n.mjs          (or: npm run i18n)
// - finds every translatable string in src/ and api/: t('English text') and T('English text') (T marks text in data files that is
//   translated where it is shown)
// - rewrites src/i18n/en.js (the complete list of English strings)
// - reports strings missing from src/i18n/id.js, strings in id.js that nothing uses any more, and {placeholders} that differ
// Exit code 1 when something is missing, so it can gate a release.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = [];
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== 'i18n' && n !== 'node_modules') walk(p); } else if (/\.m?js$/.test(n) && !/^_m-template/.test(n)) files.push(p);
  }
})(join(ROOT, 'src'));
walk2(join(ROOT, 'api'));
function walk2(dir) { try { for (const n of readdirSync(dir)) if (/\.js$/.test(n) && !/^_m-template/.test(n)) files.push(join(dir, n)); } catch (e) { /* no api folder */ } }

const CALL = /(?<![\w$.])(?:t|T|tr)\(\s*('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\$]|\\.)*`)/g;
const used = new Map();                      // string -> first file
const dynamic = [];                          // t(variable): fine, but listed so they can be reviewed
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(CALL)) {
    let s; try { s = new Function('return ' + m[1])(); } catch (e) { continue; }
    if (!used.has(s)) used.set(s, f.slice(ROOT.length + 1));
  }
  for (const m of src.matchAll(/(?<![\w$.])(?:t|tr)\(\s*(?!['"`])([A-Za-z_$][\w$.\[\]]*)/g)) dynamic.push(f.slice(ROOT.length + 1) + ': t(' + m[1] + ')');
}
const keys = Array.from(used.keys()).sort((a, b) => a.localeCompare(b));
const q = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
writeFileSync(join(ROOT, 'src/i18n/en.js'),
  '// Written by tools/i18n.mjs: do not edit by hand. Every English string the app can show (the key is the text itself).\nexport const en = {\n' +
  keys.map(k => '  ' + q(k) + ': ' + q(k) + ',').join('\n') + '\n};\n');

const { id } = await import(pathToFileURL(join(ROOT, 'src/i18n/id.js')).href + '?t=' + Date.now());
const ph = s => (s.match(/\{\w+\}/g) || []).sort().join(',');
const missing = keys.filter(k => id[k] == null || id[k] === '');
const unused = Object.keys(id).filter(k => !used.has(k));
const badPh = keys.filter(k => id[k] != null && ph(k) !== ph(id[k]));
console.log(keys.length + ' strings in use, ' + Object.keys(id).length + ' translated');
if (badPh.length) console.log('\nPLACEHOLDER MISMATCH (' + badPh.length + '):\n' + badPh.map(k => '  ' + q(k) + '  ->  ' + q(id[k])).join('\n'));
if (unused.length) console.log('\nUNUSED in id.js (' + unused.length + '):\n' + unused.map(k => '  ' + q(k)).join('\n'));
if (missing.length) console.log('\nMISSING in id.js (' + missing.length + '):\n' + missing.map(k => '  ' + q(k) + '   // ' + used.get(k)).join('\n'));
if (process.argv.includes('--dynamic') && dynamic.length) console.log('\nDYNAMIC t() calls:\n  ' + Array.from(new Set(dynamic)).join('\n  '));
process.exit(missing.length || badPh.length ? 1 : 0);
