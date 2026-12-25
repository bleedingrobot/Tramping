// The page for the whole country: a map of every hut, and a list of the areas to go to or keep on this device.
import { GAPS, MAPS, REGIONS } from './geo.js';

const BOX = { x: 63042, y: 39424, w: 2240, h: 3170 }; // the corners of public/art/nz.webp in zoom 8 pixels, from scripts/bake_nz.py
const WORLD = 65536;
const NATIONAL = `${import.meta.env?.BASE_URL ?? '/'}art/nz.webp`;
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>', SAVE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>';

/** Where a place falls on the map of the country, in its own pixels. */
export function spot(lat, lon) {
  const s = Math.sin(lat * Math.PI / 180);
  return [(lon + 180) / 360 * WORLD - BOX.x, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD - BOX.y];
}
/** The area of the hut nearest a tap on the map, given as fractions of its width and height. */
export function areaAt(fx, fy, huts) {
  const x = fx * BOX.w, y = fy * BOX.h;
  let best = null, m = 160; // pixels: further than this from any hut is the sea
  for (const h of huts) { const [a, b] = spot(h.lat, h.lon), d = Math.hypot(a - x, b - y); if (d < m) { m = d; best = h.region; } }
  return best;
}

/** `all` is the bytes still wanted to keep every area, `left` whether any kept area is still to arrive in full, and savedNote(id) says in a word or two how an area stands on this device. */
export function areasView({ esc, plural, huts, isBagged, isKept, savedNote, here, trouble, all, left }) {
  const count = (list) => list.filter((h) => isBagged(h.id)).length;
  const kept = REGIONS.filter((r) => isKept(r.id)), mine = kept.length <= 8 ? REGIONS.filter((r) => isKept(r.id) || r.id === here) : [];
  const dot = (h) => { const [x, y] = spot(h.lat, h.lon); return `M${x.toFixed(0)} ${y.toFixed(0)}h0`; };
  const dots = (cls, list) => `<path class="${cls}" d="${list.map(dot).join('')}"/>`;
  const row = (r) => {
    const list = huts.filter((h) => h.region === r.id), n = count(list), on = isKept(r.id), name = esc(r.long);
    return `<li${r.id === here ? ' class="here"' : ''}><button class="row" data-area="${r.id}"><span><strong>${name}</strong>${r.gap ? '' : `<small>${n} of ${plural(list.length, 'hut')}</small>`}</span>${r.gap ? '' : `<i style="--k:${n / list.length}"></i>`}</button>`
      + `<button class="keep" data-keep="${r.id}" role="switch" aria-checked="${on}" aria-label="Keep ${name} on this device">${on ? TICK : SAVE}<small data-saved="${r.id}">${savedNote(r.id)}</small></button></li>`;
  };
  const island = (south) => REGIONS.filter((r) => !!r.south === south).sort((a, b) => b.lat - a.lat).map(row).join('');
  return `<button class="back" data-back>Back</button><h2>Where to?</h2>
    ${mine.length ? `<div class="mine" role="group" aria-label="Your areas">${mine.map((r) => `<button data-area="${r.id}" aria-pressed="${r.id === here}">${esc(r.name)}</button>`).join('')}</div>` : ''}
    <p>Tap the map, or pick from the list below it.</p>
    <button id="nzmap" class="nz" aria-label="Map of New Zealand. Tap an area to go there."><img src="${NATIONAL}" width="1120" height="1585" alt=""><svg viewBox="0 0 ${BOX.w} ${BOX.h}" aria-hidden="true">${dots('todo', huts.filter((h) => !isBagged(h.id)))}${dots('done', huts.filter((h) => isBagged(h.id)))}</svg></button>
    <p><small>The button beside each area keeps its maps, tracks and paintings on this device, for when there is no reception. In other areas, only the parts of the topo map you have looked at stay here.</small></p>
    ${trouble ? `<div class="msg" role="status"><p>${esc(trouble)}</p></div>` : ''}
    <h3>North Island</h3><ul class="areas">${island(false)}</ul>
    <h3>South Island and Rakiura</h3><ul class="areas">${island(true)}</ul>
    <details class="gaps"><summary>Places between the hut areas</summary><p>These have 3D and topo maps, tracks and main roads, but no huts in the list.</p><ul class="areas">${GAPS.map(row).join('')}</ul></details>
    ${MAPS.every((r) => isKept(r.id)) ? `<p>${left ? 'Every area is chosen. What is still to come saves by itself on Wi-Fi while the site is open, and carries on where it stopped.' : 'Everything is kept on this device.'}</p>` : `<button class="go" data-keepall>Save all of New Zealand${all ? ` (${all < 995e6 ? `${Math.round(all / 1e6)} MB` : `${(all / 1e9).toFixed(1)} GB`})` : ''}</button>`}`;
}
