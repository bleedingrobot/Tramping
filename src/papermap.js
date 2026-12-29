// Paper maps of a plan: A4 pages of the topo map with the way, the huts and the grid on them, to print or save as a PDF.
// Each page is drawn as one picture at 300 dots an inch, so it comes out the same from any browser and works with no reception.
import { regionById } from './geo.js';
import { fromNztm, sheetAt, toNztm, trueNorth } from './gridref.js';
import { WIDEST, nearestTile } from './packs.js';
import { FRONT, SCALES, SHEETS, exits, frontOf, isOn, layOut, onGrid } from './paperpages.js';
import { pdfOf } from './pdf.js';

const DPI = 300, DOT = DPI / 25.4; // pixels in a millimetre
const CLOSEST = 15, ABREAST = 8; // the closest zoom there are tiles for, and how many to fetch at once
const MOST = 40; // pages. Beyond this a phone would struggle, and so would whoever carries them
const INK = '#10241a', WAY = '#f2622e', GRID = '#1f5f9e', SEA = '#d0e7f4';
const FONT = "'Barlow Condensed','Arial Narrow',sans-serif";

/** The tiles that cover a page at a zoom, as [x, y]. */
export function tilesOn(page, z) {
  const n = 2 ** z, xs = [], ys = [];
  for (const e of [page.west, (page.west + page.east) / 2, page.east]) for (const north of [page.south, page.north]) {
    const { lat, lon } = fromNztm(e, north), s = Math.sin(lat * Math.PI / 180);
    xs.push((lon + 180) / 360 * n); ys.push((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
  }
  const out = [];
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) out.push([x, y]);
  return out;
}
/** The zoom whose tiles come nearest to a page's own sharpness. The front page takes one further out, whose names are larger. */
export function zoomFor(page) {
  const { lat } = fromNztm((page.west + page.east) / 2, (page.south + page.north) / 2), dot = page.scale / 1000 / DOT;
  return Math.max(WIDEST, Math.min(CLOSEST, Math.round(Math.log2(156543 * Math.cos(lat * Math.PI / 180) / dot)) - (page.kind === 'front' ? 1 : 0)));
}
const cornerOf = (x, y, z) => { const n = 2 ** z; return toNztm(Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, x / n * 360 - 180); };

/** Draws the topo map on a page. Tiles are in another projection, so each is turned and stretched a little to sit on the grid. Returns how many could not be had. */
async function drawTopo(cx, page, px, signal, tick) {
  const z = zoomFor(page), want = tilesOn(page, z), got = new Map();
  let missing = 0, i = 0;
  await Promise.all(Array.from({ length: ABREAST }, async () => {
    while (i < want.length) {
      const [x, y] = want[i++];
      try {
        const t = await nearestTile(z, x, y, signal);
        if (t) { if (t.missed) missing++; const key = [z - t.up, x >> t.up, y >> t.up]; if (!got.has(`${key}`)) got.set(`${key}`, { key, blob: t.blob }); }
      } catch { signal.throwIfAborted(); missing++; got.set(`gap ${x} ${y}`, { key: [z, x, y], blob: null }); }
      tick();
    }
  }));
  signal.throwIfAborted();
  for (const { key: [zoom, x, y], blob } of [...got.values()].sort((a, b) => a.key[0] - b.key[0])) { // the closest last, over the wider ones
    const [a, b, c] = [[x, y], [x + 1, y], [x, y + 1]].map(([u, v]) => { const at = cornerOf(u, v, zoom); return px([at.e, at.n]); });
    cx.save();
    cx.transform((b[0] - a[0]) / 256, (b[1] - a[1]) / 256, (c[0] - a[0]) / 256, (c[1] - a[1]) / 256, a[0], a[1]);
    if (blob) { const img = await createImageBitmap(blob); cx.drawImage(img, -0.25, -0.25, 256.5, 256.5); img.close(); } // a hair over, so no joins show
    else { cx.fillStyle = '#e4e4e0'; cx.fillRect(0, 0, 256.5, 256.5); cx.fillStyle = '#777'; cx.font = `24px ${FONT}`; cx.textAlign = 'center'; cx.fillText('Map not saved', 128, 134); }
    cx.restore();
  }
  return missing;
}

function house(cx, x, y, k) {
  cx.save(); cx.translate(x, y); cx.scale(k, k);
  cx.beginPath(); cx.moveTo(0, -17); cx.lineTo(-20, 1); cx.lineTo(-14, 1); cx.lineTo(-14, 17); cx.lineTo(14, 17); cx.lineTo(14, 1); cx.lineTo(20, 1); cx.closePath();
  cx.strokeStyle = '#fff'; cx.lineWidth = 7; cx.stroke(); cx.fillStyle = WAY; cx.fill(); cx.strokeStyle = INK; cx.lineWidth = 3; cx.stroke(); cx.restore();
}
const styleOf = (l) => (l.straight ? 'straight' : l.unofficial ? 'unofficial' : 'track');
const DASH = { track: [], unofficial: [3, 2], straight: [0.1, 2.4] }; // mm
function strokeWay(cx, path, style) {
  cx.save();
  cx.globalCompositeOperation = 'multiply'; // like a highlighter pen, so the map's own track shows through
  cx.lineCap = style === 'unofficial' ? 'butt' : 'round'; cx.lineJoin = 'round';
  cx.lineWidth = 1.5 * DOT; cx.strokeStyle = '#ff9a5c'; cx.setLineDash(DASH[style].map((n) => n * DOT)); cx.stroke(path);
  cx.restore();
}
/** Breaks words into lines no wider than `wide`, with the font that is set. */
function wrap(cx, text, wide) {
  const out = [''];
  for (const w of text.split(' ')) { const next = out.at(-1) ? `${out.at(-1)} ${w}` : w; if (out.at(-1) && cx.measureText(next).width > wide) out.push(w); else out[out.length - 1] = next; }
  return out;
}
function cut(cx, text, wide) {
  if (cx.measureText(text).width <= wide) return text;
  let s = text;
  while (s && cx.measureText(`${s}…`).width > wide) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/**
 * Draws one page. trip: { name, dates, total, days, lines, stops, points, unofficial, straight }, pages the map pages in order, and no the page's place
 * among them, or -1 for the front page. Returns { canvas, missing }.
 */
async function drawPage(trip, page, pages, no, { signal, tick }) {
  const front = no < 0, only = !front && pages.length === 1, sheet = front ? FRONT : SHEETS[page.kind], { map } = sheet, mm = DOT, k = 1000 / page.scale * mm; // k: pixels in a metre
  const canvas = document.createElement('canvas'), cx = canvas.getContext('2d', { alpha: false });
  canvas.width = Math.round(sheet.w * mm); canvas.height = Math.round(sheet.h * mm);
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, canvas.width, canvas.height);
  cx.imageSmoothingQuality = 'high';
  const L = map.x * mm, T = map.y * mm, W = map.w * mm, H = map.h * mm;
  const px = ([e, n]) => [L + (e - page.west) * k, T + (page.north - n) * k];
  const say = (text, x, y, size, { bold = 600, align = 'left', fill = INK, halo = 0 } = {}) => {
    cx.font = `${bold} ${size * mm}px ${FONT}`; cx.textAlign = align;
    if (halo) { cx.strokeStyle = '#fff'; cx.lineWidth = halo * mm; cx.lineJoin = 'round'; cx.strokeText(text, x * mm, y * mm); }
    cx.fillStyle = fill; cx.fillText(text, x * mm, y * mm);
  };

  // ---- The map -----------------------------------------------------------
  cx.save();
  cx.beginPath(); cx.rect(L, T, W, H); cx.clip();
  cx.fillStyle = SEA; cx.fillRect(L, T, W, H);
  const missing = await drawTopo(cx, page, px, signal, tick);
  const step = [1000, 5000, 10000, 50000].find((s) => s * k / mm >= 8) ?? 100000, marks = { x: [], y: [] };
  for (let e = Math.ceil(page.west / step) * step; e <= page.east; e += step) marks.x.push(e);
  for (let n = Math.ceil(page.south / step) * step; n <= page.north; n += step) marks.y.push(n);
  cx.strokeStyle = GRID; cx.globalAlpha = 0.6; cx.lineWidth = 0.13 * mm;
  cx.beginPath();
  for (const e of marks.x) { const [x] = px([e, 0]); cx.moveTo(x, T); cx.lineTo(x, T + H); }
  for (const n of marks.y) { const [, y] = px([0, n]); cx.moveTo(L, y); cx.lineTo(L + W, y); }
  cx.stroke(); cx.globalAlpha = 1;
  const paths = {};
  for (const l of trip.lines) { const path = paths[styleOf(l)] ??= new Path2D(); l.points.forEach((p, i) => { const at = toNztm(p[0], p[1]), [x, y] = px([at.e, at.n]); if (i) path.lineTo(x, y); else path.moveTo(x, y); }); }
  for (const [style, path] of Object.entries(paths)) strokeWay(cx, path, style); // one stroke for each kind, so there and back is no darker

  const taken = [], clash = (b) => taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  if (front) {
    cx.strokeStyle = INK; cx.lineWidth = 0.4 * mm;
    pages.forEach((p, i) => {
      const [x, y] = px([p.west, p.north]), [x2, y2] = px([p.east, p.south]);
      cx.strokeRect(x, y, x2 - x, y2 - y);
      const s = 5.5 * mm, spots = [[x, y], [x2 - s, y], [x, y2 - s], [x2 - s, y2 - s]].map(([a, b]) => [a, b, a + s, b + s]), box = spots.find((b) => !clash(b)) ?? spots[0];
      taken.push(box);
      cx.fillStyle = INK; cx.fillRect(box[0], box[1], s, s);
      say(`${i + 1}`, (box[0] + s / 2) / mm, (box[1] + s * 0.77) / mm, 4.4, { bold: 700, align: 'center', fill: '#fff' });
    });
  } else {
    for (const { at, to } of exits(trip.points, pages, no)) { // which page carries on
      const [x, y] = px(at), w = 15 * mm, h = 5.6 * mm, a = Math.max(L, Math.min(L + W - w, x - w / 2)), b = Math.max(T, Math.min(T + H - h, y - h / 2));
      taken.push([a, b, a + w, b + h]);
      cx.fillStyle = INK; cx.fillRect(a, b, w, h);
      say(`Map ${to + 1}`, (a + w / 2) / mm, (b + h * 0.76) / mm, 4.2, { bold: 700, align: 'center', fill: '#fff' });
    }
  }
  const here = trip.stops.map((s) => { const at = toNztm(s.lat, s.lon); return { ...s, grid: [at.e, at.n] }; }).filter((s) => isOn(page, s.grid));
  for (const s of here) { const [x, y] = px(s.grid), r = 2.4 * mm; s.x = x; s.y = y; taken.push([x - r, y - r, x + r, y + r]); }
  for (const s of here) {
    if (s.hut) house(cx, s.x, s.y, 0.11 * mm);
    else { cx.beginPath(); cx.arc(s.x, s.y, 1.5 * mm, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.strokeStyle = INK; cx.lineWidth = 0.8 * mm; cx.stroke(); }
  }
  for (const s of here) {
    const size = 3.9 * mm, g = 3 * mm;
    cx.font = `700 ${size}px ${FONT}`;
    const w = cx.measureText(s.name).width, spots = [[s.x + g, s.y + size * 0.35], [s.x - g - w, s.y + size * 0.35], [s.x - w / 2, s.y - g], [s.x - w / 2, s.y + g + size * 0.75]].map(([l, b]) => ({ l, b, box: [l - 4, b - size * 0.8, l + w + 4, b + size * 0.25] }));
    const to = spots.find(({ box }) => box[0] > L && box[2] < L + W && box[1] > T && box[3] < T + H && !clash(box));
    if (!to) continue; // the map has its name in smaller letters
    taken.push(to.box);
    say(s.name, to.l / mm, to.b / mm, 3.9, { bold: 700, halo: 1 });
  }
  cx.restore();
  cx.strokeStyle = INK; cx.lineWidth = 0.3 * mm; cx.strokeRect(L, T, W, H);

  // ---- Grid numbers ------------------------------------------------------
  // The two large figures are the ones a grid reference starts from, as on the printed maps.
  const right = map.x + map.w, foot = map.y + map.h;
  const two = (m) => String(Math.floor(m / 1000) % 100).padStart(2, '0'), whole = (m) => String(Math.floor(m / 100000)).padStart(2, '0');
  const number = (m, x, y, full) => {
    cx.font = `600 ${3.2 * mm}px ${FONT}`;
    const w = cx.measureText(two(m)).width / mm;
    say(two(m), x, y, 3.2, { align: 'center', fill: GRID });
    if (full) say(whole(m), x - w / 2 - 0.2, y, 1.9, { align: 'right', fill: GRID });
  };
  marks.x.forEach((e, i) => { const x = px([e, 0])[0] / mm; for (const y of [map.y - 1.2, foot + 3.7]) number(e, x, y, !i || e % 100000 === 0); });
  marks.y.forEach((n, i) => { const y = px([0, n])[1] / mm + 1.1; for (const x of [map.x - 2.6, right + 3]) number(n, x, y, !i || n % 100000 === 0); });

  // ---- Over the map ------------------------------------------------------
  const many = pages.length > 1, label = front ? 'Overview' : many ? `Map ${no + 1} of ${pages.length}` : '';
  say(label, right, 15.5, 6, { bold: 700, align: 'right' });
  const room = map.w - (label ? cx.measureText(label).width / mm + 6 : 0);
  cx.font = `700 ${6.6 * mm}px ${FONT}`;
  say(cut(cx, trip.name, room * mm), map.x, 15.5, 6.6, { bold: 700 });
  cx.font = `600 ${3.6 * mm}px ${FONT}`;
  say(cut(cx, front ? trip.dates : [trip.dates, only ? trip.total : here.map((s) => s.name).join(', ')].filter(Boolean).join('.  '), map.w * mm), map.x, 20.3, 3.6);

  // ---- Under the map -----------------------------------------------------
  const barLong = [10, 5].find((cm) => cm * 10 <= map.w / 2.2), y = foot + 10.5, metres = barLong / 100 * page.scale, km = metres / 1000, parts = 5;
  for (let i = 0; i < parts; i++) { cx.fillStyle = i % 2 ? '#fff' : INK; cx.fillRect((map.x + i * barLong * 10 / parts) * mm, (y - 1.6) * mm, barLong * 10 / parts * mm, 1.6 * mm); }
  cx.strokeStyle = INK; cx.lineWidth = 0.2 * mm; cx.strokeRect(map.x * mm, (y - 1.6) * mm, barLong * 10 * mm, 1.6 * mm);
  say('0', map.x, y - 2.3, 2.7); say(`${+km.toFixed(2)} km`, map.x + barLong * 10, y - 2.3, 2.7, { align: 'right' });
  say(`1:${page.scale.toLocaleString('en-NZ')}.  Printed at actual size (100%), this bar is ${barLong} cm long.`, map.x, y + 4, 3);
  const mid = fromNztm((page.west + page.east) / 2, (page.south + page.north) / 2), region = regionById(trip.region), turn = region.east + trueNorth(mid.lat, mid.lon);
  const ax = right - 49, ay = y + 4; // the two norths
  cx.lineCap = 'round'; cx.lineWidth = 0.35 * mm; cx.strokeStyle = GRID;
  cx.beginPath(); cx.moveTo(ax * mm, ay * mm); cx.lineTo(ax * mm, (ay - 8.5) * mm); cx.stroke();
  const a = turn * Math.PI / 180, tip = [ax + Math.sin(a) * 8.5, ay - Math.cos(a) * 8.5];
  cx.strokeStyle = '#c93f0c'; cx.beginPath(); cx.moveTo(ax * mm, ay * mm); cx.lineTo(tip[0] * mm, tip[1] * mm);
  for (const side of [2.7, -2.7]) { cx.moveTo(tip[0] * mm, tip[1] * mm); cx.lineTo((tip[0] + Math.sin(a + side) * 1.6) * mm, (tip[1] - Math.cos(a + side) * 1.6) * mm); }
  cx.stroke();
  say(`Magnetic north is about ${Math.round(turn)}° east`, ax + 6.5, y - 0.6, 3); say('of the grid lines (2027)', ax + 6.5, y + 2.9, 3);
  const at = { e: (page.west + page.east) / 2, n: (page.south + page.north) / 2 }, topo50 = [...new Set([[page.west, page.north], [page.east, page.north], [at.e, at.n], [page.west, page.south], [page.east, page.south]].map(([e, n]) => sheetAt(e, n)).filter(Boolean))].sort();
  let kx = map.x;
  for (const [style, words] of [['track', 'Your way'], ['unofficial', 'Unofficial route, not on the Topo50 map'], ['straight', 'No mapped track: only joins two places, so don\'t follow it']]) {
    if (!paths[style]) continue;
    const line = new Path2D(); line.moveTo(kx * mm, (y + 8) * mm); line.lineTo((kx + 9) * mm, (y + 8) * mm); strokeWay(cx, line, style);
    say(words, kx + 11, y + 9, 3); kx += 11 + cx.measureText(words).width / mm + 6;
  }
  if (page.scale <= 100000) say(`Topo50 ${topo50.length > 1 ? 'maps' : 'map'} ${topo50.join(', ')}. Grid squares are ${step / 1000} km.`, right, y + 9, 3, { align: 'right' });
  const credit = `Map: LINZ, CC BY 4.0. Tracks: LINZ and Department of Conservation, CC BY 4.0${trip.unofficial ? ', and © OpenStreetMap contributors, ODbL' : ''}. Tracks change and close, so check with DOC before you go.`;
  cx.font = `600 ${2.5 * mm}px ${FONT}`;
  say(cut(cx, credit, map.w * mm), map.x, y + 13, 2.5, { fill: '#3c5143' });

  // ---- The days, on the front page ----------------------------------------
  if (front) {
    const from = y + 22, till = sheet.h - 12, wide = map.w * mm;
    const laid = (size) => trip.days.map((d) => { cx.font = `600 ${size * mm}px ${FONT}`; return { ...d, lines: [...wrap(cx, d.way, wide), ...(d.facts ? wrap(cx, d.facts, wide) : [])] }; });
    const tall = (list, size) => list.reduce((s, d) => s + size * 1.45 + d.lines.length * size * 1.25 + size * 0.7, 0);
    const size = [4.2, 3.7, 3.2, 2.8, 2.5].find((s) => tall(laid(s), s) <= till - from) ?? 2.5;
    let line = from;
    for (const [i, d] of laid(size).entries()) {
      if (line + tall([d], size) > till + size) { say(`And ${trip.days.length - i} more days, which are on the trip sheet.`, map.x, line, size); break; }
      say(d.title, map.x, line, size * 1.15, { bold: 700 }); line += size * 1.35;
      for (const t of d.lines) { say(t, map.x, line, size); line += size * 1.25; }
      line += size * 0.8;
    }
  }
  return { canvas, missing };
}

/**
 * The page in the panel. trip(p) gives what to draw, or null until the tracks are here, and gaps(p) the warnings about it, already safe to show.
 * save(blob, name) downloads a file, print(html, title) prints pages, and redraw() shows the page again.
 */
export function createPaper({ esc, plural, trip: tripOf, gaps, save, print, redraw, fileName }) {
  let scale = SCALES[0], made = null, job = null, plan = null, trouble = '';
  const planned = (p) => { const t = tripOf(p); if (!t?.lines.length) return null; const points = onGrid(t.lines), pages = layOut(points, scale); return { ...t, points, pages }; };
  const keyOf = (t) => JSON.stringify([scale, t.name, t.dates, t.days, t.stops, t.points.length, t.pages]);
  function clear() { for (const p of made?.pages ?? []) URL.revokeObjectURL(p.url); made = null; }
  function stop() { job?.ctl.abort(); job = null; }
  function view(p) {
    if (plan !== p) { stop(); clear(); trouble = ''; plan = p; }
    const back = '<button class="back" data-toplan>Back to the plan</button><h2>Paper maps</h2>', t = planned(p);
    if (!t) return `${back}<p>${tripOf(p) ? 'Add your road end and huts to the plan first, so there is a way to draw.' : 'The tracks are still loading. If you have no reception and this area is not saved, try again when you are online.'}</p>`;
    const n = t.pages.length + (t.pages.length > 1 ? 1 : 0), stale = made && made.key !== keyOf(t);
    if (stale) clear();
    return `${back}<p>A4 pages of the topo map with your way, your huts and the grid on them, for when the phone is flat.</p>
      <h3>Size</h3><div class="seg">${SCALES.map((s) => `<button data-paperscale="${s}" aria-pressed="${scale === s}">1:${s.toLocaleString('en-NZ')}</button>`).join('')}</div>
      <p><small>${scale === 50000 ? 'The same as a Topo50 map: 2 cm is 1 km.' : 'Twice as large and easier to read, but more pages: 4 cm is 1 km.'}</small></p>
      ${gaps(p)}
      ${n > MOST ? `<p class="access">This would take ${n} pages. ${scale === SCALES[0] ? 'Split the plan into shorter ones to print it' : 'Choose the smaller size'}, as ${MOST} is the most.</p>`
    : made ? `${made.missing ? '<p class="access" role="status"><b>Part of the map could not be fetched</b>, so it is blurry or grey on these pages. Try again with a connection, or save this area\'s maps first.</p><button class="alt" data-papermake>Try again</button>' : ''}
      <div class="pick"><button class="alt" data-paperprint>Print</button><button class="go" data-papersave>Save as PDF</button></div>
      <p><small>Print at actual size or 100%, not "fit to page", so distances measure true. ${made.pages.some((x) => x.wide) ? 'Some pages lie on their side. ' : ''}Carry them in a plastic sleeve.</small></p>
      <div class="papermaps">${made.pages.map((x) => `<img src="${x.url}" width="${x.w}" height="${x.h}" alt="${esc(x.alt)}">`).join('')}</div>`
      : job ? `<p role="status" id="paperstep">${esc(job.say)}</p><progress id="paperbar" max="1" value="${job.done}"></progress><button class="alt" data-paperstop>Stop</button>`
        : `${trouble ? `<p class="access" role="status">${esc(trouble)}</p>` : ''}<button class="go" data-papermake>Make ${n === 1 ? 'the page' : `${plural(n, 'page')}`}</button>${n > 1 ? `<p><small>An overview with your days on it, then ${plural(t.pages.length, 'map')} in walking order.</small></p>` : ''}`}`;
  }
  async function make(p) {
    const t = planned(p);
    if (!t || job) return;
    clear(); trouble = '';
    const ctl = new AbortController(), mine = job = { ctl, say: 'Getting the map ready…', done: 0 }, key = keyOf(t);
    redraw();
    const show = () => { const bar = document.getElementById('paperbar'), words = document.getElementById('paperstep'); if (job === mine && bar) { bar.value = mine.done; if (words.textContent !== mine.say) words.textContent = mine.say; } };
    const out = [];
    let missing = 0;
    try {
      await Promise.all(['600', '700'].map((w) => document.fonts.load(`${w} 30px 'Barlow Condensed'`, 'Aā°'))).catch(() => {});
      const list = [...(t.pages.length > 1 ? [[frontOf(t.points, t.pages), -1]] : []), ...t.pages.map((q, i) => [q, i])];
      for (const [i, [page, no]] of list.entries()) {
        const all = tilesOn(page, zoomFor(page)).length;
        let n = 0;
        mine.say = `Drawing page ${i + 1} of ${list.length}…`; show();
        const drawn = await drawPage(t, page, t.pages, no, { signal: ctl.signal, tick() { mine.done = (i + ++n / all * 0.95) / list.length; show(); } });
        const { canvas } = drawn, blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.86)), w = canvas.width, h = canvas.height;
        canvas.width = canvas.height = 0; // gives the memory back
        if (!blob) throw new Error('No picture');
        missing += drawn.missing;
        out.push({ blob, w, h, wide: page.kind === 'wide', url: URL.createObjectURL(blob), alt: no < 0 ? 'Overview of the whole way, with the days' : `Map ${no + 1} of ${t.pages.length}` });
        ctl.signal.throwIfAborted();
      }
      made = { key, pages: out, missing, name: t.name };
    } catch (e) {
      for (const x of out) URL.revokeObjectURL(x.url);
      if (ctl.signal.aborted) return;
      console.warn('Paper map', e);
      trouble = 'The pages could not be drawn. Close other apps or tabs and try again.';
    } finally { if (job === mine) { job = null; redraw(); } }
  }
  async function pdf() {
    const { pages, name } = made, list = [];
    for (const x of pages) list.push({ jpeg: new Uint8Array(await x.blob.arrayBuffer()), w: x.w, h: x.h, wide: x.wide });
    save(new Blob([pdfOf(list, `${name} maps`)], { type: 'application/pdf' }), `${fileName(name)}-maps.pdf`);
  }
  return {
    view,
    /** Does what a button on the page asks. Returns whether it was one of ours. */
    press(d, p) {
      if (d.paperscale) { if (+d.paperscale !== scale) { stop(); clear(); trouble = ''; scale = +d.paperscale; } redraw(); }
      else if ('papermake' in d) make(p);
      else if ('paperstop' in d) { stop(); redraw(); }
      else if ('papersave' in d) { if (made) pdf(); }
      else if ('paperprint' in d) { if (made) print(made.pages.map((x) => `<div class="mapsheet${x.wide ? ' side' : ''}"><img src="${x.url}" alt=""></div>`).join(''), `${made.name} maps`); }
      else return false;
      return true;
    },
  };
}
