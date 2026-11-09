// Sport deep links (QR stickers, SEO pages, video bio links) and "where did this user come from" tracking.
// /padel opens a padel Quick Match ready to score; ?src=court-gor-senayan says which channel brought the user.

// URL slug <-> sport key (the app's keys are camelCase, URLs are kebab-case).
export const SPORT_PATHS = {
  badminton: 'badminton', padel: 'padel', tennis: 'tennis', volleyball: 'volleyball',
  'table-tennis': 'tableTennis', squash: 'squash', basketball: 'basketball',
};
const slugOf = key => Object.keys(SPORT_PATHS).filter(s => SPORT_PATHS[s] === key)[0] || null;

// Indonesian pages: /id/badminton, /id/padel, /id/tenis, /id/voli, /id/tenis-meja, /id/basket, /id/squash
export const ID_PATHS = { badminton: 'badminton', voli: 'volleyball', tenis: 'tennis', 'tenis-meja': 'tableTennis', padel: 'padel', basket: 'basketball', squash: 'squash' };
const idSlugOf = key => Object.keys(ID_PATHS).filter(s => ID_PATHS[s] === key)[0] || null;

// '/padel', '/padel/', '/id/padel' -> 'padel'. Anything unknown (including '/' and '/id') -> null, which means "show the home screen".
export function sportFromPath(pathname) {
  let slug = String(pathname || '').replace(/^\/+|\/+$/g, '').toLowerCase(), map = SPORT_PATHS;
  if (/^id\//.test(slug)) { slug = slug.slice(3); map = ID_PATHS; }
  return Object.prototype.hasOwnProperty.call(map, slug) ? map[slug] : null;
}
export const pathForSport = (key, lang) => (lang === 'id' ? (idSlugOf(key) ? '/id/' + idSlugOf(key) : '/id') : (slugOf(key) ? '/' + slugOf(key) : '/'));

// The page title for a sport URL. The same text is written into <sport>.html by tools/make-pages.py (a test compares them),
// so a page served from the offline cache or the installed app has the right title too.
const NAMES = { badminton: 'Badminton', volleyball: 'Volleyball', tennis: 'Tennis', tableTennis: 'Table Tennis', padel: 'Padel', basketball: 'Basketball', squash: 'Squash' };
// "Badminton Score Keeper — Free, No Sign-up | DuelPoin" / "Aplikasi Skor Badminton Gratis — Tanpa Daftar | DuelPoin" (the same wording tools/make-pages.py writes into each page)
export const seoTitle = (key, lang) => (NAMES[key] ? translate(lang || 'en', T('{sport} Score Keeper — Free, No Sign-up | DuelPoin'), { sport: translate(lang || 'en', NAMES[key]) }) : null);

import { T, translate } from '../i18n/index.js';

// ---------- source tracking ----------
// first touch: stored once in localStorage and never overwritten. latest: kept for this browser session.
import { KEYS, legacyValue } from './keys.js';
const FIRST = KEYS.srcFirst, LATEST = KEYS.srcLatest;
const clean = v => { const s = String(v || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 60); return s || null; };
const read = (store, key) => { try { return store.getItem(key); } catch (e) { return null; } };
const write = (store, key, v) => { try { store.setItem(key, v); } catch (e) {} };

let cache = null;

// Call once at start-up with location.search. Returns { first, latest }.
export function captureSource(search) {
  let src = null;
  try { const q = new URLSearchParams(search || ''); src = clean(q.get('src') || q.get('ref')); } catch (e) {}   // ?ref= is an alias (share links use ?ref=share)
  if (src) {
    if (!read(localStorage, FIRST) && !legacyValue('srcFirst')) write(localStorage, FIRST, src);
    write(sessionStorage, LATEST, src);
  }
  cache = { first: read(localStorage, FIRST) || legacyValue('srcFirst'), latest: read(sessionStorage, LATEST) };
  return cache;
}

export const getSource = () => cache || captureSource('');
