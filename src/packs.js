// Topo map tiles, packed into a few files for each range. A pack saved on this device works with no
// reception; until then single tiles are read out of the same files over the network.
// /topo/index.json: {version, ranges: {id: {parts: [bytes, …]}}}, /topo/<id>.json: {"z/x/y": [part, start, length]}
const BASE = `${import.meta.env?.VITE_TOPO_URL || '/topo'}/`;
let info = null, db = null, newer = null; // newer: an edition to swap to once all of it is here
const tiles = new Map(); // "z/x/y" -> [range, part, start, length]
const saved = new Map(); // "range/part" -> Blob

const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const store = (mode) => db.transaction('files', mode).objectStore('files');
const getJson = async (path) => { const r = await fetch(BASE + path, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); };

const file = (id, part, of = info) => `${BASE}${id}-${part}.bin?v=${of.version}`; // a new edition gets new addresses
const slot = (id, part, of = info) => `${of.prefix ?? ''}${id}/${part}`; // where a file is kept: each edition has its own places
const partsOf = (of, ids = null) => Object.entries(of.ranges).filter(([id]) => !ids || ids.includes(id)).flatMap(([id, r]) => r.parts.map((size, i) => ({ id, i, size })));
const withIndex = async (of) => ({ ...of, index: Object.fromEntries(await Promise.all(Object.keys(of.ranges).map(async (id) => [id, await getJson(`${id}.json?v=${of.version}`)]))) });
function use(edition) {
  info = edition;
  tiles.clear();
  for (const [id, list] of Object.entries(info.index)) for (const [k, t] of Object.entries(list)) if (!tiles.has(k)) tiles.set(k, [id, ...t]);
}
async function look() { // for a new edition. The one on this device stays in use until all of the new one is saved.
  const live = await getJson(`index.json?t=${Date.now()}`);
  if (live.version === info?.version) return;
  const next = await withIndex({ ...live, prefix: `${live.version}/` });
  if (saved.size) newer = next; else use(next);
}

/** Loads the list of tiles, from the network or else from what was saved. Returns false if there are no topo maps. */
export async function openPacks() {
  try {
    const req = indexedDB.open('tramping-topo', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    db = await wait(req);
  } catch { /* storage blocked: maps still work online */ }
  const kept = db && await wait(store('readonly').get('info')).catch(() => null);
  if (!kept?.index) { try { await look(); } catch { return false; } return true; }
  use(kept);
  for (const { id, i } of partsOf(info)) {
    const blob = await wait(store('readonly').get(slot(id, i)));
    if (blob) saved.set(`${id}/${i}`, blob);
  }
  look().catch(() => {}); // not waited for, so the maps open at once however poor the reception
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

/** Bytes saved and wanted, for all ranges or only those named. */
export const progress = (ids = null) => {
  let have = 0, total = 0;
  for (const { id, i, size } of info ? partsOf(info, ids) : []) { total += size; if (saved.has(`${id}/${i}`)) have += size; }
  return { have, total };
};

let stop = null;
export const saving = () => !!stop;
export const pauseSaving = () => stop?.abort();
/** Saves every range on this device, or only those named. Safe to stop and carry on later: finished files are kept. A newer edition is always fetched whole. */
export async function saveAll(onProgress, ids = null) {
  if (stop || !db) return;
  stop = new AbortController();
  const get = async (id, i, size, of) => {
    const res = await fetch(file(id, i, of), { signal: stop.signal }), blob = res.ok ? await res.blob() : null;
    if (blob?.size !== size) throw new Error(`${id}/${i} arrived incomplete`);
    await wait(store('readwrite').put(blob, slot(id, i, of)));
    return blob;
  };
  try {
    if (!newer) await wait(store('readwrite').put(info, 'info'));
    for (const { id, i, size } of newer ? [] : partsOf(info, ids)) {
      if (saved.has(`${id}/${i}`)) continue;
      saved.set(`${id}/${i}`, await get(id, i, size, info));
      onProgress();
    }
    if (newer) {
      const next = newer, fresh = new Map();
      for (const { id, i, size } of partsOf(next)) fresh.set(`${id}/${i}`, await wait(store('readonly').get(slot(id, i, next))) ?? await get(id, i, size, next));
      await wait(store('readwrite').put(next, 'info'));
      const old = partsOf(info).map(({ id, i }) => slot(id, i));
      use(next); saved.clear(); newer = null;
      for (const [k, b] of fresh) saved.set(k, b);
      for (const k of old) await wait(store('readwrite').delete(k));
    }
  } finally { stop = null; onProgress(); }
}
