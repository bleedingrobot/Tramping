// Your tramping year as cards to share: the figures first, then a picture for each one.
import { regionOf, regionById, REGIONS, toWorld } from '../geo.js';
import { measure } from '../analyse.js';

const W = 1080, H = 1350; // 4:5, the tallest shape most apps show whole
const BUSH = '#14281f', TUS = '#f3e6c4', PAPER = '#f8edd3', ORANGE = '#f2622e', FERN = '#8ba37c';
const FONT = "'Barlow Condensed','Arial Narrow',sans-serif";
const TARANAKI = 2518; // metres, summit above the sea
const nzDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' });
const num = (n) => Math.round(n).toLocaleString('en-NZ');
const plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
const day = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric' });

/** Years with something dated in them, newest first. */
export const yearsOf = ({ visits, tramps }) => [...new Set([...Object.values(visits), ...tramps].map((x) => x.date?.slice(0, 4)).filter(Boolean))].sort().reverse();

/** Splits a track at midnight. A track with no times stays in one piece. */
export function daysOf(tramp) {
  const days = new Map();
  for (const p of tramp.points) {
    const d = p[3] ? nzDay.format(p[3] * 1000) : tramp.date;
    if (!days.has(d)) days.set(d, []);
    days.get(d).push(p);
  }
  return [...days].filter(([, points]) => points.length > 1).map(([date, points]) => ({ date, points, name: tramp.name }));
}

/** The figures for one year, or for every year when none is given. */
export function tally({ visits, tramps }, huts, year = '') {
  const during = (d) => !year || d?.startsWith(year);
  const bagged = huts.filter((h) => visits[h.id] && during(visits[h.id].date)).sort((a, b) => (visits[a.id].date || '9').localeCompare(visits[b.id].date || '9') || b.alt - a.alt);
  const walks = tramps.filter((t) => during(t.date)).sort((a, b) => (a.date || '').localeCompare(b.date || '')).map((t) => ({ t, m: measure(t.points) }));
  const sum = (key) => walks.reduce((s, w) => s + w.m[key].at(-1), 0);
  const ranges = REGIONS.map((r) => {
    const all = huts.filter((h) => h.region === r.id);
    return { region: r, of: all.length, n: bagged.filter((h) => h.region === r.id).length, left: all.filter((h) => !visits[h.id]) };
  });
  let best = null;
  for (const { t } of walks) for (const d of daysOf(t)) {
    const m = measure(d.points), climb = m.climb.at(-1), km = m.km.at(-1);
    if (!best || climb + km * 100 > best.climb + best.km * 100) best = { ...d, m, climb, km }; // 1 km counts as much as 100 m up
  }
  return {
    year, bagged, walks, ranges, best, km: sum('km'), climb: sum('climb'), hours: sum('moving') / 3600,
    highest: bagged.reduce((a, b) => (!a || b.alt > a.alt ? b : a), null),
    closest: year ? null : ranges.filter((r) => r.n && r.left.length).sort((a, b) => a.left.length - b.left.length)[0] ?? null,
    undated: huts.filter((h) => visits[h.id] && !visits[h.id].date).length,
  };
}

/** Which cards there is something to say on. */
export const cardsFor = (s) => [
  s.bagged.length && ['huts', 'Huts bagged'], s.bagged.length > 1 && ['stamps', 'Stamps'], s.highest && ['high', 'Highest hut'],
  s.climb > 0 && ['climb', 'Climb'], s.best && ['day', 'Best day'], s.closest && ['next', 'Nearly there'],
].filter(Boolean);

