// Looks through Google Takeout zips on this device, without unpacking them, for photos taken in given places.
// Each photo has a small JSON file beside it saying when and where it was taken.
import { readTaken } from './photos.js';

const slice = async (file, from, to) => new DataView(await file.slice(from, to).arrayBuffer());
const big = (v, at) => Number(v.getBigUint64(at, true));

const GIGS4 = 2 ** 32;
/** The files in a zip, read from its index at the end. Works for zips over 4 GB, also those a Mac makes, which leave out the high part of each position. */
export async function listZip(file) {
  const bad = () => new Error(`${file.name ?? 'That'} is not a zip, or it did not finish downloading.`);
  const base = Math.max(0, file.size - 65557), tail = await slice(file, base, file.size);
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw bad();
  let size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true), wraps = false;
  if (e >= 20 && tail.getUint32(e - 20, true) === 0x07064b50) {
    const from = big(tail, e - 12), end = await slice(file, from, from + 56);
    size = big(end, 40); at = big(end, 48);
  } else if (base + e - size !== at && (base + e - size - at) % GIGS4 === 0) { at = base + e - size; wraps = true; }
  const v = await slice(file, at, at + size), out = [], text = new TextDecoder();
  let last = 0, high = 0;
  for (let p = 0; p + 46 <= v.byteLength && v.getUint32(p, true) === 0x02014b50;) {
    const f = { file, method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) };
    const full = v.getUint32(p + 24, true), n = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true);
    f.name = text.decode(new Uint8Array(v.buffer, p + 46, n));
    for (let q = p + 46 + n, stop = q + extra; q + 4 <= stop; q += 4 + v.getUint16(q + 2, true)) {
      if (v.getUint16(q, true) !== 1) continue; // the 64-bit sizes, listed only for the fields that did not fit
      let k = q + 4;
      if (full === 0xffffffff) k += 8;
      if (f.size === 0xffffffff) { f.size = big(v, k); k += 8; }
      if (f.at === 0xffffffff) f.at = big(v, k);
    }
    if (wraps) { if (f.at < last) high += GIGS4; last = f.at; f.at += high; } // they are in order, so one that goes back has passed another 4 GB
    out.push(f);
    p += 46 + n + extra + v.getUint16(p + 32, true);
  }
  if (!out.length && size) throw bad();
  return out;
}
/** One file from a zip. most stops early, for when only the start is wanted. */
export async function readEntry(f, most = Infinity) {
  if (f.whole) return f.file.slice(0, Math.min(most, f.file.size)); // from a folder that was unzipped already
  const head = await slice(f.file, f.at, f.at + 30), start = f.at + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  const raw = f.file.slice(start, start + f.size);
  if (f.method === 0) return raw.slice(0, Math.min(most, f.size));
  if (f.method !== 8) throw new Error('That zip is packed in a way this site cannot read.');
  const reader = raw.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
  for (let got = 0; got < most;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
  }
  reader.cancel().catch(() => {});
  return new Blob(parts);
}

const IMAGE = /\.(jpe?g|png|webp|heic|heif)$/i;
const leaf = (name) => name.slice(name.lastIndexOf('/') + 1);
const folder = (name) => name.slice(name.lastIndexOf('/', name.lastIndexOf('/') - 1) + 1, name.lastIndexOf('/') + 1);

/** The photo a JSON file describes: "a.jpg.supplemental-metadata.json", cut short for long names, with "(1)" at the end for copies. */
export function sidecarKeys(name) {
  const m = /^(.*?)(\(\d+\))?\.json$/i.exec(leaf(name));
  if (!m) return [];
  const keys = [m[1], m[1].replace(/\.(s[a-z-]*)?$/, '')].flatMap((k) => (m[2] ? [k.replace(/(\.\w+)$/, `${m[2]}$1`), k + m[2]] : [k]));
  return [...new Set(keys)].map((k) => folder(name) + k);
}

