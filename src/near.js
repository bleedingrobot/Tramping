// What a point on the ground is close to, and where a photo was probably taken.
import { distance, onMap, REGIONS } from './geo.js';

export const nearestHut = (huts, lat, lon) => huts.reduce((best, hut) => {
  const m = distance(lat, lon, hut.lat, hut.lon);
  return !best || m < best.m ? { hut, m } : best;
}, null);

/** Whether a point is within `reach` metres of any line. lines: [[ [lat, lon], ... ], ...] */
export function nearLines(lines, reach) {
  const LAT = 0.01, LON = 0.014, cells = new Map(), M = 111320; // cells about 1.1 km across, so reach must be under that
  const cell = (a, b) => `${a},${b}`;
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const p = line[i - 1], q = line[i];
    for (let a = Math.floor(Math.min(p[0], q[0]) / LAT); a <= Math.floor(Math.max(p[0], q[0]) / LAT); a++) {
      for (let b = Math.floor(Math.min(p[1], q[1]) / LON); b <= Math.floor(Math.max(p[1], q[1]) / LON); b++) {
        const k = cell(a, b);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(p, q);
      }
    }
  }
  return (lat, lon) => {
    const wide = Math.cos(lat * Math.PI / 180) * M, a = Math.floor(lat / LAT), b = Math.floor(lon / LON);
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) {
      const list = cells.get(cell(i, j)) ?? [];
      for (let k = 0; k < list.length; k += 2) {
        const px = (list[k][1] - lon) * wide, py = (list[k][0] - lat) * M, dx = (list[k + 1][1] - list[k][1]) * wide, dy = (list[k + 1][0] - list[k][0]) * M;
        const f = Math.min(1, Math.max(0, -(px * dx + py * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(px + dx * f, py + dy * f) <= reach) return true;
      }
    }
    return false;
  };
}

/** Where a recorded tramp was at a time, or null if it has no point within 20 minutes of it. */
export function placeAt(tramps, t) {
  if (!t) return null;
  for (const { points } of tramps) {
    if (points[0][3] == null || t < points[0][3] - 1200 || t > points.at(-1)[3] + 1200) continue;
    let k = 0;
    while (k < points.length - 1 && points[k + 1][3] <= t) k++;
    const a = points[k], b = points[k + 1] ?? a, f = Math.min(1, Math.max(0, (t - a[3]) / (b[3] - a[3] || 1)));
    if (Math.min(Math.abs(t - a[3]), Math.abs(b[3] - t)) > 1200) continue;
    return { lat: a[0] + (b[0] - a[0]) * f, lon: a[1] + (b[1] - a[1]) * f };
  }
  return null;
}

const HUT = 500, TRACK = 300, STRAY = 2000; // metres: near a hut, near a track, and the furthest a photo can be from where its tramp was recorded at the time
/**
 * Sorts out which photos were taken tramping. check({ t, lat, lon }) gives the place of one taken near a hut or track of any hut area, or while a
 * recorded tramp was under way, and null for the rest. linesOf(area) promises an area's lines, and is asked once, when a photo first turns up there.
 * missed holds the areas whose lines did not load, where a photo may have been passed over.
 */
export function trampFinder({ huts, tramps, linesOf }) {
  const areas = new Map(), missed = new Set();
  const tracks = (id) => {
    if (!areas.has(id)) areas.set(id, linesOf(id).then((lines) => nearLines(lines, TRACK), () => null));
    return areas.get(id);
  };
  async function check({ t, lat, lon }) {
    const then = placeAt(tramps, t);
    if (lat == null) return then;
    if (then && distance(lat, lon, then.lat, then.lon) < STRAY) return { lat, lon };
    const here = REGIONS.filter((r) => onMap(r.id, lat, lon)).map((r) => r.id);
    if (!here.length) return null;
    if (nearestHut(huts, lat, lon).m < HUT) return { lat, lon };
    const near = await Promise.all(here.map(tracks));
    if (near.some((close) => close?.(lat, lon))) return { lat, lon };
    here.forEach((id, i) => { if (!near[i]) missed.add(id); });
    return null;
  }
  return { check, missed };
}

const NZ_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' });
const SOON = 3 * 3600; // seconds: how close in time a photo with a place has to be for one without to go beside it
/**
 * Where photos with no place may have been taken, going by the date: on the day of a recorded tramp, within three hours of a photo that was near a
 * hut or track, or on the day of a hut visit in the record. Returns a function of the time that gives { lat, lon }, or null. A guess, to be looked at.
 * placed: [{ t, lat, lon }]. visits: the record's, by hut id.
 */
export function dayFinder({ tramps, placed, visits, huts }) {
  const days = new Map(), stays = new Map(), near = placed.filter((p) => p.t).sort((a, b) => a.t - b.t);
  for (const { points } of tramps) {
    if (points[0][3] == null) continue;
    let k = -1;
    for (const day of new Set(points.map((p) => (Math.floor(p[3] / 1800) === k ? '' : (k = Math.floor(p[3] / 1800), NZ_DAY.format(p[3] * 1000)))))) if (day) days.set(day, [...(days.get(day) ?? []), points]);
  }
  for (const h of huts) for (const v of [visits[h.id], ...(visits[h.id]?.again ?? [])]) if (v?.date && !stays.has(v.date)) stays.set(v.date, h);
  return (t) => {
    if (!t) return null;
    const day = NZ_DAY.format(t * 1000);
    let best = null, gap = Infinity;
    const look = (at, lat, lon) => { const d = Math.abs(at - t); if (d < gap) { gap = d; best = { lat, lon }; } };
    for (const points of days.get(day) ?? []) for (const p of points) look(p[3], p[0], p[1]);
    if (!best) {
      let a = 0, b = near.length; // the first one after t
      while (a < b) { const m = (a + b) >> 1; if (near[m].t < t) a = m + 1; else b = m; }
      for (const p of [near[a - 1], near[a]]) if (p && Math.abs(p.t - t) <= SOON) look(p.t, p.lat, p.lon);
    }
    const hut = !best && stays.get(day);
    return hut ? { lat: hut.lat, lon: hut.lon } : best;
  };
}

/** Gathers points that would sit on top of each other. items: [{x, y, ...}], first come first placed. */
export function gather(items, gap) {
  const groups = [];
  for (const p of items) {
    const g = groups.find((o) => Math.abs(o.x - p.x) < gap && Math.abs(o.y - p.y) < gap);
    if (g) g.items.push(p); else groups.push({ x: p.x, y: p.y, items: [p] });
  }
  return groups;
}
