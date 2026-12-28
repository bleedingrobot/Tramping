// Where a phone is likely to have a signal, baked by scripts/bake_signal.py from where the cell towers are and the shape of the land.
import { distance, regionById } from './geo.js';

const WORLD = 256 * 4096; // zoom 12 pixels, the measure the areas are cut in
const SHORT = 0.15; // km: the shortest stretch of a way worth telling
export const COLOR = '#1d4ed8', PALE = '#dbe6fb';

const project = (lat, lon) => {
  const s = Math.sin(lat * Math.PI / 180);
  return [(lon + 180) / 360 * WORLD, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD];
};
const unproject = (x, y) => [Math.atan(Math.sinh(Math.PI * (1 - 2 * y / WORLD))) * 180 / Math.PI, x / WORLD * 360 - 180];

/** Each row is how many runs it has and how long each is, off and on by turns from off. 0 runs is the row above again. */
function mark(cells, w, h, text) {
  let i = 0;
  const next = () => { let n = 0, shift = 0, c; do { c = text.charCodeAt(i++) - 63; n |= (c & 31) << shift; shift += 5; } while (c >= 32); return n; };
  for (let y = 0, last = []; y < h; y++) {
    const runs = next();
    if (runs) last = Array.from({ length: runs }, next);
    last.reduce((x, n, k) => { if (k % 2) for (let j = x; j < x + n; j++) cells[j]++; return x + n; }, y * w);
  }
}
/** Unpacks an area's file: { id, date, made, step, w, h, x0, y0, mpp, cells }, where cells has a 2 for each square where a signal is likely, a 1 where it is possible and a 0 where none is expected, row by row. */
export function readSignal(id, { date, made, step, maybe, rows }) {
  const r = regionById(id), w = Math.ceil(r.w / step), h = Math.ceil(r.h / step), cells = new Uint8Array(w * h);
  mark(cells, w, h, maybe); mark(cells, w, h, rows);
  return { id, date, made, step, w, h, x0: r.x0, y0: r.y0, mpp: r.mpp, cells };
}
const got = new Map();
/** An area's signal. Throws if it is not on this device and there is no reception. */
export function loadSignal(id) {
  if (!got.has(id)) {
    const job = fetch(`${import.meta.env?.BASE_URL ?? '/'}signal/${id}.json`).then((r) => { if (!r.ok) throw new Error('The signal did not load'); return r.json(); }).then((d) => readSignal(id, d));
    got.set(id, job);
    job.catch(() => got.delete(id));
  }
  return got.get(id);
}

/** How good a place is for a signal, as in cells, or null if no loaded area's map takes it in. */
export function signalAt(areas, lat, lon) {
  const [px, py] = project(lat, lon);
  for (const a of areas) {
    const x = Math.floor((px - a.x0) / a.step), y = Math.floor((py - a.y0) / a.step);
    if (x >= 0 && y >= 0 && x < a.w && y < a.h) return a.cells[y * a.w + x];
  }
  return null;
}
/** The nearest place on an area's map that may have a signal, within `far` metres: { m, lat, lon }, or null. */
export function nearestSignal(area, lat, lon, far = 10000) {
  const { x0, y0, step, w, h, cells, mpp } = area, [px, py] = project(lat, lon);
  const cx = Math.floor((px - x0) / step), cy = Math.floor((py - y0) / step), most = Math.ceil(far / (mpp * step));
  let best = Infinity, at = null;
  for (let r = 0; r <= most && r <= best + 1; r++) { // squares going outwards; a corner is further off than a side
    for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) {
      const side = Math.abs(y - cy) === r;
      for (let x = cx - r; x <= cx + r; x += side || !r ? 1 : 2 * r) {
        if (x < 0 || x >= w || !cells[y * w + x]) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d < best) { best = d; at = [x, y]; }
      }
    }
  }
  if (!at || best > most) return null;
  const [la, lo] = unproject(x0 + (at[0] + 0.5) * step, y0 + (at[1] + 0.5) * step);
  return { m: best * mpp * step, lat: la, lon: lo };
}
const STEP = 50; // metres between checks
/** A way cut where a signal at least this good comes and goes: [{ on, from, to }] in km from its start. Stretches too short to tell go with the one before. */
export function alongWay(area, points, least = 1) {
  const runs = [];
  let km = 0;
  const add = (p, moved) => {
    const good = signalAt([area], p[0], p[1]), on = good === null ? null : good >= least, last = runs.at(-1);
    km += moved;
    if (last && (last.on === on || on === null)) last.to = km; else if (on !== null) runs.push({ on, from: last ? last.to : 0, to: km });
  };
  points.forEach((p, i) => {
    if (!i) return add(p, 0);
    const a = points[i - 1], m = distance(a[0], a[1], p[0], p[1]), n = Math.max(1, Math.ceil(m / STEP));
    for (let k = 1; k <= n; k++) add([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n], m / n / 1000);
  });
  const out = [];
  for (const r of runs) {
    const last = out.at(-1);
    if (last && (r.to - r.from < SHORT || last.on === r.on)) last.to = r.to; else out.push({ ...r });
  }
  if (out.length > 1 && out[0].to - out[0].from < SHORT) { out[1].from = 0; out.shift(); }
  return out;
}

