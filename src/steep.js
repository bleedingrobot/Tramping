// How steep the ground is, baked by scripts/bake_steep.py from the heights behind the maps, and the hardest climbs of a plan.
import { grab } from './early.js';
import { distance, MAPS, regionById } from './geo.js';
import { project } from './land.js';

const SHADE = 3, STRIP = 1024, FAR = 8; // degrees to a grey, dots to a strip and zoom 12 pixels to a dot of the whole country, as in the script
const MOST = 6; // areas kept at once: a large one is 28 MB
/** From this many degrees: the colour, what it is called and what it is like to walk on. */
export const BANDS = [
  { from: 15, color: '#f2cf4a', name: 'Steep', say: 'Slow going. A track may start to zigzag.' },
  { from: 25, color: '#ea7f8c', name: 'Very steep', say: 'Hard work without a track, and slippery when wet.' },
  { from: 35, color: '#a5308a', name: 'Hands and feet', say: 'As steep as house stairs or steeper. You would be holding on to things.' },
  { from: 45, color: '#3f1466', name: 'Near bluffs', say: 'Expect bluffs in it. Few tracks go straight up ground like this.' },
];
export const bandOf = (deg) => BANDS.findLast((b) => deg >= b.from) ?? null;
export const CLIMB = '#a5308a';

// ---- The ground ------------------------------------------------------------
/** The whole country as an area of its own, for when the map is far out. */
const whole = (() => {
  const low = (k) => Math.floor(Math.min(...MAPS.map((r) => r[k])) / FAR) * FAR, x0 = low('x0'), y0 = low('y0');
  return { id: 'nz', x0, y0, step: FAR, w: Math.ceil((Math.max(...MAPS.map((r) => r.x0 + r.w)) - x0) / FAR), h: Math.ceil((Math.max(...MAPS.map((r) => r.y0 + r.h)) - y0) / FAR) };
})();
const frameOf = (id) => { if (id === 'nz') return whole; const { x0, y0, w, h } = regionById(id); return { id, x0, y0, step: 1, w, h }; };
/** How many strips an area's picture comes in. */
export const strips = (id) => Math.ceil(frameOf(id).h / STRIP);
const url = (name) => `${import.meta.env?.BASE_URL ?? '/'}steep/${name}`;

async function readSlopes(id) {
  const f = frameOf(id), cells = new Uint8Array(f.w * f.h);
  const files = await Promise.all(Array.from({ length: strips(id) }, async (_, n) => { const r = await grab(url(`${id}_${n}.webp`)); if (!r.ok) throw new Error('The slopes did not load'); return r.blob(); }));
  const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true });
  for (const [n, file] of files.entries()) { // one at a time, so a phone never holds all of them unpacked
    const img = await createImageBitmap(file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    c.width = img.width; c.height = img.height;
    ctx.drawImage(img, 0, 0); img.close();
    const d = ctx.getImageData(0, 0, c.width, c.height).data, at = n * STRIP * f.w;
    for (let i = 0; i < d.length; i += 4) cells[at + (i >> 2)] = d[i];
  }
  c.width = c.height = 0;
  return { ...f, cells };
}
const got = new Map(); // the newest last
/** An area's slopes: { id, x0, y0, step, w, h, cells }, with a grey for each dot. Throws if they are not on this device and there is no reception. */
export function loadSlopes(id) {
  const job = got.get(id) ?? readSlopes(id);
  got.delete(id); got.set(id, job);
  job.catch(() => { if (got.get(id) === job) got.delete(id); });
  for (const old of got.keys()) if (got.size > MOST + 1 && old !== 'nz' && old !== id) got.delete(old);
  return job;
}

