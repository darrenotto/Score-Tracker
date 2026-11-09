import { h, clear, toast, openModal, openSheet, confirmModal } from './dom.js';
import { sports, getRules, defaultTarget } from './logic/sports.js';
import { sportInfo, sportOrder } from './logic/sportRules.js';
import { sportFromPath, captureSource, seoTitle } from './logic/deepLinks.js';
import { holdAwake, releaseAwake } from './logic/wakeLock.js';
import { openFeedback } from './components/FeedbackModal.js';
import { AdSlot } from './components/AdSlot.js';
import { snoozeFeedback, countFinishedMatch, shouldShowRating, flushQueue } from './logic/feedbackLogic.js';
import { endManually, reopen, rematch, quickName, supportsBestOf, bestOfOptions, defaultBestOf, bestOfLabel, bestOfOf, isMultiGame, matchOver, gameOverMatchOn, canChangeFormat, canStepBackGame, stepBackGame, finishHere, keepPlaying } from './logic/quickMatch.js';
import { openShareSheet } from './components/ShareSheet.js';
import { HistoryScreen, RivalsScreen, openMatchDetail } from './components/HistoryScreen.js';
import { NameChips } from './components/NameChips.js';
import { loadMatches, saveMatch, deleteMatch, recordFromQuick, recordFromTournament, h2hLines, sideLabel, isPlaceholder, photoCount as matchPhotoCount, removeOldPhotos, needsPhotoCleanup } from './logic/matchLog.js';
import { track, initAnalytics, setContextProvider } from './logic/analytics.js';
import { t as tr, getLang, setLang, detectLang, LANGS } from './i18n/index.js';
import { newGame, addPoint, undoPoint, scoreLine } from './logic/scoreLogic.js';
import * as T from './logic/tournamentLogic.js';
import * as store from './logic/storageLogic.js';
import { migrateStorage, KEYS } from './logic/keys.js';
import { guestUser } from './logic/authLogic.js';
import { beep, buzz, share } from './logic/feedback.js';
import { Header } from './components/Header.js';
import { SecondaryButton } from './components/Buttons.js';
import { TargetPicker } from './components/TargetPicker.js';
import { sportIcon } from './components/Icons.js';
import { SignInScreen } from './components/SignInScreen.js';
import { SportSelectionMenu } from './components/SportSelectionMenu.js';
import { SportRulesPopup } from './components/SportRulesPopup.js';
import { QuickMatchSetup, newQuickDraft } from './components/QuickMatchSetup.js';
import { QuickMatchScoreScreen } from './components/QuickMatchScoreScreen.js';
import { QuickMatchSummary } from './components/QuickMatchSummary.js';
import { TournamentSetup, newDraft, draftComplete } from './components/TournamentSetup.js';
import { TournamentChooser, openModeDetail } from './components/TournamentChooser.js';
import { TournamentDashboard, gameCards } from './components/TournamentDashboard.js';
import { ScoreStage } from './components/ScoreStage.js';
import { WinnerView } from './components/WinnerView.js';
import { MatchCard } from './components/MatchCard.js';
import { CourtDashboard } from './components/CourtDashboard.js';
import { CourtReady } from './components/CourtReady.js';
import { TournamentSummary } from './components/TournamentSummary.js';
import { SessionSetup, newSessionDraft } from './components/SessionSetup.js';
import { newServeDraft } from './components/ServeSetup.js';
import { tracksServe } from './logic/sports.js';
import { SessionSummary, photoGroups, shareText as sessionShareText } from './components/SessionSummary.js';
import { openPhotoCapture } from './components/PhotoCapture.js';
import { openGalleryOverlay, openLightbox } from './components/PhotoGallery.js';
import { serveInfo } from './logic/serveLogic.js';
import { createSession } from './logic/courtAssignmentLogic.js';
import { sessionReducer } from './logic/sessionReducer.js';
import { matchOnCourt, courtById } from './logic/sessionState.js';
import { photoCount as sessionPhotoCount } from './logic/matchCompletionLogic.js';
import { hasPlayer } from './logic/playerQueueLogic.js';

const app = document.getElementById('app');

// A finished match's result screen is reopened only for this long (the player may still want to share it); after that the app opens on home.
const RESULT_FRESH_MS = 30 * 60 * 1000;

// ---------- state ----------
migrateStorage();                                     // old ScoreTracker keys -> versioned duelpoin.*.v1 keys (copy only, nothing is deleted)
// Language first: the default player names and every label below are created in it. /id/... pages are Indonesian; otherwise the saved EN / ID choice, then the phone's language.
setLang(detectLang(location.pathname, (() => { try { return localStorage.getItem(KEYS.lang); } catch (e) { return null; } })(), navigator.language));
if (/^\/id(\/|$)/.test(location.pathname)) { try { if (!localStorage.getItem(KEYS.lang)) localStorage.setItem(KEYS.lang, 'id'); } catch (e) { /* private mode */ } }      // arriving on an /id page keeps the app Indonesian next time
if (getLang() === 'id' && /^\/(id)?$/.test(location.pathname)) document.title = tr('DuelPoin — Free Score Keeper for Badminton, Padel, Tennis & More');      // (also right when the page came from the offline cache)
let prefs = Object.assign({ dark: null, sound: true, user: null, screen: null, lastSport: null, targets: {}, noAd: {}, bestOf: {} }, store.loadPrefs());
let quick = migrateQuick(store.loadQuick());          // null | the quick match in progress / just finished
let tournament = store.loadTournamentFromStorage();
let session = store.loadSession();

let ctx = { sport: 'badminton', target: 21, noAd: false, serve: newServeDraft() };   // sport (and rule options) chosen in the menu, used by the setup screens
let quickDraft = newQuickDraft();
let tournDraft = newDraft();
let sessionDraft = newSessionDraft();
let nav = initialScreen();
let refocusAdd = false;                               // keep the keyboard open when adding several players
let tournStep = 0, courtStep = 0;                      // current step of the setup wizards
let courtTab = 'courts';                              // Courts | Queue | Standings
let activeCourt = null;                            // the court being scored
let histFilter = '';                              // History screen: sport filter ('' = all)
let courtReady = null;                              // { courtId, recap } shown right after a match is finished

const savePrefs = () => store.savePrefs(prefs);
const saveQuick = () => store.saveQuick(quick);

// Save the match after every point/undo. If the browser refuses (storage full, usually because of photos) the SCORE
// is still saved: we retry without the photos and tell the user once. Photo adds use plain saveQuick() so they can roll back.
let warnedStorage = false;
function saveQuickSafe() {
  if (store.saveQuick(quick)) return true;
  const ok = store.saveQuick(Object.assign({}, quick, { photos: [] }));
  if (!warnedStorage) {
    warnedStorage = true;
    toast(ok ? tr('Storage is full — the score is safe, but photos could not be saved') : tr('Storage is full — this match could not be saved on this device'));
  }
  return ok;
}
const persistTournament = () => store.saveTournamentToStorage(tournament);
const sportName = k => sports[k].name;
const isDark = () => (prefs.dark != null ? prefs.dark : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));

// Older saves had no status/photos; keep an unfinished match, drop an empty one.
function migrateQuick(q) {
  if (!q) return null;
  if (!q.status) {
    if (!q.game || !q.game.log || !q.game.log.length) return null;
    q.status = q.game.winner ? 'finished' : 'playing';
    q.startTime = Date.now(); q.endTime = q.game.winner ? Date.now() : null; q.photos = [];
  }
  return q;
}

