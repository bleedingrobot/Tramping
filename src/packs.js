// Topo map tiles, packed into a few files for each area. An area saved on this device works with no
// reception; until then single tiles are read out of the same files over the network, and src/seen.js holds on to them.
// /topo/index.json: {ranges: {id: {v, parts: [bytes, …]}}}, /topo/<id>.json: {"z/x/y": [part, start, length]}
// Beside the areas are "nz" and "nz-between", the wider map under and between them (scripts/pack_country.py),
// and one for each sheet between the hut areas (scripts/pack_gaps.py).
// "old-<area>-<year>" packs are the old maps of the home areas (scripts/pack_old.py). Elsewhere those come from MapsPast.
// v is the edition of one area. A new edition is saved in full before it replaces the one on this device.
import { GAPS, REGIONS } from './geo.js';
import { oldPacks, oldTile } from './old.js';
import { dropSeen, getSeen, openSeen, putSeen } from './seen.js';

const BASE = `${import.meta.env?.VITE_TOPO_URL || '/topo'}/`;
let db = null, live = {}; // live: the newest edition of each area, { v, parts }
const held = {}; // what is saved here: area -> { v, parts, prefix, index, blobs: [] }
const indexes = new Map(); // area -> a promise of the tile list for its live edition

const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const store = (mode) => db.transaction('files', mode).objectStore('files');
const getJson = async (path) => { const r = await fetch(BASE + path, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); };
const file = (id, part, v) => `${BASE}${id}-${part}.bin?v=${v}`; // a new edition gets new addresses
const slot = (id, part, prefix) => `${prefix}${id}/${part}`; // where a file is kept: each edition has its own places
const plain = ({ v, parts, prefix, index }) => ({ v, parts, prefix, index });
const whole = (h) => !!h && h.parts.every((_, i) => h.blobs[i]);

/** Until December 2026 all areas shared one edition. Turns that record into one for each area. */
export function split(old) {
  return Object.fromEntries(Object.entries(old.ranges).map(([id, r]) => [id, { v: old.version, parts: r.parts, prefix: old.prefix ?? '', index: old.index[id] }]));
}
async function remember() { await wait(store('readwrite').put({ held: Object.fromEntries(Object.entries(held).map(([id, h]) => [id, plain(h)])), live }, 'areas')); }

