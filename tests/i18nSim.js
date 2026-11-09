// G5 checks: the translation system, the dictionary (nothing untranslated, no lost {placeholders}), Indonesian paths and SEO pages.
import { en } from '../src/i18n/en.js';
import { id } from '../src/i18n/id.js';
import { t, translate, setLang, getLang, detectLang, isLang, locale } from '../src/i18n/index.js';
import { sportFromPath, pathForSport, seoTitle, ID_PATHS } from '../src/logic/deepLinks.js';
import { sportInfo, sportOrder } from '../src/logic/sportRules.js';
import { sports, unitName } from '../src/logic/sports.js';
import { rulesText, statusText } from '../src/logic/scoreLogic.js';
import { getRules } from '../src/logic/sports.js';
import { seriesText } from '../src/logic/quickMatch.js';
import { encodeMatch, decodeMatch, matchSummary } from '../src/logic/matchLink.js';
import { isPlaceholder, h2hLines } from '../src/logic/matchLog.js';
import { MODES } from '../src/logic/tournamentModes.js';

const get = async url => { const r = await fetch(url, { cache: 'no-store' }); return r.ok ? r.text() : ''; };
const ph = s => (s.match(/\{\w+\}/g) || []).sort().join(',');

export async function run() {
  const fails = []; let total = 0, passed = 0;
  const check = (ok, name) => { total++; if (ok) passed++; else fails.push(name); };
  const keys = Object.keys(en), idKeys = Object.keys(id);
  const before = getLang();

  // ---- dictionary
  check(keys.length > 500, 'en.js lists every string the app uses (written by tools/i18n.mjs)');
  const missing = keys.filter(k => !id[k]), extra = idKeys.filter(k => !(k in en));
  check(missing.length === 0, 'every English string has an Indonesian translation' + (missing.length ? ' (missing: ' + missing.slice(0, 3).join(' | ') + ')' : ''));
  check(extra.length === 0, 'id.js has no unused strings' + (extra.length ? ' (' + extra.slice(0, 3).join(' | ') + ')' : ''));
  const badPh = keys.filter(k => id[k] && ph(k) !== ph(id[k]));
  check(badPh.length === 0, 'every translation keeps its {placeholders}' + (badPh.length ? ' (' + badPh.slice(0, 3).join(' | ') + ')' : ''));
  check(keys.every(k => !/^\s*$/.test(id[k] || '')), 'no empty translations');

  // ---- t()
  setLang('en');
  check(t('Play game {n}', { n: 2 }) === 'Play game 2' && t('Not in the dictionary') === 'Not in the dictionary', 'English: the key is the text, placeholders are filled');
  setLang('id');
  check(getLang() === 'id' && t('Play game {n}', { n: 2 }) === 'Main gim 2', 'Indonesian: "Play game {n}" -> "Main gim 2"');
  check(t('Some text we never translated') === 'Some text we never translated', 'an untranslated string falls back to English (nothing breaks)');
  check(t('{a} vs {b}', { a: 'Budi', b: 'Andi' }) === 'Budi vs Andi' && t('Rate {n} out of 5', { n: 4 }) === 'Nilai 4 dari 5', 'placeholders are filled in Indonesian too');
  check(translate('id', 'Winner') === 'Pemenang' && translate('en', 'Winner') === 'Winner' && translate(undefined, 'Winner') === 'Winner', 'translate(lang, text) works without a page (server functions)');
  check(document.documentElement.getAttribute('lang') === 'id' && locale() === 'id-ID', 'the page language and date locale follow');
  let seen = null; setLang('en'); const { onLangChange } = await import('../src/i18n/index.js'); onLangChange(l => { seen = l; }); setLang('id');
  check(seen === 'id', 'a language change notifies listeners');

  // ---- picking the language
  check(detectLang('/id/badminton', 'en', 'en-US') === 'id' && detectLang('/id', null, 'en') === 'id', 'an /id address is always Indonesian');
  check(detectLang('/', 'en', 'id-ID') === 'en' && detectLang('/', 'id', 'en-US') === 'id', 'the saved EN / ID choice beats the phone language');
  check(detectLang('/', null, 'id-ID') === 'id' && detectLang('/', null, 'id') === 'id' && detectLang('/', null, 'en-US') === 'en' && detectLang('/padel', null, undefined) === 'en', 'no choice yet: Indonesian only when the phone says id');
  check(detectLang('/identity', null, 'en') === 'en' && isLang('id') && !isLang('fr'), '/identity is not an /id page; only en and id exist');

  // ---- data that is translated when read
  check(sportInfo.volleyball.name === 'Bola Voli' && sportInfo.tableTennis.name === 'Tenis Meja' && sportInfo.basketball.name === 'Bola Basket' && sports.tennis.name === 'Tenis', 'sport names in Indonesian');
  check(sportInfo.badminton.sections[0].title === 'Cara mencetak skor' && /^Sistem poin per reli/.test(sportInfo.badminton.sections[0].points[0]), 'rules text in Indonesian');
  check(sportInfo.badminton.icon === '🏸' && sportOrder.length === 7, 'icons and ids are not touched');
  check(MODES.series.name === 'Seri pertandingan' && MODES.series.how.length === 3 && /^Dua pemain/.test(MODES.series.how[0]), 'tournament modes in Indonesian');
  check(rulesText(getRules('badminton', 21, false)) === 'Pertama sampai 21, selisih 2 (maks. 30)', 'the rules line in Indonesian');
  check(unitName('tennis') === 'Set' && unitName('badminton') === 'Gim', 'Set / Gim');
  check(statusText({ scoreA: 20, scoreB: 20, log: [], winner: null }, getRules('badminton', 21, false), 'A', 'B') === 'Deuce — menang selisih 2', 'the status line in Indonesian');
  check(seriesText({ nameA: 'Budi', nameB: 'Andi', history: [{ winner: 'A' }] }, false) === 'Budi unggul 1–0', 'series text in Indonesian');
  check(isPlaceholder('Kiri') && isPlaceholder('Kanan') && isPlaceholder('Tim A') && isPlaceholder('Pemain 2') && !isPlaceholder('Budi'), 'Indonesian default names are not treated as real players');
  const hh = h2hLines([{ v: 1, id: '1', sport: 'badminton', a: ['Budi'], b: ['Andi'], games: [{ a: 21, b: 5 }], winner: 'A', at: '2026-11-01T10:00:00Z' }, { v: 1, id: '2', sport: 'badminton', a: ['Budi'], b: ['Andi'], games: [{ a: 21, b: 9 }], winner: 'A', at: '2026-11-02T10:00:00Z' }], { sport: 'badminton', a: ['Budi'], b: ['Andi'] }, 'Badminton');
  check(hh && hh.streak === 'Budi menang 2 kali beruntun', 'head-to-head streak in Indonesian');

  // ---- the link follows the sharer's language
  const rec = { v: 1, id: 'x', sport: 'badminton', mode: 'quick', rules: {}, format: 'singles', a: ['Budi'], b: ['Andi'], games: [{ a: 21, b: 7 }], winner: 'A', early: false, at: '2026-11-09T10:00:00.000Z', sec: 1 };
  const idRec = decodeMatch(encodeMatch(rec, 'id')), enRec = decodeMatch(encodeMatch(rec, 'en')), none = decodeMatch(encodeMatch(rec));
  check(idRec.lang === 'id' && enRec.lang === 'en' && none.lang === 'en', 'the link carries the sharer\'s language');
  check(matchSummary(idRec).title === 'Budi mengalahkan Andi 21–7 di Badminton' && matchSummary(enRec).title === 'Budi beat Andi 21–7 in Badminton', 'the preview title follows the sharer\'s language');
  check(encodeMatch(rec, 'id').length - encodeMatch(rec).length <= 16, 'the language adds only a few characters to the link');

  // ---- Indonesian addresses
  check(sportFromPath('/id/tenis') === 'tennis' && sportFromPath('/id/voli') === 'volleyball' && sportFromPath('/id/tenis-meja') === 'tableTennis' && sportFromPath('/id/basket') === 'basketball' && sportFromPath('/id/padel') === 'padel' && sportFromPath('/id/squash') === 'squash' && sportFromPath('/id/badminton/') === 'badminton', 'every /id/<sport> address opens its sport');
  check(sportFromPath('/id') === null && sportFromPath('/id/') === null && sportFromPath('/id/tennis') === null && sportFromPath('/tenis') === null && sportFromPath('/table-tennis') === 'tableTennis', 'unknown or mixed paths show the home screen');
  check(pathForSport('tableTennis', 'id') === '/id/tenis-meja' && pathForSport('tableTennis') === '/table-tennis' && pathForSport('basketball', 'id') === '/id/basket', 'paths per language');
  check(Object.keys(ID_PATHS).length === 7, 'seven Indonesian sport pages');

  // ---- the generated pages (tools/make-pages.py) match the app
  const pages = {};
  for (const [islug, key] of Object.entries(ID_PATHS)) pages[islug] = await get('/id/' + islug + '.html');
  for (const [islug, key] of Object.entries(ID_PATHS)) {
    const m = /<title>([^<]*)<\/title>/.exec(pages[islug] || '');
    check(!!m && m[1].replace(/&amp;/g, '&') === seoTitle(key, 'id'), '/id/' + islug + ': page title equals seoTitle (' + seoTitle(key, 'id') + ')');
  }
  const idHome = await get('/id/index.html');
  check(/<html lang="id">/.test(idHome) && /Berhenti berdebat soal skor/.test(idHome) && /Memuat papan skor/.test(idHome), '/id: Indonesian shell and prerendered text');
  check(/<title>DuelPoin — Aplikasi Skor Gratis untuk Badminton, Padel, Tenis &amp; Lainnya<\/title>/.test(idHome), '/id: Indonesian title (the same text as the app sets)');
  check(t('DuelPoin — Free Score Keeper for Badminton, Padel, Tennis & More') === 'DuelPoin — Aplikasi Skor Gratis untuk Badminton, Padel, Tenis & Lainnya', 'the home title in the app matches the /id page');
  const enPages = {};
  for (const [e, i] of [['badminton', 'badminton'], ['volleyball', 'voli'], ['tennis', 'tenis'], ['table-tennis', 'tenis-meja'], ['padel', 'padel'], ['basketball', 'basket'], ['squash', 'squash']]) enPages[e] = [await get('/' + e + '.html'), pages[i], '/' + e, '/id/' + i];
  enPages.home = [await get('/index.html'), idHome, '/', '/id'];
  let hreflangOk = true, detail = '';
  for (const [name, [enHtml, idHtml, enPath, idPath]] of Object.entries(enPages)) {
    const links = h => Array.from(h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)).map(m => m[1] + '=' + m[2]).sort().join(' ');
    const want = ['en=https://duelpoin.com' + enPath, 'id=https://duelpoin.com' + idPath, 'x-default=https://duelpoin.com' + enPath].sort().join(' ');
    if (links(enHtml) !== want || links(idHtml) !== want) { hreflangOk = false; detail += ' ' + name; }
  }
  check(hreflangOk, 'hreflang: every English page and its Indonesian twin list en, id and x-default, and agree' + detail);
  const sitemap = await get('/sitemap.xml');
  check(['/id', '/id/badminton', '/id/voli', '/id/tenis', '/id/tenis-meja', '/id/padel', '/id/basket', '/id/squash'].every(p => sitemap.indexOf('<loc>https://duelpoin.com' + p + '</loc>') > 0), 'the Indonesian pages are in sitemap.xml');
  const vj = JSON.parse(await get('/vercel.json'));
  check(vj.rewrites.some(r => /\(\?:[^)]*\|id\)/.test(r.source)), 'vercel.json: /id pages are not swallowed by the app rewrite');

  // ---- no English left in the Indonesian pages' scoring words
  const sample = (pages.badminton || '').replace(/<[^>]*>/g, ' ');
  check(!/\b(Tap to|Free score keeper|How to score|Rally scoring)\b/.test(sample), '/id/badminton has no English sentences in its text');

  setLang(before);
  return { total, passed, failed: total - passed, fails, stats: { strings: keys.length } };
}
