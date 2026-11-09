import { h, openSheet } from '../dom.js';
import { SportCard } from './SportCard.js';
import { PrimaryButton, SecondaryButton } from './Buttons.js';
import { visibleModes } from '../logic/tournamentModes.js';
import { t } from '../i18n/index.js';

// "Tournament" opens this list. Each mode has a one-line description on its card; tapping a card opens a fuller
// explanation (how it works, who it's for, what you need) with a Continue button.
// o: { onPick(mode) }
export function TournamentChooser(o) {
  return h('div', { class: 'screen menu' },
    h('div', { class: 'page-head' },
      h('h1', { class: 'page-title' }, t('Which kind of tournament?')),
      h('p', { class: 'page-sub' }, t('Tap one to see how it works.'))),
    h('div', { class: 'resume-list' }, visibleModes().map(m =>
      SportCard({
        icon: m.icon, title: m.name, sub: m.tagline, resume: true, onClick: () => o.onPick(m),
        badge: m.available ? null : t('COMING SOON'),
      }))));
}

// The fuller explanation. onContinue is only called for modes that are available.
export function openModeDetail(mode, onContinue) {
  const fact = (label, text) => h('div', { class: 'fact' }, h('strong', {}, label), h('span', {}, text));
  const sheet = openSheet(mode.name,
    h('p', { class: 'sheet-tag' }, mode.tagline),
    h('h3', { class: 'eyebrow' }, t('How it works')),
    h('ul', { class: 'sheet-list' }, mode.how.map(line => h('li', {}, line))),
    h('div', { class: 'facts' }, fact(t('Best for'), mode.best), fact(t('You\'ll need'), mode.needs)),
    h('div', { class: 'sheet-actions' },
      mode.available
        ? PrimaryButton(t('Continue'), () => { sheet.close(); onContinue(mode); }, { icon: 'arrow', big: true })
        : h('p', { class: 'muted center small' }, t('This mode is being built. It will appear here when it is ready.')),
      SecondaryButton(t('Close'), () => sheet.close())));
  return sheet;
}
