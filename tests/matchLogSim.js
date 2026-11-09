// Community Loop checks: the match log, recent players, head-to-head, rivals and the shareable match link.
import { KEYS } from '../src/logic/keys.js';
import * as L from '../src/logic/matchLog.js';
import { encodeMatch, decodeMatch, LINK_MAX, matchLinkUrl, payloadFromLocation } from '../src/logic/matchLink.js';
import { cardData, shareText, whatsappText, whatsappUrl } from '../src/logic/shareResult.js';
import { clipName } from '../src/logic/resultCard.js';
import { newGame } from '../src/logic/scoreLogic.js';
import { rematch, reopen } from '../src/logic/quickMatch.js';

function fake(o) {
  const m = new Map(); o = o || {};
  const api = {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (o.deny) throw new Error('SecurityError'); if (o.maxLen && String(v).length > o.maxLen) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    removeItem: k => m.delete(k), key: i => Array.from(m.keys())[i] || null, get length() { return m.size; },
  };
  return api;
}
const T0 = Date.UTC(2026, 9, 1, 10, 0, 0);
const quickOf = (o) => Object.assign({
  sport: 'badminton', target: 21, noAd: false, serve: null, format: 'singles', playersA: [], playersB: [], nameA: 'Budi', nameB: 'Andi',
  game: Object.assign(newGame(), { scoreA: 21, scoreB: 15, winner: 'A' }), status: 'finished', startTime: T0, endTime: T0 + 600000, photos: [],
}, o || {});
const rec = (a, b, w, day, sport, extra) => Object.assign({ v: 1, id: L.uuid(), sport: sport || 'badminton', mode: 'quick', rules: {}, format: a.length === 2 ? 'doubles' : 'singles', a, b, games: [{ a: 21, b: 10 }], winner: w, early: false, at: new Date(T0 + day * 86400000).toISOString(), sec: 60 }, extra || {});

