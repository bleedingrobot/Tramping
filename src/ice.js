// How thick the ice was about 20,000 years ago, baked by scripts/bake_ice.py, and the birds that people never got to keep.
import birds from './data/lostbirds.json' with { type: 'json' };
import known from './data/ice.json' with { type: 'json' };
import { grab } from './early.js';
import { MAPS, isGap, onMap, regionById } from './geo.js';
import { project } from './land.js';
import { SHAPES as ART } from './look/lostshapes.js';

const COLD = [[-39.3, 1550], [-40.85, 1270], [-44, 900], [-47, 700]]; // about where snow lay all summer, metres above today's sea
const COLOR = [214, 234, 246], DEEP = [70, 128, 178];
/** Whether an area had ice that the site knows of. */
export const hadIce = (id) => known.areas.includes(id);
/** Whether the Southern Alps are in yet. */
export const ALPS = known.alps;
/** About how high the snow lay all year at a latitude. */
export function snowAt(lat) {
  const i = Math.max(1, Math.min(COLD.length - 1, COLD.findIndex(([l]) => lat > l) === -1 ? COLD.length - 1 : COLD.findIndex(([l]) => lat > l)));
  const [[a, x], [b, y]] = [COLD[i - 1], COLD[i]];
  return Math.round(x + (y - x) * Math.min(1.2, Math.max(-0.2, (lat - a) / (b - a))));
}
/** Metres of ice for each value of a dot in the files. */
const DEPTH = Float32Array.from({ length: 256 }, (_, v) => (v / 6) ** 2);

/** An area's ice from the dots of its picture, row by row: { id, x0, y0, w, h, cols, rows, dots }. */
export function readIce(id, dots, cols, rows) {
  const { x0, y0, w, h } = regionById(id);
  return { id, x0, y0, w, h, cols, rows, dots };
}
async function picture(name) {
  const r = await grab(`${import.meta.env?.BASE_URL ?? '/'}ice/${name}.png`);
  if (!r.ok) throw new Error('The ice did not load');
  const img = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data, dots = new Uint8Array(c.width * c.height);
  for (let i = 0; i < dots.length; i++) dots[i] = d[i * 4];
  return { dots, cols: c.width, rows: c.height };
}
const got = new Map();
/** An area's ice, or null if it had none that is known. Throws if it is not on this device and there is no reception. */
export function loadIce(id) {
  if (!hadIce(id)) return Promise.resolve(null);
  if (!got.has(id)) {
    const job = picture(id).then((p) => readIce(id, p.dots, p.cols, p.rows));
    got.set(id, job);
    job.catch(() => got.delete(id));
  }
  return got.get(id);
}
let whole = null;
/** The ice of the whole country, in metres, on the grid of the land beyond the areas: { data, w, h }. */
export function loadWhole() {
  whole ??= picture('nz').then((p) => ({ data: Float32Array.from(p.dots, (v) => DEPTH[v]), w: p.cols, h: p.rows }));
  whole.catch(() => { whole = null; });
  return whole;
}
/** Metres of ice at a point `u`, `v` of an area's map, each from 0 to 1. */
function depth({ dots, cols, rows }, u, v) {
  const x = Math.min(cols - 1.001, Math.max(0, u * (cols - 1))), y = Math.min(rows - 1.001, Math.max(0, v * (rows - 1))), c = x | 0, r = y | 0, a = x - c, b = y - r, i = r * cols + c;
  return (DEPTH[dots[i]] * (1 - a) + DEPTH[dots[i + 1]] * a) * (1 - b) + (DEPTH[dots[i + cols]] * (1 - a) + DEPTH[dots[i + cols + 1]] * a) * b;
}
/** Metres of ice at a place. */
export function iceAt(area, lat, lon) {
  const [x, y] = project(lat, lon), u = (x - area.x0) / area.w, v = (y - area.y0) / area.h;
  return u < 0 || v < 0 || u > 1 || v > 1 ? 0 : depth(area, u, v);
}
/** The ice on a grid of w by h heights that covers the same map. */
export function iceOn(area, w, h) {
  const out = new Float32Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) out[r * w + c] = depth(area, c / (w - 1), r / (h - 1));
  return out;
}

