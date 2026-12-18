// Small DOM and formatting helpers shared by every module.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'selected', 'muted', 'tabIndex', 'htmlFor']);

/**
 * Build a DOM element. Text always goes through text nodes, so playlist
 * content (channel names, categories) can never be interpreted as markup.
 */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const s in v) {
          if (v[s] == null) continue;
          if (s.startsWith('--')) el.style.setProperty(s, v[s]);
          else el.style[s] = v[s];
        }
      } else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (PROPS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  append(el, kids);
  return el;
}

export function append(el, kids) {
  for (const kid of kids) {
    if (kid == null || kid === false || kid === true) continue;
    if (Array.isArray(kid)) append(el, kid);
    else if (kid instanceof Node) el.appendChild(kid);
    else el.appendChild(document.createTextNode(String(kid)));
  }
  return el;
}

/** Replace an element's children, ignoring null/false entries. */
export function setKids(el, ...kids) {
  el.replaceChildren();
  return append(el, kids);
}

export function clear(el) {
  el.replaceChildren();
  return el;
}

export function debounce(fn, ms) {
  let t;
  const wrapped = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  wrapped.cancel = () => clearTimeout(t);
  return wrapped;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** 53-bit string hash (cyrb53), returned in base 36. Stable across sessions. */
export function hash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Deterministic hue (0-359) for a name, used to colour tiles without artwork. */
export function hue(str) {
  let x = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0;
  return x % 360;
}

/** CSS variables for the two-tone backdrop of an item (computed here: no calc() inside colours). */
export function tint(name) {
  const a = hue(name);
  return { '--h': String(a), '--h2': String((a + 40) % 360) };
}

const QUALITY_TAGS = /\b(FHD|UHD|HD|SD|4K|8K|HEVC|H265|H264|RAW|VIP|BACKUP|LOW|MULTI|VOSTFR|VF)\b/gi;

export function initials(name) {
  const cleaned = String(name || '')
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/^[A-Z]{2,3}\s*[:|\-]\s*/, '')
    .replace(QUALITY_TAGS, ' ')
    .replace(/[^\p{L}\p{N}+ ]/gu, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return Array.from(words[0]).slice(0, 2).join('').toUpperCase();
  return (Array.from(words[0])[0] + Array.from(words[1])[0]).toUpperCase();
}

/** Lower-case and strip accents so that "télé" matches "tele". */
export function norm(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  sec = Math.floor(sec);
  const hh = Math.floor(sec / 3600);
  const mm = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  const p = (n) => String(n).padStart(2, '0');
  return hh ? `${hh}:${p(mm)}:${p(ss)}` : `${mm}:${p(ss)}`;
}

export function fmtBytes(n) {
  if (!n) return '0 MB';
  return (n / 1024 / 1024).toFixed(n < 10485760 ? 1 : 0) + ' MB';
}

/** Only http(s) URLs (and inline images) are ever placed in src/href attributes. */
export function safeUrl(u) {
  if (typeof u !== 'string') return '';
  const s = u.trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/\//.test(s)) return 'https:' + s;
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);/i.test(s)) return s;
  return '';
}

export function isHttpUrl(u) {
  return typeof u === 'string' && /^https?:\/\/[^\s/]+/i.test(u.trim());
}

const nav = globalThis.navigator || {};
const ua = nav.userAgent || '';
export const isIOS = /iPad|iPhone|iPod/.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
export const isAndroid = /Android/i.test(ua);
export const isSafari = isIOS || (/Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\/|OPR\/|Android/.test(ua));
export const isStandalone = () =>
  nav.standalone === true ||
  !!(globalThis.matchMedia && globalThis.matchMedia('(display-mode: standalone)').matches);
export const isTouch = 'ontouchstart' in globalThis || nav.maxTouchPoints > 0;

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = h('textarea', { value: text, style: { position: 'fixed', opacity: '0', top: '0' } });
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Run an async mapper over items with limited concurrency. */
export async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return out;
}
