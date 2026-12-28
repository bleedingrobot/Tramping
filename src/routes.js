// Guided routes: lines written up by someone else, from NZ Route Guides or any GPX file, each with a start, a finish and a way round.
// A GPX file has its points in order, but not which way the words describe or whether the other way is safe, so those are kept apart from the line.
import { distance } from './geo.js';
import { walkHours } from './network.js';
import { thin } from './tracks.js';

/** What is known of the direction. '' means that nobody has said: the notes are for the way the arrows go, and that is all. */
export const WAYS = {
  '': ['Not said', 'The notes are written for the way the arrows go. Nothing here says whether the other way is all right.', 'Nobody has said yet, so the map has no arrows.'],
  one: ['One way', 'Don\'t go against the arrows.'],
  better: ['Better this way', 'It can be done the other way, but this way is better.'],
  either: ['Either way', 'It is fine in both directions, so the map has no arrows.'],
};
/** Whether the map shows arrows: when someone has said which way, or there are words written for one way. */
export const pointed = (r) => r.way === 'one' || r.way === 'better' || (r.way === '' && !!r.notes);
const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
/** A route from a backup or another device, with anything odd taken out, or null. points: [lat, lon, metres or null], in the order of the file. */
export function cleanRoute(r) {
  if (!r || typeof r !== 'object' || !/^[a-z0-9-]{4,40}$/.test(r.id) || !Array.isArray(r.points) || r.points.length < 2 || r.points.length > 20000) return null;
  if (!r.points.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180)) return null;
  return {
    id: r.id, name: str(r.name, 200), set: str(r.set, 200), region: str(r.region, 20), from: str(r.from, 100), to: str(r.to, 100), way: Object.hasOwn(WAYS, r.way) ? r.way : '', why: str(r.why, 1000), notes: str(r.notes, 20000),
    hours: +r.hours > 0 && +r.hours < 200 ? +r.hours : 0, flip: r.flip === true, rough: r.rough === true, by: str(r.by, 100), src: /^https:\/\/www\.routeguides\.co\.nz\/routes\/-?\d+$/.test(r.src) ? r.src : '',
    points: r.points.map((p) => [p[0], p[1], Number.isFinite(p[2]) ? p[2] : null]),
  };
}

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** 'A to B via C' as { from, to, via }, or null. */
export function endsIn(title) {
  const m = /^\s*(?:from\s+)?(.+?)\s+to\s+(.+?)(?:\s+via\s+(.+?))?\s*$/i.exec(title ?? '');
  return m && { from: m[1], to: m[2], via: m[3] ?? '' };
}
/** What a guide's own words say: which way they go, the DOC hours, and whether the line was drawn rather than recorded. */
export function readNotes(text) {
  const title = text.split('\n').map((l) => (/^\s*from\s/i.test(l) ? endsIn(l) : null)).find(Boolean) ?? null;
  return { title, hours: +(/([\d.]+)\s*DOC hours/i.exec(text)?.[1] ?? 0) || 0, rough: /drawn on (?:a |the )?map/i.test(text) };
}
/** Takes in a guide's words. Turns the route round if they go the other way from the file, and returns whether it did. */
export function setNotes(r, text) {
  const { title, hours, rough } = readNotes(text);
  r.notes = text;
  if (hours) r.hours = hours;
  if (rough) r.rough = true;
  const turn = !!title && plain(title.from) !== plain(title.to) && plain(title.from) === plain(r.to) && plain(title.to) === plain(r.from);
  if (turn) turnRound(r);
  return turn;
}
/** Swaps the start and finish. Hours given for one way are not the hours for the other. */
export function turnRound(r) {
  const named = endsIn(r.name);
  if (named && plain(named.from) === plain(r.from) && plain(named.to) === plain(r.to)) r.name = `${r.to} to ${r.from}${named.via ? ` via ${named.via}` : ''}`;
  [r.from, r.to, r.flip] = [r.to, r.from, !r.flip];
}
/** A new route from a file that has been read. */
export function routeFrom({ name, points, src = '', by = '', guided = false, set = '', from, to }, id, region) {
  const ends = endsIn(name);
  return cleanRoute({ id, name, region, set, from: from ?? ends?.from ?? 'Start', to: to ?? ends?.to ?? 'Finish', rough: guided, by, src, points: points.map((p) => [+p[0].toFixed(5), +p[1].toFixed(5), p[2] == null ? null : Math.round(p[2])]) });
}

