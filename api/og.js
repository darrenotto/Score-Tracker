// GET /api/og?d=<payload>  ->  a 1200x630 PNG of one match result, used as og:image for WhatsApp / Instagram / Facebook previews.
// The payload is the same compact base64url JSON as the share link. Anything invalid is a 400. The image depends only on `d`, so it
// is cached for a year.
import { ImageResponse } from '@vercel/og';
import { methodGuard, badRequest, readMatch } from './_lib.js';
import { headline, gamesText } from '../src/logic/matchLog.js';
import { sportInfo } from '../src/logic/sportRules.js';
import { SPORT_BG, clipName } from '../src/logic/resultCard.js';
import { T, translate, localeFor } from '../src/i18n/index.js';

export const config = { runtime: 'edge' };

const el = (style, ...children) => ({ type: 'div', props: { style: Object.assign({ display: 'flex' }, style), children: children.length === 1 ? children[0] : children } });
const text = (style, s) => el(Object.assign({ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, style), s);

function side(rec, key, hd, tr) {
  const names = (key === 'A' ? rec.a : rec.b).slice(0, 2).map(clipName);
  const win = rec.winner === key, n = String(key === 'A' ? hd.a : hd.b);
  return el({ flexDirection: 'column', alignItems: 'center', width: 470 },
    text({ fontSize: 210, lineHeight: 1, fontWeight: 800, color: win ? '#FFFFFF' : '#8FA6BC' }, n),
    el({ flexDirection: 'column', alignItems: 'center', marginTop: 8, width: 470 },
      names.map(nm => text({ fontSize: names.length > 1 ? 40 : 52, fontWeight: 800, color: win ? '#16D9A0' : '#C4D4E4', maxWidth: 470, justifyContent: 'center' }, nm))),
    win ? el({ marginTop: 14, padding: '6px 26px', borderRadius: 30, backgroundColor: '#16D9A0', color: '#03251B', fontSize: 26, fontWeight: 800 }, tr(T('WINNER'))) : el({ height: 54 }, ''));
}

export default function handler(request) {
  const bad = methodGuard(request);
  if (bad) return bad;
  const m = readMatch(new URL(request.url));
  if (m.state !== 'ok') return badRequest();
  const rec = m.rec, hd = headline(rec), info = sportInfo[rec.sport] || { name: rec.sport }, tr = s => translate(rec.lang, s);
  const bg = SPORT_BG[rec.sport] || ['#0C2640', '#06121D'];
  const date = new Date(rec.at).toLocaleDateString(localeFor(rec.lang) || 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const detail = rec.games.length > 1 || rec.games[0].tb != null ? gamesText(rec) : (rec.early ? tr(T('Ended early')) : '');
  const tree = el({ width: 1200, height: 630, flexDirection: 'column', justifyContent: 'space-between', padding: '40px 60px 34px', color: '#FFFFFF', backgroundImage: 'linear-gradient(180deg, ' + bg[0] + ', ' + bg[1] + ')' },
    el({ justifyContent: 'space-between', alignItems: 'center' },
      text({ fontSize: 40, fontWeight: 800, letterSpacing: 2 }, tr(info.name).toUpperCase()),
      text({ fontSize: 32, color: '#C4D4E4' }, date)),
    el({ justifyContent: 'center', alignItems: 'center', gap: 20 },
      side(rec, 'A', hd, tr), text({ fontSize: 110, color: '#8FA6BC', fontWeight: 800, marginTop: -50 }, '–'), side(rec, 'B', hd, tr)),
    el({ flexDirection: 'column', alignItems: 'center', gap: 10 },
      text({ fontSize: 32, color: '#C4D4E4', maxWidth: 1000, height: 40 }, detail),
      el({ width: 1080, height: 2, backgroundColor: 'rgba(255,255,255,.18)' }, ''),
      text({ fontSize: 30, fontWeight: 700 }, tr(T('Scored with DuelPoin')) + ' · duelpoin.com')));
  return new ImageResponse(tree, { width: 1200, height: 630, headers: { 'Cache-Control': 'public, immutable, no-transform, max-age=31536000' } });
}
