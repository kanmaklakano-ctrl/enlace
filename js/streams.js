// Turns a catalogue item into the list of addresses the player may try,
// and builds links that hand a stream over to another app.

import { state, getSource } from './state.js';
import { clientFor } from './catalog.js';
import { parseXtreamStreamUrl } from './xtream.js';
import { isInsecureFromHere, proxied } from './net.js';
import { isAndroid, isIOS } from './util.js';
import { STREAM_SCHEME } from './m3u.js';

const FILE_EXT = /\.(mp4|m4v|mov|webm|mkv|avi|wmv|flv|mpg|mpeg|3gp|ogv|mp3|aac|m4a|ogg|flac)$/;

/** 'hls' | 'ts' | 'file' | 'dash' | 'other' (non-http schemes) | 'unknown' */
export function guessType(url) {
  if (!/^https?:\/\//i.test(url)) return 'other';
  const path = url.split(/[?#]/)[0].toLowerCase();
  if (path.endsWith('.m3u8') || path.endsWith('.m3u')) return 'hls';
  if (path.endsWith('.ts') || path.endsWith('.mpegts')) return 'ts';
  if (path.endsWith('.mpd')) return 'dash';
  if (FILE_EXT.test(path)) return 'file';
  return 'unknown';
}

export function extOf(url) {
  const m = /\.([a-z0-9]{2,5})$/i.exec(String(url || '').split(/[?#]/)[0]);
  return m ? m[1].toLowerCase() : '';
}

/** Ordered playback candidates: [{ url, type, relay? }] */
export function candidatesFor(item, ep) {
  const src = getSource(item.sid);
  const out = [];
  const add = (url, type) => {
    if (url && !out.some((c) => c.url === url)) out.push({ url, type: type || guessType(url) });
  };

  if (item.kind === 'live') {
    if (item.url) {
      const x = parseXtreamStreamUrl(item.url);
      const hls = x && `${x.base}/live/${x.username}/${x.password}/${x.id}.m3u8`;
      const ts = x && `${x.base}/live/${x.username}/${x.password}/${x.id}.ts`;
      // Playlists exported by Xtream servers list .ts links, but the same
      // server also serves HLS, which is what browsers play natively.
      if (x && x.ext !== 'm3u8' && state.settings.liveFormat !== 'ts') add(hls, 'hls');
      add(item.url, x && x.ext !== 'm3u8' ? 'ts' : undefined);
      if (x && x.ext === 'm3u8') add(ts, 'ts');
    } else if (src && src.type === 'xtream') {
      const c = clientFor(src);
      const formats = (src.info && src.info.formats) || [];
      const allowed = (f) => !formats.length || formats.includes(f);
      const order = state.settings.liveFormat === 'ts' ? ['ts', 'm3u8'] : ['m3u8', 'ts'];
      for (const f of order) if (allowed(f)) add(c.liveUrl(item.id, f), f === 'ts' ? 'ts' : 'hls');
      if (!out.length) add(c.liveUrl(item.id, 'm3u8'), 'hls');
    }
  } else {
    const target = ep || item;
    if (target.url) add(target.url);
    else if (src && src.type === 'xtream') {
      const c = clientFor(src);
      const ext = target.ext || 'mp4';
      add(ep ? c.episodeUrl(ep.id, ext) : c.vodUrl(item.id, ext), ext === 'm3u8' ? 'hls' : 'file');
    }
  }

  const relay = state.settings.proxyStreams ? state.settings.proxy : '';
  if (!relay) return out;
  // With a relay configured, http streams go through it first (the browser
  // would otherwise refuse them); the direct address stays as a fallback.
  const final = [];
  for (const c of out) {
    if (isInsecureFromHere(c.url)) final.push({ url: proxied(c.url, relay), type: c.type === 'unknown' ? 'hls' : c.type, relay: true, origin: c.url });
    final.push(c);
  }
  return final;
}

/** The plain address to share, copy or send to another player. */
export function directUrl(item, ep) {
  const list = candidatesFor(item, ep).filter((c) => !c.relay);
  if (!list.length) return '';
  // Other players handle every container, so prefer the original address.
  const target = ep || item;
  return target.url || list[0].url;
}

/**
 * The address to open in the browser's own player (the "iOS player" button).
 * Unlike VLC, a browser only plays HLS and plain files, so the HLS twin of a
 * .ts link is preferred over the address written in the playlist.
 */
export function browserUrl(item, ep) {
  const list = candidatesFor(item, ep).filter((c) => !c.relay && /^https?:\/\//i.test(c.url));
  const pick = list.find((c) => c.type === 'hls') || list.find((c) => c.type === 'file') || list[0];
  return pick ? pick.url : '';
}

export const EXTERNAL_PLAYERS = [
  { id: 'vlc', name: 'VLC', store: 'https://apps.apple.com/app/vlc-media-player/id650377962' },
  { id: 'infuse', name: 'Infuse', store: 'https://apps.apple.com/app/infuse/id1136220934' },
  { id: 'nplayer', name: 'nPlayer', store: '' },
];

export function externalLink(playerId, url) {
  if (!url) return '';
  if (!STREAM_SCHEME.test(url)) return '';
  if (isAndroid) {
    const m = /^(https?):\/\/(.*)$/i.exec(url);
    if (!m) return 'vlc://' + url;
    const pkg = playerId === 'vlc' ? ';package=org.videolan.vlc' : '';
    // A "#" inside the address would end it early and let it rewrite the intent.
    return `intent://${m[2].replace(/#/g, '%23')}#Intent;scheme=${m[1].toLowerCase()};type=video/*${pkg};end`;
  }
  switch (playerId) {
    case 'infuse':
      return 'infuse://x-callback-url/play?url=' + encodeURIComponent(url);
    case 'nplayer':
      return 'nplayer-' + url;
    case 'vlc':
    default:
      return isIOS ? 'vlc-x-callback://x-callback-url/stream?url=' + encodeURIComponent(url) : 'vlc://' + url;
  }
}
