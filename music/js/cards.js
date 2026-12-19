// Artwork and the item views shared by every screen.

import { h, hue, safeUrl, fmtTime } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { isLiked, toggleLike, bus, keyOf, getPosition } from './library.js';
import { onLongPress, toast } from './ui.js';

const KIND_ICON = { track: 'music', radio: 'radio', episode: 'mic', podcast: 'mic', playlist: 'library', artist: 'user', album: 'disc', mylist: 'library', genre: 'wave' };

/** Artwork with a soft gradient and an icon when there is no image (no initials). */
export function cover(it, size = 'md') {
  const h1 = hue((it.title || '') + (it.artist || ''));
  const box = h('div', {
    class: `cover cover-${size} cover-${it.type}`,
    style: { '--h': String(h1), '--h2': String((h1 + 50) % 360) },
  });
  box.appendChild(h('span', { class: 'cover-fallback' }, icon(KIND_ICON[it.type] || 'music')));
  const src = safeUrl(size === 'xs' || size === 'sm' ? it.artSmall || it.art : it.art);
  if (src) {
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false' });
    img.addEventListener('load', () => box.classList.add('has-img'), { once: true });
    img.addEventListener('error', () => img.remove(), { once: true });
    img.src = src;
    box.appendChild(img);
  }
  return box;
}

/** A 2x2 mosaic of covers (own playlists). */
export function mosaic(items, size = 'lg') {
  const arts = [];
  for (const it of items) {
    if (it.art && !arts.includes(it.art)) arts.push(it.art);
    if (arts.length === 4) break;
  }
  if (arts.length < 4) return cover({ type: 'mylist', title: (items[0] && items[0].title) || '', art: arts[0] || '' }, size);
  return h('div', { class: `cover cover-${size} mosaic has-img` }, arts.map((a) => h('img', { alt: '', src: safeUrl(a), loading: 'lazy', referrerpolicy: 'no-referrer' })));
}

export function likeButton(it, cls = '') {
  const on = isLiked(it);
  const btn = h(
    'button',
    {
      class: 'icon-btn like ' + cls + (on ? ' on' : ''),
      type: 'button',
      'aria-pressed': on ? 'true' : 'false',
      'aria-label': t(on ? 'a.unlike' : 'a.like'),
      dataset: { like: keyOf(it) },
      onclick: (e) => {
        e.stopPropagation();
        const now = toggleLike(it);
        btn.classList.add('pop');
        setTimeout(() => btn.classList.remove('pop'), 350);
        toast(t(now ? 'toast.liked' : 'toast.unliked'), { icon: now ? 'heartFill' : 'heart', duration: 1500 });
      },
    },
    icon(on ? 'heartFill' : 'heart'),
  );
  return btn;
}

// Keep every heart on screen in step with the library.
bus.on('likes', () => {
  document.querySelectorAll('[data-like]').forEach((btn) => {
    const k = btn.dataset.like;
    const it = { type: k.slice(0, k.indexOf(':')), id: k.slice(k.indexOf(':') + 1) };
    const on = isLiked(it);
    if (btn.classList.contains('on') === on) return;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.replaceChildren(icon(on ? 'heartFill' : 'heart'));
  });
});

const explicit = (it) => (it.explicit ? h('span', { class: 'explicit', title: t('a.explicit'), text: 'E' }) : null);

/** Square card (round for artists) for shelves and grids. */
export function card(it, { onOpen, onMenu, sub, size } = {}) {
  const subText =
    sub != null
      ? sub
      : it.type === 'album'
        ? [it.year, it.artist].filter(Boolean).join(' · ')
        : it.type === 'artist'
          ? t('kind.artist')
          : it.artist;
  const el = h(
    'button',
    { class: 'card card-' + it.type + (size ? ' card-' + size : ''), type: 'button', onclick: () => onOpen(it) },
    h('div', { class: 'card-art' }, cover(it, 'lg'), it.type === 'radio' ? h('span', { class: 'badge-live' }, h('i'), t('p.live')) : null),
    h('span', { class: 'card-title' }, h('span', { text: it.title }), explicit(it)),
    subText ? h('span', { class: 'card-sub', text: subText }) : null,
  );
  if (onMenu) onLongPress(el, () => onMenu(it));
  return el;
}

