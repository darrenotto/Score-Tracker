import { h, openSheet, confirmModal, toast } from '../dom.js';
import { icon, sportIcon } from './Icons.js';
import { openLightbox } from './PhotoGallery.js';
import { sportInfo, sportOrder } from '../logic/sportRules.js';
import { sideLabel, gamesText, headline, sortedNewestFirst, deleteMatch, rivals, h2hLines } from '../logic/matchLog.js';
import { copyText, linkOf } from '../logic/shareResult.js';
import { track } from '../logic/analytics.js';
import { t, locale } from '../i18n/index.js';

const dayKey = iso => { const d = new Date(iso); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };
export function dayLabel(iso, now) {
  const d = new Date(iso), n = new Date(now || Date.now());
  const y = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1);
  if (dayKey(iso) === dayKey(n.toISOString())) return t('Today');
  if (dayKey(iso) === dayKey(y.toISOString())) return t('Yesterday');
  return d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' });
}
const timeLabel = iso => new Date(iso).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
const score = r => { const s = headline(r); return s.a + '–' + s.b; };

// Group (already newest-first) records by local calendar day: [{ label, items }]
export function groupByDay(list, now) {
  const out = []; let cur = null;
  list.forEach(r => { const k = dayKey(r.at); if (!cur || cur.k !== k) { cur = { k, label: dayLabel(r.at, now), items: [] }; out.push(cur); } cur.items.push(r); });
  return out;
}

// o: { matches, filter (sport key | ''), onFilter(key), onOpen(rec), onRivals(), cleanup? { photos, onClean() } }
export function HistoryScreen(o) {
  const all = sortedNewestFirst(o.matches);
  const sportsHere = sportOrder.filter(k => all.some(m => m.sport === k));
  const list = o.filter ? all.filter(m => m.sport === o.filter) : all;
  const chip = (key, label) => h('button', { type: 'button', class: 'chip' + (o.filter === key ? ' on' : ''), 'aria-pressed': String(o.filter === key), onclick: () => o.onFilter(key) }, label);

  const row = r => {
    const aWon = r.winner === 'A';
    return h('button', { type: 'button', class: 'hist-row', onclick: () => o.onOpen(r), 'aria-label': t('{a} versus {b}, {score}', { a: sideLabel(r.a), b: sideLabel(r.b), score: score(r) }) },
      h('span', { class: 'sport-tile' }, sportIcon(r.sport, 22)),
      h('span', { class: 'hist-main' },
        h('span', { class: 'hist-teams' },
          h('span', { class: 'hist-side' + (aWon ? ' win' : '') }, sideLabel(r.a)), h('span', { class: 'hist-score' }, score(r)), h('span', { class: 'hist-side' + (aWon ? '' : ' win') }, sideLabel(r.b))),
        h('span', { class: 'hist-sub' }, sportInfo[r.sport].name + (r.mode === 'tournament' ? ' · ' + t('Tournament') : '') + ' · ' + timeLabel(r.at))),
      r.photo ? h('img', { class: 'hist-thumb', src: r.photo, alt: '' }) : null,
      icon('chevron', 18));
  };

  return h('div', { class: 'screen history' },
    h('div', { class: 'hist-top' },
      h('h2', {}, t('History')),
      all.length ? h('button', { type: 'button', class: 'link', onclick: o.onRivals }, t('Rivals →')) : null),
    o.cleanup ? h('div', { class: 'hist-banner', role: 'status' },
      h('span', {}, t('Photos are using a lot of space on this device ({n} saved).', { n: o.cleanup.photos })),
      h('button', { type: 'button', class: 'btn secondary-btn', onclick: o.cleanup.onClean }, h('span', {}, t('Remove old photos')))) : null,
    sportsHere.length > 1 ? h('div', { class: 'chips filter', role: 'group', 'aria-label': t('Filter by sport') }, chip('', t('All')), sportsHere.map(k => chip(k, sportInfo[k].name))) : null,
    !list.length
      ? h('p', { class: 'muted center hist-empty' }, all.length ? t('No matches for this sport yet.') : t('No finished matches yet. Score one and it shows up here, saved on this device.'))
      : groupByDay(list).map(g => h('section', { class: 'hist-group' }, h('h3', { class: 'eyebrow' }, g.label), h('div', { class: 'hist-list' }, g.items.map(row)))));
}

