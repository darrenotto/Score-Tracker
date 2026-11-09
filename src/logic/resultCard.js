// Draws the shareable result card on a <canvas>: 4:5 feed (1080x1350, default) or 9:16 story (1080x1920).
// Big score, high contrast, readable at thumbnail size. Background: the match photo under a dark overlay, else a per-sport
// gradient. No external assets. Always ends with the "Scored with DuelPoin · duelpoin.com" footer.
//
// d: { sport (key), icon (emoji), sportName, a: [names], b: [names], winner: 'A'|'B', scoreA, scoreB, tb? (loser's tiebreak points),
//      detail? (e.g. "7–6 (5), 6–4"), date (ms), photo? (data URL), host (e.g. "duelpoin.com"), size?: 'feed'|'story' }
import { T, translate, getLang, localeFor } from '../i18n/index.js';
const tr = (d, s) => translate(d.lang || getLang(), s);          // card text follows the language it is shared in (d.lang), else the app's

export const CARD_W = 1080, CARD_H = 1350, STORY_H = 1920;
export const cardHeight = size => (size === 'story' ? STORY_H : CARD_H);
export const NAME_LINE_MAX = 18;                    // characters per name line; longer names end in an ellipsis

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const C = { bgBottom: '#06121D', text: '#FFFFFF', soft: '#C4D4E4', dim: '#8FA6BC', accent: '#16D9A0', onAccent: '#03251B', a: '#6FA8FF', b: '#FF8DA1' };
// A dark gradient per sport (top, bottom) and a glow colour, so a photo-less card still feels like that sport.
export const SPORT_BG = {
  badminton: ['#0C3B4A', '#06121D', 'rgba(22,217,160,.35)'], volleyball: ['#4A2A0C', '#150A04', 'rgba(255,170,60,.33)'],
  tennis: ['#1E4A12', '#07130A', 'rgba(200,240,60,.30)'], tableTennis: ['#4A1220', '#14060B', 'rgba(255,90,110,.32)'],
  padel: ['#0C2E5C', '#060F20', 'rgba(70,160,255,.34)'], basketball: ['#4A260C', '#140A05', 'rgba(255,130,50,.33)'],
  squash: ['#2C1250', '#0C0618', 'rgba(170,110,255,.33)'],
};
const bgFor = sport => SPORT_BG[sport] || ['#0C2640', C.bgBottom, 'rgba(22,217,160,.35)'];

// Shorten text to fit a width, ending in an ellipsis ("Alexander the Gre…").
export function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {                                   // longest prefix that still fits with the ellipsis
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid).trimEnd() + '…').width <= maxW) lo = mid; else hi = mid - 1;
  }
  return text.slice(0, lo).trimEnd() + '…';
}
// At most NAME_LINE_MAX characters per line, with an ellipsis when cut.
export const clipName = s => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > NAME_LINE_MAX ? t.slice(0, NAME_LINE_MAX - 1).trimEnd() + '…' : t; };

// The biggest font size (down to `min`) at which `text` fits in maxW.
function fitSize(ctx, text, weight, family, size, min, maxW) {
  for (let s = size; s > min; s -= 4) { ctx.font = weight + ' ' + s + 'px ' + family; if (ctx.measureText(text).width <= maxW) return s; }
  return min;
}