/** Looks up what is saved, and what there is to save. Returns false if there are no topo maps. */
export async function openPacks() {
  await openSeen();
  try {
    const req = indexedDB.open('tramping-topo', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    db = await wait(req);
  } catch { /* storage blocked: maps still work online */ }
  let kept = db && await wait(store('readonly').get('areas')).catch(() => null);
  if (!kept && db) {
    const old = await wait(store('readonly').get('info')).catch(() => null);
    if (old?.index) { const all = split(old); kept = { held: all, live: Object.fromEntries(Object.entries(all).map(([id, { v, parts }]) => [id, { v, parts }])) }; }
  }
  for (const [id, h] of Object.entries(kept?.held ?? {})) {
    const blobs = await Promise.all(h.parts.map((_, i) => wait(store('readonly').get(slot(id, i, h.prefix)))));
    if (blobs.some(Boolean)) held[id] = { ...h, blobs };
  }
  live = kept?.live ?? {};
  const look = getJson(`index.json?t=${Date.now()}`).then(async (now) => { live = now.ranges; indexes.clear(); if (db) await remember().catch(() => {}); });
  if (Object.keys(live).length) { look.catch(() => {}); return true; } // not waited for, so the maps open at once however poor the reception
  try { await look; } catch { return false; }
  return true;
}

const listOf = (id) => {
  if (!indexes.has(id)) { const job = readList(id, live[id].v); indexes.set(id, job); job.catch(() => indexes.delete(id)); }
  return indexes.get(id);
};
async function readList(id, v) { // kept with the tiles, to tell without reception which pack a tile is in
  const had = await getSeen(`${id}/list`);
  if (had?.v === v) return JSON.parse(await had.blob.text());
  const list = await getJson(`${id}.json?v=${v}`);
  putSeen(`${id}/list`, new Blob([JSON.stringify(list)]), v);
  return list;
}
/** A tile from the live edition of an area not saved here, or null if that has none. */
async function fetchTile(id, key, signal) {
  const { v } = live[id], t = (await listOf(id))[key];
  if (!t) return null;
  const [part, start, length] = t, r = await fetch(file(id, part, v), { headers: { Range: `bytes=${start}-${start + length - 1}` }, signal });
  if (r.status !== 206) { r.body?.cancel(); throw new Error(`Tile ${key}: ${r.status}`); }
  const blob = new Blob([await r.arrayBuffer()], { type: 'image/webp' });
  putSeen(`${id}/${key}`, blob, v);
  return blob;
}
/** The areas whose map can hold a tile, then the sheets between them. */
export function areasAt(z, x, y) {
  const k = 256 * 2 ** (12 - z);
  return [...REGIONS, ...GAPS].filter((r) => x * k < r.x0 + r.w && (x + 1) * k > r.x0 && y * k < r.y0 + r.h && (y + 1) * k > r.y0).map((r) => r.id);
}
/** The packs that may hold a tile, best first. "nz" is the whole country out to zoom 10, and "nz-between" is closer in, where no hut area reaches. */
export function packsAt(z, x, y) {
  const areas = areasAt(z, x, y);
  return z <= 10 ? ['nz', ...areas] : [...areas, 'nz-between'];
}
/** One tile, from today's map or from an old one. */
export async function tile(key, signal, year = null) {
  const at = key.split('/').map(Number), near = year ? oldPacks(areasAt(...at), [year]) : packsAt(...at);
  for (const id of near) {
    const h = held[id], t = h?.index[key];
    if (t && h.blobs[t[0]]) return h.blobs[t[0]].slice(t[1], t[1] + t[2], 'image/webp');
  }
  let missed = null;
  for (const id of near) {
    if (!live[id]) continue;
    const had = await getSeen(`${id}/${key}`);
    if (had?.v === live[id].v) return had.blob;
    let blob = fetchTile(id, key, signal);
    // A tile of an older edition stands in when the new one can't be had, or is slow to come.
    if (had) blob = Promise.race([blob.catch(() => had.blob), new Promise((ok) => setTimeout(ok, 4000, had.blob))]);
    try { blob = await blob; } catch (e) { if (signal?.aborted) throw e; missed = e; continue; }
    if (blob) return blob;
  }
  if (missed) throw missed;
  if (!year || near.some((id) => live[id] || held[id])) return null;
  const name = `mapspast/${year}/${key}`, had = await getSeen(name);
  if (had) return had.blob;
  const blob = await oldTile(year, key, signal);
  if (blob) putSeen(name, blob, 1);
  return blob;
}

/** The areas whose old maps are packed. */
export const oldAreas = () => REGIONS.filter((r) => oldPacks([r.id]).some((id) => live[id] || held[id])).map((r) => r.id);

/** Bytes saved and wanted for the areas named. An older edition that is all here counts, as it works. */
export function progress(ids) {
  let have = 0, total = 0;
  for (const id of ids) {
    const h = held[id], n = (h ?? live[id])?.parts ?? [];
    n.forEach((size, i) => { total += size; if (h?.blobs[i]) have += size; });
  }
  return { have, total };
}
/** The bytes an area takes up, saved or not. */
export const sizeOf = (id) => (live[id] ?? held[id])?.parts.reduce((a, b) => a + b, 0) ?? 0;
/** Whether any of these areas has files still to fetch, or a newer edition. */
export const wants = (ids) => ids.some((id) => live[id] && (!whole(held[id]) || held[id].v !== live[id].v));

let stop = null;
export const saving = () => !!stop;
export const pauseSaving = () => stop?.abort();
/** Saves the areas named on this device. ids() is asked again after each file, so the list can change on the way. Safe to stop and carry on later: finished files are kept. */
export async function saveAll(onProgress, ids) {
  if (stop || !db) return;
  stop = new AbortController();
  const get = async (id, i, size, v, prefix) => {
    const old = await wait(store('readonly').get(slot(id, i, prefix)));
    if (old?.size === size) return old;
    const res = await fetch(file(id, i, v), { signal: stop.signal }), blob = res.ok ? await res.blob() : null;
    if (blob?.size !== size) throw new Error(`${id}/${i} arrived incomplete`);
    const put = () => wait(store('readwrite').put(blob, slot(id, i, prefix)));
    await put().catch(async () => { await dropSeen(); await put(); }); // an area someone chose to keep comes before what was only looked at
    return blob;
  };
  try {
    for (let id; (id = ids().find((k) => wants([k])));) {
      const now = live[id];
      if (held[id]?.v === now.v || !whole(held[id])) { // the first time, each file counts as it arrives
        if (held[id]?.v !== now.v) held[id] = { ...now, prefix: `${now.v}/`, index: await getJson(`${id}.json?v=${now.v}`), blobs: [] };
        const h = held[id];
        await remember();
        for (let i = 0; i < h.parts.length && ids().includes(id); i++) {
          if (h.blobs[i]) continue;
          h.blobs[i] = await get(id, i, h.parts[i], h.v, h.prefix);
          onProgress();
        }
        if (whole(h)) await dropSeen(id); // they are all in the area now
      } else { // a newer edition takes over once all of it is here
        const next = { ...now, prefix: `${now.v}/`, index: await getJson(`${id}.json?v=${now.v}`), blobs: [] }, old = held[id];
        for (const [i, size] of next.parts.entries()) next.blobs.push(await get(id, i, size, next.v, next.prefix));
        held[id] = next;
        await remember();
        for (const i of old.parts.keys()) await wait(store('readwrite').delete(slot(id, i, old.prefix)));
        onProgress();
      }
    }
  } finally { stop = null; onProgress(); }
}
/** Takes an area's maps off this device, with any tiles of it that were only looked at. */
export async function dropArea(id) {
  await dropSeen(id);
  const h = held[id];
  if (!h || !db) return;
  delete held[id];
  await remember();
  for (const i of h.parts.keys()) await wait(store('readwrite').delete(slot(id, i, h.prefix)));
}
