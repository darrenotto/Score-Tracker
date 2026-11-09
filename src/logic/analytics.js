// Product analytics through ONE function: track(event, props). The tool behind it (Umami, cookieless) can be swapped by
// changing only this file.
// - Never throws and never blocks: blocked by an ad blocker, offline, or not configured, it quietly does nothing.
// - Off until UMAMI_WEBSITE_ID in src/config.js is set. No personal data in props: never player names or photos.
// - sport / mode / the arrival source are added automatically when the caller does not pass them.
//
// Events (names are the contract; see README):
//   match_started {sport,mode}            scoring screen opens for a new match
//   match_finished {sport,mode,has_photo}   match end screen shows
//   share_opened {sport}                  Share button pressed (the preview sheet opens)
//   result_shared {method,format}         method: native | save_image | copy_link | whatsapp; format: post | story
//   shared_link_opened                    /m page loaded with ?ref=share (or ?ref=wa)
//   shared_link_cta_clicked               "Score your own match" pressed on /m
//   rematch_tapped {sport}
//   history_opened {matches_count}
//   (also: match_resumed, rules_opened, feedback_opened, feedback_submitted, feedback_dismissed)
import { UMAMI_WEBSITE_ID, UMAMI_SCRIPT_SRC, siteHost } from '../config.js';
import { getSource } from './deepLinks.js';

export const analyticsEnabled = () => /^[0-9a-f-]{20,}$/i.test(String(UMAMI_WEBSITE_ID || ''));

let provider = () => ({});          // the app tells us the current sport and mode
let sink = null;                    // replaced in tests
const recent = [];                  // the last events, for QA ("what did we just send?")
const waiting = [];                 // events fired before the Umami script finished loading

export const setContextProvider = fn => { provider = fn; };
export const setSink = fn => { sink = fn; };
export const recentEvents = () => recent.slice();

function deliver(name, props) {
  try {
    if (window.umami && typeof window.umami.track === 'function') { window.umami.track(name, props); return true; }
  } catch (e) { /* ignore */ }
  return false;
}

// Load the Umami script without blocking anything.
export function initAnalytics() {
  try {
    if (!analyticsEnabled()) return;
    const s = document.createElement('script');
    s.defer = true; s.src = UMAMI_SCRIPT_SRC; s.setAttribute('data-website-id', UMAMI_WEBSITE_ID);
    s.setAttribute('data-domains', siteHost());                // the tracker only runs on duelpoin.com (not on localhost, previews or copies of the site)
    s.onload = () => { while (waiting.length) { const e = waiting.shift(); deliver(e.name, e.props); } };
    s.onerror = () => { waiting.length = 0; };              // blocked or offline: fine
    document.head.append(s);
  } catch (e) { /* analytics must never break the app */ }
}

export function track(name, params) {
  try {
    let ctx = {};
    try { ctx = provider() || {}; } catch (e) { ctx = {}; }
    const src = getSource();
    const all = Object.assign({ sport: ctx.sport || undefined, mode: ctx.mode || 'quick', src_first: src.first || undefined, src_latest: src.latest || undefined }, params || {});
    Object.keys(all).forEach(k => { if (all[k] === undefined || all[k] === null) delete all[k]; });
    recent.push({ name, params: all }); if (recent.length > 50) recent.shift();
    if (sink) { sink(name, all); return; }
    if (!analyticsEnabled()) return;
    if (!deliver(name, all) && waiting.length < 50) waiting.push({ name, props: all });
  } catch (e) { /* never throw */ }
}
