import { h, openSheet, toast } from '../dom.js';
import { icon } from './Icons.js';
import { cardBlob, shareRecord, copyText, linkOf, canShareFiles } from '../logic/shareResult.js';
import { track } from '../logic/analytics.js';

// The share preview: the result card, a 4:5 / Story switch, then Share (one tap to the phone's share sheet) and Copy link.
// Where files can't be shared (most desktops) the main button saves the PNG instead; Copy link always works.
// Works offline: the card is drawn on the device. `rec` is a match record (see matchLog.js).
export function openShareSheet(rec) {
  track('share_opened', { sport: rec.sport });
  let size = 'feed', blob = null, url = null, token = 0, busy = false;
  const img = h('img', { class: 'share-prev feed', alt: 'Preview of the result card' });
  const note = h('p', { class: 'muted small share-note', 'aria-live': 'polite' }, 'Making your card…');
  const nativeFiles = canShareFiles(new File([new Blob(['x'])], 'x.png', { type: 'image/png' }));

  const mk = (value, label) => h('button', { type: 'button', class: 'seg-btn' + (value === size ? ' on' : ''), role: 'radio', 'aria-checked': String(value === size), onclick: () => pick(value) }, h('span', {}, label));
  const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Card size' });
  const drawSeg = () => { seg.replaceChildren(mk('feed', 'Post 4:5'), mk('story', 'Story 9:16')); };

  async function load() {
    const my = ++token;
    note.textContent = 'Making your card…'; blob = null; mainBtn.disabled = true;
    try {
      const b = await cardBlob(rec, size);
      if (my !== token) return;
      blob = b;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(b); img.src = url; img.className = 'share-prev ' + size;
      note.textContent = ''; mainBtn.disabled = false;
    } catch (e) { if (my === token) note.textContent = 'Could not create the card image. You can still copy the link.'; }
  }
  function pick(v) { if (v === size) return; size = v; drawSeg(); load(); }

  async function doShare() {
    if (busy || !blob) return;
    busy = true; mainBtn.disabled = true;
    const how = await shareRecord(rec, size, blob);
    busy = false; mainBtn.disabled = false;
    if (how === 'native' || how === 'download') {
      track('result_shared', { method: how === 'download' ? 'save_image' : how, format: size === 'story' ? 'story' : 'post', sport: rec.sport });
      if (how === 'download') toast('Image saved');
    } else if (how === 'failed') toast('Could not share. Try Copy link.');
    // 'cancelled' (the player closed the phone's share sheet) is not an error: nothing to say
  }
  async function doCopy() {
    const ok = await copyText(linkOf(rec));
    if (ok) { track('result_shared', { method: 'copy_link', format: size === 'story' ? 'story' : 'post', sport: rec.sport }); toast('Link copied'); } else toast('Could not copy. Long-press the link in the message instead.');
  }

  const mainBtn = h('button', { type: 'button', class: 'btn primary-btn big', onclick: doShare, disabled: true }, icon(nativeFiles ? 'share' : 'image', 20), h('span', {}, nativeFiles ? 'Share' : 'Save image'));
  const sheet = openSheet('Share result',
    h('div', { class: 'share-stage' }, img), seg, note,
    h('div', { class: 'sheet-actions' },
      mainBtn,
      h('div', { class: 'share-row' },
        h('button', { type: 'button', class: 'btn secondary-btn', onclick: doCopy }, icon('chat', 20), h('span', {}, 'Copy link')),
        h('button', { type: 'button', class: 'btn secondary-btn', onclick: () => sheet.close() }, h('span', {}, 'Close')))));
  const close = sheet.close;
  sheet.close = () => { token++; if (url) URL.revokeObjectURL(url); close(); };
  sheet.body.classList.add('share-body');                 // the card shrinks so the size toggle and the buttons always fit (see style.css)
  drawSeg(); load();
  return sheet;
}
