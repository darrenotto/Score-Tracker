// localStorage helpers. Writes return false if the browser refuses (quota full / private mode).
// Keys are versioned (see keys.js). A value still stored under an old ScoreTracker key is read as a fallback when the new key is empty.
import { KEYS as K, legacyValue } from './keys.js';

function read(key, name) {
  try {
    const v = localStorage.getItem(key);
    if (v != null) return JSON.parse(v || 'null');
    const old = name ? legacyValue(name) : null;
    return old != null ? JSON.parse(old || 'null') : null;
  } catch (e) { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
}

export const loadPrefs = () => read(K.prefs, 'prefs');
export const savePrefs = v => write(K.prefs, v);
export const loadQuick = () => read(K.quick, 'quick');
export const saveQuick = v => write(K.quick, v);
export const loadTournamentFromStorage = () => read(K.tournament, 'tournament');
export const saveTournamentToStorage = t => write(K.tournament, t);
export function clearTournamentStorage() {
  try { localStorage.removeItem(K.tournament); } catch (e) {}
}
export const loadSession = () => read(K.session, 'session');
export const saveSession = v => write(K.session, v);
export function clearSessionStorage() {
  try { localStorage.removeItem(K.session); } catch (e) {}
}
