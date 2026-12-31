import { cleanLoad } from './food.js';
import { cleanRoute } from './routes.js';
import { cleanBag } from './huntlog.js';
import { cleanEmail } from './tell.js';

// The whole record is one object in this browser's IndexedDB.
const blank = () => ({ version: 1, visits: {}, plans: [], tramps: [], photos: [], pins: [], guides: [], times: {}, birds: {}, falls: {}, dips: {}, caves: {}, coast: {}, relics: {}, plants: {}, trees: {}, finds: {}, bridges: {}, people: {}, sync: null });
let db = null, rev = '', channel = null; // rev: which saved copy of the record this page last read or wrote
export let state = blank();

const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

export async function load() {
  const req = indexedDB.open('tramping', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('record');
  db = await wait(req);
  const box = db.transaction('record').objectStore('record'), [saved, last] = await Promise.all([wait(box.get('all')), wait(box.get('rev'))]);
  if (saved) state = { ...blank(), ...saved };
  rev = last ?? '';
  navigator.storage?.persist?.();
}

export function save() {
  if (state.sync) stampEdits();
  if (!db) return Promise.reject(new Error('Storage is not available.'));
  return swap('readwrite').then((news) => { channel?.postMessage('saved'); return news; });
}

// ---- The same record open twice --------------------------------------------
// The site can be open in two tabs, or on the home screen and in a tab. Each holds the whole record, so before one saves
// it takes in whatever the other has saved since, item by item, and the latest change to each item wins.
/** Reads what another page has saved, if anything, and with 'readwrite' saves the two together. True if there was news. */
function swap(mode) {
  return new Promise((ok, no) => {
    const job = db.transaction('record', mode), box = job.objectStore('record');
    let news = false;
    job.oncomplete = () => ok(news);
    job.onerror = job.onabort = () => no(job.error);
    const put = () => { if (mode === 'readwrite') { rev = newId(); box.put(state, 'all'); box.put(rev, 'rev'); } };
    box.get('rev').onsuccess = ({ target: { result: last = '' } }) => {
      if (last === rev) return put();
      box.get('all').onsuccess = ({ target: { result: saved } }) => { news = takeIn(saved); rev = last; put(); };
    };
  });
}
/** Takes every item that was changed later in another copy of the record. True if anything here changed. */
export function takeIn(saved) {
  if (!saved?.sync || !state.sync) return false;
  const theirs = itemsOf({ ...blank(), ...saved }), lists = { plan: 'plans', tramp: 'tramps', photo: 'photos', pin: 'pins', guide: 'guides' }, maps = { visit: 'visits', time: 'times', bird: 'birds', fall: 'falls', dip: 'dips', cave: 'caves', coast: 'coast', relic: 'relics', plant: 'plants', tree: 'trees', find: 'finds', bridge: 'bridges', person: 'people' };
  let news = false;
  for (const [key, [mark, at]] of Object.entries(saved.sync)) {
    const mine = state.sync[key];
    if (!(at > (mine?.[1] ?? -1)) || (mark && !(key in theirs))) continue;
    state.sync[key] = [mark, at];
    if (mine?.[0] === mark) continue;
    const cut = key.indexOf('/'), kind = key.slice(0, cut), id = key.slice(cut + 1), map = state[maps[kind]], list = state[lists[kind]];
    if (map) { if (mark) map[id] = theirs[key]; else delete map[id]; }
    if (list) {
      const i = list.findIndex((x) => x.id === id);
      if (!mark) { if (i >= 0) list.splice(i, 1); } else if (i < 0) list.push(theirs[key]);
      else { for (const k of Object.keys(list[i])) if (!(k in theirs[key])) delete list[i][k]; Object.assign(list[i], theirs[key]); } // it may be open on screen, so keep the same object
    }
    news = true;
  }
  return news;
}
/** Reads anything another page has saved. True if there was news. */
export function catchUp() {
  if (!db || !state.sync) return Promise.resolve(false);
  stampEdits();
  return swap('readonly');
}
/** Keeps this page up with others that have the record open. onNews is called when they changed something. */
export function listen(onNews) {
  let timer;
  const look = () => { clearTimeout(timer); if (!document.hidden) timer = setTimeout(() => catchUp().then((news) => news && onNews(), () => {}), 200); };
  if (globalThis.BroadcastChannel) { channel = new BroadcastChannel('tramping'); channel.onmessage = look; }
  document.addEventListener('visibilitychange', look);
}
/** Whether a photo was in the record once and has been taken out of it. */
export const photoGone = (id) => state.sync?.[`photo/${id}`]?.[0] === '';

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Starts keeping change times, if this browser has none yet. True if anything needs saving. */
export function begin() {
  if (state.sync) return false;
  state.sync = {};
  stampEdits(1); // when things from before syncing changed is not known, so any real change on another device beats them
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
  for (const r of s.guides) out[`guide/${r.id}`] = r;
  for (const [k, v] of Object.entries(s.times)) out[`time/${k}`] = v;
  for (const [k, v] of Object.entries(s.birds)) out[`bird/${k}`] = v;
  for (const [k, v] of Object.entries(s.falls)) out[`fall/${k}`] = v;
  for (const [k, v] of Object.entries(s.dips)) out[`dip/${k}`] = v;
  for (const [k, v] of Object.entries(s.caves)) out[`cave/${k}`] = v;
  for (const [k, v] of Object.entries(s.coast)) out[`coast/${k}`] = v;
  for (const [k, v] of Object.entries(s.relics)) out[`relic/${k}`] = v;
  for (const [k, v] of Object.entries(s.plants)) out[`plant/${k}`] = v;
  for (const [k, v] of Object.entries(s.trees)) out[`tree/${k}`] = v;
  for (const [k, v] of Object.entries(s.finds)) out[`find/${k}`] = v;
  for (const [k, v] of Object.entries(s.bridges)) out[`bridge/${k}`] = v;
  for (const [k, v] of Object.entries(s.people)) out[`person/${k}`] = v;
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
  const list = { plan: state.plans, tramp: state.tramps, photo: state.photos, pin: state.pins, guide: state.guides }[kind], map = { visit: state.visits, time: state.times, bird: state.birds, fall: state.falls, dip: state.dips, cave: state.caves, coast: state.coast, relic: state.relics, plant: state.plants, tree: state.trees, find: state.finds, bridge: state.bridges, person: state.people }[kind];
  if (!list && !map) return false;
  const i = list?.findIndex((x) => x.id === id);
  if (deleted) {
    if (map) delete map[id]; else if (i >= 0) list.splice(i, 1);
    state.sync[key] = ['', edited];
    return true;
  }
  const clean = blank(); // the same checks a backup file gets
  merge(clean, { visits: kind === 'visit' && { [id]: data }, times: kind === 'time' && { [id]: data }, birds: kind === 'bird' && { [id]: data }, falls: kind === 'fall' && { [id]: data }, dips: kind === 'dip' && { [id]: data }, caves: kind === 'cave' && { [id]: data }, coast: kind === 'coast' && { [id]: data }, relics: kind === 'relic' && { [id]: data }, plants: kind === 'plant' && { [id]: data }, trees: kind === 'tree' && { [id]: data }, finds: kind === 'find' && { [id]: data }, bridges: kind === 'bridge' && { [id]: data }, people: kind === 'person' && { [id]: data }, plans: kind === 'plan' && [data], tramps: kind === 'tramp' && [data], photos: kind === 'photo' && [data], pins: kind === 'pin' && [data], guides: kind === 'guide' && [data] }, hutIds);
  const item = itemsOf(clean)[key];
  if (item === undefined) return false;
  if (map) map[id] = item;
  else if (i >= 0) { for (const k of Object.keys(list[i])) if (!(k in item)) delete list[i][k]; Object.assign(list[i], item); } // it may be open on screen, so keep the same object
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

const SPOT = /^\d{6}-\d{7,9}$/; // the id of a waterfall, hot spring, swimming spot, bridge or cave, made from where it is
const SLUG = /^[a-z0-9-]{3,60}$/; // the id of a lighthouse or shipwreck
const TREE = /^[a-z0-9-]{2,40}$/; // the id of a giant tree
const shotIds = (list) => list.filter((x) => typeof x === 'string' && /^[a-z0-9]{6,40}$/.test(x)).slice(0, 100);
/** What someone chose for a tramp's story: their words, and which photos and details go in. */
const tale = (s) => ({
  words: str(s.words, 20000), cover: str(s.cover, 40), ends: s.ends !== false, notes: s.notes !== false, company: s.company === true,
  pics: Object.fromEntries(Object.entries(isObj(s.pics) ? s.pics : {}).filter(([k, v]) => /^[a-z0-9]{6,40}$/.test(k) && typeof v === 'boolean')),
});

/** The days a joined tramp was made from, if they still add up to it. */
function daysJoined({ parts, points }) {
  if (!Array.isArray(parts) || parts.length > 100 || !parts.every((p) => isObj(p) && Number.isInteger(p.n) && p.n > 1) || parts.reduce((n, p) => n + p.n, 0) !== points.length) return {};
  return { parts: parts.map((p) => ({ name: str(p.name, 200), n: p.n, ...(isObj(p.story) && { story: tale(p.story) }), ...(Array.isArray(p.film) && { film: shotIds(p.film) }), ...(p.apart === true && { apart: true }) })) };
}

/** Adds a backup to the record. What is already here wins; nothing is removed. */
export function restore(text, hutIds) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('That is not a hut record file.'); }
  if (!isObj(d) || d.kind !== 'tramping-record') throw new Error('That is not a hut record file.');
  return merge(state, d, hutIds);
}
function merge(into, d, hutIds) {
  let huts = 0, plans = 0, tramps = 0, pins = 0, birds = 0, guides = 0, falls = 0, dips = 0, caves = 0, coast = 0, relics = 0, plants = 0, trees = 0, finds = 0, bridges = 0, people = 0;
  for (const [id, v] of Object.entries(isObj(d.visits) ? d.visits : {})) {
    if (!hutIds.has(id) || into.visits[id] || !isObj(v)) continue;
    into.visits[id] = { date: day(v.date), note: str(v.note) };
    if (str(v.company)) into.visits[id].company = str(v.company, 500);
    if (CONDITIONS.includes(v.condition)) into.visits[id].condition = v.condition;
    const again = (Array.isArray(v.again) ? v.again : []).filter(isObj).slice(0, 1000).map((x) => ({ date: day(x.date) }));
    if (again.length) into.visits[id].again = again;
    huts++;
  }
  for (const p of Array.isArray(d.plans) ? d.plans : []) {
    if (!isObj(p) || !Array.isArray(p.days) || into.plans.some((q) => q.id === p.id)) continue;
    const extra = Object.fromEntries(['party', 'contact', 'car', 'overdue', 'due', 'alarm'].map((k) => [k, k === 'due' || k === 'alarm' ? moment(p[k]) : str(p[k], 1000)]).filter(([, v]) => v));
    if (Array.isArray(p.gear)) extra.gear = p.gear.filter(isObj).slice(0, 300).map((g) => ({ name: str(g.name, 100), packed: g.packed === true, ...(g.g >= 0 && g.g <= 50000 && { g: +g.g }) })).filter((g) => g.name);
    if (Array.isArray(p.tell) && p.tell.length) extra.tell = p.tell.filter((x) => typeof x === 'string' && /^[a-z0-9]{6,40}$/.test(x)).slice(0, 50); // the saved people it goes to
    if (isObj(p.load)) extra.load = cleanLoad(p.load);
    if (day(p.done)) extra.done = p.done; // the day it was marked completed
    into.plans.push({
      ...extra, id: str(p.id, 40) || newId(), name: str(p.name, 200), region: str(p.region, 20), start: day(p.start), notes: str(p.notes),
      days: p.days.filter(isObj).map((x) => ({
        legs: (Array.isArray(x.legs) ? x.legs : []).filter(isObj)
          .map((l) => ({ from: str(l.from, 100), to: str(l.to, 100), hours: +l.hours > 0 ? +l.hours : '', ...(Array.isArray(l.via) && l.via.length && { via: l.via.filter((v) => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite)).slice(0, 100) }) })),
      })),
    });
    plans++;
  }
  for (const t of Array.isArray(d.tramps) ? d.tramps : []) {
    const ok = isObj(t) && Array.isArray(t.points) && t.points.length > 1
      && t.points.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (!ok || into.tramps.some((q) => q.id === t.id)) continue;
    into.tramps.push({ id: str(t.id, 40) || newId(), name: str(t.name, 200), region: str(t.region, 40), date: day(t.date), points: t.points, ...(isObj(t.story) && { story: tale(t.story) }),
      ...(Array.isArray(t.film) && { film: shotIds(t.film) }), ...(t.apart === true && { apart: true }), ...daysJoined(t) }); // film: the photos chosen for its video
    tramps++;
  }
  for (const p of Array.isArray(d.photos) ? d.photos : []) {
    if (!isObj(p) || !/^[a-z0-9]{6,40}$/.test(p.id) || into.photos.some((q) => q.id === p.id)) continue;
    const at = Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && Number.isFinite(p.lat) && Number.isFinite(p.lon);
    into.photos.push({ id: p.id, t: +p.t > 0 ? +p.t : 0, lat: at ? p.lat : null, lon: at ? p.lon : null, note: str(p.note, 1000), file: str(p.file, 200), ...(p.guess === true && at && { guess: true }), ...(p.takeout === true && { takeout: true }), ...(SPOT.test(p.fall) && { fall: p.fall }), ...(SPOT.test(p.dip) && { dip: p.dip }), ...(SPOT.test(p.bridge) && { bridge: p.bridge }), ...(SLUG.test(p.coast ?? '') && { coast: p.coast }), ...(SPOT.test(p.cave) && { cave: p.cave }), ...(SPOT.test(p.relic) && { relic: p.relic }), ...(TREE.test(p.tree ?? '') && { tree: p.tree }), ...(/^[a-z0-9-]{3,40}$/.test(p.then ?? '') && { then: p.then }) }); // guess: placed going by the date alone. takeout: from Google Takeout, so the nightly backup leaves its picture out. relic: the old tramway or mine it is of. bridge: the bridge or cableway. fall, dip, cave, coast, tree: the waterfall, hot spring, swimming spot, glowworms, cave, lighthouse or shipwreck or giant tree it is of. then: the old photo it goes beside
  }
  for (const p of Array.isArray(d.pins) ? d.pins : []) {
    if (!isObj(p) || !/^[a-z0-9]{6,40}$/.test(p.id) || into.pins.some((q) => q.id === p.id)) continue;
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) continue;
    into.pins.push({ id: p.id, kind: /^[a-z]{1,20}$/.test(p.kind) ? p.kind : 'other', lat: p.lat, lon: p.lon, note: str(p.note), seen: day(p.seen), ...(p.kind === 'hunt' && { hunt: cleanBag(p.hunt) }) });
    pins++;
  }
  for (const r of Array.isArray(d.guides) ? d.guides : []) {
    const clean = cleanRoute(r);
    if (!clean || into.guides.some((q) => q.id === clean.id)) continue;
    into.guides.push(clean);
    guides++;
  }
  for (const [k, v] of Object.entries(isObj(d.times) ? d.times : {})) if (!(k in into.times) && +v > 0) into.times[k] = +v;
  for (const [k, v] of Object.entries(isObj(d.birds) ? d.birds : {})) { // 'hut id|bird id'
    const at = k.lastIndexOf('|');
    if (into.birds[k] || !isObj(v) || !hutIds.has(k.slice(0, at)) || !/^[a-z-]{2,40}$/.test(k.slice(at + 1)) || (v.heard !== true && v.seen !== true)) continue;
    into.birds[k] = { heard: v.heard === true, seen: v.seen === true, date: day(v.date) };
    birds++;
  }
  for (const [k, v] of Object.entries(isObj(d.falls) ? d.falls : {})) {
    if (into.falls[k] || !isObj(v) || !SPOT.test(k)) continue;
    into.falls[k] = { date: day(v.date) };
    falls++;
  }
  for (const [k, v] of Object.entries(isObj(d.dips) ? d.dips : {})) {
    if (into.dips[k] || !isObj(v) || !SPOT.test(k)) continue;
    into.dips[k] = { date: day(v.date) };
    dips++;
  }
  for (const [k, v] of Object.entries(isObj(d.caves) ? d.caves : {})) {
    if (into.caves[k] || !isObj(v) || !SPOT.test(k)) continue;
    into.caves[k] = { date: day(v.date) };
    caves++;
  }
  for (const [k, v] of Object.entries(isObj(d.coast) ? d.coast : {})) {
    if (into.coast[k] || !isObj(v) || !SLUG.test(k)) continue;
    into.coast[k] = { date: day(v.date) };
    coast++;
  }
  for (const [k, v] of Object.entries(isObj(d.relics) ? d.relics : {})) {
    if (into.relics[k] || !isObj(v) || !SPOT.test(k)) continue;
    into.relics[k] = { date: day(v.date) };
    relics++;
  }
  for (const [k, v] of Object.entries(isObj(d.trees) ? d.trees : {})) {
    if (into.trees[k] || !isObj(v) || !TREE.test(k)) continue;
    into.trees[k] = { date: day(v.date) };
    trees++;
  }
  for (const [k, v] of Object.entries(isObj(d.plants) ? d.plants : {})) {
    if (into.plants[k] || !isObj(v) || !/^[a-z-]{2,40}$/.test(k)) continue;
    into.plants[k] = { date: day(v.date), hut: hutIds.has(v.hut) ? v.hut : '' };
    plants++;
  }
  for (const [k, v] of Object.entries(isObj(d.finds) ? d.finds : {})) { // mystery spots found with the phone's position
    if (into.finds[k] || !isObj(v) || !SPOT.test(k)) continue;
    into.finds[k] = { date: day(v.date) };
    finds++;
  }
  for (const [k, v] of Object.entries(isObj(d.bridges) ? d.bridges : {})) {
    if (into.bridges[k] || !isObj(v) || !SPOT.test(k)) continue;
    into.bridges[k] = { date: day(v.date) };
    bridges++;
  }
  for (const [k, v] of Object.entries(isObj(d.people) ? d.people : {})) {
    if (into.people[k] || !isObj(v) || !/^[a-z0-9]{6,40}$/.test(k) || !cleanEmail(v.email)) continue;
    into.people[k] = { email: cleanEmail(v.email), name: str(v.name, 100) };
    people++;
  }
  return { huts, plans, tramps, pins, birds, guides, falls, dips, caves, coast, relics, plants, trees, finds, bridges, people };
}
