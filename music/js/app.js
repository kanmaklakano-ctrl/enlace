// Application shell: tab bar, screens, start-up.

import { h, setKids, isIOS, isStandalone } from './util.js';
import { icon } from './icons.js';
import { t, initLang } from './i18n.js';
import { kv, requestPersistence } from './store.js';
import { bus } from './library.js';
import { initOverlays, openSheet } from './ui.js';
import { initPlayer } from './player.js';
import { renderHome, renderSearch, renderRadio, renderPodcasts, renderLibrary, focusSearch, itemMenu, openItem, openFullTrack, openKeySheet } from './views.js';
import { openInstallGuide } from './install.js';

const TABS = [
  { id: 'home', icon: 'home', render: renderHome },
  { id: 'search', icon: 'search', render: renderSearch },
  { id: 'radio', icon: 'radio', render: renderRadio },
  { id: 'podcasts', icon: 'mic', render: renderPodcasts },
  { id: 'library', icon: 'library', render: renderLibrary },
];
const views = {};
const drawn = new Set();
let current = 'home';
let tabbar;

function drawTabs() {
  setKids(
    tabbar,
    ...TABS.map((tab) =>
      h('button', { class: 'tab' + (tab.id === current ? ' active' : ''), type: 'button', 'aria-current': tab.id === current ? 'page' : null, onclick: () => go(tab.id) }, icon(tab.icon), h('span', { text: t('tab.' + tab.id) })),
    ),
  );
}

function go(id, { force } = {}) {
  const tab = TABS.find((x) => x.id === id);
  if (!tab) return;
  if (id === current && !force) {
    try {
      views[id].scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      views[id].scrollTop = 0;
    }
    if (id === 'search') focusSearch();
    return;
  }
  current = id;
  for (const x of TABS) views[x.id].classList.toggle('active', x.id === id);
  drawTabs();
  // Library and podcasts reflect the listener's changes: redrawn on each visit.
  if (!drawn.has(id) || force || id === 'library' || id === 'podcasts') {
    drawn.add(id);
    tab.render(views[id]);
  }
}

function boot() {
  initLang();
  const main = document.getElementById('views');
  for (const tab of TABS) {
    views[tab.id] = h('section', { class: 'view', id: 'view-' + tab.id });
    main.appendChild(views[tab.id]);
  }
  tabbar = document.getElementById('tabbar');
  initOverlays();
  initPlayer();

  bus.on('nav', (id) => go(id, { force: true }));
  bus.on('menu', ({ item, from }) => itemMenu(item, { from }));
  bus.on('open', (item) => openItem(item));
  bus.on('full', (item) => openFullTrack(item));
  bus.on('ytkey', () => openKeySheet());
  bus.on('sheet', ({ title, body, onOpen }) => {
    const api = openSheet({ title, body });
    if (onOpen) onOpen(api);
  });
  bus.on('refresh', () => {
    drawn.clear();
    go(current, { force: true });
  });
  // The Home rows of "recently played" follow what is being played.
  bus.on('history', () => {
    if (current !== 'home') drawn.delete('home');
  });

  views.home.classList.add('active');
  drawTabs();
  drawn.add('home');
  renderHome(views.home);
  const splash = document.getElementById('splash');
  if (splash) {
    splash.classList.add('hide');
    setTimeout(() => splash.remove(), 450);
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  requestPersistence();
  if (isIOS && !isStandalone() && !kv.get('installSeen')) setTimeout(openInstallGuide, 900);
}

try {
  boot();
} catch (e) {
  console.error(e);
  const splash = document.getElementById('splash');
  if (splash) splash.classList.add('failed');
}
