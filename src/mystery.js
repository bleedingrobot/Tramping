// Mystery spots: places on tracks that stay off the maps until someone has walked past them.
// The list is src/data/mystery.json, made by scripts/mystery.py from the tracks and heights the site already has. It comes with the site, so it works with no reception.
// A recorded tramp uncovers the ones it passed each time it is worked out, so nothing is stored for those. The ones found with the phone's
// position are kept as state.finds, { spot id: { date } }.
import { distance, onMap } from './geo.js';
import { nearestHut } from './near.js';
import { against } from './pins.js';
import { state } from './store.js';

const PAST = 60; // metres: how close someone has to come, the same as for a walked track
const GOOD = 60; // metres: a position less sure than this uncovers nothing
const HOP = 400, SINCE = 240000; // metres and ms: two positions no further apart than this are joined by a line, for when the phone looks only now and then

/** For each kind: its name, the riddle shown while it is hidden, and its picture. */
export const KINDS = {
  view: ['A long view', 'Stand here on a clear day and a great deal of country comes into sight.', '<path class="w" d="M4.6 17.4 9.4 9l3 5 2-3 5 6.4"/><circle class="h" cx="16.6" cy="7" r="1.7"/>'],
  deep: ['A deep place', 'The hills stand a long way over your head here.', '<path class="w" d="M5 5.4 11 18h2l6-12.6"/>'],
  cold: ['A cold corner', 'In the middle of winter the sun never finds this bit of track.', '<path class="w" d="M12 5v14M6 8.5l12 7M18 8.5l-12 7"/>'],
  half: ['Halfway', 'You have come exactly as far as you have to go.', '<path class="w" d="M5 12h14M12 6.6v10.8M5 9.6v4.8M19 9.6v4.8"/>'],
  gap: ['A pass with no sign', 'Up from one side, up from the other, and higher ground on both hands.', '<path class="w" d="M4.6 8q3.4 0 5 5t2.4 0 2.4 0 5-5"/>'],
  meet: ['Waters meet', 'Two waterways become one, right beside you.', '<path class="w" d="M6 5.4q1 5 6 7.4M18 5.4q-1 5-6 7.4v6"/>'],
  line: ['An invisible line', 'You step over something here that is drawn on every globe.', '<circle class="w" cx="12" cy="12" r="6.6"/><path class="w" d="M5.4 12h13.2M12 5.4q-4.6 6.6 0 13.2M12 5.4q4.6 6.6 0 13.2"/>'],
  lonely: ['A lonely spot', 'Roads feel a very long way off, and they are.', '<circle class="h" cx="12" cy="8" r="2.2"/><path class="w" d="M12 11.4v6M7 18.4h10"/>'],
  middle: ['The middle of it all', 'Every hut in the area pulls evenly on this place.', '<circle class="w" cx="12" cy="12" r="6.4"/><circle class="h" cx="12" cy="12" r="2.2"/>'],
};
export const unpack = ([key, kind, lat, lon, alt, region, track, ...facts]) => ({ id: `mystery/${key}`, key, secret: true, kind, lat, lon, alt, region, track, facts });
export const title = (s) => KINDS[s.kind][0];
/** The sign on both maps and in lists, for spots that have been found. */
export const spotSign = (s) => `<svg viewBox="0 0 24 24" class="fallsign secret" aria-hidden="true"><path class="b" d="M12 .8 23.2 12 12 23.2.8 12z"/><g transform="translate(3 3) scale(.75)">${KINDS[s.kind][2]}</g></svg>`;
const HIDDEN = '<svg viewBox="0 0 24 24" class="fallsign secret not" aria-hidden="true"><path class="b" d="M12 .8 23.2 12 12 23.2.8 12z"/><path class="w" d="M9.2 9.8a2.8 2.8 0 1 1 4.2 2.4q-1.4.8-1.4 2.2M12 17.2v.2"/></svg>';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A day of the year as "early May". The sums are not good enough for more. */
export function partOf(day) {
  const d = new Date(Date.UTC(2025, 0, day)), n = d.getUTCDate();
  return `${n <= 10 ? 'early' : n <= 20 ? 'mid' : 'late'} ${MONTHS[d.getUTCMonth()]}`;
}
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] ?? '');
/** Whether the far side of the Earth from here is surely inside Spain. */
const spain = (lat, lon) => lat < -37.7 && lat > -42.3 && lon > 174 && lon < 178.3 && !(lat < -40.8 && lon < 174.2);

