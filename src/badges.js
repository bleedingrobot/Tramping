// Challenges and badges. Nothing about them is stored: each is worked out from the huts, tramps and track notes in the record.
import { REGIONS } from './geo.js';
import { tripsOf } from './visits.js';

const HOME = ['tararua', 'aorangi', 'ruahine', 'taranaki'];
const NORTH = new Set([...HOME, 'northland', 'coromandel', 'pureora', 'raukumara', 'te-urewera', 'kaweka', 'tongariro', 'whanganui', 'remutaka']);
const island = (h) => (h.region === 'rakiura' ? 'Rakiura' : NORTH.has(h.region) ? 'North Island' : 'South Island');
const month = (d) => +d.slice(5, 7), summer = (d) => [12, 1, 2].includes(month(d)), winter = (d) => [6, 7, 8].includes(month(d));
const SEASONS = ['summer', 'autumn', 'winter', 'spring'], season = (d) => SEASONS[Math.floor((month(d) % 12) / 3)];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HIGH = 1000; // metres
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] ?? '');
const count = (n) => Math.floor(n).toLocaleString('en-NZ');

/** Every day each hut is known to have been visited: the date it was bagged, any visits added since, and each recorded tramp that passed it. */
export function hutDays(visits, passes) {
  const days = new Map(), add = (id, d) => { if (!d) return; if (!days.has(id)) days.set(id, new Set()); days.get(id).add(d); };
  for (const [id, v] of Object.entries(visits)) for (const x of [v, ...(v.again ?? [])]) add(id, x.date);
  for (const p of passes) if (visits[p.id]) add(p.id, p.date); // a hut taken off the list again does not count
  return days;
}

export const FAMILIES = [['count', 'How many huts'], ['area', 'Areas'], ['high', 'High and low'], ['season', 'Seasons'], ['kind', 'Kinds of hut and visit'], ['day', 'Day walks'], ['bridge', 'Bridges and cableways'], ['walk', 'On foot']];

/**
 * All the badges and how far along each one is: { id, family, name, what, have, need, say, left, art, mark, dated }.
 * `left` is the huts still to go where that is a fixed list, `dated` is true where only visits with a date count.
 * passes: [{ id, date }] for huts on recorded tramps. tramps: [{ km, climb, date, area, day, loop }], where day and loop come from kindOfWalk in walks.js. here: the area being looked at.
 * bridges: the list from bridges.js, or null until it has loaded, when there are no badges for it. crossed: { bridge id: { date } }.
 */