/** The names a photo's JSON file may be filed under, likeliest first. An edited copy goes by its original, and long names are cut at 46 letters. */
export function noteKeys(name) {
  const out = [];
  for (const own of new Set([leaf(name), leaf(name).replace(/-edited(?=(\(\d+\))?\.\w+$)/, '')])) {
    const n = /(\(\d+\))\.\w+$/.exec(own)?.[1] ?? '', cut = own.replace(`${n}.`, '.').slice(0, 46);
    out.push(own, own.slice(0, 46), cut + n, cut.replace(/(\.\w+)$/, `${n}$1`));
  }
  return [...new Set(out)].map((k) => folder(name) + k);
}
const isZip = (f) => /\.zip$/i.test(f.name);
/** Which export a file came from, so that two accounts with a photo of the same name are not mixed up: "takeout-20261224T201500Z-1-001.zip" without the number of the part. */
export const exportOf = ({ file, whole }) => (whole ? (file.webkitRelativePath || '').split('/')[0] : (file.name ?? '').replace(/(-\d+)?( ?\(\d+\)| copy)?\.zip$/i, ''));
const junk = (name) => name.includes('__MACOSX/') || leaf(name).startsWith('._'); // what a Mac adds when it makes a zip

/**
 * Goes through the zips, or files from folders already unzipped, and calls onPhoto({ name, t, lat, lon, load, hit, noted }) for each photo. hit is what
 * wanted({ t, lat, lon }) gives, or promises, and noted is whether its JSON file was there. One that cannot be read comes as { name, bad: true }.
 * onStep(photos done, photos) is called along the way, with 0 done while the JSON files are read. Returns { videos }, the number passed over.
 */
export async function searchTakeout(files, wanted, { onPhoto, onStep, signal }) {
  const loose = files.filter((f) => !isZip(f)).map((file) => ({ name: file.webkitRelativePath || file.name, file, whole: true }));
  const entries = [...(await Promise.all(files.filter(isZip).map(listZip))).flat(), ...loose].filter((e) => !junk(e.name)), said = new Map(), any = new Map(); // any: whatever export it is in, for zips that have been renamed. Null if two of them disagree
  const images = entries.filter((e) => IMAGE.test(e.name)), notes = entries.filter((e) => /\.json$/i.test(e.name));
  const each = async (list, fn) => { // a few at a time
    let i = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < list.length) { signal?.throwIfAborted(); await fn(list[i++]); } }));
  };
  onStep(0, images.length);
  await each(notes, async (e) => {
    let j = null;
    try { j = JSON.parse(await (await readEntry(e)).text()); } catch { return; }
    const t = +j?.photoTakenTime?.timestamp || 0;
    const at = [j?.geoData, j?.geoDataExif].find((g) => g && (g.latitude || g.longitude));
    if (!t && !at) return;
    const note = { t, lat: at?.latitude ?? null, lon: at?.longitude ?? null };
    const from = exportOf(e), put = (k) => { said.set(`${from}|${k}`, note); const o = any.get(k); any.set(k, o === undefined || (o?.t === t && (o.lat != null || !at)) ? o ?? note : o?.t === t ? note : null); };
    for (const k of sidecarKeys(e.name)) put(k);
    const n = /(\(\d+\))\.json$/i.exec(e.name)?.[1] ?? '', full = typeof j.title === 'string' && folder(e.name) + j.title.replace(/(\.\w+)?$/, `${n}$1`); // the name before it was cut short
    if (full && !said.has(`${from}|${full}`)) put(full);
  });
  let done = 0;
  await each(images, async (e) => {
    const name = leaf(e.name);
    try {
      const keys = noteKeys(e.name), from = exportOf(e), own = keys.find((k) => said.has(`${from}|${k}`)), note = own ? said.get(`${from}|${own}`) : any.get(keys.find((k) => any.get(k)));
      let x = note;
      if (x?.lat == null) { // its note may be in another part of the export, or have no place
        const taken = await readTaken(await readEntry(e, /\.hei[cf]$/i.test(name) ? Infinity : 262144)); // HEIC can keep its details at the end
        x = { t: x?.t || taken.t, lat: taken.lat, lon: taken.lon };
      }
      onPhoto({ name, ...x, load: () => readEntry(e), hit: await wanted(x), noted: !!note });
    } catch (err) { console.warn('Photo not read', err); onPhoto({ name, bad: true }); }
    if (++done % 20 === 0) onStep(done, images.length);
  });
  onStep(images.length, images.length);
  return { videos: entries.filter((e) => /\.(mp4|mov|m4v|3gp|avi|mkv|webm)$/i.test(e.name)).length };
}