// Screens laid out to fit the viewport (no page scroll; any long list scrolls inside its own area).
const FIT_SCREENS = ['sports', 'quick', 'quickSummary', 'tournSetup', 'tourn', 'tournPlay', 'tournSummary', 'courtSetup', 'courts', 'courtPlay', 'courtReady', 'courtSummary'];

// Where to land on load: the sport menu (no sign-in step; guest is the default), or straight back to something in progress.
function initialScreen() {
  const s = prefs.screen;
  if (s === 'quick' && quick && quick.status === 'playing' && !quick.game.log.length) return s;   // (a match with points asks "Resume?" instead, see boot)
  if (s === 'quickSummary' && quick && quick.status === 'finished' && Date.now() - (quick.endTime || 0) < RESULT_FRESH_MS) return s;   // older than that: home (the Last Quick Match card is still there)
  if ((s === 'tourn' || s === 'tournPlay') && tournament && !tournament.finished) return s;
  if (s === 'tournSummary' && tournament && tournament.finished) return s;
  if ((s === 'courts' || s === 'courtPlay' || s === 'courtReady') && session && session.status !== 'completed') return 'courts';   // live scoring/ready screens reopen on the dashboard
  if (s === 'courtSummary' && session && session.status === 'completed') return s;
  return 'sports';
}

// Where an ad may appear (see AdSlot.js): the sport list, the match setup screens and the match / tournament results.
// The live scoring screens (quick, tournPlay, courtPlay) are deliberately not here.
const AD_SCREENS = { sports: 'home', quickSetup: 'setup', tournSetup: 'setup', courtSetup: 'setup', quickSummary: 'summary', tournSummary: 'summary' };

// The footer (Rules / About / Privacy / Terms / Contact) shows on the menu, setup and result screens, not while scoring.
const FOOT_SCREENS = ['signin', 'sports', 'quickSetup', 'tournMode', 'tournSetup', 'courtSetup', 'quickSummary', 'tournSummary', 'courtSummary'];

// An ad never squeezes a screen that is laid out to fit the viewport: if the screen plus the ad don't fit (a short phone),
// the ad is simply not shown there, so no button is ever cut off or pushed under it.
function fitAd() {
  const ad = app.querySelector('.ad-slot');
  if (!ad) return;
  ad.style.display = '';
  if (FIT_SCREENS.indexOf(nav) < 0) return;                    // setup screens scroll normally, so the ad just sits at the end
  const clipped = app.scrollHeight > app.clientHeight + 1 || Array.from(app.children).some(c => c !== ad && c.scrollHeight > c.clientHeight + 1);
  if (clipped) ad.style.display = 'none';
}
let resizeTimer = null;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(fitAd, 150); });

// Can this screen be shown right now? (Used when the phone's Back/Forward lands on an older history entry.)
function canShow(s) {
  if (s === 'quick') return !!quick && quick.status === 'playing';
  if (s === 'quickSummary') return !!quick && quick.status === 'finished';
  if (s === 'tourn' || s === 'tournPlay') return !!tournament && !tournament.finished;
  if (s === 'tournSummary') return !!tournament && tournament.finished;
  if (s === 'courts' || s === 'courtPlay' || s === 'courtReady') return !!session && session.status !== 'completed';
  if (s === 'courtSummary') return !!session && session.status === 'completed';
  return true;
}

function go(screen) {
  const changed = screen !== nav;
  nav = screen;
  if (screen !== 'signin') { prefs.screen = screen; savePrefs(); }
  if (changed) {                                                              // each screen is a history entry, so the phone's Back goes one screen back
    try {
      const url = screen === 'sports' && location.pathname !== '/' ? '/' : undefined;     // leaving a sport link for home: the address says / again
      if (history.state && history.state.layer) history.replaceState({ screen }, '', url);   // a pop-up that just closed leaves its entry: reuse it
      else history.pushState({ screen }, '', url);
    } catch (e) {}
  }
  render();
  app.scrollTop = 0;
}

try { history.replaceState({ screen: nav }, ''); } catch (e) {}
// Pop-ups (sheets, dialogs, overlays) get their own history entry too, so Back closes the pop-up first
// and a stray Back never leaves the app while one is open.
const LAYER = '.modal-back, .sheet-back, .overlay';
const isLayer = n => n.nodeType === 1 && n.matches(LAYER);
const closedByBack = new WeakSet();
new MutationObserver(list => {
  list.forEach(m => {
    m.addedNodes.forEach(n => { if (isLayer(n)) { try { history.pushState({ screen: nav, layer: true }, ''); } catch (e) {} } });
    m.removedNodes.forEach(n => {
      if (!isLayer(n) || closedByBack.has(n)) return;
      if (history.state && history.state.layer) history.back();             // closed with a button: drop its entry
    });
  });
}).observe(document.body, { childList: true });

window.addEventListener('popstate', e => {
  const layer = Array.from(document.querySelectorAll(LAYER)).pop();
  if (layer) {                                                           // Back closes the top pop-up; the screen stays
    closedByBack.add(layer);                                             // (the observer below runs later, so mark the node)
    if (layer.classList.contains('sheet-back')) layer.dispatchEvent(new MouseEvent('click')); else layer.remove();
    return;
  }
  let s = e.state && e.state.screen;
  if (!s || !canShow(s)) s = 'sports';
  if (s === nav) return;
  nav = s;
  if (s !== 'signin') { prefs.screen = s; savePrefs(); }
  render();
  app.scrollTop = 0;
});

// ---------- shell ----------
// home: the sport menu shows the DuelPoin wordmark instead of a back button + title
// (the profile menu still leads back to sign-in).
function header(title, onBack, home) {
  return Header({
    title, onBack, brand: !!home, user: prefs.user, sound: prefs.sound, dark: isDark(),
    onSound: () => { prefs.sound = !prefs.sound; savePrefs(); render(); },
    onTheme: () => { prefs.dark = !isDark(); savePrefs(); render(); },
    onProfile: openProfile,
  });
}

function openProfile() {
  const u = prefs.user;
  const m = openModal(
    h('h2', {}, u && u.isSignedIn ? tr('Hi, {name}', { name: u.name }) : tr('Playing as guest')),
    h('p', {}, u && u.isSignedIn ? tr('Your scores and photos stay on this device.') : tr('Sign in with Google to personalise the app. Scores always stay on this device.')),
    h('div', { class: 'field' }, h('span', {}, tr('Language')),
      h('div', { class: 'seg', role: 'radiogroup', 'aria-label': tr('Language') }, LANGS.map(l =>
        h('button', { type: 'button', class: 'seg-btn' + (getLang() === l.code ? ' on' : ''), role: 'radio', 'aria-checked': String(getLang() === l.code),
          onclick: () => { chooseLang(l.code); m.close(); } }, h('span', {}, l.code.toUpperCase() + ' · ' + l.label))))),
    h('div', { class: 'row' },
      h('button', { onclick: () => m.close() }, tr('Close')),
      u && u.isSignedIn
        ? h('button', { class: 'danger', onclick: () => { m.close(); signOut(); } }, tr('Sign out'))
        : h('button', { class: 'primary', onclick: () => { m.close(); go('signin'); } }, tr('Sign in'))));
}

// The EN / ID toggle: remember the choice, then draw everything again in that language.
function chooseLang(code) {
  setLang(code, c => { try { localStorage.setItem(KEYS.lang, c); } catch (e) { /* private mode */ } });
  const title = sportFromPath(location.pathname) && seoTitle(sportFromPath(location.pathname), code); if (title) document.title = title;
  else if (/^\/(id)?$/.test(location.pathname)) document.title = tr('DuelPoin — Free Score Keeper for Badminton, Padel, Tennis & More');
  render();
}

