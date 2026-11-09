// Local-test helper only (not deployed): lets the edge build of @vercel/og run under Node.
//  1. a loader hook for "./x.wasm?module" imports (see _wasm-hooks.mjs)
//  2. fetch() of file:// URLs (the edge build loads its font that way; Vercel's runtime allows it, Node does not)
import { register } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

register('./_wasm-hooks.mjs', import.meta.url);

const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (/^file:/.test(u)) return readFile(fileURLToPath(u)).then(b => new Response(b));
  return realFetch(input, init);
};
