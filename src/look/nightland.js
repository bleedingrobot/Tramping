// The land around a hut as a wide picture that can be lit again for any moon: which way each patch of ground faces, how far off it is and its colour.
import beyond from '../data/beyond.json' with { type: 'json' };
import { toWorld } from '../geo.js';
import { readHeights } from '../heights.js';

export const LAND = { w: 2880, h: 640, low: -36, high: 44 }; // eight columns to a degree right round, and the heights in degrees it covers
const START = 60, FAR = 90000, STEP = 1.008, EYE = 6; // metres; each look out goes 0.8% further than the last
const DROP = 0.87 / 12742000; // the earth's curve, less the bend of the light
const DEG = 180 / Math.PI;
const breathe = () => new Promise((ok) => setTimeout(ok));

let country = null; // heights of the whole country, coarse, for the land past the edge of an area
const wide = () => { country ??= readHeights(`${import.meta.env.BASE_URL}terrain/nz/height.png`, Uint16Array).catch(() => { country = null; return null; }); return country; };

async function colours(id) {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}terrain/${id}-plain.webp`);
    if (!r.ok) return null;
    const img = await createImageBitmap(await r.blob()), c = document.createElement('canvas'), w = c.width = Math.min(1024, img.width), h = c.height = Math.round(img.height * w / img.width);
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, w, h); img.close();
    return { w, h, data: cx.getImageData(0, 0, w, h).data };
  } catch { return null; }
}

/** { face, tint, crest, ridge(az), w, h }: two pictures as RGBA bytes, and the height of the skyline in degrees for each column. */
export async function landFrom(hut, region, grid, still = () => true) {
  const [far, paint] = await Promise.all([wide(), colours(region.id)]), { w: W, h: H, low, high } = LAND, { data, w, h } = grid;
  const s4 = region.mpp * 4, ox = (beyond.x0 * 4 - region.x0 - region.w / 2) * region.mpp, oz = (beyond.y0 * 4 - region.y0 - region.h / 2) * region.mpp;
  const read = (d, n, m, u, v) => { const c = u | 0, r = v | 0, a = u - c, b = v - r, i = r * n + c; return (d[i] * (1 - a) + d[i + 1] * a) * (1 - b) + (d[i + n] * (1 - a) + d[i + n + 1] * a) * b; };
  const inside = (x, z) => Math.abs(x) < region.sx / 2 - 60 && Math.abs(z) < region.sz / 2 - 60;
  const at = (x, z) => {
    if (inside(x, z)) return read(data, w, h, (x / region.sx + 0.5) * (w - 1), (z / region.sz + 0.5) * (h - 1));
    if (!far) return null;
    const u = (x - ox) / s4 / 4, v = (z - oz) / s4 / 4;
    return u < 0 || v < 0 || u >= far.w - 1 || v >= far.h - 1 ? 0 : read(far.data, far.w, far.h, u, v);
  };
  const o = toWorld(region, hut.lat, hut.lon), eye = (at(o.x, o.z) ?? hut.alt) + EYE, cell = region.sx / (w - 1);
  const near = 90, dab = (x, z, c) => {
    const u = Math.min(paint.w - 1.01, Math.max(0, (x / region.sx + 0.5) * paint.w - 0.5)), v = Math.min(paint.h - 1.01, Math.max(0, (z / region.sz + 0.5) * paint.h - 0.5)), a = u | 0, b = v | 0, f = u - a, g = v - b, i = (b * paint.w + a) * 4 + c, n = paint.w * 4, d = paint.data;
    return (d[i] * (1 - f) + d[i + 4] * f) * (1 - g) + (d[i + n] * (1 - f) + d[i + n + 4] * f) * g;
  };
  const face = new Uint8Array(W * H * 4), tint = new Uint8Array(W * H * 4), crest = new Float32Array(W).fill(low), per = H / (high - low);
  let rest = performance.now();
  for (let k = 0; k < W; k++) {
    const a = (k + 0.5) / W * 2 * Math.PI, sin = Math.sin(a), cos = Math.cos(a);
    let top = -9, row = 0;
    for (let d = START; d < FAR; d *= STEP) {
      const x = o.x + sin * d, z = o.z - cos * d, up = at(x, z);
      if (up === null) break;
      const s = (up - eye) / d - d * DROP;
      if (s <= top) continue;
      top = s;
      const deg = Math.atan(s) * DEG, end = Math.min(H, Math.ceil((deg - low) * per));
      crest[k] = deg;
      if (end <= row) continue;
      const g = Math.max(cell, d * 0.004), n0 = at(x - g, z), n1 = at(x + g, z), n2 = at(x, z - g), n3 = at(x, z + g);
      const east = -((n1 ?? up) - (n0 ?? up)) / (2 * g), north = ((n3 ?? up) - (n2 ?? up)) / (2 * g), len = Math.hypot(east, north, 1);
      let red = 74, green = 92, blue = 70;
      if (up < 0.5) { red = 26; green = 44; blue = 58; } else if (paint && inside(x, z)) {
        // Close up, one dot of the picture would cover half the hill, so blend over a wider patch there.
        [red, green, blue] = [0, 1, 2].map((c) => (dab(x, z, c) * 2 + dab(x - near, z - near, c) + dab(x + near, z - near, c) + dab(x - near, z + near, c) + dab(x + near, z + near, c)) / 6);
      }
      const e = east / len * 127 + 128, n = north / len * 127 + 128, off = Math.min(255, Math.log(d / START) / Math.log(FAR / START) * 255);
      for (; row < end; row++) {
        const i = (row * W + k) * 4;
        face[i] = e; face[i + 1] = n; face[i + 2] = off; face[i + 3] = 255;
        tint[i] = red; tint[i + 1] = green; tint[i + 2] = blue; tint[i + 3] = 255;
      }
    }
    // Above the skyline keep the colour of its edge, so that nothing darker bleeds into it.
    for (let r = Math.max(1, row); r < Math.min(H, row + 6); r++) for (let i = (r * W + k) * 4, j = 0; j < 4; j++) { face[i + j] = face[i + j - W * 4]; tint[i + j] = tint[i + j - W * 4]; }
    if (performance.now() - rest > 14) { await breathe(); if (!still()) return null; rest = performance.now(); }
  }
  // The ground is only as sharp as the grid, so take the finest teeth off the skyline.
  const smooth = crest.map((v, k) => (crest[(k + W - 2) % W] + 2 * crest[(k + W - 1) % W] + 3 * v + 2 * crest[(k + 1) % W] + crest[(k + 2) % W]) / 9);
  const ridge = (az) => { const u = ((az % 360 + 360) % 360) / 360 * W - 0.5, k = Math.floor(u), f = u - k; return smooth[(k + W) % W] * (1 - f) + smooth[(k + 1) % W] * f; };
  return { face, tint, crest: smooth, ridge, w: W, h: H };
}
