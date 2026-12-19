// Content sources. Everything here is free and legal:
//  - Audius: full tracks published by the artists themselves (open API).
//  - Radio Browser: open directory of internet radio stations.
//  - Apple Podcasts directory (search and charts) + each show's own RSS feed.
// Every result is turned into the same small "item" shape used by the UI:
//   { type, id, title, artist, art, src?, duration?, ... }

const APP = 'FluxMusic';

export class ApiError extends Error {
  constructor(kind, message) {
    super(message || kind);
    this.kind = kind; // offline | timeout | http | parse | blocked
  }
}

async function getJson(url, { timeout = 15000, signal } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  const stop = () => ctrl.abort();
  if (signal) signal.addEventListener('abort', stop, { once: true });
  try {
    const res = await fetch(url, { signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new ApiError('http', 'HTTP ' + res.status);
    return await res.json();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (navigator.onLine === false) throw new ApiError('offline');
    if (ctrl.signal.aborted) throw new ApiError('timeout');
    throw new ApiError('blocked', String(e && e.message));
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', stop);
  }
}

/* ------------------------------------------------------------- memo cache */

const cache = new Map();
/** Same request within `ttl` ms: answered from memory. */
function memo(key, ttl, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.promise;
  const promise = fn().catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { at: Date.now(), promise });
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  return promise;
}

/* ================================================================= AUDIUS */

const AUDIUS = 'https://api.audius.co/v1';

/** Genres as Audius names them, with the label shown in the app. */
export const GENRES = [
  { id: 'Hip-Hop/Rap', hue: 18 },
  { id: 'Pop', hue: 330 },
  { id: 'Electronic', hue: 200 },
  { id: 'R&B/Soul', hue: 280 },
  { id: 'Lo-Fi', hue: 160 },
  { id: 'World', hue: 40 },
  { id: 'Afrobeats', audius: 'World', tags: 'afro', hue: 30 },
  { id: 'Latin', hue: 5 },
  { id: 'House', hue: 190 },
  { id: 'Techno', hue: 240 },
  { id: 'Trap', hue: 350 },
  { id: 'Rock', hue: 0 },
  { id: 'Alternative', hue: 260 },
  { id: 'Jazz', hue: 45 },
  { id: 'Classical', hue: 210 },
  { id: 'Ambient', hue: 175 },
  { id: 'Reggae', hue: 120 },
  { id: 'Dancehall', hue: 100 },
  { id: 'Funk', hue: 300 },
  { id: 'Acoustic', hue: 35 },
  { id: 'Folk', hue: 55 },
  { id: 'Soundtrack', hue: 225 },
  { id: 'Drum & Bass', hue: 270 },
  { id: 'Dubstep', hue: 290 },
  { id: 'Metal', hue: 355 },
  { id: 'Country', hue: 28 },
  { id: 'Blues', hue: 215 },
  { id: 'Deep House', hue: 185 },
  { id: 'Trance', hue: 250 },
  { id: 'Disco', hue: 315 },
  { id: 'Kids', hue: 60 },
  { id: 'Experimental', hue: 150 },
];

const pick = (obj, sizes) => {
  if (!obj) return '';
  for (const s of sizes) if (obj[s]) return obj[s];
  return '';
};

function trackItem(t) {
  return {
    type: 'track',
    id: t.id,
    title: t.title || '',
    artist: (t.user && t.user.name) || '',
    artistId: t.user && t.user.id,
    art: pick(t.artwork, ['480x480', '1000x1000', '150x150']) || pick(t.user && t.user.profile_picture, ['480x480', '1000x1000', '150x150']),
    duration: t.duration || 0,
    genre: t.genre || '',
    plays: t.play_count || 0,
    src: `${AUDIUS}/tracks/${encodeURIComponent(t.id)}/stream?app_name=${APP}`,
    link: t.permalink ? 'https://audius.co' + t.permalink : '',
  };
}

/** Tracks behind a paywall or token gate are left out: the app plays only what is free. */
const playable = (t) => t && t.is_streamable !== false && !t.is_stream_gated && !t.is_delete && t.is_available !== false;

function playlistItem(p) {
  return {
    type: 'playlist',
    id: p.id,
    title: p.playlist_name || '',
    artist: (p.user && p.user.name) || '',
    art: pick(p.artwork, ['480x480', '1000x1000', '150x150']),
    count: p.track_count || 0,
    album: !!p.is_album,
  };
}

function artistItem(u) {
  return {
    type: 'artist',
    id: u.id,
    title: u.name || u.handle || '',
    artist: u.handle ? '@' + u.handle : '',
    art: pick(u.profile_picture, ['480x480', '1000x1000', '150x150']),
    followers: u.follower_count || 0,
    tracks: u.track_count || 0,
    verified: !!u.is_verified,
  };
}

const aud = (path, params = {}) => {
  const q = new URLSearchParams({ ...params, app_name: APP });
  return getJson(`${AUDIUS}${path}?${q}`).then((r) => (r && r.data) || []);
};

export const music = {
  trending({ genre, time = 'week', limit = 40 } = {}) {
    const g = GENRES.find((x) => x.id === genre);
    const params = { time, limit: String(limit) };
    if (g) params.genre = g.audius || g.id;
    return memo('tr:' + genre + time + limit, 10 * 60000, () =>
      aud('/tracks/trending', params).then((list) => {
        let out = list.filter(playable);
        if (g && g.tags) {
          const tagged = out.filter((t) => String(t.tags || '').toLowerCase().includes(g.tags));
          if (tagged.length >= 6) out = tagged;
        }
        return out.map(trackItem);
      }),
    );
  },
  underground(limit = 30) {
    return memo('ug' + limit, 10 * 60000, () => aud('/tracks/trending/underground', { limit: String(limit) }).then((l) => l.filter(playable).map(trackItem)));
  },
  playlists(limit = 20) {
    return memo('pl' + limit, 10 * 60000, () => aud('/playlists/trending', { limit: String(limit) }).then((l) => l.filter((p) => (p.track_count || 0) > 0).map(playlistItem)));
  },
  playlistTracks(id) {
    return memo('plt' + id, 10 * 60000, () => aud(`/playlists/${encodeURIComponent(id)}/tracks`).then((l) => l.filter(playable).map(trackItem)));
  },
  artistTracks(id) {
    return memo('ut' + id, 10 * 60000, () =>
      aud(`/users/${encodeURIComponent(id)}/tracks`, { limit: '50', sort: 'plays' }).then((l) => l.filter(playable).map(trackItem)),
    );
  },
  artist(id) {
    return memo('u' + id, 10 * 60000, () => getJson(`${AUDIUS}/users/${encodeURIComponent(id)}?app_name=${APP}`).then((r) => artistItem(r.data)));
  },
  search(query) {
    const q = String(query || '').trim();
    if (!q) return Promise.resolve({ tracks: [], artists: [], playlists: [] });
    return memo('s:' + q, 5 * 60000, async () => {
      const [tracks, artists, playlists] = await Promise.all([
        aud('/tracks/search', { query: q, limit: '30' }).catch(() => []),
        aud('/users/search', { query: q, limit: '10' }).catch(() => []),
        aud('/playlists/search', { query: q, limit: '10' }).catch(() => []),
      ]);
      // Profiles and playlists without anything to play are left out.
      return {
        tracks: tracks.filter(playable).map(trackItem),
        artists: artists.filter((u) => (u.track_count || 0) > 0).map(artistItem),
        playlists: playlists.filter((p) => (p.track_count || 0) > 0).map(playlistItem),
      };
    });
  },
};

/* ========================================================== RADIO BROWSER */

const RADIO_HOSTS = ['https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info', 'https://fi1.api.radio-browser.info', 'https://all.api.radio-browser.info'];
let radioHost = 0;

/** Ask one mirror, then the others: the directory runs on volunteer servers. */
async function rb(path, params = {}) {
  const q = new URLSearchParams({ hidebroken: 'true', ...params });
  let last;
  for (let i = 0; i < RADIO_HOSTS.length; i++) {
    const host = RADIO_HOSTS[(radioHost + i) % RADIO_HOSTS.length];
    try {
      const data = await getJson(`${host}/json${path}?${q}`, { timeout: 10000 });
      radioHost = (radioHost + i) % RADIO_HOSTS.length;
      return data;
    } catch (e) {
      last = e;
      if (e.kind === 'offline') break;
    }
  }
  throw last || new ApiError('blocked');
}

const secure = () => location.protocol === 'https:';

let regionNames = null;
function regionName(code) {
  if (!code) return '';
  try {
    if (!regionNames) regionNames = new Intl.DisplayNames([document.documentElement.lang || 'fr'], { type: 'region' });
    return regionNames.of(code) || code;
  } catch {
    return code;
  }
}

function stationItem(s) {
  const tags = String(s.tags || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  return {
    type: 'radio',
    id: s.stationuuid,
    title: String(s.name || '').trim().replace(/\s{2,}/g, ' '),
    artist: [regionName(s.countrycode) || s.country, tags.slice(0, 2).join(' · ')].filter(Boolean).join(' · '),
    art: s.favicon || '',
    src: s.url_resolved || s.url,
    live: true,
    country: s.countrycode || '',
    tags,
    codec: s.codec || '',
    bitrate: s.bitrate || 0,
    homepage: s.homepage || '',
  };
}

/** Streams a web app can play: https (an https page cannot load http audio), common codecs. */
function usable(s) {
  const url = s.url_resolved || s.url || '';
  if (secure() && !/^https:\/\//i.test(url)) return false;
  if (/\.(m3u|pls|asx)(\?|$)/i.test(url) && !/\.m3u8/i.test(url)) return false;
  return !s.codec || /mp3|aac|ogg|opus|unknown/i.test(s.codec);
}

function stations(list, limit) {
  const seen = new Set();
  const out = [];
  for (const s of list || []) {
    if (!usable(s)) continue;
    const key = String(s.name || '').trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(stationItem(s));
    if (out.length >= limit) break;
  }
  return out;
}

/** Radio categories shown in the app: a Radio Browser tag, a label key and a colour. */
export const RADIO_TAGS = [
  { tag: 'news', hue: 210 },
  { tag: 'pop', hue: 330 },
  { tag: 'hits', hue: 350 },
  { tag: 'hiphop', hue: 18 },
  { tag: 'rnb', hue: 280 },
  { tag: 'arabic', hue: 40 },
  { tag: 'rai', hue: 30 },
  { tag: 'chaabi', hue: 50 },
  { tag: 'quran', hue: 150 },
  { tag: 'oldies', hue: 25 },
  { tag: 'jazz', hue: 45 },
  { tag: 'classical', hue: 220 },
  { tag: 'electronic', hue: 200 },
  { tag: 'dance', hue: 300 },
  { tag: 'rock', hue: 0 },
  { tag: 'lounge', hue: 175 },
  { tag: 'chillout', hue: 165 },
  { tag: 'reggae', hue: 120 },
  { tag: 'latin', hue: 5 },
  { tag: 'african', hue: 35 },
  { tag: 'talk', hue: 230 },
  { tag: 'sport', hue: 140 },
  { tag: 'kids', hue: 60 },
  { tag: 'soundtrack', hue: 250 },
];

export const COUNTRIES = ['MA', 'FR', 'DZ', 'TN', 'EG', 'SA', 'AE', 'LB', 'BE', 'CH', 'CA', 'ES', 'IT', 'GB', 'US', 'DE', 'TR', 'SN', 'CI', 'NG'];

export const radio = {
  top(limit = 40) {
    return memo('rtop' + limit, 15 * 60000, () => rb('/stations/topclick', { limit: String(limit * 3) }).then((l) => stations(l, limit)));
  },
  byCountry(code, limit = 60) {
    return memo('rc' + code + limit, 15 * 60000, () =>
      rb('/stations/search', { countrycode: code, order: 'clickcount', reverse: 'true', limit: String(limit * 3) }).then((l) => stations(l, limit)),
    );
  },
  byTag(tag, { country, language, limit = 60 } = {}) {
    const params = { tag, tagExact: 'false', order: 'clickcount', reverse: 'true', limit: String(limit * 3) };
    if (country) params.countrycode = country;
    if (language) params.language = language;
    return memo('rt' + tag + (country || '') + (language || '') + limit, 15 * 60000, () => rb('/stations/search', params).then((l) => stations(l, limit)));
  },
  search(name, limit = 40) {
    const q = String(name || '').trim();
    if (!q) return Promise.resolve([]);
    return memo('rs' + q, 5 * 60000, () => rb('/stations/search', { name: q, order: 'clickcount', reverse: 'true', limit: String(limit * 3) }).then((l) => stations(l, limit)));
  },
  /** Polite usage count requested by the directory (also returns the current address). */
  click(id) {
    const host = RADIO_HOSTS[radioHost % RADIO_HOSTS.length];
    fetch(`${host}/json/url/${encodeURIComponent(id)}`, { credentials: 'omit' }).catch(() => {});
  },
};

/* =============================================================== PODCASTS */

/** Apple Podcasts categories (genre ids) used for the charts. */
export const PODCAST_GENRES = [
  { id: '1489', key: 'news', hue: 210 },
  { id: '1545', key: 'sports', hue: 140 },
  { id: '1303', key: 'comedy', hue: 50 },
  { id: '1488', key: 'crime', hue: 0 },
  { id: '1324', key: 'society', hue: 30 },
  { id: '1487', key: 'history', hue: 35 },
  { id: '1533', key: 'science', hue: 190 },
  { id: '1318', key: 'tech', hue: 220 },
  { id: '1321', key: 'business', hue: 160 },
  { id: '1304', key: 'education', hue: 260 },
  { id: '1512', key: 'health', hue: 120 },
  { id: '1301', key: 'arts', hue: 300 },
  { id: '1310', key: 'music', hue: 330 },
  { id: '1309', key: 'tv', hue: 270 },
  { id: '1305', key: 'kids', hue: 60 },
  { id: '1314', key: 'religion', hue: 45 },
];

function podcastFromSearch(r) {
  return {
    type: 'podcast',
    id: String(r.collectionId),
    title: r.collectionName || r.trackName || '',
    artist: r.artistName || '',
    art: r.artworkUrl600 || r.artworkUrl100 || '',
    feed: r.feedUrl || '',
    genre: r.primaryGenreName || '',
    link: r.collectionViewUrl || '',
  };
}

function podcastFromChart(e) {
  const imgs = e['im:image'] || [];
  const id = e.id && e.id.attributes && e.id.attributes['im:id'];
  return {
    type: 'podcast',
    id: String(id || ''),
    title: (e['im:name'] && e['im:name'].label) || '',
    artist: (e['im:artist'] && e['im:artist'].label) || '',
    art: (imgs[imgs.length - 1] && imgs[imgs.length - 1].label.replace(/\/\d+x\d+bb\./, '/600x600bb.')) || '',
    feed: '',
    genre: (e.category && e.category.attributes && e.category.attributes.label) || '',
    link: (e.link && e.link.attributes && e.link.attributes.href) || '',
  };
}

const store = (lang) => (lang === 'ar' ? 'ma' : lang === 'en' ? 'us' : 'fr');

export const podcasts = {
  /** Top shows of a category in a country's Apple Podcasts store. */
  charts({ genre = '', country = 'fr', limit = 30 } = {}) {
    const g = genre ? `/genre=${genre}` : '';
    const one = (c) =>
      getJson(`https://itunes.apple.com/${c}/rss/toppodcasts/limit=${limit}${g}/json`).then((r) => {
        const e = (r && r.feed && r.feed.entry) || [];
        return (Array.isArray(e) ? e : [e]).map(podcastFromChart).filter((p) => p.id);
      });
    return memo('pc' + genre + country + limit, 30 * 60000, async () => {
      // The directory sometimes answers with an error: try again, then with the French store.
      for (const c of [country, country, 'fr']) {
        try {
          const list = await one(c);
          if (list.length) return list;
        } catch (e) {
          if (e.kind === 'offline') throw e;
        }
      }
      return [];
    });
  },
  search(term, country = 'fr') {
    const q = String(term || '').trim();
    if (!q) return Promise.resolve([]);
    return memo('ps' + q + country, 10 * 60000, () =>
      getJson(`https://itunes.apple.com/search?media=podcast&limit=25&country=${country}&term=${encodeURIComponent(q)}`).then((r) =>
        ((r && r.results) || []).map(podcastFromSearch),
      ),
    );
  },
  /** Full details, including the RSS address that charts do not give. */
  lookup(id, country = 'fr') {
    return memo('plk' + id, 60 * 60000, () =>
      getJson(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&country=${country}`).then((r) => {
        const x = r && r.results && r.results[0];
        if (!x) throw new ApiError('parse');
        return podcastFromSearch(x);
      }),
    );
  },
  /**
   * Episodes: from the show's own feed when it lets web apps read it, otherwise
   * from the Apple Podcasts directory (which lists most shows' recent episodes).
   */
  episodes(pod, country = 'fr') {
    return memo('pe' + pod.id, 15 * 60000, async () => {
      let feed = pod.feed;
      if (!feed) feed = (await podcasts.lookup(pod.id, country).catch(() => ({}))).feed;
      if (feed) {
        try {
          const res = await readFeed(feed, pod);
          if (res.episodes.length) return res;
        } catch { /* fall back to the directory */ }
      }
      const list = await directoryEpisodes(pod, country);
      if (!list.length) throw new ApiError('blocked');
      return { art: pod.art, episodes: list };
    });
  },
  defaultStore: store,
};

async function directoryEpisodes(pod, country) {
  const r = await getJson(`https://itunes.apple.com/lookup?id=${encodeURIComponent(pod.id)}&entity=podcastEpisode&limit=100&country=${country}`);
  const out = [];
  for (const e of (r && r.results) || []) {
    if (e.wrapperType !== 'podcastEpisode' || !e.episodeUrl) continue;
    out.push({
      type: 'episode',
      id: pod.id + ':' + (e.episodeGuid || e.trackId),
      title: e.trackName || '',
      artist: e.collectionName || pod.title,
      art: e.artworkUrl600 || e.artworkUrl160 || pod.art || '',
      src: secure() ? e.episodeUrl.replace(/^http:\/\//i, 'https://') : e.episodeUrl,
      duration: Math.round((e.trackTimeMillis || 0) / 1000),
      date: Date.parse(e.releaseDate) || 0,
      desc: stripHtml(e.description || e.shortDescription || '').slice(0, 600),
      podcastId: pod.id,
    });
  }
  return out;
}

async function readFeed(feed, pod) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  let text;
  try {
    const res = await fetch(feed, { signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new ApiError('http');
    text = await res.text();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(navigator.onLine === false ? 'offline' : ctrl.signal.aborted ? 'timeout' : 'blocked');
  } finally {
    clearTimeout(timer);
  }
  return parseFeed(text, pod);
}

function durationOf(s) {
  if (!s) return 0;
  const str = String(s).trim();
  if (/^\d+$/.test(str)) return Number(str);
  const parts = str.split(':').map(Number);
  if (parts.some((n) => !isFinite(n))) return 0;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

const ITUNES_NS = 'http://www.itunes.com/dtds/podcast-1.0.dtd';

/** RSS feed -> episode items. Text only: descriptions are stripped of markup. */
export function parseFeed(xml, pod) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new ApiError('parse');
  const text = (el, sel) => {
    const n = el.querySelector(sel);
    return n ? n.textContent.trim() : '';
  };
  const itunes = (el, name) => {
    const list = el.getElementsByTagNameNS(ITUNES_NS, name);
    return list && list[0] ? list[0] : null;
  };
  const channel = doc.querySelector('channel');
  const chImg = channel && itunes(channel, 'image');
  const showArt = (chImg && chImg.getAttribute('href')) || text(doc, 'channel > image > url') || pod.art || '';
  const out = [];
  for (const item of Array.from(doc.querySelectorAll('item')).slice(0, 200)) {
    const enc = item.querySelector('enclosure');
    const src = enc && enc.getAttribute('url');
    if (!src || !/^https?:\/\//i.test(src)) continue;
    if (enc.getAttribute('type') && !/audio|mpeg|mp4|m4a|aac|octet/i.test(enc.getAttribute('type'))) continue;
    const img = itunes(item, 'image');
    const dur = itunes(item, 'duration');
    const desc = (itunes(item, 'summary') && itunes(item, 'summary').textContent) || text(item, 'description');
    const guid = text(item, 'guid') || src;
    out.push({
      type: 'episode',
      id: pod.id + ':' + guid,
      title: text(item, 'title'),
      artist: pod.title,
      art: (img && img.getAttribute('href')) || showArt,
      src: secure() ? src.replace(/^http:\/\//i, 'https://') : src,
      duration: durationOf(dur && dur.textContent),
      date: Date.parse(text(item, 'pubDate')) || 0,
      desc: stripHtml(desc).slice(0, 600),
      podcastId: pod.id,
    });
  }
  return { art: showArt, episodes: out };
}

function stripHtml(s) {
  const doc = new DOMParser().parseFromString('<body>' + String(s || ''), 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}
