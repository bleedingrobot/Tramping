// Day walks: DOC's walks that take no more than a day, the ones near a place, and which recorded tramps were day walks.
// The list is src/data/daywalks.json, made by scripts/daywalks.py. It comes with the site, so it works with no reception.
import { distance, sheetOf } from './geo.js';
import { plain } from './names.js';
import { decode } from './network.js';
import { against } from './pins.js';
import { driveTo } from './roadends.js';

const ON = 60, MOST = 0.7; // metres from a walk's line, and how much of it a recording must cover to have walked it
const SPOT = 100; // metres between the spots looked at along a walk
const LEAST = 1; // km: anything shorter is a stroll or a false start
const LOOP = 3, SHUT = 250, APART = 150; // km, then metres: a loop ends where it began and does not come back the way it went

/**
 * What the count and the badges need to know about one recording: { day, loop }. A day walk is a kilometre or more, begun and
 * finished on the same day, that passed no hut. passes: the huts on it. dayOf turns unix seconds into a New Zealand date.
 */
export function kindOfWalk(points, km, passes, dayOf) {
  const [a, z] = [points[0], points.at(-1)], long = km.at(-1), sameDay = !a[3] || !z[3] || dayOf(a[3]) === dayOf(z[3]);
  const at = (f) => points[Math.max(0, km.findIndex((k) => k >= long * f))], off = (p, q) => distance(p[0], p[1], q[0], q[1]);
  return { day: long >= LEAST && !passes.length && sameDay, loop: long >= LOOP && off(a, z) <= SHUT && off(at(0.25), at(0.75)) > APART };
}

const boxOf = (points) => points.reduce((b, [lat, lon]) => [Math.min(b[0], lat), Math.max(b[1], lat), Math.min(b[2], lon), Math.max(b[3], lon)], [Infinity, -Infinity, Infinity, -Infinity]);
/** Points every SPOT metres along some lines, so that each stands for the same length. */
function spots(lines) {
  const out = [];
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], n = Math.max(1, Math.round(distance(a[0], a[1], b[0], b[1]) / SPOT));
    for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n]);
  }
  return out;
}
/** Whether a recording covers a walk. */
export function covers(points, walk) {
  const b = boxOf(points), pad = 0.001, all = spots(walk.lines), mine = all.filter(([lat, lon]) => lat > b[0] - pad && lat < b[1] + pad && lon > b[2] - pad && lon < b[3] + pad);
  if (mine.length < all.length * MOST) return false;
  return mine.filter(([lat, lon]) => against(points, lat, lon).m <= ON).length >= all.length * MOST;
}

export const LENGTHS = [['all', 'Any'], ['short', 'Up to 1 h'], ['half', '1 to 3 h'], ['long', 'Over 3 h']];
/** Hours by DOC's words or, where it gives none, a guess from the length that is only used to sort it. */
const hoursOf = (w) => w.h ?? w.km * 0.45;
export const isLength = (w, len) => len === 'all' || (hoursOf(w) <= 1 ? 'short' : hoursOf(w) <= 3 ? 'half' : 'long') === len;
/** The walks nearest a place by where they start: [{ w, m }]. */
export const nearestWalks = (list, { lat, lon }, len = 'all') => list.filter((w) => isLength(w, len)).map((w) => ({ w, m: distance(lat, lon, w.lat, w.lon) })).sort((a, b) => a.m - b.m);
/** DOC's line is sometimes only a piece of the walk, or a whole group of tracks. Its length says nothing then: 'part', 'more' or ''. */
const fit = (w) => (!w.h ? '' : w.h > 0.75 && w.km * (/return/.test(w.time ?? '') ? 2 : 1) / w.h < 0.35 ? 'part' : w.km / w.h > 6.5 ? 'more' : '');
export const unpack = (w) => ({ ...w, fit: fit(w), coded: w.lines, get lines() { const lines = this.coded.map(decode); Object.defineProperty(this, 'lines', { value: lines }); return lines; } });

export const WALKER = '<svg class="sign stroll" viewBox="0 0 24 24" aria-hidden="true"><path class="post" d="M10.5 18h3v6h-3z"/><rect class="board" x="3" y="1" width="18" height="18" rx="2"/><circle class="p" cx="12.8" cy="4.9" r="1.7"/><path class="l" d="M12.2 7.9 11 12l2.6 2.2.6 3.2M11 12l-.9 2.8-2.3 2.4M8.3 11.2l.9-2.3 3-1 1.7 2.3 2.2.7"/></svg>';
const FAR = 60000; // metres: beyond this a walk is not near

