import { h } from '../dom.js';
import { icon } from './Icons.js';
import { StatusBadge } from './StatusBadge.js';
import { PrimaryButton, SecondaryButton } from './Buttons.js';
import { courtById, matchById } from '../logic/sessionState.js';
import { playersPerMatch } from '../logic/courtAssignmentLogic.js';
import { t as tr } from '../i18n/index.js';

// Shown right after a match is finished: what just happened, and who plays on this court next
// (the assignment already happened — the app picked the next group from the queue).
// o: { courtId, recap?: string, onStart(), onBack() }
export function CourtReady(t, o) {
  const court = courtById(t, o.courtId), m = court.currentMatch ? matchById(t, court.currentMatch) : null;
  const short = Math.max(0, playersPerMatch(t.format) - t.queue.length);

  const recap = o.recap ? h('div', { class: 'cr-recap' }, icon('check', 18), h('span', {}, o.recap)) : null;
  if (!m) {
    return h('div', { class: 'cr' },
      recap,
      h('div', { class: 'cr-card' },
        h('div', { class: 'cr-label' }, StatusBadge('idle'), h('span', {}, tr('{court} IS FREE', { court: court.name.toUpperCase() }))),
        h('p', { class: 'cr-wait' }, short ? (short > 1 ? tr('Waiting for {n} more players before the next match can start.', { n: short }) : tr('Waiting for 1 more player before the next match can start.')) : tr('Waiting for the next match.'))),
      h('div', { class: 'cr-actions' }, PrimaryButton(tr('Back to Courts'), o.onBack, { icon: 'back' })));
  }
  return h('div', { class: 'cr' },
    recap,
    h('div', { class: 'cr-card' },
      h('div', { class: 'cr-label' }, StatusBadge('upcoming'), h('span', {}, tr('{court} READY', { court: court.name.toUpperCase() }))),
      h('div', { class: 'cr-teams' },
        h('div', { class: 'cr-team a' }, m.teams.teamA.join(' & ')),
        h('div', { class: 'cr-vs' }, tr('vs')),
        h('div', { class: 'cr-team b' }, m.teams.teamB.join(' & ')))),
    h('div', { class: 'cr-actions' },
      PrimaryButton(tr('Start Match'), o.onStart, { icon: 'play', big: true }),
      SecondaryButton(tr('Back to Courts'), o.onBack)));
}
