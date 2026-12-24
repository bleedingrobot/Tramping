// The whole record is one object in this browser's IndexedDB.
const blank = () => ({ version: 1, visits: {}, plans: [], tramps: [], times: {}, seeded: false });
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
  if (!db) return Promise.reject(new Error('Storage is not available.'));
  return wait(db.transaction('record', 'readwrite').objectStore('record').put(state, 'all'));
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Puts the starting record in once per browser, so huts removed later stay removed. */
export function seed(record, hutIds) {
  if (state.seeded) return false;
  restore(JSON.stringify(record), hutIds);
  state.seeded = true;
  return true;
}

export function backup() {
  const { seeded, ...record } = state;
  return JSON.stringify({ kind: 'tramping-record', ...record });
}

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const str = (x, n = 5000) => (typeof x === 'string' ? x.slice(0, n) : '');
const day = (x) => (/^\d{4}-\d\d-\d\d$/.test(x) ? x : '');

/** Adds a backup to the record. What is already here wins; nothing is removed. */
export function restore(text, hutIds) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('That is not a hut record file.'); }
  if (!isObj(d) || d.kind !== 'tramping-record') throw new Error('That is not a hut record file.');
  let huts = 0, plans = 0, tramps = 0;
  for (const [id, v] of Object.entries(isObj(d.visits) ? d.visits : {})) {
    if (!hutIds.has(id) || state.visits[id] || !isObj(v)) continue;
    state.visits[id] = { date: day(v.date), note: str(v.note) };
    huts++;
  }
  for (const p of Array.isArray(d.plans) ? d.plans : []) {
    if (!isObj(p) || !Array.isArray(p.days) || state.plans.some((q) => q.id === p.id)) continue;
    state.plans.push({
      id: str(p.id, 40) || newId(), name: str(p.name, 200), region: str(p.region, 20), start: day(p.start), notes: str(p.notes),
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
    if (!ok || state.tramps.some((q) => q.id === t.id)) continue;
    state.tramps.push({ id: str(t.id, 40) || newId(), name: str(t.name, 200), region: str(t.region, 20), date: day(t.date), points: t.points });
    tramps++;
  }
  for (const [k, v] of Object.entries(isObj(d.times) ? d.times : {})) if (!(k in state.times) && +v > 0) state.times[k] = +v;
  return { huts, plans, tramps };
}
