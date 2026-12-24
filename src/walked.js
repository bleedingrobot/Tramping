// Which parts of each mapped track the recorded tramps have covered. Worked out from the tracks and the
// recordings each time, never stored, so new track lines and new tramps both show up by themselves.
import { isUnofficial } from './network.js';

const STEP = 25; // metres between the spots looked at along a track
const CLOSE = 25, NEAR = 60; // metres: surely on this track, and the furthest a recording strays from the mapped line under trees or in a gorge
const HOLE = 300; // metres: a longer jump in a recording says nothing about the ground between
const GAP = 250; // metres missed between two walked stretches of a track, taken as the recording wandering off
const STUB = 200; // metres: a shorter walked stretch is only another track crossing or leaving
const CELL = NEAR;

const LAT = 111320;
const key = (x, y) => Math.floor(x / CELL) * 1e6 + Math.floor(y / CELL);

/** Spots every STEP metres along all of an area's tracks, with a grid to find the ones near a place. */
function lay(net) {
  const across = LAT * Math.cos(net.lines[0].points[0][0] * Math.PI / 180), xs = [], ys = [], of = [], first = [0], grid = new Map();
  let s = Infinity, n = -Infinity, w = Infinity, e = -Infinity;
  const spans = net.lines.map((line, i) => {
    const p = line.points.map(([lat, lon]) => {
      s = Math.min(s, lat); n = Math.max(n, lat); w = Math.min(w, lon); e = Math.max(e, lon);
      return [lon * across, lat * LAT];
    });
    const at = [0];
    for (let k = 1; k < p.length; k++) at.push(at[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
    const long = at.at(-1), count = Math.max(1, Math.round(long / STEP));
    for (let k = 0, j = 1; k < count; k++) { // each spot stands for the stretch around it
      const m = (k + 0.5) * long / count;
      while (j < p.length - 1 && at[j] < m) j++;
      const f = at[j] > at[j - 1] ? (m - at[j - 1]) / (at[j] - at[j - 1]) : 0, x = p[j - 1][0] + (p[j][0] - p[j - 1][0]) * f, y = p[j - 1][1] + (p[j][1] - p[j - 1][1]) * f, c = key(x, y);
      if (!grid.has(c)) grid.set(c, []);
      grid.get(c).push(xs.length);
      xs.push(x); ys.push(y); of.push(i);
    }
    first.push(xs.length);
    return { at, long };
  });
  return { across, xs, ys, of, first, grid, spans, box: [s - 0.001, n + 0.001, w - 0.001, e + 0.001] };
}

/** The spots one recording passed, as a byte for each, or null if it went nowhere near. */
function pass(on, points) {
  const [s, n, w, e] = on.box;
  if (!points.some((p) => p[0] > s && p[0] < n && p[1] > w && p[1] < e)) return null;
  const hit = new Uint8Array(on.xs.length), near = [], best = new Map();
  const visit = (x, y) => {
    near.length = 0; best.clear();
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
      for (const k of on.grid.get(key(x + i * CELL, y + j * CELL)) ?? []) {
        const d = Math.hypot(on.xs[k] - x, on.ys[k] - y);
        if (d > NEAR) continue;
        near.push(k, d);
        if (!(best.get(on.of[k]) <= d)) best.set(on.of[k], d);
      }
    }
    for (let i = 0; i < near.length; i += 2) {
      const k = near[i], d = near[i + 1];
      if (hit[k]) continue;
      // Further off, it only counts if no other track fits the recording much better, such as the one this branches from.
      if (d > CLOSE) { let rival = false; for (const [line, b] of best) if (line !== on.of[k] && b < d / 2) { rival = true; break; } if (rival) continue; }
      hit[k] = 1;
    }
  };
  let px = null, py = 0;
  for (const p of points) {
    const x = p[1] * on.across, y = p[0] * LAT, d = px === null ? Infinity : Math.hypot(x - px, y - py);
    if (d < STEP / 2 && p !== points.at(-1)) continue;
    if (d <= HOLE) for (let m = STEP / 2; m < d; m += STEP / 2) visit(px + (x - px) * m / d, py + (y - py) * m / d);
    visit(x, y);
    px = x; py = y;
  }
  return hit;
}

/** The walked stretches of a track as [from, to] in metres along it, from its spots. */
function stretches(hits, from, to, long) {
  const size = long / (to - from), runs = [];
  for (let k = from; k < to; k++) {
    if (!hits[k]) continue;
    const a = (k - from) * size, last = runs.at(-1);
    if (last && a - last[1] <= GAP) last[1] = a + size; else runs.push([a, a + size]);
  }
  for (const r of runs) { // the ends of a track are where recordings drift between it and the next
    if (r[1] - r[0] < STUB) continue;
    if (r[0] <= NEAR) r[0] = 0;
    if (long - r[1] <= NEAR) r[1] = long;
  }
  return runs.filter((r) => r[1] - r[0] >= Math.min(STUB, long - 0.01));
}

/** The part of a line between two distances along it. */
function cut(points, at, from, to) {
  const spot = (m) => {
    let j = 1;
    while (j < points.length - 1 && at[j] < m) j++;
    const f = at[j] > at[j - 1] ? (m - at[j - 1]) / (at[j] - at[j - 1]) : 0;
    return [points[j - 1][0] + (points[j][0] - points[j - 1][0]) * f, points[j - 1][1] + (points[j][1] - points[j - 1][1]) * f];
  };
  return [spot(from), ...points.filter((_, i) => at[i] > from && at[i] < to), spot(to)];
}

const laid = new WeakMap(), passes = new WeakMap(); // network -> its spots, and network -> recording's points -> the spots it passed
/** A network's spots, laid the first time they are asked for, even when there are no recordings to pass them. */
function layOf(net) {
  if (!laid.has(net)) { laid.set(net, lay(net)); passes.set(net, new WeakMap()); }
  return laid.get(net);
}
function passOf(net, points) {
  layOf(net);
  const mine = passes.get(net);
  if (!mine.has(points)) mine.set(points, pass(laid.get(net), points));
  return mine.get(points);
}

/** Does the slow part ahead of time, a recording at a time, so that the page never freezes on it. */
export async function warm(net, recordings) {
  if (!net.lines.length) return;
  let since = performance.now();
  for (const points of recordings) {
    passOf(net, points);
    if (performance.now() - since > 20) { await new Promise((ok) => setTimeout(ok)); since = performance.now(); }
  }
}

/** What some recordings cover of an area's tracks: for each line of the network, its walked stretches in metres. */
function cover(net, recordings) {
  if (!net.lines.length) return [];
  const some = recordings.map((points) => passOf(net, points)).filter(Boolean), on = layOf(net);
  if (!some.length) return net.lines.map(() => []);
  const all = new Uint8Array(on.xs.length);
  for (const h of some) for (let k = 0; k < h.length; k++) all[k] |= h[k];
  return net.lines.map((_, i) => stretches(all, on.first[i], on.first[i + 1], on.spans[i].long));
}

const share = (runs, long) => (long ? runs.reduce((n, r) => n + r[1] - r[0], 0) / long : 0);
/** Tracks that make up an area's total. Closed ones can't be asked of anyone, and unofficial routes are extra. */
export const counts = (kind) => kind !== 'closed' && !isUnofficial(kind);

const last = new WeakMap(); // network -> the last answer, as the maps and the page ask for the same one
/**
 * recordings: the points of every tramp. Returns { km, done, extra, lines, names }: how much there is and how much is walked, in km,
 * the unofficial or closed km walked on top, for each line { done, todo } as pieces of its points, and for each named track { name, km, done, parts }, where parts are its lines.
 */
export function walkedOf(net, recordings) {
  const had = last.get(net);
  if (had && had.recordings.length === recordings.length && had.recordings.every((p, i) => p === recordings[i])) return had.answer;
  const runs = cover(net, recordings), names = new Map(), answer = { km: 0, done: 0, extra: 0, lines: [], names: [] };
  net.lines.forEach((line, i) => {
    const { at, long } = laid.get(net).spans[i], part = share(runs[i], long), todo = [];
    let from = 0;
    for (const [a, b] of [...runs[i], [long, long]]) { if (a - from > 1) todo.push(cut(line.points, at, from, a)); from = b; }
    answer.lines.push({ done: runs[i].map(([a, b]) => cut(line.points, at, a, b)), todo });
    if (!counts(line.kind)) { answer.extra += line.km * part; return; }
    answer.km += line.km; answer.done += line.km * part;
    if (!line.name) return;
    if (!names.has(line.name)) names.set(line.name, { name: line.name, km: 0, done: 0, parts: [] });
    const t = names.get(line.name);
    t.km += line.km; t.done += line.km * part; t.parts.push(i);
  });
  answer.names = [...names.values()];
  last.set(net, { recordings: [...recordings], answer });
  return answer;
}

/** Km of mapped track that one recording was the first to cover, given the ones before it. */
export function newKm(net, points, before) {
  const total = (list) => cover(net, list).reduce((n, runs, i) => n + net.lines[i].km * share(runs, laid.get(net).spans[i].long), 0);
  return net.lines.length ? Math.max(0, total([...before, points]) - total(before)) : 0;
}

/** Whole numbers, but never 0% once something is walked or 100% while anything is left. */
export function percent(done, km) {
  if (!km || done <= 0) return 0;
  if (done >= km - 0.05) return 100;
  return Math.min(99, Math.max(1, Math.round(done / km * 100)));
}
