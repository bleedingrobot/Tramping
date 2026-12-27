// Saves the paintings, 3D maps and tracks of the areas kept on this device ahead of time, into the cache that src/sw.js reads.
// The build lists them in /files.json as { address: [fingerprint, bytes] }.
import { areaOf, isKept } from './areas.js';

const key = (path, [print]) => `${path}?${print}`;
// Phones draw the 3D map from the smaller pictures. The larger ones end in 2.
const LARGE = /^\/terrain\/.*2\.webp$/;
const smallScreen = () => matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches;
const wanted = async () => {
  const r = await fetch('/files.json');
  if (!r.ok) throw new Error('No list of files');
  const small = smallScreen();
  return Object.entries(await r.json()).filter(([path]) => { const id = areaOf(path); return !id || isKept(id); }).filter(([path]) => !(small && LARGE.test(path)));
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
let halt = false; // someone or something asked it to stop
let job = null, tries = 0, wake = null; // the saving under way, how often it has been round, and what ends a wait between two rounds
export const savingFiles = () => !!job;
/** Tries again at once if it is waiting, as when the phone wakes up. */
export const nudgeFiles = () => { tries = 0; wake?.(); };
/** Stops after the files on their way now. saveFiles carries on from there. */
export const stopFiles = () => { if (job) { halt = true; wake?.(); } };
/** Saves whatever is not here yet, a few at a time. Throws if any did not arrive; the rest are kept. */
export function saveFiles(onProgress = () => {}) {
  watchers.add(onProgress);
  halt = false;
  job ??= (async () => {
    // Areas can be added while it runs, so it looks again until there is nothing left. A lost connection gets a few more tries, further apart.
    tries = 0;
    for (let failed; (failed = await saveRound()) && !halt;) {
      if (++tries > 8) throw new Error(`${failed} files did not arrive`);
      await new Promise((ok) => { wake = ok; setTimeout(ok, Math.min(30000, 2000 * 2 ** tries)); });
      wake = null;
    }
  })().finally(() => { job = null; });
  return job.finally(() => watchers.delete(onProgress));
}
const watchers = new Set();
async function saveRound() {
  await Promise.race([navigator.serviceWorker?.ready, new Promise((ok) => setTimeout(ok, 20000))]); // the site itself is saved by then
  const cache = await caches.open('files');
  let failed = 0;
  for (const gone = new Set(); ;) {
    const list = await wanted(), todo = (await missing(cache, list)).filter(([path]) => !gone.has(path)), total = bytes(list);
    let have = total - bytes(todo), lost = false;
    if (!todo.length) return failed;
    await Promise.all([1, 2, 3, 4].map(async () => {
      for (let f = todo.shift(); f && !lost && !halt; f = todo.shift()) {
        gone.add(f[0]);
        try {
          const r = await fetch(f[0], { signal: AbortSignal.timeout(120000) }); // the service worker keeps it on the way past
          if (!r.ok) throw new Error(`${r.status}`);
          const blob = await r.blob();
          if (!await cache.match(key(...f))) await cache.put(key(...f), new Response(blob, { headers: { 'Content-Type': blob.type } })); // on a first visit it is not in charge yet
          have += f[1][1];
          count(f, 1);
          for (const tell of watchers) tell({ have, total });
        } catch { failed++; lost = !navigator.onLine; }
      }
    }));
    if (lost || halt) return failed;
  }
}
/** Takes an area's paintings, 3D map and tracks off this device. */
export async function dropFiles(id) {
  const cache = await caches.open('files');
  for (const r of await cache.keys()) if (areaOf(new URL(r.url).pathname) === id) await cache.delete(r);
  if (areas[id]) areas[id].have = 0;
}
/** Each area's files, as { id: { have, total } } in bytes, with what is for the whole site under "site". It is kept up to date as they are saved. */
const areas = {}, shelf = (path) => areaOf(path) ?? 'site';
const count = ([path, f], way) => { const id = shelf(path); if (areas[id]) areas[id].have += way * f[1]; };
export async function countFiles() {
  const r = await fetch('/files.json'), small = smallScreen();
  if (!r.ok) return areas;
  const list = Object.entries(await r.json()).filter(([path]) => !(small && LARGE.test(path)));
  const left = new Set(await caches.open('files').then((c) => missing(c, list)).catch(() => list));
  for (const id of Object.keys(areas)) delete areas[id];
  for (const f of list) { const a = areas[shelf(f[0])] ??= { have: 0, total: 0 }; a.total += f[1][1]; if (!left.has(f)) a.have += f[1][1]; }
  return areas;
}
/** Brings in a newer version of the site itself, if there is one. */
export async function updateSite() {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg) return;
  await reg.update();
  const next = reg.installing ?? reg.waiting;
  if (next && next.state !== 'activated') await new Promise((ok, no) => next.addEventListener('statechange', () => { if (next.state === 'activated') ok(); else if (next.state === 'redundant') no(new Error('The update did not arrive')); }));
}
