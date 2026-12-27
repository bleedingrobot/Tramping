// Works out where the Tararua Footprints routes run on the mapped tracks, and which huts they are about, and adds both to
// public/footprints/tararua.json. Run it after scripts/footprints.py, and again when public/range/tararua.json changes:
//   node scripts/footprints_lines.mjs
// footprints_ways.json gives the places each route goes by, taken from its words: huts, road ends and peaks by name, 'fork:A|B|C' for
// where the ways from A to B and to C part, and 'top:A|B' for the highest point between two places. A route is left out of that file when
// the mapped tracks don't go its way, when part of them is closed, or when its words don't say enough to tell. Check the hours it prints against the words.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildNetwork, decode, findWay, joinCamps } from '../src/network.js';
import { distance } from '../src/geo.js';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const FILE = '../public/footprints/tararua.json', book = read(FILE), stops = read('footprints_ways.json'), range = read('../public/range/tararua.json');
const huts = read('../src/data/huts.json').filter((h) => h.region === 'tararua'), ends = read('../src/data/roadends.json').filter((e) => e.region === 'tararua');
const REACH = 400; // metres from a named place to the track that goes by it

const plainName = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const named = (name) => {
  const hut = huts.find((h) => h.name === name) ?? ends.find((e) => e.name === name), peak = range.peaks.find((p) => p[0] === name);
  if (hut?.join) return { lat: hut.join[0], lon: hut.join[1] };
  if (!hut && !peak) throw new Error(`No place called ${name}`);
  return hut ? { lat: hut.lat, lon: hut.lon } : { lat: peak[1], lon: peak[2] };
};
/** The way by a list of points, on the network with each of them joined to it. */
function along(points) {
  const net = buildNetwork(structuredClone(range));
  joinCamps(net, points.map((p, i) => ({ id: `stop${i}`, ...p, reach: REACH })));
  const ways = points.slice(1).map((_, i) => findWay(net, `stop${i}`, `stop${i + 1}`));
  return ways.every(Boolean) ? { points: ways.flatMap((w) => w.parts.flatMap((p) => p.points)), hours: ways.reduce((s, w) => s + w.hours, 0), km: ways.reduce((s, w) => s + w.km, 0), top: ways[0].top, unofficial: ways.reduce((s, w) => s + w.unofficialKm, 0) } : null;
}
const spots = new Map();
function spot(name) {
  if (spots.has(name)) return spots.get(name);
  const [kind, list] = name.split(':');
  let p;
  if (kind === 'fork') {
    const [a, b, c] = list.split('|').map(named), one = along([a, b]).points, two = along([a, c]).points;
    let i = 0;
    while (one[i + 1] && two[i + 1] && one[i + 1][0] === two[i + 1][0] && one[i + 1][1] === two[i + 1][1]) i++;
    p = { lat: one[i][0], lon: one[i][1] };
  } else if (kind === 'top') { const t = along(list.split('|').map(named)).top; console.log(name, t); p = { lat: t[0], lon: t[1] }; } else p = named(name);
  if (kind !== name) console.log(name, p);
  spots.set(name, p);
  return p;
}
/** The same line as Google's encoded polylines, which decode() in src/network.js reads. */
function encode(points) {
  let out = '', lat = 0, lon = 0;
  const put = (v) => { let n = v < 0 ? ~(v << 1) : v << 1; while (n >= 32) { out += String.fromCharCode((32 | (n & 31)) + 63); n >>= 5; } out += String.fromCharCode(n + 63); };
  for (const p of points) { const y = Math.round(p[0] * 1e5), x = Math.round(p[1] * 1e5); put(y - lat); put(x - lon); [lat, lon] = [y, x]; }
  return out;
}

// What the headings call huts, when it is not the hut's own name. A name that is also a peak, stream or valley needs its 'Hut'.
const SHORT = { 'Totara Flats': 'Totara Flats Hut', 'Neill Forks': 'Neill Forks Hut', 'Mitre Flats': 'Mitre Flats Hut', 'Arete Forks': 'Arete Forks Hut', 'Cow Creek': 'Cow Creek Hut', 'Roaring Stag': 'Roaring Stag Lodge', 'Mid King and biv': 'Mid King Bivvy', 'Anderson Hut': 'Anderson Memorial Hut', 'Park Forks to Nichols': 'Nichols Hut', 'Alpha Crossing': 'Alpha Hut', 'Renata –': 'Renata Hut', 'Penn Creek': 'Penn Creek Hut', 'Carkeek Ridge': 'Carkeek Hut', 'Dorset Ridge': 'Dorset Ridge Hut', 'McGregor': 'McGregor Bivvy' };
const OTHER = { 'Roaring Stag Lodge': ['Roaring Stag Hut'], 'Anderson Memorial Hut': ['Anderson Hut'], 'Mid King Bivvy': ['Mid King Biv', 'Mid King and biv'], 'McGregor Bivvy': ['McGregor Biv'], 'Winchcombe Bivvy': ['Winchcombe Biv', 'Winchombe Biv'], 'North Mangahao Bivvy': ['North Mangahao Biv', 'North Mangahao Hut'], 'Mid Waiohine Hut': ['Mid-Waiohine Hut'], 'Sayer Hut': ['Sayers Hut'] };
const says = (text, name) => new RegExp(`(?<![\\w])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'i').test(text);
const ON = 150; // metres: a hut this close to a route's line is on it

for (const id of Object.keys(stops)) if (!book.routes.some((r) => r.id === id)) throw new Error(`No route ${id}`);
let drawn = 0;
for (const r of book.routes) {
  const words = plainName(r.words.map((w) => (typeof w === 'string' ? w : w[1])).join(' ').replace(/\[\[[^|\]]*\||\]\]/g, ''));
  delete r.line; delete r.km;
  let way = null;
  if (stops[r.id]) {
    way = along(stops[r.id].map(spot));
    if (!way) throw new Error(`${r.id} ${r.name}: the tracks do not join`);
    r.line = encode(way.points); r.km = +way.km.toFixed(1); drawn++;
    if (decode(r.line).length !== way.points.length) throw new Error('The line did not encode');
    console.log(r.id.padEnd(6), r.name.slice(0, 60).padEnd(60), `${way.km.toFixed(1)} km, ${way.hours.toFixed(1)} h${way.unofficial > 0.1 ? `, ${way.unofficial.toFixed(1)} km unofficial` : ''}. Guide:`, (words.match(/(?:\d+|a)[½¼¾]?(?:[ –-]+(?:to )?\d*[½¼¾]?)? ?(?:hours?|minutes|hrs)/g) ?? []).slice(0, 5).join('; '));
  }
  const heading = plainName(r.name), on = huts.filter((h) => way?.points.some((p) => distance(p[0], p[1], h.lat, h.lon) < ON) || [h.name, ...(OTHER[h.name] ?? []), ...Object.keys(SHORT).filter((k) => SHORT[k] === h.name)].some((n) => says(heading, plainName(n))));
  r.on = on.map((h) => h.id);
  r.huts = huts.filter((h) => !on.includes(h) && [h.name, ...(OTHER[h.name] ?? [])].some((n) => says(words, plainName(n)))).map((h) => h.id);
}
writeFileSync(new URL(FILE, import.meta.url), `${JSON.stringify(book, null, 0).replace(/\{"id"/g, '\n{"id"')}\n`);
console.log(drawn, 'routes with a line.', huts.filter((h) => !book.routes.some((r) => r.on.includes(h.id))).map((h) => h.name).join(', ') || 'Every hut', 'on no route');
