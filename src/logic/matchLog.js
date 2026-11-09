// The match log: every completed match, saved on this device (duelpoin.matches.v1). It is the SOURCE OF TRUTH:
// history, recent players, head-to-head and rivals are all derived from it, never stored or edited by hand.
//
// A record:
//   { v:1, id (uuid), sport, mode:'quick'|'tournament', rules:{target,noAd}, format:'singles'|'doubles',
//     a:[names], b:[names]            (1 name for singles, 2 for doubles),
//     games:[{a,b,tb?}]               (one entry per game / set, in order; tb = tiebreak loser's points),
//     winner:'A'|'B', early:bool      (ended with the End button),
//     at:'2026-10-20T10:15:00.000Z'   (ISO UTC; shown in local time), sec:duration, photo?: data URL (max 1080px) }
// Storage can be full or blocked (private mode): every function here tolerates that and never throws.
import { KEYS } from './keys.js';
import { t } from '../i18n/index.js';
import { matchWinner, matchGames, bestOfOf } from './quickMatch.js';

const SIDE_MAX = 30;                                              // longest name we keep
export const RECENT_MAX = 12;
export const PHOTO_BANNER_BYTES = 4 * 1024 * 1024;                // above this the History screen offers to remove old photos
const PLACEHOLDER = /^(left|right|team ?[ab]|player ?[1-4]|home|away|kiri|kanan|tim ?[ab]|pemain ?[1-4])$/i;   // default names: kept in the log, but not a "player"

const store = s => s || (typeof localStorage !== 'undefined' ? localStorage : null);

export function uuid() {
  try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* fall through */ }
  const r = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return r() + r() + '-' + r() + '-4' + r().slice(1) + '-' + ((8 + Math.floor(Math.random() * 4)).toString(16)) + r().slice(1) + '-' + r() + r() + r();
}

// ---------- names ----------
export const cleanName = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, SIDE_MAX);
export const nameKey = s => cleanName(s).toLowerCase();
export const isPlaceholder = s => !cleanName(s) || PLACEHOLDER.test(cleanName(s));
export const sideLabel = names => (names || []).filter(Boolean).join(' & ');
// Identity of one side (order of a doubles pair does not matter)
export const sideKey = names => (names || []).map(nameKey).filter(Boolean).sort().join('|');
export const isNamedSide = names => !!names && names.length > 0 && names.every(n => !isPlaceholder(n));

// ---------- building a record ----------
const gameOf = g => { const o = { a: g.scoreA | 0, b: g.scoreB | 0 }; if (g.tbA != null && g.tbB != null) o.tb = Math.min(g.tbA, g.tbB); return o; };

// From a Quick Match object (src/app.js). Only a FINISHED match is ever turned into a record.
export function recordFromQuick(q, now) {
  const w = matchWinner(q);                                   // best-of: the winner of the whole match (null while games remain)
  if (!w) return null;
  const dbl = q.format === 'doubles' && q.playersA && q.playersA.length === 2 && q.playersB && q.playersB.length === 2;
  const end = q.endTime || now || Date.now();
  return {
    v: 1, id: q.recordId || uuid(), sport: q.sport, mode: 'quick', rules: { target: q.target, noAd: !!q.noAd, bestOf: bestOfOf(q) },
    format: dbl ? 'doubles' : 'singles',
    a: dbl ? q.playersA.map(cleanName) : [cleanName(q.nameA)], b: dbl ? q.playersB.map(cleanName) : [cleanName(q.nameB)],
    games: matchGames(q).map(gameOf), winner: w, early: !!q.endedManually || !!q.finishedHere,
    at: new Date(end).toISOString(), sec: Math.max(1, Math.round((end - (q.startTime || end)) / 1000)),
    photo: (q.photos && q.photos[0]) || undefined,
  };
}