const type = (cx, size, weight = 700) => { cx.font = `${weight} ${size}px ${FONT}`; };
/** Text shrunk to fit its width. Returns the size used. */
function words(cx, text, x, y, size, { weight = 700, wide = W - 144, fill = TUS, align = 'left' } = {}) {
  type(cx, size, weight);
  const fit = Math.min(size, size * wide / cx.measureText(text).width);
  type(cx, fit, weight); cx.fillStyle = fill; cx.textAlign = align;
  cx.fillText(text, x, y);
  return fit;
}
function house(cx, x, y, k, fill, line) {
  cx.save(); cx.translate(x, y); cx.scale(k, k);
  cx.beginPath(); cx.moveTo(0, -17); cx.lineTo(-20, 1); cx.lineTo(-14, 1); cx.lineTo(-14, 17); cx.lineTo(14, 17); cx.lineTo(14, 1); cx.lineTo(20, 1); cx.closePath();
  if (fill) { cx.fillStyle = fill; cx.fill(); }
  if (line) { cx.strokeStyle = line; cx.lineWidth = 2 / k; cx.lineJoin = 'round'; cx.stroke(); }
  cx.restore();
}
const picture = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
function cover(cx, img, x, y, w, h, low = 0.5) {
  const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
  cx.drawImage(img, (img.width - sw) / 2, (img.height - sh) * low, sw, sh, x, y, w, h);
}
/** The ground round a point as stacked ridge lines, far to near. */
function ridges(cx, region, grid, at, reach, y0, y1, rise) {
  const { data, w, h } = grid, rows = 34, cols = 220;
  const high = (x, z) => {
    const u = Math.min(w - 1.001, Math.max(0, (x / region.sx + 0.5) * (w - 1))), v = Math.min(h - 1, Math.max(0, Math.round((z / region.sz + 0.5) * (h - 1)))) * w, i = u | 0;
    return data[v + i] * (1 - u + i) + data[v + i + 1] * (u - i);
  };
  let lo = Infinity, hi = 0;
  const lines = Array.from({ length: rows }, (_, r) => Array.from({ length: cols + 1 }, (_, c) => {
    const v = high(at.x + (c / cols - 0.5) * 2 * reach, at.z + ((r + 0.5) / rows - 0.5) * 2 * reach);
    lo = Math.min(lo, v); hi = Math.max(hi, v);
    return v;
  }));
  const k = rise / Math.max(300, hi - lo), top = (v) => (v - lo) * k;
  lines.forEach((l, r) => {
    const y = y0 + (y1 - y0) * r / (rows - 1);
    cx.beginPath(); l.forEach((v, c) => cx.lineTo(W * c / cols, y - top(v)));
    cx.save(); cx.lineTo(W, y1 + rise); cx.lineTo(0, y1 + rise); cx.fillStyle = BUSH; cx.fill(); cx.restore();
    cx.beginPath(); l.forEach((v, c) => cx.lineTo(W * c / cols, y - top(v)));
    const g = cx.createLinearGradient(0, y - rise, 0, y);
    g.addColorStop(0, '#ffdf96'); g.addColorStop(0.7, '#c3c79c'); g.addColorStop(1, FERN);
    cx.strokeStyle = g; cx.lineWidth = 2; cx.stroke();
  });
  return { x: W / 2, y: y0 + (y1 - y0) * (rows / 2 - 0.5) / (rows - 1) - top(high(at.x, at.z)) };
}

/** Draws one card. art gives the folder of paintings and the shape of a stamp, or null while they are missing. */
export async function drawCard(canvas, kind, s, { visits, loadHeights, art, width = W }) {
  await Promise.all([document.fonts.load("700 100px 'Barlow Condensed'"), document.fonts.load("600 30px 'Barlow Condensed'")]).catch(() => {});
  canvas.width = width; canvas.height = Math.round(width * H / W);
  const cx = canvas.getContext('2d');
  cx.scale(width / W, width / W);
  cx.fillStyle = BUSH; cx.fillRect(0, 0, W, H);
  await CARDS[kind](cx, s, { visits, loadHeights, art });
}
const span = (s) => (s.year ? `in ${s.year}` : 'so far');
const painting = (art, id) => (art ? picture(`${art.ART}posters/${id}.webp`).catch(() => null) : null);

