// Service worker: keeps the app shell available offline and fresh online.
// Only the app's own files are handled. Streams, playlists and logos from
// other servers are never intercepted or cached.

const VERSION = 'flux-tv-1.2.1';
const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/boot-guard.js',
  'js/catalog.js',
  'js/demo.js',
  'js/detail.js',
  'js/free.js',
  'js/i18n.js',
  'js/icons.js',
  'js/m3u.js',
  'js/net.js',
  'js/player.js',
  'js/sources-ui.js',
  'js/state.js',
  'js/store.js',
  'js/streams.js',
  'js/ui.js',
  'js/util.js',
  'js/views.js',
  'js/xtream.js',
  'icons/favicon.svg',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(CORE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('flux-tv-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Flux Music lives in a sub-folder with its own service worker.
  if (url.pathname.startsWith(new URL('music/', self.registration.scope).pathname)) return;
  if (req.headers.has('range')) return;
  event.respondWith(networkFirst(req));
});

// Network first (revalidated, so updates arrive at the next launch), falling
// back to the cached copy when offline or when the network is too slow.
async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  const navigate = req.mode === 'navigate';
  const cached = (await cache.match(req, { ignoreSearch: navigate })) || (navigate ? await cache.match('index.html') : undefined);
  const network = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
    if (res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  });
  if (!cached) return network;
  network.catch(() => {});
  const slow = new Promise((resolve) => setTimeout(resolve, 3500));
  return Promise.race([network, slow]).then((res) => (res && res.ok ? res : cached), () => cached);
}