const TOUCH = 40, SAME = 15, STEADY = 25, PLACE = 150; // metres: ends of pieces this close are one junction, pieces this close all along are one track, points of a recording are kept this far apart, and a place this close to a junction names it
const apart = (p, q) => distance(p[0], p[1], q[0], q[1]);
/**
 * A file can hold a whole network of tracks as pieces that meet, in no order and pointing any way. This gives a recording for each section
 * between junctions, so that each can have a direction of its own. Pieces that only follow on from each other are one route.
 * places: what the site knows, to name the junctions by.
 */
export function sections(rec, places = []) {
  if (!rec.pieces) return [rec];
  const { pieces: every, ...rest } = rec, ends = (p) => [p[0], p.at(-1)];
  const pieces = every.filter((p, i) => !every.slice(0, i).some((o) => sameTrack(o, p))).map(steady);
  if (pieces.length < 2) return [{ ...rest, points: pieces[0] }];
  const met = (p) => pieces.flatMap(ends).filter((q) => apart(p, q) <= TOUCH).length;
  if (pieces.every((p, i) => (!i || (apart(pieces[i - 1].at(-1), p[0]) <= TOUCH && met(p[0]) === 2)) && !pieces.some((o) => o !== p && ends(o).some((q) => inside(p, q)))) && met(pieces[0][0]) === 1) return [{ ...rest, points: pieces.flat() }];
  const cut = pieces.flatMap((p) => {
    const at = [...new Set(pieces.filter((o) => o !== p).flatMap(ends).map((q) => inside(p, q)).filter(Boolean))].sort((a, b) => a - b);
    return [0, ...at].map((n, i) => p.slice(n, (at[i] ?? p.length - 1) + 1));
  });
  const spots = [];
  const name = (p) => {
    const had = spots.find((s) => apart(s.p, p) <= TOUCH);
    if (had) return had.name;
    const near = places.map((q) => [distance(p[0], p[1], q.lat, q.lon), q.name]).filter(([m]) => m < PLACE).sort((a, b) => a[0] - b[0])[0]?.[1];
    spots.push({ p, name: near ?? `Junction ${spots.filter((s) => s.own).length + 1}`, own: !near });
    return spots.at(-1).name;
  };
  return cut.map((points) => { const from = name(points[0]), to = name(points.at(-1)); return { ...rest, name: `${from} to ${to}`, from, to, set: rec.name, points }; });
}
/** The point of a line that a place is at, away from both its ends, or 0. */
/** Whether two pieces are the same track twice over, in either direction. Some files hold every track two times. */
function sameTrack(a, b) {
  if (a.length !== b.length) return false;
  return [b, [...b].reverse()].some((c) => a.every((p, i) => apart(p, c[i]) <= SAME));
}
/** A line recorded by walking has a point every few steps, and its wobbles add distance. This keeps fewer of them. A drawn line is left as it is. */
function steady(points) {
  const gaps = points.slice(1).map((p, i) => apart(points[i], p)).sort((a, b) => a - b);
  return gaps[gaps.length >> 1] < SAME ? thin(points, STEADY) : points;
}
function inside(points, q) {
  let best = 0, m = TOUCH;
  points.forEach((p, i) => { const d = apart(p, q); if (d < m) { m = d; best = i; } });
  return best && apart(points[best], points[0]) > TOUCH * 2 && apart(points[best], points.at(-1)) > TOUCH * 2 ? best : 0;
}

