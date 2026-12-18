// Interface building blocks: overlays (sheets, pages, dialogs) tied to the
// browser history so that the back gesture closes them, toasts, lazily
// rendered lists and the artwork tiles used everywhere.

import { h, tint, initials, safeUrl, setKids } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { isFav, toggleFav, catName, watched } from './catalog.js';
import { bus } from './state.js';

/* --------------------------------------------------------------- overlays */

const stack = [];
let chain = Promise.resolve();
const popWaiters = [];
let layer = null;

export function initOverlays() {
  layer = document.getElementById('overlays');
  try {
    history.replaceState({ flux: 0 }, '');
  } catch { /* history unavailable */ }
  window.addEventListener('popstate', (e) => {
    const depth = (e.state && e.state.flux) || 0;
    // Landed on an entry of an overlay already closed (forward swipe): go back to ours.
    if (depth > stack.length) {
      try {
        history.go(stack.length - depth);
      } catch { /* ignore */ }
      return;
    }
    while (stack.length > depth) stack.pop()._close();
    popWaiters.splice(0).forEach((fn) => fn());
  });
}

/** History operations are serialised: a pending "back" must land before the next push. */
function queue(fn) {
  chain = chain.then(fn, fn);
  return chain;
}

export function registerOverlay(o) {
  queue(() => {
    stack.push(o);
    o._registered = true;
    try {
      history.pushState({ flux: stack.length }, '');
    } catch { /* history unavailable */ }
  });
  return o;
}

/** Close an overlay (and anything above it). Resolves once it is gone. */
export function dismiss(o) {
  return queue(
    () =>
      new Promise((resolve) => {
        const i = stack.indexOf(o);
        if (i === -1) return resolve();
        const n = stack.length - i;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          // Fallback for environments where history traversal is unavailable.
          while (stack.length > i) stack.pop()._close();
          resolve();
        };
        popWaiters.push(finish);
        setTimeout(finish, 700);
        try {
          history.go(-n);
        } catch {
          finish();
        }
      }),
  );
}

export function dismissAll() {
  return stack.length ? dismiss(stack[0]) : Promise.resolve();
}

export const overlayDepth = () => stack.length;
export const topOverlay = () => stack[stack.length - 1] || null;

function iconButton(name, label, onClick, cls = '') {
  return h('button', { class: 'icon-btn ' + cls, type: 'button', 'aria-label': label, title: label, onclick: onClick }, icon(name));
}
export { iconButton };

/**
 * Bottom sheet (default) or full-screen page.
 * Returns { el, body, close(), setTitle() }.
 */
export function openSheet({ title = '', body, cls = '', page = false, onClose, actions } = {}) {
  const api = {};
  const titleEl = h('h2', { class: 'panel-title', text: title });
  const bodyEl = h('div', { class: 'panel-body' }, body);
  const head = h(
    'header',
    { class: 'panel-head' },
    page ? iconButton('chevronLeft', t('a.back'), () => api.close(), 'ghost flip-rtl') : h('span', { class: 'panel-head-spacer' }),
    titleEl,
    h('div', { class: 'panel-head-actions' }, actions, page ? null : iconButton('close', t('a.close'), () => api.close(), 'soft')),
  );
  const panel = h('div', { class: 'panel' }, page ? null : h('div', { class: 'grabber' }), head, bodyEl);
  const openedAt = Date.now();
  const el = h(
    'div',
    { class: 'overlay ' + (page ? 'is-page ' : 'is-sheet ') + cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    // Ignore the tap that opened the sheet if it lands on the backdrop (long press releases).
    h('div', { class: 'backdrop', onclick: () => Date.now() - openedAt > 400 && api.close() }),
    panel,
  );
  el.style.zIndex = String(100 + stack.length * 2 + 2);
  layer.appendChild(el);
  // Two frames so the opening transition runs from the initial state.
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));

  if (!page) enableDragToClose(panel, head, () => api.close());

  Object.assign(api, {
    el,
    panel,
    body: bodyEl,
    closed: false,
    close: () => dismiss(api),
    setTitle(text) {
      titleEl.textContent = text;
    },
    _close() {
      if (api.closed) return;
      api.closed = true;
      el.classList.remove('open');
      el.classList.add('closing');
      setTimeout(() => el.remove(), 320);
      if (onClose) onClose();
    },
  });
  return registerOverlay(api);
}

