import regions from './data/regions.json' with { type: 'json' };
import gaps from './data/gaps.json' with { type: 'json' };
import huts from './data/huts.json' with { type: 'json' };

// Each area is a Web Mercator crop at zoom 12, and neighbours overlap. World units are metres, with x
// east, z south and the origin at the centre of the crop.
const WORLD = 256 * 4096;
const EARTH = 40075016.686;

const sized = (r) => {
  const mpp = EARTH * Math.cos(r.lat * Math.PI / 180) / WORLD;
  return { ...r, mpp, sx: r.w * mpp, sz: r.h * mpp };
};
/** The hut areas. */
export const REGIONS = regions.map(sized);
/** The land that lies in no hut area, in sheets that the maps show in the same way. They have no huts, so nothing else counts them as areas. */
export const GAPS = gaps.map(sized);
/** Everything there is a close map of. */
export const MAPS = [...REGIONS, ...GAPS];
export const isGap = (id) => GAPS.some((r) => r.id === id);
export const regionById = (id) => MAPS.find((r) => r.id === id);
/** The hut area with the hut nearest a place. */
export const nearestArea = (lat, lon) => huts.reduce((a, h) => { const m = distance(lat, lon, h.lat, h.lon); return m < a.m ? { m, id: h.region } : a; }, { m: Infinity }).id;
/** The place in the middle of a map. */
export const middleOf = (r) => ({ lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * (r.y0 + r.h / 2) / WORLD))) * 180 / Math.PI, lon: (r.x0 + r.w / 2) / WORLD * 360 - 180 });

function toPixel(region, lat, lon) {
  const s = Math.sin(lat * Math.PI / 180);
  return {
    px: (lon + 180) / 360 * WORLD - region.x0,
    py: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD - region.y0,
  };
}

export function toWorld(region, lat, lon) {
  const { px, py } = toPixel(region, lat, lon);
  return { x: (px - region.w / 2) * region.mpp, z: (py - region.h / 2) * region.mpp };
}

/** The place at a point of an area's map, the other way round from toWorld. */
export const fromWorld = (region, x, z) => ({ lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * (z / region.mpp + region.y0 + region.h / 2) / WORLD))) * 180 / Math.PI, lon: (x / region.mpp + region.x0 + region.w / 2) / WORLD * 360 - 180 });

function inside(region, lat, lon) {
  const { px, py } = toPixel(region, lat, lon);
  return px >= 0 && py >= 0 && px <= region.w && py <= region.h;
}

/** Whether a place is on an area's map. */
export const onMap = (id, lat, lon) => inside(regionById(id), lat, lon);

/** The area that holds most of a track, or null if it is somewhere else. Where maps overlap, the one whose huts are nearest. */
export function regionOf(points) {
  const every = Math.max(1, Math.floor(points.length / 400)), some = points.filter((_, i) => i % every === 0);
  const held = REGIONS.map((r) => ({ id: r.id, n: some.reduce((k, p) => k + inside(r, p[0], p[1]), 0) })).filter((r) => r.n > some.length * 0.5);
  if (held.length < 2) return held[0]?.id ?? null;
  const most = Math.max(...held.map((r) => r.n)), near = new Map(held.filter((r) => r.n >= most * 0.95).map((r) => [r.id, 0])), few = Math.max(1, Math.floor(some.length / 20));
  const mine = huts.filter((h) => near.has(h.region));
  for (let i = 0; i < some.length; i += few) {
    let best = null, m = Infinity;
    for (const h of mine) { const d = distance(some[i][0], some[i][1], h.lat, h.lon); if (d < m) { m = d; best = h.region; } }
    near.set(best, near.get(best) + 1);
  }
  return [...near].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** Whether any of a track is on an area's map. */
export function crosses(id, points) {
  const region = regionById(id), every = Math.max(1, Math.floor(points.length / 40));
  return points.some((p, i) => i % every === 0 && inside(region, p[0], p[1]));
}

/** The hut area that holds a track or, where there is none, the map sheet that holds most of it. Null if it is off every map. */
export function sheetOf(points) {
  const area = regionOf(points);
  if (area) return area;
  const every = Math.max(1, Math.floor(points.length / 400)), some = points.filter((_, i) => i % every === 0);
  const best = GAPS.map((r) => ({ r, n: some.filter((p) => inside(r, p[0], p[1])).length })).reduce((a, b) => (b.n > a.n || (b.n === a.n && b.n && edge(b.r, some[0]) > edge(a.r, some[0])) ? b : a));
  return best.n > some.length * 0.5 ? best.r.id : null;
}
/** How many pixels inside a map a place is, so that of two sheets the one with more land around it is used. */
function edge(region, [lat, lon]) {
  const { px, py } = toPixel(region, lat, lon);
  return Math.min(px, py, region.w - px, region.h - py);
}

/** Great-circle distance in metres. */
export function distance(aLat, aLon, bLat, bLon) {
  const r = Math.PI / 180;
  const h = Math.sin((bLat - aLat) * r / 2) ** 2
    + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin((bLon - aLon) * r / 2) ** 2;
  return 12742017.6 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Metres inside an area's edge, or below nothing for metres outside it. */
export function roomIn(region, { lat, lon }) {
  const { px, py } = toPixel(region, lat, lon), x = Math.max(-px, px - region.w), y = Math.max(-py, py - region.h);
  return -(x < 0 && y < 0 ? Math.max(x, y) : Math.hypot(Math.max(0, x), Math.max(0, y))) * region.mpp;
}

/**
 * The area to go on into when the view is leaving `here`, or null. `room(area)` is how many metres inside its edge the view is, below nothing
 * when outside. Between areas it is the nearest one. One that has just `failed` to load is not swapped for one further off, only for one that holds the view too.
 */
export function nextArea(areas, here, room, failed = () => false) {
  const best = areas.filter((a) => a.id !== here).sort((a, b) => room(b) - room(a)).find((a, i) => (i === 0 || room(a) > 0) && !failed(a.id));
  return best && room(best) > room(areas.find((a) => a.id === here)) + (room(best) > 0 ? 4000 : 15000) ? best : null;
}