/** The slope at a dot of an area's picture and the parts between dots, in degrees. */
function slopeIn({ cells, w, h }, x, y) {
  const u = Math.min(w - 1.001, Math.max(0, x)), v = Math.min(h - 1.001, Math.max(0, y)), c = u | 0, r = v | 0, a = u - c, b = v - r, i = r * w + c;
  return ((cells[i] * (1 - a) + cells[i + 1] * a) * (1 - b) + (cells[i + w] * (1 - a) + cells[i + w + 1] * a) * b) * SHADE;
}
/** How steep a place is, in degrees, or null if none of the loaded areas has it. */
export function steepAt(areas, lat, lon) {
  const [px, py] = project(lat, lon);
  for (const a of areas) {
    const x = (px - a.x0) / a.step, y = (py - a.y0) / a.step;
    if (a.step === 1 && x >= 0 && y >= 0 && x < a.w && y < a.h) return slopeIn(a, x - 0.5, y - 0.5);
  }
  return null;
}
const halves = new WeakMap();
/** The same picture at half the detail, each dot the average of four. */
function half(a) {
  if (!halves.has(a)) {
    const w = a.w >> 1, h = a.h >> 1, cells = new Uint8Array(w * h), from = a.cells;
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w, j = 2 * y * a.w; x < w; x++, i++, j += 2) cells[i] = (from[j] + from[j + 1] + from[j + a.w] + from[j + a.w + 1] + 2) >> 2;
    halves.set(a, { ...a, w, h, step: a.step * 2, cells });
  }
  return halves.get(a);
}
/** Paints the slopes onto a canvas, taking the same settings as paintLand in land.js. */
export function paintSteep(ctx, areas, { x, y, scale, wash = 0.5 }) {
  const { width: w, height: h } = ctx.canvas, img = ctx.createImageData(w, h), dots = new Uint32Array(img.data.buffer);
  const inks = new Uint32Array(91); // for each degree. The darkest are washed a little less thinly, so the steepest ground stands out
  for (let d = 0; d < 91; d++) { const b = bandOf(d); if (b) inks[d] = (Math.round(255 * Math.min(1, wash * (b.from >= 45 ? 1.3 : 1))) << 24 | parseInt(b.color.slice(5, 7) + b.color.slice(3, 5) + b.color.slice(1, 3), 16)) >>> 0; }
  let any = false;
  for (const area of [...areas].sort((p, q) => q.step - p.step)) { // the country first, and the areas over it
    let a = area;
    while (a.step * scale < 1.4 && Math.min(a.w, a.h) > 3) a = half(a);
    const l = Math.max(0, Math.ceil((a.x0 - x) * scale)), t = Math.max(0, Math.ceil((a.y0 - y) * scale));
    const r = Math.min(w, Math.floor((a.x0 + a.w * a.step - x) * scale)), b = Math.min(h, Math.floor((a.y0 + a.h * a.step - y) * scale));
    if (l >= r || t >= b) continue;
    any = true;
    const at = (n, from, corner, most) => Math.min(most - 1.001, Math.max(0, ((n + 0.5) / scale + from - corner) / a.step - 0.5));
    const cols = new Int32Array(r - l), parts = new Float32Array(r - l), { cells } = a;
    for (let i = l; i < r; i++) { const u = at(i, x, a.x0, a.w); cols[i - l] = u; parts[i - l] = u - (u | 0); }
    for (let j = t; j < b; j++) {
      const v = at(j, y, a.y0, a.h), row = (v | 0) * a.w, f = v - (v | 0);
      for (let i = l, k = j * w + l; i < r; i++, k++) {
        const c = row + cols[i - l], e = parts[i - l];
        const up = cells[c] + (cells[c + 1] - cells[c]) * e, down = cells[c + a.w] + (cells[c + a.w + 1] - cells[c + a.w]) * e;
        dots[k] = inks[(up + (down - up) * f) * SHADE | 0];
      }
    }
  }
  if (any) ctx.putImageData(img, 0, 0);
  return any;
}

