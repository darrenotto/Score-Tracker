import { h } from '../dom.js';
import { WinnerView } from './WinnerView.js';
import { seriesScore, teamName, playersText, unitOf, unitsOf } from '../logic/tournamentLogic.js';
import { scoreLine } from '../logic/scoreLogic.js';
import { t as tr } from '../i18n/index.js';

// The Champion screen: winner, final series result, a compact per-game recap and the photos.
// o: { t, onMenu, onNew, onDelete, onShare, onDeletePhoto(round, idx) }
export function TournamentSummary(o) {
  const t = o.t, w = t.matchWinner, s = seriesScore(t.rounds), unit = unitOf(t);
  const A = teamName(t, 'A'), B = teamName(t, 'B');

  const recap = h('ul', { class: 'recap', 'aria-label': tr('Results by {unit}', { unit: unit.toLowerCase() }) },
    t.rounds.filter(r => r.winner || r.log.length).map(r => h('li', {},
      h('span', { class: 'recap-n' }, tr('{unit} {n}', { unit, n: r.round })),
      h('span', { class: 'recap-line' }, A + ' ' + scoreLine(r, '–') + ' ' + B),
      r.winner ? h('span', { class: 'recap-w' }, '✓ ' + teamName(t, r.winner)) : null)));

  const flat = [];
  t.rounds.forEach(r => r.photos.forEach((src, idx) => flat.push({ src, round: r.round, idx })));

  return WinnerView({
    label: tr('Champion'), side: w || 'A',
    name: w ? teamName(t, w) : tr('No winner'), players: w ? playersText(t, w) : '',
    score: s.A + ' – ' + s.B, series: tr('Best of {n}', { n: t.bestOf }) + ' · ' + tr('{units} won', { units: unitsOf(t) }),
    meta: t.name || tr('Tournament'),
    sideTop: recap,
    photos: flat.map(f => f.src), onDeletePhoto: i => o.onDeletePhoto(flat[i].round, flat[i].idx),
    primary: { label: tr('Share Result'), icon: 'share', onClick: o.onShare },
    secondary: [{ label: tr('New Tournament'), icon: 'reset', onClick: o.onNew }, { label: tr('Home'), icon: 'home', onClick: o.onMenu }],
    link: { label: tr('Delete these results'), onClick: o.onDelete },
  });
}