function signOut() {
  prefs.user = null; savePrefs();                 // back to guest
  go('sports');
}

function render() {
  document.documentElement.setAttribute('data-theme', isDark() ? 'dark' : 'light');
  const themeMeta = document.querySelector('meta[name="theme-color"]');   // colours the phone's browser bar / PWA status bar
  if (themeMeta) themeMeta.setAttribute('content', isDark() ? '#071522' : '#F4F7FB');
  const screens = {
    signin: signInScreen, sports: sportsScreen,
    quickSetup: quickSetupScreen, quick: quickScreen, quickSummary: quickSummaryScreen,
    tournMode: tournModeScreen, tournSetup: tournSetupScreen, tourn: tournScreen, tournPlay: tournPlayScreen, tournSummary: tournSummaryScreen,
    courtSetup: courtSetupScreen, courts: courtsScreen, courtPlay: courtPlayScreen, courtReady: courtReadyScreen, courtSummary: courtSummaryScreen,
    history: historyScreen, rivals: rivalsScreen,
  };
  // Scoreboard-style screens fit the viewport instead of scrolling (CSS keys off this body class, so every
  // other screen keeps its normal scrolling behaviour).
  document.body.classList.toggle('fit-screen', FIT_SCREENS.indexOf(nav) >= 0);
  clear(app);
  screens[nav]().forEach(n => app.append(n));
  document.body.classList.toggle('no-foot', FOOT_SCREENS.indexOf(nav) < 0);   // footer links: never on the live scoring screens
  const ad = AD_SCREENS[nav] ? AdSlot(AD_SCREENS[nav]) : null;           // ads: only these screens, and nothing at all while ads are off
  if (ad) { app.append(ad); fitAd(); }
  if (isScoring()) holdAwake(); else releaseAwake();
  if (refocusAdd) {
    refocusAdd = false;
    const input = document.getElementById('addPlayer');
    if (input) input.focus();
  }
}

// Is a match being scored right now (as opposed to a result / menu screen)? The screen is kept awake only then.
function isScoring() {
  if (nav === 'quick') return !!quick && quick.status === 'playing';
  if (nav === 'tournPlay') return !!tournament && !tournament.finished && !T.currentRound(tournament).winner;
  if (nav === 'courtPlay') { const m = session && activeCourt ? matchOnCourt(session, activeCourt) : null; return !!m && !m.winner; }
  return false;
}

// Ask before leaving a match; progress stays saved and shows up as "Pick up where you left off".
function leaveTo(screen, text) {
  confirmModal({ title: tr('Leave this match?'), text, yes: tr('Leave'), danger: false, onYes: () => go(screen) });
}

// ---------- sign-in ----------
function signInScreen() {
  return [h('div', { class: 'screen-wrap' }, SignInScreen({
    user: prefs.user,
    onGuest: () => { prefs.user = guestUser(); savePrefs(); go('sports'); },
    onUser: user => { prefs.user = user; savePrefs(); go('sports'); },
    onContinue: () => go('sports'),
    onSignOut: () => { prefs.user = null; savePrefs(); render(); },
  }))];
}

// ---------- sport menu + rules ----------
function sportsScreen() {
  return [
    header(null, null, true),
    SportSelectionMenu({
      resume: resumeItems(), lastSport: prefs.lastSport && sports[prefs.lastSport] ? prefs.lastSport : null,
      onPick: startQuickMatch, onHelp: openRules, onFeedback: () => openFeedbackModal('home_card', 0), onHistory: openHistory, historyCount: loadMatches().length,
      onTournament: () => pickSport(tr('Run a tournament'), sport => { beginMode(sport, 'tournMode', () => {}); }),
      onCourts: () => pickSport(tr('Court session'), sport => { beginMode(sport, 'courtSetup', () => { sessionDraft = newSessionDraft(); courtStep = 0; }); }),
    }),
  ];
}

const removeQuick = () => { quick = null; store.saveQuick(null); render(); };
const removeTournament = () => { tournament = null; store.clearTournamentStorage(); render(); };
const removeSession = () => { session = null; store.clearSessionStorage(); render(); };

function resumeItems() {
  const items = [];
  if (quick) {
    const g = quick.game, line = quick.nameA + ' ' + scoreLine(g) + ' ' + quick.nameB;
    items.push(quick.status === 'playing'
      ? { icon: 'play', title: tr('Resume Quick Match'), sub: sportName(quick.sport) + ' · ' + line, onClick: () => { track('match_resumed'); go('quick'); }, onRemove: removeQuick, removeLabel: tr('Delete this match'), removeText: tr('The unfinished match and its score will be deleted from this device.') }
      : { icon: 'flag', title: tr('Last Quick Match'), sub: sportName(quick.sport) + ' · ' + line, onClick: () => go('quickSummary'), onRemove: removeQuick, removeLabel: tr('Remove'), removeText: tr('The result will be removed from this device.') });
  }
  if (tournament) {
    items.push(tournament.finished
      ? { icon: 'trophy', title: tr('Tournament results'), sub: tournament.name, onClick: () => go('tournSummary'), onRemove: removeTournament, removeLabel: tr('Remove'), removeText: tr('The results will be removed from this device.') }
      : { icon: 'play', title: tr('Resume Tournament'), sub: tournament.name + ' · ' + tr('{unit} {n} of {total}', { unit: T.unitOf(tournament), n: T.currentRound(tournament).round, total: tournament.bestOf }), onClick: () => go('tourn'), onRemove: removeTournament, removeLabel: tr('Delete this tournament'), removeText: tr('The unfinished tournament and all its scores will be deleted from this device.') });
  }
  if (session) {
    items.push(session.status === 'completed'
      ? { icon: 'trophy', title: tr('Court session results'), sub: session.name, onClick: () => go('courtSummary'), onRemove: removeSession, removeLabel: tr('Remove'), removeText: tr('The results will be removed from this device.') }
      : { icon: 'play', title: tr('Resume Court Session'), sub: session.name + ' · ' + sportName(session.sport), onClick: () => go('courts'), onRemove: removeSession, removeLabel: tr('Delete this session'), removeText: tr('The unfinished session, its queue and all its scores will be deleted from this device.') });
  }
  return items;
}

// Feedback (S5): the same modal from the home card and from the stars on the result screen.
// Sending it, "Not now" and the close button all pause the result-screen stars for 30 days.
function openFeedbackModal(source, rating) {
  openFeedback({
    source, rating, sport: quick ? quick.sport : prefs.lastSport,
    onOpen: () => track('feedback_opened', { source }),
    onSent: f => { snoozeFeedback(30); track('feedback_submitted', { rating: f.rating || undefined, topics: f.topics.join(',') || undefined, has_comment: f.comment.trim().length > 0, has_email: f.email.trim().length > 0, consent: !!f.consent }); },
    onDismiss: () => { snoozeFeedback(30); track('feedback_dismissed', { source }); },
    onClose: () => { if (nav === 'quickSummary') render(); },        // the stars disappear as soon as the modal is done
  });
}

// Rules open only when asked for (the ? on a sport card and on the scoring screen) — never automatically.
function openRules(sport) { track('rules_opened', { sport }); SportRulesPopup({ sport }); }

