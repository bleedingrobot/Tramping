// The height grid behind each range, shared by the 3D map and the drawings made from it.
import { grab } from './early.js';
import { toWorld } from './geo.js';

let last = { id: null, job: null };

/** { data, w, h }: metres above the sea, row by row from the north-west. Only the newest range is kept. */
export function loadHeights(id) {
  if (last.id !== id) {
    const job = readHeights(`${import.meta.env.BASE_URL}terrain/${id}-height.png`);
    last = { id, job };
    job.catch(() => { if (last.job === job) last = { id: null, job: null }; });
  }
  return last.job;
}

/** The heights in a picture made by scripts/bake_terrain.py. */
export async function readHeights(url, Kind = Float32Array) {
  const res = await grab(url);
  if (!res.ok) throw new Error('Terrain did not load');
  const img = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, img.width, img.height).data;
  const out = new Kind(img.width * img.height);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4] * 256 + d[i * 4 + 1];
  return { data: out, w: img.width, h: img.height };
}

/** Metres above the sea at a place, or null when it is off the area's map. */
export function heightIn({ data, w, h }, region, lat, lon) {
  const { x, z } = toWorld(region, lat, lon), u = (x / region.sx + 0.5) * (w - 1), v = (z / region.sz + 0.5) * (h - 1);
  if (u < 0 || v < 0 || u > w - 1 || v > h - 1) return null;
  const c = Math.min(w - 2, u | 0), r = Math.min(h - 2, v | 0), a = u - c, b = v - r, i = r * w + c;
  return (data[i] * (1 - a) + data[i + 1] * a) * (1 - b) + (data[i + w] * (1 - a) + data[i + w + 1] * a) * b;
}