const JITTER = 8; // metres of climb that count, as heights along a ridge are never quite right
function climbs(heights) {
  let up = 0, down = 0, low = heights[0], high = heights[0], rising = null;
  for (const h of heights) { // adds each rise or fall once it is over
    if (rising !== false && h > high) { high = h; if (high - low >= JITTER) rising = true; } else if (rising !== true && h < low) { low = h; if (high - low >= JITTER) rising = false; }
    if (rising === true && high - h >= JITTER) { up += high - low; low = h; rising = false; } else if (rising === false && h - low >= JITTER) { down += high - low; high = h; rising = true; }
  }
  if (rising === true) { up += high - low; } else if (rising === false) down += high - low;
  return { up, down };
}
/** A route the way the guide goes: { ...r, points, km, up, down, tall, hours, back, legs }, where back is the hours the other way, and tall whether the heights are known. */
export function facing(r) {
  const points = r.flip ? [...r.points].reverse() : r.points, km = [0];
  for (let i = 1; i < points.length; i++) km.push(km[i - 1] + distance(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]) / 1000);
  const tall = points.every((p) => p[2] != null), mix = (list, { i, f }) => list[i] + ((list[i + 1] ?? list[i]) - list[i]) * f, heights = points.map((p) => p[2] ?? 0);
  const bare = (a, b) => {
    const mid = points.slice(a.i + 1, b.i + 1).map((p) => p[2] ?? 0), { up, down } = tall ? climbs([mix(heights, a), ...mid, mix(heights, b)]) : { up: 0, down: 0 }, long = mix(km, b) - mix(km, a);
    const top = tall ? points.slice(a.i, b.i + 1).reduce((x, p) => (!x || p[2] > x[2] ? p : x), null) : null;
    return { km: long, up, down, hours: walkHours('guide', long, up, down), back: walkHours('guide', long, down, up), top: top && [...top] };
  };
  const all = bare({ i: 0, f: 0 }, { i: points.length - 1, f: 0 }), pace = r.hours && all.hours ? r.hours / all.hours : 1; // the guide's own hours stretch or shorten every part
  const legs = (a, b) => { const x = bare(a, b); return { ...x, hours: x.hours * pace, back: x.back * pace }; };
  return { ...r, ...all, points, tall, hours: all.hours * pace, back: all.back * pace, legs };
}

