import { distance } from './geo.js';
import { nearestOn } from './network.js';

const NEAR_HUT = 150; // metres

/** Distance, moving time and climb up to every point of a track. */
export function measure(points) {
  const km = [0], moving = [0], climb = [0];
  let base = points[0][2];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const d = distance(a[0], a[1], b[0], b[1]);
    const dt = a[3] != null && b[3] != null ? b[3] - a[3] : 0;
    const jump = (d > 1000 && dt >= 14400) || (d > 3000 && dt >= 1800); // overnight, or by car or boat: not walked, or not recorded
    km.push(km[i - 1] + (jump ? 0 : d / 1000));
    if (jump) base = b[2];
    // A rest shows up as a long gap or a crawl. Neither counts as moving.
    moving.push(moving[i - 1] + (dt > 0 && dt < 1800 && d / dt > 0.12 ? dt : 0));
    let up = 0;
    if (b[2] != null) {
      if (base == null || b[2] < base) base = b[2];
      else if (b[2] - base >= 8) { up = b[2] - base; base = b[2]; } // ignore GPS jitter
    }
    climb.push(climb[i - 1] + up);
  }
  return { km, moving, climb };
}

/** Hut visits in walking order: { hut, from, to } with point indexes. */
export function hutVisits(points, huts) {
  const visits = [];
  points.forEach((p, i) => {
    let hut = null, best = NEAR_HUT;
    for (const h of huts) {
      if (Math.abs(h.lat - p[0]) > 0.003) continue;
      const d = distance(h.lat, h.lon, p[0], p[1]);
      if (d < best) { best = d; hut = h; }
    }
    if (!hut) return;
    const last = visits.at(-1);
    if (last?.hut === hut) { last.to = i; if (best < last.d) { last.d = best; last.at = i; } }
    else visits.push({ hut, from: i, to: i, at: i, d: best });
  });
  return visits;
}

/** Legs between huts, with the track's own start and finish as the outer ends. */
export function legsOf(points, huts, m = measure(points)) {
  const visits = hutVisits(points, huts);
  const stops = [...visits];
  if (!stops.length || m.km[stops[0].from] > 0.4) stops.unshift({ hut: null, name: 'Start', from: 0, to: 0 });
  const end = points.length - 1;
  if (m.km[end] - m.km[stops.at(-1).to] > 0.4) stops.push({ hut: null, name: 'Finish', from: end, to: end });
  const legs = [];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i];
    legs.push({
      from: a.hut?.name ?? a.name, to: b.hut?.name ?? b.name,
      km: m.km[b.from] - m.km[a.to], hours: (m.moving[b.from] - m.moving[a.to]) / 3600,
      climb: m.climb[b.from] - m.climb[a.to],
    });
  }
  return { legs, visits };
}

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/\(.*?\)|\bno\.? ?\d+\b/g, ' ').replace(/\b(hut|lodge|bivvy|bivy|biv)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

const same = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }) === 0;
/** Finds a hut or road end from what someone typed, with or without "Hut", or by a name it used to have here. */
export function findPlace(text, places) {
  const want = plain(text || '');
  // Two map names can differ by a capital alone, so the very same words come first.
  const exact = (p) => p.name === text.trim() || p.aka?.includes(text.trim());
  return want ? places.find(exact) ?? places.find((p) => same(p.name, text.trim())) ?? places.find((p) => plain(p.name) === want) ?? places.find((p) => p.aka?.some((a) => plain(a) === want)) ?? null : null;
}

/** Same key in both directions would be wrong uphill and down, so keys are one-way. */
export const legKey = (a, b) => `${plain(a)}|${plain(b)}`;

export function planTotals(plan) {
  const days = plan.days.map((d) => d.legs.reduce((s, l) => s + (+l.hours || 0), 0));
  return { days, total: days.reduce((a, b) => a + b, 0) };
}

export function planHuts(plan, huts) {
  const seen = new Map();
  plan.days.forEach((d, i) => d.legs.forEach((l) => [l.from, l.to].forEach((n) => {
    const h = findPlace(n, huts);
    if (h && !seen.has(h.id)) seen.set(h.id, { hut: h, day: i });
  })));
  return [...seen.values()];
}

const onWay = new WeakMap(); // a way -> the huts beside it, as the same ways are asked about each time the plans are listed
/** The huts beside a way along the tracks, in walking order. The line is looked at between its points too, as they can be far apart. */
function hutsOnWay(way, huts) {
  if (!onWay.has(way)) {
    const met = huts.flatMap((hut) => {
      for (const [n, { points }] of way.parts.entries()) {
        const on = nearestOn(points, hut.lat, hut.lon);
        if (on.m < NEAR_HUT) return [{ hut, n, at: on.i + on.f }];
      }
      return [];
    });
    onWay.set(way, met.sort((a, b) => a.n - b.n || a.at - b.at).map((x) => x.hut));
  }
  return onWay.get(way);
}
/** Every hut a plan stops at or goes past, once each, in walking order. legs: from planLegs. A leg with no known track gives only the huts at its ends. */
export function hutsPassed(legs, huts) {
  const known = new Set(huts), out = new Set();
  for (const { from, to, way } of legs) for (const h of [from, ...(way ? hutsOnWay(way, huts) : []).filter((x) => x !== to), to]) if (known.has(h)) out.add(h);
  return [...out];
}
/** Hut names in one line. "Hut" is left off when there are several, to keep a long list short. */
export const hutLine = (huts) => (huts.length === 1 ? huts[0].name : huts.map((h) => h.name.replace(/ Hut$/, '')).join(', '));
