import { h } from '../dom.js';
import { icon } from './Icons.js';
import { T, t } from '../i18n/index.js';

// Status is always icon + words, never colour alone.
const KINDS = {
  live: { text: T('LIVE'), glyph: null },                  // pulsing dot drawn in CSS
  completed: { text: T('COMPLETED'), glyph: 'check' },
  upcoming: { text: T('UPCOMING'), glyph: 'clock' },
  next: { text: T('NEXT UP'), glyph: 'arrow' },
  idle: { text: T('WAITING'), glyph: 'clock' },
  paused: { text: T('PAUSED'), glyph: 'pause' },
  skipped: { text: T('NOT NEEDED'), glyph: null },
};

export function StatusBadge(kind, label) {
  const k = KINDS[kind] || KINDS.upcoming;
  return h('span', { class: 'badge ' + kind }, k.glyph ? icon(k.glyph, 14) : h('i', { class: 'live-dot', 'aria-hidden': 'true' }), t(label || k.text));
}
