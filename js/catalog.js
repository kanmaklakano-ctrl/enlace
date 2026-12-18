// Sources and the merged catalogue built from them, plus favourites,
// history and playback positions.

import { state, bus, saveSources, saveFavs, saveRecents, saveProgressSoon, getSource } from './state.js';
import { content as db } from './store.js';
import { parseM3U, isHlsManifest, looksLikeM3U, countItems, classify, STREAM_SCHEME } from './m3u.js';
import { Xtream, connectXtream, normalizeServer, parseXtreamUrl } from './xtream.js';
import { NetError, smartFetch } from './net.js';
import { uid, norm, isHttpUrl } from './util.js';
import { demoContent } from './demo.js';
import { t, getLang } from './i18n.js';
import { FREE_ID, PACKS, packOf, cleanFreeContent } from './free.js';
import { pageIsHttps } from './net.js';

export const KINDS = ['live', 'vod', 'series'];
const DAY = 24 * 3600 * 1000;

/** sid -> content, kept so that sources can be toggled without re-reading storage. */
const contents = new Map();
const clients = new Map();
let groupCache = {};
let keyIndex = {};
let catIndex = new Map();

const emptyContent = () => ({ live: [], vod: [], series: [], cats: { live: [], vod: [], series: [] } });

/** quiet: the catalogue is being refreshed in the background (do not redraw the screen in use). */
export const flags = { quiet: false };

/* ---------------------------------------------------------------- catalogue */

export function rebuild() {
  const cat = { live: [], vod: [], series: [], cats: { live: [], vod: [], series: [] } };
  catIndex = new Map();
  // The user's own channels first, then their subscriptions, then the free bouquets in a fixed order.
  const rankOf = (src) => {
    if (src.type === 'custom') return 0;
    if (src.free) return 100 + Math.max(0, PACKS.findIndex((p) => p.id === src.id));
    if (src.type === 'demo') return 1000;
    return 10;
  };
  const ordered = [...state.sources].sort((a, b) => rankOf(a) - rankOf(b));
  for (const src of ordered) {
    if (src.enabled === false) continue;
    const c = contents.get(src.id);
    if (!c) continue;
    for (const kind of KINDS) {
      const items = c[kind] || [];
      if (!items.length) continue;
      const declared = (c.cats && c.cats[kind]) || [];
      const known = new Set(declared.map((x) => x.id));
      const counts = new Map();
      const prefix = src.id + ':' + kind + ':';
      const list = cat[kind];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        let cid = it.cid || '';
        if (cid && !known.has(cid)) cid = '';
        it.sid = src.id;
        it.kind = kind;
        it.key = prefix + it.id;
        it.cat = prefix + cid;
        counts.set(cid, (counts.get(cid) || 0) + 1);
        list.push(it);
      }
      const pushCat = (id, name) => {
        const count = counts.get(id);
        if (!count) return;
        const rec = { key: prefix + id, sid: src.id, kind, id, name, count };
        cat.cats[kind].push(rec);
        catIndex.set(rec.key, rec);
      };
      for (const d of declared) if (d.id !== '') pushCat(d.id, d.name);
      pushCat('', '');
    }
  }
  state.catalog = cat;
  groupCache = {};
  keyIndex = {};
  refreshSnapshots();
  bus.emit('catalog', { quiet: flags.quiet });
}

function groups(kind) {
  if (!groupCache[kind]) {
    const m = new Map();
    for (const it of state.catalog[kind]) {
      let arr = m.get(it.cat);
      if (!arr) m.set(it.cat, (arr = []));
      arr.push(it);
    }
    groupCache[kind] = m;
  }
  return groupCache[kind];
}

export const itemsOf = (kind, catKey) => groups(kind).get(catKey) || [];
export const catOf = (catKey) => catIndex.get(catKey) || null;
export const catName = (it) => {
  const c = it && it.cat ? catIndex.get(it.cat) : null;
  return c ? c.name || t('cat.other') : (it && it.catName) || '';
};
export const hasContent = () => KINDS.some((k) => state.catalog[k].length > 0);

