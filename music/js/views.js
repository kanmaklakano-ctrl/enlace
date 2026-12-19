// Screens: Home, Search (with Browse), Radio, Podcasts, Library, and the
// pages they open (genre, playlist, artist, podcast, station lists).

import { h, setKids, debounce, fmtTime } from './util.js';
import { icon, logoMark } from './icons.js';
import { t, getLang } from './i18n.js';
import { music, radio, podcasts, GENRES, RADIO_TAGS, COUNTRIES, PODCAST_GENRES } from './api.js';
import {
  bus, settings, saveSettings, liked, recent, myPlaylists, getPlaylist, createPlaylist, addToPlaylist,
  removeFromPlaylist, renamePlaylist, deletePlaylist, toggleLike, isLiked, keyOf, clearHistory, resetAll,
} from './library.js';
import { playList, playNext, addToQueue, isCurrent, shareItem, current } from './player.js';
import { cover, card, row, tile, section, shelf, likeButton } from './cards.js';
import { openSheet, openActions, confirmDialog, toast, chip, emptyState, spinner, lazyList, group, field, iconButton } from './ui.js';
import { openInstallGuide } from './install.js';

/* ----------------------------------------------------------------- helpers */

export function homeCountry() {
  if (settings.country) return settings.country;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz === 'Africa/Casablanca' || tz === 'Africa/El_Aaiun') return 'MA';
    const map = { 'Africa/Algiers': 'DZ', 'Africa/Tunis': 'TN', 'Africa/Cairo': 'EG', 'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Europe/Paris': 'FR', 'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH', 'America/Montreal': 'CA', 'America/Toronto': 'CA' };
    if (map[tz]) return map[tz];
  } catch { /* ignore */ }
  const region = (navigator.language || '').split('-')[1];
  return region && COUNTRIES.includes(region.toUpperCase()) ? region.toUpperCase() : 'FR';
}

export function countryName(code) {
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

const genreLabel = (g) => t('g.' + g.id.replace(/[^A-Za-z]/g, '').toLowerCase()) || g.id;

/** A placeholder that fills itself once `load()` resolves; hidden when it gives nothing. */
function lazySection(title, load, render, opts = {}) {
  const body = h('div', { class: 'sec-body' }, skeleton(opts.skeleton || 'shelf'));
  const sec = section(title, body, opts);
  load()
    .then((items) => {
      if (!items || (Array.isArray(items) && !items.length)) return sec.remove();
      setKids(body, render(items));
    })
    .catch(() => {
      setKids(body, h('button', { class: 'retry', type: 'button', onclick: () => sec.replaceWith(lazySection(title, load, render, opts)) }, icon('alert'), t('e.load')));
    });
  return sec;
}

function skeleton(kind) {
  if (kind === 'rows') return h('div', { class: 'skel-rows' }, Array.from({ length: 5 }, () => h('div', { class: 'skel skel-row' })));
  return h('div', { class: 'shelf' }, Array.from({ length: 4 }, () => h('div', { class: 'skel skel-card' })));
}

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
  if (it.type === 'playlist') return openTrackPage({ title: it.title, sub: it.artist, art: it, load: () => music.playlistTracks(it.id), item: it });
  if (it.type === 'artist') return openArtist(it);
  if (it.type === 'podcast') return openPodcast(it);
  if (it.type === 'mylist') return openMyPlaylist(it.id);
}

const menuFor = (context, extra) => (it) => itemMenu(it, { context, ...extra });