// ---- Climbs ----------------------------------------------------------------
const APART = 25; // metres between heights
const DROP = 40; // metres down that end a climb
const EASY = 0.07; // a slope this gentle is no climb: each metre along takes this much off what a climb counts for
const LEAST = 100; // metres up
/** The heights along a line, out of its text in an area's file. */
export function readLine(text) {
  const out = [];
  for (let i = 0, last = 0; i < text.length;) {
    let n = 0, shift = 0, c;
    do { c = text.charCodeAt(i++) - 63; n |= (c & 31) << shift; shift += 5; } while (c >= 32);
    out.push(last += n & 1 ? ~(n >> 1) : n >> 1);
  }
  return out;
}
const lines = new Map();
/** The heights along each track of an area, in the order of its network's lines. */
export function loadHills(id) {
  if (!lines.has(id)) {
    const job = fetch(url(`${id}.json`)).then((r) => { if (!r.ok) throw new Error('The heights did not load'); return r.json(); }).then((d) => d.lines);
    lines.set(id, job);
    job.catch(() => lines.delete(id));
  }
  return lines.get(id);
}
const between = (list, f) => { const at = Math.min(1, Math.max(0, f)) * (list.length - 1), i = Math.min(list.length - 2, at | 0); return i < 0 ? list[0] : list[i] + (list[i + 1] - list[i]) * (at - i); };
/** A part of a way cut every 25 m: [{ m, alt, lat, lon }], where alt is null if nobody knows it. heights(edge) gives those along a line of the network. */
function walkPart({ points, edge, turned }, heights) {
  const far = [0];
  for (let i = 1; i < points.length; i++) far.push(far[i - 1] + distance(...points[i - 1], ...points[i]));
  const all = far.at(-1), n = Math.max(1, Math.round(all / APART)), cut = edge?.cut, known = edge && heights(cut?.of ?? edge), own = edge?.high, out = [];
  for (let k = 0, i = 0; k <= n; k++) {
    const m = all * k / n;
    while (i < points.length - 2 && far[i + 1] < m) i++;
    const f = far[i + 1] > far[i] ? (m - far[i]) / (far[i + 1] - far[i]) : 0, p = points[i], q = points[i + 1] ?? p;
    const along = turned ? all - m : m; // from the end the line itself starts at
    let alt = null;
    if (known) alt = between(known, cut ? cut.from + (cut.to - cut.from) * Math.min(1, Math.max(0, (along - cut.a) / Math.max(1, all - cut.a - cut.b))) : along / (all || 1));
    else if (own) { const [a, b] = turned ? [own[own.length - 1 - i], own[own.length - 2 - i]] : [own[i], own[i + 1]]; if (a != null) alt = a + ((b ?? a) - a) * f; }
    out.push({ m, alt, lat: p[0] + (q[0] - p[0]) * f, lon: p[1] + (q[1] - p[1]) * f });
  }
  return out;
}
const GAP = 600; // metres of unknown height that may be guessed across
/** A day's way as one line of heights, eased a little because a mapped track is seldom exactly where the real one is. Where heights are missing for long, a new piece starts. */
export function profileOf(parts, heights) {
  const all = [];
  let m = 0;
  for (const p of parts) { const some = walkPart(p, heights); for (const [i, s] of some.entries()) if (i || !all.length) all.push({ ...s, m: m + s.m }); m += some.at(-1).m; }
  const pieces = [];
  let last = null;
  for (const s of all) {
    if (s.alt === null) continue;
    if (!last || s.m - last.m > GAP) pieces.push([]);
    pieces.at(-1).push(last = s);
  }
  for (const piece of pieces) for (let turn = 0; turn < 2; turn++) {
    const was = piece.map((s) => s.alt);
    piece.forEach((s, i) => { let sum = 0, n = 0; for (let k = Math.max(0, i - 2); k <= Math.min(was.length - 1, i + 2); k++) { sum += was[k]; n++; } s.alt = sum / n; });
  }
  return { m, pieces: pieces.filter((p) => p.length > 4) };
}
/** The stretch between two places of a line that climbs the most for its length: { from, to, score }. */
function best(line, from, to) {
  let top = { score: 0 }, start = from;
  const worth = (i) => line[i].alt - EASY * line[i].m;
  for (let i = from + 1; i <= to; i++) {
    if (worth(i) < worth(start)) start = i;
    else if (worth(i) - worth(start) > top.score) top = { from: start, to: i, score: worth(i) - worth(start) };
  }
  return top;
}
const STEEPEST = 100; // metres that the steepest part is measured over
/** The climbs along a piece of a way, in order: { from, to, up, m, slope, most, high, score, points }, with from and to in metres along the day and the slopes in degrees. */
export function climbsOn(line) {
  const out = [], degrees = (rise, run) => Math.atan2(rise, run) * 180 / Math.PI;
  const look = (from, to) => {
    if (to - from < 4) return;
    const b = best(line, from, to);
    if (!b.score) return;
    const p = line[b.from], q = line[b.to], up = q.alt - p.alt;
    if (up < LEAST) return;
    let most = 0;
    for (let i = b.from, j = i; i <= b.to; i++) { while (j < b.to && line[j].m - line[i].m < STEEPEST) j++; if (line[j].m - line[i].m >= STEEPEST * 0.9) most = Math.max(most, degrees(line[j].alt - line[i].alt, line[j].m - line[i].m)); }
    out.push({ from: p.m, to: q.m, m: q.m - p.m, up, high: q.alt, slope: degrees(up, q.m - p.m), most, score: b.score, points: line.slice(b.from, b.to + 1).map((s) => [s.lat, s.lon]) });
    look(from, b.from); look(b.to, to);
  };
  let low = 0, high = 0;
  for (let i = 1; i < line.length; i++) {
    if (line[i].alt > line[high].alt) high = i;
    if (line[high].alt - line[i].alt > DROP) { look(low, high); low = high = i; } else if (line[i].alt < line[low].alt && low === high) low = high = i;
  }
  look(low, high);
  return out.sort((a, b) => a.from - b.from);
}
/** The same for the ways down. */
export function descentsOn(line) {
  const end = line.at(-1).m;
  return climbsOn([...line].reverse().map((s) => ({ ...s, m: end - s.m }))).map((c) => ({ ...c, from: end - c.to, to: end - c.from, points: c.points.reverse() })).sort((a, b) => a.from - b.from);
}
const SHOWN = 5;
/** The hardest climbs of a plan in walking order, its steepest long way down and the shape of each day. legs: [{ day, leg, way }]. */
export function hardest(legs, heights) {
  const days = [], climbs = [], downs = [];
  for (const l of legs) {
    if (!l.way) { if (days.at(-1)?.day === l.day) days.at(-1).shut = true; continue; } // what follows starts anew
    let d = days.at(-1);
    if (d?.day !== l.day || d.shut) days.push(d = { day: l.day, parts: [], before: d?.day === l.day });
    d.parts.push(...l.way.parts); d.to = l.leg.to;
  }
  for (const d of days) {
    Object.assign(d, profileOf(d.parts, heights));
    for (const p of d.pieces) {
      climbs.push(...climbsOn(p).map((c) => ({ ...c, day: d.day, part: d })));
      downs.push(...descentsOn(p).map((c) => ({ ...c, day: d.day, part: d })));
    }
  }
  const top = [...climbs].sort((a, b) => b.score - a.score).slice(0, SHOWN), down = downs.filter((c) => c.slope >= 10).sort((a, b) => b.score - a.score)[0];
  return { days, climbs: climbs.filter((c) => top.includes(c)).map((c, i) => ({ ...c, no: i + 1, worst: c === top[0] })), down: down ?? null, known: days.some((d) => d.pieces.length) };
}

