// Waterfalls: every one on LINZ's Topo50 maps, how high it is, the nearest track, and the ones someone has been to.
// The list is src/data/falls.json, made by scripts/falls.py. It comes with the site, so it works with no reception.
// Visits are kept as state.falls, { waterfall id: { date } }.
import { distance, onMap } from './geo.js';
import { plain } from './names.js';
import { isUnofficial } from './network.js';
import { against } from './pins.js';
import { state } from './store.js';

const BESIDE = 200, PAST = 100; // metres: how close a track has to be to count as near, and a recorded tramp to have gone past
const FIRST = 60; // how many the list shows before Show all

export const unpack = ([id, name, lat, lon, drops, alt, region, track, ref]) => ({ id: `fall/${id}`, key: id, fall: true, name, lat, lon, drops, alt, region, ref, track: track ? { m: track[0], name: track[1], kind: track[2] } : null });
const title = (f) => f.name || 'Waterfall with no name';
/** Whether a track that is not closed goes close to it. */
export const byTrack = (f) => !!f.track && f.track.m <= BESIDE;
/** The named ones by name, then the rest with the highest first. */
export const inOrder = (a, b) => !a.name - !b.name || (a.name ? a.name.localeCompare(b.name, 'en-NZ') : (b.drops[0] ?? 0) - (a.drops[0] ?? 0));

const been = (f, falls = state.falls) => !!falls[f.key];
const WATER = '<path class="w" d="M4.6 7.6h4.2v7.6M12 7.6v7.6M8.8 7.6h6.4v7.6M5.4 18.6q1.65-1.7 3.3 0t3.3 0 3.3 0 3.3 0"/>';
/** The sign on both maps and in lists. A tick means that someone has been there. */
export const fallSign = (f) => `<svg viewBox="0 0 24 24" class="fallsign${been(f) ? ' v' : ''}" aria-hidden="true"><rect class="b" x="1.8" y="1.8" width="20.4" height="20.4" rx="5"/>${WATER}${been(f) ? '<circle class="t" cx="20" cy="4" r="5.4"/><path class="k" d="m17.5 4.1 1.8 1.8 3.2-3.5"/>' : ''}</svg>`;

/** The recorded tramps that went past a waterfall, the first of them first: [{ t, m }]. */
export function past(f, tramps, boxes = new WeakMap()) {
  return tramps.filter(({ points }) => {
    if (!boxes.has(points)) boxes.set(points, points.reduce((b, [lat, lon]) => [Math.min(b[0], lat), Math.max(b[1], lat), Math.min(b[2], lon), Math.max(b[3], lon)], [Infinity, -Infinity, Infinity, -Infinity]));
    const b = boxes.get(points), pad = 0.002;
    return f.lat > b[0] - pad && f.lat < b[1] + pad && f.lon > b[2] - pad && f.lon < b[3] + pad;
  }).map((t) => ({ t, m: against(t.points, f.lat, f.lon).m })).filter((x) => x.m <= PAST).sort((a, b) => (a.t.date || '').localeCompare(b.t.date || ''));
}

