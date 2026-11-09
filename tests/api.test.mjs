// Checks for the /api functions (link previews). Run from the project root:  npm run test:api
// They are public URLs that crawlers fetch, so this covers the lockdown rules: GET only, strict input, no CORS, no crashes.
import assert from 'node:assert/strict';
import { encodeMatch, matchLinkUrl } from '../src/logic/matchLink.js';

// Run with the edge build of @vercel/og (what Vercel uses) and a loader that supports `./x.wasm?module` imports:
//   node --conditions=edge --import ./tests/_wasm-register.mjs tests/api.test.mjs
const { default: og } = await import('../api/og.js');
const { default: page } = await import('../api/m.js');

const rec = (a, b, games, w, sport) => ({ v: 1, id: 'x', sport: sport || 'badminton', mode: 'quick', rules: {}, format: a.length === 2 ? 'doubles' : 'singles', a, b, games, winner: w || 'A', early: false, at: '2026-11-09T10:00:00.000Z', sec: 60 });
const good = encodeMatch(rec(['Darren'], ['Budi'], [{ a: 21, b: 7 }]));
const req = (path, method) => new Request('https://duelpoin.com' + path, { method: method || 'GET' });
let n = 0;
const ok = (cond, name) => { assert.ok(cond, name); n++; console.log('ok  ' + name); };

// ---- /api/og
let r = await og(req('/api/og?d=' + good));
ok(r.status === 200 && r.headers.get('content-type') === 'image/png', 'og: valid payload -> 200 PNG');
const bytes = new Uint8Array(await r.arrayBuffer());
ok(bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes.length > 5000, 'og: the body is a real PNG');
ok(/immutable/.test(r.headers.get('cache-control')) && /max-age=31536000/.test(r.headers.get('cache-control')), 'og: cached for a year, immutable');
ok(!r.headers.get('access-control-allow-origin'), 'og: no CORS header');
for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
  const x = await og(req('/api/og?d=' + good, method));
  ok(x.status === 405 && x.headers.get('allow') === 'GET', 'og: ' + method + ' -> 405');
}
for (const [name, q] of [['no d', ''], ['garbage', '?d=%%%%'], ['not base64', '?d=hello world'], ['valid base64, not a match', '?d=' + Buffer.from('{"x":1}').toString('base64url')],
  ['oversized', '?d=' + 'A'.repeat(1500)], ['unknown sport', '?d=' + Buffer.from(JSON.stringify({ s: 'golf', a: ['A'], b: ['B'], g: [[1, 2]], w: 0, t: 1 })).toString('base64url')],
  ['name too long', '?d=' + Buffer.from(JSON.stringify({ s: 'badminton', a: ['A'.repeat(31)], b: ['B'], g: [[1, 2]], w: 0, t: 1 })).toString('base64url')],
  ['score out of range', '?d=' + Buffer.from(JSON.stringify({ s: 'badminton', a: ['A'], b: ['B'], g: [[1, 99999]], w: 0, t: 1 })).toString('base64url')],
  ['script in d', '?d=' + encodeURIComponent('<script>alert(1)</script>')]]) {
  const x = await og(req('/api/og' + q));
  const body = await x.text();
  ok(x.status === 400 && body === 'Bad Request' && !/at \w+|Error|stack/i.test(body), 'og: ' + name + ' -> 400, no details');
}

// every sport and a long-named doubles match still render
for (const sport of ['badminton', 'volleyball', 'tennis', 'tableTennis', 'padel', 'basketball', 'squash']) {
  const x = await og(req('/api/og?d=' + encodeMatch(rec(['Alexander the Great of Macedon', 'Zoë'], ['Dewi Lestari', 'Åsa'], [{ a: 7, b: 6, tb: 5 }, { a: 3, b: 6 }, { a: 6, b: 4 }], 'B', sport))));
  ok(x.status === 200, 'og: renders ' + sport + ' (long names, doubles, 3 sets)');
}

// ---- /m page
r = await page(req('/m?d=' + good + '&ref=share'));
let html = await r.text();
ok(r.status === 200 && /^text\/html/.test(r.headers.get('content-type')), 'm: valid payload -> 200 HTML');
ok(html.includes('<meta property="og:title" content="Darren beat Budi 21–7 in Badminton">'), 'm: og:title is "Darren beat Budi 21–7 in Badminton"');
ok(html.includes('<meta property="og:image" content="https://duelpoin.com/api/og?d=' + good + '">'), 'm: og:image points at /api/og for this match');
ok(html.includes('<meta name="twitter:card" content="summary_large_image">') && html.includes('name="twitter:image"'), 'm: twitter card with the image');
ok(html.includes('og:description" content="Scored with DuelPoin, the free score keeper. Tap, tap, done."'), 'm: og:description');
ok(html.includes('<title>Darren beat Budi 21–7 in Badminton | DuelPoin</title>'), 'm: <title> is the match');
ok(html.includes('src="/src/matchPage.js"'), 'm: the page script is still there');
const evil = encodeMatch(rec(['<script>alert(1)</script>'], ['"><img src=x onerror=1>'], [{ a: 21, b: 7 }]));
html = await (await page(req('/m?d=' + evil))).text();
ok(!html.includes('<script>alert') && !html.includes('"><img') && html.includes('&lt;script&gt;'), 'm: names are HTML-escaped in the tags');
for (const q of ['', '?d=%%%%', '?d=' + 'A'.repeat(1500), '?ref=share']) {
  const x = await page(req('/m' + q)); const t = await x.text();
  ok(x.status === 200 && t.includes('og-image.jpg') && !t.includes('/api/og?d='), 'm: ' + (q.slice(0, 20) || 'no d') + ' -> normal page with the default tags');
}
ok((await page(req('/m?d=' + good, 'POST'))).status === 405, 'm: POST -> 405');
ok(!(await page(req('/m?d=' + good))).headers.get('access-control-allow-origin'), 'm: no CORS header');

// ---- Indonesian: the preview follows the sharer's language (it travels in the link)
const idPayload = encodeMatch(rec(['Darren'], ['Budi'], [{ a: 21, b: 7 }]), 'id');
html = await (await page(req('/m?d=' + idPayload))).text();
ok(html.includes('content="Darren mengalahkan Budi 21–7 di Badminton"') && html.includes('Skor dicatat dengan DuelPoin, pencatat skor gratis'), 'm: an Indonesian link gets an Indonesian title and description');
ok(html.includes('<meta property="og:image" content="https://duelpoin.com/api/og?d=' + idPayload + '">'), 'm: the image address keeps the language');
r = await og(req('/api/og?d=' + idPayload));
ok(r.status === 200 && r.headers.get('content-type') === 'image/png', 'og: an Indonesian payload renders');
const idLink = matchLinkUrl(rec(['Darren'], ['Budi'], [{ a: 21, b: 7 }]), 'share', 'id');
ok(idLink.length < 1100 && idLink.endsWith('&ref=share'), 'link: the Indonesian link is still small');
// ---- the shared link format
const link = matchLinkUrl(rec(['Darren'], ['Budi'], [{ a: 21, b: 7 }]));
ok(link.startsWith('https://duelpoin.com/m?d=') && link.endsWith('&ref=share') && link.length < 1100 && !link.includes('#'), 'link: https://duelpoin.com/m?d=<payload>&ref=share');
console.log('\n' + n + ' API checks passed');
