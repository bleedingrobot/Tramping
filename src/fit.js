// A plan as a FIT course, the file a Garmin watch follows. Only the few records a course needs are written.
import { distance } from './geo.js';

const EPOCH = 631065600; // FIT counts seconds from the end of 1989
const NEAR = 5; // metres: points closer than this to the last one add nothing on a watch
export const MOST = 12000; // points: about 220 kB, which the watch's slow link to the phone can still carry
const ENUM = 0x00, U8 = 0x02, U16 = 0x84, S32 = 0x85, U32 = 0x86, U32Z = 0x8c, TEXT = 0x07;
const SIZE = { [ENUM]: 1, [U8]: 1, [U16]: 2, [S32]: 4, [U32]: 4, [U32Z]: 4 };
const CRC = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400];

function crcOf(bytes) {
  let crc = 0;
  for (const b of bytes) for (const half of [b & 15, b >> 4]) crc = (crc >> 4) ^ CRC[crc & 15] ^ CRC[half];
  return crc;
}
/** Text cut to a number of bytes, ending in a zero, never part way through a letter. */
function words(text, most) {
  const make = new TextEncoder();
  let out = make.encode(text);
  for (let s = [...text]; out.length > most - 1; out = make.encode(s.join(''))) s.pop();
  return [...out, ...Array(most - out.length).fill(0)];
}
const semi = (deg) => Math.round(deg * 2 ** 31 / 180);

/** The file's bytes. course: from courseOf in gpx.js. hours: the walking time, for the watch's own pace. `height(lat, lon)` gives metres or null, and heights go in for the whole line or not at all. */
export function fitCourse({ name, course, hours = 0, height = () => null, now = Date.now() }) {
  const out = [], kinds = new Map();
  const put = (n, size) => { for (let i = 0; i < size; i++) out.push(Math.floor(n / 256 ** i) & 255); };
  /** One record. fields: [number, type, value], with [number, TEXT, words, length] for text. */
  const write = (message, fields) => {
    let kind = kinds.get(message);
    if (kind === undefined) {
      kinds.set(message, kind = kinds.size);
      out.push(0x40 | kind, 0, 0); put(message, 2); out.push(fields.length);
      for (const [no, type, , length] of fields) out.push(no, length ?? SIZE[type], type);
    }
    out.push(kind);
    for (const [, type, value, length] of fields) { if (type === TEXT) out.push(...words(value, length)); else put(value < 0 ? value + 2 ** 32 : value, SIZE[type]); }
  };

  const marks = new Set(course.stops.map((s) => s.at)), line = [];
  course.points.forEach((p, i) => {
    const q = line.at(-1), d = q ? distance(q.p[0], q.p[1], p[0], p[1]) : 0;
    if (q && d < NEAR && i < course.points.length - 1 && !marks.has(p)) return;
    line.push({ p, m: q ? q.m + d : 0, h: height(p[0], p[1]) });
  });
  if (line.length > MOST) throw new Error('too-long');
  const tall = line.every((x) => x.h != null), first = line[0], end = line.at(-1), start = Math.floor(now / 1000) - EPOCH;
  const speed = hours > 0 && end.m > 0 ? end.m / (hours * 3600) : 0.8, at = (x) => start + Math.round(x.m / speed); // every point must have a time
  const place = (n, p) => [[n, S32, semi(p[0])], [n + 1, S32, semi(p[1])]], took = (at(end) - start) * 1000, cm = (x) => Math.round(x.m * 100);

  write(0, [[0, ENUM, 6], [1, U16, 255], [2, U16, 0], [3, U32Z, Math.floor(now / 1000) % 2 ** 31 || 1], [4, U32, start]]); // the file: a course, from a maker with no number
  write(31, [[4, ENUM, 17], [5, TEXT, name, 48]]); // the course, for hiking
  write(19, [[253, U32, at(end)], [2, U32, start], ...place(3, first.p), ...place(5, end.p), [7, U32, took], [8, U32, took], [9, U32, cm(end)]]);
  write(21, [[253, U32, start], [0, ENUM, 0], [1, ENUM, 0], [4, U8, 0]]);
  for (const x of line) write(20, [[253, U32, at(x)], ...place(0, x.p), [5, U32, cm(x)], ...(tall ? [[2, U16, Math.round((x.h + 500) * 5)]] : [])]);
  for (const s of course.stops) {
    const x = line.find((l) => l.p === s.at) ?? first;
    write(32, [[1, U32, at(x)], ...place(2, x.p), [4, U32, cm(x)], [5, ENUM, 0], [6, TEXT, s.name, 32]]);
  }
  write(21, [[253, U32, at(end)], [0, ENUM, 0], [1, ENUM, 9], [4, U8, 0]]);

  const head = [14, 0x20, 0x54, 0x08, ...[0, 8, 16, 24].map((s) => (out.length >> s) & 255), 0x2e, 0x46, 0x49, 0x54]; // ".FIT"
  const top = crcOf(head), all = [...head, top & 255, top >> 8].concat(out), sum = crcOf(all);
  return Uint8Array.from(all.concat(sum & 255, sum >> 8));
}