const CARDS = {
  async huts(cx, s, { art }) {
    const rows = s.ranges.filter((r) => r.n), top = [...rows].sort((a, b) => b.n - a.n)[0], band = 120 + rows.length * 74, y = H - band;
    const img = await painting(art, top.region.id);
    if (img) { cx.fillStyle = PAPER; cx.fillRect(0, 0, W, y); cover(cx, img, 0, 0, W, y, 0); }
    const ink = img ? BUSH : TUS;
    words(cx, String(s.bagged.length), 72, 300, 330, { fill: ink });
    type(cx, 330); const after = 72 + cx.measureText(String(s.bagged.length)).width + 34;
    words(cx, s.bagged.length === 1 ? 'hut bagged' : 'huts bagged', after, 206, 84, { fill: ink, wide: W - after - 60 });
    words(cx, span(s), after, 296, 84, { fill: ink, wide: W - after - 60 });
    cx.fillStyle = BUSH; cx.fillRect(0, y, W, band);
    rows.forEach((r, i) => {
      const at = y + 100 + i * 74, x = 330, wide = W - x - 250;
      words(cx, r.region.name, 72, at, 48);
      cx.fillStyle = '#2c4738'; cx.fillRect(x, at - 25, wide, 16);
      cx.fillStyle = ORANGE; cx.fillRect(x, at - 25, wide * r.n / r.of, 16);
      words(cx, `${r.n} of ${r.of}`, W - 72, at, 48, { align: 'right', weight: 600 });
    });
  },

  async stamps(cx, s, { visits, art }) {
    const n = s.bagged.length, room = { w: W - 96, h: H - 250 };
    let cols = 1; // as many across as makes the stamps biggest
    for (let c = 1, most = 0; c <= n; c++) { const size = Math.min(room.w / c, room.h / Math.ceil(n / c)); if (size > most) { most = size; cols = c; } }
    const lines = Math.ceil(n / cols), size = Math.min(room.w / cols, room.h / lines, 460), x0 = (W - size * cols) / 2, y0 = 180 + (room.h - size * lines) / 2;
    words(cx, s.year ? `My ${s.year} in hut stamps` : 'My hut stamps', W / 2, 130, 92, { align: 'center' });
    const pics = await Promise.all(s.bagged.map((h) => (art ? picture(`${art.ART}huts/${h.id}.webp`).catch(() => null) : null)));
    s.bagged.forEach((h, i) => {
      const row = Math.floor(i / cols), inRow = row === lines - 1 ? n - row * cols : cols;
      stamp(cx, h, visits[h.id].date, pics[i], art, x0 + (cols - inRow) * size / 2 + (i % cols) * size, y0 + row * size, size, ((i * 37) % 7 - 3) * 0.5);
    });
  },

  async high(cx, s, { visits, loadHeights, art }) {
    const h = s.highest, region = regionById(h.region);
    const spot = ridges(cx, region, await loadHeights(region.id), toWorld(region, h.lat, h.lon), 6500, 830, 1420, 210);
    const fade = cx.createLinearGradient(0, 560, 0, 760);
    fade.addColorStop(0, BUSH); fade.addColorStop(1, '#14281f00');
    cx.fillStyle = fade; cx.fillRect(0, 560, W, 200);
    words(cx, s.year ? `Highest hut in ${s.year}` : 'Highest hut so far', 72, 136, 64, { weight: 600 });
    words(cx, `${num(h.alt)} m`, 72, 310, 200, { wide: 510 });
    words(cx, h.name, 72, 420, 74, { wide: 540 });
    words(cx, region.long, 72, 478, 44, { weight: 600, fill: '#c3c79c' });
    house(cx, spot.x, spot.y - 22, 1.5, ORANGE, BUSH);
    if (art) stamp(cx, h, visits[h.id].date, await picture(`${art.ART}huts/${h.id}.webp`).catch(() => null), art, 636, 90, 400, 4);
  },

  // Every tramp is one ridge, oldest at the back.
  async climb(cx, s) {
    const times = s.climb / TARANAKI, list = s.walks.filter((w) => w.t.points.some((p) => p[2] != null)).slice(-24);
    const y0 = 700, gap = Math.min(110, 560 / Math.max(1, list.length)), rise = 230;
    const top = Math.max(...list.flatMap((w) => w.t.points.map((p) => p[2] ?? 0)), 400);
    list.forEach(({ t, m }, i) => {
      const y = y0 + (list.length === 1 ? 420 : i * gap + (560 - gap * (list.length - 1)) * 0.6), end = m.km.at(-1) || 1, step = Math.max(1, Math.floor(t.points.length / 400));
      const path = t.points.map((p, j) => [m.km[j] / end * (W + 40) - 20, p[2]]).filter((p, j) => p[1] != null && j % step === 0).map(([x, a]) => [x, y - a / top * rise]);
      const trace = () => { cx.beginPath(); path.forEach(([x, v]) => cx.lineTo(x, v)); };
      trace(); cx.lineTo(W + 20, H); cx.lineTo(-20, H); cx.fillStyle = BUSH; cx.fill();
      cx.save(); cx.globalAlpha = 0.06 + 0.2 * (i + 1) / list.length; cx.fillStyle = '#c3c79c'; cx.fill(); cx.restore();
      trace(); cx.strokeStyle = i === list.length - 1 ? ORANGE : '#ffdf96'; cx.lineWidth = i === list.length - 1 ? 6 : 3; cx.lineJoin = 'round'; cx.stroke();
    });
    words(cx, s.year ? `Climbed in ${s.year}` : 'Climbed so far', 72, 136, 64, { weight: 600 });
    words(cx, `${num(s.climb)} m`, 72, 350, 250);
    words(cx, times >= 1 ? `Sea to summit of Mt Taranaki ${times < 1.05 ? 'once' : `${times.toFixed(1)} times`}` : `${Math.round(times * 100)}% of the way from the sea up Mt Taranaki`, 72, 440, 60, { weight: 600 });
    words(cx, [plural(s.walks.length, 'tramp'), `${num(s.km)} km`, s.hours >= 1 && `${plural(Math.round(s.hours), 'hour')} walking`].filter(Boolean).join(', '), 72, 512, 50, { weight: 600, fill: '#c3c79c' });
  },

  async day(cx, s, { loadHeights }) {
    const b = s.best, region = regionById(regionOf(b.points));
    const at = b.points.map((p) => (region ? toWorld(region, p[0], p[1]) : { x: p[1] * 84000, z: -p[0] * 111000 }));
    const mid = (k) => [Math.min(...at.map((p) => p[k])), Math.max(...at.map((p) => p[k]))], [xa, xb] = mid('x'), [za, zb] = mid('z');
    const k = Math.min(880 / Math.max(800, xb - xa), 560 / Math.max(800, zb - za)), px = (p) => [W / 2 + (p.x - (xa + xb) / 2) * k, 830 + (p.z - (za + zb) / 2) * k];
    if (region) contours(cx, region, await loadHeights(region.id), { x: (xa + xb) / 2, z: (za + zb) / 2 }, k, 500, 1150, 830);
    const walk = () => { cx.beginPath(); at.forEach((p) => cx.lineTo(...px(p))); };
    cx.lineJoin = cx.lineCap = 'round';
    walk(); cx.strokeStyle = BUSH; cx.lineWidth = 18; cx.stroke();
    walk(); cx.strokeStyle = ORANGE; cx.lineWidth = 9; cx.stroke();
    for (const [p, fill] of [[at[0], TUS], [at.at(-1), ORANGE]]) { cx.beginPath(); cx.arc(...px(p), 15, 0, 7); cx.fillStyle = fill; cx.fill(); cx.strokeStyle = BUSH; cx.lineWidth = 5; cx.stroke(); }
    words(cx, s.year ? `Biggest day of ${s.year}` : 'Biggest day so far', 72, 136, 64, { weight: 600 });
    words(cx, `${b.km.toFixed(1)} km`, 72, 300, 150, { wide: 440 });
    words(cx, `${num(b.climb)} m up`, W - 72, 300, 150, { wide: 470, align: 'right' });
    words(cx, b.name || 'A day in the hills', 72, 410, 66);
    if (b.date) words(cx, day(b.date), 72, 468, 46, { weight: 600, fill: '#c3c79c' });
    const alts = b.points.map((p, i) => [b.m.km[i] / (b.km || 1) * W, p[2]]).filter((p) => p[1] != null);
    if (alts.length > 1) {
      const lo = Math.min(...alts.map((p) => p[1])), hi = Math.max(...alts.map((p) => p[1]), lo + 100);
      cx.beginPath(); alts.forEach(([x, v]) => cx.lineTo(x, H - 40 - (v - lo) / (hi - lo) * 130));
      cx.lineTo(W, H); cx.lineTo(0, H); cx.fillStyle = TUS; cx.fill();
    }
  },

  async next(cx, s, { art }) {
    const { region, left } = s.closest, img = await painting(art, region.id), shown = left.slice(0, 6), more = left.length - shown.length;
    const cols = shown.length > 3 ? 2 : 1, lines = Math.ceil((shown.length + (more ? 1 : 0)) / cols), band = 110 + lines * 72, y = H - band;
    if (img) cover(cx, img, 0, 0, W, y, 0.35);
    const ink = img ? BUSH : TUS;
    words(cx, left.length === 1 ? 'One hut to go' : `${left.length} huts to go`, 72, 210, 190, { fill: ink });
    words(cx, `in the ${region.long.replace(/^Mt /, 'Mt ')}`.replace('the Mt', 'Mt'), 72, 300, 84, { fill: ink });
    cx.fillStyle = BUSH; cx.fillRect(0, y, W, band);
    [...shown.map((h) => h.name), more ? `and ${more} more` : null].filter(Boolean).forEach((name, i) => {
      const x = 72 + Math.floor(i / lines) * 480, at = y + 98 + (i % lines) * 72;
      if (!name.startsWith('and ')) house(cx, x + 20, at - 17, 0.95, null, TUS);
      words(cx, name, x + 58, at, 48, { weight: 600, wide: cols === 1 ? 860 : 390 });
    });
  },
};

