// The pictures themselves. What is known about each photo (place, time, caption) is in the record in store.js;
// its two sizes of JPEG are kept here, in their own database, and copied to private online storage when signed in.
const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
let opening = null, online = null; // online: { client, uid, call } while signed in

function open() {
  opening ??= (() => {
    const req = indexedDB.open('tramping-photos', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('photos', { keyPath: 'id' });
    return wait(req);
  })();
  return opening;
}
const store = async (mode) => (await open()).transaction('photos', mode).objectStore('photos');
const get = async (id) => wait((await store('readonly')).get(id));
const put = async (entry) => wait((await store('readwrite')).put(entry));
const drop = async (id) => wait((await store('readwrite')).delete(id));

// ---- Reading a photo -----------------------------------------------------
const NZ = new Intl.DateTimeFormat('en-GB', { timeZone: 'Pacific/Auckland', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
function nzOffset(ms) {
  const p = Object.fromEntries(NZ.formatToParts(ms).map((x) => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
/** Unix seconds for a camera's "2026:12:20 09:30:00". Without an offset it is taken as New Zealand time. */
export function cameraTime(text, offset) {
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(text ?? '');
  if (!m || +m[1] < 1990) return 0;
  const wall = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  const o = /^([+-])(\d\d):(\d\d)$/.exec(offset ?? '');
  if (o) return (wall - (o[1] === '-' ? -1 : 1) * (o[2] * 60 + +o[3]) * 60000) / 1000;
  return (wall - nzOffset(wall - nzOffset(wall))) / 1000;
}
/** When and where a photo was taken, as far as the file says: { t, lat, lon }, with 0 and nulls for not known. */
export async function readTaken(blob) {
  const { parse } = await import('exifr/dist/lite.esm.mjs');
  let x = null;
  try { x = await parse(blob, { tiff: true, ifd0: true, exif: true, gps: true, reviveValues: false }); } catch { /* no details in it */ }
  const t = cameraTime(x?.DateTimeOriginal ?? x?.CreateDate, x?.OffsetTimeOriginal ?? x?.OffsetTime);
  const here = Number.isFinite(x?.latitude) && Number.isFinite(x?.longitude) && (x.latitude || x.longitude); // Android blanks the place out as 0, 0
  return { t, lat: here ? x.latitude : null, lon: here ? x.longitude : null };
}

export async function shrink(blob, size, quality) {
  const img = await createImageBitmap(blob); // turned the right way up by the browser
  const k = Math.min(1, size / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const out = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality)); // redrawn, so the camera's hidden details are gone
  if (!out) throw new Error('No room to shrink that photo.');
  return out;
}

/** takeout: it came from Google Takeout, where they come in their hundreds, so it is saved at about half the file size. */
export async function keepPhoto(id, blob, { takeout = false } = {}) {
  const full = await (takeout ? shrink(blob, 1600, 0.6) : shrink(blob, 1920, 0.8));
  await put({ id, full, thumb: await shrink(full, 360, 0.75), sent: '' });
}
/** Leaves a note behind so the online copy is removed at the next sync. */
export async function forgetPhoto(id) {
  const had = await get(id);
  thumbs.delete(id);
  if (had && !had.sent && !online) return drop(id);
  await put({ id, sent: had?.sent || online?.uid || '' });
}

// ---- Showing one ---------------------------------------------------------
const thumbs = new Map(), file = (id, small) => `${id}${small ? '-s' : ''}.jpg`, path = (uid, id, small) => `${uid}/${file(id, small)}`;
// Pictures are in Cloudflare R2. The site's photos function gives an address for each one, which it does for many at a time.
// Until it has its keys it says 'not-ready', and Supabase's own storage, where they were before, is used instead.
let asking = null;
function addressOf(name) {
  if (!asking || asking.names.size >= 200) {
    const mine = asking = { names: new Set() }, { call } = online;
    mine.urls = new Promise((ok) => setTimeout(ok, 30)).then(async () => {
      if (asking === mine) asking = null;
      return (await (await call({ act: 'get', names: [...mine.names] })).json()).urls;
    });
  }
  asking.names.add(name);
  return asking.urls.then((urls) => urls[name]);
}
async function fetched(id, small) {
  const { client, uid } = online;
  try {
    const res = await fetch(await addressOf(file(id, small)));
    if (res.ok) return await res.blob();
  } catch { /* try the old place */ }
  return (await client.storage.from('photos').download(path(uid, id, small))).data;
}
async function send(name, blob) {
  const { client, uid, call } = online;
  let url;
  try { ({ url } = await (await call({ act: 'put', names: [name], size: blob.size })).json()); } catch (e) {
    if (e.message !== 'not-ready') throw e;
    const { error } = await client.storage.from('photos').upload(`${uid}/${name}`, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error && `${error.statusCode}` !== '409') throw error; // 409: it got there last time
    return;
  }
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
  if (!res.ok) throw new Error(`Photo not sent: ${res.status}`);
}
async function unsend(id) {
  const { client, uid, call } = online, names = [file(id, false), file(id, true)];
  try { await call({ act: 'remove', names }); } catch (e) { if (e.message !== 'not-ready') throw e; }
  const { error } = await client.storage.from('photos').remove(names.map((n) => `${uid}/${n}`)); // a copy may still be in the old place
  if (error) throw error;
}

async function picture(id, small) {
  const key = small ? 'thumb' : 'full', had = await get(id);
  if (had?.[key]) return had[key];
  if (!online) return null;
  const { uid } = online, data = await fetched(id, small);
  if (!data) return null;
  await put({ sent: uid, ...await get(id), id, [key]: data }).catch(() => {}); // a full disk should not stop it showing
  return data;
}
/** An address for the small picture, or '' if it is not on this device and cannot be fetched now. */
export function thumbUrl(id) {
  if (!thumbs.has(id)) {
    const job = picture(id, true).then((b) => (b ? URL.createObjectURL(b) : ''), () => '');
    thumbs.set(id, job);
    job.then((url) => { if (!url) thumbs.delete(id); });
  }
  return thumbs.get(id);
}
export const fullPicture = (id) => picture(id, false).catch(() => null);

// ---- Syncing the pictures ------------------------------------------------
/** call(body) asks the site's photos function as the signed-in person. */
export function photosOnline(client, uid, call) { online = uid ? { client, uid, call } : null; }
const all = async () => wait((await store('readonly')).getAll());
/** How many are still only on this device. */
export const waiting = async (ids) => (await all()).filter((e) => e.full && ids.has(e.id) && e.sent !== online?.uid).length;

/** Which of these photos are not here in full, so could not be opened without reception. */
export async function notHere(ids) {
  if (!ids.length) return [];
  const here = new Set((await all()).filter((e) => e.full).map((e) => e.id));
  return ids.filter((id) => !here.has(id));
}
/**
 * Sends new pictures and clears away removed ones. ids gives the photos in the record, and gone(id) tells if one was taken out of it.
 * A picture that is in neither has only just been added, perhaps in another tab, so it is left alone.
 */
export async function syncPictures(ids, gone, onSent) {
  const { uid } = online;
  const list = (await all()).map(({ id, sent, full, thumb }) => ({ id, sent, mine: !!full, dropped: !full && !thumb }));
  for (const { id, sent, mine, dropped } of list) {
    if (online?.uid !== uid) return;
    if (!ids().has(id)) {
      if (!dropped && !gone(id)) continue;
      await unsend(id);
      await drop(id);
    } else if (mine && sent !== uid) {
      const e = await get(id);
      for (const small of [true, false]) await send(file(id, small), small ? e.thumb : e.full);
      if (await get(id)) await put({ ...await get(id), sent: uid });
      onSent();
    }
  }
}
