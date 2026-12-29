// The walking track network, baked by scripts/bake_tracks.py from LINZ Topo50 lines, DOC's own track lines and,
// where neither has anything, OpenStreetMap, NZ Route Guides, LINZ's 1999 maps or James2's own recordings, and the way from one place to another along it.
import { gains } from './climb.js';
const KINDS = {
  track: 'Track', route: 'Route, may be unmarked', vehicle: 'Vehicle track', closed: 'Closed or no longer kept up', osm: 'Unofficial route from OpenStreetMap: not on the Topo50 map, may be unmarked or overgrown',
  guide: 'Unofficial route from NZ Route Guides: not on the Topo50 map, may be unmarked or overgrown',
  old: 'Old track from LINZ\'s 1999 map, since dropped: it may be overgrown or gone, and may cross private land',
  walked: 'Unofficial route from James2\'s own GPS recording: not on the Topo50 map, may be unmarked or overgrown',
};
export const kindName = (kind) => KINDS[kind] ?? KINDS.route;
export const isUnofficial = (kind) => ['osm', 'guide', 'old', 'walked'].includes(kind);
/** Topo50 and DOC tell formed tracks from routes. Anything else is treated as a route, the more careful reading. */
export const isFormed = (kind) => kind === 'track' || kind === 'vehicle';

export function decode(text) {
  const out = [];
  let i = 0, lat = 0, lon = 0;
  const next = () => {
    let n = 0, shift = 0, c;
    do { c = text.charCodeAt(i++) - 63; n |= (c & 31) << shift; shift += 5; } while (c >= 32);
    return n & 1 ? ~(n >> 1) : n >> 1;
  };
  while (i < text.length) { lat += next(); lon += next(); out.push([lat / 1e5, lon / 1e5]); }
  return out;
}

/**
 * Hours for a fit party, fitted to DOC times for 66 segments in these ranges. A guide, not a promise. Those times hardly tell up from down, so for routes
 * the share of each comes from the times each way in Tararua Footprints (Girdlestone Saddle, 90 minutes up and 75 down). There and back still adds up as DOC's do.
 */
export function walkHours(kind, km, up, down) {
  return isFormed(kind) ? 0.43 * km + 0.07 * up / 100 : 0.37 * km + 0.21 * up / 100 + 0.16 * down / 100;
}

/** The shape of the ground along a track, by the fraction of the way along it: climbs(from, to) and height(at). "rise" is baked by scripts/climbs.py. */
function ground(e, high) {
  if (!e.rise) { // a file saved before there was one: the climb is shared out by distance on each side of the highest point
    const upBy = (t) => (high > 0.02 ? Math.min(1, t / high) : t), downBy = (t) => (high < 0.98 ? Math.max(0, (t - high) / (1 - high)) : t);
    return { climbs: (from, to) => ({ up: e.up * (upBy(to) - upBy(from)), down: e.down * (downBy(to) - downBy(from)) }), height: () => null };
  }
  const shape = decode(e.rise), at = shape.map((p) => p[0]), tall = shape.map((p) => Math.round(p[1] * 1e5)), sums = gains(tall);
  const by = (list, t) => { const x = Math.min(1, t) * at.at(-1), i = Math.max(1, at.findIndex((d) => d >= x)), wide = at[i] - at[i - 1]; return list[i - 1] + (list[i] - list[i - 1]) * (wide ? (x - at[i - 1]) / wide : 1); };
  return { climbs: (from, to) => ({ up: by(sums.up, to) - by(sums.up, from), down: by(sums.down, to) - by(sums.down, from) }), height: (t) => by(tall, t) };
}

