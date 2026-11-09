// A finished match as a link: duelpoin.com/m?d=<payload>&ref=share. No account and no database: the result lives in the link itself,
// as compact JSON in base64url, always under 1 KB, never containing the photo. It is in the query string (not the #) so the server can
// put the match's own title and image into the page for WhatsApp / Facebook previews. Old links with the payload after the # still work.
//   { s: sport, m: 0 quick | 1 tournament, a: [names], b: [names], g: [[a,b,tb?], ...], w: 0 | 1, t: minutes since 2020-01-01 (UTC) }
import { sportInfo } from './sportRules.js';
import { siteUrl } from '../config.js';
import { T, translate } from '../i18n/index.js';
import { headline, gamesText, sideLabel } from './matchLog.js';

export const LINK_MAX = 1000;                                     // bytes
const NAME_MAX = 24, EPOCH = Date.UTC(2020, 0, 1);

function b64u(str) {
  const bytes = new TextEncoder().encode(str); let s = '';
  bytes.forEach(b => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(p) {
  const s = atob(p.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((p.length + 3) % 4));
  const bytes = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

const cut = (n, max) => { const t = String(n || '').replace(/\s+/g, ' ').trim(); return t.length > max ? t.slice(0, max - 1) + '…' : t; };

export function encodeMatch(r, lang) {
  const shrink = max => JSON.stringify({
    s: r.sport, m: r.mode === 'tournament' ? 1 : 0, a: r.a.map(n => cut(n, max)), b: r.b.map(n => cut(n, max)),
    g: r.games.slice(0, 9).map(g => (g.tb != null ? [g.a, g.b, g.tb] : [g.a, g.b])), w: r.winner === 'B' ? 1 : 0,
    t: Math.max(0, Math.round((Date.parse(r.at) - EPOCH) / 60000)),
    l: lang === 'id' ? 'id' : undefined,                  // the sharer's language: the card and the link preview follow it
  });
  let p = b64u(shrink(NAME_MAX));
  if (p.length > LINK_MAX) p = b64u(shrink(10));                  // absurdly long names: shorten them rather than fail
  return p;
}

// The payload -> a record-shaped object the card can draw, or null when it is not a valid match.
export function decodeMatch(payload) {
  try {
    const raw = String(payload || '').replace(/^#/, '');
    if (!raw || raw.length > 4000) return null;
    const o = JSON.parse(unb64u(raw));
    if (!o || !sportInfo[o.s] || !Array.isArray(o.a) || !Array.isArray(o.b) || !o.a.length || !o.b.length || o.a.length > 2 || o.b.length > 2) return null;
    if (!Array.isArray(o.g) || !o.g.length || o.g.length > 9 || (o.w !== 0 && o.w !== 1)) return null;
    const str = n => typeof n === 'string' && n.trim().length > 0 && n.length <= 30;
    if (!o.a.every(str) || !o.b.every(str)) return null;
    const num = n => Number.isInteger(n) && n >= 0 && n <= 200;
    const games = [];
    for (const g of o.g) {
      if (!Array.isArray(g) || g.length < 2 || g.length > 3 || !g.every(num)) return null;
      games.push(g.length === 3 ? { a: g[0], b: g[1], tb: g[2] } : { a: g[0], b: g[1] });
    }
    const t = Number.isFinite(o.t) ? o.t : 0;
    return {
      v: 1, id: '', sport: o.s, mode: o.m === 1 ? 'tournament' : 'quick', rules: {}, format: o.a.length === 2 ? 'doubles' : 'singles',
      a: o.a.map(n => n.trim()), b: o.b.map(n => n.trim()), games, winner: o.w === 1 ? 'B' : 'A', early: false,
      at: new Date(EPOCH + t * 60000).toISOString(), sec: 0, lang: o.l === 'id' ? 'id' : 'en',
    };
  } catch (e) { return null; }
}

// ref: where the link is shared to ('share' by default, 'wa' for WhatsApp); false = no ref at all
export const matchLinkUrl = (r, ref, lang) => siteUrl() + '/m?d=' + encodeMatch(r, lang) + (ref === false ? '' : '&ref=' + (ref || 'share'));

// What the shared result says, in the SHARER's language: { win, lose, score, sport, title } e.g. title = "Darren beat Budi 21–7 in Badminton".
export function matchSummary(rec, lang) {
  const L = lang || rec.lang || 'en', hd = headline(rec);
  const win = sideLabel(rec.winner === 'A' ? rec.a : rec.b), lose = sideLabel(rec.winner === 'A' ? rec.b : rec.a);
  const score = rec.games.length === 1 ? Math.max(hd.a, hd.b) + '–' + Math.min(hd.a, hd.b) : gamesText(rec);
  const sport = translate(L, (sportInfo[rec.sport] || { name: rec.sport }).name);
  return { win, lose, score, sport, title: translate(L, T('{win} beat {lose} {score} in {sport}'), { win, lose, score, sport }) };
}

// The payload of a /m address: ?d= first, else the old #payload form.
export const payloadFromLocation = loc => { try { return new URLSearchParams(loc.search || '').get('d') || String(loc.hash || '').replace(/^#/, ''); } catch (e) { return ''; } };
