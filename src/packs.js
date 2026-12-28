// Topo map tiles, packed into a few files for each area. An area saved on this device works with no
// reception; until then single tiles are read out of the same files over the network, and src/seen.js holds on to them.
// /topo/index.json: {ranges: {id: {v, parts: [bytes, …]}}}, /topo/<id>.json: {"z/x/y": [part, start, length]}
// Beside the areas are "nz" and "nz-between", the wider map under and between them (scripts/pack_country.py),
// and one for each sheet between the hut areas (scripts/pack_gaps.py).
// "more-<area>" has the closer tiles that an area's own pack leaves out, away from its huts (scripts/pack_closer.py).
// "old-<area>-<year>" packs are the old maps (scripts/pack_old.py), and "old-<area>-fill" what goes in their gaps
// (scripts/fill_old.py). Closer in than they go, old maps come from MapsPast.
// v is the edition of one area. A new edition is saved in full before it replaces the one on this device.
import { GAPS, REGIONS } from './geo.js';
import { isYear, oldPacks, oldPlaces, oldTile } from './old.js';
import { HOME, closer } from './areas.js';
import { dropSeen, getSeen, isFull, makeRoom, openSeen, putSeen } from './seen.js';

const BASE = `${import.meta.env?.VITE_TOPO_URL || '/topo'}/`;
let db = null, live = {}; // live: the newest edition of each area, { v, parts }
const held = {}; // what is saved here: area -> { v, parts, prefix, has: [whether each file is here] }. Its tile list and files are only opened when a tile is asked for, so having everything saved doesn't slow the site
const opened = new Map(); // where something is kept -> a promise of it, once it has been asked for
const indexes = new Map(); // area -> a promise of the tile list for its live edition

