// Plane wrecks: where aircraft came down in the ranges, who was aboard, and what is left. Many are graves, so the words are plain and nothing is ticked off.
// The list is src/data/wrecks.json, kept by hand; the README says how a place is chosen. It comes with the site, so it works with no reception.
import { distance, onMap } from './geo.js';
import { plain } from './names.js';

export const unpack = (w) => ({ ...w, id: `wreck/${w.id}`, key: w.id, wreck: true });
/** The sign on both maps and in lists: a small aeroplane. */
export const wreckSign = () => '<svg viewBox="0 0 24 24" class="wrecksign" aria-hidden="true"><circle class="b" cx="12" cy="12" r="10.4"/><path class="p" d="M12 4.6c.8 0 1.2.9 1.2 2v2.7l5.6 3.3v1.7l-5.6-1.6v3.2l1.8 1.4v1.2L12 17.8l-3 .7v-1.2l1.8-1.4v-3.2l-5.6 1.6v-1.7l5.6-3.3V6.6c0-1.1.4-2 1.2-2z"/></svg>';
const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** Oldest first. */
export const inOrder = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
/** How many died, in a few words. */
export const toll = (w) => (w.died === 0 ? 'Everyone survived' : w.died === w.aboard ? (w.died === 1 ? 'The pilot died' : w.died === 2 ? 'Both aboard died' : `All ${w.died} aboard died`) : `${w.died} of the ${w.aboard} aboard died`);
/** How sure its place on the map is. */
export function placed(w) {
  if (w.place === 'map') return `Placed where LINZ's Topo50 map marks a wreck.${w.note ? ` ${w.note}` : ''}`;
  const far = w.within < 1000 ? `${w.within} m` : `${w.within / 1000} km`;
  return `Placed from written descriptions, so the site may be up to about ${far} from the sign.`;
}

export function createWrecks({ esc, plural, huts, ui, look, here, areaName, go, goTo, redraw, show }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/wrecks.json').then((d) => { list = d.default.map(unpack).sort(inOrder); drawMarks(); if (ui.open?.wrecks || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setWrecks', look.wrecks && list ? list : []); }
  const far = (m) => (m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1)} km`);
  const row = (w, more = '') => `<li class="hut wreck"><button class="row" data-wreck="${w.key}">${wreckSign()}<span><strong>${esc(w.name)}</strong><small>${[more, day(w.date), esc(w.craft)].filter(Boolean).join(' · ')}</small></span></button></li>`;
  const button = () => '<button class="lines" data-wrecks><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M24 2c1.3 0 2 1.5 2 3.5v4l11 5.5v2.5l-11-2.5v4l3 2v1.5l-5-1-5 1V21l3-2v-4l-11 2.5V15l11-5.5v-4C22 3.5 22.7 2 24 2z"/></svg><span>Plane wrecks</span></button>';

  function view() {
    const head = '<button class="back" data-back>Done</button><h2>Plane wrecks</h2>';
    if (!list) { load(); return `${head}<p role="status">Loading the plane wrecks…</p>`; }
    const mine = list.filter((w) => onMap(here(), w.lat, w.lon)), rest = list.filter((w) => !mine.includes(w));
    return `${head}<p>Aircraft that came down in the ranges, and the people who were aboard. ${look.wrecks ? 'Tap one here or on the map.' : 'Turn on Plane wrecks in Settings to see them on the map.'}</p>
      ${CARE}
      ${mine.length ? `<h3>In ${esc(areaName(here()))}</h3><ul>${mine.map((w) => row(w)).join('')}</ul>` : `<p>None found in ${esc(areaName(here()))} yet.</p>`}
      ${rest.length ? `<h3>Elsewhere</h3><ul>${rest.map((w) => row(w, w.region ? esc(areaName(w.region)) : '')).join('')}</ul>` : ''}
      <p><small>This is not every crash. Ones from the last 50 years are left out, for the families' sake.</small></p>`;
  }
  const CARE = '<p class="warned">People died at most of these places, and some are buried there. Leave everything where it lies and take nothing home.</p>';
  function wreckView(w) {
    const near = huts.map((x) => ({ x, m: distance(w.lat, w.lon, x.lat, x.lon) })).filter((o) => o.m < 12000).sort((a, b) => a.m - b.m).slice(0, 3);
    const next = (list ?? []).filter((x) => x !== w).map((x) => ({ x, m: distance(w.lat, w.lon, x.lat, x.lon) })).filter((o) => o.m < 25000).sort((a, b) => a.m - b.m).slice(0, 3);
    const facts = [['Date', day(w.date)], ['Aircraft', w.craft], ['Aboard', toll(w)], ['There now', w.left]];
    return `<button class="back" data-wrecks>All plane wrecks</button><h2>${esc(w.name)}</h2>
      ${w.grave ? '<p class="warned">This is a grave. Leave everything where it lies and take nothing home.</p>' : w.died ? `<p class="warned">${w.died === 1 ? 'Someone' : 'People'} died here. Leave everything where it lies and take nothing home.</p>` : '<p class="warned">Leave anything you find where it lies.</p>'}
      <dl class="wreckfacts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${w.story.map((p) => `<p>${esc(p)}</p>`).join('')}
      ${w.crew?.length ? `<h3>${w.died ? 'In memory of' : 'Aboard'}</h3><ul class="crew">${w.crew.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      <button class="alt" data-wreckat>Show it on the map</button>
      <p class="fine">Most wrecks are off the tracks, on steep ground with sharp metal. This page is not a guide to getting there.</p>
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ x }) => `<button data-hut="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      ${next.length ? `<h3>Other plane wrecks near here</h3><ul>${next.map(({ x, m }) => row(x, `${far(m)} away`)).join('')}</ul>` : ''}
      <p class="from">From ${w.sources.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`).join(', ')}.</p>
      <p><small>${w.lat.toFixed(4)}, ${w.lon.toFixed(4)}. ${esc(placed(w))}${w.place === 'map' ? ' Map: LINZ, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.' : ''}</small></p>`;
  }
  /** For a hut's page: the ones within a few kilometres. */
  function atHut(x) {
    const near = look.wrecks && list ? list.map((w) => ({ w, m: distance(w.lat, w.lon, x.lat, x.lon) })).filter((o) => o.m < 5000).sort((a, b) => a.m - b.m).slice(0, 3) : [];
    return near.length ? `<h3>Plane wrecks near here</h3><ul>${near.map(({ w, m }) => row(w, `${far(m)} away`)).join('')}</ul>` : '';
  }
  /** The ones whose name or aircraft matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.wrecks ? (list ?? []).filter((w) => plain(`${w.name} ${w.craft} plane wreck`).includes(q)) : [];
    return found.length ? `<li class="apart"><h3>${plural(found.length, 'plane wreck')}</h3></li>${found.map((w) => row(w, w.region ? esc(areaName(w.region)) : '')).join('')}` : '';
  }
  async function pick(w) {
    const from = ui.open?.wrecks ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.wreck ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ wreck: w, from }, 'huts');
    await goTo(w);
    if (ui.open?.wreck === w) show('focus', w.lat, w.lon);
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.wreck) { const w = list?.find((x) => x.key === d.wreck); if (w) pick(w); }
    else if ('wrecks' in d) { const to = ui.open?.from ?? { wrecks: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if ('wreckat' in d) show('focus', ui.open.wreck.lat, ui.open.wreck.lon);
    else return false;
    return true;
  }
  return { load, button, view, wreckView, atHut, matching, pick, press, drawMarks };
}