export function createFalls({ esc, plural, metres, when, huts, ui, look, tramps, here, areaName, storyOf, keep, go, goTo, redraw, redrawHere, show, card, toast, photos }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/falls.json').then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.falls || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setFalls', look.falls && list ? list : []); }

  const boxes = new WeakMap(), met = new Map(); // key -> the tramps past it, until a tramp comes or goes
  let of = '';
  function passed(f) {
    const now = tramps().map((t) => `${t.id}:${t.points.length}`).join();
    if (now !== of) { met.clear(); of = now; }
    if (!met.has(f.key)) met.set(f.key, past(f, tramps(), boxes));
    return met.get(f.key);
  }

  const far = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
  const high = (f) => (!f.drops.length ? '' : f.drops.length > 1 ? `${f.drops.map((d) => metres(d)).join(' and ')} drops` : `${metres(f.drops[0])} high`);
  const nearTrack = (f) => (f.track ? `${far(f.track.m)} from ${f.track.name ? esc(f.track.name) : 'a track'}` : 'no track within 2 km');
  function row(f, more = '') {
    const v = state.falls[f.key], say = [more, v ? (v.date ? `been, ${when(v.date)}` : 'been') : '', high(f), nearTrack(f)].filter(Boolean).join(' · ');
    return `<li class="hut"><button class="tick" data-fallbeen="${f.key}" aria-pressed="${!!v}" aria-label="Been to ${esc(title(f))}">${fallSign(f)}</button>`
      + `<button class="row" data-fall="${f.key}"><span><strong>${esc(title(f))}</strong><small>${say[0].toUpperCase()}${say.slice(1)}</small></span></button></li>`;
  }
  const onHere = () => (list ?? []).filter((f) => onMap(here(), f.lat, f.lon));
  const count = () => Object.keys(state.falls).length;
  const button = () => (look.falls ? `<button class="lines" data-falls><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M2 4h16v13M23 4v13M18 4h12v13M30 4q8 0 16-2M8 21q3.3-3 6.6 0t6.6 0 6.6 0 6.6 0 6.6 0"/></svg><span>Waterfalls${count() ? `<small>${count()} visited</small>` : ''}</span></button>` : '');

  const SHOWN = { all: () => true, track: byTrack, been: (f) => been(f), past: (f) => !been(f) && passed(f).length > 0 };
  function rows() {
    const q = plain((ui.open.find ?? '').trim()), some = onHere().filter((f) => SHOWN[ui.open.which ?? 'all'](f) && (!q || plain(f.name).includes(q))).sort(inOrder);
    const cut = ui.open.more ? some : some.slice(0, FIRST);
    return `<ul>${cut.map((f) => row(f)).join('')}</ul>${some.length ? '' : '<p>None match.</p>'}${some.length > cut.length ? `<button class="alt" data-fallmore>Show all ${some.length}</button>` : ''}`;
  }
  function view() {
    const head = `<button class="back" data-back>Done</button><h2>Waterfalls in ${esc(areaName(here()))}</h2>`;
    if (!list) { load(); return `${head}<p role="status">Loading the waterfalls…</p>`; }
    const all = onHere(), went = all.filter((f) => been(f)).length, walkedBy = all.filter(SHOWN.past).length;
    if (!all.length) return `${head}<p>LINZ's maps have no waterfalls here.</p>`;
    const seg = [['all', 'All'], ['track', 'By a track'], ['been', 'Visited'], ...(walkedBy || ui.open.which === 'past' ? [['past', 'Walked past']] : [])];
    return `${head}<p>${plural(all.length, 'waterfall')} on LINZ's maps${went ? `, and you have been to ${went}` : ''}. ${look.falls ? 'Tap one here or on the map.' : 'Turn on Waterfalls in Settings to see them on the map.'}</p>
      <input type="search" id="f-find" placeholder="Find a waterfall" aria-label="Find a waterfall by name" value="${esc(ui.open.find ?? '')}">
      <div class="seg">${seg.map(([k, t]) => `<button data-fallshow="${k}" aria-pressed="${(ui.open.which ?? 'all') === k}">${t}</button>`).join('')}</div>
      ${ui.open.which === 'past' ? `<p>Your recorded tramps went within ${PAST} m of these. Tick the ones you saw.</p>` : ''}
      <div id="falllist">${rows()}</div>
      <p><small>LINZ maps the waterfalls that stand out for their size or place, so small ones are missing. ${CREDIT}</small></p>`;
  }
  const CREDIT = 'Waterfalls: Toitū Te Whenua Land Information New Zealand, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.';
  function fallView(f) {
    const v = state.falls[f.key], went = passed(f), story = storyOf(f);
    const near = huts.map((h) => ({ h, m: distance(f.lat, f.lon, h.lat, h.lon) })).filter((x) => x.m < 12000).sort((a, b) => a.m - b.m).slice(0, 3);
    const next = (list ?? []).filter((x) => x !== f).map((x) => ({ x, m: distance(f.lat, f.lon, x.lat, x.lon) })).filter((x) => x.m < 5000).sort((a, b) => a.m - b.m).slice(0, 3);
    return `<button class="back" data-falls>All waterfalls</button><h2>${esc(title(f))}</h2>
      <div class="figs">${f.drops.length ? `<div><b>${metres(f.drops[0])}</b><span>${f.drops.length > 1 ? 'tallest drop' : 'high'}</span></div>` : ''}${f.alt === null ? '' : `<div><b>${metres(f.alt)}</b><span>altitude</span></div>`}${f.track ? `<div><b>${far(f.track.m)}</b><span>to a track</span></div>` : ''}</div>
      ${f.drops.length > 1 ? `<p>LINZ maps ${f.drops.length} drops here: ${f.drops.map((d) => metres(d)).join(', ')}.</p>` : f.drops.length ? '' : '<p>LINZ gives no height for this one.</p>'}
      ${v ? `<label for="f-date">When you were here</label><input type="date" id="f-date" value="${esc(v.date)}"><button class="alt" data-fallbeen="${f.key}">Not been here after all</button>` : `<button class="go" data-fallbeen="${f.key}">I have been here</button>`}
      ${photos(f)}
      <h3>Getting there</h3>${f.track ? `<p>The nearest track is ${f.track.name ? `<strong>${esc(f.track.name)}</strong>` : 'one with no name on the maps'}, ${far(f.track.m)} away in a straight line.${isUnofficial(f.track.kind) ? ' It is an unofficial route, and may be unmarked or overgrown.' : f.track.kind === 'route' ? ' It is a route, so it may be unmarked.' : ''}</p>` : '<p>No track on this site goes within 2 km.</p>'}
      <p><small>This doesn't say whether you can see the waterfall from the track, or get to it. Look at the topo map before you leave a track.</small></p>
      <button class="alt" data-fallat>Show it on the map</button>
      ${story ? `<h3>Its name</h3>${story}` : ''}
      ${went.length ? `<h3>Tramps past here</h3>${went.map((x) => card(x.t)).join('')}` : ''}
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ h }) => `<button data-hut="${h.id}">${esc(h.name)}</button>`).join('')}</div>` : ''}
      ${next.length ? `<h3>Other waterfalls near here</h3><ul>${next.map(({ x, m }) => row(x, `${far(m)} away`)).join('')}</ul>` : ''}
      <p><small>${f.lat.toFixed(5)}, ${f.lon.toFixed(5)}. ${CREDIT}</small></p>`;
  }
  /** For a hut's page: the closest few. */
  function atHut(h) {
    const near = look.falls && list ? list.map((f) => ({ f, m: distance(f.lat, f.lon, h.lat, h.lon) })).filter((x) => x.m < 3000).sort((a, b) => a.m - b.m).slice(0, 3) : [];
    return near.length ? `<h3>Waterfalls near here</h3><ul>${near.map(({ f, m }) => row(f, `${far(m)} away`)).join('')}</ul>` : '';
  }
  /** The ones whose name matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.falls ? (list ?? []).filter((f) => f.name && plain(f.name).includes(q)).sort(inOrder).slice(0, 20) : [];
    return found.length ? `<li class="apart"><h3>Waterfalls</h3></li>${found.map((f) => row(f, f.region ? esc(areaName(f.region)) : '')).join('')}` : '';
  }
  /** Turns a visit on or off. A recorded tramp that went past gives the date. */
  function toggle(f) {
    const on = !been(f);
    if (on) state.falls[f.key] = { date: passed(f)[0]?.t.date ?? '' }; else delete state.falls[f.key];
    keep(); drawMarks();
    if (on) toast(f.name || 'Waterfall visited', `${plural(count(), 'waterfall')} so far`);
  }
  async function pick(f) {
    const from = ui.open?.falls ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.fall ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ fall: f, from }, 'huts');
    await goTo(f);
    if (ui.open?.fall === f) show('focus', f.lat, f.lon);
  }
  const find = (key) => list?.find((f) => f.key === key);
  /** What to call one, or '' until the list has loaded. */
  const nameOf = (key) => { const f = find(key); return f ? title(f) : ''; };
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.fall) { const f = find(d.fall); if (f) pick(f); }
    else if (d.fallbeen) { const f = find(d.fallbeen); if (f) { toggle(f); redrawHere(); document.querySelector(`#body [data-fallbeen="${f.key}"]`)?.focus({ preventScroll: true }); } }
    else if ('falls' in d) { const to = ui.open?.from ?? { falls: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (d.fallshow) { ui.open.which = d.fallshow; delete ui.open.more; redrawHere(); }
    else if ('fallmore' in d) { ui.open.more = true; redrawHere(); }
    else if ('fallat' in d) show('focus', ui.open.fall.lat, ui.open.fall.lon);
    else return false;
    return true;
  }
  /** Typing in this file's fields: true if the record changed, null if only the list did, false if the field is not one of them. */
  function input(el) {
    if (el.id === 'f-date' && ui.open?.fall && been(ui.open.fall)) { state.falls[ui.open.fall.key].date = el.value; return true; }
    if (el.id !== 'f-find') return false;
    ui.open.find = el.value;
    document.getElementById('falllist').innerHTML = rows();
    return null;
  }
  return { load, nameOf, button, view, fallView, atHut, matching, pick, press, input, drawMarks, has: (ref) => !!look.falls && !!list?.some((f) => f.ref === ref) };
}