const ALPINE = 2000; // metres: unofficial lines above this are climbs on Mt Taranaki, not tramping
export function buildNetwork({ places, edges, roads = {}, streams = [] }) {
  const steps = new Map(), lines = edges.map((e) => ({ ...e, points: decode(e.line) }));
  const add = (from, step) => { if (!steps.has(from)) steps.set(from, []); steps.get(from).push(step); };
  for (const e of lines) {
    if (e.kind === 'closed' || (isUnofficial(e.kind) && e.top?.[2] > ALPINE)) continue; // drawn, but never planned along
    add(e.a, { to: e.b, e, back: false, up: e.up, hours: walkHours(e.kind, e.km, e.up, e.down) });
    add(e.b, { to: e.a, e, back: true, up: e.down, hours: walkHours(e.kind, e.km, e.down, e.up) });
  }
  return { places, roads, streams, steps, lines, beside: new Map() };
}

const BESIDE = 300, STEP = 20; // metres: a campsite this close to a track is on it, and one this far above or below the track has that climb too
/** The nearest point of a line to a place: { m, i, f }, where the point is the fraction f of the way from point i to the next. */
export function nearestOn(points, lat, lon) {
  const wide = 111320 * Math.cos(lat * Math.PI / 180), best = { m: Infinity };
  for (let i = 0; i < points.length - 1; i++) {
    const px = (points[i][1] - lon) * wide, py = (points[i][0] - lat) * 111320, dx = (points[i + 1][1] - points[i][1]) * wide, dy = (points[i + 1][0] - points[i][0]) * 111320;
    const f = Math.min(1, Math.max(0, -(px * dx + py * dy) / (dx * dx + dy * dy || 1))), m = Math.hypot(px + dx * f, py + dy * f);
    if (m < best.m) Object.assign(best, { m, i, f });
  }
  return best;
}
/**
 * Puts campsites that are beside a track on the network, so that a plan can follow the track to them. Their steps are kept apart
 * in `beside`, so that nothing else that searches the network sees its tracks cut up. The climb of a cut track comes
 * from the shape of the ground along it.
 */
export function joinCamps(net, camps) {
  net.beside = new Map(); // so that it can be done again
  const cuts = new Map(); // edge -> the campsites on it, as { key, at } with at in points along it
  for (const c of camps) {
    let best = { m: c.reach ?? BESIDE }, edge = null;
    for (const e of net.lines) {
      if (!(net.steps.get(e.a) ?? []).some((s) => s.e === e)) continue; // one that plans never follow
      const on = nearestOn(e.points, c.lat, c.lon);
      if (on.m < best.m) { best = on; edge = e; }
    }
    const key = `camp ${c.id}`;
    if (!edge) { if (net.places[c.id] === key) delete net.places[c.id]; continue; } // one of someone's own may have been moved off a track
    net.places[c.id] = key;
    if (!cuts.has(edge)) cuts.set(edge, []);
    cuts.get(edge).push({ key, camp: c, i: best.i, f: best.f, spur: best.m / 1000 });
  }
  const long = (points) => points.reduce((s, p, i) => s + (i ? apart(points[i - 1], p) : 0), 0);
  for (const [e, on] of cuts) {
    on.sort((a, b) => a.i + a.f - b.i - b.f);
    const spot = (c) => { const [p, q] = [e.points[c.i], e.points[c.i + 1]]; return [p[0] + (q[0] - p[0]) * c.f, p[1] + (q[1] - p[1]) * c.f]; };
    const whole = long(e.points) || 1, along = (c) => Math.min(1, (long(e.points.slice(0, c.i + 1)) + apart(e.points[c.i], spot(c))) / whole);
    const peak = e.top ? nearestOn(e.points, e.top[0], e.top[1]) : null, high = peak ? along(peak) : 1, land = ground(e, high);
    const drop = (c, t) => { const m = Number.isFinite(c.camp?.alt) && land.height(t) !== null ? c.camp.alt - land.height(t) : 0; return Math.abs(m) >= STEP ? m : 0; }; // a camp can be well above the track, or below it
    const stops = [{ key: e.a, t: 0 }, ...on.map((c) => ({ ...c, t: along(c) })), { key: e.b, t: 1 }]; // a loop track has the same place at both ends
    for (let j = 1; j < stops.length; j++) {
      const a = stops[j - 1], b = stops[j], from = a.t, to = Math.max(a.t, b.t);
      const points = [...(a.camp ? [[a.camp.lat, a.camp.lon], spot(a)] : [e.points[0]]), ...e.points.slice(a.camp ? a.i + 1 : 1, b.camp ? b.i + 1 : -1), ...(b.camp ? [spot(b), [b.camp.lat, b.camp.lon]] : [e.points.at(-1)])];
      const run = land.climbs(from, to), off = drop(a, from), on = drop(b, to), up = run.up + Math.max(0, -off) + Math.max(0, on), down = run.down + Math.max(0, off) + Math.max(0, -on);
      const part = { ...e, a: a.key, b: b.key, points, km: e.km * (to - from) + (a.spur ?? 0) + (b.spur ?? 0), up, down, top: high >= from && high <= to ? e.top : null, cut: { of: e, from, to, a: (a.spur ?? 0) * 1000, b: (b.spur ?? 0) * 1000 } }; // cut says which part of the whole line it is, for src/steep.js
      const add = (n, step) => { if (!net.beside.has(n)) net.beside.set(n, []); net.beside.get(n).push(step); };
      add(a.key, { to: b.key, e: part, back: false, up: part.up, hours: walkHours(e.kind, part.km, part.up, part.down) });
      add(b.key, { to: a.key, e: part, back: true, up: part.down, hours: walkHours(e.kind, part.km, part.down, part.up) });
    }
  }
}