// Tournament / court session still need a sport: ask once, in a small sheet (the last sport is listed first).
function pickSport(title, onPick) {
  const order = (prefs.lastSport ? [prefs.lastSport] : []).concat(sportOrder.filter(k => k !== prefs.lastSport));
  const sheet = openSheet(title,
    h('p', { class: 'muted' }, tr('Which sport?')),
    h('div', { class: 'sport-pick' }, order.map(k =>
      h('button', { type: 'button', class: 'sport-pick-btn', onclick: () => { sheet.close(); onPick(k); } },
        h('span', { class: 'sport-tile' }, sportIcon(k, 22)), h('span', {}, sportInfo[k].name)))));
}
function beginMode(sport, screen, reset) {
  ctx = { sport, target: targetFor(sport), noAd: noAdFor(sport), serve: newServeDraft() };
  prefs.lastSport = sport; savePrefs();
  reset(); go(screen);
}
const targetFor = sport => (prefs.targets && prefs.targets[sport]) || defaultTarget(sport);
const noAdFor = sport => !!(prefs.noAd && prefs.noAd[sport]);                 // golden point remembered per sport
// Remember the house rules (games per set / target, golden point) a player picked, so the next match starts with them.
function rememberRules(sport, target, noAd) { prefs.targets[sport] = target; if (!prefs.noAd) prefs.noAd = {}; prefs.noAd[sport] = !!noAd; savePrefs(); }
const backHome = () => go('sports');
const setupTitle = mode => sportInfo[ctx.sport].name.toUpperCase() + ' | ' + mode;

// Starting something new replaces an unfinished one (or one with photos) — confirm first.
function confirmReplace(exists, what, run) {
  if (!exists) return run();
  confirmModal({ title: tr('Replace your {what}?', { what }), text: tr('Your current {what} (and its photos) will be deleted.', { what }), yes: tr('Replace'), onYes: run });
}

// ---------- Quick Match ----------
function quickSetupScreen() {
  return [
    header(setupTitle(tr('Quick Match')), backFromSetup),
    QuickMatchSetup({
      draft: quickDraft, sport: ctx.sport, target: ctx.target, noAd: ctx.noAd, serve: ctx.serve,
      onTarget: n => { ctx.target = n; }, onNoAd: v => { ctx.noAd = v; }, onRerender: render, onBack: backFromSetup, onStart: startQuick,
    }),
  ];
}

// The serve setup to store with a match, or null when tracking is off / not offered for this sport.
const serveConfig = () => (ctx.serve.on && tracksServe(ctx.sport)
  ? { first: ctx.serve.first, srv: ctx.serve.srv, right: ctx.serve.right } : null);

// A quick match is only replaced after asking when it is still IN PROGRESS (points or photos). A finished one is already in History.
const quickInProgress = () => !!quick && (gameOverMatchOn(quick) || (quick.status === 'playing' && (quick.game.log.length > 0 || quick.photos.length > 0 || (isMultiGame(quick) && (quick.history || []).length > 0))));
function askReplaceQuick(newSport, run) {
  if (!quickInProgress()) return run();
  const q = quick;
  confirmModal({
    title: tr('You have a match in progress'),
    text: sportName(q.sport) + (isMultiGame(q) ? ' · ' + tr('game {n}', { n: (q.history || []).length + (q.status === 'finished' ? 0 : 1) }) + ' · ' : ' ') + scoreLine(q.game, ' – ') + (q.photos.length ? '. ' + tr('Photos from the unfinished match will be removed if you start a new one.') : '.'),
    yes: tr('Start new {sport}', { sport: sportName(newSport) }), no: tr('Continue it'), danger: false, onYes: run,
    onNo: () => { track('match_resumed'); go(q.status === 'finished' ? 'quickSummary' : 'quick'); },
  });
}

// Best-of format (badminton, table tennis, squash, volleyball): remembered per sport, changed by the chip on the scoreboard before the first point.
const bestOfFor = sport => (supportsBestOf(sport) ? ((prefs.bestOf && prefs.bestOf[sport]) || defaultBestOf(sport)) : 1);
function cycleBestOf() {
  if (!canChangeFormat(quick)) return;
  const opts = bestOfOptions(quick.sport), next = opts[(opts.indexOf(bestOfOf(quick)) + 1) % opts.length];
  quick.bestOf = next;
  if (!prefs.bestOf) prefs.bestOf = {};
  prefs.bestOf[quick.sport] = next; savePrefs();
  saveQuickSafe(); toast(bestOfLabel(next)); render();
}

function startQuick() {
  const a = quickDraft.nameA.trim(), b = quickDraft.nameB.trim();
  if (!a || !b) { toast(tr('Enter a name for both teams')); return; }
  const serve = serveConfig(), doubles = !!serve && quickDraft.format === 'doubles';
  const pa = quickDraft.playersA.slice(0, 2).map(s => s.trim()), pb = quickDraft.playersB.slice(0, 2).map(s => s.trim());
  if (doubles && (pa.some(s => !s) || pb.some(s => !s))) { toast(tr('Enter all four player names')); return; }
  confirmReplace(quickInProgress(), tr('quick match'), () => {
    quick = { sport: ctx.sport, target: ctx.target, noAd: ctx.noAd, serve, format: doubles ? 'doubles' : 'singles',
      playersA: doubles ? pa : [], playersB: doubles ? pb : [], nameA: a, nameB: b, game: newGame(), status: 'playing', startTime: Date.now(), endTime: null, photos: [], bestOf: bestOfFor(ctx.sport), history: [] };
    prefs.lastSport = ctx.sport; rememberRules(ctx.sport, ctx.target, ctx.noAd);
    saveQuickSafe();
    go('quick'); track('match_started');
  });
}

// One tap from the sport menu to a match that is ready to score: default names, default rules. Anything else
// (target, doubles, serve tracking) is reachable from the options button on the scoring screen.
function startQuickMatch(sport, fresh) {
  (fresh ? run => run() : fn => askReplaceQuick(sport, fn))(() => {
    ctx = { sport, target: targetFor(sport), noAd: noAdFor(sport), serve: newServeDraft() };
    quickDraft = newQuickDraft();
    quick = { sport, target: ctx.target, noAd: ctx.noAd, serve: null, format: 'singles', playersA: [], playersB: [],
      nameA: tr('Left'), nameB: tr('Right'), game: newGame(), status: 'playing', startTime: Date.now(), endTime: null, photos: [], history: [], bestOf: bestOfFor(sport) };
    swapNext = false;
    prefs.lastSport = sport; savePrefs();
    saveQuickSafe();
    go('quick'); track('match_started');
  });
}

// The advanced setup screen came from the match options: back goes to that match (or home when there isn't one).
const backFromSetup = () => go(quick && quick.status === 'playing' ? 'quick' : 'sports');

// Match options (target / deuce rule, doubles + serve tracking). Rules are locked once the first point is scored.
function openQuickOptions() {
  const q = quick, started = q.game.log.length > 0;
  const picker = started ? null : TargetPicker(q.sport, q.target, n => {
    q.target = n; rememberRules(q.sport, q.target, q.noAd); saveQuickSafe(); render();
  }, q.noAd, v => { q.noAd = v; rememberRules(q.sport, q.target, q.noAd); saveQuickSafe(); render(); });
  const sheet = openSheet(sportName(q.sport) + ' options',
    started ? h('p', { class: 'muted' }, 'The rules are locked once a match has started. Finish or reset the match to change them.') : picker,
    h('div', { class: 'sheet-actions' },
      SecondaryButton(tr('Doubles, player names & serve tracking'), () => {
        sheet.close();
        ctx = { sport: q.sport, target: q.target, noAd: q.noAd, serve: newServeDraft() };
        quickDraft = Object.assign(newQuickDraft(), { nameA: q.nameA, nameB: q.nameB });
        go('quickSetup');
      }, { icon: 'arrow' }),
      SecondaryButton('Close', () => sheet.close())));
}

