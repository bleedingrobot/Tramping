// The parts of a plan that are not on an official track, said one by one: where each is, where its line came from, and what is known that needs checking there.
// Nothing here is guessed. What a route's own page says is used as it is, and where the site has nothing it says so. The rules are in the README, "Parts to check".
import { distance } from './geo.js';
import { isUnofficial, nearestOn } from './network.js';

const LEAST = 0.1, NEAR = 0.15, WET = 30, WET_KM = 0.3, STEP = 25; // km: shorter bits are only two lines drawn a little apart, and how close to its end counts as the end; metres from a river's line that count as beside it; km of that worth saying; metres between looks
const FROM = {
  guide: 'from NZ Route Guides', drawn: 'drawn by this site to join up Route Guides lines', file: 'from a file someone added', osm: 'from OpenStreetMap', old: 'an old track from LINZ\'s 1999 map', walked: 'from a GPS recording',
};
const TELL = {
  guide: 'This site has nothing on its markers, river crossings or what it is like now.',
  osm: 'It may be unmarked or overgrown. Anyone can add a line to OpenStreetMap, and this site has nothing more on it.',
  old: 'LINZ has since dropped it. It may be overgrown or gone, and may cross private land.',
  walked: 'It is one party\'s recording. It may be unmarked or overgrown.',
  none: 'This site has no track between them. The dotted line only joins the two places, so don\'t follow it. You need your own way here, from the Topo50 map or someone who knows it.',
};

const long = (points) => points.reduce((s, p, i) => s + (i ? distance(points[i - 1][0], points[i - 1][1], p[0], p[1]) / 1000 : 0), 0);
/** The kilometres of some lines that run in or beside a river or stream. The map's streams are not all there, so 0 does not mean there is no water. */
export function wetKm(lines, streams = []) {
  let km = 0;
  const all = lines.flat();
  if (!all.length) return 0;
  const box = [0, 1].map((k) => [Math.min(...all.map((p) => p[k])) - 0.001, Math.max(...all.map((p) => p[k])) + 0.001]), rivers = [];
  for (const [, lat, lon, ...by] of streams) { // [width, then the first point and the steps from it, in hundred-thousandths of a degree]
    const line = [[lat / 1e5, lon / 1e5]];
    for (let i = 0, a = lat, b = lon; i < by.length; i += 2) { a += by[i]; b += by[i + 1]; line.push([a / 1e5, b / 1e5]); }
    if (line.length > 1 && box.every(([lo, hi], k) => Math.min(...line.map((p) => p[k])) <= hi && Math.max(...line.map((p) => p[k])) >= lo)) rivers.push(line);
  }
  if (!rivers.length) return 0;
  for (const points of lines) for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1], points[i]], m = distance(p[0], p[1], q[0], q[1]), n = Math.max(1, Math.ceil(m / STEP));
    for (let j = 0; j < n; j++) { const f = (j + 0.5) / n, lat = p[0] + (q[0] - p[0]) * f, lon = p[1] + (q[1] - p[1]) * f; if (rivers.some((r) => nearestOn(r, lat, lon).m <= WET)) km += m / n / 1000; }
  }
  return km;
}

