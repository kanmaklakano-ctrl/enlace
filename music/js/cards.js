// Artwork and the item views shared by every screen.

import { h, tint, initials, safeUrl, fmtTime } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { isLiked, toggleLike, bus, keyOf, getPosition } from './library.js';
import { onLongPress, toast } from './ui.js';

const KIND_ICON = { track: 'music', radio: 'radio', episode: 'mic', podcast: 'mic', playlist: 'library', artist: 'user', mylist: 'library', genre: 'wave' };

/** Square artwork with a coloured fallback (initials and an icon) when there is no image. */
export function cover(it, size = 'md') {
  const box = h('div', { class: `cover cover-${size} cover-${it.type}`, style: tint(it.title || it.id || '') });
  box.appendChild(h('span', { class: 'cover-fallback' }, icon(KIND_ICON[it.type] || 'music'), size === 'xs' ? null : h('b', { text: initials(it.title) })));
  const src = safeUrl(it.art);
  if (src) {
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false' });
    img.addEventListener('load', () => box.classList.add('has-img'), { once: true });
    img.addEventListener('error', () => img.remove(), { once: true });
    img.src = src;
    box.appendChild(img);
  }
  return box;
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
    const it = { type: btn.dataset.like.split(':')[0], id: btn.dataset.like.slice(btn.dataset.like.indexOf(':') + 1) };
    const on = isLiked(it);
    if (btn.classList.contains('on') === on) return;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.replaceChildren(icon(on ? 'heartFill' : 'heart'));
  });
});

/** Square card for rows and grids (tracks, playlists, radios, podcasts, artists). */
export function card(it, { onOpen, onMenu, sub } = {}) {
  const el = h(
    'button',
    { class: 'card card-' + it.type, type: 'button', onclick: () => onOpen(it) },
    h('div', { class: 'card-art' }, cover(it, 'lg'), it.type === 'radio' ? h('span', { class: 'badge-live' }, h('i'), t('p.live')) : null, playBadge(it)),
    h('span', { class: 'card-title', text: it.title }),
    h('span', { class: 'card-sub', text: sub != null ? sub : it.artist }),
  );
  if (onMenu) onLongPress(el, () => onMenu(it));
  return el;
}

function playBadge(it) {
  if (it.type !== 'track' && it.type !== 'radio' && it.type !== 'episode') return null;
  return h('span', { class: 'card-play', 'aria-hidden': 'true' }, icon('play'));
}

/** List row: artwork, title, subtitle, heart and "more". */
export function row(it, { onOpen, onMenu, sub, index, active } = {}) {
  const pos = it.type === 'episode' ? getPosition(it) : null;
  const meta = [];
  if (it.type === 'episode') {
    if (it.date) meta.push(new Date(it.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
    if (it.duration) meta.push(fmtTime(it.duration));
  }
  const el = h(
    'div',
    { class: 'row-item' + (active ? ' active' : ''), role: 'button', tabindex: '0', dataset: { key: keyOf(it) }, onclick: () => onOpen(it) },
    index != null ? h('span', { class: 'row-index', text: String(index) }) : null,
    cover(it, 'sm'),
    h(
      'div',
      { class: 'row-main' },
      h('div', { class: 'row-title', text: it.title }),
      h('div', { class: 'row-sub' }, it.type === 'radio' ? h('i', { class: 'dot-live' }) : null, sub != null ? sub : [it.artist, ...meta].filter(Boolean).join(' · ')),
      pos && pos.dur ? h('div', { class: 'row-progress' }, h('i', { style: { width: Math.round((pos.pos / pos.dur) * 100) + '%' } })) : null,
    ),
    it.type !== 'artist' && it.type !== 'genre' ? likeButton(it, 'ghost') : null,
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

/** Colourful tile for a genre or a category. */
export function tile(label, hueValue, onClick, iconName) {
  return h(
    'button',
    { class: 'tile-genre', type: 'button', style: { '--h': String(hueValue), '--h2': String((hueValue + 40) % 360) }, onclick: onClick },
    h('span', { class: 'tile-label', text: label }),
    iconName ? icon(iconName, 'tile-icon') : null,
  );
}

export function section(title, content, { onMore, cls = '' } = {}) {
  return h(
    'section',
    { class: 'sec ' + cls },
    h(
      'div',
      { class: 'sec-head' },
      h('h2', { text: title }),
      onMore ? h('button', { class: 'sec-more', type: 'button', onclick: onMore }, t('a.seeAll'), icon('chevronRight', 'flip-rtl')) : null,
    ),
    content,
  );
}

export const shelf = (nodes) => h('div', { class: 'shelf' }, nodes);
