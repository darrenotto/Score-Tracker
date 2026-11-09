import { h, openModalClass } from '../dom.js';
import { sportInfo } from '../logic/sportRules.js';
import { pathForSport } from '../logic/deepLinks.js';
import { t } from '../i18n/index.js';

// Scrollable rules sheet. Opened only on request (the "?" on the scoring screen and on each sport card), never automatically.
// o: { sport } — plus, optionally, { onQuick(), onTournament(), onCourts() } to show the mode choice in the footer
// (the sheet closes itself first). Without them the footer is just a "Got it" button.
export function SportRulesPopup(o) {
  const info = sportInfo[o.sport];
  let m;
  const pick = fn => () => { m.close(); fn(); };

  const body = h('div', { class: 'rules-body' },
    info.sections.map(s => h('section', {},
      h('h4', {}, info.icon + ' ' + s.title),
      h('ul', {}, s.points.map(p => h('li', {}, p))))),
    h('div', { class: 'app-note' }, h('strong', {}, t('In this app: ')), info.app),
    h('p', { class: 'muted small' }, t('A general summary — check your league or club for local rules. '),
      h('a', { href: '/rules' + pathForSport(o.sport), target: '_blank', rel: 'noopener' }, t('Read the full {sport} rules page', { sport: info.name.toLowerCase() }))));

  m = openModalClass('rules',
    h('div', { class: 'rules-head' },
      h('h2', {}, t('{sport} RULES', { sport: info.name.toUpperCase() })),
      h('button', { class: 'icon', 'aria-label': t('Close rules'), onclick: () => m.close() }, '✕')),
    body,
    o.onQuick
      ? h('div', { class: 'rules-foot' },
          h('div', { class: 'row' },
            h('button', { class: 'primary', onclick: pick(o.onQuick) }, t('Quick Match')),
            h('button', { class: 'primary', onclick: pick(o.onTournament) }, t('Tournament'))),
          h('button', { class: 'link', onclick: pick(o.onCourts) }, t('Court session (drop-in play with many players)')))
      : h('div', { class: 'rules-foot' }, h('button', { class: 'primary', onclick: () => m.close() }, t('Got it'))));
  m.back.addEventListener('click', e => { if (e.target === m.back) m.close(); });
  return m;
}
