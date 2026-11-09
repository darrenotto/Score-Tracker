import { h } from '../dom.js';
import { SetupWizard, ReviewList } from './SetupWizard.js';
import { SegmentedControl } from './SegmentedControl.js';
import { TargetPicker } from './TargetPicker.js';
import { ServeSetup } from './ServeSetup.js';
import { getRules } from '../logic/sports.js';
import { sportInfo } from '../logic/sportRules.js';
import { rulesText } from '../logic/scoreLogic.js';
import { playersPerMatch } from '../logic/courtAssignmentLogic.js';
import { T, t as tr } from '../i18n/index.js';

export const newSessionDraft = () => ({ name: '', format: 'doubles', courts: 2, players: '' });

const STEPS = [T('Courts'), T('Players'), T('Start')];
const playerList = d => d.players.split('\n').map(s => s.trim()).filter(Boolean);

// Court Session setup: how many courts, who's here, go. Players can also be added later from the Queue tab.
// o: { draft, sport, target, noAd, serve, step, onStep(n), onTarget(n), onNoAd(b), onRerender(), onBack(), onStart() }
export function SessionSetup(o) {
  const d = o.draft, per = playersPerMatch(d.format);
  let content, nextLabel = tr('Next'), nextIcon, onNext;

  if (o.step === 0) {
    content = h('div', { class: 'wiz-fields' },
      h('div', { class: 'field' }, h('span', {}, tr('Number of courts')),
        SegmentedControl({ label: tr('Number of courts'), value: d.courts, options: [1, 2, 3, 4, 5, 6].map(n => ({ value: n, label: String(n) })), onChange: v => { d.courts = +v; o.onRerender(); } })),
      h('div', { class: 'field' }, h('span', {}, tr('Match type')),
        SegmentedControl({ label: tr('Match type'), value: d.format, options: [{ value: 'doubles', label: tr('Doubles (4)') }, { value: 'singles', label: tr('Singles (2)') }], onChange: v => { d.format = v; o.onRerender(); } })),
      h('label', { class: 'field' }, h('span', {}, tr('Session name (optional)')),
        h('input', { type: 'text', value: d.name, placeholder: tr('Friday Night {sport}', { sport: sportInfo[o.sport].name }), maxLength: 30, oninput: e => { d.name = e.target.value; } })));
    onNext = () => o.onStep(1);
  } else if (o.step === 1) {
    const need = per * d.courts;
    const hint = h('p', { class: 'muted small wiz-hint' });
    const update = () => {
      const c = playerList(d).length;
      const count = c === 1 ? tr('1 player') : tr('{n} players', { n: c });
      const fill = c >= need ? (d.courts > 1 ? tr('enough to fill all {n} courts', { n: d.courts }) : tr('enough to fill the court'))
        : (c >= per ? (Math.floor(c / per) > 1 ? tr('enough for {n} courts, add more any time', { n: Math.floor(c / per) }) : tr('enough for 1 court, add more any time')) : tr('need {n} to start a match, add more any time', { n: per }));
      hint.textContent = count + ' · ' + fill;
    };
    content = h('div', { class: 'wiz-fields fill' },
      h('label', { class: 'field fill' }, h('span', {}, tr('Players — one per line, in arrival order')),
        h('textarea', { value: d.players, placeholder: 'Jessica\nLaura\nEmilia\nSophie', oninput: e => { d.players = e.target.value; update(); } })),
      hint);
    update();
    onNext = () => o.onStep(2);
  } else {
    const rules = getRules(o.sport, o.target, o.noAd), c = playerList(d).length;
    content = h('div', { class: 'wiz-fields' },
      TargetPicker(o.sport, o.target, o.onTarget, o.noAd, o.onNoAd),
      ServeSetup({ sport: o.sport, doubles: d.format === 'doubles', serve: o.serve, onRerender: o.onRerender, simple: true }),
      ReviewList([
        [tr('Sport'), sportInfo[o.sport].name],
        [tr('Courts'), String(d.courts)],
        [tr('Match type'), d.format === 'doubles' ? tr('Doubles') : tr('Singles')],
        [tr('Players'), String(c)],
        [tr('Rules'), rulesText(rules)],
      ]));
    nextLabel = tr('Start Session'); nextIcon = 'play'; onNext = o.onStart;
  }
  return SetupWizard({ steps: STEPS.map(s => tr(s)), step: o.step, content, nextLabel, nextIcon, onNext, onBack: o.step === 0 ? o.onBack : () => o.onStep(o.step - 1) });
}