function index(kind) {
  if (!keyIndex[kind]) {
    const m = new Map();
    for (const it of state.catalog[kind]) m.set(it.key, it);
    keyIndex[kind] = m;
  }
  return keyIndex[kind];
}

/** The live catalogue item behind a snapshot, or the snapshot itself when it is gone. */
export function resolve(snap) {
  if (!snap || !snap.key) return snap;
  return (KINDS.includes(snap.kind) && index(snap.kind).get(snap.key)) || snap;
}

export function search(kind, query, limit = 60) {
  const tokens = norm(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const starts = [];
  const rest = [];
  const cap = limit * 6;
  const list = state.catalog[kind];
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    const n = it._n || (it._n = norm(it.name));
    let ok = true;
    for (let k = 0; k < tokens.length; k++) {
      if (!n.includes(tokens[k])) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    (n.startsWith(tokens[0]) ? starts : rest).push(it);
    if (starts.length + rest.length >= cap) break;
  }
  return starts.concat(rest).slice(0, limit);
}

/* --------------------------------------------------- favourites and history */

export function snapshot(it) {
  const s = { key: it.key, sid: it.sid, kind: it.kind, id: it.id, name: it.name, logo: it.logo || '' };
  if (it.url) s.url = it.url;
  if (it.ext) s.ext = it.ext;
  const c = catName(it);
  if (c) s.catName = c;
  return s;
}

export const isFav = (key) => state.favs.has(key);

export function toggleFav(it) {
  if (state.favs.has(it.key)) state.favs.delete(it.key);
  else state.favs.set(it.key, { ...snapshot(it), at: Date.now() });
  saveFavs();
  bus.emit('favs', it.key);
  return state.favs.has(it.key);
}

export function favList(kind) {
  return Array.from(state.favs.values())
    .filter((f) => !kind || f.kind === kind)
    .sort((a, b) => b.at - a.at)
    .map(resolve);
}

export function pushRecent(it, ep) {
  const snap = { ...snapshot(it), at: Date.now() };
  if (ep) snap.ep = { id: ep.id, s: ep.s, e: ep.e, name: ep.name || '', ext: ep.ext || '', url: ep.url || '' };
  state.recents = [snap, ...state.recents.filter((r) => r.key !== it.key)].slice(0, 40);
  saveRecents();
  bus.emit('recents');
}

export function removeRecent(key) {
  state.recents = state.recents.filter((r) => r.key !== key);
  saveRecents();
  bus.emit('recents');
}

export function clearRecents() {
  state.recents = [];
  saveRecents();
  bus.emit('recents');
}

export const progressKey = (it, ep) => (ep ? it.key + '#' + ep.id : it.key);

export function setProgress(key, pos, dur) {
  if (!key || !isFinite(dur) || dur <= 0) return;
  state.progress[key] = { pos: Math.floor(pos), dur: Math.floor(dur), at: Date.now() };
  const keys = Object.keys(state.progress);
  if (keys.length > 500) {
    keys.sort((a, b) => state.progress[a].at - state.progress[b].at);
    for (const k of keys.slice(0, keys.length - 400)) delete state.progress[k];
  }
  saveProgressSoon();
}

export const getProgress = (key) => state.progress[key] || null;

/** Fraction watched (0..1), or 0 when unknown. */
export function watched(key) {
  const p = state.progress[key];
  return p && p.dur > 0 ? Math.min(1, p.pos / p.dur) : 0;
}

/** Keep favourite and history snapshots in step with the catalogue (renamed channels, new logos). */
function refreshSnapshots() {
  let favsChanged = false;
  for (const [key, f] of state.favs) {
    const it = KINDS.includes(f.kind) ? index(f.kind).get(key) : null;
    if (it && (it.name !== f.name || (it.logo || '') !== f.logo)) {
      state.favs.set(key, { ...f, ...snapshot(it) });
      favsChanged = true;
    }
  }
  if (favsChanged) saveFavs();
}

/* ------------------------------------------------------------------ sources */

export function clientFor(src) {
  if (!src || src.type !== 'xtream') return null;
  let c = clients.get(src.id);
  if (!c) {
    c = new Xtream({
      base: src.base || src.server,
      username: src.username,
      password: src.password,
      proxy: src.proxied ? state.settings.proxy : '',
    });
    clients.set(src.id, c);
  }
  return c;
}

export function resetClients() {
  clients.clear();
}

export function sourceLabel(src) {
  if (!src) return '';
  if (src.name) return src.name;
  if (src.type === 'custom') return t('source.mine');
  if (src.type === 'demo') return t('source.demo');
  if (src.free) return t((packOf(src.id) || PACKS[0]).label);
  return t('source.untitled');
}

function hostLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

async function commit(src, content) {
  src.counts = countItems(content);
  src.updatedAt = Date.now();
  const i = state.sources.findIndex((s) => s.id === src.id);
  if (i >= 0) state.sources[i] = { ...state.sources[i], ...src };
  else if (src.type === 'custom') state.sources.unshift(src);
  else state.sources.push(src);
  saveSources();
  // Stored before the items are decorated with runtime fields.
  const persisted = await db.put(src.id, content);
  contents.set(src.id, content);
  clients.delete(src.id);
  rebuild();
  bus.emit('sources');
  return persisted;
}

/** Load every source from storage. Returns the ids whose content is missing. */
export async function loadAll() {
  const missing = [];
  await Promise.all(
    state.sources.map(async (src) => {
      let c = await db.get(src.id);
      if (!c && src.type === 'demo') c = demoContent(t);
      if (c) contents.set(src.id, c);
      else if (src.type === 'xtream' || src.type === 'm3u') missing.push(src.id);
      else contents.set(src.id, emptyContent());
    }),
  );
  rebuild();
  return missing;
}

export async function addXtream({ name, server, username, password }, { onProgress, signal, id } = {}) {
  const normalized = normalizeServer(server);
  username = String(username || '').trim();
  password = String(password || '').trim();
  if (!normalized || !username || !password) throw new NetError('input');
  const res = await connectXtream({ server: normalized, username, password }, { proxy: state.settings.proxy, signal });
  if (onProgress) onProgress('connected', res.info);
  const content = await res.client.loadAll(onProgress, { signal, timeout: 60000 });
  const previous = id && contents.get(id);
  if (previous && content.failed) {
    for (const kind of content.failed) {
      content[kind] = previous[kind] || [];
      content.cats[kind] = (previous.cats && previous.cats[kind]) || [];
    }
  }
  delete content.failed;
  if (!countItems(content).live && !countItems(content).vod && !countItems(content).series) throw new NetError('empty');
  if (onProgress) onProgress('saving');
  if (id && !getSource(id)) throw new NetError('aborted');
  const existing =
    (id && getSource(id)) ||
    state.sources.find((s) => s.type === 'xtream' && s.server === normalized && s.username === username);
  const src = {
    id: existing ? existing.id : uid(),
    type: 'xtream',
    name: (existing && id ? existing.name : (name || '').trim()) || (existing && existing.name) || hostLabel(normalized),
    enabled: existing ? existing.enabled !== false : true,
    addedAt: existing ? existing.addedAt : Date.now(),
    server: normalized,
    base: res.base,
    proxied: res.proxied,
    username,
    password,
    info: res.info,
  };
  await commit(src, content);
  return { source: getSource(src.id), counts: src.counts };
}

async function downloadPlaylist(url, { onProgress, signal }) {
  if (onProgress) onProgress('download');
  const res = await smartFetch(url, {
    proxy: state.settings.proxy,
    signal,
    timeout: 30000,
    accept: looksLikeM3U,
    onProgress: (n) => onProgress && onProgress('bytes', n),
  });
  return res.text;
}

function parsePlaylist(text) {
  if (!looksLikeM3U(text)) throw new NetError('parse');
  const content = parseM3U(text);
  const c = countItems(content);
  if (!c.live && !c.vod && !c.series) throw new NetError('empty');
  return content;
}

export async function addM3uUrl({ name, url }, { onProgress, signal, id, free } = {}) {
  url = String(url || '').trim();
  if (!isHttpUrl(url)) throw new NetError('input');

  // A provider link (get.php?username=…) gives a richer catalogue through the Xtream API.
  const xt = parseXtreamUrl(url);
  if (xt && !id && !free) {
    try {
      return await addXtream({ name, ...xt }, { onProgress, signal });
    } catch (e) {
      if (e.kind === 'auth' || e.kind === 'aborted') throw e;
    }
  }

  const text = await downloadPlaylist(url, { onProgress, signal });
  if (isHlsManifest(text) && !free) {
    // The link is a single stream, not a list of channels.
    const item = await saveCustomChannel({ name: (name || '').trim() || hostLabel(url), url });
    return { single: true, item, source: getSource('custom'), counts: { live: 1, vod: 0, series: 0 } };
  }
  if (onProgress) onProgress('parsing');
  let content = parsePlaylist(text);
  if (free) {
    content = cleanFreeContent(content, { lang: getLang(), https: pageIsHttps(), pack: packOf(id) });
    if (!content.live.length) throw new NetError('empty');
  }
  if (onProgress) onProgress('saving');
  if (id && !getSource(id) && !free) throw new NetError('aborted');
  const existing = (id && getSource(id)) || state.sources.find((s) => s.type === 'm3u' && s.url === url);
  const src = {
    id: existing ? existing.id : uid(),
    type: 'm3u',
    name: (existing && id ? existing.name : (name || '').trim()) || (existing && existing.name) || hostLabel(url),
    enabled: existing ? existing.enabled !== false : true,
    addedAt: existing ? existing.addedAt : Date.now(),
    url,
  };
  if (free) {
    src.id = id;
    src.free = true;
    src.name = (existing && existing.name) || '';
  }
  await commit(src, content);
  return { source: getSource(src.id), counts: src.counts };
}

/** Add (or refresh) one bouquet of free, legal live channels. */
export function addFreePack(packId, opts = {}) {
  const pack = packOf(packId);
  if (!pack) return Promise.reject(new NetError('input'));
  return addM3uUrl({ url: pack.url }, { ...opts, id: pack.id, free: true });
}

/**
 * Add every bouquet not yet offered (removing one later is respected).
 * Resolves with the total counts of what was added.
 */
export async function addFreeChannels({ only } = {}) {
  const ids = only || PACKS.map((p) => p.id);
  const results = await Promise.all(ids.map((id) => addFreePack(id).catch(() => null)));
  const counts = { live: 0, vod: 0, series: 0 };
  for (const r of results) if (r) counts.live += r.counts.live;
  if (!counts.live) throw new NetError('empty');
  return { counts, added: results.filter(Boolean).length };
}
export { FREE_ID };

export async function addM3uText({ name, text, fileName }) {
  const content = parsePlaylist(text);
  const src = {
    id: uid(),
    type: 'file',
    name: (name || '').trim() || String(fileName || '').replace(/\.(m3u8?|txt)$/i, '') || t('source.file'),
    enabled: true,
    addedAt: Date.now(),
    fileName: fileName || '',
  };
  await commit(src, content);
  return { source: getSource(src.id), counts: src.counts };
}

export async function addDemo() {
  const src = { id: 'demo', type: 'demo', name: '', enabled: true, addedAt: Date.now() };
  await commit(src, demoContent(t));
  return { source: getSource('demo'), counts: getSource('demo').counts };
}

const cleanCustom = (it) => ({ id: it.id, name: it.name, logo: it.logo || '', cid: it.cid || '', url: it.url });

/** Add or update one of the user's own channels (a name and a direct link). */
export async function saveCustomChannel({ id, name, url, logo, group }) {
  name = String(name || '').trim();
  url = String(url || '').trim();
  if (!name || !STREAM_SCHEME.test(url) || /\s/.test(url)) throw new NetError('input');
  const c = contents.get('custom') || (await db.get('custom')) || emptyContent();
  const item = { id: id || uid(), name, logo: String(logo || '').trim(), cid: String(group || '').trim(), url };
  const kind = classify(url) === 'live' ? 'live' : 'vod';
  const next = emptyContent();
  for (const k of ['live', 'vod']) next[k] = (c[k] || []).filter((x) => x.id !== item.id).map(cleanCustom);
  next[kind].push(item);
  for (const k of ['live', 'vod']) {
    const seen = new Set();
    for (const x of next[k]) {
      if (!seen.has(x.cid)) {
        seen.add(x.cid);
        next.cats[k].push({ id: x.cid, name: x.cid });
      }
    }
  }
  const src = getSource('custom') || { id: 'custom', type: 'custom', name: '', enabled: true, addedAt: Date.now() };
  await commit({ ...src, enabled: true }, next);
  return resolve({ key: 'custom:' + kind + ':' + item.id, kind });
}

export async function removeCustomChannel(id) {
  const c = contents.get('custom');
  if (!c) return;
  const next = emptyContent();
  for (const k of ['live', 'vod']) {
    next[k] = (c[k] || []).filter((x) => x.id !== id).map(cleanCustom);
    const seen = new Set();
    for (const x of next[k]) {
      if (!seen.has(x.cid)) {
        seen.add(x.cid);
        next.cats[k].push({ id: x.cid, name: x.cid });
      }
    }
  }
  for (const kind of ['live', 'vod']) dropMarks('custom:' + kind + ':' + id);
  const src = getSource('custom');
  if (src) await commit({ ...src }, next);
}

function dropMarks(key) {
  if (state.favs.delete(key)) saveFavs();
  const before = state.recents.length;
  state.recents = state.recents.filter((r) => r.key !== key);
  if (state.recents.length !== before) saveRecents();
}

export async function refreshSource(id, { onProgress, signal } = {}) {
  const src = getSource(id);
  if (!src) return null;
  if (src.type === 'xtream') {
    return addXtream({ name: src.name, server: src.server, username: src.username, password: src.password }, { onProgress, signal, id });
  }
  if (src.type === 'm3u' && src.free) return addFreePack(src.id, { onProgress, signal });
  if (src.type === 'm3u') return addM3uUrl({ name: src.name, url: src.url }, { onProgress, signal, id });
  if (src.type === 'demo') return addDemo();
  return { source: src, counts: src.counts };
}

export const canRefresh = (src) => !!src && (src.type === 'xtream' || src.type === 'm3u');

export async function removeSource(id) {
  state.sources = state.sources.filter((s) => s.id !== id);
  saveSources();
  contents.delete(id);
  clients.delete(id);
  await db.remove(id);
  const prefix = id + ':';
  let changed = false;
  for (const key of Array.from(state.favs.keys())) {
    if (key.startsWith(prefix)) {
      state.favs.delete(key);
      changed = true;
    }
  }
  if (changed) saveFavs();
  state.recents = state.recents.filter((r) => !r.key.startsWith(prefix));
  saveRecents();
  for (const key of Object.keys(state.progress)) if (key.startsWith(prefix)) delete state.progress[key];
  saveProgressSoon();
  rebuild();
  bus.emit('sources');
  bus.emit('favs');
  bus.emit('recents');
}

export function updateSource(id, patch) {
  const src = getSource(id);
  if (!src) return;
  Object.assign(src, patch);
  saveSources();
  clients.delete(id);
  if ('enabled' in patch) rebuild();
  bus.emit('sources');
}

/** Sources that have not been updated for a day (when automatic refresh is on). */
export function staleSources() {
  if (!state.settings.autoRefresh) return [];
  const now = Date.now();
  return state.sources.filter((s) => canRefresh(s) && s.enabled !== false && now - (s.updatedAt || 0) > DAY).map((s) => s.id);
}