function enableDragToClose(panel, handle, close) {
  let startY = 0;
  let dy = 0;
  let dragging = false;
  let startT = 0;
  handle.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      dragging = true;
      startY = e.touches[0].clientY;
      startT = Date.now();
      dy = 0;
      panel.style.transition = 'none';
    },
    { passive: true },
  );
  handle.addEventListener(
    'touchmove',
    (e) => {
      if (!dragging) return;
      dy = Math.max(0, e.touches[0].clientY - startY);
      panel.style.transform = `translateY(${dy}px)`;
    },
    { passive: true },
  );
  const end = () => {
    if (!dragging) return;
    dragging = false;
    panel.style.transition = '';
    panel.style.transform = '';
    const fast = dy > 40 && Date.now() - startT < 250;
    if (dy > 120 || fast) close();
  };
  handle.addEventListener('touchend', end);
  handle.addEventListener('touchcancel', end);
}

let gestureHook = null;
/** Called synchronously inside taps that start playback after an animation (keeps sound allowed on iOS). */
export function setGestureHook(fn) {
  gestureHook = fn;
}

/** A sheet listing actions. Each action: { label, icon, hint, danger, checked, now, onSelect }. */
export function openActions({ title = '', subtitle = '', actions = [] }) {
  let sheet;
  const list = h(
    'div',
    { class: 'action-list' },
    actions.filter(Boolean).map((a) =>
      h(
        'button',
        {
          class: 'action' + (a.danger ? ' danger' : ''),
          type: 'button',
          onclick: async () => {
            // "now" actions (copy, open another app) must run inside the tap itself.
            if (a.now && a.onSelect) a.onSelect();
            if (gestureHook && !a.now) gestureHook();
            await sheet.close();
            if (!a.now && a.onSelect) a.onSelect();
          },
        },
        a.icon ? icon(a.icon) : null,
        h('span', { class: 'action-text' }, h('span', { class: 'action-label', text: a.label }), a.hint ? h('span', { class: 'action-hint', text: a.hint }) : null),
        a.checked ? icon('check', 'action-check') : null,
      ),
    ),
  );
  sheet = openSheet({ title, cls: 'is-actions', body: [subtitle ? h('p', { class: 'sheet-sub', text: subtitle }) : null, list] });
  return sheet;
}

/** Modal question. Resolves true when confirmed. */
export function confirmDialog({ title, message, confirm, cancel, danger }) {
  return new Promise((resolve) => {
    let answered = false;
    const api = {};
    const answer = (value) => {
      if (answered) return;
      answered = true;
      resolve(value);
      dismiss(api);
    };
    const el = h(
      'div',
      { class: 'overlay is-alert', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'backdrop', onclick: () => answer(false) }),
      h(
        'div',
        { class: 'alert-box' },
        h('h2', { text: title }),
        message ? h('p', { text: message }) : null,
        h(
          'div',
          { class: 'alert-actions' },
          h('button', { class: 'btn soft', type: 'button', onclick: () => answer(false), text: cancel || t('a.cancel') }),
          h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), type: 'button', onclick: () => answer(true), text: confirm || t('a.ok') }),
        ),
      ),
    );
    el.style.zIndex = String(100 + stack.length * 2 + 2);
    layer.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));
    Object.assign(api, {
      el,
      _close() {
        el.classList.remove('open');
        setTimeout(() => el.remove(), 250);
        if (!answered) {
          answered = true;
          resolve(false);
        }
      },
    });
    registerOverlay(api);
  });
}

/* ------------------------------------------------------------------ toasts */

let toastTimer = 0;
export function toast(message, { icon: ic, action, duration = 3200 } = {}) {
  const host = document.getElementById('toasts');
  host.replaceChildren();
  clearTimeout(toastTimer);
  const el = h(
    'div',
    { class: 'toast', role: 'status' },
    ic ? icon(ic) : null,
    h('span', { class: 'toast-text', text: message }),
    action
      ? h('button', {
          class: 'toast-action',
          type: 'button',
          text: action.label,
          onclick: () => {
            el.remove();
            action.fn();
          },
        })
      : null,
  );
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, duration);
}

/* -------------------------------------------------------------- lazy lists */