// Tap a team name on the scoring screen to rename it without leaving the match.
function renameTeam(side) {
  const key = side === 'A' ? 'nameA' : 'nameB', input = h('input', { type: 'text', value: quick[key], maxLength: 30, 'aria-label': tr('Team name') });
  const save = () => {
    const v = input.value.trim();
    if (!v) { toast(tr('Enter a name')); return; }
    quick[key] = v; saveQuickSafe(); m.close(); render();
  };
  const chips = NameChips(input, quick.sport);
  const m = openModal(h('h2', {}, tr('Team name')), input, chips,
    h('div', { class: 'row' },
      h('button', { type: 'button', onclick: () => m.close() }, tr('Cancel')),
      h('button', { type: 'button', class: 'primary', onclick: save }, tr('Save'))));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
  setTimeout(() => { input.focus(); input.select(); }, 50);
}

// Every finished Quick Match counts once toward showing the rating row (from the 2nd one on), even if it is undone and finished again.
function countFinished() { if (!quick.counted) { quick.counted = true; countFinishedMatch(); } }
function trackFinished(manual) { track('match_finished', { has_photo: quick.photos.length > 0, duration_sec: Math.max(1, Math.round((quick.endTime - quick.startTime) / 1000)), ended_manually: !!manual }); }
let swapNext = false;                                 // "Swap sides" on the result screen, for the next rematch

// "End" on the scoreboard: finish now, with whoever is ahead as the winner (a level score has no winner to crown).
function endQuickMatch() {
  const next = endManually(quick, Date.now());
  if (!quick.game.log.length) { toast(tr('Score a point first')); return; }
  if (!next) { toast(tr('The score is level — play on until someone is ahead')); return; }
  const w = next.manualWinner;
  confirmModal({
    title: tr('End the match here?'), yes: tr('End match'), no: tr('Keep playing'), danger: false,
    text: tr('{name} wins {score}. You can still go back to the match from the result.', { name: quickName(quick, w), score: scoreLine(quick.game, ' – ') }),
    onYes: () => { quick = next; if (matchOver(quick)) { trackFinished(true); countFinished(); recordQuick(); } saveQuickSafe(); go('quickSummary'); },
  });
}

const quickRules = () => getRules(quick.sport, quick.target, quick.noAd);

function quickScreen() {
  return [
    header(sportInfo[quick.sport].name.toUpperCase() + ' | Quick Match',
      () => quick.game.log.length ? leaveTo('sports', 'Your score is saved — resume it from the sport menu.') : go('sports')),
    QuickMatchScoreScreen(quick, { rules: quickRules(), onTap: quickTap, onPhoto: takeQuickPhoto, onUndo: quickUndo, onReset: quickReset, onEnd: endQuickMatch,
      onHelp: () => openRules(quick.sport), onSettings: openQuickOptions, onRename: renameTeam, onFormat: cycleBestOf }),
  ];
}

function quickTap(side) {
  if (quick.game.winner) return;
  if (!quick.game.log.length) quick.startTime = Date.now();   // the clock starts at the first point
  quick.game = addPoint(quick.game, side, quickRules());
  beep(prefs.sound, side === 'A' ? 660 : 520); buzz(30);
  if (quick.game.winner) {
    quick.status = 'finished'; quick.endTime = Date.now();
    if (matchOver(quick)) { trackFinished(false); countFinished(); recordQuick(); }      // a best-of match with games to go is not finished yet
    saveQuickSafe();
    beep(prefs.sound, 880, 250); buzz([80, 60, 80]);
    go('quickSummary');
  } else {
    saveQuickSafe(); render();
  }
}

function quickUndo() {
  if (canStepBackGame(quick)) quick = stepBackGame(quick);         // on a fresh game 2: back into game 1, then take back its last point
  quick.game = undoPoint(quick.game, quickRules());
  buzz(30); saveQuickSafe(); render();
}

function quickReset() {
  const reset = () => { quick.game = newGame(); quick.startTime = Date.now(); saveQuickSafe(); render(); };
  if (quick.game.log.length) confirmModal({ title: tr('Reset the score?'), text: tr('Both scores will go back to 0–0.'), yes: tr('Reset'), onYes: reset });
  else reset();
}

function takeQuickPhoto() {
  openPhotoCapture(dataUrl => {
    const before = quick.photos;
    quick.photos = before.concat(dataUrl);
    if (!saveQuick()) { quick.photos = before; toast(tr('Storage full — delete some photos first')); }
    render();
  });
}

function quickSummaryScreen() {
  return [
    header(sportInfo[quick.sport].name.toUpperCase() + ' | Quick Match', () => go('sports')),
    QuickMatchSummary({
      q: quick, swap: swapNext, onSwap: v => { swapNext = v; },
      onRate: shouldShowRating() ? n => openFeedbackModal('result_screen', n) : null,
      h2h: h2hLines(loadMatches(), currentRecord() || { sport: quick.sport, a: [], b: [] }, sportName(quick.sport)),
      onShare: () => { const r = currentRecord(); if (r) openShareSheet(r, { onNames: applyNames }); else toast(tr('This match could not be turned into a card')); },
      onRematch: () => confirmReplace(quick.photos.length, tr('photos from this match'), () => {
        track('rematch_tapped', { sport: quick.sport });
        quick = rematch(quick, { swap: swapNext, newMatch: isMultiGame(quick) }, Date.now());      // best-of: a Rematch is a new match
        swapNext = false;                                       // the toggle is for one rematch only
        saveQuickSafe(); go('quick'); track('match_started');
      }),
      onNewMatch: () => confirmReplace(quick.photos.length, tr('photos from this match'), () => startQuickMatch(quick.sport, true)),
      onNextGame: () => { quick = rematch(quick, { swap: swapNext }, Date.now()); swapNext = false; saveQuickSafe(); go('quick'); },
      onFinishHere: () => { quick = finishHere(quick); trackFinished(false); countFinished(); recordQuick(); saveQuickSafe(); render(); },
      onKeepPlaying: () => { if (quick.recordId) deleteMatch(quick.recordId); quick = keepPlaying(quick); quick.recordId = null; saveQuickSafe(); render(); },
      onUndo: () => {
        const ended = quick.endedManually;
        if (quick.recordId) deleteMatch(quick.recordId);                  // no longer finished: it leaves the history until it ends again
        quick = reopen(quick);
        if (!ended) quick.game = undoPoint(quick.game, quickRules());     // a match that ended by itself: take back the winning point
        saveQuickSafe(); go('quick');
      },
      onDeletePhoto: i => { quick.photos = quick.photos.filter((_, j) => j !== i); saveQuick(); recordQuick(); render(); },
    }),
  ];
}

// ---------- Match log, History, Rivals ----------
// A finished match goes into the log once (its id is kept on the match, so a photo change updates the same entry).
function recordQuick() {
  const rec = recordFromQuick(quick);
  if (!rec) return null;
  quick.recordId = rec.id;
  const res = saveMatch(rec);
  if (!res.ok) toast(tr('This device is out of space: the result could not be added to your history'));
  else if (res.photoDropped) toast(tr('Saved to history without the photo (device storage is full)'));
  return rec;
}
// The record for the match on screen (built again when it could not be saved, so sharing still works)
function currentRecord() {
  const saved = quick.recordId ? loadMatches().filter(m => m.id === quick.recordId)[0] : null;
  return saved || recordFromQuick(quick);
}
function recordTournament() {
  const rec = recordFromTournament(tournament);
  if (!rec) return;
  tournament = Object.assign({}, tournament, { recordId: rec.id });
  const res = saveMatch(rec);
  if (!res.ok) toast('This device is out of space: the result could not be added to your history');
}

