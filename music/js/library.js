// The listener's own data, kept on the device: liked items, playlists,
// history, episode positions and settings.

import { kv } from './store.js';
import { uid } from './util.js';

const target = new EventTarget();
export const bus = {
  on(type, fn) {
    const wrapped = (e) => fn(e.detail);
    target.addEventListener(type, wrapped);
    return () => target.removeEventListener(type, wrapped);
  },
  emit(type, detail) {
    target.dispatchEvent(new CustomEvent(type, { detail }));
  },
};

const DEFAULTS = { lang: 'auto', country: '', quality: 'auto', crossfade: false, fullTracks: true, ytKey: '' };
export const settings = { ...DEFAULTS, ...kv.get('settings', {}) };
export function saveSettings(patch) {
  Object.assign(settings, patch);
  kv.set('settings', settings);
  bus.emit('settings', patch);
}

/** Only what is needed to show and replay an item (no large descriptions). */
export function snap(it) {
  const s = { type: it.type, id: it.id, title: it.title || '', artist: it.artist || '', art: it.art || '' };
  for (const k of ['src', 'duration', 'live', 'artistId', 'podcastId', 'feed', 'count', 'date', 'country', 'link', 'homepage', 'source', 'preview', 'albumId', 'album', 'explicit', 'at', 'year', 'fans', 'genre', 'version']) {
    if (it[k] != null && it[k] !== '') s[k] = it[k];
  }
  return s;
}

export const keyOf = (it) => it.type + ':' + it.id;

/* ------------------------------------------------------------------ likes */

let likes = kv.get('likes', []);
const likeIndex = new Map(likes.map((x) => [keyOf(x), x]));

export const isLiked = (it) => likeIndex.has(keyOf(it));

export function toggleLike(it) {
  const k = keyOf(it);
  if (likeIndex.has(k)) {
    likeIndex.delete(k);
    likes = likes.filter((x) => keyOf(x) !== k);
  } else {
    const s = { ...snap(it), at: Date.now() };
    likeIndex.set(k, s);
    likes.unshift(s);
  }
  kv.set('likes', likes);
  bus.emit('likes', k);
  return likeIndex.has(k);
}

export const liked = (type) => likes.filter((x) => !type || x.type === type);

/* -------------------------------------------------------------- playlists */

let lists = kv.get('playlists', []);
const saveLists = () => {
  kv.set('playlists', lists);
  bus.emit('playlists');
};

export const myPlaylists = () => lists;
export const getPlaylist = (id) => lists.find((p) => p.id === id) || null;

export function createPlaylist(name, first) {
  const p = { id: uid(), name: String(name || '').trim() || 'Playlist', items: first ? [snap(first)] : [], at: Date.now() };
  lists.unshift(p);
  saveLists();
  return p;
}

export function addToPlaylist(id, it) {
  const p = getPlaylist(id);
  if (!p) return false;
  if (p.items.some((x) => keyOf(x) === keyOf(it))) return false;
  p.items.push(snap(it));
  p.at = Date.now();
  saveLists();
  return true;
}

export function removeFromPlaylist(id, index) {
  const p = getPlaylist(id);
  if (!p) return;
  p.items.splice(index, 1);
  saveLists();
}

export function renamePlaylist(id, name) {
  const p = getPlaylist(id);
  if (!p) return;
  p.name = String(name || '').trim() || p.name;
  saveLists();
}

export function deletePlaylist(id) {
  lists = lists.filter((p) => p.id !== id);
  saveLists();
}

/* ---------------------------------------------------------------- history */

let history = kv.get('history', []);

export function pushHistory(it) {
  const k = keyOf(it);
  history = [{ ...snap(it), at: Date.now() }, ...history.filter((x) => keyOf(x) !== k)].slice(0, 60);
  kv.set('history', history);
  bus.emit('history');
}

export const recent = (type) => history.filter((x) => !type || x.type === type);

export function clearHistory() {
  history = [];
  kv.set('history', history);
  bus.emit('history');
}

/** Shows the listener follows (podcasts liked) and artists liked, newest first. */
export const followed = (type) => liked(type);

/* -------------------------------------------------- episode / track positions */

let positions = kv.get('positions', {});
let posTimer = 0;

export function setPosition(it, pos, dur) {
  if (!it || it.live || !isFinite(dur) || dur < 120) return;
  const k = keyOf(it);
  if (pos > dur - 15) delete positions[k];
  else positions[k] = { pos: Math.floor(pos), dur: Math.floor(dur), at: Date.now() };
  const keys = Object.keys(positions);
  if (keys.length > 300) {
    keys.sort((a, b) => positions[a].at - positions[b].at);
    for (const x of keys.slice(0, keys.length - 250)) delete positions[x];
  }
  clearTimeout(posTimer);
  posTimer = setTimeout(() => kv.set('positions', positions), 1500);
}

export const getPosition = (it) => (it ? positions[keyOf(it)] || null : null);

export function flushPositions() {
  clearTimeout(posTimer);
  kv.set('positions', positions);
}

export function resetAll() {
  kv.clearAll();
}

/* -------------------------------------------------------- recent searches */

let searches = kv.get('searches', []);
export const recentSearches = () => searches;
export function pushSearch(entry) {
  // entry: { q } for a typed query, or an item snapshot that was opened from search.
  const key = entry.q ? 'q:' + entry.q.toLowerCase() : keyOf(entry);
  searches = [{ ...(entry.q ? { q: entry.q } : snap(entry)), key, at: Date.now() }, ...searches.filter((x) => x.key !== key)].slice(0, 15);
  kv.set('searches', searches);
}
export function removeSearch(key) {
  searches = searches.filter((x) => x.key !== key);
  kv.set('searches', searches);
}
export function clearSearches() {
  searches = [];
  kv.set('searches', searches);
}

/** Preferred app for full tracks (youtube | spotify | deezer | apple). */
export const fullApp = () => settings.fullApp || '';
