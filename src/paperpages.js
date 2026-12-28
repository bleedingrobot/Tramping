// How a trip is laid out on A4 pages at a map scale. Places are [east, north] in metres on NZTM2000, the grid that Topo50 maps are printed on,
// so the grid's squares are square on the paper and a page is a plain rectangle of it.
import { toNztm } from './gridref.js';

/** Millimetres. An upright page and one lying on its side, with the part of each that the map fills. */
export const SHEETS = {
  tall: { w: 210, h: 297, map: { x: 14, y: 26, w: 182, h: 239 } },
  wide: { w: 297, h: 210, map: { x: 14, y: 26, w: 269, h: 152 } },
};
/** The front page has a smaller map, with the days under it. */
export const FRONT = { w: 210, h: 297, map: { x: 14, y: 26, w: 182, h: 130 } };
export const SCALES = [50000, 25000];
const FRONT_SCALES = [50000, 100000, 150000, 200000, 250000, 300000, 400000, 500000, 1000000, 2000000, 5000000];
const EDGE = 11; // mm of map kept around the way
const STEP = 100; // metres between points at most, so that a straight leg is laid out too

/** The way as points on the grid no further apart than STEP. lines: [{ points: [[lat, lon]] }], in the order they are walked. */
export function onGrid(lines) {
  const out = [];
  for (const l of lines) {
    let last = null;
    for (const [lat, lon] of l.points) {
      const at = toNztm(lat, lon), p = [at.e, at.n];
      if (last) for (let i = 1, n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / STEP); i < n; i++) out.push([last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n]);
      out.push(p);
      last = p;
    }
  }
  return out;
}
const START = [Infinity, Infinity, -Infinity, -Infinity];
const grow = (b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
/** Whether a place is on a page, and this many metres inside the edge of its map. */
export const isOn = (page, [x, y], inside = 0) => x >= page.west + inside && x <= page.east - inside && y >= page.south + inside && y <= page.north - inside;
function pageOf(box, kind, scale) {
  const { map } = kind === 'front' ? FRONT : SHEETS[kind], w = map.w * scale / 1000, h = map.h * scale / 1000, x = (box[0] + box[2]) / 2, y = (box[1] + box[3]) / 2;
  return { kind, scale, west: x - w / 2, east: x + w / 2, south: y - h / 2, north: y + h / 2 };
}
/** Pages in walking order. Each takes in as much of the way as it can, and ground that is already on a page is not printed again. */
function lay(points, scale, kinds) {
  const edge = EDGE * scale / 1000, pages = [], done = (p) => pages.some((q) => isOn(q, p, edge));
  const fits = (b, kind) => b[2] - b[0] <= SHEETS[kind].map.w * scale / 1000 - 2 * edge && b[3] - b[1] <= SHEETS[kind].map.h * scale / 1000 - 2 * edge;
  for (let i = 0; i < points.length; i++) {
    if (done(points[i])) continue;
    let first = START, best = null;
    for (let j = i, far = 0; j >= 0 && far < edge; j--) { first = grow(first, points[j]); far = Math.hypot(points[j][0] - points[i][0], points[j][1] - points[i][1]); } // a little of the last page again, to find the place by
    if (!kinds.some((k) => fits(first, k))) first = grow(START, points[i]); // two places far apart with nothing between
    for (const kind of kinds) {
      let box = first, n = 0;
      for (let j = i; j < points.length; j++) { if (done(points[j])) continue; const b = grow(box, points[j]); if (!fits(b, kind)) break; box = b; n++; }
      if (!best || n > best.n) best = { n, page: pageOf(box, kind, scale) };
    }
    pages.push(best.page);
  }
  return pages;
}
/** The fewest pages that hold the whole way: all upright, all on their side, or some of each. */
export const layOut = (points, scale) => [['tall'], ['wide'], ['tall', 'wide'], ['wide', 'tall']].map((k) => lay(points, scale, k)).reduce((a, b) => (b.length < a.length ? b : a));
/** One page with the whole way on it, at the closest scale it fits, and all of the other pages. */
export function frontOf(points, pages) {
  const box = [...points, ...pages.flatMap((p) => [[p.west, p.south], [p.east, p.north]])].reduce(grow, START);
  const scale = FRONT_SCALES.find((s) => box[2] - box[0] <= (FRONT.map.w - 8) * s / 1000 && box[3] - box[1] <= (FRONT.map.h - 8) * s / 1000) ?? FRONT_SCALES.at(-1);
  return pageOf(box, 'front', scale);
}
/** Where the way leaves a page and which page carries on from there: [{ at: [east, north], to }], with `to` an index. */
export function exits(points, pages, i) {
  const out = [], room = 14 * pages[i].scale / 1000;
  for (let j = 1; j < points.length; j++) {
    const a = isOn(pages[i], points[j - 1]), b = isOn(pages[i], points[j]);
    if (a === b) continue;
    const at = a ? points[j - 1] : points[j], off = a ? points[j] : points[j - 1];
    if (Math.hypot(at[0] - off[0], at[1] - off[1]) > STEP * 2) continue; // a jump between two places, not a way
    const to = pages.map((p, k) => ({ k, deep: k === i ? -Infinity : Math.min(off[0] - p.west, p.east - off[0], off[1] - p.south, p.north - off[1]) })).reduce((x, y) => (y.deep > x.deep ? y : x));
    if (to.deep > 0 && !out.some((x) => x.to === to.k && Math.hypot(x.at[0] - at[0], x.at[1] - at[1]) < room)) out.push({ at, to: to.k });
  }
  return out;
}
