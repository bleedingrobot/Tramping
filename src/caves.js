// Glowworms and easy caves: where they are, how to look without harm, when it is dark enough tonight, and the ones someone has been to.
// The list is src/data/caves.json, made by scripts/caves.py. It comes with the site, so it works with no reception.
// Visits are kept as state.caves, { place id: { date } }.
import { distance, middleOf, onMap, regionById } from './geo.js';
import { past } from './falls.js';
import { daylight, nzTime, sunAt } from './look/sun.js';
import { plain } from './names.js';
import { isUnofficial } from './network.js';
import { state } from './store.js';

const DARK = -9; // degrees: how far the sun is below the horizon when it is dark under trees

export const unpack = ([id, name, kind, lat, lon, alt, region, track, about, link, near, glow]) => ({
  id: `cave/${id}`, key: id, cave: true, name, kind, lat, lon, alt, region, about, link, near: !!near, glow: !!glow,
  track: track ? { m: track[0], name: track[1], kind: track[2] } : null,
});
export const what = (c) => (c.kind === 'glow' ? 'Glowworms' : `${c.kind === 'tour' ? 'Guided cave' : 'Easy cave'}${c.glow ? ', glowworms' : ''}`);
/** When it is dark enough for glowworms on a day, in milliseconds. */
export function darkFrom(day, lat, lon) {
  let t = nzTime(day, daylight(day, lat, lon).set).getTime();
  while (sunAt(new Date(t), lat, lon).alt > DARK) t += 300000;
  return t;
}

const been = (c) => !!state.caves[c.key];
const WORMS = '<path class="w" d="M6.6 3.4v5M10.2 3.4v8.6M13.8 3.4v3.8M17.4 3.4v7"/><circle class="g" cx="6.6" cy="10" r="1.7"/><circle class="g" cx="10.2" cy="14" r="1.7"/><circle class="g" cx="13.8" cy="9" r="1.7"/><circle class="g" cx="17.4" cy="12.4" r="1.7"/><circle class="g" cx="14.4" cy="17.6" r="1.2"/><circle class="g" cx="6.6" cy="17" r="1.2"/>';
const mouth = (c) => `<path class="r" d="M3.4 19.4c.4-8.6 3.3-14 8.6-14s8.2 5.4 8.6 14z"/><path class="d" d="M7 19.4c.2-5.5 1.9-8.8 5-8.8s4.8 3.3 5 8.8z"/>${c.glow ? '<circle class="g" cx="10.5" cy="14" r="1.1"/><circle class="g" cx="13.6" cy="15.6" r="1.1"/><circle class="g" cx="12.8" cy="12.6" r=".9"/>' : ''}`;
/** The sign on both maps and in lists. A tick means that someone has been there. */
export const caveSign = (c) => `<svg viewBox="0 0 24 24" class="fallsign ${c.kind === 'glow' ? 'glow' : 'cave'}${been(c) ? ' v' : ''}" aria-hidden="true"><rect class="b" x="1.8" y="1.8" width="20.4" height="20.4" rx="5"/>${c.kind === 'glow' ? WORMS : mouth(c)}${been(c) ? '<circle class="t" cx="20" cy="4" r="5.4"/><path class="k" d="m17.5 4.1 1.8 1.8 3.2-3.5"/>' : ''}</svg>`;

export const GLOW_CARE = 'Use a dim torch to find your way, then turn it off and wait five minutes or more for your eyes to adjust. Never shine a light on glowworms or use a flash, because it puts them out and stops them feeding. Keep your voice down, touch nothing and stay on the track.';
export const CAVE_CARE = 'Go in only when it is dry, with none forecast, as water can rise fast underground. Take two torches each, and don\'t go alone. Tell someone when you will be out. Touch nothing: the rock takes thousands of years to grow, and marks from hands stay. If a passage gets tight, steep or wet, turn back.';

