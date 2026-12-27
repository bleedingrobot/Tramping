// Land the public has a right to walk on, baked by scripts/bake_land.py from the Outdoor Access Commission's data.
import { onMap, regionById } from './geo.js';

const WORLD = 256 * 4096; // shapes are kept in zoom 12 pixels, the measure the areas are cut in
/** Kinds of land, in the order they are drawn. */
export const KINDS = {
  c: { name: 'Conservation land', color: '#0a7d5a', say: 'Open to walk on. Some places close for a season, need a permit or have no track.' },
  r: { name: 'Reserve or park', color: '#6b4fc4', say: 'Set aside for the public. Check the signs for any rules.' },
  o: { name: 'Other public access', color: '#2c6fb0', say: 'Another legal right for the public to be here. Check the signs for any rules.' },
  f: { name: 'Legal road', color: '#c9a227', say: 'A public road.' },
  p: { name: 'Paper road', color: '#e06a00', say: 'A legal road that was never built. You may walk along it, but there may be nothing on the ground to show where it runs, so know your position.' },
  e: { name: 'Easement', color: '#c2185b', say: 'An agreed way over someone else\'s land. Keep to the line and to its rules, such as closed times or no dogs.' },
};
const TELL = ['e', 'p', 'c', 'r', 'o', 'f']; // the most particular first

export const project = (lat, lon) => {
  const s = Math.sin(lat * Math.PI / 180);
  return [(lon + 180) / 360 * WORLD, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD];
};
/** An encoded ring as x, y, x, y… `fine` is how many steps its numbers have to a degree. */
export function shape(text, fine = 1e5) {
  const out = [];
  let i = 0, lat = 0, lon = 0;
  const next = () => { let n = 0, shift = 0, c; do { c = text.charCodeAt(i++) - 63; n |= (c & 31) << shift; shift += 5; } while (c >= 32); return n & 1 ? ~(n >> 1) : n >> 1; };
  while (i < text.length) { lat += next(); lon += next(); out.push(...project(lat / fine, lon / fine)); }
  return Float64Array.from(out);
}
/** Unpacks an area's file: { id, date, mpp, edge, lots: [{ kind, what, name, who, rings, box }] }. */
export function readLand(id, { date, words, land }) {
  const { x0, y0, w, h, mpp } = regionById(id), lots = [];
  for (const [kind, what, name, who, polygons] of land) {
    for (const p of polygons) {
      const rings = p.map((r) => shape(r)), box = [Infinity, Infinity, -Infinity, -Infinity], a = rings[0];
      for (let i = 0; i < a.length; i += 2) { box[0] = Math.min(box[0], a[i]); box[1] = Math.min(box[1], a[i + 1]); box[2] = Math.max(box[2], a[i]); box[3] = Math.max(box[3], a[i + 1]); }
      lots.push({ kind, what: words[what], name: words[name], who: words[who], rings, box });
    }
  }
  return { id, date, mpp, edge: [x0, y0, x0 + w, y0 + h], lots };
}
const got = new Map();
/** An area's land. Throws if it is not on this device and there is no reception. */
export function loadLand(id) {
  if (!got.has(id)) {
    const job = fetch(`${import.meta.env?.BASE_URL ?? '/'}land/${id}.json`).then((r) => { if (!r.ok) throw new Error('The land did not load'); return r.json(); }).then((d) => readLand(id, d));
    got.set(id, job);
    job.catch(() => got.delete(id));
  }
  return got.get(id);
}

export function within({ rings }, x, y) {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
    }
  }
  return inside;
}
function beside({ rings }, x, y, reach) {
  for (const r of rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const ax = r[j] - x, ay = r[j + 1] - y, dx = r[i] - r[j], dy = r[i + 1] - r[j + 1], len = dx * dx + dy * dy;
      const f = len ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len)) : 0;
      if ((ax + dx * f) ** 2 + (ay + dy * f) ** 2 <= reach * reach) return true;
    }
  }
  return false;
}
/** Whether a place is on a piece of land, or within `reach` pixels of it. */
const touches = (lot, x, y, reach) => x >= lot.box[0] - reach && x <= lot.box[2] + reach && y >= lot.box[1] - reach && y <= lot.box[3] + reach && (within(lot, x, y) || (reach > 0 && beside(lot, x, y, reach)));
const holds = ({ edge }, x, y) => x >= edge[0] && x <= edge[2] && y >= edge[1] && y <= edge[3];

/** What a place is, the most particular first, or null if no loaded area's map takes it in. Roads and easements are narrow, so they count from `reach` metres away. */
export function landAt(lands, lat, lon, reach = 0) {
  const [x, y] = project(lat, lon), here = lands.filter((l) => holds(l, x, y));
  if (!here.length) return null;
  const found = new Map();
  for (const l of here) for (const lot of l.lots) if (touches(lot, x, y, 'pfe'.includes(lot.kind) ? reach / l.mpp : 0)) found.set([lot.kind, lot.what, lot.name].join('|'), lot);
  return [...found.values()].sort((a, b) => TELL.indexOf(a.kind) - TELL.indexOf(b.kind));
}

