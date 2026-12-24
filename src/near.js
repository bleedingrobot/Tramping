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

/** Gathers points that would sit on top of each other. items: [{x, y, ...}], first come first placed. */
export function gather(items, gap) {
  const groups = [];
  for (const p of items) {
    const g = groups.find((o) => Math.abs(o.x - p.x) < gap && Math.abs(o.y - p.y) < gap);
    if (g) g.items.push(p); else groups.push({ x: p.x, y: p.y, items: [p] });
  }
  return groups;
}
