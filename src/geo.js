import regions from './data/regions.json' with { type: 'json' };

// Each range is a Web Mercator crop at zoom 12. World units are metres, with x
// east, z south and the origin at the centre of the crop.
const WORLD = 256 * 4096;
const EARTH = 40075016.686;

export const REGIONS = regions.map((r) => {
  const mpp = EARTH * Math.cos(r.lat * Math.PI / 180) / WORLD;
  return { ...r, mpp, sx: r.w * mpp, sz: r.h * mpp };
});
export const regionById = (id) => REGIONS.find((r) => r.id === id);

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

function inside(region, lat, lon) {
  const { px, py } = toPixel(region, lat, lon);
  return px >= 0 && py >= 0 && px <= region.w && py <= region.h;
}

/** The range's edges as [north, south, east, west]. */
export function boxOf(r) {
  const lat = (py) => Math.atan(Math.sinh(Math.PI * (1 - 2 * (r.y0 + py) / WORLD))) * 180 / Math.PI, lon = (px) => (r.x0 + px) / WORLD * 360 - 180;
  return [lat(0), lat(r.h), lon(r.w), lon(0)].map((x) => +x.toFixed(4));
}

/** The range that holds most of a track, or null if it is somewhere else. */
export function regionOf(points) {
  let best = null, most = points.length * 0.5;
  for (const r of REGIONS) {
    const n = points.reduce((k, p) => k + inside(r, p[0], p[1]), 0);
    if (n > most) { best = r.id; most = n; }
  }
  return best;
}

/** Great-circle distance in metres. */
export function distance(aLat, aLon, bLat, bLon) {
  const r = Math.PI / 180;
  const h = Math.sin((bLat - aLat) * r / 2) ** 2
    + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin((bLon - aLon) * r / 2) ** 2;
  return 12742017.6 * Math.asin(Math.min(1, Math.sqrt(h)));
}