/** Large card for featured playlists and charts, with a coloured caption. */
export function feature(it, { onOpen, label }) {
  const h1 = hue(it.title || '');
  return h(
    'button',
    { class: 'feature', type: 'button', style: { '--h': String(h1) }, onclick: () => onOpen(it) },
    cover(it, 'lg'),
    h('span', { class: 'feature-text' }, label ? h('span', { class: 'feature-label', text: label }) : null, h('strong', { text: it.title }), it.artist ? h('span', { class: 'feature-sub', text: it.artist }) : null),
  );
}

/** Animated bars shown on the item being played. */
export const nowBars = () => h('span', { class: 'now-bars', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));

/** List row: rank or artwork, title, subtitle, heart and "more". */
export function row(it, { onOpen, onMenu, sub, rank, active, noArt } = {}) {
  const pos = it.type === 'episode' ? getPosition(it) : null;
  const meta = [];
  if (it.type === 'episode') {
    if (it.date) meta.push(new Date(it.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
    if (it.duration) meta.push(fmtTime(it.duration));
  }
  const el = h(
    'div',
    { class: 'row-item' + (active ? ' active' : '') + (rank ? ' ranked' : ''), role: 'button', tabindex: '0', dataset: { key: keyOf(it) }, onclick: () => onOpen(it) },
    rank != null ? h('span', { class: 'row-rank', text: String(rank) }) : null,
    noArt ? null : h('div', { class: 'row-art' }, cover(it, 'sm'), nowBars()),
    h(
      'div',
      { class: 'row-main' },
      h('div', { class: 'row-title' }, h('span', { text: it.title }), noArt ? nowBars() : null),
      h(
        'div',
        { class: 'row-sub' },
        explicit(it),
        it.type === 'radio' ? h('i', { class: 'dot-live' }) : null,
        h('span', { text: sub != null ? sub : [it.artist, ...meta].filter(Boolean).join(' · ') }),
      ),
      pos && pos.dur ? h('div', { class: 'row-progress' }, h('i', { style: { width: Math.round((pos.pos / pos.dur) * 100) + '%' } })) : null,
    ),
    it.type === 'track' || it.type === 'radio' || it.type === 'episode' ? likeButton(it, 'ghost') : null,
    onMenu ? h('button', { class: 'icon-btn ghost row-more', type: 'button', 'aria-label': t('a.more'), onclick: (e) => (e.stopPropagation(), onMenu(it)) }, icon('more')) : null,
  );
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(it);
    }
  });
  if (onMenu) onLongPress(el, () => onMenu(it));
  return el;
}

/** Colourful tile for a genre or category, optionally with a picture. */
export function tile(label, hueValue, onClick, iconName, picture) {
  return h(
    'button',
    { class: 'tile-genre', type: 'button', style: { '--h': String(hueValue), '--h2': String((hueValue + 40) % 360) }, onclick: onClick },
    h('span', { class: 'tile-label', text: label }),
    picture ? h('img', { class: 'tile-pic', alt: '', src: safeUrl(picture), loading: 'lazy', referrerpolicy: 'no-referrer' }) : iconName ? icon(iconName, 'tile-icon') : null,
  );
}

export function section(title, content, { onMore, cls = '', sub } = {}) {
  return h(
    'section',
    { class: 'sec ' + cls },
    h(
      'div',
      { class: 'sec-head' },
      h('div', { class: 'sec-titles' }, sub ? h('span', { class: 'sec-kicker', text: sub }) : null, h('h2', { text: title })),
      onMore ? h('button', { class: 'sec-more', type: 'button', onclick: onMore }, t('a.seeAll')) : null,
    ),
    content,
  );
}

export const shelf = (nodes, cls = '') => h('div', { class: 'shelf ' + cls }, nodes);
