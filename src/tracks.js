// Reads GPX and FIT recordings, and the zip Garmin Connect gives for "Export Original".
// A track point is [lat, lon, metres or null, unix seconds or null, heart rate or null].
import { distance } from './geo.js';

export async function readRecording(name, buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const out = [];
    for (const f of await unzip(bytes)) {
      if (/\.(fit|gpx)$/i.test(f.name)) out.push(...await readRecording(f.name, f.data.slice().buffer));
    }
    if (!out.length) throw new Error('There is no FIT or GPX file in that zip.');
    return out;
  }
  const isFit = bytes.length > 12 && String.fromCharCode(...bytes.subarray(8, 12)) === '.FIT';
  const rec = isFit ? parseFit(bytes) : parseGpx(new TextDecoder().decode(bytes));
  if (rec.points.length < 2) throw new Error(rec.guided ? 'NZ Route Guides sent this file with no line in it. Try Download GPX on the route\'s page again, or on the page for the same route the other way.' : 'That file has no GPS track in it.');
  return [{ name: rec.name || name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' '), points: rec.points, ...(rec.pieces && { pieces: rec.pieces }), ...(rec.guided && { guided: true }), ...(rec.src && { src: rec.src }), ...(rec.by && { by: rec.by }) }];
}

const unescapeXml = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

export function parseGpx(text) {
  if (!/<gpx[\s>]/i.test(text)) throw new Error('That is not a GPX or FIT file.');
  const points = [], starts = []; // starts: where each piece of the track begins
  const re = /<(trkpt|rtept)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)|<trkseg\b/g;
  const num = (m) => (m && Number.isFinite(+m[1]) ? +m[1] : null);
  for (let m; (m = re.exec(text));) {
    if (!m[1]) { starts.push(points.length); continue; }
    const lat = num(/\blat\s*=\s*["']([^"']+)/.exec(m[2])), lon = num(/\blon\s*=\s*["']([^"']+)/.exec(m[2]));
    if (lat === null || lon === null) continue;
    const body = m[3] || '';
    const t = Date.parse(/<time>\s*([^<]+?)\s*<\/time>/.exec(body)?.[1] ?? '');
    points.push([lat, lon, num(/<ele>\s*([^<]+)/.exec(body)), Number.isNaN(t) ? null : t / 1000,
      num(/<(?:\w+:)?hr>\s*(\d+)/.exec(body))]);
  }
  const name = /<trk>[\s\S]*?<name>([\s\S]*?)<\/name>/.exec(text.split('<trkseg')[0]);
  const pieces = starts.map((n, i) => points.slice(n, starts[i + 1])).filter((p) => p.length > 1);
  // A file from NZ Route Guides is somebody's route to follow, not a recording of a tramp.
  const guided = /<gpx\b[^>]*\bcreator\s*=\s*["'][^"']*routeguides\.co\.nz/i.test(text), page = /routeguides\.co\.nz\/routes\/(-?\d+)/.exec(text.split('<trkseg')[0])?.[1];
  const by = guided && /<author>\s*([^<]*?)\s*<\/author>/.exec(text)?.[1];
  return { name: name ? unescapeXml(name[1]).trim().replace(/\s+/g, ' ') : '', points, ...(pieces.length > 1 && { pieces }), ...(guided && { guided }), ...(guided && page && { src: `https://www.routeguides.co.nz/routes/${page}` }), ...(by && { by: unescapeXml(by) }) };
}

const FIT_EPOCH = 631065600;
const FIT_SIZE = { 0: 1, 1: 1, 2: 1, 3: 2, 4: 2, 5: 4, 6: 4, 7: 1, 8: 4, 9: 8, 10: 1, 11: 2, 12: 4, 13: 1, 14: 8, 15: 8, 16: 8 };

export function parseFit(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const defs = {};
  const points = [];
  let p = v.getUint8(0), clock = 0;
  const end = Math.min(bytes.length, p + v.getUint32(4, true));
  const read = (type, at, le) => {
    switch (type & 31) {
      case 0: case 2: case 13: { const x = v.getUint8(at); return x === 255 ? null : x; }
      case 1: { const x = v.getInt8(at); return x === 127 ? null : x; }
      case 3: { const x = v.getInt16(at, le); return x === 32767 ? null : x; }
      case 4: case 11: { const x = v.getUint16(at, le); return x === 65535 ? null : x; }
      case 5: { const x = v.getInt32(at, le); return x === 2147483647 ? null : x; }
      case 6: case 12: { const x = v.getUint32(at, le); return x === 4294967295 ? null : x; }
      default: return null;
    }
  };
  while (p < end) {
    const head = v.getUint8(p++);
    let local = head & 15, stamp = null;
    if (head & 128) { // compressed timestamp
      local = (head >> 5) & 3;
      const off = head & 31;
      clock += (off - (clock & 31) + 32) & 31;
      stamp = clock;
    } else if (head & 64) {
      const le = v.getUint8(p + 1) === 0;
      const def = { global: v.getUint16(p + 2, le), le, fields: [], extra: 0 };
      const n = v.getUint8(p + 4);
      p += 5;
      for (let i = 0; i < n; i++, p += 3) def.fields.push([v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2)]);
      if (head & 32) {
        const d = v.getUint8(p++);
        for (let i = 0; i < d; i++, p += 3) def.extra += v.getUint8(p + 1);
      }
      defs[local] = def;
      continue;
    }
    const def = defs[local];
    if (!def) throw new Error('That FIT file is damaged.');
    const f = {};
    for (const [id, size, type] of def.fields) {
      if (p + size > end) return { name: '', points }; // cut short: keep what was read
      if (size === FIT_SIZE[type & 31] && (id === 253 || def.global === 20)) f[id] = read(type, p, def.le);
      p += size;
    }
    p += def.extra;
    if (f[253] != null) { clock = f[253]; stamp = clock; }
    if (def.global === 20 && f[0] != null && f[1] != null) {
      const alt = f[78] ?? f[2];
      points.push([f[0] * 180 / 2 ** 31, f[1] * 180 / 2 ** 31, alt == null ? null : alt / 5 - 500,
        stamp === null ? null : stamp + FIT_EPOCH, f[3] ?? null]);
    }
  }
  return { name: '', points };
}

async function unzip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let e = bytes.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('That zip file is damaged.');
  const files = [];
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n > 0; n--) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
    const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    const raw = bytes.subarray(start, start + size);
    if (method === 0) files.push({ name, data: raw });
    if (method === 8) {
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      files.push({ name, data: new Uint8Array(await new Response(stream).arrayBuffer()) });
    }
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return files;
}

