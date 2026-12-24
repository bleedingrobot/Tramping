// Looks through Google Takeout zips on this device, without unpacking them, for photos taken in given places.
// Each photo has a small JSON file beside it saying when and where it was taken.
import { readTaken } from './photos.js';

const slice = async (file, from, to) => new DataView(await file.slice(from, to).arrayBuffer());
const big = (v, at) => Number(v.getBigUint64(at, true));

/** The files in a zip, read from its index at the end. Works for zips over 4 GB. */
export async function listZip(file) {
  const base = Math.max(0, file.size - 65557), tail = await slice(file, base, file.size);
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('That is not a zip, or it did not finish downloading.');
  let size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true);
  if (e >= 20 && tail.getUint32(e - 20, true) === 0x07064b50) {
    const from = big(tail, e - 12), end = await slice(file, from, from + 56);
    size = big(end, 40); at = big(end, 48);
  }
  const v = await slice(file, at, at + size), out = [], text = new TextDecoder();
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
    out.push(f);
    p += 46 + n + extra + v.getUint16(p + 32, true);
  }
  return out;
}
/** One file from a zip. most stops early, for when only the start is wanted. */
export async function readEntry(f, most = Infinity) {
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

/**
 * Goes through the zips and calls onFind({ name, t, lat, lon, load }) for each photo that wanted({ t, lat, lon }) gives, or promises, a place for.
 * onStep(done, total) is called along the way. Returns counts: { photos, unplaced, alone }, where the alone are the unplaced with no JSON file, as when some of the zips are missing.
 */
export async function searchTakeout(files, wanted, { onFind, onStep, signal }) {
  const entries = (await Promise.all(files.map(listZip))).flat(), said = new Map(), images = entries.filter((e) => IMAGE.test(e.name));
  const notes = entries.filter((e) => /\.json$/i.test(e.name)), total = notes.length + images.length;
  let done = 0, unplaced = 0, alone = 0;
  const each = async (list, fn) => { // a few at a time
    let i = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (i < list.length) { signal?.throwIfAborted(); const x = list[i++]; await fn(x).catch(() => {}); if (++done % 20 === 0) onStep(done, total); }
    }));
  };
  await each(notes, async (e) => {
    const j = JSON.parse(await (await readEntry(e)).text());
    const t = +j.photoTakenTime?.timestamp || 0;
    const at = [j.geoData, j.geoDataExif].find((g) => g && (g.latitude || g.longitude));
    if (!t && !at) return;
    for (const k of sidecarKeys(e.name)) said.set(k, { t, lat: at?.latitude ?? null, lon: at?.longitude ?? null });
  });
  await each(images, async (e) => {
    let x = said.get(folder(e.name) + leaf(e.name).slice(0, 46)) ?? said.get(folder(e.name) + leaf(e.name));
    const noted = !!x;
    if (x?.lat == null) { // its note may be in another part of the export, or have no place
      const own = await readTaken(await readEntry(e, 262144));
      x = { t: x?.t || own.t, lat: own.lat, lon: own.lon };
    }
    const hit = await wanted(x);
    if (hit) onFind({ name: leaf(e.name), t: x.t, lat: hit.lat, lon: hit.lon, load: () => readEntry(e) });
    else if (x.lat == null) { unplaced++; if (!noted && !/-edited[.(]/.test(e.name)) alone++; }
  });
  onStep(total, total);
  return { photos: images.length, unplaced, alone };
}
