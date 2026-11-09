import { h, toast } from '../dom.js';
import { SetupWizard, ReviewList } from './SetupWizard.js';
import { SegmentedControl } from './SegmentedControl.js';
import { TargetPicker } from './TargetPicker.js';
import { ServeSetup } from './ServeSetup.js';
import { unitName, getRules } from '../logic/sports.js';
import { withChips } from './NameChips.js';
import { T } from '../i18n/index.js';
import { sportInfo } from '../logic/sportRules.js';
import { rulesText } from '../logic/scoreLogic.js';
import { t } from '../i18n/index.js';

const DAYS = [T('Sunday'), T('Monday'), T('Tuesday'), T('Wednesday'), T('Thursday'), T('Friday'), T('Saturday')];

export const newDraft = () => ({
  name: t('{day} Tournament', { day: t(DAYS[new Date().getDay()]) }), format: 'singles', bestOf: 3,
  teamA: t('Team A'), teamB: t('Team B'), playersA: [t('Player 1'), t('Player 2')], playersB: [t('Player 3'), t('Player 4')],
});

// True when every visible field has text.
export function draftComplete(d) {
  const n = d.format === 'doubles' ? 2 : 1;
  return [d.name, d.teamA, d.teamB].concat(d.playersA.slice(0, n), d.playersB.slice(0, n)).every(s => s.trim());
}

// 'Set' -> 'Sets', 'Game' -> 'Games' (as shown in the segmented control; Indonesian keeps the singular)
const plural = u => (u === t('Set') ? t('Sets') : u === t('Game') ? t('Games') : u + 's');
const STEPS = [T('Players'), T('Match format'), T('Summary')];

// Tournament = one match between two sides, played as a best-of series. Three short steps.
// o: { draft, sport, target, noAd, serve, step, onStep(n), onTarget(n), onNoAd(b), onRerender(), onBack(), onStart() }
export function TournamentSetup(o) {
  const d = o.draft, doubles = d.format === 'doubles', count = doubles ? 2 : 1, unit = unitName(o.sport);
  const field = (label, value, set, chips) => { const l = h('label', { class: 'field' }, h('span', {}, label),
    h('input', { type: 'text', value, maxLength: 30, required: true, placeholder: label, oninput: e => set(e.target.value) })); return chips ? withChips(l, o.sport) : l; };
  const teamBlock = (side, teamKey, playersKey) => h('div', { class: 'team-block ' + side },
    field(t('Team {side} name', { side }), d[teamKey], v => { d[teamKey] = v; }, true),
    Array.from({ length: count }, (_, i) => field(t('Player {n}', { n: i + 1 }), d[playersKey][i], v => { d[playersKey][i] = v; }, true)));

  let content, nextLabel = t('Next'), nextIcon, onNext;
  if (o.step === 0) {
    content = h('div', { class: 'wiz-fields' },
      field(t('Tournament name'), d.name, v => { d.name = v; }),
      h('div', { class: 'field' }, h('span', {}, t('Format')),
        SegmentedControl({ label: t('Format'), value: d.format, options: [{ value: 'singles', label: t('Singles') }, { value: 'doubles', label: t('Doubles') }], onChange: v => { d.format = v; o.onRerender(); } })),
      h('div', { class: 'wiz-teams' }, teamBlock('A', 'teamA', 'playersA'), teamBlock('B', 'teamB', 'playersB')));
    onNext = () => (draftComplete(d) ? o.onStep(1) : toast(t('Fill in every name')));
  } else if (o.step === 1) {
    content = h('div', { class: 'wiz-fields' },
      h('div', { class: 'field' }, h('span', {}, t('Best of')),
        SegmentedControl({ label: t('Best of'), value: d.bestOf, options: [1, 3, 5].map(n => ({ value: n, label: t('{n} {unit}', { n, unit: n > 1 ? plural(unit) : unit }) })), onChange: v => { d.bestOf = +v; o.onRerender(); } })),
      h('p', { class: 'muted small' }, t('First to win {n} {unit} wins the tournament.', { n: Math.ceil(d.bestOf / 2), unit: (Math.ceil(d.bestOf / 2) > 1 ? plural(unit) : unit).toLowerCase() })),
      TargetPicker(o.sport, o.target, o.onTarget, o.noAd, o.onNoAd),
      ServeSetup({
        sport: o.sport, doubles, teamA: d.teamA, teamB: d.teamB, playersA: d.playersA, playersB: d.playersB,
        serve: o.serve, onRerender: o.onRerender,
      }));
    onNext = () => o.onStep(2);
  } else {
    const rules = getRules(o.sport, o.target, o.noAd), pa = d.playersA.slice(0, count).join(' & '), pb = d.playersB.slice(0, count).join(' & ');
    content = h('div', { class: 'wiz-fields' },
      h('p', { class: 'muted' }, t('Check everything, then start. You can pause and come back any time — it saves as you go.')),
      ReviewList([
        [t('Sport'), sportInfo[o.sport].name],
        [t('Tournament'), d.name.trim()],
        [t('Match'), t('{a} vs {b}', { a: d.teamA.trim(), b: d.teamB.trim() })],
        [t('Players'), pa + '  /  ' + pb],
        [t('Format'), (doubles ? t('Doubles') : t('Singles')) + ' · ' + t('Best of {n}', { n: d.bestOf })],
        [t('Rules'), rulesText(rules)],
        o.serve.on ? [t('Server'), t('Tracked')] : null,
      ]));
    nextLabel = t('Start Tournament'); nextIcon = 'play'; onNext = o.onStart;
  }
  return SetupWizard({ steps: STEPS.map(s => t(s)), step: o.step, content, nextLabel, nextIcon, onNext, onBack: o.step === 0 ? o.onBack : () => o.onStep(o.step - 1) });
}
