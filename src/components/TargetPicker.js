import { h } from '../dom.js';
import { sports } from '../logic/sports.js';
import { RadioGroup } from './Radio.js';
import { SegmentedControl } from './SegmentedControl.js';
import { t } from '../i18n/index.js';

// The one extra rule each sport can need at setup:
//   Squash: play to 11 or 15.  Basketball: any target.\n//   Tennis/Padel: games per set (4-8, default 6) and the deuce rule (standard deuce or golden point).
// onChange(target), onNoAd(bool)
export function TargetPicker(sport, target, onChange, noAd, onNoAd) {
  const s = sports[sport];
  if (s.targetOptions) {
    return RadioGroup(t('Play to'), 'target', target, s.targetOptions.map(n => [n, t('First to {n} (PAR)', { n })]), v => onChange(+v));
  }
  if (s.customizable) {
    return h('label', { class: 'field' }, h('span', {}, t('Points to win')),
      h('input', { type: 'number', inputMode: 'numeric', min: 1, max: 999, value: target, required: true,
        oninput: e => onChange(Math.min(999, Math.max(1, +e.target.value || 1))) }));
  }
  if (s.system === 'tennis') {
    // the games-per-set buttons repaint themselves, so the screens that use this don't need to re-render
    let box = null;
    const paint = value => {
      const el = h('div', { class: 'field' }, h('span', {}, t('Games per set')),
        SegmentedControl({ label: t('Games per set'), value, options: s.gamesOptions.map(n => ({ value: n, label: String(n) + (n === s.winAt ? ' ' + t('(usual)') : '') })),
          onChange: v => { onChange(+v); paint(+v); } }),
        h('small', { class: 'muted' }, t('First to {n} games wins the set (by 2); a tiebreak is played at {n}–{n}.', { n: value })));
      if (box && box.parentNode) box.replaceWith(el);
      box = el;
      return el;
    };
    return [paint(s.gamesOptions.indexOf(+target) >= 0 ? +target : s.winAt), RadioGroup(t('At deuce (40–40)'), 'deuce', noAd ? 'golden' : 'adv',
      [['adv', t('Standard deuce (advantage: win by 2 points)')], ['golden', t('Golden point at deuce (one deciding point)')]], v => onNoAd(v === 'golden'))];
  }
  return null;
}
