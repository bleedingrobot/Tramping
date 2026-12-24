// The view from a hut's door: every ridge around it, worked out from the height grid and drawn in dawn colours.
import { toWorld } from '../geo.js';

const EDGES = [150, 330, 700, 1800, 3500, 6000, 9500, 14000, 21000, 60000]; // metres: one layer of colour between each pair
export const COLOURS = ['#0f1f18', '#132a21', '#17342a', '#1f463a', '#33604f', '#527c6b', '#7d9b85', '#adb596', '#d8c497'];
const STEP = 1.007, N = 1440; // each look out goes 0.7% further than the last, four directions to the degree
const EYE = 6; // metres up, to see over the grid's rounding
const DROP = 0.87 / 12742000; // the earth's curve, less the bend of the light
const DEG = 180 / Math.PI;
const PER_DEG = 4, STRETCH = 3.4; // pixels to a degree across, and how much taller that is drawn

/** Everything seen from `hut`, out of a list of huts and peaks. Bearings run clockwise from north, angles are degrees above level. */
export function survey(hut, region, grid, huts) {
  const { data, w, h } = grid;
  const at = (x, z) => {
    const u = (x / region.sx + 0.5) * (w - 1), v = (z / region.sz + 0.5) * (h - 1);
    if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) return null;
    const c = u | 0, r = v | 0, fu = u - c, fv = v - r, i = r * w + c;
    return (data[i] * (1 - fu) + data[i + 1] * fu) * (1 - fv) + (data[i + w] * (1 - fu) + data[i + w + 1] * fu) * fv;
  };
  const o = toWorld(region, hut.lat, hut.lon), eye = (at(o.x, o.z) ?? hut.alt) + EYE;
  const slope = (up, d) => (up - eye) / d - d * DROP;
  const onMap = (x) => { const p = toWorld(region, x.lat, x.lon); return Math.abs(p.x) < region.sx / 2 && Math.abs(p.z) < region.sz / 2; };
  const others = huts.filter((x) => x.id !== hut.id && onMap(x)).map((x) => {
    const p = toWorld(region, x.lat, x.lon), dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
    const bearing = (Math.atan2(dx, -dz) * DEG + 360) % 360;
    return { hut: x, d, bearing, k: Math.round(bearing / 360 * N) % N, s: slope((at(p.x, p.z) ?? x.alt) + (x.peak ? 20 : 4), d), seen: d > (x.peak ? 400 : 800) };
  });
  const layers = EDGES.slice(1).map(() => new Float32Array(N).fill(-90));
  const far = new Float32Array(N); // how far off the skyline is
  for (let k = 0; k < N; k++) {
    const a = k / N * 2 * Math.PI, sin = Math.sin(a), cos = Math.cos(a), here = others.filter((x) => x.k === k);
    let top = -9, band = 0;
    for (let d = EDGES[0]; d < EDGES.at(-1); d *= STEP) {
      while (d >= EDGES[band + 1]) band++;
      const up = at(o.x + sin * d, o.z - cos * d);
      if (up === null) break;
      const s = slope(up, d), deg = Math.atan(s) * DEG;
      if (deg > layers[band][k]) layers[band][k] = deg;
      if (s > top) { top = s; far[k] = d; }
      for (const x of here) if (d < x.d * 0.97 && s > x.s) x.seen = false;
    }
  }
  // Close ground is only as sharp as the grid, so round its corners off.
  const cell = region.sx / (w - 1);
  layers.forEach((l, i) => {
    const r = Math.round(cell / EDGES[i] * DEG / 360 * N / 2);
    if (r < 1) return;
    const was = l.slice();
    for (let k = 0; k < N; k++) { let sum = 0; for (let j = -r; j <= r; j++) sum += was[(k + j + N) % N]; l[k] = sum / (2 * r + 1); }
  });
  const seen = others.filter((x) => x.seen).map((x) => ({ ...x, angle: Math.atan(x.s) * DEG }));
  return { layers, seen, best: outlook(far, seen) };
}

/** The bearing with the longest views and the most huts across a quarter turn. */
function outlook(far, seen) {
  let best = 0, most = -1;
  for (let c = 0; c < N; c += 8) {
    let sum = 0;
    for (let j = -N / 8; j < N / 8; j += 4) sum += Math.min(20000, far[(c + j + N) % N]);
    sum /= N / 16;
    sum += 2500 * seen.filter((x) => Math.abs((x.k - c + 1.5 * N) % N - N / 2) < N / 9).length;
    if (sum > most) { most = sum; best = c / N * 360; }
  }
  return best;
}

