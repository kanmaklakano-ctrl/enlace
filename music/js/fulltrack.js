// Finding the official YouTube video of a catalogue song, so that it plays in
// full inside the app. A song is looked up once, then remembered on the
// device. In order:
//  1. what this device found before;
//  2. the ready-made list shipped with the app (charts and new releases);
//  3. the listener's own YouTube key, if they added one (free, from Google;
//     the most reliable way to search, 100 new songs a day);
//  4. without a key, public YouTube search servers (Invidious).
// Candidates are ranked by title, artist, official channel and length.

import { kv } from './store.js';
import { settings } from './library.js';
import { rank, scoreCandidate, queryOf } from './match.js';

const CACHE_KEY = 'ytmap';
const KEEP = 60 * 864e5; // 60 days
const MAX_CACHED = 1500;
let cache = kv.get(CACHE_KEY, {});
let saveTimer = 0;

const save = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const keys = Object.keys(cache);
    if (keys.length > MAX_CACHED) {
      keys.sort((a, b) => cache[a].at - cache[b].at);
      for (const k of keys.slice(0, keys.length - MAX_CACHED + 200)) delete cache[k];
    }
    kv.set(CACHE_KEY, cache);
  }, 800);
};

const deezerId = (it) => String(it.id || '').replace(/^dz/, '');

/* -------------------------------------------------------------- network */

// Google checks where a key is used from (the "Websites" restriction of
// the key): those requests say which site they come from, others do not.
const isGoogle = (url) => url.startsWith('https://www.googleapis.com/');

async function getJson(url, ms = 7000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, referrerPolicy: isGoogle(url) ? 'strict-origin-when-cross-origin' : 'no-referrer', credentials: 'omit' });
    if (!r.ok) {
      const e = new Error('http ' + r.status);
      e.status = r.status;
      try {
        e.body = await r.json();
      } catch { /* not json */ }
      throw e;
    }
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

const decode = (s) => {
  const el = document.createElement('textarea');
  el.innerHTML = String(s || '');
  return el.value;
};

const isoSeconds = (iso) => {
  const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || '');
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0;
};

/* ----------------------------------------------------- ready-made list */

let bundled = null;
function bundledMap() {
  if (!bundled) {
    bundled = getJson(new URL('data/ytmap.json', document.baseURI).href, 10000)
      .then((d) => (d && d.map) || {})
      .catch(() => {
        bundled = null;
        return {};
      });
  }
  return bundled;
}

/* -------------------------------------------- the listener's YouTube key */

const keyState = { bad: '' }; // '' | 'invalid' | 'quota'

async function viaKey(q, key) {
  const base = 'https://www.googleapis.com/youtube/v3/';
  let found;
  try {
    found = await getJson(base + 'search?' + new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '8', q, key }), 9000);
  } catch (e) {
    const reason = errorReason(e);
    if (/quota|limit/i.test(reason)) keyState.bad = 'quota';
    else if (e.status === 400 || e.status === 403) keyState.bad = 'invalid';
    throw e;
  }
  keyState.bad = '';
  const items = (found.items || []).filter((x) => x.id && x.id.videoId);
  if (!items.length) return [];
  const lengths = {};
  try {
    const d = await getJson(base + 'videos?' + new URLSearchParams({ part: 'contentDetails', id: items.map((x) => x.id.videoId).join(','), key }), 9000);
    for (const v of d.items || []) lengths[v.id] = isoSeconds(v.contentDetails && v.contentDetails.duration);
  } catch { /* lengths help the ranking but are not needed */ }
  return items.map((x) => ({ id: x.id.videoId, title: decode(x.snippet.title), channel: decode(x.snippet.channelTitle), seconds: lengths[x.id.videoId] || 0 }));
}

const errorReason = (e) => {
  const err = e && e.body && e.body.error;
  return (err && ((err.errors && err.errors[0] && err.errors[0].reason) || err.status || err.message)) || '';
};

/** Check a YouTube key before saving it: { ok } or { ok: false, reason }. */
export async function checkKey(key) {
  try {
    await getJson('https://www.googleapis.com/youtube/v3/videos?' + new URLSearchParams({ part: 'id', id: 'jNQXAC9IVRw', key }), 9000);
    keyState.bad = '';
    return { ok: true };
  } catch (e) {
    const reason = errorReason(e);
    return { ok: false, reason: e.name === 'AbortError' ? 'timeout' : /quota/i.test(reason) ? 'quota' : e.status ? 'invalid' : 'network' };
  }
}

export const keyProblem = () => keyState.bad;

/* ------------------------------------------------- public search servers */

