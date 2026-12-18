// The main screens: Home, Live TV, Films, Series and Search.

import { h, clear, debounce, tint, setKids } from './util.js';
import { icon, logoMark } from './icons.js';
import { t } from './i18n.js';
import { state, bus, saveSettings, getSource, APP_NAME } from './state.js';
import { itemsOf, favList, hasContent, search, catName, resolve, watched, progressKey, catOf, clearRecents, sourceLabel } from './catalog.js';
import { art, channelTile, channelRow, posterCard, chip, emptyState, lazyList, openSheet, favButton, iconButton, progressBar, openActions } from './ui.js';
import { openPlayer, episodeTitle } from './player.js';
import { openMovie, openSeries, itemMenu } from './detail.js';
import { openAddSource, openSettings } from './sources-ui.js';

/** Open any catalogue item the right way for its kind. */
export function openItem(item, list) {
  if (!item) return;
  if (item.kind === 'live') openPlayer(item, { list });
  else if (item.kind === 'vod') openMovie(item);
  else if (item.kind === 'series') openSeries(item);
}

const KIND_ICON = { live: 'tv', vod: 'film', series: 'layers' };

/* ===================================================================== HOME */

const home = { root: null, sections: {} };

export function renderHome(root) {
  home.root = root;
  home.sections = {};
  clear(root);
  root.classList.toggle('is-welcome', !hasContent());
  if (!hasContent()) {
    root.appendChild(welcome());
    return;
  }
  const mk = (name) => (home.sections[name] = h('div', { class: 'home-section', dataset: { section: name } }));
  root.append(homeTop(), mk('hero'), mk('continue'), mk('favs'), mk('mylist'), mk('recents'), mk('films'), mk('series'), mk('cats'));
  fillHero();
  fillContinue();
  fillFavs();
  fillRecents();
  fillLatest();
  fillCats();
}

/** Update only the parts of Home affected by a change, keeping scroll positions. */
export function refreshHome(what) {
  if (!home.root || !hasContent() || !home.sections.hero) return;
  if (what === 'favs') fillFavs();
  if (what === 'recents') {
    fillContinue();
    fillRecents();
  }
}

function homeTop() {
  return h(
    'header',
    { class: 'home-top' },
    h('div', { class: 'brand' }, logoMark('', 'brand'), h('span', { class: 'brand-name', text: 'Flux' }), h('span', { class: 'brand-tag', text: 'TV' })),
    h(
      'div',
      { class: 'home-actions' },
      iconButton('plus', t('src.add'), () => openAddSource(), 'soft'),
      iconButton('sliders', t('settings.title'), () => openSettings(), 'soft'),
    ),
  );
}

function welcome() {
  const hasSources = state.sources.length > 0;
  return h(
    'div',
    { class: 'welcome' },
    h('div', { class: 'welcome-glow' }),
    h('div', { class: 'welcome-mark' }, logoMark('', 'welcome')),
    h('h1', { text: APP_NAME }),
    h('p', { class: 'welcome-lead', text: t('welcome.lead') }),
    h(
      'div',
      { class: 'welcome-actions' },
      h('button', { class: 'btn primary lg', type: 'button', onclick: () => openAddSource() }, icon('plus'), t('src.add')),
      hasSources
        ? h('button', { class: 'btn soft lg', type: 'button', onclick: () => openSettings() }, icon('sliders'), t('settings.title'))
        : h('button', { class: 'btn soft lg', type: 'button', onclick: () => bus.emit('demo') }, icon('sparkle'), t('welcome.demo')),
    ),
    h(
      'ul',
      { class: 'welcome-points' },
      [
        ['key', t('welcome.p1')],
        ['link', t('welcome.p2')],
        ['shield', t('welcome.p3')],
      ].map(([ic, text]) => h('li', null, h('span', { class: 'welcome-point-icon' }, icon(ic)), h('span', { text }))),
    ),
    h('p', { class: 'legal', text: t('legal.short') }),
  );
}

function row(title, nodes, { onMore, cls = '' } = {}) {
  return h(
    'section',
    { class: 'row ' + cls },
    h(
      'div',
      { class: 'row-head' },
      h('h2', { text: title }),
      onMore ? h('button', { class: 'row-more', type: 'button', onclick: onMore }, t('a.seeAll'), icon('chevronRight', 'flip-rtl')) : null,
    ),
    h('div', { class: 'row-scroll' }, nodes),
  );
}