const MEETS = 60, OVER = 110, AT_HUT = 150, SAME = 20; // metres: a guided route this close to a junction joins it, and to a hut goes to it; joins nearer each other than SAME are one; a line with few points cuts corners, so one that stays this close to a track is that track
const AGAINST = 100; // hours: what going the wrong way along a one way route is held to cost, so that a plan only does it when nothing else joins its stops
/** The two ends of a guided route, as places that joinCamps can put on the network. */
export const routeEnds = (routes) => routes.flatMap((r) => [[0, 'start'], [r.points.length - 1, 'finish']].map(([i, end]) => ({ id: `${r.id}/${end}`, lat: r.points[i][0], lon: r.points[i][1], reach: AT_HUT, ...(r.km / r.points.length > 0.05 && { alt: r.points[i][2] ?? undefined }) }))); // a watch's heights can all be 40 m out, so only a drawn line's are held against the track's
/**
 * Puts guided routes on the network. Call it after joinCamps has been given their ends. routes: [{ id, name, way, points, legs }], the way
 * the guide goes, where legs(from, to) gives { km, up, down, hours, back, top } between two points along it. stops are huts and campsites.
 */
export function joinRoutes(net, routes, stops) {
  for (const id of net.lent ?? []) delete net.places[id];
  net.lent = [];
  net.mapped = new Set(); // routes that are all on tracks the map has already
  const at = new Map();
  for (const l of net.lines) if (l.kind !== 'closed') { at.set(l.a, l.points[0]); at.set(l.b, l.points.at(-1)); }
  const step = (from, s) => { if (!net.beside.has(from)) net.beside.set(from, []); net.beside.get(from).push(s); };
  const ends = routeEnds(routes), open = net.lines.filter((l) => l.kind !== 'closed').map((l) => ({ points: l.points, box: [0, 1].map((k) => [Math.min(...l.points.map((p) => p[k])) - 0.001, Math.max(...l.points.map((p) => p[k])) + 0.001]) }));
  /** Whether a stretch follows tracks that are there already. Those are left as they are, so that a plan has no second line beside them to choose. */
  const had = (points) => points.every((p, i) => [0, 0.5].every((f) => { const q = points[i + 1] ?? p, x = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; return open.some((l) => l.box.every(([lo, hi], k) => x[k] >= lo && x[k] <= hi) && nearestOn(l.points, x[0], x[1]).m <= OVER); }));
  /** Which piece of the network a junction is in. A track that dips over the edge of the area is in two, metres apart, and a route along it joins them. */
  const piece = new Map(), pieceOf = (n) => {
    if (!piece.has(n)) for (const todo = [n], id = piece.size; todo.length;) { const m = todo.pop(); if (piece.has(m)) continue; piece.set(m, id); for (const s of net.steps.get(m) ?? []) todo.push(s.to); }
    return piece.get(n);
  };
  for (const r of routes) {
    for (const end of ['start', 'finish']) if (net.places[`${r.id}/${end}`] === undefined) { net.places[`${r.id}/${end}`] = `camp ${r.id}/${end}`; net.lent.push(`${r.id}/${end}`); } // one with no track near it
    const last = r.points.length - 1, box = [0, 1].map((k) => [Math.min(...r.points.map((p) => p[k])) - 0.003, Math.max(...r.points.map((p) => p[k])) + 0.003]), near = (p) => box.every(([lo, hi], k) => p[k] >= lo && p[k] <= hi);
    const joins = [];
    const meet = (key, p, reach) => { if (!near(p)) return false; const on = nearestOn(r.points, p[0], p[1]); if (on.m <= reach) joins.push({ ...on, key, p }); return on.m <= reach; };
    for (const [n, p] of at) meet(n, p, MEETS);
    for (const e of ends) if (!e.id.startsWith(`${r.id}/`)) meet(`camp ${e.id}`, [e.lat, e.lon], MEETS);
    for (const h of stops) { // a hut may have no other track to it
      const key = net.places[h.id] ?? `camp ${h.id}`;
      if (meet(key, [h.lat, h.lon], AT_HUT) && net.places[h.id] === undefined) { net.places[h.id] = key; net.lent.push(h.id); }
    }
    const spots = [{ i: 0, f: 0, key: `camp ${r.id}/start` }, ...joins.sort((a, b) => a.i + a.f - b.i - b.f), { i: last, f: 0, key: `camp ${r.id}/finish` }];
    const spot = ({ i, f }) => { const p = r.points[i], q = r.points[i + 1] ?? p; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
    const link = (x, y, e, there, back) => { step(x, { to: y, e, back: false, up: e.up, ...there }); step(y, { to: x, e, back: true, up: e.down, ...back }); };
    let on = { ...spots[0], p: spot(spots[0]) }, fresh = false, met = null;
    for (const [n, s] of spots.entries()) {
      if (!n) continue;
      const p = spot(s), end = n === spots.length - 1;
      if (end || apart(on.p, p) > SAME) {
        const { back, hours, ...leg } = r.legs(on, s), key = end ? s.key : `${r.id} ${n}`;
        const e = { a: on.key, b: key, kind: 'guide', name: r.name, guided: r.id, points: [on.p, ...r.points.slice(on.i + 1, s.i + (s.f > 0 ? 1 : 0)).map((q) => [q[0], q[1]]), p], high: [null, ...r.points.slice(on.i + 1, s.i + (s.f > 0 ? 1 : 0)).map((q) => q[2] ?? null), null], ...leg };
        const own = !had(e.points) || (met !== null && at.has(s.key) && pieceOf(met) !== pieceOf(s.key));
        if (own) fresh = true;
        if (!(leg.top?.[2] > ALPINE) && own) link(on.key, key, e, { hours }, { hours: back, cost: back + (r.way === 'one' ? AGAINST : 0) });
        on = { ...s, key, p };
      }
      if (!s.p) continue;
      met = at.has(s.key) ? s.key : null;
      const km = apart(s.p, on.p) / 1000, hours = walkHours('guide', km, 0, 0);
      link(on.key, s.key, { a: on.key, b: s.key, kind: 'guide', name: r.name, hop: true, km, up: 0, down: 0, top: null, points: [on.p, s.p] }, { hours }, { hours });
    }
    if (!fresh) net.mapped.add(r.id);
  }
}

const SHUN = 50; // hours: what doubling back on a chosen track is held to cost, so that a plan only does it when there is no other way
/** The quickest steps from one junction to another, or null. shun holds tracks to keep off if there is any other way. */
function quickest({ steps, beside = new Map() }, start, end, shun = []) {
  if (start === end) return [];
  const best = new Map([[start, { cost: 0 }]]), open = new Set([start]);
  while (open.size) {
    let at = null;
    for (const n of open) if (at === null || best.get(n).cost < best.get(at).cost) at = n;
    if (at === end) break;
    open.delete(at);
    for (const step of [...(steps.get(at) ?? []), ...(beside.get(at) ?? [])]) {
      const cost = best.get(at).cost + (step.cost ?? step.hours) + (shun.length && shun.includes(step.e.cut?.of ?? step.e) ? SHUN : 0);
      if (cost < (best.get(step.to)?.cost ?? Infinity)) { best.set(step.to, { cost, from: at, step }); open.add(step.to); }
    }
  }
  if (!best.has(end)) return null;
  const way = [];
  for (let n = end; n !== start; n = best.get(n).from) way.unshift(best.get(n).step);
  return way;
}
/** The steps along the tracks chosen for a leg, in order, with the quickest way between them. Without an end it stops where the last one does. */
function along(net, start, end, via) {
  const chosen = via.map((v) => stepOf(net, v)).filter(Boolean), way = []; // one that has gone from the maps is left out
  let at = start;
  for (const [i, s] of chosen.entries()) {
    const on = quickest(net, at, s.back ? s.e.b : s.e.a, [s.e, ...(i ? [chosen[i - 1].e] : [])]);
    if (!on) return null;
    way.push(...on, s);
    at = s.to;
  }
  const last = end === undefined ? [] : quickest(net, at, end, chosen.length ? [chosen.at(-1).e] : []);
  return last && [...way, ...last];
}
/** The quickest way between two huts or road ends, or null when no open track joins them. via holds tracks to go along on the way, and toId may then be null. */
export function findWay(net, fromId, toId, via = []) {
  const start = net.places[fromId], end = toId === null ? undefined : net.places[toId];
  if (start === undefined || (end === undefined && !(toId === null && via.length)) || (start === end && !via.length)) return null;
  const way = along(net, start, end, via);
  if (!way?.length) return null;
  const sum = (f) => way.reduce((s, x, i) => s + f(x, i), 0);
  return {
    parts: way.map((s) => ({ points: s.back ? [...s.e.points].reverse() : s.e.points, formed: isFormed(s.e.kind), unofficial: isUnofficial(s.e.kind), hours: s.hours, edge: s.e, turned: s.back, ...(s.e.guided && { guided: s.e.guided, back: s.back }) })),
    timed: [...new Set(way.flatMap((s) => Object.keys(s.timed ?? {})))].filter((no) => sum((s) => s.timed?.[no] ?? 0) >= 0.2), // the guide's sections that add 12 minutes or more, see src/guidetimes.js
    top: way.map((x) => x.e.top).reduce((a, b) => (b && (!a || b[2] > a[2]) ? b : a), null), // [lat, lon, metres]
    hours: sum((s) => s.hours), km: sum((s) => s.e.km), up: sum((s) => s.up), down: sum((s) => (s.back ? s.e.up : s.e.down)),
    routeKm: sum((s) => (isFormed(s.e.kind) ? 0 : s.e.km)),
    unofficialKm: sum((s) => (isUnofficial(s.e.kind) ? s.e.km : 0)),
    names: [...new Set(way.map((s) => !s.e.hop && s.e.name).filter(Boolean))],
    ...(via.length && { twiceKm: sum((s, i) => (way.findIndex((x) => (x.e.cut?.of ?? x.e) === (s.e.cut?.of ?? s.e)) < i ? s.e.km : 0)) }),
  };
}

// ---- Tracks chosen on the map for a plan ----------------------------------
// One is kept as two points along it, in the order they are walked, [lat, lon, lat, lon], so that it is found again after the maps are made anew.
const FOUND = 60, FINGER = 14; // metres a kept point may be from its track, and pixels a finger may be from it
/** Every whole track a plan can follow, as the step that goes the way it is drawn. */
const wholeTracks = (net) => [...[...net.steps.values()].flat(), ...[...net.beside.values()].flat().filter((s) => s.e.guided)].filter((s) => !s.back && !s.e.cut);
const otherWay = (net, s) => [...(net.steps.get(s.to) ?? []), ...(net.beside.get(s.to) ?? [])].find((x) => x.e === s.e && x.back !== s.back) ?? null;
function pointAt(points, share) {
  let left = points.reduce((n, p, i) => n + (i ? apart(points[i - 1], p) : 0), 0) * share;
  for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1], points[i]], d = apart(p, q);
    if (d && left <= d) return [p[0] + (q[0] - p[0]) * left / d, p[1] + (q[1] - p[1]) * left / d];
    left -= d;
  }
  return points.at(-1);
}
const walked = (s) => (s.back ? [...s.e.points].reverse() : s.e.points);
/** How a chosen track is kept in a plan. */
const keepTrack = (s) => [1 / 3, 2 / 3].flatMap((f) => pointAt(walked(s), f).map((x) => +x.toFixed(6)));
/** The step a kept track stands for, or null if it is no longer on the map. */
function stepOf(net, [aLat, aLon, bLat, bLon]) {
  let best = null, least = FOUND;
  for (const s of wholeTracks(net)) {
    const a = nearestOn(s.e.points, aLat, aLon);
    if (a.m >= least) continue;
    const b = nearestOn(s.e.points, bLat, bLon), m = Math.max(a.m, b.m);
    if (m < least) { least = m; best = b.i + b.f >= a.i + a.f ? s : otherWay(net, s); }
  }
  return best;
}
/** The track under a finger, { step }, or { closed: its line }, or null. tap: { lat, lon, reach, gap }, as in src/tap.js. */
export function trackAt(net, { lat, lon, reach, gap }) {
  const wide = Math.max(60, reach * 2), near = (points) => (nearestOn(points, lat, lon).m <= wide ? gap(points) : Infinity);
  let px = FINGER, found = null;
  const look = (points, what) => { const d = near(points); if (d < px) { px = d; found = what; } };
  for (const step of wholeTracks(net)) look(step.e.points, { step });
  for (const l of net.lines) if (l.kind === 'closed') look(l.points, { closed: l });
  return found;
}
/** A tapped track as it is kept, going on from the stop and the tracks before it: from whichever of its ends is nearer. Null if no track leads there. */
export function onward(net, fromId, via, step) {
  const start = net.places[fromId], so = start === undefined ? null : along(net, start, undefined, via);
  if (!so) return null;
  const at = so.at(-1)?.to ?? start, other = otherWay(net, step);
  const cost = (s) => quickest(net, at, s.back ? s.e.b : s.e.a, [s.e])?.reduce((n, x) => n + x.hours + (x.e === s.e || x.e.cut?.of === s.e ? SHUN : 0), 0) ?? Infinity;
  const [a, b] = [cost(step), other ? cost(other) : Infinity];
  return a === Infinity && b === Infinity ? null : keepTrack(b < a ? other : step);
}
export const turned = ([a, b, c, d]) => [c, d, a, b];
export const sameTrack = (net, v, step) => stepOf(net, v)?.e === step.e;
const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** What to say about a kept track the way it is walked: { name, heading, km, up, down, hours, points }, or null if it has gone from the map. */
export function tellTrack(net, v) {
  const s = stepOf(net, v);
  if (!s) return null;
  const points = walked(s), [p, q] = [points[0], points.at(-1)], turn = Math.atan2((q[1] - p[1]) * Math.cos(p[0] * Math.PI / 180), q[0] - p[0]) * 180 / Math.PI;
  return { name: s.e.name || (isFormed(s.e.kind) ? 'Unnamed track' : 'Unnamed route'), heading: apart(p, q) < 50 ? 'round the loop' : `heading ${WINDS[(Math.round(turn / 45) + 8) % 8]}`, km: s.e.km, up: s.up, down: s.back ? s.e.up : s.e.down, hours: s.hours, points };
}

