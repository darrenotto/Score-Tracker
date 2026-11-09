// Sharing a finished match (a record from matchLog.js): a result-card image through the phone's share sheet (WhatsApp,
// Instagram...) or, where files can't be shared (most desktop browsers), a PNG download plus a "Copy link" button.
// Everything except the link opening works offline: the card is drawn on a canvas on the device.
import { sportInfo } from './sportRules.js';
import { drawResultCard, cardToBlob } from './resultCard.js';
import { headline, gamesText, sideLabel } from './matchLog.js';
import { matchLinkUrl } from './matchLink.js';
import { siteHost } from '../config.js';
import { t, translate, getLang } from '../i18n/index.js';

// Everything the card needs, from a record. `size`: 'feed' (4:5, default) | 'story' (9:16)
export function cardData(r, size) {
  const hd = headline(r), info = sportInfo[r.sport] || { icon: '🏅', name: r.sport };
  const loserTb = hd.tb != null ? hd.tb : null;
  return {
    sport: r.sport, icon: info.icon, sportName: info.name, a: r.a, b: r.b, winner: r.winner, scoreA: hd.a, scoreB: hd.b, tb: loserTb,
    detail: r.games.length > 1 || (r.games[0] && r.games[0].tb != null) ? (r.mode === 'tournament' ? (r.sport === 'tennis' || r.sport === 'padel' ? t('Sets: ') : t('Games: ')) : '') + gamesText(r) : (r.early ? t('Ended early') : ''),
    date: Date.parse(r.at) || Date.now(), photo: r.photo || null, host: siteHost(), size: size === 'story' ? 'story' : 'feed', lang: r.lang || getLang(),
  };
}

// "🏆 Budi beat Andi 21–15 in Badminton. Scored with DuelPoin: https://duelpoin.com/m?ref=share#..."
export function shareText(r) {
  const hd = headline(r), w = r.winner, win = sideLabel(w === 'A' ? r.a : r.b), lose = sideLabel(w === 'A' ? r.b : r.a);
  const hi = Math.max(hd.a, hd.b), lo = Math.min(hd.a, hd.b);
  return t('🏆 {win} beat {lose} {score} in {sport}. Scored with DuelPoin: {link}', { win, lose, score: hi + '–' + lo, sport: sportInfo[r.sport] ? sportInfo[r.sport].name : r.sport, link: matchLinkUrl(r, 'share', getLang()) });
}
export const linkOf = r => matchLinkUrl(r, 'share', getLang());

// WhatsApp: 🏸 Darren beat Budi 21–17, 21–15 — scored with DuelPoin https://duelpoin.com/m?ref=wa#...
export function whatsappText(r) {
  const win = sideLabel(r.winner === 'A' ? r.a : r.b), lose = sideLabel(r.winner === 'A' ? r.b : r.a), info = sportInfo[r.sport] || { icon: '🏅' };
  return t('{icon} {win} beat {lose} {score} — scored with DuelPoin {link}', { icon: info.icon, win, lose, score: gamesText(r), link: matchLinkUrl(r, 'wa', getLang()) });
}
export const whatsappUrl = r => 'https://wa.me/?text=' + encodeURIComponent(whatsappText(r));

export async function cardBlob(r, size) { return cardToBlob(await drawResultCard(cardData(r, size))); }

function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall through */ }
  try {                                                                       // older browsers / not allowed: a hidden textarea
    const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.append(t); t.select(); const ok = document.execCommand && document.execCommand('copy'); t.remove(); return !!ok;
  } catch (e) { return false; }
}

export const canShareFiles = file => { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { return false; } };

// Share the card. Returns 'native' | 'download' | 'cancelled' | 'failed'. Cancelling the OS sheet is not an error.
export async function shareRecord(r, size, blob) {
  let b = blob;
  if (!b) { try { b = await cardBlob(r, size); } catch (e) { return 'failed'; } }
  const file = new File([b], 'duelpoin-result.png', { type: 'image/png' });
  if (canShareFiles(file)) {
    try { await navigator.share({ files: [file], text: shareText(r), title: t('DuelPoin result') }); return 'native'; }
    catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }          // any other failure: fall back to the download
  }
  try { download(b, 'duelpoin-result.png'); return 'download'; } catch (e) { return 'failed'; }
}
