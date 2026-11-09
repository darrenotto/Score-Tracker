import { newGame } from './scoreLogic.js';
import { t as tr } from '../i18n/index.js';

// Small pure helpers about a Quick Match object (see startQuickMatch in app.js for its shape).
// A match ends either by reaching the winning score (game.winner) or because the players pressed "End match"
// (manualWinner: whoever was ahead at that moment).

export const quickWinner = q => (q && (q.game.winner || q.manualWinner)) || null;

// Who is ahead right now, or null when it is level (nobody to crown) or nothing was played.
export function leaderNow(q) {
  const g = q.game;
  if (!g.log.length || g.scoreA === g.scoreB) return null;
  return g.scoreA > g.scoreB ? 'A' : 'B';
}

// The state of a match after "End match": finished, with the current leader as the winner.
export function endManually(q, now) {
  const w = leaderNow(q);
  if (!w) return null;
  return Object.assign({}, q, { status: 'finished', endTime: now, manualWinner: w, endedManually: true });
}

// "Wrong tap? Undo" / "Not finished? Back to the match": reopen a finished match.
export const reopen = q => Object.assign({}, q, { status: 'playing', endTime: null, manualWinner: null, endedManually: false, recordId: null, finishedHere: false });

export const quickName = (q, side) => (side === 'A' ? q.nameA : q.nameB);

export const durationMin = q => Math.max(1, Math.round(((q.endTime || Date.now()) - q.startTime) / 60000));

// ---------- series (rematches) ----------
// Every finished game that was followed by a Rematch is kept in q.history as { winner: 'A'|'B', scoreA, scoreB }.
// The tally is by side, so renaming a team never loses its wins; swapping sides swaps the sides in the history too.
export const historyOf = q => q.history || [];
export const gameNumber = q => historyOf(q).length + 1;

export function tally(q, includeCurrent) {
  let a = 0, b = 0, n = 0;
  historyOf(q).forEach(h => { n++; if (h.winner === 'A') a++; else b++; });
  const w = includeCurrent ? quickWinner(q) : null;
  if (w) { n++; if (w === 'A') a++; else b++; }
  return { a, b, n };
}

// "Left leads 1–0", "Series level 1–1", or '' before any game has been completed.
export function seriesText(q, includeCurrent) {
  const t = tally(q, includeCurrent);
  if (!t.n) return '';
  if (t.a === t.b) return tr('Series level {a}–{b}', { a: t.a, b: t.b });
  return tr('{name} leads {a}–{b}', { name: t.a > t.b ? q.nameA : q.nameB, a: Math.max(t.a, t.b), b: Math.min(t.a, t.b) });
}

// Same sport, same names, score back to 0-0; the finished game goes into the series. swap: the teams change sides.
// o.newMatch (best-of sports, the match is over): a brand new match, so the games of the finished one are not carried over.
export function rematch(q, o, now) {
  const done = { winner: quickWinner(q), scoreA: q.game.scoreA, scoreB: q.game.scoreB };
  if (isMultiGame(q)) { done.game = q.game; if (o && o.swap) done.swapped = true; }      // best-of games keep a snapshot so Undo can step back into them
  let history = (o && o.newMatch) ? [] : historyOf(q).concat(done);
  const goingOn = isMultiGame(q) && !(o && o.newMatch);                          // the next game of the SAME best-of match keeps its photos and its start time
  const next = Object.assign({}, q, { game: newGame(), status: 'playing', startTime: goingOn ? q.startTime : now, endTime: null, photos: goingOn ? q.photos : [], manualWinner: null, endedManually: false, counted: false, recordId: null, finishedHere: false });
  if (o && o.swap) {
    next.nameA = q.nameB; next.nameB = q.nameA;
    next.playersA = q.playersB || []; next.playersB = q.playersA || [];
    history = history.map(flipEntry);
  }
  next.history = history;
  return next;
}