function paint(cx, W, H, layers, start, y) {
  const sky = cx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, '#5f97a0'); sky.addColorStop(0.6, '#f0d9a6'); sky.addColorStop(1, '#f7b27a');
  cx.fillStyle = sky; cx.fillRect(0, 0, W, H);
  // Past the edge of the terrain there is only lowland or sea, lost in the haze.
  cx.fillStyle = '#e2cfa3'; cx.fillRect(0, y(-1), W, H);
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    cx.beginPath();
    for (let j = 0; j <= N; j++) cx.lineTo(j / N * W, Math.min(H + 9, y(l[(start + j) % N])));
    cx.strokeStyle = 'rgba(255,226,160,.45)'; cx.lineWidth = 1; cx.stroke();
    cx.lineTo(W, H + 9); cx.lineTo(0, H + 9);
    cx.fillStyle = COLOURS[i]; cx.fill();
  }
}

const POINTS = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'];

/** Where things sit on a strip drawn 1440 by 250. */
function layout({ layers, best }) {
  const peak = Math.max(...layers.map((l) => Math.max(...l)));
  const skyline = Float32Array.from({ length: N }, (_, k) => Math.max(...layers.map((l) => l[k]))).sort();
  const level = 132 + 70 * Math.min(1, Math.max(0, skyline[N >> 2] - 2) / 6); // hills on every side, so look up more
  const tall = Math.min(PER_DEG * STRETCH, (level - 30) / Math.max(peak, 0.1)), start = Math.round(((best + 180) % 360) / 360 * N) % N;
  return { start, y: (deg) => level - deg * tall, x: (bearing) => ((bearing - start / N * 360 + 720) % 360) * PER_DEG };
}

/** The whole view as one wide picture, `scale` times 1440 by 250, with the best of it in the middle. */
export function panorama(hut, region, grid, huts, scale) {
  const found = survey(hut, region, grid, huts), { start, y } = layout(found), c = document.createElement('canvas'), W = 360 * PER_DEG, H = 250;
  c.width = W * scale; c.height = H * scale;
  const cx = c.getContext('2d');
  cx.scale(scale, scale);
  paint(cx, W, H, found.layers, start, y);
  return { canvas: c, seen: found.seen.length };
}

let last = null; // the page is redrawn on every small change, so keep the newest view and where it was turned to

/** Fills `box` with a strip you can drag right round the compass. Other huts in sight are buttons. */
export function drawSkyline(box, hut, region, grid, huts, isBagged) {
  if (last?.id !== hut.id) last = { id: hut.id, found: survey(hut, region, grid, huts), turn: null };
  const mine = last, { layers, seen } = mine.found, { start, x, y } = layout(mine.found), W = 360 * PER_DEG, H = 250;

  const strip = document.createElement('div');
  strip.className = 'strip'; strip.tabIndex = 0;
  strip.setAttribute('role', 'group'); strip.setAttribute('aria-label', `The view all round ${hut.name}. Scroll sideways to look round.`);
  const inner = document.createElement('div');
  inner.style.cssText = `position:relative;width:${W}px;height:${H}px`;
  const cv = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.cssText = `width:${W}px;height:${H}px`;
  const cx = cv.getContext('2d');
  cx.scale(dpr, dpr);
  paint(cx, W, H, layers, start, y);
  inner.append(cv);

  POINTS.forEach((name, i) => {
    const el = document.createElement('span');
    el.className = 'point'; el.textContent = name; el.style.left = `${x(i * 45)}px`;
    inner.append(el);
  });
  // Names step down in rows so that neighbours don't cover each other.
  const ends = [];
  for (const s of seen.sort((a, b) => x(a.bearing) - x(b.bearing))) {
    const text = `${s.hut.name} ${s.d < 9500 ? (s.d / 1000).toFixed(1) : Math.round(s.d / 1000)} km`, wide = text.length * 6.6 + 14;
    const px = x(s.bearing), left = Math.min(px, W - wide);
    let row = ends.findIndex((e) => e < left);
    if (row < 0) row = ends.length < 4 ? ends.length : -1;
    if (row < 0) continue;
    ends[row] = left + wide;
    const top = 4 + row * 24, foot = Math.max(top + 24, y(s.angle));
    const el = document.createElement('button');
    el.className = `spot${isBagged(s.hut.id) ? ' v' : ''}`; el.dataset.hut = s.hut.id;
    el.style.cssText = `left:${left}px;top:${top}px;height:${foot - top}px;--at:${px - left}px`;
    el.textContent = text;
    inner.append(el);
  }
  strip.append(inner);
  box.replaceChildren(strip);
  strip.scrollLeft = mine.turn ?? W / 2 - strip.clientWidth / 2;
  strip.addEventListener('scroll', () => { mine.turn = strip.scrollLeft; }, { passive: true });
  // A mouse can't swipe, so let it drag.
  let from = null;
  strip.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') from = { x: e.clientX, at: strip.scrollLeft, moved: false }; });
  strip.addEventListener('pointermove', (e) => {
    if (!from || !e.buttons) { from = null; return; }
    if (Math.abs(e.clientX - from.x) > 4) from.moved = true;
    strip.scrollLeft = from.at - (e.clientX - from.x);
  });
  strip.addEventListener('click', (e) => { if (from?.moved) e.stopPropagation(); from = null; }, true);
  return seen;
}