const masks = new WeakMap();
function mask(area) {
  if (!masks.has(area)) {
    const c = document.createElement('canvas'), ctx = c.getContext('2d');
    c.width = area.cols; c.height = area.rows;
    const img = ctx.createImageData(c.width, c.height);
    area.dots.forEach((v, i) => {
      if (!v) return;
      const m = DEPTH[v], t = Math.min(1, m / 900);
      for (let k = 0; k < 3; k++) img.data[i * 4 + k] = COLOR[k] + (DEEP[k] - COLOR[k]) * t;
      img.data[i * 4 + 3] = 225 * Math.min(1, m / 14);
    });
    ctx.putImageData(img, 0, 0);
    masks.set(area, c);
  }
  return masks.get(area);
}
/** Paints the ice over the topo map, bluer where it was thicker, taking the same settings as paintSignal in signal.js. */
export function paintIce(ctx, areas, { x, y, scale }) {
  const { width: w, height: h } = ctx.canvas, seen = areas.filter((a) => a.x0 < x + w / scale && a.y0 < y + h / scale && a.x0 + a.w > x && a.y0 + a.h > y);
  // Where maps overlap, one that takes in the whole tile does for all.
  const one = seen.find((a) => a.x0 <= x && a.y0 <= y && a.x0 + a.w >= x + w / scale && a.y0 + a.h >= y + h / scale);
  ctx.imageSmoothingQuality = 'high';
  for (const a of one ? [one] : seen) {
    const kx = a.w / (a.cols - 1) * scale, ky = a.h / (a.rows - 1) * scale;
    const l = Math.max(0, Math.floor((x - a.x0) * scale / kx) - 2), t = Math.max(0, Math.floor((y - a.y0) * scale / ky) - 2), wide = Math.min(a.cols - l, Math.ceil(w / kx) + 5), high = Math.min(a.rows - t, Math.ceil(h / ky) + 5);
    if (wide > 0 && high > 0) ctx.drawImage(mask(a), l, t, wide, high, (a.x0 - x) * scale + (l - 0.5) * kx, (a.y0 - y) * scale + (t - 0.5) * ky, wide * kx, high * ky);
  }
  return seen.length > 0;
}

// ---- Lost birds ------------------------------------------------------------
export const LOST = new Map(birds.map((b) => [b.id, b]));
const SOUTH = new Set(MAPS.filter((r) => { const lat = r.lat, lon = (r.x0 + r.w / 2) / (256 * 4096) * 360 - 180; return lat < -41.75 || (lat < -40.4 && lon < 174.45); }).map((r) => r.id));
export const isleOf = (id) => (SOUTH.has(id) ? 'S' : 'N');
/** The lost birds that probably lived in an area, or at a height in it, the largest first. */
export function livedIn(id, alt = null) {
  const isle = isleOf(id);
  return birds.filter((b) => b.isle.includes(isle) && !b.not?.includes(id) && (isle === 'N' || !b.south || b.south.includes(id)) && (isle === 'S' || !b.north || b.north.includes(id))
    && (alt === null || (alt >= (b.from ?? 0) && alt <= (b.to ?? 9999))));
}

const words = (m) => (m < 40 ? `about ${Math.max(10, Math.round(m / 10) * 10)} m` : `about ${m < 200 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50} m`);
const SKY_TOWER = 328;
/** Something to hold a depth of ice against. */
export function against(m) {
  if (m >= SKY_TOWER * 1.5) return `That is ${Math.round(m / SKY_TOWER) === 2 ? 'twice' : `${Math.round(m / SKY_TOWER)} times`} as deep as Auckland's Sky Tower is tall.`;
  if (m >= 260) return "That is about as deep as Auckland's Sky Tower is tall.";
  if (m >= 60) return `That is about as deep as a ${Math.round(m / 30) * 10}-storey building is tall.`;
  return '';
}

const ICE_CREDIT = 'South Island ice: <a href="https://doi.org/10.17632/78djdtkpgv.1" target="_blank" rel="noopener">James, Quincey, Carrivick and Glasser (2019)</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, simplified for this site. ';
const NORTH_CREDIT = 'Ruapehu and Tongariro: worked out for this site, with the snow line of <a href="https://doi.org/10.5194/cp-12-943-2016" target="_blank" rel="noopener">Eaves and others (2016)</a>. Tararua: drawn from the sizes in <a href="https://discovery.dundee.ac.uk/en/publications/reconstruction-and-paleoclimatic-significance-of-late-quaternary-/" target="_blank" rel="noopener">Brook and Kirkbride (2018)</a>.';
const BIRD_CREDIT = 'Where they lived, their sizes and habits: summed up from <a href="https://nzbirdsonline.org.nz" target="_blank" rel="noopener">New Zealand Birds Online</a>.';

