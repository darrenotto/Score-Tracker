import { h } from '../dom.js';
import { icon } from './Icons.js';
import { t } from '../i18n/index.js';

// One step of the mobile "bracket": Game 1 → Game 2 → Final. Several sit in a strip that scrolls sideways on its own.
// A finished step is tappable (View Result). o: { label, status ('completed'|'live'|'upcoming'|'skipped'), score?, current?, onClick? }
export function TournamentRound(o) {
  const word = { completed: t('Done'), live: t('Live'), upcoming: t('Next'), skipped: t('Not needed') }[o.status];
  const inner = [
    h('span', { class: 'trd-label' }, o.label),
    h('span', { class: 'trd-score' }, o.status === 'completed' ? [icon('check', 14), ' ' + o.score] : (o.status === 'live' ? o.score : '—')),
    h('span', { class: 'trd-state' }, word + (o.onClick ? ' · ' + t('view') : '')),
  ];
  return h('li', { class: 'trd ' + o.status + (o.current ? ' current' : ''), 'aria-current': o.current ? 'step' : null },
    o.onClick
      ? h('button', { type: 'button', class: 'trd-in', onclick: o.onClick, 'aria-label': t('{label} result', { label: o.label }) }, inner)
      : h('div', { class: 'trd-in' }, inner));
}
