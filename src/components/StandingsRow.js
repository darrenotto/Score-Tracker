import { h } from '../dom.js';
import { t } from '../i18n/index.js';

// Compact standings row for phones: rank, name, W–L and point difference. (No wide table.)
// o: { rank, name, wins, losses, diff }
export function StandingsRow(o) {
  return h('li', { class: 'sr' + (o.rank === 1 ? ' first' : '') },
    h('span', { class: 'sr-rank' }, o.rank),
    h('span', { class: 'sr-name' }, o.name),
    h('span', { class: 'sr-wl', 'aria-label': t('{w} wins, {l} losses', { w: o.wins, l: o.losses }) }, h('b', {}, o.wins), ' – ', o.losses),
    h('span', { class: 'sr-diff', 'aria-label': t('Point difference {n}', { n: o.diff }) }, (o.diff > 0 ? '+' : '') + o.diff));
}
