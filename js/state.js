// Shared application state and a tiny event bus.

import { kv } from './store.js';

export const APP_VERSION = '1.2.0';
export const APP_NAME = 'Flux TV';

const DEFAULT_SETTINGS = {
  lang: 'auto',
  liveView: 'list', // 'list' | 'grid'
  liveFormat: 'auto', // 'auto' | 'hls' | 'ts'
  extPlayer: 'vlc', // 'vlc' | 'infuse' | 'nplayer'
  proxy: '',
  proxyStreams: false,
  autoRefresh: true,
  autoNext: true,
  resume: true,
};

export const state = {
  settings: { ...DEFAULT_SETTINGS, ...kv.get('settings', {}) },
  /** Source configurations (playlists, Xtream accounts, own channels). */
  sources: kv.get('sources', []),
  /** Merged catalogue of every enabled source. */
  catalog: { live: [], vod: [], series: [], cats: { live: [], vod: [], series: [] } },
  /** key -> snapshot */
  favs: new Map((kv.get('favs', []) || []).map((f) => [f.key, f])),
  recents: kv.get('recents', []),
  /** key -> { pos, dur, at } for films and episodes */
  progress: kv.get('progress', {}),
  ready: false,
};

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

export function saveSettings(patch) {
  Object.assign(state.settings, patch);
  kv.set('settings', state.settings);
  bus.emit('settings', patch);
}

export function saveSources() {
  kv.set('sources', state.sources);
}

export function saveFavs() {
  kv.set('favs', Array.from(state.favs.values()));
}

export function saveRecents() {
  kv.set('recents', state.recents);
}

let progressTimer = 0;
export function saveProgressSoon() {
  if (progressTimer) return;
  progressTimer = setTimeout(() => {
    progressTimer = 0;
    kv.set('progress', state.progress);
  }, 1500);
}

export function saveProgressNow() {
  clearTimeout(progressTimer);
  progressTimer = 0;
  kv.set('progress', state.progress);
}

export function getSource(id) {
  return state.sources.find((s) => s.id === id) || null;
}