function pickHero() {
  const out = [];
  const seen = new Set();
  const add = (item, label) => {
    if (!item || seen.has(item.key) || out.length >= 5) return;
    seen.add(item.key);
    out.push({ item, label });
  };
  const lastLive = state.recents.find((r) => r.kind === 'live');
  if (lastLive) add(resolve(lastLive), t('hero.resume'));
  favList('live').slice(0, 2).forEach((f) => add(f, t('hero.favorite')));
  // Then a selection across the first categories, preferring channels with artwork.
  const cats = state.catalog.cats.live;
  for (let i = 0; i < cats.length && out.length < 4; i++) {
    const items = itemsOf('live', cats[i].key);
    add(items.find((x) => x.logo) || items[0], t('hero.discover'));
  }
  const film = state.catalog.vod.find((x) => x.logo) || state.catalog.vod[0];
  if (film) add(film, t('hero.film'));
  const serie = state.catalog.series.find((x) => x.logo) || state.catalog.series[0];
  if (serie && out.length < 5) add(serie, t('hero.series'));
  return out;
}

function fillHero() {
  const box = home.sections.hero;
  const picks = pickHero();
  if (!picks.length) return clear(box);
  const liveList = picks.filter((p) => p.item.kind === 'live').map((p) => p.item);
  const cards = picks.map(({ item, label }) => {
    const isLive = item.kind === 'live';
    return h(
      'article',
      { class: 'hero-card' + (isLive ? ' is-live' : ' is-poster'), style: tint(item.name) },
      h('div', { class: 'hero-bg' }, isLive ? null : art(item, { poster: true, cls: 'hero-backdrop' })),
      h('div', { class: 'hero-art' }, art(item, { poster: !isLive })),
      h(
        'div',
        { class: 'hero-body' },
        h('span', { class: 'hero-label' }, isLive ? h('i', { class: 'live-dot' }) : null, label),
        h('h2', { text: item.name }),
        h('p', { class: 'hero-sub', text: catName(item) }),
        h(
          'div',
          { class: 'hero-actions' },
          h('button', { class: 'btn primary', type: 'button', onclick: () => openItem(item, liveList) }, icon('play'), t(isLive ? 'a.watch' : 'a.details')),
          favButton(item, 'glass'),
        ),
      ),
    );
  });
  const scroller = h('div', { class: 'hero-scroll' }, cards);
  const dots = h('div', { class: 'hero-dots' }, picks.map((_, i) => h('i', { class: i === 0 ? 'on' : '' })));
  let raf = 0;
  scroller.addEventListener(
    'scroll',
    () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const first = scroller.firstElementChild;
        if (!first) return;
        const step = first.getBoundingClientRect().width + 12;
        const idx = Math.round(Math.abs(scroller.scrollLeft) / step);
        Array.from(dots.children).forEach((d, i) => d.classList.toggle('on', i === idx));
      });
    },
    { passive: true },
  );
  setKids(box, scroller, picks.length > 1 ? dots : null);
}

function fillContinue() {
  const box = home.sections.continue;
  const items = state.recents
    .filter((r) => r.kind !== 'live')
    .map((r) => ({ r, item: resolve(r), frac: watched(progressKey(r, r.ep)) }))
    .filter((x) => x.frac > 0.01 && x.frac < 0.95)
    .slice(0, 12);
  if (!items.length) return clear(box);
  setKids(box, 
    row(
      t('home.continue'),
      items.map(({ r, item, frac }) =>
        h(
          'button',
          { class: 'wide-card', type: 'button', onclick: () => openItem(item) },
          h('div', { class: 'wide-art' }, art(item, { poster: true }), h('span', { class: 'wide-play' }, icon('play')), progressBar(frac)),
          h('span', { class: 'wide-name', text: item.name }),
          h('span', { class: 'wide-sub', text: r.ep ? episodeTitle(r.ep) : t('kind.vod') }),
        ),
      ),
      { cls: 'row-wide' },
    ),
  );
}

function fillFavs() {
  const live = favList('live');
  const media = favList().filter((f) => f.kind !== 'live');
  const go = (cat) => bus.emit('nav', { tab: 'live', cat });
  setKids(home.sections.favs, 
    live.length
      ? row(t('home.favs'), live.slice(0, 20).map((it) => channelTile(it, { onOpen: (x) => openItem(x, live), onMenu: itemMenu })), { onMore: live.length > 6 ? () => go('fav') : null })
      : null,
  );
  setKids(home.sections.mylist, 
    media.length ? row(t('home.mylist'), media.slice(0, 20).map((it) => posterCard(it, { onOpen: openItem, onMenu: itemMenu })), { cls: 'row-posters' }) : null,
  );
}

