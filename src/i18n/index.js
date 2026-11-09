// Translations. The English sentence IS the key: t('Play game {n}', { n: 2 }). English is the fallback, so a missing Indonesian string
// shows English instead of breaking. src/i18n/en.js (every string the app uses) is written by tools/i18n.mjs, which also lists anything
// missing from src/i18n/id.js; a test fails when a string is untranslated or a {placeholder} is lost in translation.
//
// Language: the order is an /id/... address, then the choice saved with the EN / ID toggle, then the phone's language (Indonesian when
// it starts with "id"), else English. Share cards, the WhatsApp text and /m follow the SHARER's language (it travels in the link,
// see matchLink.js).
import { id } from './id.js';

export const LANGS = [{ code: 'en', label: 'English' }, { code: 'id', label: 'Bahasa Indonesia' }];
const DICTS = { en: null, id };
export const isLang = l => l === 'en' || l === 'id';

// Pure: used by the app and by the server functions (no window, no storage).
export function translate(lang, s, vars) {
  const d = DICTS[lang];
  let out = d && d[s] != null ? d[s] : s;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return out;
}

let current = 'en';
const listeners = [];
export const getLang = () => current;
// Marks text in a data file (a list of rules, a tagline...) that is translated where it is shown: T('First to 21') now, t(value) at the place it is displayed.
export const T = s => s;
export const t = (s, vars) => translate(current, s, vars);
// The locale for dates and times: Indonesian when the app is in Indonesian, otherwise the device's own (undefined).
export const localeFor = lang => (lang === 'id' ? 'id-ID' : undefined);
export const locale = () => localeFor(current);

// Which language to start in. saved: the stored choice (or null); nav: navigator.language; path: location.pathname.
export function detectLang(path, saved, nav) {
  if (/^\/id(\/|$)/.test(String(path || ''))) return 'id';
  if (isLang(saved)) return saved;
  return /^id\b/i.test(String(nav || '')) ? 'id' : 'en';
}

export function setLang(code, onSave) {
  if (!isLang(code)) return current;
  const changed = code !== current;
  current = code;
  try { document.documentElement.setAttribute('lang', code); } catch (e) { /* not in a page */ }
  if (changed) listeners.forEach(f => { try { f(code); } catch (e) { /* ignore */ } });
  if (onSave) { try { onSave(code); } catch (e) { /* storage unavailable */ } }
  return current;
}
export const onLangChange = f => { listeners.push(f); };