/** The pieces of a guided route that no track on the map covers. */
export const ownPieces = (net, id) => [...new Set([...net.beside.values()].flat().map((s) => s.e).filter((e) => e.guided === id))];
/** Which part of a guided route some pieces of it are, the way it is walked: "the first 1.2 km, from Kumeti Road". */
function whereOn(r, pieces, km, back) {
  if (km >= r.km - NEAR) return `all ${km.toFixed(1)} km`;
  const at = (p) => { const { i, f } = nearestOn(r.points, p[0], p[1]); return long(r.points.slice(0, i + 1)) + f * long(r.points.slice(i, i + 2)); };
  const runs = pieces.map((e) => [at(e.points[0]), at(e.points.at(-1))].sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]), lo = runs[0][0], hi = Math.max(...runs.map((x) => x[1]));
  if (Math.abs(hi - lo - km) < NEAR) { // in one stretch
    if (lo < NEAR) return `the ${back ? 'last' : 'first'} ${km.toFixed(1)} km, ${back ? 'to' : 'from'} ${r.from}`;
    if (hi > r.km - NEAR) return `the ${back ? 'first' : 'last'} ${km.toFixed(1)} km, ${back ? 'from' : 'to'} ${r.to}`;
  }
  return `${km.toFixed(1)} km of its ${r.km.toFixed(1)} km`;
}
/** A route's name the way it is walked. */
function named(r, back) {
  const plain = `${r.from} to ${r.to}`;
  return back && r.name.startsWith(plain) ? `${r.to} to ${r.from}${r.name.slice(plain.length)}` : r.name;
}
/** What is known of a guided route that needs checking, from its own words. */
function toCheck(r, wet) {
  const out = [], grade = /^\s*Distance:.*?\)\s*-\s*(.+)$/m.exec(r.notes ?? '')?.[1], skill = /^\s*Skills:\s*(.+)$/m.exec(r.notes ?? '')?.[1];
  if (grade || skill) out.push(`The guide says: ${[grade, skill].filter(Boolean).map((s) => s.trim().replace(/\s+-\s+/g, ', ').toLowerCase()).join(', ')}.`);
  const both = /Tararua Footprints describes it both ways \(([^)]*)\)[^.]*\.\s*/, book = both.exec(r.why ?? ''), why = (r.why ?? '').replace(both, '').trim();
  if (why) out.push(/[.!?)]$/.test(why) ? why : `${why}.`);
  if (wet >= (why ? WET_KM * 3 : WET_KM) && !/river|stream|creek|water\b/i.test(why)) out.push(`About ${wet.toFixed(1)} km of it runs in or beside a river or stream, so check how high the water is.`);
  if (!out.length) out.push(TELL.guide);
  if (book) out.push(`Read Tararua Footprints ${book[1]} first.`);
  if (r.rough) out.push(/drawn on (?:a |the )?map/i.test(r.notes ?? '') ? 'The line was drawn on a map, not recorded there.' : 'The line is approximate.');
  return out.join(' ');
}

/**
 * The parts of a plan off the official tracks, in the order they are walked. legs: from planLegs. net: the area's tracks. find(id) gives a guided route.
 * Each is { day, from, to, kind, id, name, where, km, say }, where kind is guide, drawn, file, osm, old, walked or none. A part walked before has `again`, the day it was told.
 */