function stamp(cx, h, date, img, art, x, y, size, turn) {
  cx.save();
  cx.translate(x + size / 2, y + size / 2); cx.rotate(turn * Math.PI / 180); cx.scale(size / 240, size / 240); cx.translate(-120, -120);
  const edge = art ? new Path2D(art.EDGE) : null;
  cx.save(); cx.shadowColor = '#0008'; cx.shadowBlur = 5 * size / 240; cx.shadowOffsetY = 2 * size / 240; cx.fillStyle = PAPER;
  if (edge) cx.fill(edge); else cx.fillRect(8, 8, 224, 224);
  cx.restore();
  if (img) cover(cx, img, 20, 20, 200, 145); else { cx.fillStyle = FERN; cx.fillRect(20, 20, 200, 145); house(cx, 120, 94, 2, BUSH); }
  const { lines, size: big } = art ? art.fitName(h.name) : { lines: [h.name], size: 26 };
  lines.forEach((l, i) => words(cx, l, 120, (lines.length === 1 ? 199 : 184) + i * big * 0.9, big, { fill: BUSH, align: 'center', wide: 200 }));
  words(cx, `${regionById(h.region).name}, ${num(h.alt)} m`, 120, 221, 14, { weight: 600, fill: BUSH, align: 'center', wide: 200 });
  cx.translate(198, 41); cx.rotate(-0.19); cx.scale(0.82, 0.82);
  cx.beginPath(); cx.arc(0, 0, 36, 0, 7); cx.fillStyle = ORANGE; cx.fill();
  cx.beginPath(); cx.arc(0, 0, 31.5, 0, 7); cx.strokeStyle = '#2a0d02'; cx.lineWidth = 1.6; cx.stroke();
  if (date) {
    const d = new Date(`${date}T12:00`);
    words(cx, d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }), 0, -3, 22, { fill: '#2a0d02', align: 'center' });
    words(cx, String(d.getFullYear()), 0, 17, 20, { fill: '#2a0d02', align: 'center' });
  } else house(cx, 0, 0, 1, '#2a0d02');
  cx.restore();
}