class Wrong extends Error {} // the server answered, but not with the file, so asking again soon won't help
const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const store = (mode) => db.transaction('files', mode).objectStore('files');
const getJson = async (path) => { const r = await fetch(BASE + path, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new (r.status < 500 && r.status !== 429 ? Wrong : Error)(`${path}: ${r.status}`); return r.json(); };
const file = (id, part, v) => `${BASE}${id}-${part}.bin?v=${v}`; // a new edition gets new addresses
const slot = (id, part, prefix) => `${prefix}${id}/${part}`; // where a file is kept: each edition has its own places
const plain = ({ v, parts, prefix }) => ({ v, parts, prefix });
const whole = (h) => !!h && h.parts.every((_, i) => h.has[i]);
/** Something kept on this device: a file of tiles, or the list of an area's tiles. */
function open(at, read = (x) => x) {
  if (!opened.has(at)) { const job = wait(store('readonly').get(at)).then(read); opened.set(at, job); job.catch(() => opened.delete(at)); }
  return opened.get(at);
}
const heldList = (id) => open(slot(id, 'list', held[id].prefix), (x) => (x ? JSON.parse(x) : {}));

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
  if (kept) {
    const here = new Set(await wait(store('readonly').getAllKeys())), lists = Object.entries(kept.held).filter(([, h]) => h.index);
    if (lists.length) { // until 26 December 2026 the lists were all in the one record, which was read and written whole every time the site opened
      const files = store('readwrite');
      for (const [id, h] of lists) { const at = slot(id, 'list', h.prefix); files.put(JSON.stringify(h.index), at); here.add(at); }
      await wait(files.put({ held: Object.fromEntries(Object.entries(kept.held).map(([id, h]) => [id, plain(h)])), live: kept.live }, 'areas'));
    }
    for (const [id, h] of Object.entries(kept.held)) {
      const has = h.parts.map((_, i) => here.has(slot(id, i, h.prefix)));
      if (has.some(Boolean) && here.has(slot(id, 'list', h.prefix))) held[id] = { ...plain(h), has };
    }
  }
  live = kept?.live ?? {};
  const look = getJson(`index.json?t=${Date.now()}`).then(async (now) => { const news = JSON.stringify(now.ranges) !== JSON.stringify(live); live = now.ranges; if (news) { indexes.clear(); if (db) await remember().catch(() => {}); } });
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
  const blob = await sound(await r.blob());
  if (blob?.size !== length) throw new Error(`Tile ${key} arrived broken`);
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
  return z <= 10 ? ['nz', ...areas] : z === 13 ? [...areas, ...areas.map(closer)] : [...areas, 'nz-between'];
}
/** A picture read off this device, or null if what came back isn't one. A phone's storage can lose or garble part of a file. */
export async function sound(blob) {
  const bytes = await blob.arrayBuffer().catch(() => null), head = bytes && new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength));
  const webp = head?.[0] === 0x52 && head[1] === 0x49, png = head?.[0] === 0x89 && head[1] === 0x50;
  return bytes?.byteLength === blob.size && (webp || png) ? new Blob([bytes], { type: webp ? 'image/webp' : 'image/png' }) : null;
}
const SLOW = 6000; // ms to wait for this device's storage before asking the network instead
const inTime = (job) => (navigator.onLine ? Promise.race([job, new Promise((_, no) => { setTimeout(no, SLOW, new Error('Storage is slow')); })]) : job);
/** A tile out of a saved area, or null if that has none. A file that can't be read is let go, to be saved again. */
async function heldTile(id, key) {
  const h = held[id], t = (await heldList(id))[key];
  if (!t || !h.has[t[0]]) return null;
  const [part, start, length] = t, at = slot(id, part, h.prefix);
  for (let go = 0; go < 2; go++) {
    const file = await open(at), blob = file && await sound(file.slice(start, start + length));
    if (blob?.size === length) return blob;
    opened.delete(at);
  }
  console.warn('Topo map', id, 'file', part, 'can not be read');
  if (navigator.onLine && held[id] === h && h.has[part]) { h.has[part] = false; await wait(store('readwrite').delete(at)); }
  return null;
}
const seenTile = async (key) => { const had = await getSeen(key), blob = had && await sound(had.blob); return blob && { v: had.v, blob }; };
const FILLED = 3; // the edition of tiles from MapsPast: until 29 December 2026 they were kept with the gaps between sheets
/** A tile from one of the packs over the network, or as it was when last looked at. */
async function awayTile(id, key, signal) {
  const had = await seenTile(`${id}/${key}`);
  if (had?.v === live[id].v) return had.blob;
  const job = fetchTile(id, key, signal);
  // A tile of an older edition stands in when the new one can't be had, or is slow to come.
  return had ? Promise.race([job.catch(() => had.blob), new Promise((ok) => setTimeout(ok, 4000, had.blob))]) : job;
}
/** One tile, from today's map or from an old one. */
export async function tile(key, signal, year = null) {
  const at = key.split('/').map(Number);
  if (year) return pastTile(key, at, signal, year);
  const near = packsAt(...at);
  for (const id of near) {
    if (!held[id]) continue;
    try {
      const blob = await inTime(heldTile(id, key));
      if (blob) return blob;
    } catch { /* can't be read just now, so look elsewhere */ }
  }
  let missed = null;
  for (const id of near) {
    if (!live[id]) continue;
    try {
      const blob = await awayTile(id, key, signal);
      if (blob) return blob;
    } catch (e) { if (signal?.aborted) throw e; missed = e; }
  }
  if (missed) throw missed;
  return null;
}
export const WIDEST = 5; // the furthest out there are tiles for
/** A tile, or the wider one that takes it in where the maps have no closer look, or it can't be fetched. up is how many zooms out it came from, and missed whether a closer one could not be had. */
export async function nearestTile(z, x, y, signal, year) {
  let missed = null;
  for (let up = 0; up < 6 && z - up >= WIDEST; up++) {
    try {
      const blob = await tile(`${z - up}/${x >> up}/${y >> up}`, signal, year);
      if (blob) return { blob, up, missed: !!missed };
    } catch (e) { if (signal?.aborted) throw e; missed = e; }
  }
  if (missed) throw missed;
  return null;
}
/** One tile of an old map. A later pack in the list can be from another year, so each is looked in before the next, and a year that can't be had is never passed over for one that can. */
async function pastTile(key, at, signal, year) {
  const saved = (id) => whole(held[`old-${id}-${year}`]), around = areasAt(...at), own = at[0] < 14 && around.find((id) => HOME.includes(id) && saved(id));
  const areas = own ? [own] : around.sort((a, b) => saved(b) - saved(a)); // a home area's packs have all of its tiles out to zoom 13. The others share theirs out
  const places = oldPlaces(year, key, areas);
  let missed = null, of = null;
  for (const [id, k, from] of places) {
    if (missed && from !== of) break;
    of = from;
    let blob = null;
    try { blob = held[id] && await inTime(heldTile(id, k)); } catch { /* can't be read just now, so look elsewhere */ }
    if (!blob && live[id] && !whole(held[id])) try { blob = await awayTile(id, k, signal); } catch (e) { if (signal?.aborted) throw e; missed = e; }
    if (blob) return blob;
  }
  if (missed) throw missed;
  if (at[0] < 14 && places.some(([id]) => live[id] || held[id])) return null; // the packs have zoom 14 beside the tracks only
  const name = `mapspast/${year}/${key}`, had = await seenTile(name);
  if (had && (had.v === FILLED || !navigator.onLine)) return had.blob;
  const blob = await oldTile(year, key, signal);
  if (blob) putSeen(name, blob, FILLED);
  return blob;
}