export function createCaves({ esc, plural, metres, when, isoDay, huts, ui, look, tramps, here, areaName, keep, go, goTo, redraw, redrawHere, show, card, toast, photos }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/caves.json').then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.caves || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setCaves', look.caves && list ? list : []); }

  const boxes = new WeakMap(), passed = (c) => past(c, tramps(), boxes);
  const far = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`);
  function row(c, more = '') {
    const v = state.caves[c.key], say = [more, v ? (v.date ? `been, ${when(v.date)}` : 'been') : '', what(c)].filter(Boolean).join(' · ');
    return `<li class="hut"><button class="tick" data-cavebeen="${c.key}" aria-pressed="${!!v}" aria-label="Been to ${esc(c.name)}">${caveSign(c)}</button>`
      + `<button class="row" data-cave="${c.key}"><span><strong>${esc(c.name)}</strong><small>${say[0].toUpperCase()}${say.slice(1)}</small></span></button></li>`;
  }
  const count = () => Object.keys(state.caves).length;
  const button = () => `<button class="lines" data-caves><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M3 22C4 10 9 3 17 3s13 7 14 19M10 22c.5-7 3-11 7-11s6.5 4 7 11M36 2v7M41 2v12M45.5 2v5M36 12v.1M41 17v.1M45.5 10v.1"/></svg><span>Glowworms and caves${count() ? `<small>${count()} visited</small>` : ''}</span></button>`;

  const SHOWN = { all: () => true, glow: (c) => c.glow, cave: (c) => c.kind === 'cave', tour: (c) => c.kind === 'tour', been, past: (c) => !been(c) && passed(c).length > 0 };
  const CREDIT = 'Chosen from pages of the Department of Conservation (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>), councils and visitor sites, read in December 2026. Places from Toitū Te Whenua LINZ, CC BY 4.0, and © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors.';
  /** There are few of them, so the list is always the whole country, with this area's first. */
  function view() {
    const head = '<button class="back" data-back>Done</button><h2>Glowworms and easy caves</h2>';
    if (!list) { load(); return `${head}<p role="status">Loading the list…</p>`; }
    const which = ui.open.which ?? 'all', mid = middleOf(regionById(here())), some = list.filter(SHOWN[which]).map((c) => ({ c, m: distance(mid.lat, mid.lon, c.lat, c.lon) })).sort((a, b) => a.m - b.m);
    const mine = some.filter(({ c }) => onMap(here(), c.lat, c.lon)), rest = some.filter((x) => !mine.includes(x));
    const seg = [['all', 'All'], ['glow', 'Glowworms'], ['cave', 'Easy caves'], ['tour', 'Guided'], ['been', 'Visited'], ...(which === 'past' || list.some(SHOWN.past) ? [['past', 'Walked past']] : [])];
    return `${head}<p>Good places for a night walk, and caves you can see without ropes or experience. ${look.caves ? 'Tap one here or on the map.' : 'Turn on Glowworms and caves in Settings to see them on the map.'}</p>
      <div class="seg wrap">${seg.map(([k, t]) => `<button data-caveshow="${k}" aria-pressed="${which === k}">${t}</button>`).join('')}</div>
      ${which === 'past' ? '<p>Your recorded tramps went within 100 m of these. Tick the ones you stopped at.</p>' : ''}
      ${mine.length ? `<h3>${esc(areaName(here()))}</h3><ul>${mine.map(({ c }) => row(c)).join('')}</ul>` : ''}
      ${rest.length ? `<h3>${mine.length ? 'Elsewhere' : 'New Zealand'}, closest first</h3><ul>${rest.map(({ c, m }) => row(c, far(m))).join('')}</ul>` : ''}
      ${some.length ? '' : '<p>None yet.</p>'}
      <h3>Left out on purpose</h3><p>Caves that flood, need ropes or experience, are closed, or are easily damaged. Cave Stream, Waipū, Clifden, Okupata and Abbey Caves are among them.</p>
      <p><small>${CREDIT}</small></p>`;
  }
  function caveView(c) {
    const v = state.caves[c.key], went = passed(c), today = isoDay();
    const by = (some, most) => some.map((x) => ({ x, m: distance(c.lat, c.lon, x.lat, x.lon) })).filter((x) => x.m < most).sort((a, b) => a.m - b.m).slice(0, 3);
    const near = by(huts, 12000), next = by((list ?? []).filter((x) => x !== c), 40000), site = c.link.startsWith('https://www.doc.govt.nz/') ? 'DOC\'s page' : c.kind === 'tour' ? 'The tours\' own site' : 'This page';
    const dark = c.glow && c.kind !== 'tour' ? new Date(darkFrom(today, c.lat, c.lon)).toLocaleTimeString('en-NZ', { timeZone: 'Pacific/Auckland', hour: 'numeric', minute: '2-digit' }) : '';
    return `<button class="back" data-caves>All glowworms and caves</button><h2>${esc(c.name)}</h2>
      <div class="figs"><div><b>${c.kind === 'glow' ? 'Night' : c.kind === 'tour' ? 'Guided' : 'Cave'}</b><span>${c.kind === 'glow' ? 'walk' : c.kind === 'tour' ? 'tours, paid' : c.glow ? 'and glowworms' : 'no guide needed'}</span></div>${dark ? `<div><b>${dark}</b><span>dark tonight from</span></div>` : ''}${c.alt === null ? '' : `<div><b>${metres(c.alt)}</b><span>altitude</span></div>`}</div>
      <p>${esc(c.about)}</p>
      ${c.glow ? `<p class="access"><b>Looking at glowworms.</b> ${c.kind === 'tour' ? 'Do what the guide says about lights, cameras and noise.' : GLOW_CARE}</p>` : ''}
      ${c.kind === 'cave' ? `<p class="access"><b>Before you go in.</b> ${CAVE_CARE}</p>` : ''}
      <p><a href="${esc(c.link)}" target="_blank" rel="noopener">${site}</a> ${c.kind === 'tour' ? 'has times and prices. Check that it is open.' : 'has more. Check for closures before you go.'}</p>
      ${v ? `<label for="c-date">When you were here</label><input type="date" id="c-date" value="${esc(v.date)}"><button class="alt" data-cavebeen="${c.key}">Not been here after all</button>` : `<button class="go" data-cavebeen="${c.key}">I have been here</button>`}
      ${photos(c)}
      <h3>Getting there</h3>${c.track ? `<p>The nearest track is ${c.track.name ? `<strong>${esc(c.track.name)}</strong>` : 'one with no name on the maps'}, ${far(c.track.m)} away in a straight line.${isUnofficial(c.track.kind) ? ' It is an unofficial route, and may be unmarked or overgrown.' : c.track.kind === 'route' ? ' It is a route, so it may be unmarked.' : ''}</p>` : '<p>No track on this site goes within 2 km.</p>'}
      ${c.near ? '<p><small>The sign is near the place or at the start of the walk, not exactly at it.</small></p>' : ''}
      <button class="alt" data-caveat>Show it on the map</button>
      ${went.length ? `<h3>Tramps past here</h3>${went.map((x) => card(x.t)).join('')}` : ''}
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ x }) => `<button data-hut="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      ${next.length ? `<h3>Others near here</h3><ul>${next.map(({ x, m }) => row(x, `${far(m)} away`)).join('')}</ul>` : ''}
      <p><small>${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}. ${CREDIT}</small></p>`;
  }
  /** For a hut's page: the closest few. */
  function atHut(h) {
    const near = look.caves && list ? list.map((c) => ({ c, m: distance(c.lat, c.lon, h.lat, h.lon) })).filter((x) => x.m < 5000).sort((a, b) => a.m - b.m).slice(0, 3) : [];
    return near.length ? `<h3>Glowworms and caves near here</h3><ul>${near.map(({ c, m }) => row(c, m < 50 ? 'Right here' : `${far(m)} away`)).join('')}</ul>` : '';
  }
  /** The ones that match what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.caves ? (list ?? []).filter((c) => plain(`${c.name} ${what(c)}`).includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'en-NZ')).slice(0, 20) : [];
    return found.length ? `<li class="apart"><h3>Glowworms and caves</h3></li>${found.map((c) => row(c, c.region ? esc(areaName(c.region)) : '')).join('')}` : '';
  }
  /** Turns a visit on or off. A recorded tramp that went past gives the date. */
  function toggle(c) {
    const on = !been(c);
    if (on) state.caves[c.key] = { date: passed(c)[0]?.t.date ?? '' }; else delete state.caves[c.key];
    keep(); drawMarks();
    if (on) toast(c.name, `${plural(count(), 'place')} so far`);
  }
  async function pick(c) {
    const from = ui.open?.caves ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.cave ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ cave: c, from }, 'huts');
    await goTo(c);
    if (ui.open?.cave === c) show('focus', c.lat, c.lon);
  }
  const find = (key) => list?.find((c) => c.key === key);
  /** What to call one, or '' until the list has loaded. */
  const nameOf = (key) => find(key)?.name ?? '';
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const s = b.dataset;
    if (s.cave) { const c = find(s.cave); if (c) pick(c); }
    else if (s.cavebeen) { const c = find(s.cavebeen); if (c) { toggle(c); redrawHere(); document.querySelector(`#body [data-cavebeen="${c.key}"]`)?.focus({ preventScroll: true }); } }
    else if ('caves' in s) { const to = ui.open?.from ?? { caves: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (s.caveshow) { ui.open.which = s.caveshow; redrawHere(); }
    else if ('caveat' in s) show('focus', ui.open.cave.lat, ui.open.cave.lon);
    else return false;
    return true;
  }
  /** Typing in the date: true if the record changed. */
  function input(el) {
    if (el.id !== 'c-date' || !ui.open?.cave || !been(ui.open.cave)) return false;
    state.caves[ui.open.cave.key].date = el.value;
    return true;
  }
  return { load, nameOf, button, view, caveView, atHut, matching, pick, press, input, drawMarks };
}
