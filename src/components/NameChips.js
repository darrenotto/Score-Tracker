import { h } from '../dom.js';
import { loadMatches, recentPlayers } from '../logic/matchLog.js';

// Tap-to-fill chips with the names used in recent matches (up to 12, newest first). Renders nothing when there are none yet,
// or when storage is unavailable. Tapping a chip puts the name in `input` (and fires its input event so drafts stay in sync).
// sport: when given, names used in that sport are listed first-class (others are still offered after them).
export function NameChips(input, sport) {
  let names = [];
  try { const all = loadMatches(); names = recentPlayers(all, sport, 12); if (names.length < 12) names = names.concat(recentPlayers(all, null, 12).filter(n => names.indexOf(n) < 0)).slice(0, 12); } catch (e) { names = []; }
  if (!names.length) return null;
  return h('div', { class: 'chips', role: 'group', 'aria-label': 'Recent players' }, names.map(n =>
    h('button', {
      type: 'button', class: 'chip', title: n,
      onclick: () => { input.value = n; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus(); },
    }, n)));
}

// A labelled text field with chips under it: field(labelNode).
export const withChips = (label, sport) => {
  const input = label.querySelector('input');
  const chips = input ? NameChips(input, sport) : null;
  return chips ? h('div', { class: 'fieldbox' }, label, chips) : label;
};