// From a finished Tournament series (one match: the winner of the best-of series).
export function recordFromTournament(t, now) {
  if (!t.matchWinner) return null;
  const side = k => { const tm = k === 'A' ? t.teamA : t.teamB; const p = (tm.players || []).map(cleanName).filter(Boolean); return t.format === 'doubles' && p.length === 2 ? p : [p[0] || cleanName(tm.name)]; };
  const rounds = t.rounds.filter(r => r.winner || (r.log && r.log.length));
  const end = t.updatedAt || now || Date.now();
  const photo = t.rounds.reduce((p, r) => p || (r.photos && r.photos[0]), null) || undefined;
  return {
    v: 1, id: t.recordId || uuid(), sport: t.sport, mode: 'tournament', rules: { target: t.target, noAd: !!t.noAd },
    format: t.format === 'doubles' ? 'doubles' : 'singles', a: side('A'), b: side('B'),
    games: rounds.map(gameOf), winner: t.matchWinner, early: false,
    at: new Date(end).toISOString(), sec: Math.max(1, Math.round((end - (t.createdAt || end)) / 1000)), photo,
  };
}

// The big number on a card: the game score of a single game, or games/sets WON for a series.
export function headline(r) {
  if (r.games.length === 1) return { a: r.games[0].a, b: r.games[0].b, tb: r.games[0].tb };
  let a = 0, b = 0; r.games.forEach(g => { if (g.a > g.b) a++; else if (g.b > g.a) b++; });
  return { a, b };
}
const gameText = g => g.a + '–' + g.b + (g.tb != null ? ' (' + g.tb + ')' : '');
// "7–6 (5), 6–4" — the set/game scores
export const gamesText = r => r.games.map(gameText).join(', ');

// ---------- storage ----------
function valid(r) {
  return !!r && typeof r.id === 'string' && typeof r.sport === 'string' && Array.isArray(r.a) && Array.isArray(r.b) && r.a.length > 0 && r.b.length > 0
    && Array.isArray(r.games) && (r.winner === 'A' || r.winner === 'B') && typeof r.at === 'string' && !isNaN(Date.parse(r.at));
}

export function loadMatches(storage) {
  try {
    const raw = store(storage).getItem(KEYS.matches);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(valid) : [];
  } catch (e) { return []; }
}
const writeAll = (list, storage) => { try { store(storage).setItem(KEYS.matches, JSON.stringify(list)); return true; } catch (e) { return false; } };

// Add (or replace, same id) a record. When it does not fit, save it WITHOUT the photo. Returns {ok, photoDropped}.
export function saveMatch(rec, storage) {
  if (!rec || !valid(rec)) return { ok: false, photoDropped: false };
  const list = loadMatches(storage).filter(m => m.id !== rec.id);
  list.push(rec);
  if (writeAll(list, storage)) return { ok: true, photoDropped: false };
  if (rec.photo) {
    list[list.length - 1] = Object.assign({}, rec, { photo: undefined });
    if (writeAll(list, storage)) return { ok: true, photoDropped: true };
  }
  return { ok: false, photoDropped: false };
}

export function deleteMatch(id, storage) {
  if (!id) return false;
  const list = loadMatches(storage), next = list.filter(m => m.id !== id);
  return next.length === list.length ? false : writeAll(next, storage);
}

export const getMatch = (id, storage) => loadMatches(storage).filter(m => m.id === id)[0] || null;

// Newest first
export const sortedNewestFirst = list => list.slice().sort((x, y) => Date.parse(y.at) - Date.parse(x.at));

// ---------- photos and size ----------
export function storageBytes(storage) {
  try { const s = store(storage); let n = 0; for (let i = 0; i < s.length; i++) { const k = s.key(i); n += (k.length + String(s.getItem(k)).length) * 2; } return n; }
  catch (e) { return 0; }
}
export const photoCount = list => list.filter(m => m.photo).length;
// Remove the photos of every match except the newest `keep`. The scores stay. Returns how many photos were removed.
export function removeOldPhotos(keep, storage) {
  const sorted = sortedNewestFirst(loadMatches(storage));
  let kept = 0, removed = 0;
  const next = sorted.map(m => {
    if (!m.photo) return m;
    if (kept < keep) { kept++; return m; }
    removed++; return Object.assign({}, m, { photo: undefined });
  });
  if (removed && !writeAll(next, storage)) return 0;
  return removed;
}
export const needsPhotoCleanup = storage => storageBytes(storage) > PHOTO_BANNER_BYTES && photoCount(loadMatches(storage)) > 0;

