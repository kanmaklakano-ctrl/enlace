// Deezer catalogue: official charts per country, new releases, editorial
// playlists, artists, albums and search. Deezer's public API gives the
// whole catalogue with 30-second previews; full tracks open in the
// listener's music app. The API has no CORS headers, so it is called with
// JSONP (a script tag whose response calls back into the page).

const API = 'https://api.deezer.com';

export class DzError extends Error {
  constructor(kind, message) {
    super(message || kind);
    this.kind = kind;
  }
}

let seq = 0;
/** JSONP request. Resolves with the parsed object, rejects on timeout or API error. */
function jsonp(path, params = {}, timeout = 12000) {
  return new Promise((resolve, reject) => {
    const name = '__dz' + Date.now().toString(36) + seq++;
    const q = new URLSearchParams({ ...params, output: 'jsonp', callback: name });
    const s = document.createElement('script');
    let done = false;
    const finish = (fn, v) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      // Keep a no-op behind in case the script still answers after a timeout.
      window[name] = () => {};
      setTimeout(() => delete window[name], 30000);
      s.remove();
      fn(v);
    };
    window[name] = (data) => {
      if (data && data.error) finish(reject, new DzError(data.error.code === 4 ? 'quota' : 'api', data.error.message));
      else finish(resolve, data);
    };
    s.onerror = () => finish(reject, new DzError(navigator.onLine === false ? 'offline' : 'blocked'));
    const timer = setTimeout(() => finish(reject, new DzError('timeout')), timeout);
    s.src = `${API}${path}${path.includes('?') ? '&' : '?'}${q}`;
    s.referrerPolicy = 'no-referrer';
    document.head.appendChild(s);
  });
}

/* Deezer allows 50 requests per 5 seconds: requests are queued a little. */
let inflight = 0;
const waiting = [];
function limited(fn) {
  return new Promise((resolve, reject) => {
    const run = () => {
      inflight++;
      fn()
        .then(resolve, reject)
        .finally(() => {
          inflight--;
          const next = waiting.shift();
          if (next) setTimeout(next, 60);
        });
    };
    if (inflight < 6) run();
    else waiting.push(run);
  });
}

const cache = new Map();
function memo(key, ttl, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.promise;
  const promise = limited(fn).catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { at: Date.now(), promise });
  if (cache.size > 400) cache.delete(cache.keys().next().value);
  return promise;
}

const MIN = 60000;

/* ------------------------------------------------------------- item shapes */

export function trackItem(t, album) {
  const al = t.album || album || {};
  const ar = t.artist || {};
  return {
    type: 'track',
    source: 'deezer',
    id: 'dz' + t.id,
    title: t.title_short || t.title || '',
    version: t.title_version || '',
    artist: ar.name || '',
    artistId: ar.id ? 'dz' + ar.id : '',
    artistArt: ar.picture_xl || ar.picture_big || '',
    albumId: al.id ? 'dz' + al.id : '',
    album: al.title || '',
    art: al.cover_xl || al.cover_big || al.cover_medium || (album && album.cover_xl) || '',
    artSmall: al.cover_medium || al.cover_small || '',
    src: t.preview || '',
    preview: true,
    duration: t.duration || 0,
    explicit: !!t.explicit_lyrics,
    rank: t.rank || 0,
    link: t.link || (t.id ? 'https://www.deezer.com/track/' + t.id : ''),
    at: Date.now(),
  };
}

export function albumItem(a) {
  return {
    type: 'album',
    source: 'deezer',
    id: 'dz' + a.id,
    title: a.title || '',
    artist: (a.artist && a.artist.name) || '',
    artistId: a.artist && a.artist.id ? 'dz' + a.artist.id : '',
    art: a.cover_xl || a.cover_big || a.cover_medium || '',
    year: (a.release_date || '').slice(0, 4),
    date: a.release_date || '',
    count: a.nb_tracks || 0,
    recordType: a.record_type || '',
    explicit: !!a.explicit_lyrics,
    link: a.link || '',
  };
}

export function artistItem(a) {
  return {
    type: 'artist',
    source: 'deezer',
    id: 'dz' + a.id,
    title: a.name || '',
    art: a.picture_xl || a.picture_big || a.picture_medium || '',
    fans: a.nb_fan || 0,
    albums: a.nb_album || 0,
    link: a.link || '',
  };
}

export function playlistItem(p) {
  const owner = p.user || p.creator || {};
  return {
    type: 'playlist',
    source: 'deezer',
    id: 'dz' + p.id,
    title: p.title || '',
    artist: (owner.name ? owner.name.replace(/ - Deezer.*$/i, '').replace(/^Deezer /, '') : '') || 'Deezer',
    art: p.picture_xl || p.picture_big || p.picture_medium || '',
    count: p.nb_tracks || 0,
    editorial: /deezer/i.test(owner.name || ''),
    link: p.link || '',
  };
}

const raw = (id) => String(id).replace(/^dz/, '');
const tracksOf = (d, album) => ((d && d.data) || []).filter((t) => t && t.readable !== false && t.preview).map((t) => trackItem(t, album));

/* ------------------------------------------------------- charts & editorial */

/** Official "Top <country>" playlists published by Deezer Charts. */
export const CHARTS = {
  MA: 1362512715, FR: 1109890291, DZ: 1362501015, TN: 1362525375, EG: 1362501615, BE: 1266968331, CA: 1652248171,
  AE: 1362491345, SA: 1362521285, LB: 1362511155, US: 1313621735, ES: 1116190041, IT: 1116187241, DE: 1111143121,
  TR: 1116189071, SN: 1362523075, CI: 1362497945, NG: 1362516565, CH: 1313617925, WORLD: 3155776842,
};

