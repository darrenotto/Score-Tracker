import { h, openSheet, toast } from '../dom.js';
import { icon } from './Icons.js';
import { cardBlob, shareRecord, copyText, linkOf, whatsappUrl, canShareFiles } from '../logic/shareResult.js';
import { cleanName, isPlaceholder, loadMatches, recentPlayers } from '../logic/matchLog.js';
import { track } from '../logic/analytics.js';
import { t } from '../i18n/index.js';

// The share preview: the result card, a 4:5 / Story switch, then Share (one tap to the phone's share sheet), WhatsApp and Copy link.
// Where files can't be shared (most desktops) the main button saves the PNG instead; Copy link always works.
// When a player still has a default name (Left, Right, Team A...) a "Who played?" step comes first, so a shared result never reads
// "Left beat Right". It can always be skipped. Works offline: the card is drawn on the device. `rec` is a match record (matchLog.js).
// o: { onNames?(newRec) } called when the names were saved, so the app can update the match and History.
export function openShareSheet(rec, o) {
  o = o || {};
  track('share_opened', { sport: rec.sport });
  let size = 'feed', blob = null, url = null, token = 0, busy = false;
  const fmt = () => (size === 'story' ? 'story' : 'post');
  const img = h('img', { class: 'share-prev feed', alt: t('Preview of the result card') });
  const note = h('p', { class: 'muted small share-note', 'aria-live': 'polite' }, t('Making your card…'));
  const nativeFiles = canShareFiles(new File([new Blob(['x'])], 'x.png', { type: 'image/png' }));

  const mk = (value, label) => h('button', { type: 'button', class: 'seg-btn' + (value === size ? ' on' : ''), role: 'radio', 'aria-checked': String(value === size), onclick: () => pick(value) }, h('span', {}, label));
  const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('Card size') });
  const drawSeg = () => { seg.replaceChildren(mk('feed', t('Post 4:5')), mk('story', t('Story 9:16'))); };

  async function load() {
    const my = ++token;
    note.textContent = t('Making your card…'); blob = null; mainBtn.disabled = true;
    try {
      const b = await cardBlob(rec, size);
      if (my !== token) return;
      blob = b;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(b); img.src = url; img.className = 'share-prev ' + size;
      note.textContent = ''; mainBtn.disabled = false;
    } catch (e) { if (my === token) note.textContent = t('Could not create the card image. You can still copy the link.'); }
  }
  function pick(v) { if (v === size) return; size = v; drawSeg(); load(); }

  async function doShare() {
    if (busy || !blob) return;
    busy = true; mainBtn.disabled = true;
    const how = await shareRecord(rec, size, blob);
    busy = false; mainBtn.disabled = false;
    if (how === 'native' || how === 'download') {
      track('result_shared', { method: how === 'download' ? 'save_image' : how, format: fmt(), sport: rec.sport });
      if (how === 'download') toast(t('Image saved'));
    } else if (how === 'failed') toast(t('Could not share. Try Copy link.'));
    // 'cancelled' (the player closed the phone's share sheet) is not an error: nothing to say
  }
  async function doCopy() {
    const ok = await copyText(linkOf(rec));
    if (ok) { track('result_shared', { method: 'copy_link', format: fmt(), sport: rec.sport }); toast(t('Link copied')); } else toast(t('Could not copy. Long-press the link in the message instead.'));
  }
  function doWhatsApp() {
    track('result_shared', { method: 'whatsapp', format: fmt(), sport: rec.sport });
    try { window.open(whatsappUrl(rec), '_blank', 'noopener'); } catch (e) { toast(t('Could not open WhatsApp')); }
  }

  // ---------- "Who played?" ----------
  function namesStep() {
    if (!rec.a.concat(rec.b).some(isPlaceholder)) return null;
    const fields = [];
    let active = null;
    const field = (side, i, label) => {
      const cur = side === 'a' ? rec.a[i] : rec.b[i];
      const input = h('input', { type: 'text', maxLength: 30, 'aria-label': label, placeholder: label, value: isPlaceholder(cur) ? '' : cur, autocomplete: 'off', onfocus: () => { active = input; } });
      fields.push({ side, i, input });
      return h('label', { class: 'field' }, h('span', {}, label), input);
    };
    const dbl = rec.a.length === 2;
    const rows = [
      ...rec.a.map((_, i) => field('a', i, dbl ? t('Team 1 · player {n}', { n: i + 1 }) : t('Player 1'))),
      ...rec.b.map((_, i) => field('b', i, dbl ? t('Team 2 · player {n}', { n: i + 1 }) : t('Player 2'))),
    ];
    active = fields[0].input;
    const recent = recentPlayers(loadMatches(), rec.sport, 12);
    const chips = recent.length ? h('div', { class: 'chips', role: 'group', 'aria-label': t('Recent players') }, recent.map(n =>
      h('button', {
        type: 'button', class: 'chip', title: n,
        onclick: () => {                                   // one tap fills the field you are on, then moves to the next empty one
          const target = active || fields[0].input;
          target.value = n;
          const next = fields.map(f => f.input).find(i => !i.value.trim() && i !== target);
          active = next || target; if (next) next.focus();
        },
      }, n))) : null;
    const done = () => { box.remove(); sheet.body.classList.remove('asking'); };
    const save = () => {
      const a = rec.a.slice(), b = rec.b.slice();
      fields.forEach(f => { const v = cleanName(f.input.value); if (v) (f.side === 'a' ? a : b)[f.i] = v; });
      rec = Object.assign({}, rec, { a, b });
      if (o.onNames) { try { o.onNames(rec); } catch (e) { /* the card is still shared */ } }
      done(); load();
    };
    const box = h('div', { class: 'who-played', role: 'group', 'aria-label': t('Who played?') },
      h('h3', {}, t('Who played?')),
      h('p', { class: 'muted small' }, t('Add names so the shared result reads like a real match.')),
      rows, chips,
      h('div', { class: 'share-row' },
        h('button', { type: 'button', class: 'btn primary-btn', onclick: save }, h('span', {}, t('Save names'))),
        h('button', { type: 'button', class: 'btn secondary-btn', onclick: done }, h('span', {}, t('Skip')))));
    return box;
  }

  const mainBtn = h('button', { type: 'button', class: 'btn primary-btn big', onclick: doShare, disabled: true }, icon(nativeFiles ? 'share' : 'image', 20), h('span', {}, nativeFiles ? t('Share') : t('Save image')));
  const ask = namesStep();
  const sheet = openSheet(t('Share result'),
    ask,
    h('div', { class: 'share-stage' }, img), seg, note,
    h('div', { class: 'sheet-actions' },
      mainBtn,
      h('button', { type: 'button', class: 'btn secondary-btn wa-btn', onclick: doWhatsApp }, icon('chat', 20), h('span', {}, t('WhatsApp'))),
      h('div', { class: 'share-row' },
        h('button', { type: 'button', class: 'btn secondary-btn', onclick: doCopy }, icon('chat', 20), h('span', {}, t('Copy link'))),
        h('button', { type: 'button', class: 'btn secondary-btn', onclick: () => sheet.close() }, h('span', {}, t('Close'))))));
  const close = sheet.close;
  sheet.close = () => { token++; if (url) URL.revokeObjectURL(url); close(); };
  sheet.body.classList.add('share-body');                 // the card shrinks so the size toggle and the buttons always fit (see style.css)
  if (ask) sheet.body.classList.add('asking');
  drawSeg(); load();
  return sheet;
}