// 'Who played?' in the share sheet: the names go into the log entry (History, Rivals, head-to-head) and into the match on screen.
function applyNames(rec) {
  const res = saveMatch(rec);
  if (!res.ok) toast(tr('Could not save the names on this device'));
  if (quick && quick.recordId === rec.id) {
    if (rec.format === 'doubles') { quick.playersA = rec.a.slice(); quick.playersB = rec.b.slice(); } else { quick.nameA = rec.a[0]; quick.nameB = rec.b[0]; }
    saveQuickSafe();
  }
  render();
}

function openHistory() { track('history_opened', { matches_count: loadMatches().length }); go('history'); }
function historyScreen() {
  const rerender = () => render();
  return [
    header('History', () => go('sports')),
    HistoryScreen({
      matches: loadMatches(), filter: histFilter, onFilter: k => { histFilter = k; rerender(); }, onRivals: () => go('rivals'),
      cleanup: needsPhotoCleanup() ? { photos: matchPhotoCount(loadMatches()), onClean: () => { const k = removeOldPhotos(5); toast(k ? (k === 1 ? tr('1 old photo removed. Scores are kept.') : tr('{n} old photos removed. Scores are kept.', { n: k })) : tr('Nothing to remove')); rerender(); } } : null,
      onOpen: rec => openMatchDetail({ rec, all: loadMatches(), onShare: r => openShareSheet(r, { onNames: applyNames }), onRematch: rematchFromRecord, onDeleted: rerender }),
    }),
  ];
}
function rivalsScreen() {
  return [header('Rivals', () => go('history')), RivalsScreen({ matches: loadMatches(), onRematch: r => rematchFromRecord({ sport: r.sport, a: r.x, b: r.y, format: r.x.length === 2 ? 'doubles' : 'singles' }) })];
}

// Rematch from History / Rivals: same sport and sides, straight to scoring (one tap).
function rematchFromRecord(r) {
  track('rematch_tapped', { sport: r.sport });
  confirmReplace(quick && quick.game.log.length && quick.status === 'playing', tr('quick match'), () => {
    const dbl = r.a.length === 2 && r.b.length === 2;
    ctx = { sport: r.sport, target: targetFor(r.sport), noAd: noAdFor(r.sport), serve: newServeDraft() };
    quick = { sport: r.sport, target: ctx.target, noAd: ctx.noAd, serve: null, format: dbl ? 'doubles' : 'singles',
      playersA: dbl ? r.a.slice() : [], playersB: dbl ? r.b.slice() : [], nameA: sideLabel(r.a), nameB: sideLabel(r.b),
      game: newGame(), status: 'playing', startTime: Date.now(), endTime: null, photos: [], history: [], bestOf: bestOfFor(r.sport) };
    swapNext = false; prefs.lastSport = r.sport; savePrefs(); saveQuickSafe();
    go('quick'); track('match_started');
  });
}

// ---------- Tournament ----------
// A tournament is one match between two sides, played as a best-of series (games, or sets in tennis/padel).
// Flow: setup wizard → dashboard (the hub) → full-screen scoring (same scoreboard as Quick Match) →
// a result screen after each game → next game … → Champion.
// Tournament: choose the kind first. Each card explains itself; only available modes can continue.
function tournModeScreen() {
  return [
    header(setupTitle(tr('Tournament')), backHome),
    TournamentChooser({
      onPick: mode => openModeDetail(mode, m => {
        if (m.id === 'series') { tournDraft = newDraft(); tournStep = 0; go('tournSetup'); }
      }),
    }),
  ];
}

function tournSetupScreen() {
  return [
    header(setupTitle(tr('Match series')), tournStep ? () => { tournStep--; render(); } : () => go('tournMode')),
    TournamentSetup({
      draft: tournDraft, sport: ctx.sport, target: ctx.target, noAd: ctx.noAd, serve: ctx.serve, step: tournStep,
      onStep: n => { tournStep = n; render(); },
      onTarget: n => { ctx.target = n; }, onNoAd: v => { ctx.noAd = v; }, onRerender: render, onBack: () => go('tournMode'), onStart: startTournament,
    }),
  ];
}

function startTournament() {
  const d = tournDraft, n = d.format === 'doubles' ? 2 : 1;
  if (!draftComplete(d)) { toast(tr('Fill in every name')); return; }
  confirmReplace(tournament && (!tournament.finished || T.photoCount(tournament)), tr('tournament'), () => {
    rememberRules(ctx.sport, ctx.target, ctx.noAd);
    tournament = T.createTournament({
      name: d.name.trim(), sport: ctx.sport, target: ctx.target, noAd: ctx.noAd, serve: serveConfig(), format: d.format, bestOf: d.bestOf,
      teamA: d.teamA.trim(), teamB: d.teamB.trim(),
      playersA: d.playersA.slice(0, n).map(s => s.trim()), playersB: d.playersB.slice(0, n).map(s => s.trim()),
    });
    persistTournament();
    tournStep = 0;
    go('tourn');
  });
}

function deleteTournament() {
  confirmModal({
    title: tr('Delete this tournament?'), text: tr('Scores and all photos will be deleted.'), yes: tr('Delete'),
    onYes: () => { tournament = null; store.clearTournamentStorage(); go('sports'); },
  });
}

// "New Tournament" on the Champion screen: delete the finished one and start a fresh setup for the same sport.
function newTournament() {
  confirmModal({
    title: tr('Start a new tournament?'), text: tr('The finished tournament and its photos will be deleted.'), yes: tr('Start new'), danger: false,
    onYes: () => {
      const old = tournament;
      ctx = { sport: old.sport, target: old.target, noAd: old.noAd, serve: newServeDraft() };
      tournament = null; store.clearTournamentStorage();
      tournDraft = newDraft(); tournStep = 0;
      go('tournSetup');
    },
  });
}

const tournTitle = () => sportInfo[tournament.sport].name.toUpperCase() + ' | ' + tr('Tournament');

function tournScreen() {
  const t = tournament;
  return [
    header(tournTitle(), () => go('sports')),
    TournamentDashboard(t, {
      onContinue: () => go('tournPlay'), onNext: advance, onView: openGameResult, onAll: openAllGames,
      onPhotos: () => openGalleryOverlay(() => T.photoGroups(tournament), deleteTournamentPhoto), onDelete: deleteTournament,
    }),
  ];
}

