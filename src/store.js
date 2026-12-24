import { cleanLoad } from './food.js';

// The whole record is one object in this browser's IndexedDB.
const blank = () => ({ version: 1, visits: {}, plans: [], tramps: [], photos: [], pins: [], times: {}, birds: {}, seeded: false, sync: null });
let db = null;
export let state = blank();

const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

export async function load() {
  const req = indexedDB.open('tramping', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('record');
  db = await wait(req);
  const saved = await wait(db.transaction('record').objectStore('record').get('all'));
  if (saved) state = { ...blank(), ...saved };
  navigator.storage?.persist?.();
}

export function save() {
  if (state.sync) stampEdits();
  if (!db) return Promise.reject(new Error('Storage is not available.'));
  return wait(db.transaction('record', 'readwrite').objectStore('record').put(state, 'all'));
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Puts the starting record in once per browser, so huts removed later stay removed. True if anything needs saving. */
export function seed(record, hutIds) {
  if (state.seeded && state.sync) return false;
  // The starting record counts as never edited, so a real change on any device beats it.
  const start = blank();
  merge(start, record, hutIds);
  state.sync = Object.fromEntries(Object.entries(itemsOf(start)).map(([k, v]) => [k, [print(v), 0]]));
  if (!state.seeded) merge(state, record, hutIds);
  state.seeded = true;
  stampEdits();
  return true;
}

// ---- Change times, for syncing -------------------------------------------
// state.sync maps 'kind/id' to [fingerprint, time last changed]. A removed item keeps its entry, with an empty fingerprint.
export function itemsOf(s) {
  const out = {};
  for (const [id, v] of Object.entries(s.visits)) out[`visit/${id}`] = v;
  for (const p of s.plans) out[`plan/${p.id}`] = p;
  for (const t of s.tramps) out[`tramp/${t.id}`] = t;
  for (const p of s.photos) out[`photo/${p.id}`] = p;
  for (const p of s.pins) out[`pin/${p.id}`] = p;
  for (const [k, v] of Object.entries(s.times)) out[`time/${k}`] = v;
  for (const [k, v] of Object.entries(s.birds)) out[`bird/${k}`] = v;
  return out;
}
const sorted = (k, v) => (isObj(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
function print(item) { // a tramp's points never change, so counting them is enough
  const text = JSON.stringify(item.points ? { ...item, points: item.points.length } : item, sorted);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
export function stampEdits(now = Date.now()) {
  const here = itemsOf(state);
  for (const [k, v] of Object.entries(here)) { const f = print(v); if (state.sync[k]?.[0] !== f) state.sync[k] = [f, now]; }
  for (const [k, s] of Object.entries(state.sync)) if (s[0] && !(k in here)) state.sync[k] = ['', now];
}

/** Takes in one item from the online copy if it is newer than ours. Returns whether anything changed. */
export function applyItem({ kind, id, data, edited, deleted }, hutIds) {
  const key = `${kind}/${id}`;
  if (!(edited > (state.sync[key]?.[1] ?? -1))) return false;
  const list = { plan: state.plans, tramp: state.tramps, photo: state.photos, pin: state.pins }[kind], map = { visit: state.visits, time: state.times, bird: state.birds }[kind];
  if (!list && !map) return false;
  const i = list?.findIndex((x) => x.id === id);
  if (deleted) {
    if (map) delete map[id]; else if (i >= 0) list.splice(i, 1);
    state.sync[key] = ['', edited];
    return true;
  }
  const clean = blank(); // the same checks a backup file gets
  merge(clean, { visits: kind === 'visit' && { [id]: data }, times: kind === 'time' && { [id]: data }, birds: kind === 'bird' && { [id]: data }, plans: kind === 'plan' && [data], tramps: kind === 'tramp' && [data], photos: kind === 'photo' && [data], pins: kind === 'pin' && [data] }, hutIds);
  const item = itemsOf(clean)[key];
  if (item === undefined) return false;
  if (map) map[id] = item;
  else if (i >= 0) Object.assign(list[i], item); // it may be open on screen, so keep the same object
  else list.push(item);
  state.sync[key] = [print(item), edited];
  return true;
}

export function backup() { // without photos: they are kept online, and a file of them would be huge
  const { seeded, sync, photos, ...record } = state;
  return JSON.stringify({ kind: 'tramping-record', ...record });
}

export const CONDITIONS = ['good', 'fair', 'rough'];
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const str = (x, n = 5000) => (typeof x === 'string' ? x.slice(0, n) : '');
const moment = (x) => (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(x) ? x : '');
const day = (x) => (/^\d{4}-\d\d-\d\d$/.test(x) ? x : '');

/** What someone chose for a tramp's story: their words, and which photos and details go in. */
const tale = (s) => ({
  words: str(s.words, 20000), cover: str(s.cover, 40), ends: s.ends !== false, notes: s.notes !== false, company: s.company === true,
  pics: Object.fromEntries(Object.entries(isObj(s.pics) ? s.pics : {}).filter(([k, v]) => /^[a-z0-9]{6,40}$/.test(k) && typeof v === 'boolean')),
});

/** Adds a backup to the record. What is already here wins; nothing is removed. */
export function restore(text, hutIds) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('That is not a hut record file.'); }
  if (!isObj(d) || d.kind !== 'tramping-record') throw new Error('That is not a hut record file.');
  return merge(state, d, hutIds);
}
function merge(into, d, hutIds) {
  let huts = 0, plans = 0, tramps = 0, pins = 0, birds = 0;
  for (const [id, v] of Object.entries(isObj(d.visits) ? d.visits : {})) {
    if (!hutIds.has(id) || into.visits[id] || !isObj(v)) continue;
    into.visits[id] = { date: day(v.date), note: str(v.note) };
    if (str(v.company)) into.visits[id].company = str(v.company, 500);
    if (CONDITIONS.includes(v.condition)) into.visits[id].condition = v.condition;
    huts++;
  }
  for (const p of Array.isArray(d.plans) ? d.plans : []) {
    if (!isObj(p) || !Array.isArray(p.days) || into.plans.some((q) => q.id === p.id)) continue;
    const extra = Object.fromEntries(['party', 'contact', 'car', 'overdue', 'due', 'alarm'].map((k) => [k, k === 'due' || k === 'alarm' ? moment(p[k]) : str(p[k], 1000)]).filter(([, v]) => v));
    if (Array.isArray(p.gear)) extra.gear = p.gear.filter(isObj).slice(0, 300).map((g) => ({ name: str(g.name, 100), packed: g.packed === true, ...(g.g >= 0 && g.g <= 50000 && { g: +g.g }) })).filter((g) => g.name);
    if (isObj(p.load)) extra.load = cleanLoad(p.load);
    into.plans.push({
      ...extra, id: str(p.id, 40) || newId(), name: str(p.name, 200), region: str(p.region, 20), start: day(p.start), notes: str(p.notes),
      days: p.days.filter(isObj).map((x) => ({
        legs: (Array.isArray(x.legs) ? x.legs : []).filter(isObj)
          .map((l) => ({ from: str(l.from, 100), to: str(l.to, 100), hours: +l.hours > 0 ? +l.hours : '' })),
      })),
    });
    plans++;
  }
  for (const t of Array.isArray(d.tramps) ? d.tramps : []) {
    const ok = isObj(t) && Array.isArray(t.points) && t.points.length > 1
      && t.points.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (!ok || into.tramps.some((q) => q.id === t.id)) continue;
    into.tramps.push({ id: str(t.id, 40) || newId(), name: str(t.name, 200), region: str(t.region, 20), date: day(t.date), points: t.points, ...(isObj(t.story) && { story: tale(t.story) }) });
    tramps++;
  }
  for (const p of Array.isArray(d.photos) ? d.photos : []) {
    if (!isObj(p) || !/^[a-z0-9]{6,40}$/.test(p.id) || into.photos.some((q) => q.id === p.id)) continue;
    const at = Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && Number.isFinite(p.lat) && Number.isFinite(p.lon);
    into.photos.push({ id: p.id, t: +p.t > 0 ? +p.t : 0, lat: at ? p.lat : null, lon: at ? p.lon : null, note: str(p.note, 1000), file: str(p.file, 200) });
  }
  for (const p of Array.isArray(d.pins) ? d.pins : []) {
    if (!isObj(p) || !/^[a-z0-9]{6,40}$/.test(p.id) || into.pins.some((q) => q.id === p.id)) continue;
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) continue;
    into.pins.push({ id: p.id, kind: /^[a-z]{1,20}$/.test(p.kind) ? p.kind : 'other', lat: p.lat, lon: p.lon, note: str(p.note), seen: day(p.seen) });
    pins++;
  }
  for (const [k, v] of Object.entries(isObj(d.times) ? d.times : {})) if (!(k in into.times) && +v > 0) into.times[k] = +v;
  for (const [k, v] of Object.entries(isObj(d.birds) ? d.birds : {})) { // 'hut id|bird id'
    const at = k.lastIndexOf('|');
    if (into.birds[k] || !isObj(v) || !hutIds.has(k.slice(0, at)) || !/^[a-z-]{2,40}$/.test(k.slice(at + 1)) || (v.heard !== true && v.seen !== true)) continue;
    into.birds[k] = { heard: v.heard === true, seen: v.seen === true, date: day(v.date) };
    birds++;
  }
  return { huts, plans, tramps, pins, birds };
}