const masks = new WeakMap(); // an area's signal -> pictures of where it is likely and of everywhere it may be, one dot to a square
function mask(area, least) {
  if (!masks.has(area)) masks.set(area, []);
  if (!masks.get(area)[least]) {
    const c = document.createElement('canvas'), ctx = c.getContext('2d');
    c.width = area.w; c.height = area.h;
    const img = ctx.createImageData(area.w, area.h), dots = new Uint32Array(img.data.buffer);
    const ink = 0xff000000 | parseInt(COLOR.slice(5, 7) + COLOR.slice(3, 5) + COLOR.slice(1, 3), 16);
    area.cells.forEach((on, i) => { if (on >= least) dots[i] = ink; });
    ctx.putImageData(img, 0, 0);
    masks.get(area)[least] = c;
  }
  return masks.get(area)[least];
}
/** The key's two patterns: blue stripes on a pale tint where a signal is likely, and blue dots with a pale rim where it is possible. They repeat every 16 dots, so that tiles of 256 match up. */
function pattern(ctx, least, dot) {
  const c = document.createElement('canvas'), q = c.getContext('2d'), size = c.width = c.height = 16 * dot;
  q.scale(dot, dot);
  if (least === 2) {
    q.fillStyle = PALE; q.globalAlpha = 0.4; q.fillRect(0, 0, 16, 16);
    q.globalAlpha = 0.85; q.strokeStyle = COLOR; q.lineWidth = 2.2;
    q.beginPath(); for (let k = 0; k <= 40; k += 8) { q.moveTo(k + 4, -4); q.lineTo(k - 20, 20); } q.stroke();
  } else for (const [r, ink, strong] of [[3.1, PALE, 0.8], [2.1, COLOR, 1]]) {
    q.fillStyle = ink; q.globalAlpha = strong;
    for (const [x, y] of [[4, 4], [12, 12]]) { q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); }
  }
  return ctx.createPattern(c, 'repeat');
}
/**
 * Paints the signal over a canvas whose top left is at (x, y) and which has `scale` dots to a zoom 12 pixel. `dot` is how many dots make
 * one on the screen. The 3D map draws the same patterns with signalShader.
 */
