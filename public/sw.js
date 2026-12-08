// Service worker for the installed app (PWA), same strategy as the Cessna atlas:
//   navigations (index.html): network first, so a new deployment is picked up on the next start;
//     the cached copy is used only when offline;
//   hashed build files (assets/*), icons and the manifest: cache first (a new build has new file names);
//   on install the shell is precached so the app opens offline after the first visit;
//   old caches are removed when a new worker activates.
const CACHE = 'grid-atlas-v1';
// Filled in at build time by vite.config.js with every file in assets/ (including the lazily loaded 3D chunk).
const PRECACHE = [];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './manifest.webmanifest', './icons/icon-192.png', ...PRECACHE])).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put('./', c)); return r; })
      .catch(() => caches.match('./').then((r) => r || caches.match(req))));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); }
    return r;
  })));
});