/** Joins day-by-day recordings of one tramp: each starts near where the last ended, within 36 hours. */
export function joinDays(recordings) {
  const sorted = [...recordings].sort((a, b) => (a.points[0][3] ?? 0) - (b.points[0][3] ?? 0));
  const out = [];
  for (const r of sorted) {
    const last = out.at(-1), tail = last?.points.at(-1), head = r.points[0];
    const follows = tail && tail[3] != null && head[3] != null && head[3] >= tail[3] && head[3] - tail[3] < 36 * 3600
      && distance(tail[0], tail[1], head[0], head[1]) < 1000;
    if (follows) last.points = last.points.concat(r.points);
    else out.push({ ...r });
  }
  return out;
}

/** Whether a recording is already part of a tramp, alone or as one day of several: the tramp has points at the times it starts and ends. */
export function isIn(tramp, { points }) {
  const near = (t) => tramp.points.some((p) => p[3] != null && Math.abs(p[3] - t) <= 300); // thin() keeps a point at least every five minutes
  const [from, to] = [points[0][3], points.at(-1)[3]];
  return from != null && to != null && (tramp.points[0][3] === Math.round(from) || (near(from) && near(to)));
}

/** Drops points closer than `gap` metres to the last one kept, so long tramps stay small. */
export function thin(points, gap = 12) {
  const out = [points[0]];
  for (const p of points) {
    const q = out.at(-1);
    if (distance(q[0], q[1], p[0], p[1]) >= gap || (p[3] ?? 0) - (q[3] ?? 0) >= 300) out.push(p);
  }
  if (out.at(-1) !== points.at(-1)) out.push(points.at(-1));
  return out.map((p) => [+p[0].toFixed(5), +p[1].toFixed(5), p[2] === null ? null : Math.round(p[2]),
    p[3] === null ? null : Math.round(p[3]), p[4]]);
}
