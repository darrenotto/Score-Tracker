// Storage migration checks (Community Loop step 1): old ScoreTracker keys are copied, never deleted, and still readable.
import { KEYS, LEGACY, migrateStorage, legacyValue } from '../src/logic/keys.js';

function fake(limitKeys) {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem(k, v) { if (limitKeys && limitKeys.includes(k)) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: k => m.delete(k), has: k => m.has(k) };
}

export function run() {
  const fails = []; let total = 0, passed = 0;
  const check = (ok, name) => { total++; if (ok) passed++; else fails.push(name); };

  const s = fake();
  s.setItem(LEGACY.tournament, '{"name":"Club Cup"}'); s.setItem(LEGACY.prefs, '{"dark":true}');
  const r = migrateStorage(s);
  check(s.getItem(KEYS.tournament) === '{"name":"Club Cup"}' && s.getItem(KEYS.prefs) === '{"dark":true}', 'legacy data is copied to the versioned keys');
  check(s.getItem(LEGACY.tournament) === '{"name":"Club Cup"}' && s.has(LEGACY.prefs), 'old keys are never deleted');
  check(r.copied.length === 2 && !r.failed.length && !!s.getItem(KEYS.migrated), 'migration reports and marks itself done');

  s.setItem(LEGACY.quick, '{"x":1}');
  check(migrateStorage(s).skipped === true && s.getItem(KEYS.quick) == null, 'second run is a no-op');

  const t = fake(); t.setItem(LEGACY.tournament, 'T'); t.setItem(KEYS.prefs, 'NEW'); t.setItem(LEGACY.prefs, 'OLD');
  migrateStorage(t);
  check(t.getItem(KEYS.prefs) === 'NEW', 'existing new data is not overwritten');

  const q = fake([KEYS.tournament]); q.setItem(LEGACY.tournament, 'BIG');
  const rq = migrateStorage(q);
  check(rq.failed.includes('tournament') && !q.getItem(KEYS.migrated) && q.getItem(LEGACY.tournament) === 'BIG', 'a failed copy keeps the old data and retries next start');
  check(legacyValue('tournament', q) === 'BIG', 'legacyValue reads the old key as a fallback');

  let threw = false;
  try { migrateStorage({ getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } }); legacyValue('prefs', { getItem() { throw new Error('x'); } }); } catch (e) { threw = true; }
  check(!threw, 'unavailable storage (private mode) does not throw');
  return { total, passed, failed: total - passed, fails, stats: {} };
}