/** Render `items` into `container` in batches as the user scrolls. */
export function lazyList(container, items, render, { batch = 40 } = {}) {
  let i = 0;
  let io = null;
  const sentinel = h('div', { class: 'sentinel', 'aria-hidden': 'true' });
  const more = () => {
    const frag = document.createDocumentFragment();
    const end = Math.min(items.length, i + batch);
    for (; i < end; i++) frag.appendChild(render(items[i], i));
    container.insertBefore(frag, sentinel);
    if (i >= items.length) {
      if (io) io.disconnect();
      sentinel.remove();
    } else if (io) {
      // Re-arm: the sentinel may still be inside the margin after this batch.
      io.unobserve(sentinel);
      io.observe(sentinel);
    }
  };
  setKids(container, sentinel);
  more();
  if (i < items.length) {
    // The lists scroll inside their own container, which must be the observer's root
    // for the margin to preload the next rows. It may not be attached yet: wait a frame.
    requestAnimationFrame(() => {
      if (i >= items.length) return;
      const root = container.closest('.view, .panel-body, .p-info, .p-drawer-list');
      io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && more(), { root, rootMargin: '900px 0px' });
      io.observe(sentinel);
    });
  }
  return {
    destroy() {
      if (io) io.disconnect();
    },
  };
}

/* ---------------------------------------------------------------- artwork */

/**
 * Artwork box with a coloured backdrop. Shows the logo/poster when it loads,
 * otherwise the initials (channels) or the title (posters).
 */
export function art(item, { poster = false, cls = '' } = {}) {
  const name = item.name || '';
  const box = h('div', { class: 'art ' + (poster ? 'art-poster ' : 'art-logo ') + cls, style: tint(name) });
  box.appendChild(h('span', { class: 'art-fallback', text: poster ? name : initials(name) }));
  const src = safeUrl(item.logo);
  if (src) {
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false' });
    img.addEventListener('load', () => box.classList.add('has-img'), { once: true });
    img.addEventListener('error', () => img.remove(), { once: true });
    img.src = src;
    box.appendChild(img);
  }
  return box;
}

export function progressBar(fraction) {
  if (!fraction || fraction < 0.01) return null;
  return h('div', { class: 'pbar' }, h('i', { style: { width: Math.round(Math.min(1, fraction) * 100) + '%' } }));
}

/* ------------------------------------------------------------- favourites */

export function favButton(item, cls = '') {
  const on = isFav(item.key);
  const btn = h(
    'button',
    {
      class: 'icon-btn fav ' + cls + (on ? ' on' : ''),
      type: 'button',
      'aria-pressed': on ? 'true' : 'false',
      'aria-label': t(on ? 'a.unfav' : 'a.fav'),
      dataset: { fav: item.key },
      onclick: (e) => {
        e.stopPropagation();
        const now = toggleFav(item);
        btn.classList.add('pop');
        setTimeout(() => btn.classList.remove('pop'), 350);
        toast(t(now ? 'toast.fav.on' : 'toast.fav.off'), { icon: now ? 'starFill' : 'star', duration: 1600 });
      },
    },
    icon(on ? 'starFill' : 'star'),
  );
  return btn;
}

// Keep every star on screen in step with the favourites list.
bus.on('favs', () => {
  document.querySelectorAll('[data-fav]').forEach((btn) => {
    const on = isFav(btn.dataset.fav);
    if (btn.classList.contains('on') === on) return;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', t(on ? 'a.unfav' : 'a.fav'));
    setKids(btn, icon(on ? 'starFill' : 'star'));
  });
});

/* ------------------------------------------------------------- long press */

/** Long press on touch screens, right click elsewhere. */
export function onLongPress(el, fn) {
  let timer = 0;
  let fired = false;
  let sx = 0;
  let sy = 0;
  const cancel = () => clearTimeout(timer);
  el.addEventListener(
    'touchstart',
    (e) => {
      fired = false;
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      clearTimeout(timer);
      timer = setTimeout(() => {
        fired = true;
        fn();
      }, 480);
    },
    { passive: true },
  );
  el.addEventListener(
    'touchmove',
    (e) => {
      if (Math.abs(e.touches[0].clientX - sx) > 10 || Math.abs(e.touches[0].clientY - sy) > 10) cancel();
    },
    { passive: true },
  );
  el.addEventListener('touchend', cancel);
  el.addEventListener('touchcancel', cancel);
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!fired) fn();
  });
  // Swallow the click that follows a long press.
  el.addEventListener(
    'click',
    (e) => {
      if (fired) {
        fired = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
}

/* -------------------------------------------------------------- item views */

/** 16:9 channel tile for rows and grids. */
export function channelTile(item, { onOpen, onMenu, sub = true } = {}) {
  const el = h(
    'button',
    { class: 'tile', type: 'button', onclick: () => onOpen(item) },
    art(item),
    h('span', { class: 'tile-name', text: item.name }),
    sub ? h('span', { class: 'tile-sub', text: catName(item) }) : null,
  );
  if (onMenu) onLongPress(el, () => onMenu(item));
  return el;
}

/** Channel line for lists: logo, name, category and a favourite star. */
export function channelRow(item, { onOpen, onMenu, sub, active = false } = {}) {
  const el = h(
    'div',
    { class: 'crow' + (active ? ' active' : ''), role: 'button', tabindex: '0', onclick: () => onOpen(item) },
    art(item, { cls: 'sm' }),
    h('div', { class: 'crow-main' }, h('div', { class: 'crow-name', text: item.name }), h('div', { class: 'crow-sub', text: sub != null ? sub : catName(item) })),
    favButton(item, 'ghost'),
  );
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(item);
    }
  });
  if (onMenu) onLongPress(el, () => onMenu(item));
  return el;
}