const LIST = 'https://api.invidious.io/instances.json?sort_by=health';
const KNOWN = ['https://yt.chocolatemoo53.com'];
let servers = null;
let best = kv.get('ytsrv', '');

async function serverList() {
  if (servers) return servers;
  const saved = kv.get('ytsrv-list', null);
  if (saved && Date.now() - saved.at < 864e5 && saved.list.length) return (servers = saved.list);
  let list = [];
  try {
    const all = await getJson(LIST, 6000);
    // Only servers that accept searches from other sites (CORS) are usable.
    list = all.filter(([, i]) => i && i.type === 'https' && i.api === true && i.cors === true && i.uri).map(([, i]) => i.uri.replace(/\/$/, ''));
  } catch {
    list = [];
  }
  list = [...new Set([...list, ...KNOWN])].slice(0, 6);
  kv.set('ytsrv-list', { at: Date.now(), list });
  return (servers = list);
}

async function viaPublic(q) {
  const list = await serverList();
  const order = best ? [best, ...list.filter((x) => x !== best)] : list;
  let lastError = null;
  for (const base of order.slice(0, 3)) {
    try {
      const r = await getJson(base + '/api/v1/search?' + new URLSearchParams({ q, type: 'video', fields: 'title,videoId,author,lengthSeconds' }), 8000);
      const found = (Array.isArray(r) ? r : []).filter((x) => x.videoId).map((x) => ({ id: x.videoId, title: x.title, channel: x.author, seconds: x.lengthSeconds }));
      if (found.length) {
        if (best !== base) kv.set('ytsrv', (best = base));
        return found;
      }
    } catch (e) {
      lastError = e;
    }
  }
  if (lastError) throw lastError;
  return [];
}

async function search(q) {
  const key = (settings.ytKey || '').trim();
  if (key && keyState.bad !== 'invalid') {
    try {
      return { list: await viaKey(q, key), how: 'key' };
    } catch { /* the public servers may still answer */ }
  }
  return { list: await viaPublic(q), how: 'public' };
}

/* ---------------------------------------------------------------- public */

const pending = new Map();
let lastMiss = '';

/**
 * Up to three YouTube videos for a song, best first: [{ id, title?, channel? }].
 * An empty list means nothing trustworthy was found.
 */
export function findVideos(it) {
  const k = deezerId(it);
  const hit = cache[k];
  if (hit && Date.now() - hit.at < KEEP && (hit.v.length || Date.now() - hit.at < 6 * 3600e3)) return Promise.resolve(hit.v);
  if (pending.has(k)) return pending.get(k);
  const job = (async () => {
    const ready = (await bundledMap())[k];
    let v = ready && ready.length ? ready.map((id) => ({ id })) : [];
    if (!v.length) {
      try {
        const { list } = await search(queryOf(it));
        v = rank(list, it).map((c) => ({ id: c.id, title: c.title, channel: c.channel }));
        lastMiss = v.length ? '' : 'nomatch';
      } catch {
        lastMiss = 'offline';
        return []; // not remembered: the search itself failed
      }
    }
    // A miss is remembered for a few hours only.
    cache[k] = { v, at: Date.now() };
    save();
    return v;
  })().finally(() => pending.delete(k));
  pending.set(k, job);
  return job;
}

/** Why the last lookup found nothing: 'nomatch' | 'offline' | ''. */
export const missReason = () => lastMiss;

/** Forget a video that would not play, so that the next one is tried. */
export function dropVideo(it, videoId) {
  const k = deezerId(it);
  if (cache[k]) cache[k] = { v: cache[k].v.filter((x) => x.id !== videoId), at: cache[k].at };
  else cache[k] = { v: [], at: Date.now() - KEEP + 6 * 3600e3 };
  save();
}

/** Put the listener's own pick first (from "Not the right video?"). */
export function preferVideo(it, video) {
  const k = deezerId(it);
  const rest = ((cache[k] && cache[k].v) || []).filter((x) => x.id !== video.id);
  cache[k] = { v: [{ id: video.id, title: video.title, channel: video.channel, mine: true }, ...rest].slice(0, 3), at: Date.now() };
  save();
}

/** Several videos for the listener to choose from, best first. */
export async function searchVideos(it) {
  const { list } = await search(queryOf(it));
  const seen = new Set();
  return list
    .filter((c) => /^[\w-]{11}$/.test(c.id) && !seen.has(c.id) && seen.add(c.id))
    .map((c) => ({ ...c, score: scoreCandidate(c, it) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}

/** Forget every video found (after the key changes, for instance). */
export function clearFound() {
  cache = {};
  kv.remove(CACHE_KEY);
}
