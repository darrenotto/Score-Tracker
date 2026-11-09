// Shared by the /api functions (files starting with _ are never deployed as routes).
// These endpoints are public URLs that crawlers (WhatsApp, Facebook, X) fetch, so every input is untrusted:
// GET only, a small base64url payload, a strict schema, no stack traces, no CORS headers.
import { decodeMatch } from '../src/logic/matchLink.js';
import { headline, gamesText, sideLabel } from '../src/logic/matchLog.js';
import { sportInfo } from '../src/logic/sportRules.js';

export const D_MAX = 1400;                       // base64url characters: about 1 KB of JSON once decoded

const NO_STORE = { 'Cache-Control': 'no-store' };

// null when the request is fine, else the 405 response to send back
export function methodGuard(request) {
  return request.method === 'GET' ? null : new Response('Method Not Allowed', { status: 405, headers: Object.assign({ Allow: 'GET', 'Content-Type': 'text/plain; charset=utf-8' }, NO_STORE) });
}

export const badRequest = () => new Response('Bad Request', { status: 400, headers: Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, NO_STORE) });

// { state: 'none' } (no d) | { state: 'bad' } | { state: 'ok', rec, d }
export function readMatch(url) {
  const d = url.searchParams.get('d');
  if (d == null || d === '') return { state: 'none' };
  if (d.length > D_MAX || !/^[A-Za-z0-9_-]+$/.test(d)) return { state: 'bad' };
  const rec = decodeMatch(d);
  return rec ? { state: 'ok', rec, d } : { state: 'bad' };
}

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function describe(rec) {
  const hd = headline(rec), win = sideLabel(rec.winner === 'A' ? rec.a : rec.b), lose = sideLabel(rec.winner === 'A' ? rec.b : rec.a);
  const sport = (sportInfo[rec.sport] || { name: rec.sport }).name;
  const score = rec.games.length === 1 ? Math.max(hd.a, hd.b) + '–' + Math.min(hd.a, hd.b) : gamesText(rec);
  return { title: win + ' beat ' + lose + ' ' + score + ' in ' + sport, sport, win, lose, score };
}
