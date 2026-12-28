// The line that slides across the topo map, with an old map to the left of it and today's to the right.
import L from 'leaflet';
import { YEARS, unpackGaps, yearAt, yearWords } from './old.js';
import { areasAt, hasOld } from './packs.js';

const $ = (id) => document.getElementById(id);
const EDGE = 26; // px the line keeps from the sides, so its handle can always be reached
const BUTTONS = 62; // px the map buttons take up on the right

/** turner knows which way round the map is, and tiles(year) makes the layer for a year, in the pane "old". */
export function createSweep({ map, turner, height, tiles }) {
  const pane = map.createPane('old'), line = $('sweep'), bar = $('years');
  pane.style.zIndex = 250; // over today's map, under tracks and huts
  const paper = pane.appendChild(L.DomUtil.create('div', 'oldpaper')); // so today's map never shows through while old tiles load
  paper.hidden = true; // until an old map is on
  const rims = L.layerGroup(), rim = L.svg({ pane: 'old', padding: 0.3 });
  let gaps = null, asked = false; // where a year has no map and another stands in
  let shown = []; // those of them that are large enough to see from this far out
  let on = false, year = 1969, layer = null, share = 0.5;

  const phone = () => innerWidth <= 760;
  /** The part of the map that is not under the panel. */
  const room = () => { const left = phone() ? 0 : $('panel').offsetWidth; return { left, width: turner.screen().width - left, bottom: phone() ? height() : 0 }; };
  function place() {
    if (!on) return;
    const { left, width, bottom } = room(), x = Math.round(left + Math.min(width - EDGE - BUTTONS, Math.max(EDGE, width * share))), { width: w, height: h } = turner.screen(), size = map.getSize();
    const a = map.containerPointToLayerPoint([-size.x, -size.y]), b = map.containerPointToLayerPoint([size.x * 2, size.y * 2]);
    const corner = (x, y) => { const p = map.containerPointToLayerPoint(turner.toBox([x, y])); return `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`; };
    const part = (l, r) => `polygon(${corner(l, -h)},${corner(r, -h)},${corner(r, 2 * h)},${corner(l, 2 * h)})`; // straight up the screen, however the map is turned
    pane.style.clipPath = part(-w, x);
    L.DomUtil.setPosition(paper, a);
    paper.style.width = `${b.x - a.x}px`; paper.style.height = `${b.y - a.y}px`;
    paper.hidden = false;
    map.getPane('overlayPane').style.clipPath = part(x, 2 * w); // today's tracks would hide the old ones
    line.style.left = `${x}px`;
    line.style.setProperty('--mid', `${(h - bottom) / 2}px`);
    line.classList.toggle('atleft', x - left < 110); // no room for a label on that side
    line.classList.toggle('atright', left + width - x < 110 + BUTTONS);
    line.setAttribute('aria-valuenow', Math.round(share * 100));
    bar.style.left = `${left}px`;
    bar.style.bottom = `${bottom}px`;
  }
  /** The years that places across the old side are really from. */
  function sight(left, width, bottom) {
    const out = [], end = parseFloat(line.style.left), tall = turner.screen().height - bottom;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) {
      const c = map.containerPointToLatLng(turner.toBox([left + (end - left) * (i + 0.5) / 8, tall * (j + 0.5) / 12]));
      out.push(yearAt(shown, year, c.lat, c.lng));
    }
    return out;
  }
  /** Draws a line round each part that shows another year, and writes the year on it where there is room. */
  function drawRims() {
    rims.clearLayers();
    if (!on || !gaps) return;
    shown = gaps[year].filter(({ box: [s, w, n, e] }) => { const a = map.project([s, w]), b = map.project([n, e]); return Math.max(b.x - a.x, a.y - b.y) >= 22; });
    for (const { from, rings, at, km } of shown) {
      L.polygon(rings, { renderer: rim, pane: 'old', className: 'oldrim', fill: false, interactive: false }).addTo(rims);
      const px = km * 1000 / (156543 * Math.cos(at[0] * Math.PI / 180) / 2 ** map.getZoom());
      if (px > 17) L.marker(at, { pane: 'old', interactive: false, keyboard: false, icon: L.divIcon({ className: 'oldtag', html: `<b>${from}</b>`, iconSize: [44, 22] }) }).addTo(rims);
    }
  }
  /** What the year's map is, or why there is none to see. */
  function note() {
    if (!on) return;
    const { left, width, bottom } = room(), c = map.containerPointToLatLng(turner.toBox([left + width / 2, (turner.screen().height - bottom) / 2]));
    const n = 2 ** 12, r = c.lat * Math.PI / 180, x = Math.floor((c.lng + 180) / 360 * n), y = Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n);
    const here = navigator.onLine || hasOld(areasAt(12, x, y));
    const seen = here && gaps ? sight(left, width, bottom) : [year];
    $('then').textContent = seen.every((y) => y === seen[0]) ? seen[0] : year;
    $('yearnote').textContent = here ? yearWords(year, seen) : 'With no reception, old maps that are not saved, or looked at here before, show only roughly.';
  }
  function draw() {
    layer?.off('tileunload', drop).remove();
    layer = on ? tiles(year).on('tileunload', drop).addTo(map) : null;
    line.hidden = bar.hidden = !on;
    document.body.classList.toggle('sweeping', on);
    for (const b of bar.querySelectorAll('button')) b.setAttribute('aria-pressed', +b.dataset.year === year);
    look();
    line.setAttribute('aria-valuetext', `${year} on the left, today on the right`);
    if (on) { rims.addTo(map); place(); note(); } else { rims.remove(); paper.hidden = true; pane.style.clipPath = map.getPane('overlayPane').style.clipPath = ''; }
  }
  /** The outlines are in the site's own files, fetched the first time an old map is shown. */
  function look() {
    if (asked) return drawRims();
    asked = true;
    import('./data/old-gaps.json').then((d) => { gaps = unpackGaps(d.default); drawRims(); note(); }, () => { asked = false; });
  }
  const drop = (e) => e.tile.stop.abort();

  $('yearpick').innerHTML = YEARS.map(([y]) => `<button data-year="${y}">${y}</button>`).join('');
  bar.addEventListener('click', (e) => { const y = +e.target.closest('button[data-year]')?.dataset.year; if (y && y !== year) { year = y; draw(); } });
  const slide = (x) => { const { left, width } = room(); share = Math.min(1, Math.max(0, (x - left) / width)); place(); };
  line.addEventListener('pointerdown', (e) => { line.setPointerCapture(e.pointerId); e.preventDefault(); line.focus({ preventScroll: true }); });
  line.addEventListener('pointermove', (e) => { if (line.hasPointerCapture(e.pointerId)) slide(e.clientX); });
  line.addEventListener('lostpointercapture', note);
  line.addEventListener('keydown', (e) => {
    const to = { ArrowLeft: share - 0.05, ArrowRight: share + 0.05, Home: 0, End: 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); e.stopPropagation();
    share = Math.min(1, Math.max(0, to));
    place(); note();
  });
  map.on('move zoom viewreset resize', place);
  map.on('zoomend', drawRims); // Leaflet tells of this first
  map.on('moveend', note);
  new ResizeObserver(place).observe($('panel'));

  return { toggle(to = !on) { if (to !== on) { on = to; draw(); } return on; }, isOn: () => on, pick(to, part = share) { year = to; share = part; draw(); } };
}