/** 2:3 poster card for films and series. */
export function posterCard(item, { onOpen, onMenu, progressKey } = {}) {
  const a = art(item, { poster: true });
  const bar = progressBar(progressKey ? watched(progressKey) : watched(item.key));
  if (bar) a.appendChild(bar);
  if (item.rating) a.appendChild(h('span', { class: 'badge-rating' }, icon('starFill'), String(item.rating)));
  const el = h('button', { class: 'poster', type: 'button', onclick: () => onOpen(item) }, a, h('span', { class: 'poster-name', text: item.name }));
  if (onMenu) onLongPress(el, () => onMenu(item));
  return el;
}

export function chip(label, { active = false, onClick, iconName, count } = {}) {
  return h(
    'button',
    { class: 'chip' + (active ? ' active' : ''), type: 'button', onclick: onClick, 'aria-pressed': active ? 'true' : 'false' },
    iconName ? icon(iconName) : null,
    h('span', { text: label }),
    count != null ? h('span', { class: 'chip-count', text: String(count) }) : null,
  );
}

export function emptyState({ iconName = 'tv', title, text, action }) {
  return h(
    'div',
    { class: 'empty' },
    h('div', { class: 'empty-icon' }, icon(iconName)),
    h('h3', { text: title }),
    text ? h('p', { text }) : null,
    action ? h('button', { class: 'btn primary', type: 'button', onclick: action.fn }, action.icon ? icon(action.icon) : null, action.label) : null,
  );
}

export function spinner(cls = '') {
  return h('div', { class: 'spinner ' + cls, role: 'progressbar', 'aria-label': t('a.loading') });
}

/** Grouped settings-style list. rows: [{ icon, label, value, hint, onClick, control, danger }] */
export function group(title, rows, footer) {
  return h(
    'section',
    { class: 'group' },
    title ? h('h3', { class: 'group-title', text: title }) : null,
    h(
      'div',
      { class: 'group-box' },
      rows.filter(Boolean).map((r) => {
        const inner = [
          r.icon ? h('span', { class: 'grow-icon' + (r.tint ? ' tint-' + r.tint : '') }, icon(r.icon)) : null,
          h('span', { class: 'grow-main' }, h('span', { class: 'grow-label', text: r.label }), r.hint ? h('span', { class: 'grow-hint', text: r.hint }) : null),
          r.value != null ? h('span', { class: 'grow-value', text: r.value }) : null,
          r.control || null,
          r.onClick && !r.control ? icon('chevronRight', 'grow-chevron flip-rtl') : null,
        ];
        return r.onClick
          ? h('button', { class: 'grow' + (r.danger ? ' danger' : ''), type: 'button', onclick: r.onClick }, inner)
          : h('div', { class: 'grow' + (r.danger ? ' danger' : '') }, inner);
      }),
    ),
    footer ? h('p', { class: 'group-footer', text: footer }) : null,
  );
}

export function toggle(checked, onChange, label) {
  const input = h('input', { type: 'checkbox', class: 'switch', checked, 'aria-label': label || '' });
  input.addEventListener('change', () => onChange(input.checked));
  return input;
}

export function field({ label, type = 'text', value = '', placeholder = '', id, autocomplete = 'off', inputmode, hint, trailing, ltr }) {
  const input = h('input', {
    class: 'input',
    dir: ltr ? 'ltr' : null,
    type,
    id,
    name: id,
    value,
    placeholder,
    autocomplete,
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    inputmode,
    enterkeyhint: 'next',
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const form = input.form;
    if (!form) return;
    const fields = Array.from(form.querySelectorAll('input.input'));
    const next = fields[fields.indexOf(input) + 1];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  });
  const wrap = h(
    'label',
    { class: 'field', htmlFor: id },
    h('span', { class: 'field-label', text: label }),
    h('span', { class: 'field-box' }, input, trailing || null),
    hint ? h('span', { class: 'field-hint', text: hint }) : null,
  );
  return { wrap, input };
}
