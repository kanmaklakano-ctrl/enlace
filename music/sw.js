// Service worker: keeps the app shell available offline and fresh online.
// Only the app's own files are handled; music, radio and podcast streams are
// never intercepted or cached.

const VERSION = 'flux-music-2.1.0';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/base.css', 'css/music.css',
  'js/app.js', 'js/boot-guard.js', 'js/api.js', 'js/cards.js', 'js/color.js', 'js/deezer.js', 'js/i18n.js', 'js/icons.js', 'js/install.js',
  'js/library.js', 'js/player.js', 'js/store.js', 'js/ui.js', 'js/util.js', 'js/views.js', 'js/youtube.js', 'js/fulltrack.js', 'js/match.js',
  'icons/favicon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'data/ytmap.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('flux-music-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  const nav = req.mode === 'navigate';
  const cached = (await cache.match(req, { ignoreSearch: nav })) || (nav ? await cache.match('index.html') : undefined);
  const network = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
    if (res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  });
  if (!cached) return network;
  network.catch(() => {});
  const slow = new Promise((r) => setTimeout(r, 3500));
  return Promise.race([network, slow]).then((res) => (res && res.ok ? res : cached), () => cached);
}