// The match detail (a bottom sheet): the result, the head-to-head, re-share, copy link, play again, delete.
// o: { rec, all (every record), onShare(rec), onRematch(rec), onDeleted(rec) }
export function openMatchDetail(o) {
  const r = o.rec, hh = h2hLines(o.all, r, sportInfo[r.sport].name);
  const aWon = r.winner === 'A';
  const sheet = openSheet(sportInfo[r.sport].name + (r.mode === 'tournament' ? ' · ' + t('Tournament') : ''),
    h('div', { class: 'det-card' },
      h('div', { class: 'det-side' + (aWon ? ' win' : '') }, h('div', { class: 'det-name' }, sideLabel(r.a)), aWon ? h('div', { class: 'det-win' }, t('Winner')) : null),
      h('div', { class: 'det-score' }, score(r)),
      h('div', { class: 'det-side' + (aWon ? '' : ' win') }, h('div', { class: 'det-name' }, sideLabel(r.b)), aWon ? null : h('div', { class: 'det-win' }, t('Winner')))),
    r.games.length > 1 || r.games[0].tb != null ? h('p', { class: 'center det-games' }, (r.sport === 'tennis' || r.sport === 'padel' ? t('Sets: ') : t('Games: ')) + gamesText(r)) : null,
    h('p', { class: 'muted center small' }, new Date(r.at).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) + (r.early ? ' · ' + t('ended early') : '')),
    hh ? h('p', { class: 'center det-h2h' }, hh.record, hh.streak ? h('br') : null, hh.streak || null) : null,
    r.photo ? h('button', { type: 'button', class: 'qm-thumb det-photo', 'aria-label': t('View photo'), onclick: () => openLightbox(r.photo, null) }, h('img', { src: r.photo, alt: '' })) : null,
    h('div', { class: 'sheet-actions' },
      h('button', { type: 'button', class: 'btn primary-btn big', onclick: () => { sheet.close(); o.onShare(r); } }, icon('share', 20), h('span', {}, t('Share result'))),
      h('button', { type: 'button', class: 'btn secondary-btn', onclick: async () => { const ok = await copyText(linkOf(r)); if (ok) { track('result_shared', { method: 'copy_link', format: 'post', sport: r.sport }); toast(t('Link copied')); } else toast(t('Could not copy the link')); } }, icon('chat', 20), h('span', {}, t('Copy link'))),
      h('button', { type: 'button', class: 'btn secondary-btn', onclick: () => { sheet.close(); o.onRematch(r); } }, icon('reset', 20), h('span', {}, t('Play again'))),
      h('button', { type: 'button', class: 'btn danger', onclick: () => confirmModal({
        title: t('Delete this match?'), text: t('It is removed from your history and from head-to-head records. This cannot be undone.'), yes: t('Delete'),
        onYes: () => { if (deleteMatch(r.id)) { sheet.close(); o.onDeleted(r); } else toast(t('Could not delete the match')); },
      }) }, h('span', {}, t('Delete match')))));
  return sheet;
}

// Rivals: every pair of sides that has played in the same sport. o: { matches, onRematch(row), onBack }
export function RivalsScreen(o) {
  const rows = rivals(o.matches);
  return h('div', { class: 'screen history' },
    h('div', { class: 'hist-top' }, h('h2', {}, t('Rivals'))),
    !rows.length ? h('p', { class: 'muted center hist-empty' }, t('Rivals appear once the same two players (or pairs) have played each other. Default names like Left and Right do not count.'))
      : h('div', { class: 'hist-list' }, rows.map(r => {
        const lead = r.xWins === r.yWins ? null : r.xWins > r.yWins ? sideLabel(r.x) : sideLabel(r.y);
        return h('div', { class: 'rival-row' },
          h('span', { class: 'sport-tile' }, sportIcon(r.sport, 22)),
          h('div', { class: 'hist-main' },
            h('span', { class: 'hist-teams' }, h('span', { class: 'hist-side' + (r.xWins > r.yWins ? ' win' : '') }, sideLabel(r.x)), h('span', { class: 'hist-score' }, r.xWins + ' - ' + r.yWins), h('span', { class: 'hist-side' + (r.yWins > r.xWins ? ' win' : '') }, sideLabel(r.y))),
            h('span', { class: 'hist-sub' }, sportInfo[r.sport].name + ' · ' + (r.total === 1 ? t('1 match') : t('{n} matches', { n: r.total })) + (lead ? ' · ' + t('{name} leads', { name: lead }) : ' · ' + t('all square')) + ' · ' + t('last played {when}', { when: dayLabel(r.last) }))),
          h('button', { type: 'button', class: 'btn secondary-btn rival-btn', onclick: () => o.onRematch(r) }, icon('reset', 18), h('span', {}, t('Rematch'))));
      })));
}
