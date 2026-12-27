// The photos of a tramp, in the flight along it and in its video.
import { distance } from '../geo.js';

export const HOLD = 3.4; // seconds a photo stays up in the flight
/** Seconds the flight along a tramp lasts, with time to see its photos. */
export const flySecs = (km, photos = 0) => Math.min(150, Math.max(30, km * 3, photos * HOLD * 1.3));

/** Where along a tramp each photo was taken, from 0 to 1, by the time on it: [{ p, at }], first to last. */
export function along(points, km, photos) {
  const timed = points.map((p, i) => [p[3], km[i]]).filter((x) => x[0] != null), end = km.at(-1);
  if (timed.length < 2 || !end) return [];
  return photos.filter((p) => p.t).map((p) => {
    let i = 0;
    while (i < timed.length - 2 && timed[i + 1][0] <= p.t) i++;
    const [a, b] = [timed[i], timed[i + 1]], f = Math.min(1, Math.max(0, (p.t - a[0]) / (b[0] - a[0] || 1)));
    return { p, at: (a[1] + (b[1] - a[1]) * f) / end };
  }).sort((a, b) => a.at - b.at || a.p.t - b.p.t);
}

/** The same for photos someone picked that were not taken during the tramp: beside the track where they were taken, or at the end if that is not known. */
export function beside(points, km, photos, near = 500) {
  const end = km.at(-1) || 1;
  return photos.map((p) => {
    let best = near, at = 1;
    if (p.lat !== null) points.forEach((q, i) => { const m = distance(p.lat, p.lon, q[0], q[1]); if (m < best) { best = m; at = km[i] / end; } });
    return { p, at };
  });
}

/** At most n of a list, spread evenly through it, always with the one that `must` picks. */
export function some(list, n, must = () => false) {
  if (list.length <= n) return list;
  const on = new Set(Array.from({ length: n }, (_, i) => Math.round(i * (list.length - 1) / Math.max(1, n - 1)))), k = list.findIndex(must);
  if (k >= 0 && !on.has(k)) { on.delete([...on].reduce((a, b) => (Math.abs(b - k) < Math.abs(a - k) ? b : a))); on.add(k); }
  return list.filter((_, i) => on.has(i));
}

/** When each photo goes up in a flight of `secs`: as near as can be to where it was taken, one at a time, and all of them before the end. */
export function timetable(list, secs, hold = HOLD) {
  const out = some(list, Math.floor(secs / hold)).map((x) => ({ ...x, from: x.at * secs }));
  out.forEach((x, i) => { if (i) x.from = Math.max(x.from, out[i - 1].from + hold); });
  for (let i = out.length - 1; i >= 0; i--) out[i].from = Math.min(out[i].from, (i === out.length - 1 ? secs : out[i + 1].from) - hold);
  return out;
}
