// The trees and plants likely near each hut, how to tell them apart, and the ones someone has found. Finds are kept as
// state.plants, { plant id: { date, hut } }, where hut is the nearest one, or '' if none was close.
import list from './data/plants.json';
import { nearestHut } from './near.js';
import { state } from './store.js';

export const PLANTS = new Map(list.map((p) => [p.id, p]));
export const FORMS = [['tree', 'Tree or shrub', 'Trees and shrubs'], ['fern', 'Fern', 'Ferns'], ['climber', 'Climber', 'Climbers'], ['small', 'Grass, flax or flower', 'Grasses, flaxes and flowers']];
const leaf = (d) => `<svg viewBox="0 0 48 32" aria-hidden="true">${d}</svg>`;
export const LEAVES = [
  ['needles', 'Needles or scales', leaf('<path d="M4 16h40M9 16 5 9M9 16l-4 7M16 16l-4-8M16 16l-4 8M23 16l-4-8M23 16l-4 8M30 16l-4-8M30 16l-4 8M37 16l-4-7M37 16l-4 7"/>')],
  ['smooth', 'Smooth edge', leaf('<path d="M3 16h6C15 5 33 4 43 16 33 28 15 27 9 16h27"/>')],
  ['toothed', 'Toothed edge', leaf('<path d="M3 16h6l3-6 3 1 2-4 4 2 3-3 3 3 4-1 2 4 4 0 1 3 5 1-5 1-1 3-4 0-2 4-4-1-3 3-3-3-4 2-2-4-3 1-3-6h26"/>')],
  ['fingers', 'Like fingers', leaf('<path d="M24 31v-8M24 23c-5-6-5-14 0-21 5 7 5 15 0 21M24 23C17 23 11 18 9 9c8 2 14 7 15 14M24 23c7 0 13-5 15-14-8 2-14 7-15 14M24 23c-6 4-13 4-19-1 6-3 13-3 19 1M24 23c6 4 13 4 19-1-6-3-13-3-19 1"/>')],
  ['feather', 'Like a feather', leaf('<path d="M3 16h41M10 16c-3-4-3-8-1-12 4 3 5 8 1 12zM10 16c-3 4-3 8-1 12 4-3 5-8 1-12zM21 16c-3-4-3-8-1-12 4 3 5 8 1 12zM21 16c-3 4-3 8-1 12 4-3 5-8 1-12zM32 16c-3-4-3-8-1-12 4 3 5 8 1 12zM32 16c-3 4-3 8-1 12 4-3 5-8 1-12z"/>')],
  ['strap', 'Long like a strap', leaf('<path d="M22 31C21 20 15 9 4 5c13 1 20 12 21 26M24 31c-2-12 0-21 3-29 2 9 1 19-1 29M27 31c1-12 7-20 17-23-9 6-13 13-14 23"/>')],
];
export const LONG = ['', 'Thumbnail', 'Finger', 'Hand', 'Longer'];
export const SIGNS = [['pairs', 'Leaves in pairs'], ['pale', 'Pale underneath'], ['wavy', 'Wavy edges'], ['blotchy', 'Blotches or spots'], ['smell', 'Smells when crushed'], ['prickly', 'Prickles or stings'], ['bark', 'Bark peels or flakes']];
export const COLOURS = [['white', '#fbfaf4', 'white'], ['yellow', '#f0c42f', 'yellow'], ['red', '#d2452a', 'red, orange or pink'], ['purple', '#4a2b52', 'purple or black']];
export const PLACES = [['bush', 'Bush', ['low', 'high']], ['tops', 'Tops', ['tops']], ['open', 'Open or wet ground', ['open', 'wet']]];

/** The likely plants near a hut, the likeliest first: [{ plant, often }]. Null where nobody has recorded enough to say. */
export function likely(table, hut) {
  const text = table?.huts[hut];
  if (!text) return null;
  return text.split(' ').map((x) => ({ plant: PLANTS.get(table.plants[parseInt(x.slice(0, -1), 36)]), often: +x.at(-1) })).filter((x) => x.plant);
}
/** The plants that fit what was seen. A leaf one size out still counts, further down, as leaves on one plant differ. */
export function fits(plants, { form = '', leaf = '', long = 0, signs = [], colours = [], where = '' }) {
  const ground = PLACES.find(([k]) => k === where)?.[2];
  return plants.map((p) => ({ p, off: long ? Math.abs(p.long - long) : 0 }))
    .filter(({ p, off }) => off < 2 && (!form || p.form === form) && (!leaf || p.leaf.includes(leaf)) && signs.every((s) => p.signs.includes(s)) && colours.every((c) => p.colours.includes(c)) && (!ground || ground.some((g) => p.where.includes(g))))
    .sort((x, y) => x.off - y.off).map((x) => x.p);
}
/** Marks a plant as found, or takes that back. Returns whether it is now found. */
export function find(id, hut, today, plants = state.plants) {
  if (plants[id]) { delete plants[id]; return false; }
  plants[id] = { date: today, hut };
  return true;
}

