// Screens: Home, Search, Radio, Podcasts, Library, and the pages they open
// (artist, album, playlist, chart, genre, podcast, station lists).

import { h, setKids, debounce, fmtTime, norm, hue } from './util.js';
import { icon, logoMark } from './icons.js';
import { t, getLang } from './i18n.js';
import { music, radio, podcasts, RADIO_TAGS, COUNTRIES, PODCAST_GENRES, GENRES } from './api.js';
import { deezer, CHARTS, EDITORIAL, DZ_GENRES, fullLinks } from './deezer.js';
import {
  bus, settings, saveSettings, liked, recent, myPlaylists, getPlaylist, createPlaylist, addToPlaylist,
  removeFromPlaylist, renamePlaylist, deletePlaylist, toggleLike, isLiked, keyOf, clearHistory, resetAll,
  recentSearches, pushSearch, removeSearch, clearSearches,
} from './library.js';
import { playList, playNext, addToQueue, isCurrent, shareItem, current, playFull, wantsVideo } from './player.js';
import { checkKey } from './fulltrack.js';
import { cover, mosaic, card, feature, row, tile, section, shelf, likeButton } from './cards.js';
import { openSheet, openActions, confirmDialog, toast, chip, emptyState, spinner, lazyList, group, field, iconButton, toggle as switchControl } from './ui.js';
import { openInstallGuide } from './install.js';
import { tone } from './color.js';

/* ----------------------------------------------------------------- helpers */

export function homeCountry() {
  if (settings.country) return settings.country;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const map = { 'Africa/Casablanca': 'MA', 'Africa/El_Aaiun': 'MA', 'Africa/Algiers': 'DZ', 'Africa/Tunis': 'TN', 'Africa/Cairo': 'EG', 'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Asia/Beirut': 'LB', 'Europe/Paris': 'FR', 'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH', 'America/Montreal': 'CA', 'America/Toronto': 'CA', 'Africa/Dakar': 'SN', 'Africa/Abidjan': 'CI', 'Africa/Lagos': 'NG' };
    if (map[tz]) return map[tz];
  } catch { /* ignore */ }
  const region = (navigator.language || '').split('-')[1];
  return region && COUNTRIES.includes(region.toUpperCase()) ? region.toUpperCase() : 'FR';
}

export function countryName(code) {
  if (code === 'WORLD') return t('home.world');
  try {
    return new Intl.DisplayNames([getLang()], { type: 'region' }).of(code) || code;
  } catch {
    return code;
  }
}

const podcastStore = () => {
  const c = homeCountry().toLowerCase();
  return ['fr', 'ma', 'be', 'ch', 'ca', 'us', 'gb', 'sa', 'ae', 'eg', 'dz', 'tn', 'es', 'it', 'de'].includes(c) ? c : podcasts.defaultStore(getLang());
};

const chartCountry = () => (CHARTS[homeCountry()] ? homeCountry() : 'WORLD');
const genreLabel = (g) => t('g.' + g.id.replace(/[^A-Za-z]/g, '').toLowerCase());

/** A placeholder that fills itself once `load()` resolves; removed when it gives nothing. */
function lazySection(title, load, render, opts = {}) {
  const body = h('div', { class: 'sec-body' }, skeleton(opts.skeleton || 'shelf'));
  const sec = section(title, body, opts);
  load()
    .then((items) => {
      if (!items || (Array.isArray(items) && !items.length)) return sec.remove();
      setKids(body, render(items));
    })
    .catch(() => setKids(body, retryBox(() => sec.replaceWith(lazySection(title, load, render, opts)))));
  return sec;
}

function skeleton(kind) {
  if (kind === 'rows') return h('div', { class: 'skel-rows' }, Array.from({ length: 5 }, () => h('div', { class: 'skel skel-row' })));
  if (kind === 'features') return h('div', { class: 'shelf' }, Array.from({ length: 2 }, () => h('div', { class: 'skel skel-feature' })));
  if (kind === 'round') return h('div', { class: 'shelf' }, Array.from({ length: 4 }, () => h('div', { class: 'skel skel-round' })));
  return h('div', { class: 'shelf' }, Array.from({ length: 4 }, () => h('div', { class: 'skel skel-card' })));
}

const retryBox = (fn) => h('button', { class: 'retry', type: 'button', onclick: fn }, icon('alert'), t('e.load'));