/** What is known of an area's ice, in words. */
const STORY = {
  tararua: 'The Tararuas were just high enough for a few small glaciers. The best known filled the head of Park Valley, below Lancaster, and another sat beside Mt Aston. The heads of Arete Stream, Dorset Creek, the Waiohine and South Mitre Stream have the same scooped shape, so they may have held ice too. Those are not drawn, as nobody has worked out how big they were.',
  tongariro: 'Ruapehu and Tongariro wore ice caps, with glaciers reaching down to about 1,200 m. Ngāuruhoe was not there yet: its cone is only about 7,000 years old.',
  taranaki: 'Nobody knows how much ice Taranaki had. The mountain has collapsed and built itself up again more than once, and the slopes you walk on today are newer than the ice.',
  ruahine: 'No sign of glaciers has been found in the Ruahines. The tops were cold, bare and windy, with snow for much of the year.',
  aorangi: 'The Aorangi Range was too low for glaciers. It was cold and mostly open.',
};
/** Ice worth flying to on the map, for each area. */
export const SPOTS = {
  tararua: [['Park Valley glacier', -40.7655, 175.4271], ['Mt Aston glacier', -40.971, 175.265]],
  tongariro: [['Ruapehu under ice', -39.29, 175.57], ['Tongariro under ice', -39.125, 175.655]],
};
export const storyOf = (id) => STORY[id] ?? (hadIce(id) ? (isleOf(id) === 'S' ? 'Ice filled the high valleys here, and the peaks stood out above it like islands.' : 'Some of the ice of the mountains nearby reaches onto this map.')
  : isleOf(id) === 'S' && !ALPS ? 'The ice map of the South Island is not on the site yet.' : 'No glaciers are known here. The hills were colder and windier, and mostly open grass and shrubs from about Auckland south.');

/** The birds side by side with a tramper, all to the same scale. */
export function sizes(list, esc) {
  const tall = Math.max(1.75, ...list.map((b) => b.tall)), k = 118 / tall, parts = [];
  let x = 8;
  const put = (art, high, name, id) => { const s = high * k / art.h, w = Math.max(art.w * s, 14); parts.push(`<g transform="translate(${x.toFixed(1)} ${(126 - high * k).toFixed(1)}) scale(${s.toFixed(4)})"${id ? '' : ' class="me"'}><title>${esc(name)}</title><path d="${art.d}"/></g>`); x += w + 10; };
  put(ART.person, 1.75, 'A person');
  for (const b of list) put(ART[b.shape], b.tall, b.name, b.id);
  return `<svg class="sizes" viewBox="0 0 ${Math.ceil(x)} 134" role="img" aria-label="${esc(`A person beside ${list.map((b) => b.name).join(', ')}, to scale`)}"><path class="floor" d="M0 126.5H${Math.ceil(x)}"/>${parts.join('')}</svg>`;
}

