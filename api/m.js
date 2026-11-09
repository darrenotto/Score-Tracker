// GET /m?d=<payload>  ->  the shared-result page with this match's own title, description and image in the <head>, so a link pasted
// into WhatsApp / Facebook / X shows the actual result. The page itself (src/matchPage.js) draws the card in the browser.
// A missing or invalid `d` still gets the normal page with the default tags (the page then shows a friendly message).
import { TEMPLATE } from './_m-template.js';
import { methodGuard, readMatch, describe, esc } from './_lib.js';
import { siteUrl } from '../src/config.js';
import { T, translate } from '../src/i18n/index.js';

export const config = { runtime: 'edge' };

const setMeta = (html, attr, name, value) =>
  html.replace(new RegExp('<meta ' + attr + '="' + name + '" content="[^"]*">'), () => '<meta ' + attr + '="' + name + '" content="' + esc(value) + '">');

export default function handler(request) {
  const bad = methodGuard(request);
  if (bad) return bad;
  const m = readMatch(new URL(request.url));
  let html = TEMPLATE;
  if (m.state === 'ok') {
    const d = describe(m.rec), site = siteUrl(), link = site + '/m?d=' + m.d, image = site + '/api/og?d=' + m.d;
    const desc = translate(m.rec.lang, T('Scored with DuelPoin, the free score keeper. Tap, tap, done.'));
    html = html.replace(/<title>[^<]*<\/title>/, () => '<title>' + esc(d.title) + ' | DuelPoin</title>');
    html = setMeta(html, 'name', 'description', desc);
    html = setMeta(html, 'property', 'og:title', d.title);
    html = setMeta(html, 'property', 'og:description', desc);
    html = setMeta(html, 'property', 'og:url', link);
    html = setMeta(html, 'property', 'og:image', image);
    html = html.replace('</head>', () =>
      '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="' + esc(d.title) + '">\n' +
      '<meta name="twitter:title" content="' + esc(d.title) + '">\n<meta name="twitter:description" content="' + esc(desc) + '">\n<meta name="twitter:image" content="' + esc(image) + '">\n</head>');
  }
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' } });
}