/** Whether old maps of any of these areas are saved on this device. */
export const hasOld = (areas) => oldPacks(areas).some((id) => isYear(id) && whole(held[id]));

/** Bytes saved and wanted for the areas named. An older edition that is all here counts, as it works. */
export function progress(ids) {
  let have = 0, total = 0;
  for (const id of ids) {
    const h = held[id], n = (h ?? live[id])?.parts ?? [];
    n.forEach((size, i) => { total += size; if (h?.has[i]) have += size; });
  }
  return { have, total };
}
/** The bytes an area takes up, saved or not. */
export const sizeOf = (id) => (live[id] ?? held[id])?.parts.reduce((a, b) => a + b, 0) ?? 0;
/** Whether any of these areas has files still to fetch, or a newer edition. */
export const wants = (ids) => ids.some((id) => live[id] && (!whole(held[id]) || held[id].v !== live[id].v));

let stop = null, resting = null, misses = 0; // misses: how many tries in a row have failed
export const saving = () => !!stop;
/** Whether saving is only waiting for the connection to come back. */
export const waiting = () => !!resting;
export const pauseSaving = () => stop?.abort();
/** Tries again at once if it is waiting, as when the phone wakes up. */
export const nudge = () => { misses = 0; resting?.(); };
/** Resolves after a while, or as soon as the connection comes back. Saving can be stopped meanwhile. */
const rest = (ms, signal) => new Promise((ok, no) => {
  const end = () => { clearTimeout(timer); removeEventListener('online', end); signal.removeEventListener('abort', end); resting = null; if (signal.aborted) no(signal.reason); else ok(); };
  const timer = setTimeout(end, ms);
  resting = end;
  addEventListener('online', end);
  signal.addEventListener('abort', end);
});
const STALL = 30000; // ms without a single byte before a download is given up and asked for again
/** Fetches a file. `got` is what arrived of it before, { chunks, size }, and it carries on from there. */
export async function fetchPart(url, size, got, signal) {
  const ctl = new AbortController(), quit = () => ctl.abort(signal.reason);
  let timer = 0;
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(new Error('No answer')), STALL); };
  signal.throwIfAborted();
  signal.addEventListener('abort', quit);
  alive();
  try {
    const res = await fetch(url, { signal: ctl.signal, ...(got.size && { headers: { Range: `bytes=${got.size}-` } }) });
    if (!res.ok) { res.body?.cancel(); throw res.status >= 500 || res.status === 429 ? new Error(`${url}: ${res.status}`) : new Wrong(`${url}: ${res.status}`); }
    if (got.size && res.status !== 206) { got.chunks = []; got.size = 0; } // it starts from the beginning
    for (const reader = res.body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      got.chunks.push(value); got.size += value.length;
    }
    const all = new Blob(got.chunks);
    if (all.size < size) throw new Error(`${url} arrived incomplete`);
    if (all.size > size) throw new Wrong(`${url} is not the size it should be`);
    return all;
  } catch (e) { if (e instanceof Wrong) { got.chunks = []; got.size = 0; } throw e; } finally { clearTimeout(timer); signal.removeEventListener('abort', quit); }
}
/**
 * Saves the areas named on this device. ids() is asked again after each file, so the list can change on the way. Safe to stop and carry on later: finished files are kept.
 * With `patient` it waits out a lost connection and carries on where it was. One pack that can't be had doesn't hold up the others. Throws if any are missing at the end.
 */