/** What is special about a spot, in plain words. areaName: what its area is called. */
export function story(s, areaName) {
  const [a, b, ...more] = s.facts;
  switch (s.kind) {
    case 'view': return [`About ${a.toLocaleString('en-NZ')} km² of land and sea is in sight from here on a clear day, most of it to the ${b}.${more.length ? ` Look for ${and(more.map(([name, km, way]) => `${name} (${km} km ${way})`))}.` : ''}`, 'That goes by the shape of the hills. Trees may hide some of it.'];
    case 'deep': return [`The hills rise ${a.toLocaleString('en-NZ')} m above you within 1.5 km, to the ${b}.`];
    case 'cold': return [`From about ${partOf(a)} to ${partOf(b)} the sun does not get over the hills here, however clear the day. Frost and ice can last on ground like this.`];
    case 'half': return [`This is the middle of ${s.track}, as the maps draw it: ${a} km to one end and ${a} km to the other.`];
    case 'gap': return [`The track climbs to this pass from both sides, ${a} m from one and ${b} m from the other, with higher ground on either hand.`];
    case 'meet': return ['Two waterways join just beside the track. The rain that fell in two valleys goes on from here together.'];
    case 'line': return [`The line of ${b ? 'latitude' : 'longitude'} ${a}° ${b ? 'south' : 'east'} runs across the track here. It is drawn on globes, but nothing marks it on the ground.`,
      `Dig straight down through the middle of the Earth and you would come out at ${Math.abs(s.lat).toFixed(1)}° north, ${(180 - s.lon).toFixed(1)}° west${spain(s.lat, s.lon) ? ', in Spain' : ''}.`];
    case 'lonely': return [`The nearest place where a track meets a road is ${a} km away in a straight line. We found nowhere further from a road on a formed track over public land in ${areaName}, leaving out huts and named places.`];
    default: return [`Take the middle of all the huts in ${areaName}, and this is the nearest bit of formed track to it that has no hut or named place on it.`];
  }
}

/** The spots that a line of points goes past. points: [[lat, lon, ...]]. */
export function passedBy(spots, points) {
  let [s, w] = points[0], n = s, e = w;
  for (const p of points) { s = Math.min(s, p[0]); n = Math.max(n, p[0]); w = Math.min(w, p[1]); e = Math.max(e, p[1]); }
  return spots.filter((x) => x.lat > s - 0.002 && x.lat < n + 0.002 && x.lon > w - 0.002 && x.lon < e + 0.002
    && (points.length > 1 ? against(points, x.lat, x.lon).m : distance(x.lat, x.lon, s, w)) <= PAST);
}
/** The spots that a new position uncovers. last is the one before it, or null. */
export function reached(spots, fix, last) {
  if (!(fix.accuracy <= GOOD)) return [];
  const joined = last && last.accuracy <= GOOD && fix.at - last.at <= SINCE && distance(last.lat, last.lon, fix.lat, fix.lon) <= HOP;
  return passedBy(spots, [...(joined ? [[last.lat, last.lon]] : []), [fix.lat, fix.lon]]);
}