export function createWalks({ esc, plural, kms, ui, go, redraw, alerts, tides, tramps, factsOf, card, origin, nameAt }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/daywalks.json').then((d) => { list = d.default.map(unpack); }, () => { asked = null; }));
  const find = (link) => list?.find((w) => w.link === link);

  const seen = new WeakMap(); // tramp's points -> Map of walk -> whether it was walked
  function did(w) {
    if (w.fit) return []; // the line can't tell
    return tramps().filter((t) => {
      if (!seen.has(t.points)) seen.set(t.points, { box: boxOf(t.points), of: new Map() });
      const { box, of } = seen.get(t.points);
      if (w.lat < box[0] - 0.1 || w.lat > box[1] + 0.1 || w.lon < box[2] - 0.1 || w.lon > box[3] + 0.1) return false;
      if (!of.has(w)) of.set(w, covers(t.points, w));
      return of.get(w);
    });
  }
  const far = (m) => (m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${kms(m / 1000)} km`);
  const about = (w) => [w.time, !w.fit && `${kms(w.km)} km`, w.grade].filter(Boolean).join(' · ');
  function row({ w, m }) {
    const been = did(w).length, warn = alerts.markWalk(w);
    return `<li class="hut"><button class="row camprow" data-walk="${w.link}">${WALKER}<span><strong>${esc(w.name)}</strong><small>${esc(about(w))}${been ? ' · <b class="been">Walked</b>' : ''}${warn ? ` · <b class="warned">${warn}</b>` : ''}</small></span>${m === undefined ? '' : `<small>${far(m)}</small>`}</button></li>`;
  }
  const around = (at, len) => nearestWalks(list, at, len).filter((x) => x.m < FAR);

  /** Every recorded day walk, newest first. */
  const mine = () => tramps().filter((t) => factsOf(t).day).sort((a, b) => b.date.localeCompare(a.date));
  const total = (some) => some.reduce((n, t) => n + factsOf(t).km, 0);
  function button() {
    const some = mine();
    return `<button class="lines" data-walks><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M2 21c7-1 6-8 13-8s6 6 13 5 5-9 12-10M40 8V2l6 2-6 2"/></svg><span>Day walks<small>${some.length ? `${plural(some.length, 'walk')}, ${kms(total(some))} km` : 'None recorded yet'}</small></span></button>`;
  }
  /** The nearest few, for the panel where there are no huts. */
  function nearby() {
    if (!list) { load().then(redraw); return ''; }
    const some = around(origin()).slice(0, 6);
    return `<h3>Day walks near here</h3>${some.length ? `<ul>${some.map(row).join('')}</ul><button class="alt" data-walks>More day walks</button>` : '<p>DOC has no day walks within 60 km of here.</p>'}`;
  }
  function view(open) {
    if (!list) { load().then(redraw); return '<button class="back" data-back>Done</button><h2>Day walks</h2><p role="status">Loading the walks…</p>'; }
    const at = open.at ??= origin(), len = open.len ?? 'all', some = around(at, len), n = open.more ? 60 : 15, done = mine();
    return `<button class="back" data-back>Done</button><h2>Day walks</h2>
      ${done.length ? `<div class="won"><b>${done.length}</b><span>${done.length === 1 ? 'day walk' : 'day walks'} recorded, ${kms(total(done))} km</span></div>` : '<p>Short walks to do in a day. Ones you record on your watch are counted here.</p>'}
      <h3>${at.me ? 'Near you' : `Near ${esc((nameAt(at) || 'the middle of the map').replace(/^Near /, ''))}`}</h3>
      <div class="seg">${LENGTHS.map(([k, t]) => `<button data-walklen="${k}" aria-pressed="${len === k}">${t}</button>`).join('')}</div>
      <ul>${some.slice(0, n).map(row).join('')}</ul>${some.length ? '' : '<p>None within 60 km. Try another length, or move the map.</p>'}
      ${some.length > n && !open.more ? '<button class="alt" data-walkmore>Show more</button>' : ''}
      <p class="hint"><small>Move the map to look somewhere else, or press the location button beside it to see the walks near you. Distances are in a straight line to the start.</small></p>
      ${done.length ? `<h3>Your day walks</h3>${done.slice(0, 5).map(card).join('')}${done.length > 5 ? '<button class="alt" data-tab="tramps">See all your tramps</button>' : ''}` : ''}
      <p><small>A day walk is a recording of 1 km or more, started and finished on one day, that passed no hut. The suggestions are DOC's own walks, so council tracks are not among them.</small></p>`;
  }
  function walkView(w) {
    const been = did(w), next = around(w).filter((x) => x.w !== w).slice(0, 3);
    const road = !('road' in w) ? '' : w.road ? `<p>The nearest road that LINZ maps is about ${far(w.road)} from the start, so check the way in on DOC's page.</p>` : '<p>There is no road near the start. It may need a boat or another track to get there, so check DOC\'s page.</p>';
    return `<button class="back" data-walks>All day walks</button><h2>${esc(w.name)}</h2>
      <div class="figs">${w.time && w.time.length < 16 ? `<div><b>${esc(w.time)}</b><span>DOC's time</span></div>` : ''}${w.fit ? '' : `<div><b>${kms(w.km)} km</b><span>of track</span></div>`}${w.grade ? `<div><b>${esc(w.grade)}</b><span>grade</span></div>` : ''}</div>
      ${w.time && w.time.length >= 16 ? `<p><b>Time:</b> ${esc(w.time)}</p>` : ''}
      ${w.about ? `<p>${esc(w.about)}</p>` : ''}
      ${/Expert/.test(w.grade ?? '') ? '<p class="access"><b>Expert.</b> DOC grades this for people with backcountry navigation and survival skills. It may be unmarked.</p>' : ''}
      ${w.fit === 'part' ? '<p>The line on the map is only part of this walk. DOC has not mapped the rest of it here.</p>' : w.fit === 'more' ? '<p>The line on the map takes in other tracks nearby as well.</p>' : ''}
      ${alerts.onWalk(w)}${tides().onWalk(w)}
      ${road}
      ${w.road === null ? '' : `<a class="go drive" href="${driveTo(w)}" target="_blank" rel="noopener">Drive there with Google Maps</a>`}
      ${been.length ? `<h3>You have walked this</h3>${been.map(card).join('')}` : ''}
      ${next.length ? `<h3>Other walks near here</h3><ul>${next.map(row).join('')}</ul>` : ''}
      <p><small><a href="https://www.doc.govt.nz/link/${w.link}.aspx" target="_blank" rel="noopener">DOC's page for this walk</a> has how to get there and whether dogs are allowed. The length is all of its track once, so a walk that comes back the same way is twice as far. Walks: Department of Conservation, CC BY 4.0. The links need reception; the rest of this page does not.</small></p>`;
  }
  /** The walks whose name matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const at = origin(), found = (list ?? []).filter((w) => plain(w.name).includes(q)).map((w) => ({ w, m: distance(at.lat, at.lon, w.lat, w.lon) })).sort((a, b) => a.m - b.m).slice(0, 20);
    return found.length ? `<li class="apart"><h3>Day walks</h3></li>${found.map(row).join('')}` : '';
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(d) {
    if (d.walk) { const w = find(d.walk); if (w) go({ walk: w, from: ui.open?.walks ? ui.open : ui.open?.from }); }
    else if ('walks' in d) go(ui.open?.walk && ui.open.from ? ui.open.from : { walks: true });
    else if (d.walklen) { ui.open.len = d.walklen; delete ui.open.more; redraw(); }
    else if ('walkmore' in d) { ui.open.more = true; redraw(); }
    else return false;
    return true;
  }
  /** The map has come to rest somewhere else, so an open list is about there now. */
  function moved() {
    if (!ui.open?.walks || !list) return;
    const at = origin(), was = ui.open.at;
    if (was && distance(at.lat, at.lon, was.lat, was.lon) < 1500 && at.me === was.me) return;
    ui.open.at = at; delete ui.open.more; redraw();
  }
  const regionOfWalk = (w) => (w.region ??= sheetOf(w.lines.flat()) ?? sheetOf([[w.lat, w.lon]]));
  /** The rows of some walks, for a track's page, without how far off they are. */
  const rows = (some) => `<ul>${some.map((w) => row({ w })).join('')}</ul>`;
  return { load, redraw, all: () => list, rows, button, nearby, matching, view, walkView, press, moved, regionOfWalk, lines: (w) => [{ way: { parts: w.lines.map((points) => ({ points, formed: true })) } }] };
}
