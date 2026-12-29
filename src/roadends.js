// Road ends: which huts each one serves, how to drive there, and what DOC says about access.
import walks from './data/walks.json' with { type: 'json' };
import { distance } from './geo.js';
import { decode } from './network.js';
import { reach } from './suggest.js';
import { roadNames } from './waters.js';

const APART = 2500; // metres
const FAR = 9; // hours: a longer way in needs a night somewhere first
const CARS = { '4wd': '4WD road', permit: 'Permit and 4WD needed', permission: 'Ask the landowner first', foot: 'Limited vehicle access' };
export const carNote = (end) => CARS[end?.car] ?? '';
export const SIGN = '<svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><path class="post" d="M10.5 16h3v8h-3z"/><rect class="board" x="2.5" y="1" width="19" height="16" rx="2"/><path class="p" fill-rule="evenodd" d="M8.5 4h4.2a3.6 3.6 0 0 1 0 7.2h-1.7V14H8.5zm2.5 2.2V9h1.5a1.4 1.4 0 0 0 0-2.8z"/></svg>';

const CAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16v-4l2-5h12l2 5v4zM4 12h16"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/></svg>';
/** Opens Google Maps, or its app on a phone, with the drive from wherever the person is. */
export const driveTo = (end) => `https://www.google.com/maps/dir/?api=1&amp;destination=${end.lat.toFixed(5)},${end.lon.toFixed(5)}&amp;travelmode=driving`;
/** A road end in a list: its name opens its page, and the car beside it the drive there. `say` is ready-made HTML. */
export const endRow = (end, say, esc) => `<div class="endrow"><button class="trip" data-end="${esc(end.id)}"><strong>${esc(end.name)}</strong><small>${say}</small></button><a href="${driveTo(end)}" target="_blank" rel="noopener" aria-label="Drive to ${esc(end.name)} with Google Maps">${CAR}Drive</a></div>`;