export async function saveAll(onProgress, ids, patient = false) {
  if (stop || !db) return;
  const { signal } = stop = new AbortController(), partial = new Map(), skip = new Set();
  let trouble = null;
  misses = 0;
  const get = async (id, i, size, v, prefix) => {
    const at = slot(id, i, prefix), old = await wait(store('readonly').get(at));
    if (old?.size === size) return;
    if (!partial.has(at)) partial.set(at, { chunks: [], size: 0 });
    const blob = await fetchPart(file(id, i, v), size, partial.get(at), signal);
    partial.delete(at);
    const put = () => wait(store('readwrite').put(blob, at));
    for (let done = false; !done;) { // an area someone chose to keep comes before what was only looked at
      try { await put(); done = true; } catch (e) { if (!isFull(e) || !await makeRoom(2 * size)) throw e; }
    }
    misses = 0;
  };
  const begin = async (id, now) => {
    const prefix = `${now.v}/`, list = JSON.stringify(await getJson(`${id}.json?v=${now.v}`));
    await wait(store('readwrite').put(list, slot(id, 'list', prefix)));
    return { ...plain({ ...now, prefix }), has: now.parts.map(() => false) };
  };
  const save = async (id) => {
    const now = live[id];
    if (held[id]?.v === now.v || !whole(held[id])) { // the first time, each file counts as it arrives
      if (held[id]?.v !== now.v) { held[id] = await begin(id, now); await remember(); }
      const h = held[id];
      for (let i = 0; i < h.parts.length && ids().includes(id) && held[id] === h; i++) {
        if (h.has[i]) continue;
        await get(id, i, h.parts[i], h.v, h.prefix);
        h.has[i] = true;
        if (held[id] !== h) await scrap(id, h); // it was taken off this device meanwhile
        onProgress();
      }
      if (whole(h)) await dropSeen(id); // they are all in the area now
    } else { // a newer edition takes over once all of it is here
      const next = await begin(id, now), old = held[id];
      for (const [i, size] of next.parts.entries()) { await get(id, i, size, next.v, next.prefix); next.has[i] = true; }
      held[id] = next;
      await remember();
      await scrap(id, old);
      onProgress();
    }
  };
  try {
    for (let id; (id = ids().find((k) => !skip.has(k) && wants([k])));) {
      try { await save(id); } catch (e) {
        if (signal.aborted || e?.name === 'QuotaExceededError') throw e;
        console.warn('Topo map', id, e);
        if (e instanceof Wrong) { trouble = e; skip.add(id); continue; }
        misses++;
        if (!patient || (navigator.onLine && misses > 12)) throw e;
        const quiet = rest(Math.min(30000, 1500 * 2 ** misses), signal); // tried even when the browser says it is offline, as it can be wrong for a while after the phone wakes
        onProgress();
        await quiet;
        onProgress();
      }
    }
    if (trouble) throw trouble;
  } finally { stop = null; onProgress(); }
}
/** Deletes an area's files and tile list. */
async function scrap(id, h) {
  for (const i of [...h.parts.keys(), 'list']) { const at = slot(id, i, h.prefix); opened.delete(at); await wait(store('readwrite').delete(at)); }
}
/** Takes an area's maps off this device, with any tiles of it that were only looked at. */
export async function dropArea(id) {
  await dropSeen(id);
  const h = held[id];
  if (!h || !db) return;
  delete held[id];
  await remember();
  await scrap(id, h);
}
