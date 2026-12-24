// Guided routes: lines written up by someone else, from NZ Route Guides or any GPX file, each with a start, a finish and a way round.
// A GPX file has its points in order, but not which way the words describe or whether the other way is safe, so those are kept apart from the line.
import { distance } from './geo.js';
import { walkHours } from './network.js';

/** What is known of the direction. '' means that nobody has said: the notes are for the way the arrows go, and that is all. */
export const WAYS = {
  '': ['Not said', 'The notes are written for the way the arrows go. Nothing here says whether the other way is all right.'],
  one: ['One way', 'Don\'t go against the arrows.'],
  better: ['Better this way', 'It can be done the other way, but this way is better.'],
  either: ['Either way', 'It is fine in both directions, so the map has no arrows.'],
};
const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
/** A route from a backup or another device, with anything odd taken out, or null. points: [lat, lon, metres or null], in the order of the file. */
export function cleanRoute(r) {
  if (!r || typeof r !== 'object' || !/^[a-z0-9-]{4,40}$/.test(r.id) || !Array.isArray(r.points) || r.points.length < 2 || r.points.length > 20000) return null;
  if (!r.points.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180)) return null;
  return {
    id: r.id, name: str(r.name, 200), region: str(r.region, 20), from: str(r.from, 100), to: str(r.to, 100), way: Object.hasOwn(WAYS, r.way) ? r.way : '', why: str(r.why, 1000), notes: str(r.notes, 20000),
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
export function routeFrom({ name, points, src = '', by = '', guided = false }, id, region) {
  const ends = endsIn(name);
  return cleanRoute({ id, name, region, from: ends?.from ?? 'Start', to: ends?.to ?? 'Finish', rough: guided, by, src, points: points.map((p) => [+p[0].toFixed(5), +p[1].toFixed(5), p[2] == null ? null : Math.round(p[2])]) });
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
/** The guided routes a plan uses, in order: [{ r, back, days }]. legs: [{ day, way }]. */
export function routesOn(routes, legs) {
  const out = [];
  for (const { day, way } of legs) for (const p of way?.parts ?? []) {
    const r = p.guided && routes.find((x) => x.id === p.guided);
    if (!r) continue;
    const had = out.find((x) => x.r === r && x.back === p.back);
    if (!had) out.push({ r, back: p.back, days: [day] }); else if (!had.days.includes(day)) had.days.push(day);
  }
  return out;
}
/** What to say about going against a route, or ''. */
export function against({ r, back }) {
  if (!back || r.way === 'either') return '';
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