const STEP = 25, SLACK = 45, SHORT = 150; // metres: between checks, how far a mapped track may be out, and the shortest stretch worth telling
/** The stretches of a line that are not on public land, as [{ km, points }]. What is off the area's map is left out. */
export function offLand(land, points) {
  const reach = SLACK / land.mpp, out = [];
  let last = null, run = null;
  const end = () => { if (run && run.m >= SHORT) out.push({ km: run.m / 1000, points: run.points }); run = null; };
  const test = (p, moved) => {
    const [x, y] = project(p[0], p[1]);
    if (!holds(land, x, y) || (last && touches(last, x, y, reach))) return end();
    last = land.lots.find((l) => touches(l, x, y, reach)) ?? null;
    if (last) return end();
    run ??= { m: -moved, points: [] };
    run.m += moved; run.points.push(p);
  };
  points.forEach((p, i) => {
    if (!i) return test(p, 0);
    const a = points[i - 1], m = Math.hypot((p[0] - a[0]) * 111320, (p[1] - a[1]) * 111320 * Math.cos(p[0] * Math.PI / 180)), n = Math.max(1, Math.ceil(m / STEP));
    for (let k = 1; k <= n; k++) test([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n], m / n);
  });
  end();
  return out;
}

/**
 * Paints land onto a canvas whose top left is at (x, y) and which has `scale` dots to a zoom 12 pixel.
 * `dot` is how many dots make one on the screen. Returns whether anything was there to paint.
 */
export function paintLand(ctx, lands, { x, y, scale, dot = 1, wash = 0.32, roads = true }) {
  const { width: w, height: h } = ctx.canvas, pad = 4 * dot / scale, view = [x - pad, y - pad, x + w / scale + pad, y + h / scale + pad];
  const by = {}, whole = lands.find(({ edge }) => edge[0] <= x + 0.01 && edge[1] <= y + 0.01 && edge[2] >= x + w / scale - 0.6 && edge[3] >= y + h / scale - 0.6); // one area's map has all of it, so its neighbours need not be drawn over it
  for (const { edge, lots } of whole ? [whole] : lands) {
    if (edge[0] > view[2] || edge[2] < view[0] || edge[1] > view[3] || edge[3] < view[1]) continue;
    for (const l of lots) if (l.box[0] < view[2] && l.box[2] > view[0] && l.box[1] < view[3] && l.box[3] > view[1] && (l.box[2] - l.box[0] + l.box[3] - l.box[1]) * scale > 1.5 * dot) (by[l.kind] ??= []).push({ l, edge });
  }
  if (!Object.keys(by).length) return false;
  /** Follows a ring, leaving out points too close together to tell apart. With `edge`, the sides that are only where the area's map was cut are left out too. */
  const follow = (r, edge) => {
    const least = (0.6 * dot) ** 2, cut = (i, j) => (Math.abs(r[i] - r[j]) < 0.05 && (Math.abs(r[i] - edge[0]) < 0.1 || Math.abs(r[i] - edge[2]) < 0.1)) || (Math.abs(r[i + 1] - r[j + 1]) < 0.05 && (Math.abs(r[i + 1] - edge[1]) < 0.1 || Math.abs(r[i + 1] - edge[3]) < 0.1));
    let px = (r[0] - x) * scale, py = (r[1] - y) * scale;
    ctx.moveTo(px, py);
    for (let i = 2; i < r.length; i += 2) {
      const qx = (r[i] - x) * scale, qy = (r[i + 1] - y) * scale;
      if ((qx - px) ** 2 + (qy - py) ** 2 < least && i < r.length - 2) continue;
      if (edge && cut(i - 2, i)) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
      px = qx; py = qy;
    }
  };
  const fill = (kind) => { for (const { l } of by[kind] ?? []) { ctx.beginPath(); l.rings.forEach((r) => follow(r)); ctx.fillStyle = KINDS[kind].color; ctx.fill('evenodd'); } };
  const edges = (kind, wide) => { ctx.beginPath(); for (const { l, edge } of by[kind] ?? []) l.rings.forEach((r) => follow(r, edge)); ctx.strokeStyle = KINDS[kind].color; ctx.lineWidth = wide * dot; ctx.stroke(); };
  ctx.lineJoin = 'round';
  // Areas are painted solid and then thinned together, so that neighbours that overlap do not show darker.
  for (const k of 'cro') fill(k);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = `rgba(0,0,0,${wash})`;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.85;
  for (const k of 'cro') edges(k, 1.3);
  ctx.globalAlpha = 0.5;
  if (roads && scale >= 1.5 * dot) fill('f');
  ctx.globalAlpha = 0.6;
  for (const k of 'pe') fill(k);
  ctx.globalAlpha = 0.95;
  for (const k of 'pe') edges(k, 1.4);
  ctx.globalAlpha = 1;
  return true;
}