/** Editorial playlists shown on Home (Deezer's own editors). */
export const EDITORIAL = {
  newFriday: 1478649355,
  radar: 1282495565,
  dimaRap: 16019583663,
  actuRap: 1071669561,
  rapFr: 15856105481,
  afro: 15903469803,
  afroHits: 1440614715,
  rai: 1590794645,
  chicha: 2753248004,
  chill: 1290316405,
  workout: 1719648481,
  afroHouse: 12673058961,
};

/** Deezer genres used for Browse, with their chart. */
export const DZ_GENRES = [116, 132, 2, 165, 113, 106, 197, 122, 152, 85, 169, 129, 144, 98, 173, 464, 153, 81, 16, 75, 95];

export const deezer = {
  chart(country = 'MA', limit = 100) {
    const id = CHARTS[country] || CHARTS.WORLD;
    return memo('chart' + id + limit, 30 * MIN, () => jsonp(`/playlist/${id}/tracks`, { limit: String(limit) }).then((d) => tracksOf(d)));
  },
  playlist(id) {
    return memo('pl' + id, 30 * MIN, async () => {
      const p = await jsonp(`/playlist/${raw(id)}`);
      return { info: playlistItem(p), tracks: tracksOf(p.tracks) };
    });
  },
  album(id) {
    return memo('al' + id, 60 * MIN, async () => {
      const a = await jsonp(`/album/${raw(id)}`);
      const info = albumItem(a);
      return { info, label: a.label || '', tracks: tracksOf(a.tracks, a) };
    });
  },
  artist(id) {
    return memo('ar' + id, 60 * MIN, () => jsonp(`/artist/${raw(id)}`).then(artistItem));
  },
  artistTop(id, limit = 50) {
    return memo('at' + id + limit, 30 * MIN, () => jsonp(`/artist/${raw(id)}/top`, { limit: String(limit) }).then((d) => tracksOf(d)));
  },
  artistAlbums(id) {
    return memo('aa' + id, 60 * MIN, () =>
      jsonp(`/artist/${raw(id)}/albums`, { limit: '100' }).then((d) => {
        const list = ((d && d.data) || []).map(albumItem);
        // Newest first, albums before singles at equal dates.
        return list.sort((x, y) => (y.date || '').localeCompare(x.date || ''));
      }),
    );
  },
  related(id) {
    return memo('rel' + id, 60 * MIN, () => jsonp(`/artist/${raw(id)}/related`, { limit: '20' }).then((d) => ((d && d.data) || []).map(artistItem)));
  },
  /** A mix of the artist and similar artists: used to keep the music going. */
  mix(id) {
    return memo('mix' + id, 10 * MIN, () => jsonp(`/artist/${raw(id)}/radio`, { limit: '40' }).then((d) => tracksOf(d)));
  },
  track(id) {
    return limited(() => jsonp(`/track/${raw(id)}`)).then((t) => trackItem(t));
  },
  genres() {
    return memo('genres', 24 * 60 * MIN, () => jsonp('/genre').then((d) => ((d && d.data) || []).filter((g) => g.id)));
  },
  genreChart(gid, limit = 50) {
    return memo('gc' + gid + limit, 30 * MIN, () => jsonp(`/chart/${gid}/tracks`, { limit: String(limit) }).then((d) => tracksOf(d)));
  },
  genreArtists(gid) {
    return memo('ga' + gid, 60 * MIN, () => jsonp(`/genre/${gid}/artists`).then((d) => ((d && d.data) || []).map(artistItem)));
  },
  topAlbums(limit = 30) {
    return memo('tal' + limit, 30 * MIN, () => jsonp('/chart/0/albums', { limit: String(limit) }).then((d) => ((d && d.data) || []).map(albumItem)));
  },
  topArtists(limit = 30) {
    return memo('tar' + limit, 30 * MIN, () => jsonp('/chart/0/artists', { limit: String(limit) }).then((d) => ((d && d.data) || []).map(artistItem)));
  },
  /** Everything at once, tolerant of typos: tracks, artists, albums, playlists. */
  search(q) {
    const query = String(q || '').trim();
    if (!query) return Promise.resolve({ tracks: [], artists: [], albums: [], playlists: [] });
    return memo('s:' + query.toLowerCase(), 10 * MIN, async () => {
      const d = await jsonp('/search/autocomplete', { q: query, limit: '25' });
      return {
        tracks: tracksOf(d.tracks),
        artists: ((d.artists && d.artists.data) || []).map(artistItem),
        albums: ((d.albums && d.albums.data) || []).map(albumItem),
        playlists: ((d.playlists && d.playlists.data) || []).map(playlistItem),
      };
    });
  },
};

/** Preview addresses carry an expiry: refresh one that may be stale. */
export async function freshPreview(it) {
  if (!it || it.source !== 'deezer') return it;
  if (it.src && it.at && Date.now() - it.at < 3 * 60 * MIN) return it;
  try {
    const t = await deezer.track(it.id);
    return { ...it, src: t.src, at: Date.now() };
  } catch {
    return it;
  }
}

/** Ways to hear the full track in another app. */
export function fullLinks(it) {
  const q = encodeURIComponent([it.artist, it.title].filter(Boolean).join(' '));
  return [
    { id: 'youtube', name: 'YouTube', url: `https://www.youtube.com/results?search_query=${q}` },
    { id: 'spotify', name: 'Spotify', url: `https://open.spotify.com/search/${q}` },
    { id: 'deezer', name: 'Deezer', url: it.link && /deezer\.com/.test(it.link) ? it.link : `https://www.deezer.com/search/${q}` },
    { id: 'apple', name: 'Apple Music', url: `https://music.apple.com/search?term=${q}` },
  ];
}