export function badges({ huts, visits, passes = [], tramps = [], pins = [], here = '', bridges = null, crossed = {} }) {
  const got = huts.filter((h) => visits[h.id]), days = hutDays(visits, passes), out = [];
  const add = (family, id, name, what, have, need, more = {}) => out.push({ family, id, name, what, need, have: Math.min(have, need), say: `${count(Math.min(have, need))} of ${count(need)}`, left: null, dated: false, ...more });
  /** One for getting every hut in a list. */
  const all = (family, id, name, what, list, more) => { const left = list.filter((h) => !visits[h.id]); add(family, id, name, what, list.length - left.length, list.length, { left, ...more }); };

  for (const [n, name, art] of [[1, 'First hut', 'huts/tararua/mid-waiohine-hut'], [10, 'Ten huts', 'huts/ruahine/rangiwahia-hut'], [25, 'Twenty-five', 'huts/aorangi/mangatoetoe-hut'], [50, 'Fifty huts', 'huts/tararua/maungahuka-hut'], [100, 'The hundred', 'huts/taranaki/syme-hut'], [250, 'Two-fifty', 'posters/ruahine'], [500, 'Five hundred', 'posters/taranaki']]) {
    add('count', `huts-${n}`, name, n === 1 ? 'Bag your first hut.' : `Bag ${n} huts, anywhere.`, got.length, n, { art, mark: String(n) });
  }

  const areas = REGIONS.map((r) => ({ ...r, list: huts.filter((h) => h.region === r.id) })), been = new Set(got.map((h) => h.region));
  add('area', 'home', 'Home ranges', 'Bag a hut in each of the Tararua, Aorangi, Ruahine and Taranaki areas.', HOME.filter((id) => been.has(id)).length, 4, { art: 'posters/tararua', mark: '4', still: and(REGIONS.filter((r) => HOME.includes(r.id) && !been.has(r.id)).map((r) => r.name)) });
  const isles = new Set(got.map(island)), missing = ['North Island', 'South Island', 'Rakiura'].filter((x) => !isles.has(x));
  add('area', 'islands', 'Three islands', 'Bag a hut in the North Island, the South Island and Rakiura.', isles.size, 3, { art: 'posters/rakiura', mark: '3', still: and(missing) });
  for (const n of [10, REGIONS.length]) add('area', `areas-${n}`, n === 10 ? 'Ten areas' : 'Every area', n === 10 ? 'Bag a hut in ten different areas.' : `Bag a hut in all ${n} areas of the country.`, been.size, n, { art: n === 10 ? 'posters/tongariro' : 'posters/aoraki', mark: String(n) });
  for (const r of areas) if (been.has(r.id) || r.id === here) all('area', `all-${r.id}`, `All of ${r.name}`, `Bag every hut in the ${r.long} list.`, r.list, { art: `posters/${r.id}`, mark: 'house' });

  add('high', 'high-10', 'Above the bush', 'Bag ten huts at 1,000 m or higher.', got.filter((h) => h.alt >= HIGH).length, 10, { art: 'snow/tararua/maungahuka-hut', mark: 'peak' });
  add('high', 'high-2000', 'Thin air', 'Bag a hut at 2,000 m or higher.', got.filter((h) => h.alt >= 2000).length, 1, { art: 'night/taranaki/syme-hut', mark: 'peak' });
  add('high', 'low-3', 'Salt air', 'Bag three huts no more than 20 m above the sea.', got.filter((h) => h.alt <= 20).length, 3, { art: 'posters/coromandel', mark: 'wave' });
  for (const r of areas) {
    const tops = r.list.filter((h) => h.alt >= HIGH);
    if (tops.length > 2 && tops.length < r.list.length && (been.has(r.id) || r.id === here)) all('high', `tops-${r.id}`, `${r.name} tops`, `Bag every ${r.name} hut at 1,000 m or higher.`, tops, { art: HOME.includes(r.id) ? `snow/${tops.reduce((a, b) => (b.alt > a.alt ? b : a)).id}` : `posters/${r.id}`, mark: 'peak' });
  }
  all('high', 'tops', 'Every top', 'Bag every hut in the country at 1,000 m or higher.', huts.filter((h) => h.alt >= HIGH), { art: 'posters/aspiring', mark: 'peak' });

  const dates = [...days.values()].flatMap((d) => [...d]), dated = { dated: true };
  const had = new Set(dates.map(season)), months = new Set(dates.map(month));
  add('season', 'winter', 'Winter hut', 'Be at a hut in June, July or August.', dates.some(winter) ? 1 : 0, 1, { ...dated, art: 'snow/ruahine/rangiwahia-hut', mark: 'snow' });
  add('season', 'seasons', 'Four seasons', 'Be at a hut in summer, autumn, winter and spring.', had.size, 4, { ...dated, art: 'huts/taranaki/syme-hut', mark: '4', still: and(SEASONS.filter((s) => !had.has(s))) });
  add('season', 'both', 'Both coats', 'Visit the same hut in summer and in winter.', Math.max(0, ...[...days.values()].map((d) => [...d].some(summer) + [...d].some(winter))), 2, { ...dated, art: 'snow/tararua/alpha-hut', mark: 'sun' });
  add('season', 'months', 'Round the calendar', 'Be at a hut in every month, in any year.', months.size, 12, { ...dated, art: 'huts/tararua/winchcombe-bivvy', mark: '12', still: and(MONTHS.filter((_, i) => !months.has(i + 1))) });
  add('season', 'newyear', 'New Year hut', 'Be at a hut on 31 December or 1 January.', dates.some((d) => /-(12-31|01-01)$/.test(d)) ? 1 : 0, 1, { ...dated, art: 'night/tararua/powell-hut', mark: 'star' });

  const perDay = new Map();
  for (const d of dates) perDay.set(d, (perDay.get(d) ?? 0) + 1);
  add('kind', 'biv', 'Bivvy bagger', 'Bag five bivvies.', got.filter((h) => /\bBiv/.test(h.name)).length, 5, { art: 'huts/tararua/winchcombe-bivvy', mark: '5' });
  add('kind', 'small', 'Room for two', 'Bag five huts with one or two bunks.', got.filter((h) => h.bunks > 0 && h.bunks <= 2).length, 5, { art: 'night/tararua/winchcombe-bivvy', mark: '2' });
  add('kind', 'walks', 'Great Walker', 'Bag three Great Walk huts.', got.filter((h) => h.type === 'great walk').length, 3, { art: 'posters/kahurangi', mark: '3' });
  add('kind', 'hattrick', 'Hut hat-trick', 'Be at three huts in one day.', Math.max(0, ...perDay.values()), 3, { ...dated, art: 'huts/tararua/powell-hut', mark: '3' });
  add('kind', 'friend', 'Old friend', 'Go back to the same hut on five separate trips.', Math.max(0, ...[...days.values()].map((d) => tripsOf(d).length)), 5, { ...dated, art: 'night/tararua/mid-waiohine-hut', mark: 'house' });
  add('kind', 'logbook', 'Keeper of the book', 'Write notes for ten huts.', got.filter((h) => visits[h.id].note?.trim()).length, 10, { art: 'night/ruahine/rangiwahia-hut', mark: 'pen' });
  add('kind', 'pins', 'Track scout', 'Leave five track notes on the map.', pins.length, 5, { art: 'huts/ruahine/rangiwahia-hut', mark: 'flag' });

  // Day walks have no hut to paint, so their patches are drawn in patches.js: `scene` names the drawing.
  const strolls = tramps.filter((t) => t.day), far = strolls.reduce((s, t) => s + t.km, 0), longest = Math.max(0, ...strolls.map((t) => t.km)), steepest = Math.max(0, ...strolls.map((t) => t.climb));
  const parts = new Set(strolls.filter((t) => t.date).map((t) => season(t.date)));
  for (const [n, name, scene] of [[1, 'First day walk', 'bush'], [10, 'Ten day walks', 'lake'], [50, 'Fifty day walks', 'coast']]) add('day', `day-${n}`, name, n === 1 ? 'Record a day walk: 1 km or more, there and home in a day, with no hut on the way.' : `Record ${n} day walks.`, strolls.length, n, { scene, mark: n === 1 ? 'boot' : String(n) });
  add('day', 'day-loop', 'Full circle', 'Walk a loop of 3 km or more that ends where it began, without coming back the same way.', strolls.some((t) => t.loop) ? 1 : 0, 1, { scene: 'lake', mark: 'loop' });
  add('day', 'day-places', 'Out and about', 'Go on day walks in five different parts of the country.', new Set(strolls.map((t) => t.area)).size, 5, { scene: 'coast', mark: '5' });
  add('day', 'day-seasons', 'Any weather', 'Go on a day walk in summer, autumn, winter and spring.', parts.size, 4, { scene: 'seasons', mark: 'leaf', still: and(SEASONS.filter((s) => !parts.has(s))) });
  add('day', 'day-climb', 'Up for lunch', 'Climb 800 m on one day walk.', steepest, 800, { say: `Best so far ${count(steepest)} of 800 m`, scene: 'tops', mark: 'peak' });
  add('day', 'day-long', 'Big day out', 'Walk 20 km on one day walk.', longest, 20, { say: `Best so far ${count(longest)} of 20 km`, scene: 'tops', mark: '20' });
  add('day', 'day-100', 'Hundred by day', 'Walk 100 km on day walks.', far, 100, { say: `${count(Math.min(far, 100))} of 100 km`, scene: 'bush', mark: '100' });

  if (bridges) {
    const over = bridges.filter((b) => crossed[b.key]), wires = over.filter((b) => b.kind === 'wire').length, longest = Math.max(0, ...over.map((b) => b.long)), metres = over.reduce((s, b) => s + b.long, 0);
    for (const [n, name, scene] of [[1, 'First crossing', 'swing'], [10, 'Ten bridges', 'gorge'], [25, 'Twenty-five bridges', 'swing'], [50, 'Fifty bridges', 'gorge'], [100, 'Hundred bridges', 'swing']]) add('bridge', `bridge-${n}`, name, n === 1 ? 'Cross a footbridge, swingbridge, walkwire or cableway.' : `Cross ${n} different footbridges, swingbridges, walkwires or cableways.`, over.length, n, { scene, mark: n === 1 ? 'bridge' : String(n) });
    add('bridge', 'bridge-long', 'Long way over', 'Cross one that is 100 m or longer.', longest, 100, { say: `Best so far ${count(longest)} of 100 m`, scene: 'gorge', mark: 'bridge' });
    add('bridge', 'bridge-km', 'A kilometre of bridge', 'Cross bridges that add up to 1,000 m.', metres, 1000, { say: `${count(Math.min(metres, 1000))} of 1,000 m`, scene: 'swing', mark: 'bridge' });
    add('bridge', 'bridge-wire', 'On the wire', 'Cross three walkwires.', wires, 3, { scene: 'gorge', mark: '3' });
    for (const r of areas) {
      const list = bridges.filter((b) => b.region === r.id && !b.shut), n = list.filter((b) => crossed[b.key]).length;
      if (list.length > 4 && (n || r.id === here)) add('bridge', `bridge-${r.id}`, `${r.name} bridges`, `Cross every bridge, walkwire and cableway on our ${r.long} list, leaving out any that DOC has closed.`, n, list.length, { art: `posters/${r.id}`, mark: 'bridge' });
    }
  }

  const km = tramps.reduce((s, t) => s + t.km, 0), climb = tramps.reduce((s, t) => s + t.climb, 0), walk = (n) => ({ say: `${count(Math.min(km, n))} of ${count(n)} km` });
  add('walk', 'km-100', 'Hundred k', 'Walk 100 km on recorded tramps.', km, 100, { ...walk(100), art: 'posters/aorangi', mark: '100' });
  add('walk', 'km-1000', 'Thousand k', 'Walk 1,000 km on recorded tramps.', km, 1000, { ...walk(1000), art: 'posters/tararua', mark: '1000' });
  add('walk', 'km-3000', 'Length of the land', 'Walk 3,000 km on recorded tramps, about as far as Te Araroa from Cape Rēinga to Bluff.', km, 3000, { ...walk(3000), art: 'posters/northland', mark: '3000' });
  add('walk', 'everest', 'Everest', 'Climb 8,849 m in total, the height of Everest above the sea.', climb, 8849, { say: `${count(Math.min(climb, 8849))} of 8,849 m`, art: 'huts/taranaki/syme-hut', mark: 'peak' });
  const best = Math.max(0, ...tramps.map((t) => t.climb));
  add('walk', 'big-climb', 'Big climb', 'Climb 2,000 m on one tramp.', best, 2000, { say: `Best so far ${count(best)} of 2,000 m`, art: 'huts/tararua/maungahuka-hut', mark: 'peak' });
  return out;
}

export const earned = (b) => b.have >= b.need;
/** The ones closest to done, leaving out any not started. At most two from one family, so there is a choice. */
export function closest(list, n = 3) {
  const used = {};
  return list.filter((b) => !earned(b) && b.have > 0).sort((a, b) => b.have / b.need - a.have / a.need || a.need - b.need)
    .filter((b) => (used[b.family] = (used[b.family] ?? 0) + 1) <= 2).slice(0, n);
}
/** Badges in `now` that were not earned in `before`. */
export function fresh(before, now) {
  const had = new Set(before.filter(earned).map((b) => b.id)), known = new Set(before.map((b) => b.family)); // the bridges can load in between
  return now.filter((b) => earned(b) && !had.has(b.id) && known.has(b.family));
}