// ---------- recent players ----------
// Up to 12 distinct names (trimmed, case-insensitive), most recent first, in the spelling last used. Default names are skipped.
export function recentPlayers(list, sport, max) {
  const seen = new Set(), out = [];
  sortedNewestFirst(list).forEach(m => {
    if (sport && m.sport !== sport) return;
    m.a.concat(m.b).forEach(n => {
      const c = cleanName(n), k = c.toLowerCase();
      if (!c || isPlaceholder(c) || seen.has(k)) return;
      seen.add(k); out.push(c);
    });
  });
  return out.slice(0, max || RECENT_MAX);
}

// ---------- head-to-head ----------
// All matches of one sport between the same two sides (a doubles side is the pair, in any order).
export function matchesBetween(list, sport, namesA, namesB) {
  const ka = sideKey(namesA), kb = sideKey(namesB);
  return sortedNewestFirst(list).filter(m => {
    if (m.sport !== sport) return false;
    const x = sideKey(m.a), y = sideKey(m.b);
    return (x === ka && y === kb) || (x === kb && y === ka);
  });
}

// { a, b, total, streak:{ side:'A'|'B'|null, n } } from the point of view of namesA / namesB; null for unnamed (default-name) sides.
export function headToHead(list, sport, namesA, namesB) {
  if (!isNamedSide(namesA) || !isNamedSide(namesB) || sideKey(namesA) === sideKey(namesB)) return null;
  const ka = sideKey(namesA);
  const ms = matchesBetween(list, sport, namesA, namesB);
  if (!ms.length) return null;
  const winnerIsA = m => (m.winner === 'A') === (sideKey(m.a) === ka);          // newest first
  let a = 0, b = 0;
  ms.forEach(m => { if (winnerIsA(m)) a++; else b++; });
  const first = winnerIsA(ms[0]);
  let n = 0; for (const m of ms) { if (winnerIsA(m) === first) n++; else break; }
  return { a, b, total: ms.length, streak: n >= 2 ? { side: first ? 'A' : 'B', n } : { side: null, n: 0 } };
}

// "Budi 7 - 4 Andi · Badminton" (+ "Budi has won 3 in a row")
export function h2hLines(list, rec, sportName) {
  const hh = headToHead(list, rec.sport, rec.a, rec.b);
  if (!hh) return null;
  const A = sideLabel(rec.a), B = sideLabel(rec.b);
  return {
    record: A + ' ' + hh.a + ' - ' + hh.b + ' ' + B + (sportName ? ' · ' + sportName : ''),
    streak: hh.streak.n ? t('{name} has won {n} in a row', { name: hh.streak.side === 'A' ? A : B, n: hh.streak.n }) : null,
  };
}

// ---------- rivals ----------
// One row per sport + pair of sides that have met: { sport, x:names, y:names, xWins, yWins, total, last (ISO) }, most recently played first.
export function rivals(list) {
  const map = new Map();
  sortedNewestFirst(list).forEach(m => {
    if (!isNamedSide(m.a) || !isNamedSide(m.b)) return;
    const ka = sideKey(m.a), kb = sideKey(m.b);
    if (ka === kb) return;
    const key = m.sport + '#' + [ka, kb].sort().join('#');
    let r = map.get(key);
    if (!r) { r = { sport: m.sport, x: m.a, y: m.b, xWins: 0, yWins: 0, total: 0, last: m.at, key }; map.set(key, r); }
    const xWon = (m.winner === 'A') === (sideKey(m.a) === sideKey(r.x));
    if (xWon) r.xWins++; else r.yWins++;
    r.total++;
  });
  return Array.from(map.values());
}
