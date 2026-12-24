// Saves the paintings and 3D maps of all four ranges ahead of time, into the cache that src/sw.js reads.
// The build lists them in /files.json as { address: [fingerprint, bytes] }.
const key = (path, [print]) => `${path}?${print}`;
const wanted = async () => {
  const r = await fetch('/files.json');
  if (!r.ok) throw new Error('No list of files');
  // Phones draw the 3D map from the smaller pictures. The larger ones end in 2.
  const small = matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches;
  return Object.entries(await r.json()).filter(([path]) => !(small && /^\/terrain\/.*2\.webp$/.test(path)));
};
const missing = async (cache, list) => {
  const have = new Set((await cache.keys()).map((r) => r.url.slice(location.origin.length)));
  return list.filter(([path, f]) => !have.has(key(path, f)));
};
const bytes = (list) => list.reduce((n, [, f]) => n + f[1], 0);

/** { have, total } in bytes, or null while the site itself is not saved yet, or cannot be in this browser. */
export async function filesSaved() {
  try {
    if (!await caches.match('/', { ignoreVary: true })) return null; // the site itself comes first
    const list = await wanted(), total = bytes(list);
    return { have: total - bytes(await missing(await caches.open('files'), list)), total };
  } catch { return null; }
}
/** Saves whatever is not here yet, a few at a time. Throws if any did not arrive; the rest are kept. */
export async function saveFiles(onProgress = () => {}) {
  await Promise.race([navigator.serviceWorker?.ready, new Promise((ok) => setTimeout(ok, 20000))]); // the site itself is saved by then
  const cache = await caches.open('files'), list = await wanted(), todo = await missing(cache, list), total = bytes(list);
  let have = total - bytes(todo), failed = 0;
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let f = todo.shift(); f; f = todo.shift()) {
      try {
        const r = await fetch(f[0], { signal: AbortSignal.timeout(60000) }); // the service worker keeps it on the way past
        if (!r.ok) throw new Error(`${r.status}`);
        const blob = await r.blob();
        if (!await cache.match(key(...f))) await cache.put(key(...f), new Response(blob, { headers: { 'Content-Type': blob.type } })); // on a first visit it is not in charge yet
        have += f[1][1];
        onProgress({ have, total });
      } catch { failed++; }
    }
  }));
  if (failed) throw new Error(`${failed} files did not arrive`);
}
/** Brings in a newer version of the site itself, if there is one. */
export async function updateSite() {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg) return;
  await reg.update();
  const next = reg.installing ?? reg.waiting;
  if (next && next.state !== 'activated') await new Promise((ok, no) => next.addEventListener('statechange', () => { if (next.state === 'activated') ok(); else if (next.state === 'redundant') no(new Error('The update did not arrive')); }));
}
