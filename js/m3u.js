// M3U / M3U8 playlist parser. Pure functions, no DOM access.

import { hash } from './util.js';

const VOD_EXT = /\.(mp4|mkv|avi|mov|m4v|wmv|flv|webm|mpg|mpeg|3gp|divx|ogv)$/i;
/** Addresses accepted as streams, in playlists and in the "channel by link" form. */
export const STREAM_SCHEME = /^(https?|rtmps?|rtsp|mms|udp|rtp):\/\//i;
const EPISODE = /^(.*?)[\s._\-|]*\bS(\d{1,3})[\s._\-]*E(\d{1,4})\b/i;

/** 'live' | 'vod' | 'series', guessed from the stream address. */
export function classify(url) {
  const path = String(url).split(/[?#]/)[0];
  if (/\/series\//i.test(path)) return 'series';
  if (/\/movie\//i.test(path)) return 'vod';
  if (VOD_EXT.test(path)) return 'vod';
  return 'live';
}

/** True when the text is an HLS stream manifest rather than a channel list. */
export function isHlsManifest(text) {
  const head = String(text).slice(0, 4000);
  return /#EXT-X-(STREAM-INF|TARGETDURATION|MEDIA-SEQUENCE|VERSION|MEDIA:)/.test(head);
}

export function looksLikeM3U(text) {
  const head = String(text).slice(0, 2000).trimStart();
  return head.startsWith('#EXTM3U') || head.includes('#EXTINF') || STREAM_SCHEME.test(head);
}

const ATTR = /\s*([A-Za-z0-9_-]+)=(?:"([^"]*)"|([^\s,"]*))/y;

export function parseExtinf(line) {
  const rest = line.slice(line.indexOf(':') + 1);
  const attrs = {};
  const dur = /^\s*-?\d+(?:\.\d+)?/.exec(rest);
  let pos = dur ? dur[0].length : 0;
  for (;;) {
    ATTR.lastIndex = pos;
    const m = ATTR.exec(rest);
    if (!m) break;
    attrs[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3];
    pos = ATTR.lastIndex;
  }
  const comma = rest.indexOf(',', pos);
  const name = comma === -1 ? '' : rest.slice(comma + 1).trim();
  return { attrs, name };
}

function nameFromUrl(url) {
  try {
    const u = new URL(url);
    const last = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '');
    return last.replace(/\.[a-z0-9]{2,5}$/i, '') || u.hostname;
  } catch {
    return url;
  }
}

/**
 * Parse playlist text into the catalogue shape shared with the Xtream loader:
 * { live, vod, series, cats: { live, vod, series }, epgUrl }
 */
export function parseM3U(text) {
  const out = { live: [], vod: [], series: [], cats: { live: [], vod: [], series: [] }, epgUrl: '' };
  const seenCats = { live: new Set(), vod: new Set(), series: new Set() };
  const seriesMap = new Map();
  let s = String(text || '');
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);

  const addCat = (kind, name) => {
    if (!seenCats[kind].has(name)) {
      seenCats[kind].add(name);
      out.cats[kind].push({ id: name, name });
    }
  };

  // The same address can be listed twice: every entry still gets its own id.
  const used = new Map();
  const uniqueId = (base) => {
    const n = (used.get(base) || 0) + 1;
    used.set(base, n);
    return n === 1 ? base : base + '~' + n;
  };

  let cur = null;
  let extgrp = '';
  // Walk the text line by line without building an array of every line.
  const len = s.length;
  let pos = 0;
  while (pos < len) {
    let end = s.indexOf('\n', pos);
    if (end === -1) end = len;
    const line = s.slice(pos, end).trim();
    pos = end + 1;
    if (!line) continue;

    if (line.charCodeAt(0) === 35) {
      if (line.startsWith('#EXTINF')) cur = parseExtinf(line);
      else if (line.startsWith('#EXTGRP:')) extgrp = line.slice(8).trim();
      else if (line.startsWith('#EXTM3U')) {
        const m = /(?:url-tvg|x-tvg-url)="([^"]+)"/i.exec(line);
        if (m) out.epgUrl = m[1].split(',')[0].trim();
      }
      continue;
    }

    let url = line;
    const pipe = url.indexOf('|');
    if (pipe > 0) url = url.slice(0, pipe).trim();
    if (!STREAM_SCHEME.test(url)) {
      cur = null;
      extgrp = '';
      continue;
    }

    const a = cur ? cur.attrs : {};
    const name = (cur && cur.name) || a['tvg-name'] || nameFromUrl(url);
    const group = String(a['group-title'] || extgrp || '').split(';')[0].trim();
    const logo = a['tvg-logo'] || a.logo || '';
    let kind = classify(url);

    if (kind === 'series') {
      const m = EPISODE.exec(name);
      if (!m || !m[1].trim()) {
        kind = 'vod';
      } else {
        const title = m[1].trim().replace(/[\s\-|:]+$/, '');
        const sKey = group + '\u0001' + title.toLowerCase();
        let serie = seriesMap.get(sKey);
        if (!serie) {
          serie = { id: hash(sKey), name: title, logo, cid: group, eps: [] };
          seriesMap.set(sKey, serie);
          out.series.push(serie);
          addCat('series', group);
        }
        serie.eps.push({ id: uniqueId(hash(url)), s: Number(m[2]), e: Number(m[3]), name, url, logo });
        cur = null;
        extgrp = '';
        continue;
      }
    }

    const item = { id: uniqueId(hash(url)), name, logo, cid: group, url };
    if (kind === 'live' && a['tvg-id']) item.epg = a['tvg-id'];
    out[kind].push(item);
    addCat(kind, group);
    cur = null;
    extgrp = '';
  }

  for (const serie of out.series) serie.eps.sort((x, y) => x.s - y.s || x.e - y.e);
  return out;
}

export function countItems(content) {
  return {
    live: content.live ? content.live.length : 0,
    vod: content.vod ? content.vod.length : 0,
    series: content.series ? content.series.length : 0,
  };
}
