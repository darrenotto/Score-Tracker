// G3 checks: best-of-3 Quick Match (badminton, table tennis, squash, volleyball), as pure functions.
import { newGame, addPoint, undoPoint, scoreLine } from '../src/logic/scoreLogic.js';
import { getRules } from '../src/logic/sports.js';
import * as Q from '../src/logic/quickMatch.js';
import { recordFromQuick, headline, gamesText } from '../src/logic/matchLog.js';
import { cardData, whatsappText } from '../src/logic/shareResult.js';

const T0 = Date.UTC(2026, 10, 9, 10, 0, 0);
const fresh = (o) => Object.assign({ sport: 'badminton', target: 21, noAd: false, serve: null, format: 'singles', playersA: [], playersB: [], nameA: 'Darren', nameB: 'Budi',
  game: newGame(), status: 'playing', startTime: T0, endTime: null, photos: [], history: [], bestOf: 3 }, o || {});

// play one game: side A scores a points, B scores b points, and whoever has more wins (the loser's points go in first, so the game ends on the winner's last point)
function play(q, a, b, now) {
  const rules = getRules(q.sport, q.target, q.noAd);
  let g = q.game;
  const seq = a > b ? 'B'.repeat(b) + 'A'.repeat(a) : 'A'.repeat(a) + 'B'.repeat(b);
  for (const side of seq) g = addPoint(g, side, rules);
  const out = Object.assign({}, q, { game: g });
  if (g.winner) { out.status = 'finished'; out.endTime = (now || T0) + 600000; }
  return out;
}
// a finished tennis/padel set, set directly (a set is many points)
const setWon = (q, a, b) => Object.assign({}, q, { game: { scoreA: a, scoreB: b, log: [], winner: a > b ? 'A' : 'B' }, status: 'finished', endTime: T0 + 600000 });
export function run() {
  const fails = []; let total = 0, passed = 0;
  const check = (ok, name) => { total++; if (ok) passed++; else fails.push(name); };

  // ---- helpers
  check(Q.supportsBestOf('badminton') && Q.supportsBestOf('tableTennis') && Q.supportsBestOf('squash') && Q.supportsBestOf('volleyball') && !Q.supportsBestOf('tennis') && !Q.supportsBestOf('padel') && !Q.supportsBestOf('basketball'), 'best-of applies to badminton, table tennis, squash and volleyball only');
  check(Q.defaultBestOf('badminton') === 3 && Q.defaultBestOf('tennis') === 1, 'badminton defaults to best of 3; other sports to one game');
  check(JSON.stringify(Q.bestOfOptions('volleyball')) === '[1,3,5]' && JSON.stringify(Q.bestOfOptions('squash')) === '[1,3]', 'volleyball offers 1/3/5, the others 1/3');
  check(Q.bestOfLabel(1) === '1 game' && Q.bestOfLabel(3) === 'Best of 3', 'format chip labels');
  check(Q.bestOfOf(fresh({ sport: 'tennis', bestOf: 3 })) === 1 && Q.bestOfOf(fresh({ bestOf: undefined })) === 1, 'tennis and old saved matches (no bestOf) are single-game');

  // ---- game 1 won, match goes on
  let q = play(fresh(), 21, 17);
  check(q.game.winner === 'A' && Q.quickWinner(q) === 'A', 'game 1: Darren wins 21-17');
  check(!Q.matchOver(q) && Q.gameOverMatchOn(q) && Q.matchWinner(q) === null, 'game 1 won: the match is not over, it asks "Play game 2?"');
  check(Q.canFinishHere(q), '"Finish here" is offered when one side leads');
  check(Q.seriesText(q, true) === 'Darren leads 1–0' && Q.gamesWon(q).a === 1 && Q.gamesWon(q).b === 0, 'series text: "Darren leads 1–0"');
  check(Q.matchWinner(q) === null && recordFromQuick(q) === null, 'no record while games remain (an unfinished match is never saved)');

  // ---- game 2
  const withPhoto = Object.assign({}, q, { photos: ['data:p'] });
  let q2 = Q.rematch(withPhoto, { swap: false }, T0 + 700000);
  check(q2.history.length === 1 && q2.game.scoreA === 0 && q2.status === 'playing' && Q.gameNumber(q2) === 2, 'Play game 2: fresh game, game 1 is in the history');
  check(q2.photos.length === 1 && q2.startTime === T0 && q2.nameA === 'Darren', 'game 2 keeps the match photos, start time and names');
  check(q2.history[0].game && q2.history[0].game.winner === 'A' && q2.history[0].game.log.length === 38, 'game 1 is kept as a snapshot (with its points)');
  check(Q.canChangeFormat(q2) === false && Q.canChangeFormat(fresh()) === true && Q.canChangeFormat(play(fresh(), 3, 1)) === false, 'the format can only change before the first point of game 1');

  // ---- 1-1, then game 3
  q2 = play(q2, 19, 21);
  check(Q.quickWinner(q2) === 'B' && Q.gamesWon(q2).a === 1 && Q.gamesWon(q2).b === 1, 'game 2: Budi wins 21-19 and it is 1-1');
  check(Q.gameOverMatchOn(q2) && !Q.canFinishHere(q2), 'at 1-1 there is no "Finish here": game 3 must be played');
  let q3 = Q.rematch(q2, {}, T0 + 1400000);
  q3 = play(q3, 21, 15);
  check(Q.matchOver(q3) && Q.matchWinner(q3) === 'A' && !Q.gameOverMatchOn(q3), 'game 3: Darren wins 2-1 and the match ends');
  const rec = recordFromQuick(q3);
  check(rec && rec.games.length === 3 && rec.winner === 'A' && headline(rec).a === 2 && headline(rec).b === 1, 'the record has 3 games, the winner and a 2-1 headline');
  check(gamesText(rec) === '21–17, 19–21, 21–15', 'game scores read "21–17, 19–21, 21–15"');
  check(rec.rules.bestOf === 3 && rec.early === false, 'the record remembers best of 3');
  const cd = cardData(rec);
  check(cd.scoreA === 2 && cd.scoreB === 1 && cd.detail === '21–17, 19–21, 21–15', 'share card: 2-1 big, game scores underneath');
  check(/^🏸 Darren beat Budi 21–17, 19–21, 21–15 — scored with DuelPoin /.test(whatsappText(rec)), 'WhatsApp text lists the game scores');

  // ---- 2-0
  let s = Q.rematch(play(fresh(), 21, 10), {}, T0);
  s = play(s, 21, 18);
  check(Q.matchOver(s) && Q.matchWinner(s) === 'A' && recordFromQuick(s).games.length === 2, 'winning games 1 and 2 ends the match 2-0 (no game 3)');

  // ---- Finish here
  const fh = Q.finishHere(play(fresh(), 21, 17));
  check(Q.matchOver(fh) && Q.matchWinner(fh) === 'A', '"Finish here" after game 1 ends the match with the leader as winner');
  const frec = recordFromQuick(fh);
  check(frec && frec.games.length === 1 && frec.winner === 'A' && frec.early === true, 'finished early: a 1-game record');
  check(!Q.matchOver(Q.keepPlaying(fh)), '"Keep playing" reopens the match');

  // ---- single game and other sports are unchanged
  const one = play(fresh({ bestOf: 1 }), 21, 12);
  check(Q.matchOver(one) && Q.matchWinner(one) === 'A' && !Q.gameOverMatchOn(one) && recordFromQuick(one).games.length === 1, '1 game: the match ends with the game, as before');
  const ten = setWon(fresh({ sport: 'tennis', target: 6, bestOf: 3 }), 6, 2);
  check(Q.matchOver(ten) && Q.bestOfOf(ten) === 1, 'tennis ignores best-of');
  const old = Q.rematch(setWon(fresh({ sport: 'padel', target: 6, bestOf: undefined }), 6, 3), {}, T0);
  check(old.history.length === 1 && !old.history[0].game && Q.seriesText(old) === 'Darren leads 1–0', 'other sports: a Rematch is still a series, with no stored game snapshots');
  check(!Q.canStepBackGame(old), 'no step-back for a plain series');

  // ---- a Rematch after a finished best-of match is a new match
  const nm = Q.rematch(q3, { newMatch: true }, T0 + 9000000);
  check(nm.history.length === 0 && nm.photos.length === 0 && nm.status === 'playing' && nm.startTime === T0 + 9000000 && nm.bestOf === 3, 'Rematch after a best-of match starts a new match (no old games carried over)');

  // ---- Undo across a game boundary
  const g2 = Q.rematch(play(fresh(), 21, 17), { swap: false }, T0);
  check(Q.canStepBackGame(g2) && !Q.canStepBackGame(play(g2, 3, 1)), 'Undo on a fresh game 2 can step back into game 1');
  let back = Q.stepBackGame(g2);
  back = Object.assign({}, back, { game: undoPoint(back.game, getRules('badminton', 21, false)) });
  check(back.history.length === 0 && back.status === 'playing' && back.game.scoreA === 20 && back.game.scoreB === 17 && !back.game.winner, 'stepping back reopens game 1 at 20-17 (its winning point taken back)');
  check(!Q.matchOver(back) && Q.gamesWon(back).a === 0, 'and the match is open again');
  // with the sides swapped for game 2
  const sw = Q.rematch(play(fresh({ nameA: 'Darren', nameB: 'Budi' }), 21, 17), { swap: true }, T0);
  check(sw.nameA === 'Budi' && sw.nameB === 'Darren' && sw.history[0].scoreA === 17 && sw.history[0].winner === 'B', 'swapping sides for game 2 swaps names and the stored game');
  const swb = Q.stepBackGame(sw);
  check(swb.nameA === 'Darren' && swb.nameB === 'Budi' && swb.game.scoreA === 21 && swb.game.scoreB === 17 && swb.game.winner === 'A' && swb.history.length === 0, 'stepping back after a swap puts the sides and the score back as they were');
  const sw2 = Q.rematch(play(Q.rematch(play(fresh(), 21, 17), { swap: true }, T0), 21, 19), { swap: false }, T0);   // game 1 (swapped), game 2, game 3 not swapped
  check(sw2.history.length === 2 && sw2.history[0].winner === 'B', 'later games keep earlier results oriented to the current sides');

  // ---- sides swap helper
  const fg = Q.flipGame({ scoreA: 21, scoreB: 17, log: ['A', 'B', 'A'], winner: 'A', tbA: 7, tbB: 5 });
  check(fg.scoreA === 17 && fg.scoreB === 21 && fg.log.join('') === 'BAB' && fg.winner === 'B' && fg.tbA === 5 && fg.tbB === 7, 'flipGame swaps scores, points, winner and tiebreak');
  check(scoreLine(Q.matchGames(q3)[1], '–') === '19–21', 'matchGames lists every game in order');
  return { total, passed, failed: total - passed, fails, stats: {} };
}
