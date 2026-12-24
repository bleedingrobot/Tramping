// Draws a way over the painted terrain, with height lines from the same height grid the 3D map uses.
import { regionById, toWorld } from './geo.js';
import { loadHeights } from './heights.js';

const INK = '#14281f', PAPER = '#f8edd3', ORANGE = '#f2622e';
const FONT = "'Barlow Condensed','Arial Narrow',sans-serif";
let last = { src: '', job: null }; // the terrain pictures are big, so only the newest is kept
function terrain(src) {
  if (last.src !== src) {
    const i = new Image();
    i.src = src;
    last = { src, job: i.decode().then(() => i) };
    last.job.catch(() => { last = { src: '', job: null }; });
  }
  return last.job;
}

/** lines: [{ points: [[lat, lon]], kind }] with kind formed, route, unofficial or straight. stops: [{ lat, lon, name, hut }]. dots: [{ lat, lon }] for photos. */
export async function drawWay(canvas, { region: id, lines, stops = [], dots = [] }) {
  await Promise.all([document.fonts.load("700 30px 'Barlow Condensed'"), document.fonts.load("600 30px 'Barlow Condensed'")]).catch(() => {});
  // u is the size everything is drawn at: larger where the map will be shown small, so its names can be read.
  const region = regionById(id), W = canvas.width, H = canvas.height, u = W / 1000 * (canvas.dataset.map === undefined && canvas.clientWidth && canvas.clientWidth < 600 ? 1.45 : 1), cx = canvas.getContext('2d');
  cx.fillStyle = '#cdd3b4'; cx.fillRect(0, 0, W, H);
  const at = (p) => { if (region) return toWorld(region, p[0], p[1]); return { x: p[1] * 84000, z: -p[0] * 111000 }; };
  const paths = lines.map((l) => ({ ...l, at: l.points.map(at) })), marks = stops.map((s) => ({ ...s, ...at([s.lat, s.lon]) }));
  const all = [...paths.flatMap((l) => l.at), ...marks];
  if (!all.length) return false;
  let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity;
  for (const p of all) { xa = Math.min(xa, p.x); xb = Math.max(xb, p.x); za = Math.min(za, p.z); zb = Math.max(zb, p.z); }
  const pad = 105 * u, k = Math.min((W - pad * 2) / Math.max(1, xb - xa), (H - pad * 2) / Math.max(1, zb - za), W / 5000); // px a metre
  const keepIn = (mid, half, size) => (half * 2 >= size ? 0 : Math.min(size / 2 - half, Math.max(half - size / 2, mid)));
  const mx = region ? keepIn((xa + xb) / 2, W / 2 / k, region.sx) : (xa + xb) / 2, mz = region ? keepIn((za + zb) / 2, H / 2 / k, region.sz) : (za + zb) / 2;
  const px = (p) => [W / 2 + (p.x - mx) * k, H / 2 + (p.z - mz) * k];
  if (region) {
    const base = `${import.meta.env.BASE_URL}terrain/${id}-dawn`, sharp = k * region.sx > region.w * 1.3 && !matchMedia('(pointer:coarse)').matches;
    try {
      const img = await terrain(`${base}${sharp ? '2' : ''}.webp`), [x, y] = px({ x: -region.sx / 2, z: -region.sz / 2 });
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(img, x, y, region.sx * k, region.sz * k);
      contours(cx, region, await loadHeights(id), (X, Y) => [(X - W / 2) / k + mx, (Y - H / 2) / k + mz], W, H, u, k);
    } catch { /* without the ground, the way itself still shows */ }
  }
  cx.lineJoin = cx.lineCap = 'round';
  const trace = (l) => { cx.beginPath(); l.at.forEach((p, i) => (i ? cx.lineTo(...px(p)) : cx.moveTo(...px(p)))); };
  for (const l of paths) { trace(l); cx.strokeStyle = PAPER; cx.lineWidth = 10 * u; cx.stroke(); }
  for (const l of paths) {
    trace(l); cx.strokeStyle = '#c93f0c'; cx.lineWidth = 5 * u;
    cx.setLineDash(l.kind === 'route' ? [15 * u, 10 * u] : l.kind === 'unofficial' || l.kind === 'straight' ? [1, 11 * u] : []);
    cx.stroke();
  }
  cx.setLineDash([]);
  for (const d of dots) { cx.beginPath(); cx.arc(...px(at([d.lat, d.lon])), 7 * u, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.strokeStyle = INK; cx.lineWidth = 3 * u; cx.stroke(); }
  const size = 31 * u, boxes = [];
  for (const m of marks) { const [x, y] = px(m); boxes.push([x - 20 * u, y - 20 * u, x + 20 * u, y + 20 * u]); }
  for (const m of marks) {
    const [x, y] = px(m);
    if (m.hut) house(cx, x, y, 1.05 * u); else { cx.beginPath(); cx.arc(x, y, 10 * u, 0, 7); cx.fillStyle = PAPER; cx.fill(); cx.strokeStyle = INK; cx.lineWidth = 5 * u; cx.stroke(); }
    cx.font = `700 ${size}px ${FONT}`;
    const w = cx.measureText(m.name).width, g = 27 * u;
    const spots = [[x + g, y + size * 0.33], [x - g - w, y + size * 0.33], [x - w / 2, y - g], [x - w / 2, y + g + size * 0.7]].map(([l, b]) => ({ l, b, box: [l - 6 * u, b - size * 0.85, l + w + 6 * u, b + size * 0.28] }));
    const ok = ({ box }) => box[0] > 4 && box[2] < W - 4 && box[1] > 4 && box[3] < H - 4 && !boxes.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]);
    const to = spots.find(ok);
    if (!to) continue; // its name is in the words beside the map
    boxes.push(to.box);
    cx.textAlign = 'left'; cx.strokeStyle = PAPER; cx.lineWidth = 8 * u; cx.strokeText(m.name, to.l, to.b); cx.fillStyle = INK; cx.fillText(m.name, to.l, to.b);
  }
  const km = [0.5, 1, 2, 5, 10, 20, 50].find((n) => n * 1000 * k > 90 * u) ?? 50, bar = km * 1000 * k, y = H - 24 * u;
  cx.strokeStyle = PAPER; cx.lineWidth = 9 * u;
  for (const [c, w] of [[PAPER, 9], [INK, 3.5]]) { cx.strokeStyle = c; cx.lineWidth = w * u; cx.beginPath(); cx.moveTo(24 * u, y - 10 * u); cx.lineTo(24 * u, y); cx.lineTo(24 * u + bar, y); cx.lineTo(24 * u + bar, y - 10 * u); cx.stroke(); }
  cx.font = `600 ${25 * u}px ${FONT}`; cx.lineWidth = 7 * u; cx.strokeStyle = PAPER; cx.fillStyle = INK;
  cx.strokeText(`${km} km`, 36 * u + bar, y); cx.fillText(`${km} km`, 36 * u + bar, y);
  return true;
}
function house(cx, x, y, k) {
  cx.save(); cx.translate(x, y); cx.scale(k, k);
  cx.beginPath(); cx.moveTo(0, -17); cx.lineTo(-20, 1); cx.lineTo(-14, 1); cx.lineTo(-14, 17); cx.lineTo(14, 17); cx.lineTo(14, 1); cx.lineTo(20, 1); cx.closePath();
  cx.strokeStyle = PAPER; cx.lineWidth = 7; cx.stroke(); cx.fillStyle = ORANGE; cx.fill(); cx.strokeStyle = INK; cx.lineWidth = 2.4; cx.stroke(); cx.restore();
}
/** Height lines by marching squares: every 100 m, or 50 m close in, with each fifth one heavier. */
function contours(cx, region, { data, w, h }, ground, W, H, u, k) {
  const s = Math.max(3, 6 * u), cols = Math.ceil(W / s) + 1, rows = Math.ceil(H / s) + 1, z = new Float32Array(cols * rows), step = k > 0.12 * u ? 50 : 100;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const [x, y] = ground(i * s, j * s), a = Math.min(w - 1.001, Math.max(0, (x / region.sx + 0.5) * (w - 1))), b = Math.min(h - 1.001, Math.max(0, (y / region.sz + 0.5) * (h - 1)));
    const p = a | 0, q = (b | 0) * w, f = a - p, g = b - (b | 0);
    z[j * cols + i] = (data[q + p] * (1 - f) + data[q + p + 1] * f) * (1 - g) + (data[q + w + p] * (1 - f) + data[q + w + p + 1] * f) * g;
  }
  const thin = new Path2D(), heavy = new Path2D();
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const c = [z[j * cols + i], z[j * cols + i + 1], z[(j + 1) * cols + i + 1], z[(j + 1) * cols + i]], lo = Math.min(...c), hi = Math.max(...c);
    for (let v = Math.ceil(Math.max(lo, 1) / step) * step; v < hi; v += step) {
      const cut = [];
      for (let e = 0; e < 4; e++) {
        const a = c[e], b = c[(e + 1) % 4];
        if ((a < v) === (b < v)) continue;
        const t = (v - a) / (b - a);
        cut.push([[i + t, j], [i + 1, j + t], [i + 1 - t, j + 1], [i, j + 1 - t]][e]);
      }
      const path = v % (step * 5) ? thin : heavy;
      for (let n = 0; n + 1 < cut.length; n += 2) { path.moveTo(cut[n][0] * s, cut[n][1] * s); path.lineTo(cut[n + 1][0] * s, cut[n + 1][1] * s); }
    }
  }
  cx.strokeStyle = '#14281f30'; cx.lineWidth = 1.2 * u; cx.stroke(thin);
  cx.strokeStyle = '#14281f5c'; cx.lineWidth = 1.7 * u; cx.stroke(heavy);
}