const uniqueBy = (list, key) => {
  const seen = new Set();
  return list.filter((x) => {
    const k = key(x);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

const artistsOf = (tracks) =>
  uniqueBy(tracks, (x) => x.artistId).map((x) => ({ type: 'artist', source: 'deezer', id: x.artistId, title: x.artist, art: x.artistArt || '' }));

const albumsOf = (tracks) =>
  uniqueBy(tracks, (x) => x.albumId).map((x) => ({ type: 'album', source: 'deezer', id: x.albumId, title: x.album, artist: x.artist, artistId: x.artistId, art: x.art }));

/* -------------------------------------------------------------- open/play */

/** Open or play any item. `list` is the context it was tapped in (for next/previous). */
export function openItem(it, list, context) {
  if (!it) return;
  if (it.type === 'track' || it.type === 'radio' || it.type === 'episode') {
    const items = list && list.length ? list.filter((x) => x.src) : [it];
    const i = Math.max(0, items.findIndex((x) => keyOf(x) === keyOf(it)));
    playList(items, i, { context });
    return;
  }
  if (it.type === 'album') return openAlbum(it);
  if (it.type === 'playlist') return it.source === 'deezer' ? openDzPlaylist(it) : openAudiusPlaylist(it);
  if (it.type === 'artist') return it.source === 'deezer' || String(it.id).startsWith('dz') ? openDzArtist(it) : openAudiusArtist(it);
  if (it.type === 'podcast') return openPodcast(it);
  if (it.type === 'mylist') return openMyPlaylist(it.id);
}

const menu = () => (it) => itemMenu(it);

/** Sheet for a song heard as a 30-second preview: play it in full here, or elsewhere. */
export function openFullTrack(it) {
  const here = it.type === 'track' && it.source === 'deezer';
  openActions({
    title: t('full.title'),
    subtitle: t(here ? 'full.textHere' : 'full.text'),
    actions: [
      here ? { label: t('full.here'), icon: 'video', hint: t('full.hereHint'), onSelect: () => (settings.fullTracks === false && saveSettings({ fullTracks: true }), playFull(it)) } : null,
      ...fullLinks(it).map((l) => ({
        label: l.name,
        icon: 'external',
        checked: settings.fullApp === l.id,
        now: true,
        onSelect: () => {
          saveSettings({ fullApp: l.id });
          window.open(l.url, '_blank', 'noopener');
        },
      })),
    ],
  });
}

export function itemMenu(it, { from, playlistId, index } = {}) {
  const playable = it.type === 'track' || it.type === 'radio' || it.type === 'episode';
  const on = isLiked(it);
  openActions({
    title: it.title,
    subtitle: it.artist,
    actions: [
      it.preview && !(wantsVideo(it) && from !== 'player') ? { label: t('full.title'), icon: 'headphones', onSelect: () => openFullTrack(it) } : null,
      it.preview && wantsVideo(it) && from !== 'player' ? { label: t('full.other'), icon: 'external', onSelect: () => openFullTrack(it) } : null,
      playable && from !== 'player' ? { label: t('m.playNext'), icon: 'queue', onSelect: () => playNext(it) } : null,
      playable && from !== 'player' ? { label: t('m.addQueue'), icon: 'addList', onSelect: () => addToQueue(it) } : null,
      it.type === 'track' || it.type === 'episode' ? { label: t('m.addPlaylist'), icon: 'plus', onSelect: () => pickPlaylist(it) } : null,
      { label: t(on ? 'a.unlike' : it.type === 'podcast' ? 'a.follow' : it.type === 'artist' ? 'a.followArtist' : 'a.like'), icon: on ? 'heartFill' : 'heart', now: true, onSelect: () => toggleLike(it) },
      it.type === 'track' && it.artistId ? { label: t('m.artist'), icon: 'user', onSelect: () => openItem({ type: 'artist', source: it.source, id: it.artistId, title: it.artist }) } : null,
      it.type === 'track' && it.albumId ? { label: t('m.album'), icon: 'disc', onSelect: () => openAlbum({ type: 'album', id: it.albumId, title: it.album, artist: it.artist, art: it.art }) } : null,
      it.type === 'track' && it.artistId && it.source === 'deezer' ? { label: t('m.mix', { name: it.artist }), icon: 'sparkle', onSelect: () => playMix(it) } : null,
      it.type === 'episode' && it.podcastId ? { label: t('m.podcast'), icon: 'mic', onSelect: () => openPodcast({ type: 'podcast', id: it.podcastId, title: it.artist, art: it.art }) } : null,
      playlistId ? { label: t('m.removeFromList'), icon: 'trash', danger: true, onSelect: () => (removeFromPlaylist(playlistId, index), toast(t('toast.removed'), { icon: 'trash' })) } : null,
      it.link || it.homepage ? { label: t('m.share'), icon: 'share', now: true, onSelect: () => shareItem(it) } : null,
    ],
  });
}

async function playMix(it) {
  toast(t('toast.mix'), { icon: 'sparkle', duration: 1600 });
  try {
    const list = await deezer.mix(it.artistId);
    if (list.length) playList(list, 0, { context: t('m.mix', { name: it.artist }) });
  } catch {
    toast(t('e.load'), { icon: 'alert' });
  }
}

function pickPlaylist(it) {
  openActions({
    title: t('m.addPlaylist'),
    actions: [
      { label: t('lib.newPlaylist'), icon: 'plus', onSelect: () => askName(t('lib.newPlaylist'), '', (name) => (createPlaylist(name, it), toast(t('toast.addedTo', { name }), { icon: 'check' }))) },
      ...myPlaylists().map((p) => ({
        label: p.name,
        hint: t('count.tracks', { n: p.items.length }),
        icon: 'library',
        onSelect: () => toast(addToPlaylist(p.id, it) ? t('toast.addedTo', { name: p.name }) : t('toast.already'), { icon: 'check' }),
      })),
    ],
  });
}

function askName(title, value, done) {
  const f = field({ label: t('lib.name'), id: 'f-name', value, placeholder: t('lib.namePh') });
  let sheet;
  const form = h(
    'form',
    {
      class: 'form',
      novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const v = f.input.value.trim();
        if (!v) return f.input.focus();
        await sheet.close();
        done(v);
      },
    },
    f.wrap,
    h('button', { class: 'btn primary lg block', type: 'submit', text: t('a.save') }),
  );
  sheet = openSheet({ title, body: form });
  setTimeout(() => f.input.focus(), 350);
}

/* Shared renderers */
const trackShelf = (items, context) => shelf(items.map((it) => card(it, { onOpen: (x) => openItem(x, items, context), onMenu: menu() })));
const itemShelf = (items) => shelf(items.map((it) => card(it, { onOpen: openItem, onMenu: menu() })));
const roundShelf = (items, onOpen = openItem) => shelf(items.map((it) => card(it, { onOpen, sub: '' })), 'round');

function rankedRows(items, context, { limit } = {}) {
  const box = h('div', { class: 'rows' });
  const list = limit ? items.slice(0, limit) : items;
  lazyList(box, list, (it, i) => row(it, { rank: i + 1, onOpen: (x) => openItem(x, items, context), onMenu: menu(), active: isCurrent(it) }), { batch: 30 });
  return box;
}

/* ===================================================================== HOME */

const homeState = { filter: 'all' };

export function renderHome(root) {
  const hour = new Date().getHours();
  const hello = t(hour < 5 ? 'home.night' : hour < 12 ? 'home.morning' : hour < 18 ? 'home.afternoon' : 'home.evening');
  const chips = h(
    'div',
    { class: 'chips home-chips' },
    ['all', 'music', 'radio', 'podcasts'].map((f) => chip(t('hf.' + f), { active: homeState.filter === f, onClick: () => ((homeState.filter = f), renderHome(root)) })),
  );
  const parts = [
    h('header', { class: 'top' }, h('div', { class: 'top-left' }, logoMark(), h('h1', { class: 'hello', text: hello })), iconButton('sliders', t('settings.title'), () => openSettings(), 'soft')),
    chips,
  ];
  const f = homeState.filter;
  if (f === 'all' || f === 'music') parts.push(...musicHome(f === 'music'));
  if (f === 'all' || f === 'radio') parts.push(...radioHome(f === 'radio'));
  if (f === 'all' || f === 'podcasts') parts.push(...podcastHome(f === 'podcasts'));
  parts.push(h('p', { class: 'legal', text: t('legal') }));
  setKids(root, ...parts);
}

function quickGrid() {
  const items = recent().filter((x) => x.type !== 'episode').slice(0, 6);
  if (items.length < 2) return null;
  return h(
    'div',
    { class: 'quick' },
    items.map((it) =>
      h('button', { class: 'quick-item' + (isCurrent(it) ? ' active' : ''), type: 'button', onclick: () => openItem(it, it.src ? [it] : null, t('home.recent')) }, cover(it, 'sm'), h('span', { class: 'quick-title', text: it.title })),
    ),
  );
}

/** Once, on Home: the YouTube key gives every song in full, not only the charts. */
function keyTip() {
  if (settings.ytKey || settings.keyTipHidden || settings.fullTracks === false) return null;
  const card = h(
    'div',
    { class: 'tip-card' },
    h('span', { class: 'tip-icon' }, icon('video')),
    h(
      'div',
      { class: 'tip-text' },
      h('strong', { text: t('home.keyTitle') }),
      h('span', { text: t('home.keyText') }),
      h('button', { class: 'btn primary sm tip-btn', type: 'button', onclick: () => openKeySheet() }, icon('key'), t('home.keyAdd')),
    ),
    iconButton('close', t('a.close'), () => (saveSettings({ keyTipHidden: true }), card.remove()), 'ghost sm tip-close'),
  );
  const off = bus.on('settings', (patch) => {
    if (!patch || !patch.ytKey) return;
    card.remove();
    off();
  });
  return card;
}

function musicHome(full) {
  const cc = chartCountry();
  const chart = () => deezer.chart(cc, 100);
  const topTitle = t('home.top', { country: countryName(cc) });
  const top = { type: 'playlist', source: 'deezer', id: 'dz' + CHARTS[cc], title: topTitle, artist: t('home.updated') };
  const featured = [
    ['dz' + CHARTS[cc], topTitle, t('feat.chart')],
    ['dz' + EDITORIAL.newFriday, null, t('feat.new')],
    ['dz' + EDITORIAL.dimaRap, null, t('feat.morocco')],
    ['dz' + EDITORIAL.afro, null, t('feat.afro')],
    ['dz' + CHARTS.WORLD, t('home.top', { country: countryName('WORLD') }), t('feat.chart')],
    ['dz' + EDITORIAL.rapFr, null, t('feat.rap')],
  ];
  const parts = [
    quickGrid(),
    keyTip(),
    lazySection(
      t('home.featured'),
      () => Promise.all(featured.map(([id, title, label]) => deezer.playlist(id).then((p) => ({ ...p.info, title: title || p.info.title, label })).catch(() => null))).then((l) => l.filter(Boolean)),
      (items) => shelf(items.map((it) => feature(it, { onOpen: openItem, label: it.label })), 'features'),
      { skeleton: 'features' },
    ),
    lazySection(t('home.trending', { country: countryName(cc) }), chart, (items) => rankedRows(items, topTitle, { limit: full ? 20 : 8 }), {
      skeleton: 'rows',
      sub: t('home.trendingSub'),
      onMore: () => openDzPlaylist(top, { ranked: true }),
    }),
    lazySection(t('home.newReleases'), () => deezer.playlist('dz' + EDITORIAL.newFriday).then((p) => p.tracks.slice(0, 30)), (items) => trackShelf(items, t('home.newReleases')), {
      sub: t('home.newSub'),
      onMore: () => openDzPlaylist({ type: 'playlist', source: 'deezer', id: 'dz' + EDITORIAL.newFriday, title: t('home.newReleases') }),
    }),
    lazySection(t('home.artists'), () => chart().then((l) => artistsOf(l).slice(0, 20)), (items) => roundShelf(items), { skeleton: 'round' }),
    lazySection(t('home.albums'), () => chart().then((l) => albumsOf(l).slice(0, 20)), (items) => itemShelf(items)),
    lazySection(t('home.top', { country: countryName('WORLD') }), () => deezer.chart('WORLD', 30), (items) => trackShelf(items, countryName('WORLD')), {
      onMore: () => openDzPlaylist({ type: 'playlist', source: 'deezer', id: 'dz' + CHARTS.WORLD, title: t('home.top', { country: countryName('WORLD') }) }, { ranked: true }),
    }),
  ];
  for (const c of ['FR', 'DZ', 'EG', 'US'].filter((x) => x !== cc).slice(0, full ? 4 : 2)) {
    const title = t('home.top', { country: countryName(c) });
    parts.push(lazySection(title, () => deezer.chart(c, 30), (items) => trackShelf(items, title), { onMore: () => openDzPlaylist({ type: 'playlist', source: 'deezer', id: 'dz' + CHARTS[c], title }, { ranked: true }) }));
  }
  const moods = [EDITORIAL.rai, EDITORIAL.chicha, EDITORIAL.afroHits, EDITORIAL.chill, EDITORIAL.workout, EDITORIAL.afroHouse, EDITORIAL.actuRap, EDITORIAL.radar];
  parts.push(
    lazySection(t('home.moods'), () => Promise.all(moods.map((id) => deezer.playlist('dz' + id).then((p) => p.info).catch(() => null))).then((l) => l.filter(Boolean)), (items) => itemShelf(items)),
    lazySection(t('home.indie'), () => music.trending({ limit: 30 }), (items) => trackShelf(items, t('home.indie')), {
      sub: t('home.indieSub'),
      onMore: () => openTrackPage({ title: t('home.indie'), load: () => music.trending({ limit: 80 }) }),
    }),
  );
  return parts.filter(Boolean);
}

function radioHome(full) {
  const cc = homeCountry();
  return [
    lazySection(t('home.radioCountry', { country: countryName(cc) }), () => radio.byCountry(cc, 30), (items) => trackShelf(items, countryName(cc)), {
      onMore: () => openStations({ title: t('home.radioCountry', { country: countryName(cc) }), load: () => radio.byCountry(cc, 150) }),
    }),
    lazySection(t('home.news'), () => newsRadios(), (items) => trackShelf(items, t('home.news')), { onMore: () => openStations({ title: t('home.news'), load: () => newsRadios(80) }) }),
    full ? section(t('radio.categories'), h('div', { class: 'tiles small' }, RADIO_TAGS.map((x) => tile(t('rt.' + x.tag), x.hue, () => openRadioTag(x.tag, cc), 'radio')))) : null,
    full ? lazySection(t('radio.world'), () => radio.top(30), (items) => trackShelf(items, t('radio.world'))) : null,
  ].filter(Boolean);
}

function podcastHome(full) {
  return [
    lazySection(t('home.podcasts'), () => podcasts.charts({ country: podcastStore(), limit: 20 }), (items) => itemShelf(items), { onMore: () => bus.emit('nav', 'podcasts') }),
    full ? lazySection(t('pg.news'), () => podcasts.charts({ genre: '1489', country: podcastStore(), limit: 20 }), (items) => itemShelf(items)) : null,
  ].filter(Boolean);
}

/** News stations: the listener's country first, then stations in the app's language. */
async function newsRadios(limit = 24) {
  const cc = homeCountry();
  const language = { fr: 'french', ar: 'arabic', en: 'english' }[getLang()] || 'french';
  const [local, world] = await Promise.all([radio.byTag('news', { country: cc, limit: 12 }).catch(() => []), radio.byTag('news', { language, limit })]);
  return uniqueBy([...local, ...world], (x) => x.id).slice(0, limit);
}

/* =================================================================== SEARCH */

const find = { root: null, input: null, out: null, chips: null, clear: null, q: '', filter: 'all', token: 0 };
const FILTERS = ['all', 'tracks', 'artists', 'albums', 'playlists', 'radios', 'podcasts', 'full'];

export function renderSearch(root) {
  if (find.root === root) return drawSearch();
  find.root = root;
  find.input = h('input', { class: 'input search-input', type: 'search', dir: 'auto', placeholder: t('search.ph'), autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': t('tab.search') });
  find.clear = h('button', { class: 'search-clear', type: 'button', hidden: true, 'aria-label': t('a.clear'), onclick: () => setQuery('', true) }, icon('close'));
  const run = debounce(() => {
    find.q = find.input.value.trim();
    find.filter = 'all';
    drawSearch();
  }, 220);
  find.input.addEventListener('input', () => {
    find.clear.hidden = !find.input.value;
    run();
  });
  find.input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    run.cancel();
    find.q = find.input.value.trim();
    if (find.q) pushSearch({ q: find.q });
    find.input.blur();
    drawSearch();
  });
  find.chips = h('div', { class: 'chips search-chips', hidden: true });
  find.out = h('div', { class: 'search-out' });
  setKids(root, h('header', { class: 'vhead' }, h('h1', { text: t('tab.search') })), h('div', { class: 'search-bar' }, h('span', { class: 'search-box' }, icon('search'), find.input, find.clear)), find.chips, find.out);
  drawSearch();
}

function setQuery(q, focus) {
  find.input.value = q;
  find.q = q;
  find.clear.hidden = !q;
  find.filter = 'all';
  drawSearch();
  if (focus) find.input.focus();
}

export function focusSearch() {
  if (find.input) find.input.focus({ preventScroll: true });
}

/** Opening an item from search remembers it in "recent searches". */
const fromSearch = (fn) => (it, ...rest) => {
  pushSearch(it);
  fn(it, ...rest);
};

function drawSearch() {
  const q = find.q;
  const token = ++find.token;
  if (!q) {
    find.chips.hidden = true;
    return drawBrowse(token);
  }
  find.chips.hidden = false;
  setKids(find.chips, ...FILTERS.map((f) => chip(t('sf.' + f), { active: find.filter === f, onClick: () => ((find.filter = f), drawSearch()) })));
  const f = find.filter;
  const show = (k) => f === 'all' || f === k;
  const order = ['top', 'tracks', 'artists', 'albums', 'playlists', 'full', 'radios', 'podcasts'];
  const slots = Object.fromEntries(order.map((k) => [k, h('div')]));
  const wait = h('div', { class: 'search-wait' }, spinner());
  setKids(find.out, ...order.filter((k) => (k === 'top' ? f === 'all' : show(k))).map((k) => slots[k]), wait);
  let pending = 0;
  let found = 0;
  const done = () => {
    if (token !== find.token) return;
    if (--pending === 0) {
      wait.remove();
      if (!found) setKids(find.out, emptyState({ iconName: 'search', title: t('search.none'), text: t('search.noneText', { q }) }));
    }
  };
  const fill = (key, node, count) => {
    if (token !== find.token || !count) return;
    found += count;
    setKids(slots[key], node);
  };
  const all = f === 'all';
  let topScore = -1;
  const offerTop = (best, list) => {
    if (!all || !best || best.s <= topScore || token !== find.token) return;
    if (topScore < 0) found++;
    topScore = best.s;
    setKids(slots.top, topResult(best.it, list));
  };

  if (all || ['tracks', 'artists', 'albums', 'playlists'].includes(f)) {
    pending++;
    deezer
      .search(q)
      .then((r) => {
        if (all) {
          const best = bestResult(q, r);
          if (best) best.s += 0.1; // the catalogue wins ties
          offerTop(best, r.tracks);
        }
        if (show('tracks') && r.tracks.length) {
          const list = h('div', { class: 'rows' });
          const items = all ? r.tracks.slice(0, 6) : r.tracks;
          items.forEach((it) => list.appendChild(row(it, { onOpen: fromSearch((x) => openItem(x, r.tracks, t('search.tracks'))), onMenu: menu(), active: isCurrent(it) })));
          fill('tracks', section(t('search.tracks'), list, all && r.tracks.length > 6 ? { onMore: () => ((find.filter = 'tracks'), drawSearch()) } : {}), items.length);
        }
        if (show('artists') && r.artists.length) fill('artists', section(t('search.artists'), all ? roundShelf(r.artists.slice(0, 12), fromSearch(openItem)) : grid(r.artists)), r.artists.length);
        if (show('albums') && r.albums.length) fill('albums', section(t('search.albums'), all ? shelf(r.albums.map((it) => card(it, { onOpen: fromSearch(openItem), onMenu: menu() }))) : grid(r.albums)), r.albums.length);
        if (show('playlists') && r.playlists.length) fill('playlists', section(t('search.playlists'), all ? shelf(r.playlists.map((it) => card(it, { onOpen: fromSearch(openItem), onMenu: menu() }))) : grid(r.playlists)), r.playlists.length);
      })
      .catch(() => {})
      .finally(done);
  }
  if (show('radios')) {
    pending++;
    radio
      .search(q, all ? 12 : 60)
      .then((items) => {
        if (!items.length) return;
        offerTop(bestNamed(q, items), items);
        fill('radios', section(t('search.radios'), all ? trackShelf(items, t('search.radios')) : listOf(items, t('search.radios'))), items.length);
      })
      .catch(() => {})
      .finally(done);
  }
  if (show('podcasts')) {
    pending++;
    podcasts
      .search(q, podcastStore())
      .then((items) => {
        if (!items.length) return;
        offerTop(bestNamed(q, items), items);
        fill('podcasts', section(t('search.podcasts'), all ? shelf(items.slice(0, 12).map((it) => card(it, { onOpen: fromSearch(openItem), onMenu: menu() }))) : grid(items)), items.length);
      })
      .catch(() => {})
      .finally(done);
  }
  if (show('full')) {
    pending++;
    music
      .search(q)
      .then((r) => {
        const items = r.tracks.slice(0, all ? 10 : 40);
        if (items.length) fill('full', section(t('search.full'), all ? trackShelf(items, t('search.full')) : listOf(items, t('search.full')), { sub: t('search.fullSub') }), items.length);
      })
      .catch(() => {})
      .finally(done);
  }
}

function grid(items) {
  return h('div', { class: 'grid' }, items.map((it) => card(it, { onOpen: fromSearch(openItem), onMenu: menu(), sub: it.type === 'artist' ? '' : undefined })));
}

function listOf(items, context) {
  const list = h('div', { class: 'rows' });
  lazyList(list, items, (it) => row(it, { onOpen: fromSearch((x) => openItem(x, items, context)), onMenu: menu() }), { batch: 25 });
  return list;
}

const simplify = (s) => norm(s).replace(/[^a-z0-9\u0600-\u06ff]/g, '');

/** Edit distance between two short strings (typo tolerance for the best match). */
function distance(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** 3: same name, 2: close (prefix or a few typos), 0: unrelated. */
function score(q, name) {
  const a = simplify(q);
  const b = simplify(name);
  if (!a || !b) return 0;
  if (a === b) return 3;
  // A prefix counts fully only when it covers most of the name.
  if (a.length >= 3 && (b.startsWith(a) || a.startsWith(b))) return Math.min(a.length, b.length) / Math.max(a.length, b.length) >= 0.6 ? 2 : 1.5;
  return distance(a, b) <= Math.max(1, Math.floor(Math.max(a.length, b.length) * 0.25)) ? 2 : 0;
}

/** Best match among catalogue results, with a score used to compare with radios and podcasts. */
function bestResult(q, r) {
  const candidates = [];
  // Users' playlists often copy an artist's name: they never outrank a real match.
  const add = (list, kindRank, cap) => list.slice(0, 5).forEach((it) => candidates.push({ it, s: Math.min(cap, score(q, it.title)), kindRank }));
  add(r.artists, 4, 3);
  add(r.tracks, 3, 3);
  add(r.albums, 2, 3);
  r.playlists.slice(0, 5).forEach((it) => candidates.push({ it, s: Math.min(it.editorial ? 3 : 1.5, score(q, it.title)), kindRank: 1 }));
  candidates.sort((x, y) => y.s - x.s || y.kindRank - x.kindRank);
  if (candidates[0] && candidates[0].s > 0) return { it: candidates[0].it, s: candidates[0].s };
  // Not a name: the artist behind most top songs, otherwise the first song.
  const lead = r.artists[0];
  if (lead && r.tracks.slice(0, 5).filter((x) => x.artistId === lead.id).length >= 2) return { it: lead, s: 1 };
  const first = r.tracks[0] || r.artists[0] || r.albums[0];
  return first ? { it: first, s: 0.5 } : null;
}

/**
 * Radios and podcasts take the top spot only when their name is what was
 * typed ("HugoDécrypte - Actus et interviews" is scored on "HugoDécrypte").
 */
function bestNamed(q, list) {
  let best = null;
  for (const it of list.slice(0, 8)) {
    const name = String(it.title || '').split(/\s[-–|:#(]\s?|[#(]/)[0];
    const base = Math.max(score(q, name), score(q, it.title));
    if (base < 2) continue;
    const s = base + (base >= 3 ? 0.5 : 0);
    if (!best || s > best.s) best = { it, s };
  }
  return best;
}

function topResult(it, tracks) {
  const play = h('button', { class: 'top-play', type: 'button', 'aria-label': t('a.play'), onclick: (e) => (e.stopPropagation(), playTop(it, tracks)) }, icon('play'));
  const box = h(
    'div',
    { class: 'top-result top-' + it.type, role: 'button', tabindex: '0', onclick: () => (pushSearch(it), openItem(it, tracks, t('search.top'))) },
    cover(it, 'md'),
    h('strong', { class: 'top-title', text: it.title }),
    h('span', { class: 'top-kind', text: [t('kind.' + it.type), it.type === 'track' || it.type === 'album' || it.type === 'podcast' ? it.artist : ''].filter(Boolean).join(' · ') }),
    play,
  );
  tone(box, it.art, hue(it.title));
  return section(t('search.top'), h('div', { class: 'top-wrap' }, box));
}

async function playTop(it, tracks) {
  if (it.type === 'track' || it.type === 'radio') return playList(tracks, Math.max(0, tracks.indexOf(it)), { context: t('search.top') });
  if (it.type === 'artist') {
    const top = await deezer.artistTop(it.id, 30).catch(() => []);
    if (top.length) playList(top, 0, { context: it.title });
  } else openItem(it);
}

let genreCache = null;
function drawBrowse(token) {
  const recentList = recentSearches();
  let recentBox = null;
  if (recentList.length) {
    const rows = recentList.map((x) =>
      x.q
        ? h('div', { class: 'row-item recent-q', role: 'button', tabindex: '0', onclick: () => setQuery(x.q) }, h('span', { class: 'recent-icon' }, icon('history')), h('div', { class: 'row-main' }, h('div', { class: 'row-title', text: x.q })), iconButton('close', t('a.remove'), (e) => (e.stopPropagation(), removeSearch(x.key), drawSearch()), 'ghost'))
        : h('div', { class: 'recent-item' }, row(x, { onOpen: (it) => openItem(it, it.src ? [it] : null), sub: t('kind.' + x.type) + (x.artist ? ' · ' + x.artist : '') }), iconButton('close', t('a.remove'), () => (removeSearch(x.key), drawSearch()), 'ghost')),
    );
    recentBox = section(t('search.recent'), h('div', { class: 'rows recent-searches' }, rows), { onMore: () => (clearSearches(), drawSearch()) });
    recentBox.querySelector('.sec-more').textContent = t('a.clear');
  }
  const trending = lazySection(
    t('search.trending'),
    () => deezer.chart(chartCountry(), 50).then((l) => artistsOf(l).slice(0, 14)),
    (items) => h('div', { class: 'chips wrap' }, items.map((a) => chip(a.title, { iconName: 'trend', onClick: () => setQuery(a.title) }))),
  );
  const genres = h('div', { class: 'tiles' }, DZ_GENRES.slice(0, 8).map(() => h('div', { class: 'skel skel-tile' })));
  (genreCache ? Promise.resolve(genreCache) : deezer.genres())
    .then((list) => {
      genreCache = list;
      if (token !== find.token) return;
      const byId = new Map(list.map((g) => [g.id, g]));
      setKids(genres, ...DZ_GENRES.filter((id) => byId.has(id)).map((id) => {
        const g = byId.get(id);
        return tile(dzGenreName(g), hue(g.name), () => openDzGenre(g), null, g.picture_medium);
      }));
    })
    .catch(() => setKids(genres, ...GENRES.slice(0, 16).map((g) => tile(genreLabel(g), g.hue, () => openTrackPage({ title: genreLabel(g), load: () => music.trending({ genre: g.id, limit: 60 }) })))));
  setKids(
    find.out,
    recentBox,
    trending,
    section(t('browse.music'), genres),
    section(t('browse.radio'), h('div', { class: 'tiles small' }, RADIO_TAGS.map((x) => tile(t('rt.' + x.tag), x.hue, () => openRadioTag(x.tag), 'radio')))),
    section(t('browse.podcasts'), h('div', { class: 'tiles small' }, PODCAST_GENRES.map((x) => tile(t('pg.' + x.key), x.hue, () => openPodcastGenre(x), 'mic')))),
  );
}

function dzGenreName(g) {
  const k = 'dg.' + g.id;
  const v = t(k);
  return v === k ? g.name : v;
}

/* ================================================================== PAGES */

/** Page with a header tinted by the artwork colour, then the given sections. */
function page({ title, art, round, sub, actions = [], body = [], onClose, headExtra }) {
  const head = h(
    'div',
    { class: 'phero' + (round ? ' round' : '') },
    art ? h('div', { class: 'phero-art' }, art) : null,
    h('h2', { class: 'phero-title', text: title }),
    sub ? (typeof sub === 'string' ? h('p', { class: 'phero-sub', text: sub }) : sub) : null,
    headExtra || null,
    actions.length ? h('div', { class: 'phero-actions' }, actions) : null,
  );
  const content = h('div', { class: 'page' }, head, ...body.filter(Boolean));
  const sheet = openSheet({ title, page: true, body: content, onClose, cls: 'is-media' });
  return { sheet, head, content };
}

function playButtons(getItems, context) {
  const play = h('button', { class: 'btn primary play-big', type: 'button', disabled: true }, icon('play'), t('a.play'));
  const shuffle = h('button', { class: 'icon-btn soft shuffle-btn', type: 'button', disabled: true, 'aria-label': t('a.shuffle') }, icon('shuffle'));
  play.addEventListener('click', () => {
    const items = getItems();
    if (items.length) playList(items, 0, { context, shuffle: false });
  });
  shuffle.addEventListener('click', () => {
    const items = getItems();
    if (items.length) playList(items, Math.floor(Math.random() * items.length), { context, shuffle: true });
  });
  return { play, shuffle, enable: (on) => (play.disabled = shuffle.disabled = !on) };
}

const longDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/* ---------------------------------------------------------- Deezer artist */

function openDzArtist(a) {
  let top = [];
  const pb = playButtons(() => top, a.title);
  const mixBtn = h('button', { class: 'icon-btn soft mix-btn', type: 'button', 'aria-label': t('artist.mix'), title: t('artist.mix') }, icon('sparkle'));
  mixBtn.addEventListener('click', () => playMix({ artistId: a.id, artist: a.title }));
  const topBox = h('div', { class: 'rows' }, skeleton('rows'));
  const moreBtn = h('button', { class: 'btn ghost block', type: 'button', hidden: true, text: t('a.showMore') });
  const latestSec = h('div');
  const albumsSec = h('div');
  const singlesSec = h('div');
  const relatedSec = h('div');
  const subEl = h('p', { class: 'phero-sub' });
  const { head } = page({
    title: a.title,
    art: cover({ ...a, type: 'artist' }, 'xl'),
    round: true,
    sub: subEl,
    actions: [pb.play, pb.shuffle, followButton({ ...a, type: 'artist', source: 'deezer' }), mixBtn],
    body: [section(t('artist.popular'), h('div', null, topBox, moreBtn)), latestSec, albumsSec, singlesSec, relatedSec],
  });
  tone(head, a.art, hue(a.title));
  deezer
    .artist(a.id)
    .then((info) => {
      subEl.textContent = info.fans ? t('count.fans', { n: info.fans }) : '';
      if (!a.art && info.art) {
        setKids(head.querySelector('.phero-art'), cover(info, 'xl'));
        tone(head, info.art);
      }
    })
    .catch(() => {});
  deezer
    .artistTop(a.id, 50)
    .then((list) => {
      top = list;
      pb.enable(list.length > 0);
      if (!list.length) return setKids(topBox, emptyState({ iconName: 'music', title: t('list.empty') }));
      const draw = (n) => setKids(topBox, ...list.slice(0, n).map((it, i) => row(it, { rank: i + 1, onOpen: (x) => openItem(x, list, a.title), onMenu: menu(), active: isCurrent(it) })));
      draw(5);
      if (list.length > 5) {
        moreBtn.hidden = false;
        moreBtn.onclick = () => {
          draw(20);
          moreBtn.hidden = true;
        };
      }
    })
    .catch(() => setKids(topBox, retryBox(() => openDzArtist(a))));
  deezer
    .artistAlbums(a.id)
    .then((list) => {
      if (!list.length) return;
      const albums = list.filter((x) => x.recordType === 'album' || x.recordType === 'compile');
      const singles = list.filter((x) => x.recordType !== 'album' && x.recordType !== 'compile');
      setKids(latestSec, section(t('artist.latest'), h('div', { class: 'latest' }, row(list[0], { onOpen: openItem, sub: [longDate(list[0].date), t('rt2.' + (list[0].recordType || 'album'))].filter(Boolean).join(' · ') }))));
      if (albums.length) setKids(albumsSec, section(t('artist.albums'), itemShelf(albums)));
      if (singles.length) setKids(singlesSec, section(t('artist.singles'), itemShelf(singles)));
    })
    .catch(() => {});
  deezer.related(a.id).then((list) => list.length && setKids(relatedSec, section(t('artist.related'), roundShelf(list)))).catch(() => {});
}

/* ---------------------------------------------------------- Audius artist */

function openAudiusArtist(a) {
  let items = [];
  const pb = playButtons(() => items, a.title);
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  const { head } = page({ title: a.title, art: cover({ ...a, type: 'artist' }, 'xl'), round: true, sub: t('artist.indie'), actions: [pb.play, pb.shuffle, followButton(a)], body: [section(t('artist.tracks'), listEl)] });
  tone(head, a.art, hue(a.title));
  music
    .artistTracks(a.id)
    .then((list) => {
      items = list;
      pb.enable(list.length > 0);
      if (list.length) return setKids(listEl, ...list.map((it) => row(it, { onOpen: (x) => openItem(x, list, a.title), onMenu: menu() })));
      // An empty profile: look for the same artist in the main catalogue.
      setKids(listEl, h('div', { class: 'empty-inline' }, h('p', { text: t('artist.noTracks') }), h('button', { class: 'btn primary', type: 'button', onclick: () => findInCatalogue(a.title) }, icon('search'), t('artist.findCatalogue'))));
    })
    .catch(() => setKids(listEl, retryBox(() => openAudiusArtist(a))));
}

async function findInCatalogue(name) {
  try {
    const r = await deezer.search(name);
    const best = bestResult(name, r);
    if (best && best.it.type === 'artist') return openDzArtist(best.it);
    if (r.artists[0]) return openDzArtist(r.artists[0]);
  } catch { /* fall through */ }
  toast(t('search.none'), { icon: 'search' });
}

/* ------------------------------------------------------------------ album */

function openAlbum(al) {
  let items = [];
  const pb = playButtons(() => items, al.title);
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  const artistBtn = h('button', { class: 'phero-link', type: 'button', text: al.artist || '' });
  artistBtn.addEventListener('click', () => al.artistId && openDzArtist({ type: 'artist', source: 'deezer', id: al.artistId, title: artistBtn.textContent }));
  const metaEl = h('p', { class: 'phero-meta' });
  const albumIt = { ...al, type: 'album', source: 'deezer' };
  const { head, content } = page({ title: al.title, art: cover(albumIt, 'xl'), sub: artistBtn, headExtra: metaEl, actions: [pb.play, pb.shuffle, likeButton(albumIt, 'soft')], body: [listEl] });
  tone(head, al.art, hue(al.title));
  deezer
    .album(al.id)
    .then(({ info, label, tracks }) => {
      items = tracks;
      pb.enable(tracks.length > 0);
      if (!artistBtn.textContent && info.artist) artistBtn.textContent = info.artist;
      if (!al.artistId) al.artistId = info.artistId;
      metaEl.textContent = [t('rt2.' + (info.recordType || 'album')), info.year, t('count.tracks', { n: tracks.length }), fmtTime(tracks.reduce((s, x) => s + (x.duration || 0), 0))].filter(Boolean).join(' · ');
      if (!al.art && info.art) tone(head, info.art);
      listEl.replaceChildren(...tracks.map((it, i) => row(it, { rank: i + 1, noArt: true, sub: it.artist, onOpen: (x) => openItem(x, tracks, al.title), onMenu: menu(), active: isCurrent(it) })));
      if (label || info.date) content.appendChild(h('p', { class: 'album-label', text: [longDate(info.date), label ? '℗ ' + label : ''].filter(Boolean).join('\n') }));
    })
    .catch(() => setKids(listEl, retryBox(() => openAlbum(al))));
}

/* --------------------------------------------------------------- playlist */

function openDzPlaylist(pl, { ranked } = {}) {
  let items = [];
  const pb = playButtons(() => items, pl.title);
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  const metaEl = h('p', { class: 'phero-meta' });
  const plIt = { ...pl, type: 'playlist', source: 'deezer' };
  const isChart = ranked || Object.values(CHARTS).some((id) => 'dz' + id === pl.id);
  const { head } = page({ title: pl.title, art: cover(plIt, 'xl'), sub: pl.artist || '', headExtra: metaEl, actions: [pb.play, pb.shuffle, likeButton(plIt, 'soft')], body: [listEl] });
  tone(head, pl.art, hue(pl.title));
  deezer
    .playlist(pl.id)
    .then(({ info, tracks }) => {
      items = tracks;
      pb.enable(tracks.length > 0);
      if (!pl.art && info.art) {
        setKids(head.querySelector('.phero-art'), cover(info, 'xl'));
        tone(head, info.art);
      }
      if (!pl.artist && info.artist) head.querySelector('.phero-sub') && (head.querySelector('.phero-sub').textContent = info.artist);
      metaEl.textContent = [t('count.tracks', { n: tracks.length }), fmtTime(tracks.reduce((s, x) => s + (x.duration || 0), 0))].join(' · ');
      listEl.replaceChildren();
      lazyList(listEl, tracks, (it, i) => row(it, { rank: isChart ? i + 1 : undefined, onOpen: (x) => openItem(x, tracks, pl.title), onMenu: menu(), active: isCurrent(it) }), { batch: 30 });
    })
    .catch(() => setKids(listEl, retryBox(() => openDzPlaylist(pl, { ranked }))));
}

function openAudiusPlaylist(pl) {
  openTrackPage({ title: pl.title, sub: pl.artist, art: pl, load: () => music.playlistTracks(pl.id), item: pl });
}

function openDzGenre(g) {
  const title = dzGenreName(g);
  let items = [];
  const pb = playButtons(() => items, title);
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  const artistsSec = h('div');
  const { head } = page({ title, art: cover({ type: 'genre', id: g.id, title, art: g.picture_xl || g.picture_big }, 'xl'), sub: t('genre.sub'), actions: [pb.play, pb.shuffle], body: [section(t('genre.top'), listEl), artistsSec] });
  tone(head, g.picture_xl || g.picture_big, hue(g.name));
  deezer
    .genreChart(g.id, 50)
    .then((list) => {
      items = list;
      pb.enable(list.length > 0);
      setKids(listEl, ...list.map((it, i) => row(it, { rank: i + 1, onOpen: (x) => openItem(x, list, title), onMenu: menu() })));
    })
    .catch(() => setKids(listEl, retryBox(() => openDzGenre(g))));
  deezer.genreArtists(g.id).then((list) => list.length && setKids(artistsSec, section(t('genre.artists'), roundShelf(list.slice(0, 20))))).catch(() => {});
}

/** Generic page for a list of tracks (independent artists, history, liked songs, own playlists). */
function openTrackPage({ title, sub, art, load, actions, likedPage, playlistId, item }) {
  let items = [];
  const pb = playButtons(() => items, title);
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  const metaEl = h('p', { class: 'phero-meta' });
  const btns = [pb.play, pb.shuffle];
  if (item && item.type === 'playlist') btns.push(likeButton(item, 'soft'));
  if (actions) btns.push(actions);
  const artNode = playlistId
    ? h('div', { class: 'mosaic-slot' }, mosaic((getPlaylist(playlistId) || { items: [] }).items, 'xl'))
    : likedPage
      ? h('div', { class: 'cover cover-xl liked-cover' }, icon('heartFill'))
      : art
        ? cover(art, 'xl')
        : null;
  const offs = [];
  const { head } = page({ title, art: artNode, sub, headExtra: metaEl, actions: btns, body: [listEl], onClose: () => offs.forEach((f) => f()) });
  tone(head, art && art.art, likedPage ? 260 : hue(title));
  const draw = () => {
    pb.enable(items.length > 0);
    metaEl.textContent = items.length ? t('count.tracks', { n: items.length }) : '';
    if (playlistId) setKids(artNode, mosaic(items, 'xl'));
    if (!items.length) return setKids(listEl, emptyState({ iconName: 'music', title: t(likedPage ? 'lib.noLiked' : playlistId ? 'lib.emptyPlaylist' : 'list.empty'), text: likedPage ? t('lib.noLikedText') : playlistId ? t('lib.emptyPlaylistText') : '' }));
    listEl.replaceChildren();
    lazyList(listEl, items, (it) => row(it, { onOpen: (x) => openItem(x, items, title), onMenu: playlistId ? (x) => itemMenu(x, { playlistId, index: items.indexOf(x) }) : menu(), active: isCurrent(it) }), { batch: 30 });
  };
  const reload = () => load().then((x) => ((items = x || []), draw()));
  if (likedPage) offs.push(bus.on('likes', reload));
  if (playlistId) offs.push(bus.on('playlists', reload));
  reload().catch(() => setKids(listEl, retryBox(reload)));
}

/* Keep the "now playing" marks of open lists in step with the player. */
bus.on('playstate', () => {
  const cur = current();
  document.querySelectorAll('.row-item').forEach((el) => el.classList.toggle('active', !!cur && el.dataset.key === keyOf(cur)));
});

/* ==================================================================== RADIO */

const radioState = { country: '' };

export function renderRadio(root) {
  const cc = radioState.country || homeCountry();
  radioState.country = cc;
  const codes = Array.from(new Set([homeCountry(), ...COUNTRIES]));
  const chips = h('div', { class: 'chips' }, codes.map((c) => chip(countryName(c), { active: c === cc, onClick: () => ((radioState.country = c), renderRadio(root)) })));
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  radio
    .byCountry(cc, 150)
    .then((items) => {
      if (!items.length) return setKids(listEl, emptyState({ iconName: 'radio', title: t('radio.none'), text: t('radio.noneText') }));
      listEl.replaceChildren();
      lazyList(listEl, items, (it) => row(it, { onOpen: (x) => openItem(x, items, countryName(cc)), onMenu: menu() }), { batch: 30 });
    })
    .catch(() => setKids(listEl, retryBox(() => renderRadio(root))));
  setKids(
    root,
    h('header', { class: 'vhead' }, h('h1', { text: t('tab.radio') })),
    chips,
    lazySection(t('home.news'), () => newsRadios(), (items) => trackShelf(items, t('home.news'))),
    section(t('radio.categories'), h('div', { class: 'tiles small' }, RADIO_TAGS.slice(0, 12).map((x) => tile(t('rt.' + x.tag), x.hue, () => openRadioTag(x.tag, cc), 'radio')))),
    section(t('radio.stations', { country: countryName(cc) }), listEl),
  );
  setTimeout(() => {
    const active = chips.querySelector('.chip.active');
    if (active) active.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, 0);
}

function openRadioTag(tag, country) {
  openStations({
    title: t('rt.' + tag),
    load: async () => {
      const local = country ? await radio.byTag(tag, { country, limit: 40 }).catch(() => []) : [];
      const world = await radio.byTag(tag, { limit: 100 });
      return uniqueBy([...local, ...world], (x) => x.id);
    },
  });
}

function openStations({ title, load }) {
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  openSheet({ title, page: true, body: h('div', { class: 'page' }, h('h2', { class: 'page-title', text: title }), listEl) });
  load()
    .then((items) => {
      if (!items.length) return setKids(listEl, emptyState({ iconName: 'radio', title: t('radio.none'), text: t('radio.noneText') }));
      listEl.replaceChildren();
      lazyList(listEl, items, (it) => row(it, { onOpen: (x) => openItem(x, items, title), onMenu: menu() }), { batch: 30 });
    })
    .catch(() => setKids(listEl, emptyState({ iconName: 'alert', title: t('e.load'), text: t('e.loadText') })));
}

/* ================================================================= PODCASTS */

const podState = { genre: '1489' };

export function renderPodcasts(root) {
  const g = PODCAST_GENRES.find((x) => x.id === podState.genre) || PODCAST_GENRES[0];
  const chips = h('div', { class: 'chips' }, PODCAST_GENRES.map((x) => chip(t('pg.' + x.key), { active: x.id === g.id, onClick: () => ((podState.genre = x.id), renderPodcasts(root)) })));
  const mine = liked('podcast');
  const gridEl = h('div', { class: 'grid' }, Array.from({ length: 6 }, () => h('div', { class: 'skel skel-card' })));
  podcasts
    .charts({ genre: g.id, country: podcastStore(), limit: 50 })
    .then((items) => setKids(gridEl, ...(items.length ? items.map((it) => card(it, { onOpen: openItem, onMenu: menu() })) : [emptyState({ iconName: 'mic', title: t('pod.none') })])))
    .catch(() => setKids(gridEl, retryBox(() => renderPodcasts(root))));
  setKids(root, h('header', { class: 'vhead' }, h('h1', { text: t('tab.podcasts') })), mine.length ? section(t('pod.mine'), itemShelf(mine)) : null, chips, section(t('pod.top', { cat: t('pg.' + g.key) }), gridEl));
}

function openPodcastGenre(g) {
  podState.genre = g.id;
  bus.emit('nav', 'podcasts');
}

function openPodcast(pod) {
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  const metaEl = h('p', { class: 'phero-meta' });
  const subEl = h('p', { class: 'phero-sub', text: pod.artist || '' });
  const linkBtn = pod.link ? h('a', { class: 'btn soft', href: pod.link, target: '_blank', rel: 'noopener' }, icon('external'), 'Apple Podcasts') : null;
  const { head } = page({ title: pod.title, art: cover(pod, 'xl'), sub: subEl, headExtra: metaEl, actions: [followButton(pod), linkBtn].filter(Boolean), body: [listEl] });
  tone(head, pod.art, hue(pod.title));
  const full = pod.feed ? Promise.resolve(pod) : podcasts.lookup(pod.id, podcastStore()).catch(() => pod);
  full
    .then((p) => {
      const merged = { ...pod, ...p, art: pod.art || p.art };
      if (!subEl.textContent && merged.artist) subEl.textContent = merged.artist;
      return podcasts.episodes(merged, podcastStore()).then((res) => ({ p: merged, res }));
    })
    .then(({ p, res }) => {
      metaEl.textContent = t('count.episodes', { n: res.episodes.length });
      if (!res.episodes.length) return setKids(listEl, emptyState({ iconName: 'mic', title: t('pod.noEpisodes') }));
      listEl.replaceChildren();
      lazyList(listEl, res.episodes, (it) => row(it, { onOpen: (x) => openItem(x, res.episodes, p.title), onMenu: menu() }), { batch: 25 });
    })
    .catch(() => setKids(listEl, emptyState({ iconName: 'alert', title: t('pod.blocked'), text: t('pod.blockedText') }), pod.link ? h('a', { class: 'btn primary block', href: pod.link, target: '_blank', rel: 'noopener' }, icon('external'), t('pod.openApple')) : null));
}

function followButton(it) {
  const btn = h('button', { class: 'btn soft', type: 'button' });
  const draw = () => setKids(btn, icon(isLiked(it) ? 'check' : 'plus'), t(isLiked(it) ? 'a.following' : it.type === 'artist' ? 'a.followArtist' : 'a.follow'));
  btn.addEventListener('click', () => {
    toggleLike(it);
    draw();
  });
  draw();
  return btn;
}

/* ================================================================== LIBRARY */

export function renderLibrary(root) {
  const lists = myPlaylists();
  const line = (ic, hueValue, title, n, fn) =>
    h('button', { class: 'lib-line', type: 'button', onclick: fn }, h('span', { class: 'lib-icon', style: { '--h': String(hueValue), '--h2': String((hueValue + 40) % 360) } }, icon(ic)), h('span', { class: 'lib-text' }, h('strong', { text: title }), h('span', { text: t('count.items', { n }) })), icon('chevronRight', 'flip-rtl lib-chev'));
  const newList = () => askName(t('lib.newPlaylist'), '', (name) => (createPlaylist(name), toast(t('toast.created'), { icon: 'check' }), renderLibrary(root)));
  setKids(
    root,
    h('header', { class: 'vhead' }, h('h1', { text: t('tab.library') }), h('div', { class: 'vhead-actions' }, iconButton('plus', t('lib.newPlaylist'), newList, 'soft'), iconButton('sliders', t('settings.title'), () => openSettings(), 'soft'))),
    h(
      'div',
      { class: 'lib-lines' },
      line('heartFill', 260, t('lib.liked'), liked('track').length, () => openLiked()),
      line('disc', 20, t('lib.albums'), liked('album').length, () => openSaved('album', t('lib.albums'))),
      line('user', 160, t('lib.artists'), liked('artist').length, () => openSaved('artist', t('lib.artists'))),
      line('library', 300, t('lib.savedPlaylists'), liked('playlist').length, () => openSaved('playlist', t('lib.savedPlaylists'))),
      line('radio', 40, t('lib.radios'), liked('radio').length, () => openSaved('radio', t('lib.radios'))),
      line('mic', 330, t('lib.podcasts'), liked('podcast').length, () => openSaved('podcast', t('lib.podcasts'))),
      line('history', 200, t('lib.history'), recent().length, () => openHistory()),
    ),
    section(
      t('lib.playlists'),
      lists.length
        ? h('div', { class: 'grid' }, lists.map((p) => h('button', { class: 'card card-mylist', type: 'button', onclick: () => openMyPlaylist(p.id) }, h('div', { class: 'card-art' }, mosaic(p.items, 'lg')), h('span', { class: 'card-title', text: p.name }), h('span', { class: 'card-sub', text: t('count.tracks', { n: p.items.length }) }))))
        : emptyState({ iconName: 'library', title: t('lib.noPlaylists'), text: t('lib.noPlaylistsText'), action: { label: t('lib.newPlaylist'), icon: 'plus', fn: newList } }),
    ),
  );
}

function openLiked() {
  openTrackPage({ title: t('lib.liked'), load: () => Promise.resolve(liked('track')), likedPage: true });
}

function openHistory() {
  openTrackPage({
    title: t('lib.history'),
    load: () => Promise.resolve(recent()),
    actions: iconButton('trash', t('a.clear'), async () => {
      if (await confirmDialog({ title: t('lib.clearHistory'), confirm: t('a.clear'), danger: true })) {
        clearHistory();
        history.back();
      }
    }, 'soft'),
  });
}

function openSaved(type, title) {
  const items = liked(type);
  const body = [h('h2', { class: 'page-title', text: title })];
  if (!items.length) body.push(emptyState({ iconName: type === 'radio' ? 'radio' : type === 'podcast' ? 'mic' : type === 'album' ? 'disc' : 'user', title: t('lib.emptySaved'), text: t('lib.emptySavedText') }));
  else if (type === 'radio') {
    const list = h('div', { class: 'rows' });
    lazyList(list, items, (it) => row(it, { onOpen: (x) => openItem(x, items, title), onMenu: menu() }));
    body.push(list);
  } else body.push(h('div', { class: 'grid' }, items.map((it) => card(it, { onOpen: openItem, onMenu: menu(), sub: type === 'artist' ? '' : undefined }))));
  openSheet({ title, page: true, body: h('div', { class: 'page' }, ...body) });
}

function openMyPlaylist(id) {
  const p = getPlaylist(id);
  if (!p) return;
  openTrackPage({
    title: p.name,
    sub: t('lib.mine'),
    load: () => Promise.resolve((getPlaylist(id) || { items: [] }).items),
    playlistId: id,
    actions: iconButton('more', t('a.more'), () =>
      openActions({
        title: p.name,
        actions: [
          { label: t('lib.rename'), icon: 'edit', onSelect: () => askName(t('lib.rename'), p.name, (name) => renamePlaylist(id, name)) },
          {
            label: t('lib.deletePlaylist'),
            icon: 'trash',
            danger: true,
            onSelect: async () => {
              if (await confirmDialog({ title: t('lib.deletePlaylist'), message: p.name, confirm: t('a.delete'), danger: true })) {
                deletePlaylist(id);
                history.back();
              }
            },
          },
        ],
      }), 'soft'),
  });
}

/* ================================================================= SETTINGS */

export function openSettings() {
  const body = h('div', { class: 'settings' });
  const select = (value, options, onChange, label) => {
    const el = h('select', { class: 'select', 'aria-label': label }, options.map(([v, text]) => h('option', { value: v, selected: v === value, text })));
    el.addEventListener('change', () => onChange(el.value));
    return h('span', { class: 'select-wrap' }, el, icon('chevronDown'));
  };
  const apps = fullLinks({ title: '', artist: '' });
  setKids(
    body,
    group(t('settings.general'), [
      { icon: 'globe', label: t('settings.lang'), control: select(settings.lang, [['auto', t('settings.auto')], ['fr', 'Français'], ['en', 'English'], ['ar', 'العربية']], (v) => (saveSettings({ lang: v }), location.reload()), t('settings.lang')) },
      { icon: 'trend', label: t('settings.country'), control: select(settings.country, [['', t('settings.auto') + ' (' + countryName(homeCountry()) + ')'], ...COUNTRIES.map((c) => [c, countryName(c)])], (v) => (saveSettings({ country: v }), bus.emit('refresh')), t('settings.country')) },
    ]),
    group(t('settings.listening'), [
      { icon: 'video', label: t('settings.fullTracks'), hint: t('settings.fullTracksHint'), control: switchControl(settings.fullTracks !== false, (v) => saveSettings({ fullTracks: v }), t('settings.fullTracks')) },
      { icon: 'key', label: t('settings.ytKey'), value: settings.ytKey ? t('settings.ytKeySet') : t('settings.ytKeyNone'), onClick: () => openKeySheet() },
      { icon: 'headphones', label: t('settings.fullApp'), control: select(settings.fullApp || '', [['', t('settings.ask')], ...apps.map((a) => [a.id, a.name])], (v) => saveSettings({ fullApp: v }), t('settings.fullApp')) },
    ], t('settings.previewNote')),
    group(t('settings.about'), [
      { icon: 'phone', label: t('install.title'), onClick: () => openInstallGuide() },
      { icon: 'history', label: t('lib.clearHistory'), onClick: async () => (await confirmDialog({ title: t('lib.clearHistory'), confirm: t('a.clear'), danger: true })) && clearHistory() },
      {
        icon: 'trash',
        label: t('settings.reset'),
        danger: true,
        onClick: async () => {
          if (await confirmDialog({ title: t('settings.reset'), message: t('settings.resetText'), confirm: t('a.delete'), danger: true })) {
            resetAll();
            location.reload();
          }
        },
      },
    ], t('settings.sources')),
  );
  openSheet({ title: t('settings.title'), page: true, body });
}

/* ============================================================ YOUTUBE KEY */

const KEY_HELP = 'https://console.cloud.google.com/apis/library/youtube.googleapis.com';
const KEY_PAGE = 'https://console.cloud.google.com/apis/credentials';

/**
 * The listener's own YouTube key (free): the most reliable way to find the
 * video of every song. Step-by-step help, then a check before saving.
 */
export function openKeySheet() {
  const { wrap, input } = field({ label: t('key.label'), id: 'yt-key', value: settings.ytKey || '', placeholder: 'AIza…', ltr: true });
  const status = h('p', { class: 'key-status', role: 'status' });
  const step = (n, text, link) =>
    h('li', { class: 'key-step' }, h('span', { class: 'key-n', text: String(n) }), h('span', { class: 'key-text' }, h('span', { text }), link ? h('a', { class: 'key-link', href: link.url, target: '_blank', rel: 'noopener', text: link.label }) : null));
  const save = h('button', { class: 'btn primary lg block', type: 'submit', text: t('key.save') });
  const remove = settings.ytKey ? h('button', { class: 'btn ghost block', type: 'button', text: t('key.remove') }) : null;
  const form = h(
    'form',
    { class: 'key-form', novalidate: true },
    h('p', { class: 'key-intro', text: t('key.intro') }),
    h('ol', { class: 'key-steps' }, step(1, t('key.step1'), { url: KEY_HELP, label: t('key.open1') }), step(2, t('key.step2'), { url: KEY_PAGE, label: t('key.open2') }), step(3, t('key.step3'))),
    wrap,
    status,
    save,
    remove,
    h('p', { class: 'key-note', text: t('key.note') }),
  );
  let sheet = null;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = input.value.trim().replace(/\s+/g, '');
    if (!key) return void (status.textContent = t('key.empty'));
    save.disabled = true;
    status.className = 'key-status';
    status.textContent = t('key.checking');
    const r = await checkKey(key);
    save.disabled = false;
    if (!r.ok) {
      status.className = 'key-status bad';
      status.textContent = t(r.reason === 'quota' ? 'key.quota' : r.reason === 'invalid' ? 'key.invalid' : 'key.network');
      return;
    }
    saveSettings({ ytKey: key });
    toast(t('key.ok'), { icon: 'check' });
    if (sheet) sheet.close();
  });
  if (remove) {
    remove.addEventListener('click', () => {
      saveSettings({ ytKey: '' });
      toast(t('key.removed'), { icon: 'check' });
      if (sheet) sheet.close();
    });
  }
  sheet = openSheet({ title: t('key.title'), body: form, page: true });
}