function fillRecents() {
  const live = state.recents.filter((r) => r.kind === 'live').map(resolve);
  setKids(home.sections.recents, 
    live.length > 1 ? row(t('home.recent'), live.slice(0, 16).map((it) => channelTile(it, { onOpen: (x) => openItem(x, live), onMenu: itemMenu }))) : null,
  );
}

function latest(kind, n) {
  const list = state.catalog[kind];
  if (!list.length) return [];
  if (list.length <= n) return list.slice();
  if (!list.some((x) => x.added)) return list.slice(0, n);
  // Partial selection of the most recent entries without sorting the whole catalogue.
  const top = [];
  for (const it of list) {
    const a = it.added || 0;
    if (top.length < n) {
      top.push(it);
      if (top.length === n) top.sort((x, y) => (y.added || 0) - (x.added || 0));
    } else if (a > (top[n - 1].added || 0)) {
      top[n - 1] = it;
      top.sort((x, y) => (y.added || 0) - (x.added || 0));
    }
  }
  return top.sort((x, y) => (y.added || 0) - (x.added || 0));
}

function fillLatest() {
  const films = latest('vod', 18);
  const series = latest('series', 18);
  setKids(home.sections.films, 
    films.length
      ? row(t('home.films'), films.map((it) => posterCard(it, { onOpen: openItem, onMenu: itemMenu })), { cls: 'row-posters', onMore: () => bus.emit('nav', { tab: 'vod' }) })
      : null,
  );
  setKids(home.sections.series, 
    series.length
      ? row(t('home.series'), series.map((it) => posterCard(it, { onOpen: openItem, onMenu: itemMenu })), { cls: 'row-posters', onMore: () => bus.emit('nav', { tab: 'series' }) })
      : null,
  );
}

function fillCats() {
  const cats = state.catalog.cats.live.slice(0, 10);
  setKids(home.sections.cats, 
    ...cats.map((c) => {
      const items = itemsOf('live', c.key);
      return row(
        c.name || t('cat.other'),
        items.slice(0, 14).map((it) => channelTile(it, { onOpen: (x) => openItem(x, items), onMenu: itemMenu, sub: false })),
        { onMore: items.length > 4 ? () => bus.emit('nav', { tab: 'live', cat: c.key }) : null },
      );
    }),
  );
}

/* ================================================== LIVE / FILMS / SERIES */

const browse = {
  live: { cat: 'all', sort: 'default', ui: null },
  vod: { cat: 'all', sort: 'default', ui: null },
  series: { cat: 'all', sort: 'default', ui: null },
};

const SORTS = ['default', 'recent', 'az', 'rating'];

function browseItems(kind) {
  const st = browse[kind];
  let items;
  if (st.cat === 'all') items = state.catalog[kind];
  else if (st.cat === 'fav') items = favList(kind);
  else items = itemsOf(kind, st.cat);
  if (kind !== 'live' && st.sort !== 'default') {
    items = items.slice();
    if (st.sort === 'recent') items.sort((a, b) => (b.added || 0) - (a.added || 0));
    else if (st.sort === 'az') items.sort((a, b) => a.name.localeCompare(b.name));
    else if (st.sort === 'rating') items.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }
  return items;
}

export function renderBrowse(kind, root) {
  const st = browse[kind];
  if (st.ui && st.ui.handle) st.ui.handle.destroy();
  if (st.cat !== 'all' && st.cat !== 'fav' && !catOf(st.cat)) st.cat = 'all';
  clear(root);

  const cats = state.catalog.cats[kind];
  const multi = new Set(cats.map((c) => c.sid)).size > 1;
  const countEl = h('p', { class: 'vhead-sub' });
  const chipsEl = h('div', { class: 'chips', role: 'toolbar' });
  const listEl = h('div', { class: 'browse-list' });
  const ui = { root, countEl, chipsEl, listEl, handle: null, chips: new Map(), multi };
  st.ui = ui;

  const actions = [];
  if (kind === 'live') {
    const viewBtn = iconButton(state.settings.liveView === 'grid' ? 'list' : 'grid', t('live.view'), () => {
      saveSettings({ liveView: state.settings.liveView === 'grid' ? 'list' : 'grid' });
      setKids(viewBtn, icon(state.settings.liveView === 'grid' ? 'list' : 'grid'));
      fillBrowse(kind);
    }, 'soft');
    actions.push(viewBtn);
  } else {
    actions.push(
      iconButton('sort', t('sort.title'), () =>
        openActions({
          title: t('sort.title'),
          actions: SORTS.map((s) => ({
            label: t('sort.' + s),
            checked: st.sort === s,
            onSelect: () => {
              st.sort = s;
              fillBrowse(kind);
            },
          })),
        }),
      'soft'),
    );
  }
  if (cats.length > 1) actions.push(iconButton('filter', t('cat.all'), () => openCategoryPicker(kind), 'soft cat-btn'));

  root.append(
    h('header', { class: 'vhead' }, h('div', null, h('h1', { text: t('tab.' + kind) }), countEl), h('div', { class: 'vhead-actions' }, actions)),
    chipsEl,
    listEl,
  );

  const addChip = (key, label, iconName) => {
    const c = chip(label, { active: st.cat === key, iconName, onClick: () => selectCat(kind, key) });
    ui.chips.set(key, c);
    chipsEl.appendChild(c);
  };
  addChip('all', t('cat.everything'));
  addChip('fav', t('cat.favs'), 'star');
  for (const c of cats) addChip(c.key, c.name || t('cat.other'));
  fillBrowse(kind);
}