export function itemMenu(it, { from, playlistId, index } = {}) {
  const playable = it.type === 'track' || it.type === 'radio' || it.type === 'episode';
  const liked = isLiked(it);
  openActions({
    title: it.title,
    subtitle: it.artist,
    actions: [
      playable && from !== 'player' ? { label: t('m.playNext'), icon: 'queue', onSelect: () => playNext(it) } : null,
      playable && from !== 'player' ? { label: t('m.addQueue'), icon: 'addList', onSelect: () => addToQueue(it) } : null,
      it.type === 'track' || it.type === 'episode' ? { label: t('m.addPlaylist'), icon: 'plus', onSelect: () => pickPlaylist(it) } : null,
      { label: t(liked ? 'a.unlike' : likeLabel(it)), icon: liked ? 'heartFill' : 'heart', now: true, onSelect: () => toggleLike(it) },
      it.type === 'track' && it.artistId ? { label: t('m.artist'), icon: 'user', onSelect: () => openArtist({ type: 'artist', id: it.artistId, title: it.artist }) } : null,
      it.type === 'episode' && it.podcastId ? { label: t('m.podcast'), icon: 'mic', onSelect: () => openPodcast({ type: 'podcast', id: it.podcastId, title: it.artist, art: it.art }) } : null,
      playlistId ? { label: t('m.removeFromList'), icon: 'trash', danger: true, onSelect: () => (removeFromPlaylist(playlistId, index), toast(t('toast.removed'), { icon: 'trash' })) } : null,
      it.link || it.homepage ? { label: t('m.share'), icon: 'share', now: true, onSelect: () => shareItem(it) } : null,
    ],
  });
}

const likeLabel = (it) => (it.type === 'podcast' ? 'a.follow' : it.type === 'artist' ? 'a.followArtist' : 'a.like');

