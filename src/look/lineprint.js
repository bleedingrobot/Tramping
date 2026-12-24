// A range drawn only in lines, one for each slice of the ground, with an orange hut for every one bagged.
import { toWorld } from '../geo.js';

const W = 1000, H = 1414; // A3 portrait
const BUSH = '#14281f', TUS = '#f3e6c4', ORANGE = '#f2622e';
const MARGIN = 5000; // metres of country beyond the outermost huts
const RISE = { taranaki: 300 }; // how tall the top peak is drawn: one lone cone needs more than a crowded range
const FONT = "'Barlow Condensed','Arial Narrow',sans-serif";

export async function drawPrint(canvas, region, grid, huts, visits, width) {
  await Promise.all([document.fonts.load(`700 100px 'Barlow Condensed'`), document.fonts.load(`600 30px 'Barlow Condensed'`)]).catch(() => {});
  canvas.width = width; canvas.height = Math.round(width * H / W);
  const cx = canvas.getContext('2d');
  cx.scale(width / W, width / W);
  cx.fillStyle = BUSH; cx.fillRect(0, 0, W, H);

  // Frame the huts with some country round them. The ground keeps its true shape, as big as the space allows.
  const { data, w, h } = grid, top = 262, bottom = 1236, roomW = 820, roomH = bottom - top;
  const mine = huts.filter((x) => x.region === region.id).map((x) => ({ ...toWorld(region, x.lat, x.lon), bagged: !!visits[x.id] }));
  const span = (key, size) => {
    const at = mine.map((p) => p[key]);
    return [Math.max(-size / 2, Math.min(...at) - MARGIN), Math.min(size / 2, Math.max(...at) + MARGIN)];
  };
  let [xa, xb] = span('x', region.sx), [za, zb] = span('z', region.sz);
  const widen = (a, b, want, size) => {
    const len = Math.min(size, Math.max(b - a, want)), from = Math.min(size / 2 - len, Math.max(-size / 2, (a + b - len) / 2));
    return [from, from + len];
  };
  [xa, xb] = widen(xa, xb, (zb - za) * roomW / roomH, region.sx);
  [za, zb] = widen(za, zb, (xb - xa) * roomH / roomW, region.sz);
  const k = Math.min(roomW / (xb - xa), roomH / (zb - za)), wide = (xb - xa) * k, tall = (zb - za) * k;
  const x0 = (W - wide) / 2, y0 = top + (roomH - tall) / 2, gap = 10.4, n = Math.round(tall / gap) + 1, cols = 420;
  const peak = data.reduce((m, v) => Math.max(m, v), 0), rise = (RISE[region.id] ?? 88) / peak;
  const list = mine.map((p) => ({ bagged: p.bagged, u: (p.x - xa) / (xb - xa), row: Math.round((p.z - za) / (zb - za) * (n - 1)) }));
  const high = (u, row) => {
    const v = row / (n - 1), c = Math.min(w - 1.001, Math.max(0, ((xa + (xb - xa) * u) / region.sx + 0.5) * (w - 1))), i = c | 0;
    const r = Math.min(h - 1, Math.max(0, Math.round(((za + (zb - za) * v) / region.sz + 0.5) * (h - 1)))) * w;
    const side = Math.min(1, Math.min(u, 1 - u) / (region.id === 'taranaki' ? 0.34 : 0.1));
    const edge = Math.min(side * side * (3 - 2 * side), 0.25 + Math.min(v, 1 - v) / 0.05);
    return (data[r + i] * (1 - c + i) + data[r + i + 1] * (c - i)) * rise * edge;
  };
  cx.lineJoin = 'round';
  for (let row = 0; row < n; row++) {
    const y = y0 + row * tall / (n - 1);
    const line = () => { cx.beginPath(); for (let j = 0; j <= cols; j++) cx.lineTo(x0 + wide * j / cols, y - high(j / cols, row)); };
    line(); cx.lineTo(x0 + wide, y + gap); cx.lineTo(x0, y + gap); cx.fillStyle = BUSH; cx.fill();
    const g = cx.createLinearGradient(0, y - rise * peak, 0, y);
    g.addColorStop(0, '#ffdf96'); g.addColorStop(0.7, '#c3c79c'); g.addColorStop(1, '#8ba37c');
    line(); cx.strokeStyle = g; cx.lineWidth = 1.35; cx.stroke();
  }
  // Huts go on last, so no ridge in front can hide one.
  for (const t of list.sort((a, b) => a.bagged - b.bagged || a.row - b.row)) {
    cx.save();
    cx.translate(x0 + wide * t.u, y0 + t.row * tall / (n - 1) - high(t.u, t.row) - 3);
    cx.scale(0.95, 0.95);
    cx.beginPath(); cx.moveTo(0, -12); cx.lineTo(-9, -3.5); cx.lineTo(-6.3, -3.5); cx.lineTo(-6.3, 4); cx.lineTo(6.3, 4); cx.lineTo(6.3, -3.5); cx.lineTo(9, -3.5); cx.closePath();
    cx.fillStyle = t.bagged ? ORANGE : BUSH; cx.strokeStyle = t.bagged ? BUSH : TUS; cx.lineWidth = 1.5;
    cx.fill(); cx.stroke();
    cx.restore();
  }
  const got = list.filter((t) => t.bagged).length;
  cx.textAlign = 'center'; cx.fillStyle = TUS;
  cx.font = `700 128px ${FONT}`; cx.fillText(region.name.toUpperCase(), W / 2, 172);
  cx.font = `600 34px ${FONT}`; cx.fillText(got === list.length ? `All ${got} huts bagged` : `${got} of ${list.length} huts bagged`, W / 2, 1326);
}

/** A PNG big enough for a sharp A4 print or a good A3 one. */
export async function printPng(region, grid, huts, visits) {
  const c = document.createElement('canvas');
  await drawPrint(c, region, grid, huts, visits, 2480);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The print could not be drawn'))), 'image/png'));
}