// Full-screen scoring for the current game, or its result once someone has won it.
function tournPlayScreen() {
  const t = tournament, r = T.currentRound(t), s = T.seriesScore(t.rounds), unit = T.unitOf(t);
  const A = T.teamName(t, 'A'), B = T.teamName(t, 'B');
  const hdr = header(tournTitle(), () => go('tourn'));

  if (r.winner) {
    return [hdr, WinnerView({
      label: tr('{unit} COMPLETE', { unit: unit.toUpperCase() }), side: r.winner,
      name: T.teamName(t, r.winner), players: T.playersText(t, r.winner),
      score: scoreLine(r, ' – '), series: tr('Series  {a} — {b}', { a: s.A, b: s.B }),
      meta: tr('{a} vs {b}', { a: A, b: B }) + '  ·  ' + tr('Best of {n}', { n: t.bestOf }),
      photos: r.photos,
      primary: t.matchWinner ? { label: tr('See Champion'), icon: 'trophy', onClick: advance } : { label: tr('Start Next {unit}', { unit }), icon: 'arrow', onClick: advance },
      secondary: [{ label: tr('Overview'), icon: 'back', onClick: () => go('tourn') }, { label: tr('Photo'), icon: 'camera', onClick: takeTournamentPhoto }],
      link: { label: tr('Wrong tap? Undo last point'), onClick: tournamentUndo },
    })];
  }
  return [hdr, ScoreStage({
    rules: T.rulesOf(t), game: r, nameA: A, nameB: B, subA: T.playersText(t, 'A'), subB: T.playersText(t, 'B'),
    serve: T.serveFor(t), unit: tr('{unit} {n} of {total}', { unit, n: r.round, total: t.bestOf }) + '  ·  ' + s.A + '–' + s.B, onTap: tournamentTap,
    controls: [
      { label: tr('Undo'), icon: 'undo', onClick: tournamentUndo, disabled: !r.log.length, aria: tr('Undo last point') },
      { label: tr('Photo'), icon: 'camera', onClick: takeTournamentPhoto, aria: tr('Take photo') },
      { label: tr('Photos ({n})', { n: T.photoCount(t) }), icon: 'image', onClick: () => openGalleryOverlay(() => T.photoGroups(tournament), deleteTournamentPhoto), aria: tr('View photos') },
    ],
  })];
}

function tournamentTap(side) {
  if (T.currentRound(tournament).winner) return;
  if (tournament.rounds.length === 1 && !T.currentRound(tournament).log.length) track('match_started');
  tournament = T.scorePoint(tournament, side);
  const won = !!T.currentRound(tournament).winner;
  beep(prefs.sound, won ? 880 : side === 'A' ? 660 : 520, won ? 250 : 70); buzz(won ? [80, 60, 80] : 30);
  persistTournament(); render();
}

function tournamentUndo() {
  tournament = T.undoLastPoint(tournament);
  buzz(30); persistTournament(); render();
}

// After a finished game: the next game, or the Champion screen when the series is decided.
function advance() {
  if (tournament.matchWinner) {
    tournament = T.finishTournament(tournament);
    track('match_finished', { has_photo: T.photoCount(tournament) > 0, ended_manually: false });
    recordTournament();
    persistTournament(); go('tournSummary');
  } else {
    tournament = T.advanceRound(tournament);
    persistTournament(); go('tournPlay');
  }
}

// "All games": every other game of the series as one-line cards, one level deeper than the dashboard.
function openAllGames() {
  const t = tournament;
  openSheet(tr('All {units}', { units: T.unitsOf(t).toLowerCase() }), gameCards(t, openGameResult));
}

// "View Result" on the dashboard: one level deeper, in a bottom sheet.
function openGameResult(n) {
  const t = tournament, r = t.rounds.filter(x => x.round === n)[0];
  if (!r) return;
  const sheet = openSheet(tr('{unit} {n} result', { unit: T.unitOf(t), n }),
    MatchCard({
      title: T.unitOf(t).toUpperCase() + ' ' + n, status: 'completed', variant: 'compact',
      a: { name: T.teamName(t, 'A'), sub: T.playersText(t, 'A'), score: String(r.scoreA), win: r.winner === 'A' },
      b: { name: T.teamName(t, 'B'), sub: T.playersText(t, 'B'), score: String(r.scoreB), win: r.winner === 'B' },
      note: tr('{name} won {score}.', { name: T.teamName(t, r.winner), score: scoreLine(r, ' – ') }),
    }),
    r.photos.length ? h('div', { class: 'qm-thumbs' }, r.photos.map((src, i) =>
      h('button', { type: 'button', class: 'qm-thumb', 'aria-label': tr('View photo {n}', { n: i + 1 }), onclick: () => openLightbox(src, () => { sheet.close(); deleteTournamentPhoto(n, i); }) }, h('img', { src, alt: '' })))) : null);
}

function tournSummaryScreen() {
  return [
    header(tournTitle(), () => go('sports')),
    TournamentSummary({
      t: tournament, onMenu: () => go('sports'), onNew: newTournament, onDelete: deleteTournament,
      onShare: () => share(T.shareText(tournament)), onDeletePhoto: deleteTournamentPhoto,
    }),
  ];
}

function takeTournamentPhoto() {
  openPhotoCapture(dataUrl => {
    const before = tournament;
    tournament = T.addPhoto(tournament, T.currentRound(tournament).round, dataUrl);
    if (!persistTournament()) {               // localStorage full — roll back so memory matches disk
      tournament = before;
      toast(tr('Storage full — delete some photos first'));
    }
    render();
  });
}

function deleteTournamentPhoto(round, idx) {
  tournament = T.deletePhoto(tournament, round, idx);
  persistTournament(); render();
}

// ---------- Courts (drop-in sessions) ----------
// Every change goes through sessionReducer; if storage refuses the write we roll back.
// Flow: setup wizard → Courts / Queue / Standings dashboard → full-screen court scoring → match result →
// "Court ready" (the next group is already assigned) → Start Match …
function dispatch(action) {
  const before = session;
  session = sessionReducer(session, action);
  if (!store.saveSession(session)) {
    session = before;
    toast(tr('Storage full — delete some photos first'));
  }
  render();
}

function courtSetupScreen() {
  return [
    header(setupTitle(tr('Courts')), courtStep ? () => { courtStep--; render(); } : backHome),
    SessionSetup({
      draft: sessionDraft, sport: ctx.sport, target: ctx.target, noAd: ctx.noAd, serve: ctx.serve, step: courtStep,
      onStep: n => { courtStep = n; render(); },
      onTarget: n => { ctx.target = n; }, onNoAd: v => { ctx.noAd = v; }, onRerender: render, onBack: backHome, onStart: startSession,
    }),
  ];
}

function startSession() {
  const d = sessionDraft;
  const courtNames = [];
  for (let i = 0; i < d.courts; i++) courtNames.push('');
  confirmReplace(session && (session.status !== 'completed' || sessionPhotoCount(session)), tr('court session'), () => {
    rememberRules(ctx.sport, ctx.target, ctx.noAd);
    session = createSession({
      name: d.name.trim() || tr('Court session'), sport: ctx.sport, target: ctx.target, noAd: ctx.noAd, serve: serveConfig(), format: d.format,
      courtNames, playerNames: d.players.split('\n'),
    });
    store.saveSession(session);
    courtStep = 0; courtTab = 'courts';
    go('courts');
  });
}

function deleteSession() {
  confirmModal({
    title: tr('Delete this session?'), text: tr('All scores and photos will be deleted.'), yes: tr('Delete'),
    onYes: () => { session = null; store.clearSessionStorage(); go('sports'); },
  });
}

const courtsTitle = () => sportInfo[session.sport].name.toUpperCase() + ' | ' + tr('Courts');

function courtsScreen() {
  const t = session;
  return [
    header(courtsTitle(), () => go('sports')),
    CourtDashboard(t, {
      tab: courtTab, onTab: tab => { courtTab = tab; render(); }, photoCount: sessionPhotoCount(t),
      onContinue: id => { activeCourt = id; go('courtPlay'); },
      onToggle: id => dispatch({ type: 'TOGGLE_COURT', courtId: id }),
      onAdd: name => {
        refocusAdd = true;
        if (hasPlayer(t, name)) { toast(tr('{name} is already in the session', { name: name.trim() })); render(); return; }
        dispatch({ type: 'ADD_PLAYER', name });
      },
      onRemove: id => dispatch({ type: 'REMOVE_PLAYER', id }),
      onAddCourt: () => dispatch({ type: 'ADD_COURT' }),
      onPhotos: () => openGalleryOverlay(() => photoGroups(session), (seq, idx) => dispatch({ type: 'DELETE_PHOTO', matchId: 'match_' + seq, index: idx })),
      onEnd: () => confirmModal({
        title: tr('End session?'), text: tr('Standings are kept. Any match still in progress is discarded.'), yes: tr('End session'),
        onYes: () => { dispatch({ type: 'END_SESSION' }); go('courtSummary'); } }),
    }),
  ];
}