const long = (km) => (km < 0.95 ? `${Math.max(50, Math.round(km * 20) * 50)}\u00a0m` : `${km.toFixed(1)}\u00a0km`);
// Te Urewera has been its own legal entity since 2014, so the data leaves it out, though section 5(2) of its Act gives the public freedom of entry.
const UREWERA = 'te-urewera', OPEN = 'Te Urewera itself has no colour, because it is no longer Crown land and this data leaves it out. Its own Act lets the public in, with some limits. See <a href="https://teurewera.iwi.nz" target="_blank" rel="noopener">its visitor site</a> for alerts and permits.';
/** The words and pages. lands() gives the areas loaded so far. */
export function createLand({ esc, when, look }) {
  const chip = (k) => `<i class="lot" style="--c:${KINDS[k].color}"></i>`;
  const credit = '<a href="https://www.herengaanuku.govt.nz/maps/help/data-and-disclaimers" target="_blank" rel="noopener">Herenga ā Nuku Aotearoa, the Outdoor Access Commission</a>, CC BY 4.0';
  /** What the pop-up says about a place. */
  function spot(found, lat, lon) {
    if (!found) return '<b>Not checked here</b><p>This spot is outside the areas the access layer covers, or its area has not loaded.</p>';
    if (!found.length) return `<b>No public access recorded</b>${lat !== undefined && onMap(UREWERA, lat, lon) ? `<p>${OPEN}</p>` : ''}<p>This may be private or Māori land, or a riverbed or lake, which this map leaves out. Ask before you cross it.</p>`;
    return found.slice(0, 3).map((l) => {
      const k = KINDS[l.kind], what = 'pf'.includes(l.kind) || !l.what || l.what === l.name ? '' : l.what;
      return `<b>${chip(l.kind)}${esc(l.name || k.name)}</b><small>${esc([l.name && k.name, what !== k.name && !what.startsWith('Conservation Park') && what, l.who && `Looked after by ${l.who}`].filter(Boolean).join('. '))}</small><p>${k.say}</p>`;
    }).join('');
  }
  function view(date) {
    return `<button class="back" data-back>Done</button><h2>Public access land</h2>
      <p>Land you have a legal right to walk on. It helps most at bush edges and road ends, where a way in passes farms.</p>
      <button class="switch" role="switch" aria-checked="${look.land}" data-switch="land"><span>Show it on the maps<small>Tap a spot to see what kind of land it is</small></span><i></i></button>
      <h3>What the colours mean</h3><ul class="landkey">${['c', 'r', 'p', 'e', 'o', 'f'].map((k) => `<li>${chip(k)}<span><b>${KINDS[k].name}</b><small>${KINDS[k].say}${k === 'f' ? ' Coloured on the topo map once you are close in.' : ''}</small></span></li>`).join('')}</ul>
      <h3>No colour</h3><p>No public right is recorded, so ask first. Many tracks cross private land because the owner allows it.</p><p>${OPEN}</p>
      <p class="access"><b>Colour is not a promise that you can get through.</b> Land can close for lambing, logging, fire risk or safety, and the lines can be some metres out. Signs and the landholder come first.</p>
      <p><small>From ${credit}, built from LINZ, DOC and council records.${date ? ` Their data of ${esc(when(date))}, with outlines eased slightly.` : ''} It works without reception in the areas you keep.</small></p>`;
  }
  /** For a plan's page. legs: [{ day, leg, way }], and land is the plan's area, null if it did not load, or undefined while it is loading. */
  function onPlan(land, legs, days) {
    const ways = legs.filter((l) => l.way);
    if (!ways.length || land === undefined) return '';
    if (!land) return '<p><small>Public access was not checked, as this area\'s land is not saved on this device.</small></p>';
    if (land.id === UREWERA) return `<p><small>Public access was not checked for this plan. ${OPEN}</small></p>`;
    const off = ways.map((l) => ({ ...l, off: stretches(land, l.way) })).filter((l) => l.off.length), total = off.reduce((n, l) => n + l.off.reduce((k, s) => k + s.km, 0), 0);
    const gaps = legs.some((l) => l.from && l.to && l.from !== l.to && !l.way) ? ' Stops with no mapped track between them were not checked.' : '';
    if (!off.length) return `<p><small>The tracks in this plan keep to land recorded as open to the public.${gaps}</small></p>`;
    return `<div class="access offland"><h3>${long(total)} is off public access land</h3><ul>${off.map((l) => `<li>${days > 1 ? `Day ${l.day + 1}, ` : ''}${esc(l.leg.from)} to ${esc(l.leg.to)}: ${long(l.off.reduce((k, s) => k + s.km, 0))}</li>`).join('')}</ul>
      <p>The track may cross private land with the owner's leave, or follow a riverbed. Check the access notes or ask before you go.${gaps}</p><button class="alt" data-offland>See where on the map</button></div>`;
  }
  return { spot, view, onPlan };
}
const checked = new WeakMap(); // a way -> its stretches off public land, as neither ever changes
export function stretches(land, way) {
  if (!checked.has(way)) checked.set(way, offLand(land, way.parts.flatMap((p) => p.points)));
  return checked.get(way);
}
