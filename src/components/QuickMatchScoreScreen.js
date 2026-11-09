import { ScoreStage } from './ScoreStage.js';
import { serveInfo } from '../logic/serveLogic.js';
import { t } from '../i18n/index.js';
import { gameNumber, seriesText, supportsBestOf, bestOfOf, bestOfLabel, canChangeFormat, canStepBackGame as canStepBack } from '../logic/quickMatch.js';

// Quick Match: one game (one set in tennis/padel) between two teams, with Undo / Photo / Reset.
// q: the quick match; o: { rules, onTap(side), onPhoto(), onUndo(), onReset(), onEnd(), onHelp(), onSettings(), onRename(side), onFormat() }
export function QuickMatchScoreScreen(q, o) {
  const g = q.game, tennis = o.rules.system === 'tennis';
  return ScoreStage({
    rules: o.rules, game: g, nameA: q.nameA, nameB: q.nameB,
    subA: (q.playersA || []).join(' & '), subB: (q.playersB || []).join(' & '),
    serve: serveInfo({
      sport: q.sport, rules: o.rules, game: g, serve: q.serve, doubles: q.format === 'doubles',
      names: { A: q.playersA || [], B: q.playersB || [] }, teamNames: { A: q.nameA, B: q.nameB },
    }),
    unit: (tennis ? t('Set {n}', { n: gameNumber(q) }) : t('Game {n}', { n: gameNumber(q) })) + (seriesText(q) ? ' · ' + seriesText(q) : ''),
    format: supportsBestOf(q.sport) ? { label: bestOfLabel(bestOfOf(q)), onClick: canChangeFormat(q) ? o.onFormat : null } : null,
    onTap: o.onTap, onHelp: o.onHelp, onSettings: o.onSettings, onRename: o.onRename,
    controls: [
      { label: t('Undo'), icon: 'undo', onClick: o.onUndo, disabled: !g.log.length && !canStepBack(q), aria: t('Undo last point') },
      { label: t('Photo') + (q.photos.length ? ' (' + q.photos.length + ')' : ''), icon: 'camera', onClick: o.onPhoto, aria: t('Take photo') },
      { label: t('End'), icon: 'flag', onClick: o.onEnd, disabled: !g.log.length, aria: t('End match and show the result') },
      { label: t('Reset'), icon: 'reset', onClick: o.onReset, cls: 'reset', aria: t('Reset score') },
    ],
  });
}