const face = (b) => `<span class="lostface"><svg viewBox="0 0 ${ART[b.shape].w} ${ART[b.shape].h}" aria-hidden="true"><path d="${ART[b.shape].d}"/></svg></span>`;
export function createIce({ esc, ui, look, huts, areaName, here, go, map, topo, tell, fly, redraw, flip, bar }) {
  const areas = new Map(), byId = new Map(huts.map((h) => [h.id, h])); // area -> its ice, or null if it had none or it did not load
  const missing = new Set();
  let amount = 1;
  if (ALPS) document.querySelector('.icecredit').textContent = ' South Island ice: James and others (2019), CC BY 4.0.';
  const draw = () => topo()?.setIce(look.iceage ? [...areas.values()].filter(Boolean) : []);
  async function need(id) {
    if (areas.has(id) && !missing.has(id)) return areas.get(id);
    const first = !areas.has(id), ice = await loadIce(id).then((a) => { missing.delete(id); return a; }, () => { missing.add(id); return null; });
    areas.set(id, ice);
    if (ice && look.iceage) draw();
    if ((first || ice) && ui.open?.hut?.region === id) redraw();
    return ice;
  }
  const both = (b) => `${esc(b.name)}${b.maori && b.maori !== b.name.toLowerCase() ? ` <i lang="mi">${esc(b.maori)}</i>` : ''}`;
  const row = (b, near = '') => `<li class="bird bygone"><button class="who" data-lostbird="${b.id}"${near ? ` data-near="${near}"` : ''}>${face(b)}<span><strong>${both(b)}</strong><small>${esc(b.size.split(/, (?:and|or|able|about|three|up)|\. /)[0].replace(/\.$/, ''))}</small></span></button></li>`;
  const list = (l, near) => `<ul>${l.map((b) => row(b, near)).join('')}</ul>`;
  const together = '<p><small>The outlines are drawn to scale, but they are only a guide: nobody alive has seen most of these birds.</small></p>';

  /** What the pop-up says about a place on the map. */
  async function spot(lat, lon) {
    const id = MAPS.find((r) => r.id === here() && onMap(r.id, lat, lon))?.id ?? MAPS.find((r) => onMap(r.id, lat, lon) && hadIce(r.id))?.id;
    const ice = id && await need(id), m = ice ? iceAt(ice, lat, lon) : 0;
    if (id && missing.has(id)) return '<b>Ice map not here yet</b><p>It is not saved for this area, and there is no reception.</p>';
    if (m < 4) return `<b>${id && isleOf(id) === 'S' && !ALPS ? 'The ice here is not mapped on the site yet' : 'No glacier here'}</b><small>About 20,000 years ago</small><button class="rockmore" data-iceage>More about the Ice Age</button>`;
    return `<b>${esc(words(m).replace(/^a/, 'A'))} of ice</b><small>About 20,000 years ago</small><p>${against(m) || 'A small glacier lay here.'}</p><button class="rockmore" data-iceage>More about the Ice Age</button>`;
  }

  // ---- The slider over the 3D map
  function drawBar() {
    bar.hidden = !look.iceage;
    if (bar.hidden) { bar.replaceChildren(); return; }
    if (bar.firstChild) return;
    amount = 1;
    bar.innerHTML = '<button data-shutice aria-label="Close the Ice Age"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><output for="ice-to"></output><button data-iceage>What am I seeing?</button><label class="ends"><span>Today</span><input type="range" id="ice-to" min="0" max="1" step="0.01" value="1" aria-label="How much ice"><span>Ice Age</span></label>';
    say();
  }
  const say = () => { bar.querySelector('output').textContent = amount > 0.99 ? '20,000 years ago' : amount < 0.01 ? 'Today' : 'Melting the ice'; };
  bar.addEventListener('input', (e) => { amount = +e.target.value; e.target.setAttribute('aria-valuetext', amount > 0.99 ? 'Ice Age' : amount < 0.01 ? 'Today' : `${Math.round(amount * 100)} percent of the ice`); say(); map()?.iceTo(amount); });
  bar.addEventListener('click', (e) => { if (e.target.closest('[data-shutice]')) flip('iceage'); else if (e.target.closest('button[data-iceage]')) go({ iceage: true }); });
  function changed() { drawBar(); draw(); map()?.setIceAge(look.iceage); if (look.iceage) need(here()); else tell(); }

  // ---- Pages
  /** For a hut's page. */
  function atHut(h) {
    if (!look.lostbirds) return '';
    if (hadIce(h.region) && !areas.has(h.region)) need(h.region);
    const ice = areas.get(h.region), m = ice ? iceAt(ice, h.lat, h.lon) : 0, snow = snowAt(h.lat), l = livedIn(h.region, h.alt);
    const cold = m >= 4 ? `This spot was under ${words(m)} of ice. ${against(m)}` : isleOf(h.region) === 'S' && !ALPS ? '' : h.alt > snow ? 'It was above the line where snow lay all year, on the edge of the ice.' : h.alt > snow - 400 ? 'It was bare, cold ground not far below the snow that lay all year.' : h.lat > -36.8 ? 'Forest held on in the far north while most of the country lost it.' : 'It was mostly open grass and shrubs, much colder than today.';
    return `<section id="iceage"><h3>The Ice Age and lost birds</h3>${cold ? `<p>About 20,000 years ago: ${cold[0].toLowerCase()}${cold.slice(1)}</p>` : ''}${l.length ? `<p>These lived around here once:</p>${list(l.slice(0, 4), h.id)}` : ''}<button class="alt" data-iceage>The Ice Age in ${esc(areaName(h.region))}</button></section>`;
  }
  function view() {
    const id = here(), l = livedIn(id), rest = birds.filter((b) => !l.includes(b));
    return `<button class="back" data-back>Done</button><h2>The Ice Age</h2>
      <img class="icepic" src="/art/ice-age.webp" width="969" height="1327" alt="New Zealand about 20,000 years ago: one long island, wider than today, with snow and ice down the Southern Alps">
      <p><small>The land about 20,000 years ago. The thin line is today's coast. White is ground above the snow line${ALPS ? ' and ice' : '. The great glaciers of the Southern Alps are still to be added'}.</small></p>
      <p>About 20,000 years ago it was some 5 to 6 °C colder than now. So much water was locked up in ice around the world that the sea stood about 120 m lower, and you could have walked from the North Island to the South.</p>
      <button class="switch" role="switch" aria-checked="${look.iceage}" data-switch="iceage"><span>Show it on the maps<small>Slide the ice away on the 3D map to see what it left behind</small></span><i></i></button>
      <h3>${esc(areaName(id))}</h3><p>${storyOf(id)}</p>${SPOTS[id] ? `<div class="row">${SPOTS[id].map(([name], i) => `<button class="alt" data-icespot="${i}">${esc(name)}</button>`).join('')}</div>` : ''}
      <p>Snow lay all year above about ${(Math.round(snowAt(regionById(id).lat) / 50) * 50).toLocaleString('en-NZ')} m.${isGap(id) ? '' : ` Bush gave way to ${regionById(id).lat > -36.8 ? 'more open forest' : 'grass and shrubs'}.`}</p>
      <h3>Lost birds that lived here</h3><p>They were here in the Ice Age or came as the bush grew back, and most were still here when people arrived about 750 years ago.</p>
      <div class="sizebox" tabindex="0" role="group" aria-label="Sizes">${sizes(l, esc)}</div>${list(l)}
      ${rest.length ? `<details><summary>Lost birds from elsewhere</summary>${list(rest)}</details>` : ''}
      <h3>How sure is this?</h3><p>The ice is an estimate, checked against the moraines and scraped valleys that glaciers left. Its edges could be hundreds of metres out, and small glaciers are missing. The snow and the brown hills on the 3D map are a rough guide by height. The sea on the map stays where it is today.</p>
      ${together}<p><small>${ALPS ? ICE_CREDIT : ''}${NORTH_CREDIT} Bush and grass: <a href="https://www.academia.edu/17124417/The_vegetation_cover_of_New_Zealand_at_the_Last_Glacial_Maximum" target="_blank" rel="noopener">Newnham and others (2013)</a>. ${BIRD_CREDIT}</small></p>`;
  }
  function birdView({ id, near }) {
    const b = LOST.get(id), h = byId.get(near);
    const part = (title, text) => (text ? `<h3>${title}</h3><p>${esc(text)}</p>` : '');
    return `${h ? `<button class="back" data-hut="${h.id}">${esc(h.name)}</button>` : '<button class="back" data-iceage>The Ice Age</button>'}<h2>${esc(b.name)}</h2><p class="maori">${b.maori ? `<b lang="mi">${esc(b.maori)}</b> · ` : ''}<i>${esc(b.sci)}</i></p>
      ${b.art ? `<img class="icepic" src="/art/lost/${b.id}.webp" width="720" height="540" alt="Painting of ${esc(b.name)}"><p><small>Painted for this site from descriptions of its bones and feathers. The colours are partly a guess.</small></p>` : ''}
      <div class="sizebox">${sizes([b], esc)}</div><p>${esc(b.size)}</p>
      ${part('Where it lived', b.home)}${part('What it looked like', b.look)}${part('What it ate', b.ate)}${part('What it sounded like', b.call)}${part('What happened to it', `${b.gone}.`)}
      <p><small>Summed up from <a href="https://nzbirdsonline.org.nz/species/${b.page}" target="_blank" rel="noopener">its page on New Zealand Birds Online</a>.</small></p>`;
  }
  const button = () => (look.lostbirds ? `<button class="lines" data-iceage><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M2 21 14 6l6 7 7-10 19 18zM9.5 12l4 2 3-3.5M21.5 11.5l5 2.5 5-4"/></svg>The Ice Age and lost birds</button>` : '');
  function press(b) {
    const d = b.dataset;
    if ('iceage' in d) go({ iceage: true, from: ui.open?.hut ? ui.open : null });
    else if (d.icespot) { const [, lat, lon] = SPOTS[here()][d.icespot]; if (!look.iceage) flip('iceage'); fly(lat, lon); }
    else if (d.lostbird) go({ lostbird: { id: d.lostbird, near: d.near } });
    else return false;
    return true;
  }
  return { spot, need, changed, atHut, view, birdView, button, press };
}
