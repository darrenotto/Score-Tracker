// Every localStorage / sessionStorage key DuelPoin uses, in one place. All are versioned: duelpoin.<name>.v1
// (bump the .vN when the SHAPE of what is stored under a key changes, and write a migration).
//
// Older builds (when the app was called ScoreTracker) used the LEGACY names below. migrateStorage() copies that data to the new
// keys once. It never deletes the old keys, so nobody's tournament, match or settings can be lost by the move; storageLogic
// also falls back to reading an old key while the new one is empty (for example when the copy did not fit in storage).
export const KEYS = {
  prefs: 'duelpoin.prefs.v1',
  quick: 'duelpoin.quick.v1',
  tournament: 'duelpoin.tournament.v1',
  session: 'duelpoin.session.v1',
  matches: 'duelpoin.matches.v1',                    // the match log: every completed match (source of truth for history, rivals, head-to-head)
  recentPlayers: 'duelpoin.recentPlayers.v1',        // reserved: recent names are derived from the match log, never stored by hand
  srcFirst: 'duelpoin.srcFirst.v1',
  srcLatest: 'duelpoin.srcLatest.v1',                // sessionStorage
  fbFinished: 'duelpoin.feedbackFinished.v1',
  fbSnooze: 'duelpoin.feedbackSnoozeUntil.v1',
  fbQueue: 'duelpoin.feedbackQueue.v1',
  lang: 'duelpoin.lang.v1',                          // 'en' | 'id': the language the player picked with the EN / ID toggle
  migrated: 'duelpoin.migrated.v1',
};

export const LEGACY = {
  prefs: 'st2.prefs',
  quick: 'st2.quick',
  tournament: 'st2.tournament',
  session: 'st2.session',
  srcFirst: 'st2.srcFirst',
  fbFinished: 'st_matches_finished',
  fbSnooze: 'st_feedback_snooze_until',
  fbQueue: 'st_feedback_queue',
};

// Copy old data to the new keys, once. Returns { copied: [names], failed: [names] } (or { skipped: true }).
export function migrateStorage(storage) {
  const s = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const out = { copied: [], failed: [] };
  if (!s) return out;
  try {
    if (s.getItem(KEYS.migrated)) return { skipped: true, copied: [], failed: [] };
    Object.keys(LEGACY).forEach(name => {
      try {
        const old = s.getItem(LEGACY[name]);
        if (old == null || s.getItem(KEYS[name]) != null) return;
        s.setItem(KEYS[name], old);
        if (s.getItem(KEYS[name]) === old) out.copied.push(name); else out.failed.push(name);
      } catch (e) { out.failed.push(name); }                 // for example the copy does not fit: the old key stays and is read as a fallback
    });
    if (!out.failed.length) s.setItem(KEYS.migrated, new Date().toISOString());   // retried on the next start when something failed
  } catch (e) { /* storage unavailable (private mode): nothing to migrate */ }
  return out;
}

// What to read when the new key is empty: the old key's value (or null).
export function legacyValue(name, storage) {
  const s = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  try { return s && LEGACY[name] ? s.getItem(LEGACY[name]) : null; } catch (e) { return null; }
}
