import { WinnerView } from './WinnerView.js';
import { scoreLine } from '../logic/scoreLogic.js';
import { sportInfo } from '../logic/sportRules.js';
import { getRules } from '../logic/sports.js';
import { quickWinner, quickName, durationMin, gameNumber, seriesText, isMultiGame, matchWinner, matchOver, gamesWon, matchGames, canFinishHere } from '../logic/quickMatch.js';
import { cardDate } from '../logic/resultCard.js';
import { t } from '../i18n/index.js';

export const quickDurationMin = durationMin;

// "21–17, 19–21, 21–15"
const gameList = q => matchGames(q).map(g => scoreLine(g, '–')).join(', ');

// The Quick Match result screen: winner, final score, who/what/when, photos, and the things to do next.
// Best-of match with games still to play: "Game 1 won", then "Play game 2" (primary) and "Finish here" (secondary).
// o: { q, swap, onRate(n)? (only passed when the rating row should show), onSwap(bool), onShare(), onRematch(), onNewMatch(), onUndo(), onDeletePhoto(index),
//      h2h?, onNextGame(), onFinishHere(), onKeepPlaying() }
export function QuickMatchSummary(o) {
  const q = o.q, g = q.game, w = quickWinner(q), tennis = getRules(q.sport, q.target, q.noAd).system === 'tennis';
  const multi = isMultiGame(q), going = multi && !matchOver(q), meta = sportInfo[q.sport].name + '  ·  ' + t('{a} vs {b}', { a: q.nameA, b: q.nameB }) + '  ·  ' + cardDate(q.endTime) + '  ·  ' + t('{n} min', { n: durationMin(q) });
  const common = { photos: q.photos, onDeletePhoto: o.onDeletePhoto, rating: o.onRate ? { onRate: o.onRate } : null, lines: o.h2h ? [o.h2h.record, o.h2h.streak].filter(Boolean) : null };

  if (going) {                                                  // game over, match goes on
    const n = gameNumber(q), secondary = [];
    if (canFinishHere(q)) secondary.push({ label: t('Finish here'), icon: 'flag', onClick: o.onFinishHere });
    secondary.push({ label: t('New match'), icon: 'plus', onClick: o.onNewMatch });
    return WinnerView(Object.assign({}, common, {
      label: t('Game {n} won', { n }), side: w, name: quickName(q, w),
      players: ((w === 'A' ? q.playersA : q.playersB) || []).join(' & '),
      score: scoreLine(g, ' – '), series: seriesText(q, true) || null, meta, lines: null, rating: null,
      primary: { label: t('Play game {n}', { n: n + 1 }), icon: 'arrow', onClick: o.onNextGame },
      secondary,
      toggle: { label: t('Swap sides for the next game'), checked: o.swap, onChange: o.onSwap },
      link: { label: t('Wrong tap? Undo last point'), onClick: o.onUndo },
    }));
  }

  if (multi) {                                                  // the whole match is decided: games won, then every game's score
    const mw = matchWinner(q), won = gamesWon(q);
    return WinnerView(Object.assign({}, common, {
      label: q.finishedHere ? t('Winner (match ended)') : t('Winner'), side: mw, name: quickName(q, mw),
      players: ((mw === 'A' ? q.playersA : q.playersB) || []).join(' & '),
      score: won.a + ' – ' + won.b, series: gameList(q), meta,
      primary: { label: t('Share result'), icon: 'share', onClick: o.onShare },
      secondary: [{ label: t('Rematch'), icon: 'reset', onClick: o.onRematch }, { label: t('New match'), icon: 'plus', onClick: o.onNewMatch }],
      toggle: { label: t('Swap sides for the rematch'), checked: o.swap, onChange: o.onSwap },
      link: q.finishedHere ? { label: t('Not finished? Keep playing'), onClick: o.onKeepPlaying } : { label: t('Wrong tap? Undo last point'), onClick: o.onUndo },
    }));
  }

  return WinnerView(Object.assign({}, common, {
    label: q.endedManually ? t('Winner (match ended)') : t('Winner'), side: w,
    name: quickName(q, w),
    players: ((w === 'A' ? q.playersA : q.playersB) || []).join(' & '),
    score: scoreLine(g, ' – '),
    series: [tennis ? t('Set {n}', { n: gameNumber(q) }) : null, seriesText(q, true) || null].filter(Boolean).join('  ·  ') || null,
    meta,
    primary: { label: t('Share result'), icon: 'share', onClick: o.onShare },
    secondary: [{ label: t('Rematch'), icon: 'reset', onClick: o.onRematch }, { label: t('New match'), icon: 'plus', onClick: o.onNewMatch }],
    toggle: { label: t('Swap sides for the rematch'), checked: o.swap, onChange: o.onSwap },
    link: q.endedManually ? { label: t('Not finished? Back to the match'), onClick: o.onUndo } : { label: t('Wrong tap? Undo last point'), onClick: o.onUndo },
  }));
}
