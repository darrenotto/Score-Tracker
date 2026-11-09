// Local-test helper only (not deployed). Vercel's Edge runtime lets a file import "./x.wasm?module" as a compiled WebAssembly.Module.
// Node cannot, so this loader hook does the same, which lets tests/api.test.mjs run the REAL edge build of @vercel/og locally.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export async function load(url, context, nextLoad) {
  if (/\.wasm\?module$/.test(url)) {
    const file = fileURLToPath(url.replace(/\?module$/, ''));
    const b64 = (await readFile(file)).toString('base64');
    return { format: 'module', shortCircuit: true, source: 'const bin = Buffer.from("' + b64 + '", "base64"); export default await WebAssembly.compile(bin);' };
  }
  return nextLoad(url, context);
}