function loadImage(src) {
  return new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export const cardDate = (ms, lang) => new Date(ms || Date.now()).toLocaleDateString(localeFor(lang || getLang()), { day: 'numeric', month: 'short', year: 'numeric' });

export async function drawResultCard(d) {
  const H = cardHeight(d.size), story = H > CARD_H, off = H - CARD_H;       // off: extra height, shared by the middle and the footer
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W; canvas.height = H;
  const x = canvas.getContext('2d');
  x.textBaseline = 'alphabetic';
  const [gTop, gBottom, glowColor] = bgFor(d.sport);

  // background: sport gradient, then (if there is a photo) the photo under a dark overlay
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, gTop); bg.addColorStop(1, gBottom);
  x.fillStyle = bg; x.fillRect(0, 0, CARD_W, H);
  let hasPhoto = false;
  if (d.photo) {
    try {
      const img = await loadImage(d.photo);
      const s = Math.max(CARD_W / img.width, H / img.height), w = img.width * s, h = img.height * s;
      x.drawImage(img, (CARD_W - w) / 2, (H - h) / 2, w, h);
      x.fillStyle = 'rgba(4,12,20,.62)'; x.fillRect(0, 0, CARD_W, H);
      const fade = x.createLinearGradient(0, H * 0.45, 0, H);
      fade.addColorStop(0, 'rgba(4,12,20,0)'); fade.addColorStop(1, 'rgba(4,12,20,.55)');
      x.fillStyle = fade; x.fillRect(0, H * 0.45, CARD_W, H * 0.55);
      hasPhoto = true;
    } catch (e) { hasPhoto = false; }                  // a broken photo never breaks the card
  }
  if (!hasPhoto) {
    const cy = 330 + off / 2;
    const glow = x.createRadialGradient(CARD_W / 2, cy, 20, CARD_W / 2, cy, 520);
    glow.addColorStop(0, glowColor); glow.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = glow; x.fillRect(0, 0, CARD_W, 700 + off / 2);
    x.textAlign = 'center'; x.font = '300px ' + EMOJI; x.fillStyle = C.text;
    x.fillText(d.icon || '🏅', CARD_W / 2, 420 + off / 2);
  }

  // header: sport + date (story: lower, clear of the app's top bar)
  const hy = 118 + (story ? 110 : 0);
  x.textAlign = 'left'; x.fillStyle = C.text; x.font = '56px ' + EMOJI;
  if (hasPhoto) x.fillText(d.icon || '', 64, hy + 2);
  x.font = '800 46px ' + FONT;
  x.fillText(fitText(x, (d.sportName || '').toUpperCase(), 560), hasPhoto ? 140 : 64, hy);
  x.textAlign = 'right'; x.font = '600 38px ' + FONT; x.fillStyle = hasPhoto ? C.text : C.soft;
  x.fillText(cardDate(d.date, d.lang), CARD_W - 64, hy);

  // the score: two columns, the winner lit up
  const mid = off / 2;
  const sides = [{ cx: 300, side: 'A', names: d.a || [d.nameA], n: String(d.scoreA), tint: C.a }, { cx: 780, side: 'B', names: d.b || [d.nameB], n: String(d.scoreB), tint: C.b }];
  const COLW = 420;
  const numSize = Math.min(...sides.map(c => fitSize(x, c.n, '800', FONT, 300, 120, COLW)));    // same size for both numbers
  const lines = Math.max(...sides.map(c => Math.min(2, c.names.length)));
  x.textAlign = 'center';
  sides.forEach(c => {
    const win = d.winner === c.side;
    x.fillStyle = win ? C.text : C.dim; x.font = '800 ' + numSize + 'px ' + FONT;
    x.fillText(c.n, c.cx, 880 + mid);
    const names = c.names.slice(0, 2).map(clipName);
    const nameSize = Math.min(...names.map(n => fitSize(x, n, '800', FONT, names.length > 1 ? 52 : 64, 36, COLW)));
    x.font = '800 ' + nameSize + 'px ' + FONT; x.fillStyle = win ? C.accent : C.soft;
    names.forEach((n, i) => x.fillText(fitText(x, n, COLW), c.cx, 985 + mid + i * 58));
    if (win) {
      x.font = '800 30px ' + FONT;
      const label = tr(d, T('WINNER')), tw = x.measureText(label).width + 56, by = 1018 + mid + (lines - 1) * 58;
      x.fillStyle = C.accent; roundRect(x, c.cx - tw / 2, by, tw, 52, 26); x.fill();
      x.fillStyle = C.onAccent; x.fillText(label, c.cx, by + 37);
    }
  });
  x.fillStyle = C.dim; x.font = '800 120px ' + FONT; x.fillText('–', CARD_W / 2, 850 + mid);   // between the two numbers

  // set / game breakdown
  if (d.detail) {
    x.font = '600 38px ' + FONT; x.fillStyle = C.soft;
    x.fillText(fitText(x, d.detail, CARD_W - 160), CARD_W / 2, 1182 + mid);
  }

  // footer, always present (story: above the bottom safe zone)
  const fy = off - (story ? 60 : 0);
  x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(64, 1215 + fy, CARD_W - 128, 2);
  x.font = '700 36px ' + FONT; x.fillStyle = C.text;
  const footer = tr(d, T('Scored with DuelPoin')) + (d.host ? ' · ' + d.host : '');
  x.fillText(fitText(x, footer, CARD_W - 128), CARD_W / 2, 1285 + fy);

  return canvas;
}
export function cardToBlob(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not create the image'))), 'image/png'));
}