// ---------- best of 3 (badminton, table tennis, squash, volleyball) ----------
// A Quick Match in these sports can be one game or a best-of series. q.bestOf is 1, 3 or 5; q.history holds the games already finished in THIS
// match (each with a snapshot of the game, so Undo can step back across a game boundary). Other sports and older saved matches have no
// bestOf and behave exactly as before (a Rematch just starts the next game of a running series).
export const BESTOF_SPORTS = ['badminton', 'tableTennis', 'squash', 'volleyball'];
export const supportsBestOf = sport => BESTOF_SPORTS.indexOf(sport) >= 0;
export const bestOfOptions = sport => (sport === 'volleyball' ? [1, 3, 5] : [1, 3]);
export const defaultBestOf = sport => (supportsBestOf(sport) ? 3 : 1);
export const bestOfLabel = n => (n > 1 ? tr('Best of {n}', { n }) : tr('1 game'));
export const bestOfOf = q => (q && supportsBestOf(q.sport) && q.bestOf > 1 ? q.bestOf : 1);
export const isMultiGame = q => bestOfOf(q) > 1;
export const winsNeeded = q => Math.ceil(bestOfOf(q) / 2);

// Games won so far in this match, counting the current game once it has a winner.
export const gamesWon = q => { const t = tally(q, true); return { a: t.a, b: t.b }; };

// The winner of the whole match: someone has won enough games, or the players chose "Finish here" and one side is ahead. null while it goes on.
export function matchWinner(q) {
  if (!isMultiGame(q)) return quickWinner(q);
  const g = gamesWon(q), need = winsNeeded(q);
  if (g.a >= need) return 'A';
  if (g.b >= need) return 'B';
  if (q.finishedHere && g.a !== g.b) return g.a > g.b ? 'A' : 'B';
  return null;
}
export const matchOver = q => !!matchWinner(q);
// The current game is finished but the match is not: the result screen offers "Play game N" / "Finish here".
export const gameOverMatchOn = q => !!q && isMultiGame(q) && !!quickWinner(q) && !matchOver(q);
export const canFinishHere = q => gameOverMatchOn(q) && gamesWon(q).a !== gamesWon(q).b;
export const finishHere = q => Object.assign({}, q, { finishedHere: true });
export const keepPlaying = q => Object.assign({}, q, { finishedHere: false });
// The match format can only change before the first point of the first game.
export const canChangeFormat = q => !!q && supportsBestOf(q.sport) && q.status === 'playing' && !q.game.log.length && !historyOf(q).length;

// Every game of the match in order: [{ scoreA, scoreB, tbA?, tbB?, winner }]
export const matchGames = q => (isMultiGame(q) ? historyOf(q).map(h => h.game || h) : []).concat(q.game);

// ---------- swapping sides ----------
const flipSide = s => (s === 'A' ? 'B' : s === 'B' ? 'A' : s);
export const flipGame = g => {
  const o = Object.assign({}, g, { scoreA: g.scoreB, scoreB: g.scoreA, log: (g.log || []).map(flipSide), winner: flipSide(g.winner) });
  if (g.tbA != null || g.tbB != null) { o.tbA = g.tbB; o.tbB = g.tbA; }
  return o;
};
const flipEntry = h => {
  const o = { winner: flipSide(h.winner), scoreA: h.scoreB, scoreB: h.scoreA };
  if (h.game) o.game = flipGame(h.game);
  if (h.swapped) o.swapped = true;
  return o;
};
const flipSides = q => Object.assign({}, q, { nameA: q.nameB, nameB: q.nameA, playersA: q.playersB || [], playersB: q.playersA || [], history: historyOf(q).map(flipEntry) });

// ---------- undo across a game boundary ----------
// On a fresh game 2 (no points yet) Undo steps back into game 1: the finished game is reopened and its winning point is taken back by the caller.
export const canStepBackGame = q => !!q && isMultiGame(q) && !q.game.log.length && historyOf(q).length > 0 && !!historyOf(q)[historyOf(q).length - 1].game;
export function stepBackGame(q) {
  const hist = historyOf(q), last = hist[hist.length - 1];
  let base = Object.assign({}, q, { history: hist.slice(0, -1), status: 'playing', endTime: null, manualWinner: null, endedManually: false, finishedHere: false, recordId: null });
  let game = last.game;
  if (last.swapped) { base = flipSides(base); game = flipGame(game); }          // the sides were swapped for the next game: swap them back
  return Object.assign(base, { game });
}