// Full-screen scoring for one court, or the match result once someone has won.
function courtPlayScreen() {
  const t = session, court = activeCourt ? courtById(t, activeCourt) : null, m = court ? matchOnCourt(t, court.id) : null;
  if (!m) return courtsScreen();                 // court was freed / app reopened: nothing to score here, show the dashboard
  const rules = getRules(t.sport, t.target, t.noAd);
  const A = m.teams.teamA.join(' & '), B = m.teams.teamB.join(' & ');
  const hdr = header(sportInfo[t.sport].name.toUpperCase() + ' | ' + court.name, () => go('courts'));

  if (m.winner) {
    return [hdr, WinnerView({
      label: tr('Match complete'), side: m.winner, name: m.winner === 'A' ? A : B,
      score: scoreLine(m, ' – '), meta: court.name + '  ·  ' + tr('Round {n}', { n: m.round }), photos: m.photos,
      primary: { label: tr('Finish & Next Match'), icon: 'arrow', onClick: () => finishCourtMatch(court.id) },
      secondary: [{ label: tr('Photo'), icon: 'camera', onClick: () => takeCourtPhoto(court.id) }, { label: tr('Courts'), icon: 'back', onClick: () => go('courts') }],
      link: { label: tr('Wrong tap? Undo last point'), onClick: () => { buzz(30); dispatch({ type: 'UNDO', courtId: court.id }); } },
    })];
  }
  const controls = [
    { label: tr('Undo'), icon: 'undo', onClick: () => { buzz(30); dispatch({ type: 'UNDO', courtId: court.id }); }, disabled: !m.log.length, aria: tr('Undo last point') },
    { label: tr('Photo') + (m.photos.length ? ' (' + m.photos.length + ')' : ''), icon: 'camera', onClick: () => takeCourtPhoto(court.id), aria: tr('Take photo') },
  ];
  if (t.serve && !m.log.length) controls.push({ label: tr('Serve'), icon: 'reset', onClick: () => dispatch({ type: 'SWAP_SERVE', courtId: court.id }), aria: tr('Swap which team serves first') });
  return [hdr, ScoreStage({
    rules, game: m, nameA: A, nameB: B,
    serve: serveInfo({
      sport: t.sport, rules, game: m, serve: t.serve && Object.assign({}, t.serve, { first: m.serveFirst || 'A' }),
      doubles: t.format === 'doubles', names: { A: m.teams.teamA, B: m.teams.teamB }, teamNames: { A, B },
    }),
    unit: court.name + '  ·  ' + tr('Round {n}', { n: m.round }), onTap: side => courtTap(court.id, side), controls,
  })];
}

function courtTap(courtId, side) {
  const m = matchOnCourt(session, courtId);
  if (!m || m.winner) return;
  if (!m.log.length) track('match_started');
  dispatch({ type: 'TAP', courtId, side });
  const won = !!(matchOnCourt(session, courtId) || {}).winner;
  beep(prefs.sound, won ? 880 : side === 'A' ? 660 : 520, won ? 250 : 70); buzz(won ? [80, 60, 80] : 30);
}

// Finish the match: the app has already picked the next group for this court, so go straight to "Court ready".
function finishCourtMatch(courtId) {
  const court = courtById(session, courtId), m = matchOnCourt(session, courtId);
  const winners = m.winner === 'A' ? m.teams.teamA : m.teams.teamB;
  courtReady = { courtId, recap: tr('{court}: {winners} won {score}', { court: court.name, winners: winners.join(' & '), score: scoreLine(m, '–') }) };
  nav = 'courtReady';                            // set first so the re-render inside dispatch() doesn't flash the next match
  dispatch({ type: 'FINISH_MATCH', courtId });
}

function courtReadyScreen() {
  if (!courtReady) return courtsScreen();
  const info = courtReady;
  return [
    header(courtsTitle(), () => { courtReady = null; go('courts'); }),
    CourtReady(session, {
      courtId: info.courtId, recap: info.recap,
      onStart: () => { activeCourt = info.courtId; courtReady = null; go('courtPlay'); },
      onBack: () => { courtReady = null; go('courts'); },
    }),
  ];
}

function courtSummaryScreen() {
  return [
    header(courtsTitle(), () => go('sports')),
    SessionSummary({
      t: session, onMenu: () => go('sports'), onDelete: deleteSession,
      onShare: () => share(sessionShareText(session)),
      onDeletePhoto: (seq, idx) => dispatch({ type: 'DELETE_PHOTO', matchId: 'match_' + seq, index: idx }),
    }),
  ];
}

function takeCourtPhoto(courtId) {
  const m = matchOnCourt(session, courtId);
  if (m) openPhotoCapture(dataUrl => dispatch({ type: 'ADD_PHOTO', matchId: m.id, photo: dataUrl }));
}

// ---------- boot ----------
// analytics context: which sport and mode an event belongs to
setContextProvider(() => {
  if (nav.indexOf('tourn') === 0) return { sport: tournament && tournament.sport, mode: 'tournament' };
  if (nav.indexOf('court') === 0) return { sport: session && session.sport, mode: 'court' };
  return { sport: (quick && (nav === 'quick' || nav === 'quickSummary') ? quick.sport : null) || ctx.sport, mode: 'quick' };
});
initAnalytics();

// feedback that could not be sent (offline) is retried now and whenever the connection comes back
flushQueue().catch(() => {});
window.addEventListener('online', () => { flushQueue().catch(() => {}); });
// An unfinished match with points on the board (app was refreshed, closed or killed): offer to pick it up.
function offerResume() {
  if (!quick || quick.status !== 'playing' || !quick.game.log.length || nav !== 'sports') return;
  const q = quick;
  confirmModal({
    title: tr('Resume match?'),
    text: sportName(q.sport) + ' · ' + q.nameA + ' ' + scoreLine(q.game, ' – ') + ' ' + q.nameB,
    yes: tr('Resume'), no: tr('Discard'), danger: false,
    onYes: () => { track('match_resumed'); go('quick'); },
    onNo: () => { if (quick === q) removeQuick(); },
  });
}

// /padel (a QR sticker, a bio link, a search result) opens a Quick Match for that sport, ready to score, with no other screens.
// Home is the entry underneath it, so Back from the match lands on the sport menu. An unknown path is just the home screen.
function openDeepLink(sport) {
  if (seoTitle(sport, getLang())) document.title = seoTitle(sport, getLang());                         // right title even when served from the offline cache
  try { history.replaceState({ screen: 'sports' }, ''); } catch (e) {}           // the address keeps the sport path (/badminton); going home sets it back to /
  nav = 'sports';
  render();
  const resumable = quick && quick.status === 'playing' && quick.game.log.length && quick.sport === sport;
  if (resumable) { track('match_resumed'); go('quick'); } else startQuickMatch(sport);
}

captureSource(location.search);                                  // first-touch + latest ?src= (used by analytics)
const deepSport = sportFromPath(location.pathname);
if (deepSport) openDeepLink(deepSport);
else {
  if (location.pathname !== '/') {                                // an unknown path falls back to the home screen
    nav = 'sports';
    try { history.replaceState({ screen: 'sports' }, '', '/'); } catch (e) {}
  }
  render(); offerResume();
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