export function createMystery({ esc, plural, metres, when, isoDay, huts, ui, look, tramps, here, areaName, keep, go, goTo, redraw, redrawHere, show, card, toast, busy }) {
  let list = null, asked = null, last = null;
  const clues = {}; // `area/kind` -> how many clues have been asked for, until the page is closed
  const past = new WeakMap(); // a tramp's points -> the spots it passed
  const load = () => (asked ??= import('./data/mystery.json', { with: { type: 'json' } }).then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.secrets || ui.open?.tramp || ui.open?.plan) redraw(); }, () => { asked = null; }));
  function on(t) {
    if (!past.has(t.points)) past.set(t.points, passedBy(list, t.points));
    return past.get(t.points);
  }
  /** Every spot found so far: spot -> the first day it was, or ''. */
  function found() {
    const out = new Map();
    if (!list) return out;
    const add = (s, date) => { const had = out.get(s); if (had === undefined || (date && (!had || date < had))) out.set(s, date); };
    for (const t of tramps()) for (const s of on(t)) add(s, t.date || '');
    for (const s of list) if (state.finds[s.key]) add(s, state.finds[s.key].date);
    return out;
  }
  let shown = null;
  /** Puts the found ones on the maps. Cheap to call when nothing has changed, unless again is true, for a map that has just been made. */
  function drawMarks(again = false) {
    const some = look.secrets && list ? [...found().keys()] : [], now = some.map((s) => s.key).join();
    if (!again && now === shown) return;
    shown = now;
    show('setSecrets', some);
  }

  const near = (s) => { const { hut, m } = nearestHut(huts, s.lat, s.lon); return { hut, km: Math.max(1, Math.ceil(m / 1000)) }; };
  const place = (s) => `${s.track ? `on ${s.track}, ` : ''}near ${near(s).hut.name}`;
  const row = (s, date) => { const p = place(s); return `<li class="hut lost"><button class="row" data-secret="${s.key}">${spotSign(s)}<span><strong>${esc(title(s))}</strong><small>${esc(p[0].toUpperCase() + p.slice(1))}${date ? ` · found ${when(date)}` : ''}</small></span></button></li>`; };
  const count = () => found().size;
  const button = () => (look.secrets ? `<button class="lines" data-secrets><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 22.5 12 12 22.5 1.5 12zM9.2 9.8a2.8 2.8 0 1 1 4.2 2.4q-1.4.8-1.4 2.2M12 17.2v.2"/></svg><span>Mystery spots${count() ? `<small>${count()} found</small>` : ''}</span></button>` : '');

  const newest = (a, b) => b[1].localeCompare(a[1]) || a[0].key.localeCompare(b[0].key);
  const clue = (s) => { const { hut, km } = near(s); return `${s.track ? `On ${s.track}` : 'On a track with no name on our maps'}, within ${km} km of ${hut.name}.`; };
  function view() {
    const got = found(), all = !!ui.open.all, head = `<button class="back" data-back>Done</button><h2>Mystery spots ${all ? 'in New Zealand' : `in ${esc(areaName(here()))}`}</h2>`;
    if (!list) { load(); return `${head}<p role="status">Loading the spots…</p>`; }
    const wide = `<button class="alt" data-secretwide>${all ? 'Only this area' : 'All you have found in New Zealand'}</button>`;
    const some = all ? list : list.filter((s) => s.region === here()), mine = [...got].filter(([s]) => all || s.region === here()).sort(newest);
    if (!some.length) return `${head}<p>None are hidden here. They are in the hut areas only.</p>${wide}`;
    const how = `<p>${mine.length ? `You have found <strong>${mine.length} of ${some.length.toLocaleString('en-NZ')}</strong>.` : `${plural(some.length, 'spot')} ${some.length === 1 ? 'is' : 'are'} hidden${all ? '' : ' here'}, and you have found none yet.`} Each shows on the maps once you have walked past it, with what is special about it.</p>`;
    const finds = mine.length ? `<h3>Found</h3><ul>${mine.map(([s, d]) => row(s, d)).join('')}</ul>` : '';
    if (all) return `${head}${how}${finds}${wide}`;
    const left = Object.keys(KINDS).map((kind) => {
      const of = some.filter((s) => s.kind === kind), hid = of.filter((s) => !got.has(s)).sort((a, b) => a.key.slice(-3).localeCompare(b.key.slice(-3)) || a.key.localeCompare(b.key)); // in no useful order
      if (!hid.length) return '';
      const n = Math.min(hid.length, clues[`${here()}/${kind}`] ?? 0);
      return `<li class="riddle">${HIDDEN}<div><strong>${esc(KINDS[kind][1])}</strong><small>${hid.length === of.length ? `${hid.length} hidden` : `${hid.length} of ${of.length} still hidden`}</small>${n ? `<ul class="clues">${hid.slice(0, n).map((s) => `<li>${esc(clue(s))}</li>`).join('')}</ul>` : ''}${n < hid.length ? `<button class="link" data-clue="${kind}">${n ? 'Another clue' : 'Give me a clue'}</button>` : ''}</div></li>`;
    }).join('');
    return `${head}${how}${finds}${left ? `<h3>Still hidden</h3><ul>${left}</ul>` : '<p>That is every one in this area!</p>'}
      <h3>How to find them</h3><p>Add a recorded tramp and any it passed are uncovered. Or turn on the location button beside the map as you walk, with the site open and the screen on. You need to come within ${PAST} m.</p>
      <p>Every one is on a formed track over conservation land or a reserve, so there is never a reason to leave the track. Check alerts and the weather as for any trip.</p>${wide}
      <p><small>Worked out from the shape of the land and the tracks, so they are as good as the maps are. ${CREDIT}</small></p>`;
  }
  const CREDIT = 'Tracks and heights: Toitū Te Whenua Land Information New Zealand and the Department of Conservation, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Streams and peaks: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors.';
  function spotView(s) {
    const date = found().get(s), went = tramps().filter((t) => on(t).includes(s)), { hut } = near(s);
    return `<button class="back" data-secrets>All mystery spots</button><h2>${esc(title(s))}</h2><small>${date ? `Found ${when(date)}` : 'Found'}</small>
      <div class="figs"><div><b>${metres(s.alt)}</b><span>altitude</span></div></div>
      ${story(s, areaName(s.region)).map((p) => `<p>${esc(p)}</p>`).join('')}
      <h3>Where it is</h3><p>${s.track ? `On <strong>${esc(s.track)}</strong>.` : 'On a track with no name on our maps.'}</p>
      <button class="alt" data-secretat>Show it on the map</button>
      <div class="mine"><button data-hut="${hut.id}">${esc(hut.name)}</button></div>
      ${went.length ? `<h3>Tramps past here</h3>${went.map((t) => card(t)).join('')}` : ''}
      <p><small>${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}. ${CREDIT}</small></p>`;
  }
  /** For a tramp's page: the ones it passed. */
  function onTramp(t) {
    const some = look.secrets && list ? on(t) : [];
    return some.length ? `<h3>Mystery spots on this tramp</h3><ul>${some.map((s) => row(s, '')).join('')}</ul>` : '';
  }
  /** For a plan's page: how many hidden ones its way goes past, and not where. */
  function onPlan(legs) {
    if (!look.secrets || !list) return '';
    const got = found(), met = new Set(legs.flatMap((l) => { const points = l.way?.parts.flatMap((p) => p.points); return points?.length ? passedBy(list, points) : []; }).filter((s) => !got.has(s)));
    return met.size ? `<h3>Mystery spots</h3><p>This way goes past ${plural(met.size, 'mystery spot')} you have not found yet. <button class="link" data-secrets>What are they?</button></p>` : '';
  }
  /** Takes in a position from the phone, and says so if it uncovers anything. */
  function walk(fix) {
    const before = last;
    last = fix;
    if (!fix || !list || !look.secrets) return;
    const close = reached(list, fix, before);
    if (!close.length) return;
    const got = found(), fresh = close.filter((s) => !got.has(s));
    if (!fresh.length) return;
    for (const s of fresh) state.finds[s.key] = { date: isoDay(new Date(fix.at)) };
    keep(); drawMarks();
    globalThis.navigator?.vibrate?.([120, 80, 120]);
    toast('Mystery spot found', title(fresh[0]));
    if (!ui.open && !busy()) go({ secret: fresh[0] }); else if (ui.open?.secrets) redrawHere();
  }
  /** Says how many are found that were not in had, after wait ms. True if there were any. */
  function tell(had, wait) {
    const news = [...found().keys()].filter((s) => !had.has(s));
    if (!look.secrets || !news.length) return false;
    setTimeout(() => toast(`${plural(news.length, 'mystery spot')} found`, 'They are on the map now, and under Explore.'), wait);
    return true;
  }
  async function pick(s) {
    const from = ui.open?.secrets ? { ...ui.open, at: document.getElementById('body').scrollTop } : undefined;
    go({ secret: s, from });
    await goTo(s);
    if (ui.open?.secret === s) show('focus', s.lat, s.lon);
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.secret) { const s = list?.find((x) => x.key === d.secret); if (s) pick(s); }
    else if ('secrets' in d) { const to = ui.open?.from ?? { secrets: true }; go(to); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (d.clue) { const k = `${here()}/${d.clue}`; clues[k] = (clues[k] ?? 0) + 1; redrawHere(); document.querySelector(`#body [data-clue="${d.clue}"]`)?.focus({ preventScroll: true }); }
    else if ('secretwide' in d) { ui.open.all = !ui.open.all; redrawHere(); }
    else if ('secretat' in d) show('focus', ui.open.secret.lat, ui.open.secret.lon);
    else return false;
    return true;
  }
  return { load, button, view, spotView, onTramp, onPlan, walk, tell, found, press, pick, drawMarks };
}