export function partsOff(legs, net, find) {
  const out = [], told = new Map();
  for (const { day, leg, from, to, way } of legs) {
    const ends = { day, from: from?.name ?? leg?.from ?? '', to: to?.name ?? leg?.to ?? '' };
    if (!way) {
      if (ends.from && ends.to && ends.from !== ends.to) out.push({ ...ends, kind: 'none', id: '', name: `${ends.from} to ${ends.to}`, where: '', km: 0, say: TELL.none });
      continue;
    }
    const here = new Map();
    for (const p of way.parts) {
      const e = p.edge, r = p.guided && find(p.guided), kind = r ? (r.src ? 'guide' : /^rg-/.test(r.id) ? 'drawn' : 'file') : e?.kind;
      if (e?.hop || (!r && !isUnofficial(kind))) continue;
      const key = r ? r.id : `${kind} ${e.name}`, had = here.get(key) ?? { kind, r, back: p.back, name: e?.name, pieces: [], km: 0 };
      const add = e ? [e] : ownPieces(net, p.guided); // a leg along a whole route is one part, though tracks may cover some of it
      for (const x of add) { had.pieces.push(x); had.km += x.km; }
      here.set(key, had);
    }
    for (const [key, { kind, r, back, name, pieces, km }] of here) {
      if (km < LEAST) continue;
      const known = !!name && !/^\s*$/.test(name), item = { ...ends, kind, id: r ? r.id : '', name: r ? named(r, back) : known ? name : 'A route with no name', where: r ? whereOn(r, [...new Set(pieces)], km, back) : `${km.toFixed(1)} km`, km };
      const wet = wetKm(pieces.map((e) => e.points), net.streams), before = told.get(known || r ? key : null);
      if (before !== undefined) item.again = before; else told.set(key, day);
      item.say = r ? toCheck(r, wet) : `${TELL[kind]}${wet >= WET_KM ? ` About ${wet.toFixed(1)} km of it runs in or beside a river or stream, so check how high the water is.` : ''}`;
      out.push(item);
    }
  }
  return out;
}
/** The distance along Route Guides lines, and along the rest. */
export const offKm = (parts) => ({ guide: parts.filter((p) => p.kind === 'guide').reduce((s, p) => s + p.km, 0), other: parts.filter((p) => !['guide', 'none'].includes(p.kind)).reduce((s, p) => s + p.km, 0), none: parts.filter((p) => p.kind === 'none').length });
/** How much of a plan is off the official tracks, as sentences. */
export function headline(parts) {
  const { guide, other, none } = offKm(parts), out = [];
  if (guide) out.push(`${guide.toFixed(1)} km of this plan follows lines from NZ Route Guides, not official tracks.`);
  if (other) out.push(`${other.toFixed(1)} km ${guide ? 'more ' : 'of this plan '}is on other unofficial routes.`);
  if (none) out.push(`${none === 1 ? 'One stretch has' : `${none} stretches have`} no known track.`);
  return out;
}
export const MEANS = 'The Topo50 and DOC tracks this site has don\'t include these parts. There may be no markers or no track on the ground.';
export const DO = 'Check each one against the Topo50 map and recent trip reports, ask DOC or a local club, and have another way out.';
const NOT_YET = 'The tracks for this area are not on this device yet, so parts that are not official tracks can\'t be pointed out.';
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** legsOf(plan) gives planLegs, and netOf(area) its tracks, or nothing until they are here. find(id) gives a guided route. */
export function createCareful({ esc, legsOf, netOf, find }) {
  const partsIn = (p) => partsOff(legsOf(p), netOf(p.region), find), blank = (p) => !legsOf(p).some((l) => (l.from || l.leg?.from) && (l.to || l.leg?.to));
  const about = (x) => (x.again !== undefined ? `Same as on day ${x.again + 1}, above.` : x.say), source = (x) => (FROM[x.kind] ? `${cap(x.where)}, ${FROM[x.kind]}.` : '');
  /** The warning on a plan's page. open: whether a route's name opens its page, which would lose a plan that is not saved yet. */
  function onPlan(p, open = true) {
    if (blank(p)) return '';
    if (!netOf(p.region)) return `<section class="careful"><p>${NOT_YET}</p></section>`;
    const parts = partsIn(p), many = p.days.length > 1;
    if (!parts.length) return '';
    let at = '';
    const list = parts.map((x) => {
      const leg = `${many ? `Day ${x.day + 1}: ` : ''}${x.from} to ${x.to}`, head = leg === at ? '' : `<h4>${esc(leg)}</h4>`;
      at = leg;
      return `${head}<div class="part"><b>${x.kind === 'none' ? 'No known track' : x.id && open ? `<button class="link inline" data-groute="${esc(x.id)}">${esc(x.name)}</button>` : esc(x.name)}</b><p>${source(x) ? `<em>${esc(source(x))}</em> ` : ''}${esc(about(x))}</p></div>`;
    }).join('');
    return `<section class="careful" aria-label="Parts to check very carefully"><h3>Check these parts very carefully</h3><p><b>${esc(headline(parts).join(' '))}</b> ${MEANS} ${DO}</p>${list}</section>`;
  }
  /** One line for a page about something else, naming the parts. */
  function brief(p) {
    if (blank(p) || !netOf(p.region)) return '';
    const parts = partsIn(p).filter((x) => x.kind !== 'none');
    return parts.length ? `<p class="access"><b>Check these parts very carefully. They are not official tracks:</b> ${esc([...new Set(parts.map((x) => `${x.name} (${FROM[x.kind]})`))].join('; '))}.</p>` : '';
  }
  /** In plain words, for the trip sheet and shared links: a sentence or two first, then each part. */
  function words(p) {
    if (blank(p)) return [];
    if (!netOf(p.region)) return [NOT_YET];
    const parts = partsIn(p), many = p.days.length > 1;
    return parts.length ? [`${headline(parts).join(' ')} ${MEANS}`, ...parts.map((x) => `${many ? `Day ${x.day + 1}, ` : ''}${x.name}: ${[source(x), about(x)].filter(Boolean).join(' ')}`)] : [];
  }
  /** The same for one leg, in a few words. */
  function short(way, region) {
    if (!netOf(region)) return '';
    const { guide, other } = offKm(partsOff([{ day: 0, way }], netOf(region), find));
    return [guide && `${guide.toFixed(1)} km follows NZ Route Guides, not an official track: check it carefully`, other && `${other.toFixed(1)} km is unofficial and not on the Topo50 map`].filter(Boolean).join('. ');
  }
  return { onPlan, brief, words, short };
}
