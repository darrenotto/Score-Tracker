// The /m page: a shared match result, read-only. The result is in the link (duelpoin.com/m?d=<payload>, or the older #payload), so there
// is no database and no account. A bad or cut-off link shows a friendly message instead of a broken page. The page follows the
// SHARER's language (it is in the link); an unreadable link follows the visitor's.
import { decodeMatch, payloadFromLocation, matchSummary } from './logic/matchLink.js';
import { cardData } from './logic/shareResult.js';
import { drawResultCard } from './logic/resultCard.js';
import { captureSource } from './logic/deepLinks.js';
import { initAnalytics, track } from './logic/analytics.js';
import { KEYS } from './logic/keys.js';
import { t, setLang, detectLang } from './i18n/index.js';

const root = document.getElementById('match-view');
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const saved = () => { try { return localStorage.getItem(KEYS.lang); } catch (e) { return null; } };

function cta() {
  const a = el('a', 'button', t('Score your own match'));
  a.href = '/?ref=share';
  a.addEventListener('click', () => track('shared_link_cta_clicked'));
  return a;
}

function showError() {
  setLang(detectLang(location.pathname, saved(), navigator.language));
  document.title = t('Match result') + ' | DuelPoin';
  root.replaceChildren(
    el('h1', null, t('This match link doesn’t work')),
    el('p', 'lead', t('It may have been cut off when it was copied. Ask the player to send it again, or start your own match.')),
    cta());
}

async function show(rec) {
  setLang(rec.lang === 'id' ? 'id' : 'en');                      // the sharer's language
  const s = matchSummary(rec);
  document.title = s.title + ' | DuelPoin';
  const canvas = await drawResultCard(cardData(rec, 'feed'));
  canvas.className = 'match-card';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', s.title);
  root.replaceChildren(
    el('h1', null, t('{win} beat {lose} {score}', { win: s.win, lose: s.lose, score: s.score })),
    el('p', 'meta', t('{sport} · played with DuelPoin', { sport: s.sport })), canvas,
    el('p', 'lead', t('Free score keeper for badminton, padel, tennis and more. No sign-up.')), cta());
}

captureSource(location.search);
initAnalytics();
try { const ref = new URLSearchParams(location.search).get('ref'); if (ref === 'share' || ref === 'wa') track('shared_link_opened'); } catch (e) { /* ignore */ }
const rec = decodeMatch(payloadFromLocation(location));
if (!rec) showError(); else show(rec).catch(showError);
window.addEventListener('hashchange', () => { const r = decodeMatch(payloadFromLocation(location)); if (!r) showError(); else show(r).catch(showError); });
