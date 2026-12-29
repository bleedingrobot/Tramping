// Opens the site without reception. CORE, SITE and FILES are written in above this line by vite.config.js.
// The cache 'files' holds each painting and 3D map file under its address and fingerprint. src/offline.js fills it ahead of time.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SITE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(tidy().then(() => self.clients.claim()));
});
async function tidy() {
  const names = await caches.keys(), files = await caches.open('files');
  // A page that is still open runs the version before this one, and may yet ask for parts of it.
  const before = names.filter((k) => k.startsWith('site-') && k !== SITE);
  for (const k of before.slice(0, -1)) await caches.delete(k);
  for (const k of names.filter((n) => /^(terrain|art)-/.test(n))) { // how files were kept until December 2026
    const old = await caches.open(k);
    for (const r of await old.keys()) await files.put(`${new URL(r.url).pathname}?old`, await old.match(r));
    await caches.delete(k);
  }
}

async function page(request, path) { // the newest version when there is reception, without a long wait when there is barely any
  const saved = await caches.match(path, { cacheName: SITE, ignoreVary: true });
  const live = fetch(request);
  if (!saved) return live;
  const slow = new Promise((ok) => setTimeout(ok, 3000, saved));
  return Promise.race([live.then((r) => (r.ok ? r : saved), () => saved), slow]);
}
async function part(request) {
  return await caches.match(request, { cacheName: SITE, ignoreVary: true })
    ?? await caches.match(request, { ignoreVary: true }) // the version before this one
    ?? fetch(request);
}
let stale = null;
/** The files kept from before their last change, as { address: [requests] }. It is looked up once, as searching a full cache for every file made saving everything very slow. */
async function outdated(cache) {
  const old = new Map();
  for (const r of await cache.keys()) {
    const { pathname, search } = new URL(r.url);
    if (search !== `?${FILES[pathname]}`) old.set(pathname, [...old.get(pathname) ?? [], r]);
  }
  return old;
}
/** A page can ask for the very file it was built with, and just after an update that is not the one this worker knows. */
async function matching(request, path, print) {
  const cache = await caches.open('files'), key = `${path}?${print}`, any = { ignoreSearch: true, ignoreVary: true };
  const saved = await cache.match(key, { ignoreVary: true });
  if (saved) return saved;
  const older = await cache.match(path, any), live = fetch(request);
  if (!older) return live;
  const slow = new Promise((ok) => setTimeout(ok, 8000, older)); // with barely any reception, tracks from before the update are better than none
  return Promise.race([live.then((r) => (r.ok ? r : older), () => older), slow]);
}
async function kept(request, path) {
  const asked = new URL(request.url).search.slice(1);
  if (/^[0-9a-f]{10}$/.test(asked) && asked !== FILES[path]) return matching(request, path, asked);
  const cache = await caches.open('files'), key = `${path}?${FILES[path]}`, any = { ignoreSearch: true, ignoreVary: true };
  const saved = await cache.match(key, { ignoreVary: true });
  if (saved) return saved;
  let live = null;
  try { live = await fetch(request); } catch { /* no reception */ }
  if (live?.ok) {
    try {
      await cache.put(key, live.clone());
      const old = (await (stale ??= outdated(cache))).get(path) ?? [];
      for (const r of old) await cache.delete(r);
    } catch { /* a full disk should not stop it showing */ }
    return live;
  }
  // An older version, or else the same picture at the other size, is better than nothing.
  const twin = /2\.webp$/.test(path) ? path.replace('2.webp', '.webp') : path.replace('.webp', '2.webp');
  return await cache.match(path, any) ?? await cache.match(twin, any) ?? live ?? Response.error();
}
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') { if (['/', '/share.html'].includes(url.pathname)) e.respondWith(page(request, url.pathname)); return; }
  if (url.pathname in FILES) e.respondWith(kept(request, url.pathname));
  else if (CORE.includes(url.pathname) || url.pathname.startsWith('/assets/')) e.respondWith(part(request));
});

// Someone has sent this person a plan. See supabase/functions/push and src/notify.js.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* still say something: a browser may stop a site that stays silent */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'You have been sent a plan', { body: d.body || 'Open the site to see it.', tag: d.tag, icon: '/icon-192.png', data: { offer: d.offer ?? '' } }),
    pages().then((list) => { for (const c of list) c.postMessage({ plans: true }); }),
  ]));
});
const pages = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => new URL(c.url).pathname === '/');
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { offer } = e.notification.data ?? {};
  e.waitUntil(pages().then(async (list) => {
    if (!list.length) return self.clients.openWindow(`/#offer=${offer}`);
    list[0].postMessage({ offer });
    return list[0].focus();
  }));
});
