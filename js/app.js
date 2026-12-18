// Application shell: tab bar, screen switching and start-up.

import { h, isIOS, isStandalone, setKids } from './util.js';
import { icon } from './icons.js';
import { t, initLang } from './i18n.js';
import { state, bus } from './state.js';
import { kv, requestPersistence } from './store.js';
import { loadAll, hasContent, refreshSource, staleSources, sourceLabel, flags } from './catalog.js';
import { initOverlays, toast, setGestureHook } from './ui.js';
import { initPlayer, openPlayer, primePlayback } from './player.js';
import { renderHome, refreshHome, renderBrowse, renderSearch, refreshSearch, selectCat, refreshBrowseFavs, focusSearch } from './views.js';
import { openInstallGuide, runDemo, runFree, openSettings } from './sources-ui.js';
import { PACKS } from './free.js';
import { getSource } from './state.js';

const TABS = ['home', 'live', 'vod', 'series', 'search'];
const TAB_ICON = { home: 'home', live: 'tv', vod: 'film', series: 'layers', search: 'search' };
const views = {};
const dirty = new Set(TABS);
let current = 'home';
let tabbar = null;

function availableTabs() {
  if (!hasContent()) return [];
  return TABS.filter((tab) => tab === 'home' || tab === 'search' || state.catalog[tab].length > 0);
}

function renderTabbar() {
  const tabs = availableTabs();
  document.body.classList.toggle('no-tabs', !tabs.length);
  tabbar.hidden = !tabs.length;
  setKids(tabbar, 
    ...tabs.map((tab) =>
      h(
        'button',
        { class: 'tab' + (tab === current ? ' active' : ''), type: 'button', 'aria-current': tab === current ? 'page' : null, onclick: () => go(tab) },
        icon(TAB_ICON[tab]),
        h('span', { text: t('tab.' + tab) }),
      ),
    ),
  );
}

function ensureRendered(tab) {
  if (!dirty.has(tab)) return;
  dirty.delete(tab);
  if (tab === 'home') renderHome(views.home);
  else if (tab === 'search') renderSearch(views.search);
  else renderBrowse(tab, views[tab]);
}

function go(tab, opts = {}) {
  if (tab !== 'home' && !availableTabs().includes(tab)) tab = 'home';
  if (tab === current && !opts.cat && !opts.force) {
    // Tapping the current tab again returns to the top, as on iOS.
    try {
      views[tab].scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      views[tab].scrollTop = 0;
    }
    if (tab === 'search') focusSearch();
    return;
  }
  current = tab;
  for (const k of TABS) views[k].classList.toggle('active', k === tab);
  renderTabbar();
  ensureRendered(tab);
  if (opts.cat) selectCat(tab, opts.cat);
}

function watchViewport() {
  const root = document.documentElement;
  const vv = window.visualViewport;
  if (vv) {
    const update = () => {
      // Height hidden by the on-screen keyboard, so sheets can rise above it.
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      root.style.setProperty('--kb', (kb > 80 ? kb : 0) + 'px');
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    update();
  }
  // iOS can leave the page shifted after the keyboard closes.
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      const a = document.activeElement;
      if (!a || a === document.body || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) window.scrollTo(0, 0);
    }, 60);
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!secure) return;
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

/** Refresh sources quietly: the screen in use is not redrawn under the user's finger. */
async function backgroundRefresh(ids, missing) {
  for (const id of ids) {
    const isMissing = missing.includes(id);
    flags.quiet = !isMissing;
    try {
      await refreshSource(id);
    } catch {
      if (isMissing) {
        const src = getSource(id);
        toast(t('src.reloadFailed', { name: sourceLabel(src) }), { icon: 'alert', duration: 6000, action: { label: t('settings.title'), fn: () => openSettings() } });
      }
    }
    flags.quiet = false;
  }
}

async function boot() {
  initLang();
  for (const tab of TABS) views[tab] = document.getElementById('view-' + tab);
  tabbar = document.getElementById('tabbar');
  initOverlays();
  initPlayer();
  setGestureHook(primePlayback);
  watchViewport();

  bus.on('catalog', (detail) => {
    TABS.forEach((tab) => dirty.add(tab));
    if (!availableTabs().includes(current) && current !== 'home') return go('home', { force: true });
    renderTabbar();
    // A background refresh must not reset the list being scrolled.
    if (detail && detail.quiet && hasContent() && !views[current].classList.contains('is-welcome')) return;
    ensureRendered(current);
  });
  bus.on('favs', () => {
    refreshHome('favs');
    refreshBrowseFavs();
  });
  bus.on('recents', () => {
    refreshHome('recents');
    refreshSearch();
  });
  bus.on('progress', () => refreshHome('recents'));
  bus.on('nav', (d) => go(d.tab, { cat: d.cat, force: true }));
  bus.on('demo', () => runDemo());
  bus.on('free', () => runFree());
  bus.on('play', (item) => openPlayer(item, { list: [item] }));

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.installPrompt = e;
  });

  const missing = await loadAll();
  state.ready = true;
  views.home.classList.add('active');
  renderTabbar();
  ensureRendered('home');
  const splash = document.getElementById('splash');
  if (splash) {
    splash.classList.add('hide');
    setTimeout(() => splash.remove(), 450);
  }

  registerServiceWorker();
  requestPersistence();
  if (isIOS && !isStandalone() && !kv.get('installSeen')) setTimeout(() => openInstallGuide(), 700);
  // Each free bouquet is offered once, automatically: removing one later is respected.
  // (Older versions recorded a single "freeOffered" flag for the first list.)
  const offered = kv.get('freePacksOffered', kv.get('freeOffered') ? ['free'] : []);
  const newPacks = PACKS.map((p) => p.id).filter((id) => !offered.includes(id) && !getSource(id));
  if (newPacks.length) {
    kv.set('freePacksOffered', Array.from(new Set([...offered, ...newPacks])));
    runFree({ silent: true, only: newPacks });
  }
  const todo = Array.from(new Set([...missing, ...staleSources()])).filter((id) => !newPacks.includes(id));
  if (todo.length) backgroundRefresh(todo, missing);
}

boot().catch((e) => {
  console.error(e);
  const splash = document.getElementById('splash');
  if (splash) splash.classList.add('failed');
});