export function selectCat(kind, key) {
  const st = browse[kind];
  st.cat = key;
  if (!st.ui) return;
  for (const [k, el] of st.ui.chips) {
    const on = k === key;
    el.classList.toggle('active', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  const active = st.ui.chips.get(key);
  if (active && active.scrollIntoView) {
    try {
      active.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    } catch { /* older engines */ }
  }
  st.ui.root.scrollTop = 0;
  fillBrowse(kind);
}

/** Re-render the favourites list when it is the one on screen. */
export function refreshBrowseFavs() {
  for (const kind of ['live', 'vod', 'series']) if (browse[kind].ui && browse[kind].cat === 'fav') fillBrowse(kind);
}

function fillBrowse(kind) {
  const st = browse[kind];
  const ui = st.ui;
  if (!ui) return;
  if (ui.handle) ui.handle.destroy();
  const items = browseItems(kind);
  ui.countEl.textContent = t('count.' + kind, { n: items.length });

  if (!items.length) {
    ui.listEl.className = 'browse-list';
    setKids(ui.listEl, 
      st.cat === 'fav'
        ? emptyState({ iconName: 'star', title: t('empty.fav.title'), text: t('empty.fav.text') })
        : emptyState({ iconName: KIND_ICON[kind], title: t('empty.kind.title'), text: t('empty.kind.text') }),
    );
    return;
  }
  if (kind === 'live') {
    const grid = state.settings.liveView === 'grid';
    ui.listEl.className = 'browse-list ' + (grid ? 'grid-tiles' : 'rows');
    const opts = { onOpen: (it) => openPlayer(it, { list: items }), onMenu: itemMenu };
    // In "all" view the category is the useful second line; inside a category it is redundant.
    const sub = st.cat === 'all' || st.cat === 'fav';
    ui.handle = lazyList(ui.listEl, items, (it) => (grid ? channelTile(it, { ...opts, sub }) : channelRow(it, sub ? opts : { ...opts, sub: sourceHint(it, ui.multi) })), { batch: grid ? 36 : 40 });
  } else {
    ui.listEl.className = 'browse-list grid-posters';
    ui.handle = lazyList(ui.listEl, items, (it) => posterCard(it, { onOpen: openItem, onMenu: itemMenu }), { batch: 36 });
  }
}

function sourceHint(it, multi) {
  if (!multi) return '';
  return sourceLabel(getSource(it.sid));
}

function openCategoryPicker(kind) {
  const st = browse[kind];
  const cats = state.catalog.cats[kind];
  const multi = new Set(cats.map((c) => c.sid)).size > 1;
  const listEl = h('div', { class: 'pick-list' });
  let sheet;
  const choose = async (key) => {
    await sheet.close();
    selectCat(kind, key);
  };
  const line = (key, name, count, hint) =>
    h(
      'button',
      { class: 'pick' + (st.cat === key ? ' active' : ''), type: 'button', onclick: () => choose(key) },
      h('span', { class: 'pick-main' }, h('span', { class: 'pick-name', text: name }), hint ? h('span', { class: 'pick-hint', text: hint }) : null),
      h('span', { class: 'pick-count', text: String(count) }),
      st.cat === key ? icon('check') : null,
    );
  const draw = (q) => {
    const needle = q.trim().toLowerCase();
    const rows = [];
    if (!needle) rows.push(line('all', t('cat.everything'), state.catalog[kind].length), line('fav', t('cat.favs'), favList(kind).length));
    for (const c of cats) {
      const name = c.name || t('cat.other');
      if (needle && !name.toLowerCase().includes(needle)) continue;
      rows.push(line(c.key, name, c.count, multi ? sourceLabel(getSource(c.sid)) : ''));
    }
    setKids(listEl, ...rows);
  };
  const input = h('input', { class: 'input search-input', type: 'search', dir: 'auto', placeholder: t('cat.filter'), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search' });
  input.addEventListener('input', () => draw(input.value));
  draw('');
  sheet = openSheet({
    title: t('cat.all'),
    page: true,
    body: [cats.length > 12 ? h('div', { class: 'pick-search' }, h('span', { class: 'search-box' }, icon('search'), input)) : null, listEl],
  });
}

/* =================================================================== SEARCH */

const find = { root: null, input: null, out: null, q: '' };

export function renderSearch(root) {
  if (find.root !== root) {
    find.root = root;
    clear(root);
    find.input = h('input', {
      class: 'input search-input',
      type: 'search',
      dir: 'auto',
      placeholder: t('search.placeholder'),
      autocomplete: 'off',
      autocapitalize: 'off',
      autocorrect: 'off',
      spellcheck: 'false',
      enterkeyhint: 'search',
      'aria-label': t('tab.search'),
    });
    const clearBtn = h('button', { class: 'search-clear', type: 'button', 'aria-label': t('a.clear'), hidden: true, onclick: () => {
      find.input.value = '';
      find.q = '';
      clearBtn.hidden = true;
      drawSearch();
      find.input.focus();
    } }, icon('close'));
    const run = debounce(() => {
      find.q = find.input.value;
      drawSearch();
    }, 160);
    find.input.addEventListener('input', () => {
      clearBtn.hidden = !find.input.value;
      run();
    });
    find.input.addEventListener('keydown', (e) => e.key === 'Enter' && find.input.blur());
    find.out = h('div', { class: 'search-out' });
    root.append(
      h('header', { class: 'vhead' }, h('h1', { text: t('tab.search') })),
      h('div', { class: 'search-bar' }, h('span', { class: 'search-box' }, icon('search'), find.input, clearBtn)),
      find.out,
    );
  }
  drawSearch();
}

function drawSearch() {
  const q = find.q.trim();
  const out = find.out;
  if (!q) {
    const recents = state.recents.slice(0, 12).map(resolve);
    setKids(out, 
      recents.length
        ? h(
            'section',
            { class: 'search-section' },
            h('div', { class: 'row-head' }, h('h2', { text: t('search.recent') }), h('button', { class: 'row-more', type: 'button', onclick: () => clearRecents() }, t('a.clear'))),
            h('div', { class: 'rows' }, recents.map((it) => (it.kind === 'live' ? channelRow(it, { onOpen: (x) => openItem(x, [x]), onMenu: itemMenu }) : mediaRow(it)))),
          )
        : emptyState({ iconName: 'search', title: t('search.hint.title'), text: t('search.hint.text') }),
    );
    return;
  }
  const live = search('live', q, 60);
  const vod = search('vod', q, 40);
  const series = search('series', q, 40);
  if (!live.length && !vod.length && !series.length) {
    setKids(out, emptyState({ iconName: 'search', title: t('search.none.title'), text: t('search.none.text', { q }) }));
    return;
  }
  const parts = [];
  if (live.length) {
    const listEl = h('div', { class: 'rows' });
    const draw = (n) => setKids(listEl, ...live.slice(0, n).map((it) => channelRow(it, { onOpen: (x) => openItem(x, live), onMenu: itemMenu })));
    draw(8);
    const more = live.length > 8 ? h('button', { class: 'btn soft block', type: 'button', text: t('search.more', { n: live.length }) }) : null;
    if (more)
      more.addEventListener('click', () => {
        draw(live.length);
        more.remove();
      });
    parts.push(h('section', { class: 'search-section' }, h('div', { class: 'row-head' }, h('h2', { text: t('tab.live') })), listEl, more));
  }
  if (vod.length) parts.push(row(t('tab.vod'), vod.map((it) => posterCard(it, { onOpen: openItem, onMenu: itemMenu })), { cls: 'row-posters' }));
  if (series.length) parts.push(row(t('tab.series'), series.map((it) => posterCard(it, { onOpen: openItem, onMenu: itemMenu })), { cls: 'row-posters' }));
  setKids(out, ...parts);
}

function mediaRow(item) {
  return h(
    'div',
    { class: 'crow', role: 'button', tabindex: '0', onclick: () => openItem(item) },
    art(item, { poster: true, cls: 'sm-poster' }),
    h('div', { class: 'crow-main' }, h('div', { class: 'crow-name', text: item.name }), h('div', { class: 'crow-sub', text: t('kind.' + item.kind) })),
    favButton(item, 'ghost'),
  );
}

export function refreshSearch() {
  if (find.root) drawSearch();
}

export function focusSearch() {
  if (find.input) {
    try {
      find.input.focus({ preventScroll: true });
    } catch { /* ignore */ }
  }
}
