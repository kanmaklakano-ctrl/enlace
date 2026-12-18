// Xtream Codes API client (server + username + password).

import { NetError, fetchText, httpsVariants, isInsecureFromHere, parseJsonLoose, proxied } from './net.js';

const PHP_ENDPOINT = /\/(get|player_api|panel_api|xmltv)\.php$/i;

/** "host:8080/", "http://host:8080/get.php?..." -> "http://host:8080" */
export function normalizeServer(input) {
  let s = String(input || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'http://' + s;
  try {
    const u = new URL(s);
    if (!/^https?:$/.test(u.protocol) || !u.hostname) return '';
    const path = u.pathname.replace(PHP_ENDPOINT, '').replace(/\/+$/, '');
    return u.protocol + '//' + u.host + path;
  } catch {
    return '';
  }
}

/** Recognise a full Xtream link (get.php / player_api.php) and extract the credentials. */
export function parseXtreamUrl(url) {
  try {
    const u = new URL(String(url || '').trim());
    const username = u.searchParams.get('username');
    const password = u.searchParams.get('password');
    if (username && password && PHP_ENDPOINT.test(u.pathname)) {
      return { server: normalizeServer(u.href.split('?')[0]), username, password };
    }
  } catch { /* not a URL */ }
  return null;
}

/** Recognise a stream address of the form host/live/user/pass/123.ts (or host/user/pass/123). */
export function parseXtreamStreamUrl(url) {
  const m = /^(https?:\/\/[^/]+)\/(?:live\/)?([^/]+)\/([^/]+)\/(\d+)(?:\.(ts|m3u8))?(?:[?#].*)?$/i.exec(String(url || ''));
  if (!m) return null;
  if (/^(movie|series|timeshift|hls|play)$/i.test(m[2])) return null;
  return { base: m[1], username: m[2], password: m[3], id: m[4], ext: (m[5] || '').toLowerCase() };
}

function b64(s) {
  if (!s || typeof s !== 'string') return '';
  try {
    const bin = atob(s.replace(/\s+/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return s;
  }
}

const str = (v) => (v == null ? '' : String(v).trim());
const num = (v) => {
  const n = Number(v);
  return isFinite(n) ? n : 0;
};
const asArray = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

function rating10(s) {
  const r5 = num(s.rating_5based);
  if (r5 > 0) return Math.round(r5 * 20) / 10;
  const r = num(s.rating);
  return r > 0 && r <= 10 ? Math.round(r * 10) / 10 : 0;
}

export class Xtream {
  constructor({ base, username, password, proxy }) {
    this.base = String(base || '').replace(/\/+$/, '');
    this.username = username;
    this.password = password;
    this.proxy = proxy || '';
  }

  apiUrl(action, params) {
    let url =
      this.base +
      '/player_api.php?username=' +
      encodeURIComponent(this.username) +
      '&password=' +
      encodeURIComponent(this.password);
    if (action) url += '&action=' + action;
    if (params) for (const k in params) url += '&' + k + '=' + encodeURIComponent(params[k]);
    return url;
  }

  async call(action, params, opts = {}) {
    const url = this.apiUrl(action, params);
    const text = await fetchText(this.proxy ? proxied(url, this.proxy) : url, opts);
    return parseJsonLoose(text);
  }

  /** Check the credentials. Resolves with normalised account information. */
  async auth(opts) {
    const data = await this.call('', null, opts);
    const u = data && data.user_info;
    if (!u || typeof u !== 'object') throw new NetError('parse', 'not an Xtream server');
    if (num(u.auth) === 0 && u.auth !== undefined) throw new NetError('auth', 'bad credentials', { status: 'invalid' });
    const status = str(u.status);
    const info = {
      status,
      exp: num(u.exp_date) * 1000,
      trial: num(u.is_trial) === 1,
      maxCon: num(u.max_connections),
      activeCon: num(u.active_cons),
      formats: asArray(u.allowed_output_formats).map(String),
    };
    if (status && !/^active$/i.test(status)) throw new NetError('auth', 'account ' + status, { status, info });
    return info;
  }

  async loadAll(onProgress, opts = {}) {
    const step = (name) => onProgress && onProgress(name);
    const content = { live: [], vod: [], series: [], cats: { live: [], vod: [], series: [] }, failed: [] };
    const kindOf = (action) => (/vod/.test(action) ? 'vod' : /series/.test(action) ? 'series' : 'live');
    const cats = (arr) =>
      asArray(arr)
        .filter((c) => c && c.category_id != null)
        .map((c) => ({ id: str(c.category_id), name: str(c.category_name) }));
    // Films and series are optional: some subscriptions do not include them.
    const optional = async (action) => {
      try {
        return await this.call(action, null, opts);
      } catch (e) {
        if (e.kind === 'aborted') throw e;
        // Remembered so that a refresh keeps what it had instead of emptying the section.
        const k = kindOf(action);
        if (!content.failed.includes(k)) content.failed.push(k);
        return [];
      }
    };

    step('live');
    content.cats.live = cats(await optional('get_live_categories'));
    const live = asArray(await this.call('get_live_streams', null, opts));
    for (const s of live) {
      if (!s || s.stream_id == null) continue;
      const item = { id: str(s.stream_id), name: str(s.name) || '#' + s.stream_id, logo: str(s.stream_icon), cid: str(s.category_id) };
      if (s.epg_channel_id) item.epg = str(s.epg_channel_id);
      content.live.push(item);
    }

    step('vod');
    content.cats.vod = cats(await optional('get_vod_categories'));
    for (const s of asArray(await optional('get_vod_streams'))) {
      if (!s || s.stream_id == null) continue;
      const item = {
        id: str(s.stream_id),
        name: str(s.name) || '#' + s.stream_id,
        logo: str(s.stream_icon),
        cid: str(s.category_id),
        ext: str(s.container_extension) || 'mp4',
      };
      const r = rating10(s);
      if (r) item.rating = r;
      const added = num(s.added);
      if (added) item.added = added;
      content.vod.push(item);
    }

    step('series');
    content.cats.series = cats(await optional('get_series_categories'));
    for (const s of asArray(await optional('get_series'))) {
      if (!s || s.series_id == null) continue;
      const item = { id: str(s.series_id), name: str(s.name) || '#' + s.series_id, logo: str(s.cover), cid: str(s.category_id) };
      const r = rating10(s);
      if (r) item.rating = r;
      const year = str(s.releaseDate || s.release_date || s.year).slice(0, 4);
      if (/^\d{4}$/.test(year)) item.year = year;
      const added = num(s.last_modified);
      if (added) item.added = added;
      content.series.push(item);
    }
    return content;
  }

  streamBase() {
    return this.base + '/';
  }

  liveUrl(id, ext = 'm3u8') {
    return `${this.base}/live/${encodeURIComponent(this.username)}/${encodeURIComponent(this.password)}/${id}.${ext}`;
  }

  vodUrl(id, ext = 'mp4') {
    return `${this.base}/movie/${encodeURIComponent(this.username)}/${encodeURIComponent(this.password)}/${id}.${ext}`;
  }

  episodeUrl(id, ext = 'mp4') {
    return `${this.base}/series/${encodeURIComponent(this.username)}/${encodeURIComponent(this.password)}/${id}.${ext}`;
  }

  playlistUrl() {
    return (
      this.base +
      '/get.php?username=' +
      encodeURIComponent(this.username) +
      '&password=' +
      encodeURIComponent(this.password) +
      '&type=m3u_plus&output=m3u8'
    );
  }

  async vodInfo(id, opts) {
    const data = await this.call('get_vod_info', { vod_id: id }, opts);
    const i = (data && data.info) || {};
    const backdrop = asArray(i.backdrop_path)[0];
    return {
      plot: str(i.plot || i.description),
      genre: str(i.genre),
      cast: str(i.cast || i.actors),
      director: str(i.director),
      year: str(i.releasedate || i.release_date || i.year).slice(0, 4),
      duration: num(i.duration_secs) || 0,
      rating: num(i.rating) > 0 && num(i.rating) <= 10 ? Math.round(num(i.rating) * 10) / 10 : 0,
      image: str(i.movie_image || i.cover_big),
      backdrop: str(backdrop),
      ext: str(data && data.movie_data && data.movie_data.container_extension),
    };
  }

  async seriesInfo(id, opts) {
    const data = await this.call('get_series_info', { series_id: id }, opts);
    const i = (data && data.info) || {};
    const flat = [];
    const raw = (data && data.episodes) || {};
    const push = (ep, seasonKey) => {
      if (!ep || ep.id == null) return;
      const inf = ep.info && typeof ep.info === 'object' ? ep.info : {};
      flat.push({
        id: str(ep.id),
        s: num(ep.season) || num(seasonKey) || 1,
        e: num(ep.episode_num) || flat.length + 1,
        name: str(ep.title),
        ext: str(ep.container_extension) || 'mp4',
        plot: str(inf.plot),
        duration: num(inf.duration_secs),
        logo: str(inf.movie_image),
      });
    };
    if (Array.isArray(raw)) {
      raw.forEach((entry, idx) => (Array.isArray(entry) ? entry.forEach((ep) => push(ep, idx + 1)) : push(entry, entry && entry.season)));
    } else {
      for (const key of Object.keys(raw)) asArray(raw[key]).forEach((ep) => push(ep, key));
    }
    flat.sort((a, b) => a.s - b.s || a.e - b.e);
    const backdrop = asArray(i.backdrop_path)[0];
    return {
      plot: str(i.plot),
      genre: str(i.genre),
      cast: str(i.cast),
      director: str(i.director),
      year: str(i.releaseDate || i.release_date).slice(0, 4),
      rating: num(i.rating) > 0 && num(i.rating) <= 10 ? Math.round(num(i.rating) * 10) / 10 : 0,
      image: str(i.cover),
      backdrop: str(backdrop),
      eps: flat,
    };
  }

  /** Programme guide for one channel: [{ title, desc, start, end }] with times in ms. */
  async shortEpg(id, limit = 6, opts) {
    const data = await this.call('get_short_epg', { stream_id: id, limit }, opts);
    const list = asArray(data && data.epg_listings);
    const out = [];
    for (const p of list) {
      const start = num(p.start_timestamp) * 1000 || Date.parse(str(p.start).replace(' ', 'T'));
      const end = num(p.stop_timestamp) * 1000 || Date.parse(str(p.end).replace(' ', 'T'));
      if (!start || !end) continue;
      out.push({ title: b64(p.title), desc: b64(p.description), start, end });
    }
    out.sort((a, b) => a.start - b.start);
    return out;
  }
}

/**
 * Find a way to reach the server and log in. Tries the address as typed, its
 * https equivalents when the app itself is on https, then the relay.
 * Resolves with { client, info, base, proxied }.
 */
export async function connectXtream({ server, username, password }, { proxy, signal } = {}) {
  const insecure = isInsecureFromHere(server);
  const attempts = [];
  if (!insecure) attempts.push({ base: server, proxied: false, timeout: 25000 });
  else {
    for (const v of httpsVariants(server)) attempts.push({ base: v.replace(/\/+$/, ''), proxied: false, timeout: 8000 });
  }
  if (proxy) attempts.push({ base: server, proxied: true, timeout: 25000 });

  let lastErr = null;
  for (const a of attempts) {
    const client = new Xtream({ base: a.base, username, password, proxy: a.proxied ? proxy : '' });
    try {
      const info = await client.auth({ timeout: a.timeout, signal });
      return { client, info, base: a.base, proxied: a.proxied };
    } catch (e) {
      if (e.kind === 'auth' || e.kind === 'aborted') throw e;
      lastErr = e;
    }
  }
  if (insecure && (!lastErr || lastErr.kind !== 'offline')) throw new NetError('insecure', 'http blocked from https page', { cause: lastErr });
  throw lastErr || new NetError('blocked');
}
