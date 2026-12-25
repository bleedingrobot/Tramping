// What to call the place in the middle of the map where there is no hut area to name it after.
// The names are the official register's settlements, lakes and coast, baked by scripts/daywalks.py.
import { distance } from './geo.js';

// How far each kind of place reaches, in km. The one that is closest for its size gives the name.
const REACH = { city: 4, town: 3, small: 2.5, village: 2, suburb: 1.6, locality: 2.5, lake: 1.6, bay: 1, beach: 1, island: 1.5, falls: 0.4 };
// How far away each kind of town is still what people would say they are near.
const DRAW = { city: 2.2, town: 1.2, small: 0.7 };
const FAR = 3; // times its reach: further off than that, a place is only somewhere near
const TOWNS_ONLY = 30000, TOO_WIDE = 120000; // metres of land in view

function nearest(names, sizes, lat, lon) {
  let best = null, score = Infinity;
  const rough = Math.cos(lat * Math.PI / 180);
  for (const kind of Object.keys(sizes)) for (const p of names[kind] ?? []) {
    const s = Math.hypot(p[1] - lat, (p[2] - lon) * rough) * 111.2 / sizes[kind];
    if (s < score) { score = s; best = p; }
  }
  return best && { name: best[0], score, m: distance(lat, lon, best[1], best[2]) };
}

/**
 * { name, near } for a place, where near is the closest town, or '' if that is the name already. wide is how many metres of land
 * the map shows: further out it is named after a town, and null means there is too much in view for one name.
 */
export function placeAt(names, lat, lon, wide = 0) {
  if (!names || wide > TOO_WIDE) return null;
  const town = nearest(names, DRAW, lat, lon), here = wide > TOWNS_ONLY ? town : nearest(names, REACH, lat, lon);
  if (!here) return null;
  const off = wide > TOWNS_ONLY ? here.m > 10000 : here.score > FAR;
  return { name: off ? `Near ${here.name}` : here.name, near: town && town.name !== here.name && town.m < 90000 ? town.name : '' };
}
/** The same in one line. */
export const placeWords = (p) => (p ? [p.name, p.near && `near ${p.near}`].filter(Boolean).join(', ') : '');

/** The middle of the land that a recording covers. */
export function middleOfTrack(points) {
  let s = Infinity, n = -Infinity, w = Infinity, e = -Infinity;
  for (const p of points) { s = Math.min(s, p[0]); n = Math.max(n, p[0]); w = Math.min(w, p[1]); e = Math.max(e, p[1]); }
  return { lat: (s + n) / 2, lon: (w + e) / 2 };
}