const CLAIM = 500; // metres: a track that meets the road this close to a listed road end starts from it
const apart = (p, q) => Math.hypot((p[0] - q[0]) * 111320, (p[1] - q[1]) * 85000);
/**
 * Road ends as places a plan can start from, each with a name of its own. The ones in `taken` that are
 * listed road ends (they have `car`) stand for every track that starts beside them.
 */
export function roadPlaces(net, region, huts, taken) {
  const at = new Map(), track = new Map();
  for (const e of net.lines) {
    for (const [n, p] of [[e.a, e.points[0]], [e.b, e.points.at(-1)]]) {
      at.set(n, p);
      if (e.name && e.kind !== 'closed' && !track.has(n)) track.set(n, e.name);
    }
  }
  const listed = taken.filter((p) => p.car && p.region === region);
  const used = new Set(taken.filter((p) => p.region === region).flatMap((p) => [p.name, ...(p.aka ?? [])])), known = new Set(Object.values(net.places)), out = [];
  for (const [key, road] of Object.entries(net.roads)) {
    const node = +key, p = at.get(node);
    if (listed.some((e) => [[e.lat, e.lon], ...(e.also ?? []), ...(e.join ? [e.join] : [])].some((q) => apart(p, q) < CLAIM))) { delete net.roads[key]; continue; }
    if (!p || known.has(node)) continue;
    let base = road.toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase()); // LINZ has road names in capitals
    if (!base && track.has(node)) base = `${track.get(node)} road end`;
    if (!base) {
      const near = huts.reduce((a, h) => (Math.hypot(h.lat - p[0], h.lon - p[1]) < Math.hypot(a.lat - p[0], a.lon - p[1]) ? h : a));
      base = `Road towards ${near.name}`;
    }
    if (used.has(base) && track.has(node)) base = `${base} at ${track.get(node)}`;
    let name = base;
    for (let i = 2; used.has(name); i++) name = `${base} ${i}`;
    used.add(name);
    const id = `${region}/road-${node}`;
    net.places[id] = node;
    out.push({ id, name, region, lat: p[0], lon: p[1] });
  }
  for (const e of listed) {
    const home = net.places[e.id];
    if (home === undefined) continue;
    net.roads[home] = e.name;
    if (!at.has(home)) at.set(home, e.join ?? [e.lat, e.lon]);
    // Tracks that leave from different corners of the same road end are joined by the road between them.
    for (const q of [[e.lat, e.lon], ...(e.also ?? [])]) {
      let to = null, gap = 100;
      for (const [n, p] of at) { const d = apart(p, q); if (n !== home && d < gap) { to = n; gap = d; } }
      const km = to === null ? 0 : 1.2 * apart(at.get(home), at.get(to)) / 1000;
      if (to === null || km > 1.5) continue;
      const road = { a: home, b: to, kind: 'vehicle', name: e.name, km, up: 0, down: 0, points: [at.get(home), at.get(to)] }, hours = walkHours('vehicle', km, 0, 0);
      for (const [x, y, back] of [[home, to, false], [to, home, true]]) {
        if (!net.steps.has(x)) net.steps.set(x, []);
        net.steps.get(x).push({ to: y, e: road, back, up: 0, hours });
      }
    }
  }
  return out;
}