/** Soft height bands behind a day's track, each 200 m a shade lighter. */
function contours(cx, region, grid, mid, k, y0, y1, cy) {
  const c = document.createElement('canvas'), q = 3;
  c.width = W / q; c.height = (y1 - y0) / q;
  const x2 = c.getContext('2d'), img = x2.createImageData(c.width, c.height), { data, w, h } = grid;
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
    const u = ((mid.x + (i * q - W / 2) / k) / region.sx + 0.5) * (w - 1), v = ((mid.z + (j * q + y0 - cy) / k) / region.sz + 0.5) * (h - 1);
    if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) continue;
    const a = u | 0, b = (v | 0) * w, fu = u - a, fv = v - (v | 0);
    const up = (data[b + a] * (1 - fu) + data[b + a + 1] * fu) * (1 - fv) + (data[b + w + a] * (1 - fu) + data[b + w + a + 1] * fu) * fv;
    const t = Math.min(1, Math.floor(up / 100) / 16), edge = Math.min(1, Math.min(j, c.height - 1 - j) / 30), n = (j * c.width + i) * 4;
    img.data[n] = 139 + 116 * t; img.data[n + 1] = 163 + 60 * t; img.data[n + 2] = 124 + 26 * t; img.data[n + 3] = 255 * edge * (0.04 + 0.85 * t);
  }
  x2.putImageData(img, 0, 0);
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(c, 0, y0, W, y1 - y0);
}

export async function cardPng(kind, s, opt) {
  const c = document.createElement('canvas');
  await drawCard(c, kind, s, opt);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The card could not be drawn'))), 'image/png'));
}