export function run() {
  const fails = []; let total = 0, passed = 0;
  const check = (ok, name) => { total++; if (ok) passed++; else fails.push(name); };

  // ---- records
  const r1 = L.recordFromQuick(quickOf());
  check(r1 && r1.winner === 'A' && r1.a[0] === 'Budi' && r1.b[0] === 'Andi' && r1.games[0].a === 21 && r1.games[0].b === 15 && r1.mode === 'quick', 'a finished quick match becomes a record');
  check(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(r1.id), 'the record id is a UUID');
  check(L.uuid() !== L.uuid(), 'ids are unique');
  check(!isNaN(Date.parse(r1.at)) && r1.at.endsWith('Z'), 'time is stored as ISO UTC');
  check(L.recordFromQuick(quickOf({ game: newGame(), status: 'playing' })) === null, 'an unfinished/abandoned match is never a record');
  const dbl = L.recordFromQuick(quickOf({ format: 'doubles', playersA: ['Budi', 'Citra'], playersB: ['Andi', 'Dewi'], nameA: 'Team A', nameB: 'Team B' }));
  check(dbl.a.length === 2 && dbl.b.length === 2 && dbl.a[1] === 'Citra' && dbl.format === 'doubles', 'doubles keeps both names per side');
  const man = L.recordFromQuick(quickOf({ game: Object.assign(newGame(), { scoreA: 8, scoreB: 5 }), manualWinner: 'A', endedManually: true }));
  check(man && man.early === true && man.winner === 'A', 'a match ended with End is recorded as ended early');
  const tennis = L.recordFromQuick(quickOf({ sport: 'tennis', game: Object.assign(newGame(), { scoreA: 7, scoreB: 6, tbA: 7, tbB: 5, winner: 'A' }) }));
  check(tennis.games[0].tb === 5 && L.gamesText(tennis) === '7–6 (5)', 'tennis keeps the tiebreak score');
  check(L.recordFromQuick(rematch(quickOf(), {}, T0)) === null, 'a rematch (fresh game) is not a finished match');
  check(rematch(quickOf({ recordId: 'x' }), {}, T0).recordId === null && reopen(quickOf({ recordId: 'x' })).recordId === null, 'rematch and reopen clear the record link');

  // ---- tournament
  const trn = { sport: 'padel', target: 6, noAd: true, format: 'singles', teamA: { name: 'Red', players: ['Budi'] }, teamB: { name: 'Blue', players: ['Andi'] }, matchWinner: 'B', createdAt: T0, updatedAt: T0 + 3600000,
    rounds: [{ round: 1, scoreA: 6, scoreB: 3, winner: 'A', log: [1], photos: [] }, { round: 2, scoreA: 4, scoreB: 6, winner: 'B', log: [1], photos: ['data:x'] }, { round: 3, scoreA: 2, scoreB: 6, winner: 'B', log: [1], photos: [] }] };
  const tr = L.recordFromTournament(trn);
  check(tr.mode === 'tournament' && tr.a[0] === 'Budi' && tr.games.length === 3 && tr.winner === 'B' && tr.photo === 'data:x', 'a tournament series is one match with every set, and keeps its photo');
  const hd = L.headline(tr);
  check(hd.a === 1 && hd.b === 2, 'a series headline is games/sets won');
  check(L.recordFromTournament(Object.assign({}, trn, { matchWinner: null })) === null, 'an unfinished tournament is not recorded');

  // ---- storage
  const s = fake();
  check(L.loadMatches(s).length === 0, 'empty log');
  check(L.saveMatch(r1, s).ok && L.loadMatches(s).length === 1, 'save a match');
  L.saveMatch(Object.assign({}, r1, { photo: 'data:y' }), s);
  check(L.loadMatches(s).length === 1 && L.loadMatches(s)[0].photo === 'data:y', 'saving the same id updates it (no duplicate)');
  check(L.deleteMatch(r1.id, s) && L.loadMatches(s).length === 0, 'delete a match');
  s.setItem(KEYS.matches, '{broken'); check(L.loadMatches(s).length === 0, 'a corrupted log reads as empty');
  s.setItem(KEYS.matches, JSON.stringify([{ id: 1 }, r1])); check(L.loadMatches(s).length === 1, 'invalid entries are skipped, valid ones kept');
  const big = Object.assign({}, r1, { id: L.uuid(), photo: 'data:' + 'x'.repeat(5000) });
  const q = fake({ maxLen: 3000 });
  const rs = L.saveMatch(big, q);
  check(rs.ok && rs.photoDropped && !L.loadMatches(q)[0].photo, 'QuotaExceeded: the match is saved without the photo');
  const dn = fake({ deny: true });
  let threw = false; let rd;
  try { rd = L.saveMatch(r1, dn); L.loadMatches(dn); L.deleteMatch('x', dn); L.storageBytes(dn); } catch (e) { threw = true; }
  check(!threw && rd.ok === false, 'storage blocked (private mode): nothing throws');
  const ph = fake();
  [0, 1, 2, 3, 4, 5, 6].forEach(i => L.saveMatch(rec(['A' + i], ['B' + i], 'A', i, 'badminton', { photo: 'data:p' + i }), ph));
  check(L.removeOldPhotos(3, ph) === 4 && L.photoCount(L.loadMatches(ph)) === 3 && L.loadMatches(ph).length === 7, 'old photos are removed, the newest 3 and all scores stay');
  check(L.loadMatches(ph).filter(m => m.photo).every(m => Date.parse(m.at) >= T0 + 4 * 86400000), 'the photos kept are the newest ones');

  // ---- recent players
  const log = [];
  for (let i = 0; i < 15; i++) log.push(rec(['Player' + i], ['Opp' + i], 'A', i));
  log.push(rec(['  budi  '], ['Left'], 'A', 20));
  log.push(rec(['BUDI'], ['Right'], 'A', 21));
  const rp = L.recentPlayers(log);
  check(rp.length === 12, 'at most 12 recent players');
  check(rp[0] === 'BUDI' && rp.filter(n => n.toLowerCase() === 'budi').length === 1, 'recent names are distinct (case-insensitive), newest spelling, trimmed');
  check(rp.indexOf('Left') < 0 && rp.indexOf('Right') < 0, 'default names (Left/Right) are not offered as players');
  check(L.recentPlayers(log, 'tennis').length === 0, 'recent players can be limited to a sport');

  // ---- head-to-head
  const hl = [rec(['Budi'], ['Andi'], 'A', 1), rec(['Andi'], ['Budi'], 'B', 2), rec(['Budi'], ['Andi'], 'A', 3), rec(['Budi'], ['Andi'], 'A', 4), rec(['Andi'], ['Budi'], 'A', 5), rec(['Budi'], ['Andi'], 'B', 6, 'padel')];
  const h2 = L.headToHead(hl, 'badminton', ['Budi'], ['Andi']);
  check(h2 && h2.a === 4 && h2.b === 1 && h2.total === 5, 'head-to-head counts wins per person whichever side they were on, per sport');
  check(h2.streak.side === null, 'a streak needs 2 or more');
  hl.push(rec(['Budi'], ['Andi'], 'A', 7));
  hl.push(rec(['Andi'], ['Budi'], 'B', 8));
  const h3 = L.headToHead(hl, 'badminton', ['Budi'], ['Andi']);
  check(h3.streak.side === 'A' && h3.streak.n === 2 && h3.a === 6 && h3.b === 1, 'streak of 2+ is reported for the right person');
  const line = L.h2hLines(hl, hl[hl.length - 1], 'Badminton');
  check(line.record === 'Andi 1 - 6 Budi · Badminton' && line.streak === 'Budi has won 2 in a row', 'match-end line reads "Andi 1 - 6 Budi · Badminton"');
  check(L.headToHead(hl, 'badminton', ['Left'], ['Right']) === null, 'default names never make a head-to-head');
  check(L.headToHead(hl, 'badminton', ['Budi'], ['Zed']) === null, 'no meetings: no head-to-head');
  const dl = [rec(['A', 'B'], ['C', 'D'], 'A', 1), rec(['D', 'C'], ['B', 'A'], 'B', 2), rec(['A', 'E'], ['C', 'D'], 'B', 3)];
  const dh = L.headToHead(dl, 'badminton', ['B', 'A'], ['C', 'D']);
  check(dh && dh.total === 2 && dh.a === 2 && dh.b === 0, 'doubles: per pair of sides, pair order does not matter, other pairs excluded');
  const hl2 = hl.filter(m => m.id !== hl[hl.length - 1].id);
  check(L.headToHead(hl2, 'badminton', ['Budi'], ['Andi']).a === 5, 'the tally updates when a match is deleted');

  // ---- rivals
  const rv = L.rivals(hl.concat(rec(['Left'], ['Right'], 'A', 9)));
  check(rv.length === 2 && rv.every(r => r.x[0] !== 'Left'), 'rivals: one row per sport + pair, default names excluded');
  const badm = rv.filter(r => r.sport === 'badminton')[0];
  check(badm.total === 7 && badm.xWins + badm.yWins === 7 && badm.last === hl[hl.length - 1].at, 'rival row has record and last played');

  // ---- link
  const lk = L.recordFromQuick(quickOf());
  const enc = encodeMatch(lk), dec = decodeMatch(enc);
  check(/^[A-Za-z0-9_-]+$/.test(enc) && enc.length < 400, 'payload is compact base64url');
  check(dec && dec.sport === 'badminton' && dec.a[0] === 'Budi' && dec.b[0] === 'Andi' && dec.winner === 'A' && dec.games[0].a === 21 && Math.abs(Date.parse(dec.at) - Date.parse(lk.at)) < 60000, 'a link round-trips');
  check(dec.photo === undefined && enc.indexOf('data') < 0, 'the photo is never in the link');
  const worst = rec(['Ä'.repeat(40), 'Ñ'.repeat(40)], ['😀'.repeat(30), 'Z'.repeat(60)], 'B', 1, 'tennis', { games: Array.from({ length: 9 }, () => ({ a: 6, b: 7, tb: 5 })) });
  const we = encodeMatch(worst);
  check(we.length <= LINK_MAX && decodeMatch(we) !== null, 'even a worst-case match stays under 1 KB and decodes');
  const unicode = decodeMatch(encodeMatch(rec(['Budi Santoso ☕'], ['José'], 'A', 1)));
  check(unicode.a[0] === 'Budi Santoso ☕' && unicode.b[0] === 'José', 'unicode names survive');
  ['', 'x', '%%%', 'e30', encodeMatch(lk).slice(0, 20), btoa('{"s":"golf"}'), btoa('[]'), btoa(JSON.stringify({ s: 'badminton', a: ['A'], b: ['B'], g: [[1, 2]], w: 5, t: 1 }))].forEach((bad, i) => {
    let ok; try { ok = decodeMatch(bad) === null; } catch (e) { ok = false; }
    check(ok, 'invalid payload #' + i + ' gives null, not an error');
  });
  check(/^https:\/\/duelpoin\.com\/m\?d=[A-Za-z0-9_-]+&ref=share$/.test(matchLinkUrl(lk)) && matchLinkUrl(lk).length < 1100, 'the shared URL is duelpoin.com/m?d=<payload>&ref=share (payload in the query string, so previews can show the match)');
  check(decodeMatch(payloadFromLocation({ search: '?d=' + encodeMatch(lk) + '&ref=share', hash: '' })).a[0] === 'Budi' && decodeMatch(payloadFromLocation({ search: '?ref=share', hash: '#' + encodeMatch(lk) })).a[0] === 'Budi', 'both the new ?d= and the old #payload links are read');
  check(shareText(lk).indexOf('Budi beat Andi 21–15 in Badminton') >= 0, 'share text names the winner and score');

  // ---- WhatsApp text (G4) and the default-name check behind "Who played?" (G2)
  const wa = whatsappText(lk);
  check(/^🏸 Budi beat Andi 21–15 — scored with DuelPoin https:\/\/duelpoin\.com\/m\?d=[A-Za-z0-9_-]+&ref=wa$/.test(wa), 'WhatsApp text: winner, score, link with ref=wa');
  check(whatsappUrl(lk).indexOf('https://wa.me/?text=') === 0 && decodeURIComponent(whatsappUrl(lk).slice(20)) === wa, 'wa.me link carries the encoded message');
  check(matchLinkUrl(lk, false).indexOf('?ref') < 0 && matchLinkUrl(lk, 'wa').endsWith('&ref=wa'), 'link ref can be share, wa or none');
  check(L.isPlaceholder('Left') && L.isPlaceholder('Right') && L.isPlaceholder('Team A') && L.isPlaceholder(' team b ') && !L.isPlaceholder('Darren'), 'default names are recognised, real names are not');

  // ---- card data + names
  const cd = cardData(tr, 'story');
  check(cd.size === 'story' && cd.scoreA === 1 && cd.scoreB === 2 && /^Sets: /.test(cd.detail), 'card data: story size, series headline, set scores');
  check(cardData(lk).size === 'feed' && cardData(lk).detail === '', 'card data: default 4:5, no detail for a plain game');
  check(clipName('A'.repeat(30)).length === 18 && clipName('A'.repeat(30)).endsWith('…') && clipName('Budi') === 'Budi', 'names are clipped to 18 characters with an ellipsis');
  return { total, passed, failed: total - passed, fails, stats: {} };
}
