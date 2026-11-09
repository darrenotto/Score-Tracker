import { h } from '../dom.js';
import { PhotoGallery, openLightbox } from './PhotoGallery.js';
import { StandingsRow } from './StandingsRow.js';
import { PrimaryButton, SecondaryButton } from './Buttons.js';
import { standings } from '../logic/playerQueueLogic.js';
import { matchById } from '../logic/sessionState.js';
import { sports } from '../logic/sports.js';
import { scoreLine } from '../logic/scoreLogic.js';
import { t as tr } from '../i18n/index.js';

// Match photos shaped like "rounds" so the shared gallery can show them (keyed by match seq).
export function photoGroups(t) {
  return t.matchHistory.filter(m => m.photos.length).map(m => ({
    round: m.seq, photos: m.photos,
    label: tr('Round {n}', { n: m.round }) + ' · ' + t.courts.filter(c => c.id === m.court)[0].name + ' · ' + tr('{a} vs {b}', { a: m.teams.teamA.join(' & '), b: m.teams.teamB.join(' & ') }),
  }));
}

export function shareText(t) {
  const top = standings(t).slice(0, 3);
  return '🏆 ' + t.name + ' (' + sports[t.sport].name + ')\n' +
    top.map((r, i) => (i + 1) + '. ' + r.name + ' ' + tr('{w}W-{l}L', { w: r.wins, l: r.losses })).join('\n') +
    '\n' + tr('{n} matches played — DuelPoin', { n: t.matchHistory.filter(m => m.status === 'completed').length });
}

// Session complete: standings first (that's what people want), the match list and photos below.
// o: { t, onMenu, onDelete, onShare, onDeletePhoto(matchSeq, idx) }
export function SessionSummary(o) {
  const t = o.t, table = standings(t), courtName = id => t.courts.filter(c => c.id === id)[0].name;
  const done = t.rounds.map(r => ({ r, ms: r.matches.map(id => matchById(t, id)).filter(m => m.status === 'completed') })).filter(x => x.ms.length);
  return h('div', { class: 'ss' },
    h('div', { class: 'ss-hero' },
      h('div', { class: 'qm-win-label' }, tr('Session complete')),
      h('h1', {}, table.length ? tr('{name} leads', { name: table[0].name }) : tr('No matches played')),
      h('p', { class: 'muted' }, t.name + ' · ' + tr('{n} matches', { n: t.matchHistory.filter(m => m.status === 'completed').length }))),
    h('div', { class: 'ss-body' },
      h('h3', { class: 'eyebrow' }, tr('Standings')),
      table.length ? h('ol', { class: 'srl' }, table.map((r, i) => StandingsRow({ rank: i + 1, name: r.name, wins: r.wins, losses: r.losses, diff: r.diff })))
        : h('p', { class: 'muted' }, tr('No completed matches.')),
      done.length ? [
        h('h3', { class: 'eyebrow' }, tr('Matches')),
        done.map(x => h('div', { class: 'ss-round' }, h('h4', {}, tr('Round {n}', { n: x.r.round })),
          h('ul', { class: 'recap' }, x.ms.map(m => h('li', {},
            h('span', { class: 'recap-n' }, courtName(m.court)),
            h('span', { class: 'recap-line' }, m.teams.teamA.join(' & ') + ' ' + scoreLine(m, '–') + ' ' + m.teams.teamB.join(' & '))))))),
      ] : null,
      photoGroups(t).length ? [h('h3', { class: 'eyebrow' }, tr('Photos')), PhotoGallery(photoGroups(t), (seq, i) => {
        const g = photoGroups(t).filter(x => x.round === seq)[0];
        openLightbox(g.photos[i], () => o.onDeletePhoto(seq, i));
      })] : null),
    h('div', { class: 'ss-foot' },
      PrimaryButton(tr('Share Standings'), o.onShare, { icon: 'share' }),
      SecondaryButton(tr('Home'), o.onMenu, { icon: 'home' }),
      h('button', { type: 'button', class: 'link', onclick: o.onDelete }, tr('Delete these results'))));
}