export function createPlants({ esc, plural, when, isoDay, huts, ui, keep, go, toast, look, here, areaName }) {
  const $ = (id) => document.getElementById(id), byId = new Map(huts.map((h) => [h.id, h]));
  let table = null, asked = null, trouble = false;
  const get = () => (asked ??= fetch('/plants/huts.json').then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); }).then((t) => { table = t; trouble = false; }, () => { asked = null; trouble = true; }));
  const waiting = () => `<p>${trouble ? 'The plant list is not on this device yet. Open this page again when you are online.' : 'Fetching the plant list…'}</p>`;
  const both = (p) => `${esc(p.name)}${p.maori ? ` <i lang="mi">${esc(p.maori)}</i>` : ''}`;
  const care = (p) => (p.care ? '<b class="care">Take care</b>' : '');
  const by = (x) => `<a href="${esc(x.src)}" target="_blank" rel="noopener">${esc(x.by)}</a>, ${esc(x.lic)}`;
  const basis = '<p><small>From plants people have recorded within about 10 km since 1970, or further where few have, by way of <a href="https://www.gbif.org" target="_blank" rel="noopener">GBIF</a>, and from how high the hut is. It is a guide: a plant on the list may not be there, and one that is not may be.</small></p>';
  const caution = '<p><small>This guide has common plants only, and many others look like them. Never eat a plant because of what it says here.</small></p>';
  const grid = (l, near, from = '') => `<ul class="flock">${l.map((p) => `<li><button data-plant="${p.id}"${from ? ` data-from="${from}"` : ''}${near ? ` data-near="${near.id}"` : ''}><img src="/plants/${p.id}.webp" alt="" width="168" height="168" loading="lazy">${esc(p.name)}${care(p)}</button></li>`).join('')}</ul>`;

  /** The short list on a hut's page. */
  function atHut(h) {
    if (!look.plants) return '';
    if (!table) { get().then(() => { if (ui.open?.hut === h && $('plants')) $('plants').outerHTML = atHut(h); }); return `<section id="plants"><h3>Trees and plants here</h3>${waiting()}</section>`; }
    const all = likely(table, h.id);
    if (!all) return `<section id="plants"><h3>Trees and plants here</h3><p>Too few plants have been recorded near here to say what is likely.</p><button class="alt" data-leaf="new">What plant is that?</button></section>`;
    return `<section id="plants"><h3>Trees and plants here</h3>${grid(all.slice(0, 6).map((x) => x.plant), h)}<button class="alt" data-plantsat="${h.id}">All ${all.length} likely plants</button></section>`;
  }
  /** Every likely plant near a hut, by kind. */
  function hutPlants(id) {
    const h = byId.get(id), top = `<button class="back" data-hut="${id}">${esc(h.name)}</button><h2>Trees and plants near ${esc(h.name)}</h2>`;
    if (!table) { get().then(() => { if (ui.open?.plantsAt === id) $('body').innerHTML = hutPlants(id); }); return `${top}${waiting()}`; }
    const all = (likely(table, id) ?? []).map((x) => x.plant);
    return `${top}<button class="go" data-leaf="new">What plant is that?</button><p>The most likely first in each list.</p>
      ${FORMS.map(([k, , title]) => { const l = all.filter((p) => p.form === k); return l.length ? `<h3>${title}</h3>${grid(l, h)}` : ''; }).join('')}${basis}${caution}`;
  }
  const foundAt = (v) => { const h = byId.get(v.hut); return [h && `near ${esc(h.name)}`, v.date && when(v.date)].filter(Boolean).join(', '); };
  /** Everything about one plant. */
  function plantView(id, near) {
    const p = PLANTS.get(id), h = byId.get(near), v = state.plants[id], from = ui.open?.from;
    const back = from === 'leaf' ? '<button class="back" data-leaf="">What plant is that?</button>' : from ? `<button class="back" data-plant="${from}"${h ? ` data-near="${near}"` : ''}>${esc(PLANTS.get(from).name)}</button>` : h ? `<button class="back" data-plantsat="${near}">Plants near ${esc(h.name)}</button>` : '<button class="back" data-plants>Your plants</button>';
    return `${back}<h2>${esc(p.name)}</h2><p class="maori">${[p.maori && `<b lang="mi">${esc(p.maori)}</b>`, p.also && esc(p.also), p.isle && `${p.isle === 'N' ? 'North' : 'South'} Island only`].filter(Boolean).join(' · ')}</p>
      <div class="pics told" tabindex="0" role="group" aria-label="Photos of ${esc(p.name)}">${p.photos.map((x, i) => `<figure><img src="/plants/${p.id}-${i + 1}.webp" alt="${esc(p.name)}: ${esc(x.say)}" width="640" height="480"><figcaption>${esc(x.say)}</figcaption></figure>`).join('')}</div>
      ${p.warn ? `<p class="beware${p.care ? ' bad' : ''}">${esc(p.warn)}</p>` : ''}
      <button class="${v ? 'alt' : 'go'}" data-gotplant="${id}" aria-pressed="${!!v}">${v ? 'Not found after all' : 'I found one'}</button>${v ? `<p>Found${foundAt(v) ? ` ${foundAt(v)}` : ''}.</p>` : ''}
      <h3>The best clue</h3><p>${esc(p.tell)}</p><h3>What it looks like</h3><p>${esc(p.look)}</p><h3>${p.form === 'fern' ? 'Spores' : 'Flowers and fruit'}</h3><p>${esc(p.bloom)}</p>
      ${p.mix ? `<h3>Easily mixed up with</h3><ul class="mix">${Object.entries(p.mix).map(([k, say]) => `<li><button class="who" data-plant="${k}" data-from="${id}"${h ? ` data-near="${near}"` : ''}><img class="face" src="/plants/${k}.webp" alt="" width="56" height="56" loading="lazy"><span><strong>${esc(PLANTS.get(k).name)}</strong><small>${esc(say)}</small></span></button></li>`).join('')}</ul>` : ''}
      <p><small>Scientific name${p.latin.length > 1 ? 's' : ''}: <i>${p.latin.map(esc).join(', ')}</i>. Photos, cropped: ${p.photos.map(by).join('; ')}.</small></p>${caution}`;
  }
  /** The list of every plant in the guide, with the ones found filled in. */
  function view() {
    const row = (p) => { const v = state.plants[p.id]; return `<li class="bird life${v ? ' got' : ''}"><button class="who" data-plant="${p.id}"><img class="face" src="/plants/${p.id}.webp" alt="" width="56" height="56" loading="lazy"><span><strong>${both(p)}</strong><small>${v ? `Found${foundAt(v) ? ` ${foundAt(v)}` : ''}` : 'Not found yet'}</small></span></button></li>`; };
    const order = (l) => [...l.filter((p) => state.plants[p.id]), ...l.filter((p) => !state.plants[p.id])];
    return `<button class="back" data-back>Done</button><h2>Your plants</h2><div class="won"><b>${list.filter((p) => state.plants[p.id]).length}</b><span>of ${list.length} plants found</span></div>
      <button class="go" data-leaf="new">What plant is that?</button>
      ${FORMS.map(([k, , title]) => `<h3>${title}</h3><ul>${order(list.filter((p) => p.form === k)).map(row).join('')}</ul>`).join('')}
      <p><small>Photos by people on iNaturalist, named on each plant’s own page.</small></p>${caution}`;
  }
  const button = () => (look.plants ? '<button class="lines" data-plants><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M8 22C9 9 18 3 38 3c0 14-10 19-27 15M8 22c4-7 11-11 20-13"/></svg>Trees and plants</button>' : '');

  // ---- What plant is that?
  const blank = () => ({ form: '', leaf: '', long: 0, signs: [], colours: [], where: '' });
  const seen = { near: null, sure: false, ...blank() }, NEAR = 15000;
  function locate(fix) {
    const n = nearestHut(huts, fix.lat, fix.lon);
    if (n && n.m < NEAR) { seen.near = n.hut; seen.sure = true; }
    if (ui.open?.leaf) redraw();
  }
  function redraw() { const at = $('body').scrollTop; $('body').innerHTML = leafView(); $('body').scrollTop = at; }
  function openLeaf(back = false) {
    if (!back) {
      Object.assign(seen, blank(), { near: ui.open?.hut ?? byId.get(ui.open?.plantsAt) ?? null, sure: false });
      const fix = here();
      if (fix) locate(fix);
      else navigator.geolocation?.getCurrentPosition(({ coords: c }) => locate({ lat: c.latitude, lon: c.longitude }), () => {}, { maximumAge: 600000, timeout: 60000 });
    }
    go({ leaf: true });
  }
  /** Likely plants where someone is: near the closest hut, or anywhere in the area being looked at. */
  function around() {
    if (seen.near) return (likely(table, seen.near.id) ?? []).map((x) => x.plant);
    const sum = new Map();
    for (const h of huts) if (h.region === ui.region) for (const x of likely(table, h.id) ?? []) sum.set(x.plant, (sum.get(x.plant) ?? 0) + x.often);
    return [...sum].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  }
  function leafView() {
    const top = '<button class="back" data-back>Done</button><h2>What plant is that?</h2>';
    if (!table) { get().then(() => { if (ui.open?.leaf) redraw(); }); return `${top}${waiting()}`; }
    const close = around(), near = fits(close, seen), far = fits(list.filter((p) => !close.includes(p)), seen), told = seen.form || seen.leaf || seen.long || seen.where || seen.signs.length || seen.colours.length;
    const one = (key, l) => l.map(([k, t]) => `<button data-sawplant="${key}" data-is="${k}" aria-pressed="${seen[key] === k}">${t}</button>`).join('');
    const many = (key, l, inner) => l.map((x) => `<button data-sawplant="${key}" data-is="${x[0]}" aria-pressed="${seen[key].includes(x[0])}"${key === 'colours' ? ` aria-label="${x[2]}"` : ''}>${inner(x)}</button>`).join('');
    return `${top}<p>${seen.near ? `Plants ${seen.sure ? 'near you, around' : 'around'} ${esc(seen.near.name)}` : `Plants in ${esc(areaName(ui.region))}`}, the most likely first. Say what you can see, and skip what you are not sure of.</p>
      <p class="ask" id="lf-form">What sort of plant?</p><div class="chips" role="group" aria-labelledby="lf-form">${one('form', FORMS)}</div>
      <p class="ask" id="lf-leaf">What are the leaves like?</p><div class="leaves" role="group" aria-labelledby="lf-leaf">${LEAVES.map(([k, t, svg]) => `<button data-sawplant="leaf" data-is="${k}" aria-pressed="${seen.leaf === k}">${svg}${t}</button>`).join('')}</div>
      <p class="ask" id="lf-long">A leaf is as long as a…</p><div class="seg" role="group" aria-labelledby="lf-long">${LONG.slice(1).map((t, i) => `<button data-sawplant="long" data-is="${i + 1}" aria-pressed="${seen.long === i + 1}">${t}</button>`).join('')}</div>
      <p class="ask" id="lf-signs">Anything else?</p><div class="chips" role="group" aria-labelledby="lf-signs">${many('signs', SIGNS, ([, t]) => t)}</div>
      <p class="ask" id="lf-col">Colour of flowers or fruit</p><div class="dabs four" role="group" aria-labelledby="lf-col">${many('colours', COLOURS, ([k, c]) => `<i style="background:${c}"></i>${k}`)}</div>
      <p class="ask" id="lf-where">Where is it?</p><div class="chips" role="group" aria-labelledby="lf-where">${one('where', PLACES)}</div>
      <h3 aria-live="polite">${near.length ? (told ? `${plural(near.length, 'plant')} it could be` : `${plural(near.length, 'likely plant')}`) : 'No likely plant fits all of that'}</h3>${told ? '<button class="alt" data-sawplant="clear">Start again</button>' : ''}${near.length ? grid(near, seen.near, 'leaf') : '<p>Try taking off one answer. Young plants can have very different leaves.</p>'}
      ${told && far.length ? `<h3>Less likely here</h3>${grid(far, seen.near, 'leaf')}` : ''}${told ? '' : basis}${caution}`;
  }

  /** Handles a press on anything of ours. Returns true if it was. */
  function press(b) {
    const d = b.dataset;
    if (d.sawplant) {
      const { sawplant: key, is } = d;
      if (key === 'clear') Object.assign(seen, blank());
      else if (Array.isArray(seen[key])) seen[key] = seen[key].includes(is) ? seen[key].filter((x) => x !== is) : [...seen[key], is];
      else { const v = key === 'long' ? +is : is; seen[key] = seen[key] === v ? blank()[key] : v; }
      redraw();
      $('body').querySelector(key === 'clear' ? '[data-sawplant="form"]' : `[data-sawplant="${key}"][data-is="${is}"]`)?.focus({ preventScroll: key !== 'clear' });
      return true;
    }
    if (d.gotplant) {
      const fix = here(), close = fix && nearestHut(huts, fix.lat, fix.lon), hut = close ? (close.m < NEAR ? close.hut.id : '') : ui.open?.near ?? '';
      const on = find(d.gotplant, hut, isoDay(new Date()));
      keep();
      const at = $('body').scrollTop;
      $('body').innerHTML = plantView(ui.open.plant, ui.open.near); $('body').scrollTop = at;
      $('body').querySelector('[data-gotplant]')?.focus({ preventScroll: true });
      if (on) toast(`${PLANTS.get(d.gotplant).name} added to your plants`, `${plural(Object.keys(state.plants).length, 'plant')} so far`);
      return true;
    }
    if (d.plant) { go({ plant: d.plant, near: d.near, from: d.from }); return true; }
    if ('leaf' in d) { openLeaf(d.leaf === ''); return true; }
    if (d.plantsat) { go({ plantsAt: d.plantsat }); return true; }
    if ('plants' in d) { go({ plants: true }); return true; }
    return false;
  }
  return { atHut, hutPlants, plantView, view, leafView, openLeaf, button, press };
}
