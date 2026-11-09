import { h } from '../dom.js';
import { TargetPicker } from './TargetPicker.js';
import { ServeSetup } from './ServeSetup.js';
import { RadioGroup } from './Radio.js';
import { withChips } from './NameChips.js';
import { t } from '../i18n/index.js';

export const newQuickDraft = () => ({
  nameA: t('Team A'), nameB: t('Team B'), format: 'singles',
  playersA: [t('Player 1'), t('Player 2')], playersB: [t('Player 3'), t('Player 4')],
});

// o: { draft, sport, target, onTarget(n), noAd, onNoAd(b), serve, onRerender(), onBack(), onStart() }
// The draft is mutated as the user types.
export function QuickMatchSetup(o) {
  const d = o.draft;
  const name = (label, key) => withChips(h('label', { class: 'field' }, h('span', {}, label),
    h('input', { type: 'text', value: d[key], maxLength: 30, required: true, placeholder: label, oninput: e => { d[key] = e.target.value; } }),
    h('small', { class: 'muted' }, t('Display name only'))), o.sport);
  const player = (label, arr, i) => withChips(h('label', { class: 'field' }, h('span', {}, label),
    h('input', { type: 'text', value: arr[i], maxLength: 30, required: true, placeholder: label, oninput: e => { arr[i] = e.target.value; } })), o.sport);

  // Doubles needs player names so we can say WHICH player is serving.
  const doubles = d.format === 'doubles';
  const players = [
    RadioGroup(t('Match type'), 'qformat', d.format, [['singles', t('Singles')], ['doubles', t('Doubles')]], v => { d.format = v; o.onRerender(); }),
    doubles ? [
      player(t('{team} – Player 1', { team: d.nameA }), d.playersA, 0), player(t('{team} – Player 2', { team: d.nameA }), d.playersA, 1),
      player(t('{team} – Player 1', { team: d.nameB }), d.playersB, 0), player(t('{team} – Player 2', { team: d.nameB }), d.playersB, 1),
    ] : null,
  ];

  return h('form', { class: 'screen setup', onsubmit: e => { e.preventDefault(); o.onStart(); } },
    h('h2', {}, t('Team Setup')),
    name(t('Team A Name'), 'nameA'),
    name(t('Team B Name'), 'nameB'),
    TargetPicker(o.sport, o.target, o.onTarget, o.noAd, o.onNoAd),
    ServeSetup({
      sport: o.sport, doubles, teamA: d.nameA, teamB: d.nameB, playersA: d.playersA, playersB: d.playersB,
      serve: o.serve, onRerender: o.onRerender,
    }, players),
    h('p', { class: 'info' }, t('ℹ️ Use these names to keep track of teams. Whoever taps a side scores for that team.')),
    h('div', { class: 'row' },
      h('button', { type: 'button', onclick: o.onBack }, t('← Back')),
      h('button', { type: 'submit', class: 'primary' }, t('Start Match →'))));
}
