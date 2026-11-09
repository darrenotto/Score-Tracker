import { h, clear, openOverlay, confirmModal } from '../dom.js';
import { t } from '../i18n/index.js';

// Grid grouped by round. onOpen(roundNumber, index) fires when a photo is tapped.
export function PhotoGallery(rounds, onOpen) {
  const groups = rounds.filter(r => r.photos.length);
  if (!groups.length) return h('p', { class: 'muted' }, t('No photos yet.'));
  return h('div', { class: 'gallery' }, groups.map(r =>
    h('section', {},
      r.label === '' ? null : h('h3', {}, r.label || t('Round {n}', { n: r.round })),
      h('div', { class: 'grid' }, r.photos.map((src, i) =>
        h('img', { src: src, alt: t('Round {n} photo {i}', { n: r.round, i: i + 1 }), loading: 'lazy', onclick: () => onOpen(r.round, i) }))))));
}

// Full-screen viewer; Delete asks for confirmation, then calls onDelete and closes.
export function openLightbox(src, onDelete) {
  const ov = openOverlay(t('Photo'), h('img', { class: 'lightbox-img', src: src, alt: t('Photo') }), 950);
  if (onDelete) {
    ov.body.append(h('button', {
      class: 'danger', onclick: () => confirmModal({ title: t('Delete this photo?'), yes: t('Delete'), onYes: () => { ov.close(); onDelete(); } }),
    }, t('🗑 Delete photo')));
  }
}

// Gallery as an overlay (used mid-tournament). getRounds() is re-read after each delete.
export function openGalleryOverlay(getRounds, onDelete) {
  const ov = openOverlay(t('Photos'), h('div'), 900);
  const holder = ov.body;
  function draw() {
    clear(holder);
    holder.append(PhotoGallery(getRounds(), (round, i) => {
      const r = getRounds().filter(x => x.round === round)[0];
      openLightbox(r.photos[i], () => { onDelete(round, i); draw(); });
    }));
  }
  draw();
}
