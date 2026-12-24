// The walking track network, baked by scripts/bake_tracks.py from LINZ Topo50 lines, DOC's own track lines and,
// where neither has anything, OpenStreetMap, NZ Route Guides, LINZ's 1999 maps or James2's own recordings, and the way from one place to another along it.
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

/** Hours for a fit party, fitted to DOC times for 66 segments in these ranges. A guide, not a promise. */
export function walkHours(kind, km, up, down) {
  return isFormed(kind) ? 0.43 * km + 0.07 * up / 100 : 0.37 * km + 0.17 * up / 100 + 0.2 * down / 100;
}

const ALPINE = 2000; // metres: unofficial lines above this are climbs on Mt Taranaki, not tramping
export function buildNetwork({ places, edges, roads = {} }) {
  const steps = new Map(), lines = edges.map((e) => ({ ...e, points: decode(e.line) }));
  const add = (from, step) => { if (!steps.has(from)) steps.set(from, []); steps.get(from).push(step); };
  for (const e of lines) {
    if (e.kind === 'closed' || (isUnofficial(e.kind) && e.top?.[2] > ALPINE)) continue; // drawn, but never planned along
    add(e.a, { to: e.b, e, back: false, up: e.up, hours: walkHours(e.kind, e.km, e.up, e.down) });
    add(e.b, { to: e.a, e, back: true, up: e.down, hours: walkHours(e.kind, e.km, e.down, e.up) });
  }
  return { places, roads, steps, lines };
}

/** The quickest way between two huts or road ends, or null when no open track joins them. */
export function findWay({ places, steps }, fromId, toId) {
  const start = places[fromId], end = places[toId];
  if (start === undefined || end === undefined || start === end) return null;
  const best = new Map([[start, { cost: 0 }]]), open = new Set([start]);
  while (open.size) {
    let at = null;
    for (const n of open) if (at === null || best.get(n).cost < best.get(at).cost) at = n;
    if (at === end) break;
    open.delete(at);
    for (const step of steps.get(at) ?? []) {
      const cost = best.get(at).cost + step.hours;
      if (cost < (best.get(step.to)?.cost ?? Infinity)) { best.set(step.to, { cost, from: at, step }); open.add(step.to); }
    }
  }
  if (!best.has(end)) return null;
  const way = [];
  for (let n = end; n !== start; n = best.get(n).from) way.unshift(best.get(n).step);
  const sum = (f) => way.reduce((s, x) => s + f(x), 0);
  return {
    parts: way.map((s) => ({ points: s.back ? [...s.e.points].reverse() : s.e.points, formed: isFormed(s.e.kind), unofficial: isUnofficial(s.e.kind) })),
    top: way.map((x) => x.e.top).reduce((a, b) => (b && (!a || b[2] > a[2]) ? b : a), null), // [lat, lon, metres]
    hours: best.get(end).cost, km: sum((s) => s.e.km), up: sum((s) => s.up),
    routeKm: sum((s) => (isFormed(s.e.kind) ? 0 : s.e.km)),
    unofficialKm: sum((s) => (isUnofficial(s.e.kind) ? s.e.km : 0)),
    names: [...new Set(way.map((s) => s.e.name).filter(Boolean))],
  };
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