const CLOSE = 200; // metres
/** The way along a whole guided route, when a leg of a plan goes from its start to its finish, or null. */
export function wholeWay(routes, from, to) {
  const near = (p, q) => distance(p.lat, p.lon, q[0], q[1]) <= CLOSE;
  const r = routes.find((x) => near(from, x.points[0]) && near(to, x.points.at(-1)));
  if (!r || from.id === to.id) return null;
  const join = (p, q) => (distance(p.lat, p.lon, q[0], q[1]) > 1 ? [[p.lat, p.lon]] : []), points = [...join(from, r.points[0]), ...r.points.map((p) => [p[0], p[1]]), ...join(to, r.points.at(-1))];
  return { parts: [{ points, formed: false, unofficial: true, hours: r.hours, guided: r.id, back: false }], top: r.top, hours: r.hours, km: r.km, up: r.up, routeKm: r.km, unofficialKm: r.km, names: [r.name] };
}
const BESIDE = 60, STRETCH = 0.5; // metres from a route that count as on it, and the km along it before a plan is taken to follow it
/** Whether some of a line runs along a route, for the parts of routes that are tracks the map already had: { back, at }, where at is the point it is met at, or null. */
function runsAlong(r, points) {
  const wide = 111320 * Math.cos(r.points[0][0] * Math.PI / 180), xy = (p) => [p[1] * wide, p[0] * 111320], line = r.points.map(xy);
  const box = [0, 1].map((k) => [Math.min(...line.map((p) => p[k])) - BESIDE, Math.max(...line.map((p) => p[k])) + BESIDE]), on = [];
  let first = -1;
  const look = (p) => {
    if (box.some(([lo, hi], k) => p[k] < lo || p[k] > hi)) return;
    let m = BESIDE, along = null, run = 0;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], dx = line[i][0] - ax, dy = line[i][1] - ay, len = Math.hypot(dx, dy), f = len ? Math.min(1, Math.max(0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / len ** 2)) : 0, d = Math.hypot(p[0] - ax - dx * f, p[1] - ay - dy * f);
      if (d < m) { m = d; along = run + len * f; }
      run += len;
    }
    if (along !== null) on.push(along / 1000);
  };
  points.map(xy).forEach((p, i, all) => { // far points are looked at in between too
    if (i) { const q = all[i - 1], n = Math.floor(Math.hypot(p[0] - q[0], p[1] - q[1]) / 50); for (let k = 1; k <= n; k++) look([q[0] + (p[0] - q[0]) * k / (n + 1), q[1] + (p[1] - q[1]) * k / (n + 1)]); }
    const n = on.length;
    look(p);
    if (on.length > n && first < 0) first = i;
  });
  const gone = on.length ? on.at(-1) - on[0] : 0; // there and back again comes to nothing, and goes both ways anyway
  return Math.abs(gone) >= Math.min(STRETCH, r.km * 0.6) ? { back: gone < 0, at: first } : null;
}
/** The guided routes a plan uses, in order: [{ r, back, days }]. legs: [{ day, way }]. */
export function routesOn(routes, legs) {
  const out = [];
  const add = (r, back, day) => {
    const had = out.find((x) => x.r === r && x.back === back);
    if (!had) out.push({ r, back, days: [day] }); else if (!had.days.includes(day)) had.days.push(day);
  };
  for (const { day, way } of legs) {
    if (!way) continue;
    const used = new Set(), met = [];
    let at = 0;
    for (const p of way.parts) { const r = p.guided && routes.find((x) => x.id === p.guided); if (r) { used.add(r); met.push({ r, back: p.back, at }); } at += p.points.length; }
    const points = way.parts.flatMap((p) => p.points);
    for (const r of routes) if (!used.has(r) && (r.way || r.notes)) { const on = runsAlong(r, points); if (on) met.push({ r, ...on }); }
    for (const x of met.sort((a, b) => a.at - b.at)) add(x.r, x.back, day);
  }
  return out;
}
/** What to say about going against a route, or ''. */
export function against({ r, back }) {
  if (!back || !pointed(r)) return '';
  const it = `${r.from} to ${r.to}`, why = r.why ? ` ${r.why.trim().replace(/([^.!?])$/, '$1.')}` : '';
  if (r.way === 'one') return `This goes the wrong way along a one way route, which runs from ${it}.${why}`;
  if (r.way === 'better') return `This goes against a guided route that is better from ${it}.${why}`;
  return `This goes against a guided route. Its notes are written from ${it}, so the turns and climbs in them are the other way round for you.`;
}

/** Arrowheads along a line, as [[left, tip, right]] of [x, y]: one every `gap`, in whatever units the points and `size` are in. */
export function arrows(points, gap, size) {
  const out = [];
  let run = 0, next = gap / 2;
  const total = points.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0);
  if (total < gap) next = total / 2; // a short line still gets one
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], len = Math.hypot(bx - ax, by - ay);
    for (; len && next <= run + len; next += gap) {
      const f = (next - run) / len, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, ux = (bx - ax) / len * size, uy = (by - ay) / len * size;
      out.push([[x - ux - uy * 0.8, y - uy + ux * 0.8], [x + ux * 0.6, y + uy * 0.6], [x - ux + uy * 0.8, y - uy - ux * 0.8]]);
    }
    run += len;
  }
  return out;
}