function pickPlaylist(it) {
  const lists = myPlaylists();
  openActions({
    title: t('m.addPlaylist'),
    actions: [
      {
        label: t('lib.newPlaylist'),
        icon: 'plus',
        onSelect: () =>
          askName(t('lib.newPlaylist'), '', (name) => {
            createPlaylist(name, it);
            toast(t('toast.addedTo', { name }), { icon: 'check' });
          }),
      },
      ...lists.map((p) => ({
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

/* ===================================================================== HOME */

export function renderHome(root) {
  const hour = new Date().getHours();
  const hello = t(hour < 5 ? 'home.night' : hour < 12 ? 'home.morning' : hour < 18 ? 'home.afternoon' : 'home.evening');
  const cc = homeCountry();
  const parts = [
    h(
      'header',
      { class: 'top' },
      h('div', { class: 'brand' }, logoMark(), h('span', { class: 'brand-name', text: 'Flux' }), h('span', { class: 'brand-tag', text: 'Music' })),
      iconButton('sliders', t('settings.title'), () => openSettings(), 'soft'),
    ),
    h('h1', { class: 'hello', text: hello }),
    quickGrid(),
    lazySection(t('home.trending'), () => music.trending({ limit: 30 }), (items) => shelf(items.map((it) => card(it, { onOpen: (x) => openItem(x, items, t('home.trending')), onMenu: menuFor() }))), {
      onMore: () => openTrackPage({ title: t('home.trending'), load: () => music.trending({ limit: 60 }) }),
    }),
    lazySection(t('home.radioCountry', { country: countryName(cc) }), () => radio.byCountry(cc, 24), (items) => shelf(items.map((it) => card(it, { onOpen: (x) => openItem(x, items, countryName(cc)), onMenu: menuFor() }))), {
      onMore: () => openStations({ title: t('home.radioCountry', { country: countryName(cc) }), load: () => radio.byCountry(cc, 120) }),
    }),
    lazySection(t('home.news'), () => newsRadios(), (items) => shelf(items.map((it) => card(it, { onOpen: (x) => openItem(x, items, t('home.news')), onMenu: menuFor() }))), {
      onMore: () => openStations({ title: t('home.news'), load: () => newsRadios(80) }),
    }),
  ];
  for (const id of ['Hip-Hop/Rap', 'Pop', 'World', 'Electronic', 'Lo-Fi', 'R&B/Soul']) {
    const g = GENRES.find((x) => x.id === id);
    const title = genreLabel(g);
    parts.push(
      lazySection(title, () => music.trending({ genre: id, limit: 20 }), (items) => shelf(items.map((it) => card(it, { onOpen: (x) => openItem(x, items, title), onMenu: menuFor() }))), {
        onMore: () => openGenre(g),
      }),
    );
  }
  parts.push(
    lazySection(t('home.playlists'), () => music.playlists(20), (items) => shelf(items.map((it) => card(it, { onOpen: openItem, onMenu: menuFor() })))),
    lazySection(t('home.podcasts'), () => podcasts.charts({ country: podcastStore(), limit: 20 }), (items) => shelf(items.map((it) => card(it, { onOpen: openItem, onMenu: menuFor() }))), {
      onMore: () => bus.emit('nav', 'podcasts'),
    }),
    h('p', { class: 'legal', text: t('legal') }),
  );
  setKids(root, ...parts);
}

/** News stations: the listener's country first, then stations in the app's language. */
async function newsRadios(limit = 24) {
  const cc = homeCountry();
  const language = { fr: 'french', ar: 'arabic', en: 'english' }[getLang()] || 'french';
  const [local, world] = await Promise.all([radio.byTag('news', { country: cc, limit: 12 }).catch(() => []), radio.byTag('news', { language, limit })]);
  const seen = new Set();
  return [...local, ...world].filter((x) => !seen.has(x.id) && seen.add(x.id)).slice(0, limit);
}

/** Spotify-style grid of the last things played. */
function quickGrid() {
  const items = recent().slice(0, 6);
  if (!items.length) {
    return h(
      'div',
      { class: 'quick quick-empty' },
      tile(t('lib.liked'), 260, () => openLiked(), 'heartFill'),
      tile(t('tab.radio'), 20, () => bus.emit('nav', 'radio'), 'radio'),
      tile(t('home.news'), 210, () => openStations({ title: t('home.news'), load: () => newsRadios(80) }), 'news'),
      tile(t('tab.podcasts'), 300, () => bus.emit('nav', 'podcasts'), 'mic'),
    );
  }
  return h(
    'div',
    { class: 'quick' },
    items.map((it) =>
      h(
        'button',
        { class: 'quick-item' + (isCurrent(it) ? ' active' : ''), type: 'button', onclick: () => openItem(it, items.filter((x) => x.src), t('home.recent')) },
        cover(it, 'sm'),
        h('span', { class: 'quick-title', text: it.title }),
      ),
    ),
  );
}

/* =================================================================== SEARCH */

const find = { root: null, input: null, out: null, q: '' };

export function renderSearch(root) {
  if (find.root === root) return drawSearch();
  find.root = root;
  find.input = h('input', { class: 'input search-input', type: 'search', dir: 'auto', placeholder: t('search.ph'), autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': t('tab.search') });
  const clearBtn = h('button', { class: 'search-clear', type: 'button', hidden: true, 'aria-label': t('a.clear'), onclick: () => ((find.input.value = ''), (find.q = ''), (clearBtn.hidden = true), drawSearch(), find.input.focus()) }, icon('close'));
  const run = debounce(() => {
    find.q = find.input.value.trim();
    drawSearch();
  }, 350);
  find.input.addEventListener('input', () => {
    clearBtn.hidden = !find.input.value;
    run();
  });
  find.input.addEventListener('keydown', (e) => e.key === 'Enter' && find.input.blur());
  find.out = h('div', { class: 'search-out' });
  setKids(root, h('header', { class: 'vhead' }, h('h1', { text: t('tab.search') })), h('div', { class: 'search-bar' }, h('span', { class: 'search-box' }, icon('search'), find.input, clearBtn)), find.out);
  drawSearch();
}

let searchToken = 0;
function drawSearch() {
  const q = find.q;
  const out = find.out;
  const token = ++searchToken;
  if (!q) {
    setKids(
      out,
      section(t('browse.music'), h('div', { class: 'tiles' }, GENRES.map((g) => tile(genreLabel(g), g.hue, () => openGenre(g))))),
      section(t('browse.radio'), h('div', { class: 'tiles' }, RADIO_TAGS.map((x) => tile(t('rt.' + x.tag), x.hue, () => openRadioTag(x.tag), 'radio')))),
      section(t('browse.podcasts'), h('div', { class: 'tiles' }, PODCAST_GENRES.map((x) => tile(t('pg.' + x.key), x.hue, () => openPodcastGenre(x), 'mic')))),
    );
    return;
  }
  setKids(out, h('div', { class: 'search-wait' }, spinner()));
  Promise.all([music.search(q).catch(() => ({ tracks: [], artists: [], playlists: [] })), radio.search(q, 20).catch(() => []), podcasts.search(q, podcastStore()).catch(() => [])]).then(([m, radios, pods]) => {
    if (token !== searchToken) return;
    const parts = [];
    if (m.tracks.length) {
      const list = h('div', { class: 'rows' });
      lazyList(list, m.tracks.slice(0, 30), (it) => row(it, { onOpen: (x) => openItem(x, m.tracks, t('search.tracks')), onMenu: menuFor() }), { batch: 10 });
      parts.push(section(t('search.tracks'), list));
    }
    if (m.artists.length) parts.push(section(t('search.artists'), shelf(m.artists.map((it) => card(it, { onOpen: openItem, sub: t('count.followers', { n: it.followers }) })))));
    if (radios.length) parts.push(section(t('search.radios'), shelf(radios.map((it) => card(it, { onOpen: (x) => openItem(x, radios, t('search.radios')), onMenu: menuFor() })))));
    if (pods.length) parts.push(section(t('search.podcasts'), shelf(pods.map((it) => card(it, { onOpen: openItem, onMenu: menuFor() })))));
    if (m.playlists.length) parts.push(section(t('search.playlists'), shelf(m.playlists.map((it) => card(it, { onOpen: openItem, onMenu: menuFor() })))));
    setKids(out, ...(parts.length ? parts : [emptyState({ iconName: 'search', title: t('search.none'), text: t('search.noneText', { q }) })]));
  });
}

export function focusSearch() {
  if (find.input) find.input.focus({ preventScroll: true });
}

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
      lazyList(listEl, items, (it) => row(it, { onOpen: (x) => openItem(x, items, countryName(cc)), onMenu: menuFor() }), { batch: 30 });
    })
    .catch(() => setKids(listEl, retryBox(() => renderRadio(root))));
  setKids(
    root,
    h('header', { class: 'vhead' }, h('h1', { text: t('tab.radio') })),
    chips,
    section(t('radio.categories'), h('div', { class: 'tiles small' }, RADIO_TAGS.slice(0, 12).map((x) => tile(t('rt.' + x.tag), x.hue, () => openRadioTag(x.tag, cc), 'radio')))),
    section(t('radio.stations', { country: countryName(cc) }), listEl),
    lazySection(t('radio.world'), () => radio.top(30), (items) => shelf(items.map((it) => card(it, { onOpen: (x) => openItem(x, items, t('radio.world')), onMenu: menuFor() })))),
  );
  setTimeout(() => {
    const active = chips.querySelector('.chip.active');
    if (active) active.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, 0);
}

function retryBox(fn) {
  return h('button', { class: 'retry', type: 'button', onclick: fn }, icon('alert'), t('e.load'));
}

function openRadioTag(tag, country) {
  const title = t('rt.' + tag);
  openStations({
    title,
    load: async () => {
      const local = country ? await radio.byTag(tag, { country, limit: 40 }).catch(() => []) : [];
      const world = await radio.byTag(tag, { limit: 100 });
      const seen = new Set();
      return [...local, ...world].filter((x) => !seen.has(x.id) && seen.add(x.id));
    },
  });
}

function openStations({ title, load }) {
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  const body = h('div', { class: 'page' }, listEl);
  openSheet({ title, page: true, body });
  load()
    .then((items) => {
      if (!items.length) return setKids(listEl, emptyState({ iconName: 'radio', title: t('radio.none'), text: t('radio.noneText') }));
      listEl.replaceChildren();
      lazyList(listEl, items, (it) => row(it, { onOpen: (x) => openItem(x, items, title), onMenu: menuFor() }), { batch: 30 });
    })
    .catch(() => setKids(listEl, emptyState({ iconName: 'alert', title: t('e.load'), text: t('e.loadText') })));
}

/* ================================================================= PODCASTS */

const podState = { genre: '1489' };

export function renderPodcasts(root) {
  const g = PODCAST_GENRES.find((x) => x.id === podState.genre) || PODCAST_GENRES[0];
  const chips = h('div', { class: 'chips' }, PODCAST_GENRES.map((x) => chip(t('pg.' + x.key), { active: x.id === g.id, onClick: () => ((podState.genre = x.id), renderPodcasts(root)) })));
  const mine = liked('podcast');
  const grid = h('div', { class: 'grid' }, Array.from({ length: 6 }, () => h('div', { class: 'skel skel-card' })));
  podcasts
    .charts({ genre: g.id, country: podcastStore(), limit: 50 })
    .then((items) => setKids(grid, ...(items.length ? items.map((it) => card(it, { onOpen: openItem, onMenu: menuFor() })) : [emptyState({ iconName: 'mic', title: t('pod.none') })])))
    .catch(() => setKids(grid, retryBox(() => renderPodcasts(root))));
  setKids(
    root,
    h('header', { class: 'vhead' }, h('h1', { text: t('tab.podcasts') })),
    mine.length ? section(t('pod.mine'), shelf(mine.map((it) => card(it, { onOpen: openItem, onMenu: menuFor() })))) : null,
    g.key === 'news' ? lazySection(t('home.news'), () => newsRadios(), (items) => shelf(items.map((it) => card(it, { onOpen: (x) => openItem(x, items, t('home.news')), onMenu: menuFor() })))) : null,
    chips,
    section(t('pod.top', { cat: t('pg.' + g.key) }), grid),
  );
}

function openPodcastGenre(g) {
  podState.genre = g.id;
  bus.emit('nav', 'podcasts');
}

function openPodcast(pod) {
  const head = h('div', { class: 'phead' });
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  const drawHead = (p, count) =>
    setKids(
      head,
      cover(p, 'xl'),
      h('div', { class: 'phead-text' }, h('h2', { text: p.title }), h('p', { text: [p.artist, count ? t('count.episodes', { n: count }) : ''].filter(Boolean).join(' · ') })),
      h('div', { class: 'phead-actions' }, followButton(p), p.link ? h('a', { class: 'btn soft', href: p.link, target: '_blank', rel: 'noopener' }, icon('external'), 'Apple Podcasts') : null),
    );
  drawHead(pod, 0);
  openSheet({ title: pod.title, page: true, body: h('div', { class: 'page' }, head, listEl) });
  const full = pod.feed ? Promise.resolve(pod) : podcasts.lookup(pod.id, podcastStore()).catch(() => pod);
  full
    .then((p) => {
      const merged = { ...pod, ...p, art: pod.art || p.art };
      drawHead(merged, 0);
      return podcasts.episodes(merged, podcastStore()).then((res) => ({ p: merged, res }));
    })
    .then(({ p, res }) => {
      drawHead({ ...p, art: p.art || res.art }, res.episodes.length);
      if (!res.episodes.length) return setKids(listEl, emptyState({ iconName: 'mic', title: t('pod.noEpisodes') }));
      listEl.replaceChildren();
      lazyList(listEl, res.episodes, (it) => row(it, { onOpen: (x) => openItem(x, res.episodes, p.title), onMenu: menuFor() }), { batch: 25 });
    })
    .catch(() =>
      setKids(
        listEl,
        emptyState({ iconName: 'alert', title: t('pod.blocked'), text: t('pod.blockedText') }),
        pod.link ? h('a', { class: 'btn primary block', href: pod.link, target: '_blank', rel: 'noopener' }, icon('external'), t('pod.openApple')) : null,
      ),
    );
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
  const tracks = liked('track');
  const lists = myPlaylists();
  const radios = liked('radio');
  const pods = liked('podcast');
  const artists = liked('artist');
  const savedLists = liked('playlist');
  const line = (ic, hueValue, title, sub, fn) =>
    h('button', { class: 'lib-line', type: 'button', onclick: fn }, h('span', { class: 'lib-icon', style: { '--h': String(hueValue), '--h2': String((hueValue + 40) % 360) } }, icon(ic)), h('span', { class: 'lib-text' }, h('strong', { text: title }), h('span', { text: sub })), icon('chevronRight', 'flip-rtl lib-chev'));
  setKids(
    root,
    h('header', { class: 'vhead' }, h('h1', { text: t('tab.library') }), h('div', { class: 'vhead-actions' }, iconButton('plus', t('lib.newPlaylist'), () => askName(t('lib.newPlaylist'), '', (name) => (createPlaylist(name), toast(t('toast.created'), { icon: 'check' }))), 'soft'), iconButton('sliders', t('settings.title'), () => openSettings(), 'soft'))),
    h(
      'div',
      { class: 'lib-lines' },
      line('heartFill', 260, t('lib.liked'), t('count.tracks', { n: tracks.length }), () => openLiked()),
      line('history', 200, t('lib.history'), t('count.items', { n: recent().length }), () => openHistory()),
      line('radio', 20, t('lib.radios'), t('count.items', { n: radios.length }), () => openSaved('radio', t('lib.radios'))),
      line('mic', 300, t('lib.podcasts'), t('count.items', { n: pods.length }), () => openSaved('podcast', t('lib.podcasts'))),
      line('user', 160, t('lib.artists'), t('count.items', { n: artists.length }), () => openSaved('artist', t('lib.artists'))),
    ),
    section(
      t('lib.playlists'),
      lists.length || savedLists.length
        ? h('div', { class: 'grid' }, [
            ...lists.map((p) => card({ type: 'mylist', id: p.id, title: p.name, artist: t('count.tracks', { n: p.items.length }), art: (p.items.find((x) => x.art) || {}).art || '' }, { onOpen: () => openMyPlaylist(p.id) })),
            ...savedLists.map((p) => card(p, { onOpen: openItem, onMenu: menuFor() })),
          ])
        : emptyState({ iconName: 'library', title: t('lib.noPlaylists'), text: t('lib.noPlaylistsText'), action: { label: t('lib.newPlaylist'), icon: 'plus', fn: () => askName(t('lib.newPlaylist'), '', (name) => createPlaylist(name)) } }),
    ),
  );
}

function openLiked() {
  openTrackPage({ title: t('lib.liked'), art: { type: 'mylist', id: 'liked', title: '♥' }, load: () => Promise.resolve(liked('track')), likedPage: true });
}

function openHistory() {
  const items = recent();
  openTrackPage({
    title: t('lib.history'),
    load: () => Promise.resolve(items),
    actions: items.length ? iconButton('trash', t('a.clear'), async () => (await confirmDialog({ title: t('lib.clearHistory'), confirm: t('a.clear'), danger: true })) && clearHistory(), 'ghost') : null,
  });
}

function openSaved(type, title) {
  const items = liked(type);
  const body = h('div', { class: 'page' });
  if (!items.length) body.appendChild(emptyState({ iconName: type === 'radio' ? 'radio' : type === 'podcast' ? 'mic' : 'user', title: t('lib.emptySaved'), text: t('lib.emptySavedText') }));
  else if (type === 'radio') {
    const list = h('div', { class: 'rows' });
    lazyList(list, items, (it) => row(it, { onOpen: (x) => openItem(x, items, title), onMenu: menuFor() }));
    body.appendChild(list);
  } else body.appendChild(h('div', { class: 'grid' }, items.map((it) => card(it, { onOpen: openItem, onMenu: menuFor() }))));
  openSheet({ title, page: true, body });
}

function openMyPlaylist(id) {
  const p = getPlaylist(id);
  if (!p) return;
  openTrackPage({
    title: p.name,
    sub: t('count.tracks', { n: p.items.length }),
    art: { type: 'mylist', id: p.id, title: p.name, art: (p.items.find((x) => x.art) || {}).art || '' },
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
      }), 'ghost'),
  });
}

/* ============================================================ track pages */

function openGenre(g) {
  const title = genreLabel(g);
  openTrackPage({
    title,
    art: { type: 'genre', id: g.id, title },
    hue: g.hue,
    load: () => music.trending({ genre: g.id, limit: 60, time: 'month' }),
    extra: () => lazySection(t('genre.new'), () => music.trending({ genre: g.id, limit: 30, time: 'week' }), (items) => shelf(items.map((it) => card(it, { onOpen: (x) => openItem(x, items, title), onMenu: menuFor() })))),
  });
}

function openArtist(a) {
  openTrackPage({
    title: a.title || '',
    art: a,
    artist: a,
    load: () => music.artistTracks(a.id),
  });
}

/**
 * Generic page for a list of tracks (or episodes): big artwork, Play and
 * Shuffle, then the list. Lists of the library refresh when the library changes.
 */
function openTrackPage({ title, sub, art, load, actions, extra, artist, playlistId, likedPage, item }) {
  const listEl = h('div', { class: 'rows' }, skeleton('rows'));
  const subEl = h('p', { class: 'thead-sub', text: sub || '' });
  const playBtn = h('button', { class: 'btn primary', type: 'button', disabled: true }, icon('play'), t('a.play'));
  const shuffleBtn = h('button', { class: 'btn soft', type: 'button', disabled: true }, icon('shuffle'), t('a.shuffle'));
  const extras = [];
  if (artist) extras.push(followButton({ ...artist, type: 'artist' }));
  if (item && item.type === 'playlist') extras.push(likeButton(item, 'soft'));
  const head = h(
    'div',
    { class: 'thead' },
    cover(art || { type: 'mylist', id: title, title }, 'xl'),
    h('h2', { class: 'thead-title', text: title }),
    subEl,
    h('div', { class: 'thead-actions' }, playBtn, shuffleBtn, extras),
  );
  let items = [];
  const draw = () => {
    if (!items.length) {
      setKids(listEl, emptyState({ iconName: 'music', title: t(likedPage ? 'lib.noLiked' : 'list.empty'), text: likedPage ? t('lib.noLikedText') : '' }));
      playBtn.disabled = shuffleBtn.disabled = true;
      return;
    }
    playBtn.disabled = shuffleBtn.disabled = false;
    if (!sub) subEl.textContent = items[0].type === 'track' ? t('count.tracks', { n: items.length }) + ' · ' + fmtTime(items.reduce((s, x) => s + (x.duration || 0), 0)) : t('count.items', { n: items.length });
    listEl.replaceChildren();
    lazyList(listEl, items, (it, i) => row(it, { index: it.type === 'track' && !likedPage && !playlistId ? i + 1 : undefined, onOpen: (x) => openItem(x, items, title), onMenu: playlistId ? (x) => itemMenu(x, { playlistId, index: items.indexOf(x) }) : menuFor(), active: isCurrent(it) }), { batch: 30 });
  };
  playBtn.addEventListener('click', () => items.length && playList(items, 0, { context: title, shuffle: false }));
  shuffleBtn.addEventListener('click', () => items.length && playList(items, Math.floor(Math.random() * items.length), { context: title, shuffle: true }));
  const offs = [];
  if (likedPage) offs.push(bus.on('likes', () => load().then((x) => ((items = x), draw()))));
  if (playlistId) offs.push(bus.on('playlists', () => load().then((x) => ((items = x), draw()))));
  offs.push(bus.on('playstate', () => listEl.querySelectorAll('.row-item').forEach((el) => el.classList.toggle('active', !!current() && el.dataset.key === keyOf(current())))));
  openSheet({ title, page: true, body: h('div', { class: 'page' }, head, listEl, extra ? extra() : null), actions, onClose: () => offs.forEach((f) => f()) });
  load()
    .then((x) => {
      items = x || [];
      draw();
    })
    .catch(() => setKids(listEl, emptyState({ iconName: 'alert', title: t('e.load'), text: t('e.loadText') })));
}

/* ================================================================= SETTINGS */

export function openSettings() {
  const body = h('div', { class: 'settings' });
  const select = (value, options, onChange, label) => {
    const el = h('select', { class: 'select', 'aria-label': label }, options.map(([v, text]) => h('option', { value: v, selected: v === value, text })));
    el.addEventListener('change', () => onChange(el.value));
    return h('span', { class: 'select-wrap' }, el, icon('chevronDown'));
  };
  const draw = () =>
    setKids(
      body,
      group(t('settings.general'), [
        { icon: 'globe', label: t('settings.lang'), control: select(settings.lang, [['auto', t('settings.auto')], ['fr', 'Français'], ['en', 'English'], ['ar', 'العربية']], (v) => (saveSettings({ lang: v }), location.reload()), t('settings.lang')) },
        { icon: 'radio', label: t('settings.country'), control: select(settings.country, [['', t('settings.auto') + ' (' + countryName(homeCountry()) + ')'], ...COUNTRIES.map((c) => [c, countryName(c)])], (v) => (saveSettings({ country: v }), bus.emit('refresh')), t('settings.country')) },
      ]),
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
  draw();
  openSheet({ title: t('settings.title'), page: true, body });
}