export function createRoadends({ places, networks, huts, access, pace, alerts, esc, hrs, own }) {
  const roads = {}; // region -> { lines, ends }, once its tracks have loaded
  const served = new Map(); // road end id -> Map of hut id -> hours
  function hutsFrom(end) {
    if (!served.has(end.id)) {
      const net = networks[end.region], node = net?.places[end.id], out = new Map();
      if (!net) return out;
      if (node !== undefined) {
        // One that someone added is on the tracks as a campsite is, so its first steps are kept to one side.
        const best = reach(end.own ? { steps: { get: (n) => [...(net.steps.get(n) ?? []), ...(net.beside.get(n) ?? [])] } } : net, node, FAR);
        for (const h of huts) { const at = net.places[h.id]; if (h.region === end.region && best.has(at) && at !== node) out.set(h.id, best.get(at).cost); }
      }
      served.set(end.id, out);
    }
    return served.get(end.id);
  }
  const isHut = new Set(huts.map((h) => h.id));
  const lists = {};
  /** Road ends in a range that lead to a hut. The ones with no access notes come from the map alone: the quickest of any that are close together, and any other that is the only way to a hut. */
  function list(region) {
    if (lists[region]) return lists[region];
    const here = places.filter((p) => p.region === region && !isHut.has(p.id)), kept = here.filter((p) => p.car || p.own);
    const best = (p) => Math.min(...hutsFrom(p).values());
    const met = new Set(kept.filter((p) => !p.own).flatMap((p) => [...hutsFrom(p).keys()])), left = [];
    const keep = (p) => { kept.push(p); for (const id of hutsFrom(p).keys()) met.add(id); };
    for (const p of here.filter((x) => !x.car && !x.own && hutsFrom(x).size).sort((a, b) => best(a) - best(b))) {
      if (kept.every((q) => q.own || distance(p.lat, p.lon, q.lat, q.lon) > APART)) keep(p); else left.push(p);
    }
    for (const p of left) if ([...hutsFrom(p).keys()].some((id) => !met.has(id))) keep(p);
    if (networks[region]) lists[region] = kept;
    return kept;
  }
  const byWalk = (a, b) => !a.said - !b.said || (a.hours ?? 99) - (b.hours ?? 99);
  const forHut = (h) => list(h.region).map((end) => ({ end, said: end.huts?.[h.id], hours: hutsFrom(end).get(h.id) }))
    .filter((x) => x.said || x.hours !== undefined).sort(byWalk).slice(0, 5);
  const forEnd = (end) => huts.filter((h) => h.region === end.region).map((hut) => ({ hut, said: end.huts?.[hut.id], hours: hutsFrom(end).get(hut.id) }))
    .filter((x) => x.said || x.hours !== undefined).sort((a, b) => (a.hours ?? 0) - (b.hours ?? 0));

  const round = (h) => Math.max(0.25, Math.round(h * 4) / 4);
  function times({ said, hours }) {
    const own = hours !== undefined && `about ${hrs(round(hours * (pace() ?? 1)))} by the map`;
    return [said && `DOC: ${esc(said.replace(/\.$/, ''))}`, own].filter(Boolean).map((t) => t[0].toUpperCase() + t.slice(1)).join('. ');
  }
  const doc = (src, text) => `<a href="${esc(src)}" target="_blank" rel="noopener">${text}</a>`;
  const from = (src) => (src.includes('kapiticoast') ? 'Kāpiti Coast council page' : 'DOC page');

  /** DOC's pages for the walks that pass a place, which hold its newest access notes and alerts. */
  function pages(title, found) {
    if (!found.length) return '';
    return `<h3>${title}</h3><ul class="links">${found.map((w) => `<li><span>${doc(`https://www.doc.govt.nz/link/${w.link}.aspx`, esc(w.name))}${w.time ? `<br><small>${esc(w.time)}</small>` : ''}</span></li>`).join('')}</ul><p><small>Times are DOC's. Each page has its access notes and alerts, and needs reception.</small></p>`;
  }
  const pastHut = (h) => walks.filter((w) => w.huts.includes(h.id));
  const pastEnd = (end) => walks.filter((w) => w.ends.some(([lat, lon]) => distance(lat, lon, end.lat, end.lon) < 30));

  function hutSection(h) {
    const found = forHut(h), extra = access[h.id];
    const rows = found.map((x) => endRow(x.end, `${times(x)}${carNote(x.end) ? `. <b>${carNote(x.end)}</b>` : ''}`, esc)).join('');
    return `<h3>Road ends for this hut</h3>${extra ? `<p>${esc(extra.note)} ${doc(extra.src, 'DOC page')}</p>` : ''}${rows || (extra ? '' : '<p>No mapped track joins this hut to a road end within a day, and we have no DOC notes on a way in.</p>')}${pages('DOC tracks at this hut', pastHut(h))}`;
  }
  function drive(end) {
    const r = roads[end.region]?.ends[end.id];
    if (!r) return '';
    return `<div class="figs">${r.to ? `<div><b>${r.km < 1 ? 'Under 1' : Math.round(r.km)} km</b><span>from ${esc(r.to)}</span></div>` : ''}<div><b>${r.rough < 0.1 ? 'None' : r.rough < 1 ? 'Under 1 km' : `${Math.round(r.rough)} km`}</b><span>unsealed</span></div></div>`;
  }
  function endView(end) {
    const near = forEnd(end), note = carNote(end), walked = pastEnd(end), tracks = pages('DOC tracks from here', walked);
    return `<button class="back" data-ends>All road ends</button><h2>${esc(end.name)}</h2>${note ? `<p class="access"><b>${note}</b></p>` : ''}
      ${end.own ? own.form(end) : ''}${drive(end)}${end.go ? `<p>${esc(end.go)}</p>` : ''}
      ${end.notes ? `<h3>Before you go</h3><ul class="why">${end.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      ${alerts().atEnd(end, walked.map((w) => w.name))}
      ${end.car || end.own ? '' : `<p>This one comes from the Topo50 map. ${tracks ? 'Read the DOC pages below for how to get in, because the road may cross private land.' : 'We have no access notes for it, and it may cross private land, so check first.'}</p>`}
      <a class="go drive" href="${driveTo(end)}" target="_blank" rel="noopener">Drive there with Google Maps</a>
      <button class="alt" data-planfrom="${esc(end.id)}" style="margin-top:8px">Plan a tramp from here</button>
      ${near.length ? `<h3>Huts from here</h3>${near.map((x) => `<button class="trip" data-hut="${x.hut.id}"><strong>${esc(x.hut.name)}</strong><small>${times(x)}</small></button>`).join('')}` : ''}
      ${tracks}${end.own ? own.foot() : ''}
      <p><small>${end.lat.toFixed(5)}, ${end.lon.toFixed(5)}. ${end.src ? `Access notes from the ${doc(end.src, from(end.src))}, read on ${end.read ?? '24 December 2026'}. Roads close and rules change, so look again before you go. ` : ''}Google Maps needs reception; the rest of this page does not.</small></p>`;
  }
  function endsView(region) {
    const row = (p) => `<button class="trip" data-end="${esc(p.id)}"><strong>${esc(p.name)}</strong><small>${[carNote(p), forEnd(p).slice(0, 3).map((x) => esc(x.hut.name)).join(', ')].filter(Boolean).join('. ') || 'No hut within a day'}</small></button>`;
    const all = list(region).sort((a, b) => a.name.localeCompare(b.name, 'en-NZ')), mine = all.filter((p) => p.own), known = all.filter((p) => p.car), rest = all.filter((p) => !p.car && !p.own);
    return `<button class="back" data-tab="plan">All plans</button><h2>Road ends</h2>${own.addButton()}${mine.length ? `<h3>Added by you</h3>${mine.map(row).join('')}<h3>All others</h3>` : ''}${known.map(row).join('')}
      ${rest.length ? `<h3>From the map only</h3><p><small>We have no access notes of our own for these. Some may cross private land.</small></p>${rest.map(row).join('')}` : ''}`;
  }
  /** The roads to the road ends, for the 3D map. */
  const lines = [], written = []; // and what to write along them
  /** Takes in the roads of an area once its file has loaded. */
  function learn(region, found) {
    roads[region] = found;
    lines.push(...found.lines.map((l) => ({ region, surface: l.surface, points: decode(l.line) })));
    written.push(...roadNames(region, found.names));
  }
  /** Works everything out again, after someone's own road ends have changed. */
  function forget() { served.clear(); for (const id of Object.keys(lists)) delete lists[id]; }
  return { list, forget, forHut, forEnd, hutSection, endView, endsView, lines, written, learn };
}
