// Map tiles that have only been looked at, in areas not kept on this device, so they aren't fetched twice and still show with no reception.
// They have a database of their own, apart from the areas someone chose to keep, and never count as a saved area.
// They stay until someone clears them. Only when the device is full do some go, the ones looked at longest ago first.
const ROOM = 20e6; // bytes to let go at a time when it is, about 1,600 tiles
const HOUR = 36e5;
let db = null, total = 0;
const notes = new Map(); // key -> { v, size, at }: the edition a tile is from, and when it was last looked at

const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
/** Runs one change to both stores, and settles once it is on the disk. */
const change = (job) => new Promise((ok, no) => {
  const tx = db.transaction(['tiles', 'notes'], 'readwrite');
  tx.oncomplete = ok; tx.onabort = tx.onerror = (e) => no(tx.error ?? e.target.error);
  job(tx.objectStore('tiles'), tx.objectStore('notes'));
});
const forget = (key) => { total -= notes.get(key)?.size ?? 0; notes.delete(key); };
async function remove(keys) {
  if (!db || !keys.length) return;
  keys.forEach(forget);
  await change((tiles, list) => { for (const k of keys) { tiles.delete(k); list.delete(k); } });
}

/** The keys to let go, longest unseen first, to bring `list` down to `most` bytes. */
export function oldest(list, most) {
  let size = 0;
  for (const n of list.values()) size += n.size;
  const out = [];
  for (const [k, n] of [...list].sort((a, b) => a[1].at - b[1].at)) { if (size <= most) break; out.push(k); size -= n.size; }
  return out;
}
export const isFull = (e) => e?.name === 'QuotaExceededError';
/** Lets go of the tiles looked at longest ago, to make room for this many bytes. Returns false once there are none left. */
export async function makeRoom(size = 0) {
  if (!notes.size) return false;
  await remove(oldest(notes, Math.max(0, total - Math.max(ROOM, size)))).catch(() => {});
  return true;
}

export async function openSeen() {
  try {
    const req = indexedDB.open('tramping-seen', 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('tiles'); req.result.createObjectStore('notes'); };
    const opened = await wait(req), list = opened.transaction('notes').objectStore('notes');
    const [keys, all] = await Promise.all([wait(list.getAllKeys()), wait(list.getAll())]);
    keys.forEach((k, i) => { notes.set(k, all[i]); total += all[i].size; });
    db = opened;
  } catch { /* storage blocked: tiles are fetched each time */ }
}
/** { blob, v }, or null if it isn't here. */
export async function getSeen(key) {
  const n = notes.get(key);
  if (!db || !n) return null;
  try {
    const blob = await wait(db.transaction('tiles').objectStore('tiles').get(key));
    if (!blob) { forget(key); return null; } // let go by another tab
    if (Date.now() - n.at > HOUR) { n.at = Date.now(); change((_, list) => list.put(n, key)).catch(() => {}); }
    return { blob, v: n.v };
  } catch { return null; }
}
/** Keeps a tile, in place of any older edition of it. Never throws, as the map shows without it. */
export async function putSeen(key, blob, v) {
  if (!db) return;
  const n = { v, size: blob.size, at: Date.now() }, put = () => change((tiles, list) => { tiles.put(blob, key); list.put(n, key); });
  try {
    await put().catch(async (e) => { if (!isFull(e) || !await makeRoom()) throw e; await put(); });
    forget(key);
    notes.set(key, n); total += n.size;
  } catch { /* it is fetched again next time */ }
}
export const seenSize = () => total;
/** Lets go of one pack's tiles, or of everything. */
export const dropSeen = (pack = null) => remove([...notes.keys()].filter((k) => !pack || k.startsWith(`${pack}/`))).catch(() => {});
