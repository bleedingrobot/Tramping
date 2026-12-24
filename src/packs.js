// Topo map tiles, packed into a few files for each range. A pack saved on this device works with no
// reception; until then single tiles are read out of the same files over the network.
// /topo/index.json: {version, ranges: {id: {parts: [bytes, …]}}}, /topo/<id>.json: {"z/x/y": [part, start, length]}
const BASE = `${import.meta.env?.VITE_TOPO_URL || '/topo'}/`;
let info = null, db = null;
const tiles = new Map(); // "z/x/y" -> [range, part, start, length]
const saved = new Map(); // "range/part" -> Blob

const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const store = (mode) => db.transaction('files', mode).objectStore('files');
const getJson = async (path) => { const r = await fetch(BASE + path); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); };

const file = (id, part) => `${BASE}${id}-${part}.bin?v=${info.version}`; // a new edition gets new addresses

/** Loads the list of tiles, from the network or else from what was saved. Returns false if there are no topo maps. */
export async function openPacks() {
  try {
    const req = indexedDB.open('tramping-topo', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    db = await wait(req);
  } catch { /* storage blocked: maps still work online */ }
  const kept = db && await wait(store('readonly').get('info')).catch(() => null);
  try {
    const live = await getJson(`index.json?t=${Date.now()}`);
    if (kept && kept.version !== live.version) await wait(store('readwrite').clear()); // a new edition replaces the old one
    info = live;
    if (kept?.version === live.version) info.index = kept.index;
  } catch { info = kept; }
  if (!info) return false;
  info.index ??= Object.fromEntries(await Promise.all(Object.keys(info.ranges).map(async (id) => [id, await getJson(`${id}.json?v=${info.version}`)])));
  for (const [id, list] of Object.entries(info.index)) for (const [k, t] of Object.entries(list)) if (!tiles.has(k)) tiles.set(k, [id, ...t]);
  if (db) {
    for (const [id, r] of Object.entries(info.ranges)) for (let i = 0; i < r.parts.length; i++) {
      const blob = await wait(store('readonly').get(`${id}/${i}`));
      if (blob) saved.set(`${id}/${i}`, blob);
    }
  }
  return true;
}

export async function tile(key, signal) {
  const t = tiles.get(key);
  if (!t) return null;
  const [id, part, start, length] = t, blob = saved.get(`${id}/${part}`);
  if (blob) return blob.slice(start, start + length, 'image/webp');
  const r = await fetch(file(id, part), { headers: { Range: `bytes=${start}-${start + length - 1}` }, signal });
  if (r.status !== 206) { r.body?.cancel(); throw new Error(`Tile ${key}: ${r.status}`); }
  return new Blob([await r.arrayBuffer()], { type: 'image/webp' });
}

export const progress = () => {
  let have = 0, total = 0;
  for (const [id, r] of Object.entries(info?.ranges ?? {})) r.parts.forEach((n, i) => { total += n; if (saved.has(`${id}/${i}`)) have += n; });
  return { have, total };
};

let stop = null;
export const saving = () => !!stop;
export const pauseSaving = () => stop?.abort();
/** Saves every range on this device. Safe to stop and carry on later: finished files are kept. */
export async function saveAll(onProgress) {
  if (stop || !db) return;
  stop = new AbortController();
  try {
    await wait(store('readwrite').put(info, 'info'));
    for (const [id, r] of Object.entries(info.ranges)) for (let i = 0; i < r.parts.length; i++) {
      const key = `${id}/${i}`;
      if (saved.has(key)) continue;
      const res = await fetch(file(id, i), { signal: stop.signal });
      const blob = res.ok ? await res.blob() : null;
      if (blob?.size !== r.parts[i]) throw new Error(`${key} arrived incomplete`);
      await wait(store('readwrite').put(blob, key));
      saved.set(key, blob);
      onProgress();
    }
  } finally { stop = null; onProgress(); }
}