/** The sign at the foot of a climb. */
export const climbSign = (c) => `<svg viewBox="0 0 24 24" class="climbsign" aria-hidden="true"><path class="b" d="M12 1.5 23 21.5H1z"/><text x="12" y="18.6" text-anchor="middle">${c.no}</text></svg>`;

const BALDWIN = 19.2; // degrees: the steepest part of Baldwin Street, 34.8% by Guinness World Records
const far = (m) => (m < 950 ? `${Math.round(m / 50) * 50}\u00a0m` : `${(m / 1000).toFixed(1)}\u00a0km`);
const tens = (m) => Math.round(m / 10) * 10;
const feel = (deg) => (deg >= BALDWIN ? 'Steeper all the way than Baldwin Street in Dunedin, the steepest street in the world' : deg >= 14 ? 'Very steep' : deg >= 9 ? 'Steep' : 'A steady climb');

/** The pages and words. */
export function createSteep({ esc, metres, look, ui, networks, planLegs, show, drawLines, drawAlong, openPlan }) {
  const slopes = new Map(), hills = new Map(); // area -> its slopes, or its heights along the tracks: null if they did not load
  const found = new WeakMap(); // a plan -> { key, all }
  const chip = (b) => `<i class="lot" style="--c:${b.color}"></i>`;

  // ---- The layer
  const loaded = () => [...slopes.values()].filter(Boolean);
  /** Loads the slopes of the areas in view, the nearest first. */
  async function see(ids, drawn) {
    if (!look.steep) return;
    for (const id of ['nz', ...ids.slice(0, MOST)]) {
      if (slopes.get(id)) { const a = slopes.get(id); slopes.delete(id); slopes.set(id, a); continue; }
      const a = await loadSlopes(id).catch(() => null);
      slopes.delete(id); slopes.set(id, a);
      for (const old of slopes.keys()) if (slopes.size > MOST + 1 && old !== 'nz' && !ids.slice(0, MOST).includes(old)) slopes.delete(old);
      if (a && look.steep) drawn();
    }
  }
  /** What the pop-up says about a place. */
  function spot(lat, lon) {
    const deg = steepAt(loaded(), lat, lon), more = '<button class="rockmore" data-steep>What the colours mean</button>';
    if (deg === null) return `<b>Steepness not known here</b><p>This part of the map has not loaded.</p>`;
    const b = bandOf(deg);
    return `<b>${b ? chip(b) : ''}About ${Math.round(deg)}°${b ? `: ${b.name.toLowerCase()}` : ''}</b><p>${b ? b.say : deg < 5 ? 'Flat, or close to it.' : 'Easy to moderate ground.'}</p>${more}`;
  }

  // ---- Climbs on a plan
  async function need(id) {
    if (hills.has(id)) return;
    hills.set(id, undefined);
    hills.set(id, await loadHills(id).catch(() => null));
    const p = openPlan();
    if (p?.region === id) { drawAlong(p); drawLines(); }
  }
  /** The climbs of a plan, or null until its tracks and their heights are here. */
  function of(p) {
    const net = networks[p.region], known = hills.get(p.region);
    if (!look.climbs || !net) return null;
    if (!known) { if (known === undefined) need(p.region); return null; }
    const legs = planLegs(p), key = legs.map((l) => [l.day, l.leg.from, l.leg.to, l.way?.km].join()).join('|');
    if (found.get(p)?.key !== key) {
      if (!net.high) { net.high = new Map(); if (known.length === net.lines.length) net.lines.forEach((e, i) => net.high.set(e, known[i])); }
      const read = new Map(), heights = (e) => { if (!read.has(e)) { const t = net.high.get(e); read.set(e, t ? readLine(t) : null); } return read.get(e); };
      found.set(p, { key, all: hardest(legs, heights) });
    }
    return found.get(p).all;
  }
  /** The climbs of the plan on the maps, as more legs for showPlan. */
  const linesOf = (p) => (of(p)?.climbs ?? []).map((c) => ({ tint: CLIMB, way: { parts: [{ points: c.points, formed: true }] } }));
  let marked = '';
  /** The signs at the foot of each climb of the plan that is open. The stops of an explorers' journey use the same signs, so they are left alone. */
  function drawMarks(again) {
    if (ui.open?.journey) { marked = 'journey'; return; }
    const p = openPlan(), list = (p && of(p)?.climbs) || [], now = list.map((c) => `${c.points[0]} ${c.no}`).join('|');
    if (!again && now === marked) return;
    marked = now;
    show('setSteps', list.map((c) => ({ id: `climb-${c.no}-${c.points[0]}`, step: true, climb: true, no: c.no, lat: c.points[0][0], lon: c.points[0][1], name: `${metres(tens(c.up))} up` })));
  }
  /** The shape of the whole way, with its climbs coloured in. */
  function drawing({ days, climbs }) {
    const pieces = [];
    let m = 0;
    for (const d of days) { d.start = m; for (const p of d.pieces) pieces.push(p.map((s) => [m + s.m, s.alt])); m += d.m; }
    const every = pieces.flat(), lo = Math.min(...every.map((s) => s[1])), hi = Math.max(...every.map((s) => s[1])), span = Math.max(200, hi - lo), W = 340, H = 138, floor = H - 20;
    const x = (v) => 6 + v / m * (W - 12), y = (v) => floor - 8 - (v - lo) / span * 78, path = (s) => s.map(([a, b]) => `${x(a).toFixed(1)} ${y(b).toFixed(1)}`).join('L'), land = (s) => `M${path(s)}L${x(s.at(-1)[0]).toFixed(1)} ${floor}L${x(s[0][0]).toFixed(1)} ${floor}Z`;
    const thin = (s) => { const n = Math.max(1, Math.floor(s.length / 340)); return s.filter((_, i) => i % n === 0 || i === s.length - 1); };
    let last = -99;
    const marks = climbs.map((c) => {
      const a = c.part.start + c.from, b = c.part.start + c.to, s = thin(pieces.flatMap((p) => p.filter(([v]) => v >= a - 1 && v <= b + 1))), at = Math.min(W - 9, Math.max(9, last + 17, x((a + b) / 2)));
      last = at;
      return `<path d="${land(s)}" class="up"/><path d="M${path(s)}" class="upedge"/><path d="M${at.toFixed(1)} ${(y(c.high) - 8).toFixed(1)}V22" class="lead"/><g transform="translate(${(at - 8.5).toFixed(1)} 3) scale(.71)">${climbSign(c).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>`;
    }).join('');
    const firsts = days.filter((d) => !d.before), many = firsts.length > 1;
    const ends = many ? firsts.map((d, i) => { const from = x(d.start), to = i + 1 < firsts.length ? x(firsts[i + 1].start) : W - 6; return `${i ? `<path d="M${from.toFixed(1)} 26V${floor}" class="day"/>` : ''}${to - from > 13 ? `<text x="${((from + to) / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle">${to - from > 40 ? 'Day ' : ''}${d.day + 1}</text>` : ''}`; }).join('') : `<text x="6" y="${H - 4}">${metres(Math.round(lo))} at the lowest</text><text x="${W - 6}" y="${H - 4}" text-anchor="end">${(m / 1000).toFixed(1)} km</text>`;
    return `<svg class="climbshape climbsign" viewBox="0 0 ${W} ${H}" role="img" aria-label="Heights along the way, from ${metres(Math.round(lo))} to ${metres(Math.round(hi))}, with ${climbs.length} climb${climbs.length === 1 ? '' : 's'} marked">${pieces.map((p) => `<path d="${land(thin(p))}" class="land"/><path d="M${path(thin(p))}" class="edge"/>`).join('')}${ends}${marks}</svg>`;
  }
  /** For a plan's page. */
  function onPlan(p) {
    if (!look.climbs || !networks[p.region]) return '';
    if (hills.get(p.region) === null) return '<p><small>Climbs were not checked, as this area\'s heights are not saved on this device.</small></p>';
    const all = of(p);
    if (!all?.known) return '';
    const { climbs, down, days } = all, many = p.days.length > 1, gaps = planLegs(p).some((l) => l.from && l.to && !l.way);
    const when = (c) => `${many ? `Day ${c.day + 1}, ` : ''}${c.from < 100 ? `${many ? 'from' : 'From'} the start` : `${many ? 'from' : 'From'} ${far(c.from)} in`}`;
    const rows = climbs.map((c) => `<li><button data-climb="${c.no}" aria-label="Show climb ${c.no} on the map">${climbSign(c)}<span><b>${metres(tens(c.up))} up in ${far(c.m)}</b>${climbs.length > 1 && c.worst ? '<em>The hardest</em>' : ''}<small>${when(c)}, up to ${metres(tens(c.high))}.</small><small>${feel(c.slope)}: ${Math.round(c.slope)}° on average${c.most > c.slope + 3 ? `, and about ${Math.round(c.most)}° for the steepest 100 m` : ''}.</small></span></button></li>`).join('');
    return `<section class="climbs"><h3>${climbs.length > 1 ? 'Hardest climbs' : climbs.length ? 'The big climb' : 'Climbs'}</h3>${days.some((d) => d.pieces.length) ? drawing(all) : ''}
      ${climbs.length ? `<ol>${rows}</ol>` : `<p>None of ${LEAST} m or more that is steep.</p>`}
      ${down ? `<p><b>Steepest way down:</b> ${metres(tens(down.up))} in ${far(down.m)}, ${when(down).replace(/^F/, 'f').replace(/^D/, 'd')}. That is ${Math.round(down.slope)}° on average${down.slope >= 14 ? ', so your knees will know about it' : ''}.</p>` : ''}
      <button class="alt" data-steepway>${look.steep ? 'See the steepness on the map' : 'Colour the map by steepness'}</button>
      <p><small>Worked out from 20 m contours, so short steps and bluffs don't show.${gaps ? ' Legs with no mapped track are left out.' : ''} <button class="link" data-steep>About steepness</button></small></p></section>`;
  }
  /** The page behind the colours. */
  function view() {
    return `<button class="back" data-back>Done</button><h2>How steep is it?</h2>
      <p>The ground coloured by how steep it is, so you can see where the hard work will be.</p>
      <button class="switch" role="switch" aria-checked="${look.steep}" data-switch="steep"><span>Show it on the maps<small>Tap a spot to see how steep it is. Access land and rock colours step aside while this is on.</small></span><i></i></button>
      <button class="switch" role="switch" aria-checked="${look.climbs}" data-switch="climbs"><span>Climbs on plans<small>The hardest climbs of a plan, on its page and on the maps</small></span><i></i></button>
      <h3>What the colours mean</h3><ul class="landkey"><li><i class="lot" style="--c:#b9c4a6;background:none"></i><span><b>No colour: under 15°</b><small>Flat to moderate ground.</small></span></li>${BANDS.map((b, i) => `<li>${chip(b)}<span><b>${b.name}: ${BANDS[i + 1] ? `${b.from} to ${BANDS[i + 1].from}°` : `over ${b.from}°`}</b><small>${b.say}</small></span></li>`).join('')}</ul>
      <p>For comparison, the steepest part of Baldwin Street in Dunedin is 19°, and stairs in a house are often around 35°. A track is usually gentler than the ground it crosses, because it zigzags or goes across the slope.</p>
      <p class="access"><b>It shows effort, not safety.</b> It is worked out from the 20 m contours of the Topo50 maps, one spot every 30 m or so. Bluffs lower than about 20 m don't show, and neither do slips, windfall or how slippery it is. Don't pick a way off the track by these colours, and don't use them to judge avalanche danger.</p>
      <h3>How climbs are chosen</h3><p>A climb is ${LEAST} m or more up, without losing more than ${DROP} m on the way. The higher and the steeper, the harder it counts. A plan shows its hardest ${SHOWN}, in the order you meet them.</p>
      <p><small>Heights: Mapzen's Terrain Tiles, with New Zealand data from LINZ, CC BY 4.0. It works without reception in the areas you keep.</small></p>`;
  }
  return { see, loaded, spot, linesOf, drawMarks, onPlan, view, climb: (p, no) => of(p)?.climbs.find((c) => c.no === +no) };
}
