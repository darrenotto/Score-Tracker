// The /m page: a shared match result, read-only. The result is in the URL fragment (duelpoin.com/m#payload), so there is no
// server and no account. A bad or cut-off link shows a friendly message instead of a broken page.
import { decodeMatch, payloadFromLocation } from './logic/matchLink.js';
import { cardData } from './logic/shareResult.js';
import { drawResultCard } from './logic/resultCard.js';
import { sportInfo } from './logic/sportRules.js';
import { headline, sideLabel } from './logic/matchLog.js';
import { captureSource } from './logic/deepLinks.js';
import { initAnalytics, track } from './logic/analytics.js';

const root = document.getElementById('match-view');
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

function cta() {
  const a = el('a', 'button', 'Score your own match');
  a.href = '/?ref=share';
  a.addEventListener('click', () => track('shared_link_cta_clicked'));
  return a;
}

function showError() {
  root.replaceChildren(
    el('h1', null, 'This match link doesn’t work'),
    el('p', 'lead', 'It may have been cut off when it was copied. Ask the player to send it again, or start your own match.'),
    cta());
}

async function show(rec) {
  const hd = headline(rec), name = sportInfo[rec.sport].name;
  const win = sideLabel(rec.winner === 'A' ? rec.a : rec.b), lose = sideLabel(rec.winner === 'A' ? rec.b : rec.a);
  const title = win + ' beat ' + lose + ' ' + Math.max(hd.a, hd.b) + '–' + Math.min(hd.a, hd.b);
  document.title = title + ' in ' + name + ' | DuelPoin';
  const canvas = await drawResultCard(cardData(rec, 'feed'));
  canvas.className = 'match-card';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', title + ' in ' + name);
  root.replaceChildren(el('h1', null, title), el('p', 'meta', name + ' · played with DuelPoin'), canvas, el('p', 'lead', 'Free score keeper for badminton, padel, tennis and more. No sign-up.'), cta());
}

captureSource(location.search);
initAnalytics();
try { const ref = new URLSearchParams(location.search).get('ref'); if (ref === 'share' || ref === 'wa') track('shared_link_opened'); } catch (e) { /* ignore */ }
const rec = decodeMatch(payloadFromLocation(location));
if (!rec) showError(); else show(rec).catch(showError);
window.addEventListener('hashchange', () => { const r = decodeMatch(payloadFromLocation(location)); if (!r) showError(); else show(r).catch(showError); });
