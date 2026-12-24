// DOC's campsites: where they are, what is at each one and how to get there. The list is made by scripts/camps.py.
import list from './data/camps.json' with { type: 'json' };
import { distance, onMap } from './geo.js';
import { driveTo } from './roadends.js';

export const camps = list.map((c) => ({ ...c, camp: true }));
export const TENT = '<svg class="sign camp" viewBox="0 0 24 24" aria-hidden="true"><path class="post" d="M10.5 16h3v8h-3z"/><rect class="board" x="2.5" y="1" width="19" height="16" rx="2"/><path class="p" fill-rule="evenodd" d="M12 3.6 5 14.4h14zm0 5.4 2.6 5.4H9.4z"/></svg>';
/** Whether a car can get there. DOC gives no way in for a few, and those count as neither. */
export const drivable = (c) => /car|campervan|4wd/i.test(c.way ?? '');
const near = {};
/** The campsites on an area's map: its own, then those that belong to a neighbour. */
export const campsOn = (id) => (near[id] ??= [...camps.filter((c) => c.region === id), ...camps.filter((c) => c.region !== id && onMap(id, c.lat, c.lon))]);

const KINDS = { 'great walk': 'Great Walk', serviced: 'Serviced', standard: 'Standard', basic: 'Basic', backcountry: 'Backcountry' };
const WAYS = { foot: 'on foot', boat: 'by boat', car: 'by car', campervan: 'by campervan', caravan: 'with a caravan', '4wd': 'by 4WD', 'mountain bike': 'by mountain bike' };
const or = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} or ${words.at(-1)}` : words[0]);
export const wayIn = (c) => { const w = (c.way ?? '').split(',').map((x) => WAYS[x.trim().toLowerCase()]).filter(Boolean); return w.length ? `You can get here ${or(w)}.` : ''; };
const DOGS = { 'no dogs': 'No dogs.', 'dogs on a leash only': 'Dogs on a leash only.', 'dogs with doc permit only': 'Dogs only with a DOC permit.', 'dogs allowed - under control': 'Dogs are allowed, under control.', 'dogs with doc permit -hunting': 'Dogs only with a DOC hunting permit.' };

export function createCamps({ esc, plural, metres, hrs, huts, areaName, thingsThere, wayTo, readOn, alerts }) {
  const kind = (c) => KINDS[c.type] ?? '';
  function row(c, away = false) {
    const say = [away && (c.region ? areaName(c.region) : c.near), c.closed && 'Closed', kind(c), !away && c.sites && plural(c.sites, 'site')].filter(Boolean).join(', '), warn = alerts.mark(c);
    return `<li class="hut"><button class="row camprow" data-camp="${esc(c.id)}">${TENT}<span><strong>${esc(c.name)}</strong><small>${esc(say)}${warn && `${say ? ', ' : ''}<b class="warned">${warn}</b>`}</small></span>${c.alt === undefined ? '' : `<small>${metres(c.alt)}</small>`}</button></li>`;
  }
  const byName = (a, b) => a.name.localeCompare(b.name, 'en-NZ');
  /** The campsites of an area, the ones that take some walking or a boat first. */
  function view(region) {
    const mine = campsOn(region).slice().sort(byName), walk = mine.filter((c) => c.way && !drivable(c)), drive = mine.filter(drivable), rest = mine.filter((c) => !c.way);
    const part = (title, some) => (some.length ? `<h3>${title}</h3><ul>${some.map((c) => row(c)).join('')}</ul>` : '');
    return `<button class="back" data-tab="plan">All plans</button><h2>Campsites</h2>
      ${part('Walk or boat in', walk)}${part('Drive in', drive)}${part('Way in not listed', rest)}
      ${mine.length ? '' : `<p>DOC has no campsites in ${esc(areaName(region))}.</p>`}
      <p><small>These are the ones DOC looks after. Council and private campgrounds are not here. To mark a good spot of your own, add a track note.</small></p>`;
  }
  /** The nearest huts, with the walk to each where there is a track. */
  function around(c) {
    const some = huts.map((h) => ({ h, m: distance(c.lat, c.lon, h.lat, h.lon) })).filter((x) => x.m < 15000).sort((a, b) => a.m - b.m).slice(0, 4).map((x) => ({ ...x, way: wayTo(c, x.h) }));
    return some.length ? `<h3>Huts near here</h3>${some.map(({ h, m, way }) => `<button class="trip" data-hut="${h.id}"><strong>${esc(h.name)}</strong><small>${way ? `${way.km.toFixed(1)} km by track, about ${hrs(way.time)}` : `${(m / 1000).toFixed(1)} km in a straight line`}</small></button>`).join('')}` : '';
  }
  function campView(c) {
    const dogs = DOGS[c.dogs?.toLowerCase()] ?? '';
    return `<button class="back" data-camps>All campsites</button><h2>${esc(c.name)}</h2>
      <div class="figs">${c.alt === undefined ? '' : `<div><b>${metres(c.alt)}</b><span>altitude</span></div>`}${c.sites ? `<div><b>${c.sites}</b><span>${c.sites === 1 ? 'site' : 'sites'}</span></div>` : ''}${kind(c) ? `<div><b>${kind(c)}</b><span>type</span></div>` : ''}</div>
      ${c.closed ? `<p class="access"><b>Closed, on DOC's list of ${readOn}.</b> Check its page before you go.</p>` : ''}
      ${c.about ? `<p>${esc(c.about)}</p>` : ''}
      <p>${[wayIn(c), dogs].filter(Boolean).join(' ')}</p>
      ${alerts.atCamp(c)}
      ${c.has ? `<h3>At the campsite</h3><p>${esc(thingsThere(c.has))}</p>` : ''}
      ${c.link ? `<p><a href="https://www.doc.govt.nz/link/${c.link}.aspx" target="_blank" rel="noopener">DOC's page for this campsite</a> has ${c.book ? 'bookings, ' : ''}fees and alerts.</p>` : ''}
      ${drivable(c) ? `<a class="go drive" href="${driveTo(c)}" target="_blank" rel="noopener">Drive there with Google Maps</a>` : ''}
      ${c.region && !c.closed ? `<button class="alt" data-plancamp="${esc(c.id)}" style="margin-top:8px">Plan a tramp here</button>` : ''}
      ${around(c)}
      <p><small>${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}. Campsites: Department of Conservation, CC BY 4.0, read on ${readOn}. Its page and Google Maps need reception; the rest of this page does not.</small></p>`;
  }
  return { row, view, campView };
}
