// Opens the site without reception. CORE, SITE, TERRAIN and ART are written in above this line by vite.config.js.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SITE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => /^(site|terrain|art)-/.test(k) && ![SITE, TERRAIN, ART].includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function page(request) { // the newest version when there is reception, without a long wait when there is barely any
  const saved = await caches.match('/', { cacheName: SITE, ignoreVary: true });
  const live = fetch(request);
  if (!saved) return live;
  const slow = new Promise((ok) => setTimeout(ok, 3000, saved));
  return Promise.race([live.then((r) => (r.ok ? r : saved), () => saved), slow]);
}
async function kept(request, name) {
  const cache = await caches.open(name), saved = await cache.match(request, { ignoreVary: true });
  if (saved) return saved;
  const live = await fetch(request);
  if (live.ok) await cache.put(request, live.clone());
  return live;
}
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') { if (url.pathname === '/') e.respondWith(page(request)); return; }
  if (url.pathname.startsWith('/terrain/')) e.respondWith(kept(request, TERRAIN));
  else if (url.pathname.startsWith('/art/')) e.respondWith(kept(request, ART));
  else if (CORE.includes(url.pathname)) e.respondWith(caches.match(request, { cacheName: SITE, ignoreVary: true }).then((r) => r ?? fetch(request)));
});