export function paintSignal(ctx, areas, { x, y, scale, dot = 1 }) {
  const { width: w, height: h } = ctx.canvas;
  const seen = areas.filter((a) => a.x0 < x + w / scale && a.y0 < y + h / scale && a.x0 + a.w * a.step > x && a.y0 + a.h * a.step > y);
  if (!seen.length) return;
  const part = (least) => {
    const c = document.createElement('canvas'), on = c.getContext('2d');
    c.width = w; c.height = h;
    for (const a of seen) { // only the part in view, with a square to spare so that neighbouring tiles meet
      const k = a.step * scale, l = Math.max(0, Math.floor((x - a.x0) / a.step) - 1), t = Math.max(0, Math.floor((y - a.y0) / a.step) - 1);
      const wide = Math.min(a.w - l, Math.ceil(w / k) + 3), high = Math.min(a.h - t, Math.ceil(h / k) + 3);
      on.drawImage(mask(a, least), l, t, wide, high, (a.x0 + l * a.step - x) * scale, (a.y0 + t * a.step - y) * scale, wide * k, high * k);
    }
    on.globalCompositeOperation = 'source-in'; // the pattern, only where the signal is
    on.fillStyle = pattern(on, least, dot);
    on.fillRect(0, 0, w, h);
    return c;
  };
  const sure = part(2), all = part(1), rest = all.getContext('2d');
  rest.globalCompositeOperation = 'destination-out'; // so the two do not add up
  for (const a of seen) rest.drawImage(mask(a, 2), (a.x0 - x) * scale, (a.y0 - y) * scale, a.w * a.step * scale, a.h * a.step * scale);
  ctx.drawImage(all, 0, 0);
  ctx.drawImage(sure, 0, 0);
}
/** An area's signal as a picture for the 3D map, two bytes to a square: whether there may be any, and whether it is likely. The bottom row comes first. */
export function signalPicture({ w, h, cells }) {
  const out = new Uint8Array(w * h * 2);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 2) { const good = cells[(h - 1 - y) * w + x]; out[i] = good ? 255 : 0; out[i + 1] = good === 2 ? 255 : 0; }
  return out;
}
const linear = (hex) => `vec3(${[1, 3, 5].map((i) => ((parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2).toFixed(4)).join(', ')})`;
/** The patterns for the 3D map. They lie on the ground and are redrawn finer as the view comes closer, so they stay about as big on the screen. at and far are metres, and px how many metres off a pixel is wide at 1 m. */
export const signalShader = `
  float signalBars(vec2 p, float wide, float px) { float d = abs(fract((p.x + p.y) * 0.7071 / wide) - 0.5), soft = px / wide; return 1.0 - smoothstep(0.17 - soft, 0.17 + soft, d); }
  float signalDots(vec2 p, float wide, float px, float r) { vec2 q = fract(vec2(p.x + p.y, p.x - p.y) * 0.7071 / wide) - 0.5; float soft = px / wide; return 1.0 - smoothstep(r - soft, r + soft, length(q)); }
  vec3 signalOver(vec3 c, vec2 good, vec2 at, float far, float px) {
    float likely = smoothstep(0.4, 0.6, good.g), maybe = smoothstep(0.4, 0.6, good.r) * (1.0 - likely);
    if (likely + maybe < 0.01) return c;
    float pen = far * px, level = log2(pen * 9.0), low = exp2(floor(level)), part = smoothstep(0.35, 0.65, fract(level));
    if (likely > 0.0) {
      float bars = mix(signalBars(at, low, pen), signalBars(at, low * 2.0, pen), part);
      c = mix(c, mix(mix(c, ${linear(PALE)}, 0.4), ${linear(COLOR)}, bars * 0.9), likely);
    }
    if (maybe > 0.0) {
      float rim = mix(signalDots(at, low * 1.2, pen, 0.33), signalDots(at, low * 2.4, pen, 0.33), part), dots = mix(signalDots(at, low * 1.2, pen, 0.22), signalDots(at, low * 2.4, pen, 0.22), part);
      c = mix(c, mix(mix(c, ${linear(PALE)}, rim * 0.8), ${linear(COLOR)}, dots), maybe);
    }
    return c;
  }`;

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const toward = (a, b) => WAYS[Math.round((Math.atan2((b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI + 360) / 45) % 8];
const long = (km) => (km < 0.95 ? `${Math.max(50, Math.round(km * 20) * 50)}\u00a0m` : `${km.toFixed(1)}\u00a0km`);
const SAY = ['No phone signal expected here', 'A phone signal is possible here', 'A phone signal is likely here'];
const HINT = 'A tower may be in plain sight, but it is a long way off. It may come and go.';

/** The words and pages. */
export function createSignal({ esc, when, look }) {
  const chip = (good) => `<i class="lot sig${good === 1 ? ' maybe' : ''}" style="--c:${COLOR}"></i>`;
  const closest = (area, at) => {
    const n = nearestSignal(area, at.lat, at.lon);
    return n ? `The nearest place that may have one is about ${long(n.m / 1000)} to the ${toward(at, n)} in a straight line.` : 'There is none within 10 km.';
  };
  /** What the pop-up says about a place. */
  function spot(areas, lat, lon) {
    const area = areas.find((a) => signalAt([a], lat, lon) !== null);
    if (!area) return '<b>Phone signal not known here</b><p>This part of the map has not loaded.</p>';
    const good = signalAt([area], lat, lon);
    return `<b>${good ? chip(good) : ''}${SAY[good]}</b><p>${[closest(area, { lat, lon }), HINT, 'Outdoors, in the open, on at least one network.'][good]}</p>`;
  }
  /** For a hut's page. area is null if it did not load, or undefined while it is loading. */
  function atHut(h, area) {
    if (area === undefined) return '';
    const good = area ? signalAt([area], h.lat, h.lon) : null;
    if (good === null) return '<h3>Phone signal</h3><p><small>Not saved on this device yet.</small></p>';
    return `<h3>Phone signal</h3><p><b>${['None expected at the hut.', 'Possible at the hut.', 'Likely at the hut.'][good]}</b> ${[closest(area, h), HINT, 'Try outside, in the open. It may be from another network than yours.'][good]}</p><button class="link" data-signal>About phone signal</button>`;
  }
  /** For a plan's page. legs: [{ day, leg, way }]. */
  function onPlan(area, legs, days) {
    const ways = legs.filter((l) => l.way);
    if (!ways.length || area === undefined) return '';
    if (!area) return '<p><small>Phone signal was not checked, as this area\'s is not saved on this device.</small></p>';
    const rows = [], sum = (runs) => runs.reduce((s, r) => s + (r.on ? r.to - r.from : 0), 0);
    for (let d = 0; d < days; d++) {
      const mine = ways.filter((l) => l.day === d);
      if (!mine.length) continue;
      const points = mine.flatMap((l) => l.way.parts.flatMap((p) => p.points)), runs = alongWay(area, points);
      if (!runs.length) continue;
      const all = runs.at(-1).to, any = sum(runs), sure = Math.min(any, sum(alongWay(area, points, 2))), last = runs.findLast((r) => r.on);
      const bits = [sure >= SHORT && `likely for ${long(sure)}`, any - sure >= SHORT && `possible for ${long(any - sure)}`].filter(Boolean).join(', ');
      const words = !last ? 'none expected' : sure > all - SHORT ? 'likely all the way'
        : `${bits} of ${long(all)}. ${last === runs.at(-1) ? `The day ends with some, from ${long(last.from)} in` : `The last chance is ${long(last.to)} in`}`;
      rows.push(`<li>${days > 1 ? `<b>Day ${d + 1}</b>, to ${esc(mine.at(-1).leg.to)}: ${words}` : words[0].toUpperCase() + words.slice(1)}.</li>`);
    }
    if (!rows.length) return '';
    return `<div class="signals"><h3>${chip(2)}Phone signal</h3><ul>${rows.join('')}</ul><p><small>An estimate, for a phone out in the open. Distances are along the track.</small></p><button class="alt" data-signalway>See it on the map</button></div>`;
  }
  function view(area) {
    return `<button class="back" data-back>Done</button><h2>Phone signal</h2>
      <p>Where a phone is likely to get a signal, so you know where you can text home.</p>
      <button class="switch" role="switch" aria-checked="${look.signal}" data-switch="signal"><span>Show it on the maps<small>Tap a spot to see whether to expect a signal, and how far off the nearest is</small></span><i></i></button>
      <h3>What the patterns mean</h3><ul class="landkey"><li>${chip(2)}<span><b>Stripes: likely</b><small>A cell tower is in plain sight within 15 km, or the networks say they cover it.</small></span></li>
      <li>${chip(1)}<span><b>Dots: possible</b><small>The nearest tower in plain sight is 15 to 35 km off. Tops are often like this, and can be good.</small></span></li>
      <li><span><b>Plain ground: none expected</b><small> Most valleys are like this. A climb to a ridge or a clearing may change it.</small></span></li></ul>
      <p class="access"><b>Don't count on it in an emergency.</b> This is worked out from maps, not measured. Trees, small gullies and a flat battery are not in it, and some towers are missing. Carry a locator beacon.</p>
      <h3>Which network you are on</h3><p>The map doesn't tell the networks apart, and yours may not be the one that reaches. Each has its own map: <a href="https://one.nz/network/coverage/" target="_blank" rel="noopener">One NZ</a>, <a href="https://www.spark.co.nz/coverage" target="_blank" rel="noopener">Spark</a> and <a href="https://www.2degrees.nz/coverage" target="_blank" rel="noopener">2degrees</a>. A 111 call tries the other networks if yours can't be reached.</p>
      <h3>Texting by satellite</h3><p>Some phones and plans can text by satellite where there is no signal, with a clear view of the sky. This map leaves that out. One NZ says <a href="https://one.nz/sat-data/" target="_blank" rel="noopener">trees can block it, and that you can't call 111 over it</a>. Connect it once in the open before you rely on it.</p>
      <p><small>Worked out for this site${area ? ` on ${esc(when(area.made))}` : ''} from the shape of the land and cell towers on the map of © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. Off conservation land and reserves it adds the networks' own coverage${area ? ` at ${esc(when(area.date))}` : ''}, from the <a href="https://www.comcom.govt.nz/regulated-industries/telecommunications/monitoring-the-telecommunications-market/telecommunications-connectivity-map" target="_blank" rel="noopener">Commerce Commission</a>, CC BY 4.0. It works without reception in the areas you keep.</small></p>`;
  }
  return { spot, atHut, onPlan, view };
}
