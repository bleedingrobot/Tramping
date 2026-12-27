// Lighthouses and shipwrecks: where they are, their stories, what is left to see, and the ones someone has been to.
// The list is src/data/coast.json, made by scripts/coast.py from the words in scripts/coast.json. It comes with the site, so it works with no reception.
// Visits are kept as state.coast, { place id: { date } }.
import { distance, onMap } from './geo.js';
import { past } from './falls.js';
import { plain } from './names.js';
import { isUnofficial } from './network.js';
import { state } from './store.js';

const FIRST = 60; // how many the list shows before Show all

export const unpack = (c) => ({ story: [], sources: [], ...c, id: `coast/${c.id}`, key: c.id, coast: true, light: c.kind === 'light', track: c.track ? { m: c.track[0], name: c.track[1], kind: c.track[2] } : null });
export const what = (c) => (c.light ? 'Lighthouse' : 'Shipwreck');
export const title = (c) => c.name || `${what(c)} with no name`;
/** By name, with the unnamed ones last. */
export const inOrder = (a, b) => !a.name - !b.name || a.name.localeCompare(b.name, 'en-NZ') || b.lat - a.lat;
/** What there is to see at a wreck, in a few words. */
export const SEE = { yes: 'Remains to see', low: 'Seen at low tide', some: 'Sometimes uncovered', none: 'Nothing to see now' };

const been = (c) => !!state.coast[c.key];
const LIGHT = '<path class="h" d="M9.6 9.6h4.8l1.3 9H8.3zM10 5.6h4v3h-4zM9.4 5.2 12 3.2l2.6 2z"/><path class="w" d="M7.6 7.2 4.4 6M7.6 8.6l-3 1.2M16.4 7.2 19.6 6M16.4 8.6l3 1.2"/>';
const WRECK = '<path class="h" d="m4.6 10.6 13.6 3.6-1.6 3.6H8.2z"/><path class="w" d="m10.4 11.6 1.7-6.8M8.6 7.2l5.4 1.4M4.4 20q1.9-1.6 3.8 0t3.8 0 3.8 0 3.8 0"/>';
/** The sign on both maps and in lists. A tick means that someone has been there. */
export const coastSign = (c) => `<svg viewBox="0 0 24 24" class="fallsign ${c.light ? 'light' : 'wreck'}${been(c) ? ' v' : ''}" aria-hidden="true"><rect class="b" x="1.8" y="1.8" width="20.4" height="20.4" rx="5"/>${c.light ? LIGHT : WRECK}${been(c) ? '<circle class="t" cx="20" cy="4" r="5.4"/><path class="k" d="m17.5 4.1 1.8 1.8 3.2-3.5"/>' : ''}</svg>`;

export function createCoast({ esc, plural, when, huts, ui, look, tramps, here, areaName, keep, go, goTo, redraw, redrawHere, show, card, toast, photos, tides }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/coast.json').then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.coasts || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setCoast', look.coast && list ? list : []); }

  const boxes = new WeakMap(), met = new Map(); // key -> the tramps past it, until a tramp comes or goes
  let of = '';
  function passed(c) {
    const now = tramps().map((t) => `${t.id}:${t.points.length}`).join();
    if (now !== of) { met.clear(); of = now; }
    if (!met.has(c.key)) met.set(c.key, past(c, tramps(), boxes));
    return met.get(c.key);
  }

  const far = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
  const inShort = (c) => (c.light ? (c.lit ? `lit ${c.lit}` : 'lighthouse') : [c.year ? `wrecked ${c.year}` : 'shipwreck', c.see && SEE[c.see].toLowerCase()].filter(Boolean).join(' · '));
  function row(c, more = '') {
    const v = state.coast[c.key], say = [more, v ? (v.date ? `been, ${when(v.date)}` : 'been') : '', inShort(c)].filter(Boolean).join(' · ');
    return `<li class="hut"><button class="tick" data-coastbeen="${c.key}" aria-pressed="${!!v}" aria-label="Been to ${esc(title(c))}">${coastSign(c)}</button>`
      + `<button class="row" data-coast="${c.key}"><span><strong>${esc(title(c))}</strong><small>${say[0].toUpperCase()}${say.slice(1)}</small></span></button></li>`;
  }
  const count = () => Object.keys(state.coast).length;
  const button = () => `<button class="lines" data-coasts><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M12 8h6l2 13H10zM12.5 3.5h5V8h-5zM9 4.5 4 3M9 7.5 4 9M21 4.5l5-1.5M21 7.5l5 1.5M27 14l17 4-2 3.5H31zM34 15.5l2-8"/></svg><span>Lighthouses and shipwrecks${count() ? `<small>${count()} visited</small>` : ''}</span></button>`;

  const SHOWN = { all: () => true, light: (c) => c.light, wreck: (c) => !c.light, been, past: (c) => !been(c) && passed(c).length > 0 };
  const onHere = () => (list ?? []).filter((c) => onMap(here(), c.lat, c.lon));
  function rows() {
    const q = plain((ui.open.find ?? '').trim()), some = (ui.open.all ? list : onHere()).filter((c) => SHOWN[ui.open.which ?? 'all'](c) && (!q || plain(c.name).includes(q))).sort(inOrder);
    const cut = ui.open.more ? some : some.slice(0, FIRST);
    return `<ul>${cut.map((c) => row(c, ui.open.all && c.region ? esc(areaName(c.region)) : '')).join('')}</ul>${some.length ? '' : '<p>None match.</p>'}${some.length > cut.length ? `<button class="alt" data-coastmore>Show all ${some.length}</button>` : ''}`;
  }
  const CREDIT = 'Places: Toitū Te Whenua Land Information New Zealand, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.';
  function view() {
    const all = ui.open.all, head = `<button class="back" data-back>Done</button><h2>Lighthouses and shipwrecks ${all ? 'in New Zealand' : `in ${esc(areaName(here()))}`}</h2>`;
    if (!list) { load(); return `${head}<p role="status">Loading the list…</p>`; }
    const some = all ? list : onHere(), n = (f) => some.filter(f).length, wide = `<button class="alt" data-coastwide>${all ? 'Only this area' : 'All of New Zealand'}</button>`;
    if (!some.length) return `${head}<p>None are known here.</p>${wide}`;
    const seg = [['all', 'All'], ['light', 'Lighthouses'], ['wreck', 'Shipwrecks'], ['been', 'Visited'], ...(n(SHOWN.past) || ui.open.which === 'past' ? [['past', 'Walked past']] : [])];
    return `${head}<p>${[n(SHOWN.light) && plural(n(SHOWN.light), 'lighthouse'), n(SHOWN.wreck) && plural(n(SHOWN.wreck), 'shipwreck')].filter(Boolean).join(' and ')}${n(been) ? `, and you have been to ${n(been)}` : ''}. ${look.coast ? 'Tap one here or on the map.' : 'Turn on Lighthouses and shipwrecks in Settings to see them on the map.'}</p>
      <input type="search" id="c-find" placeholder="Find one" aria-label="Find a lighthouse or shipwreck by name" value="${esc(ui.open.find ?? '')}">
      <div class="seg wrap">${seg.map(([k, t]) => `<button data-coastshow="${k}" aria-pressed="${(ui.open.which ?? 'all') === k}">${t}</button>`).join('')}</div>
      ${ui.open.which === 'past' ? '<p>Your recorded tramps went within 100 m of these. Tick the ones you stopped at.</p>' : ''}
      <div id="coastlist">${rows()}</div>${wide}
      <p><small>These are the wrecks marked on LINZ's maps, and a few with a story that the maps leave out. Thousands of ships have been lost here, so most are missing. ${CREDIT}</small></p>`;
  }
  function facts(c) {
    const some = c.light
      ? [c.lit && ['First lit', c.lit], c.alone && ['Keepers left', c.alone], c.out && ['Went out', c.out], c.tower && ['Tower', `${c.tower} m tall`], c.sea && ['Light', `${c.sea} m above the sea`]]
      : [c.year && ['Wrecked', c.year], c.lost && ['Lives lost', c.lost], c.see && ['Today', SEE[c.see]]];
    return some.some(Boolean) ? `<dl class="lostfacts">${some.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(String(v))}</dd></div>`).join('')}</dl>` : '';
  }
  const LEAVE = 'Leave everything where it is. The law protects wrecks from before 1900 as archaeological sites.';
  function coastView(c) {
    const v = state.coast[c.key], went = passed(c);
    const by = (some, most) => some.map((x) => ({ x, m: distance(c.lat, c.lon, x.lat, x.lon) })).filter((x) => x.m < most).sort((a, b) => a.m - b.m).slice(0, 3);
    const near = by(huts, 12000), next = by((list ?? []).filter((x) => x !== c), 20000);
    return `<button class="back" data-coasts>All lighthouses and shipwrecks</button><h2>${esc(title(c))}</h2>
      ${facts(c)}
      ${c.story.map((p) => `<p>${esc(p)}</p>`).join('') || `<p>${c.light ? 'LINZ\'s map marks a light here. We have no story for it.' : 'LINZ\'s map marks a wreck here. We don\'t know which ship it was, or how much of it shows.'}</p>`}
      ${c.shut ? `<p class="access"><b>You can't go right up to it.</b> ${esc(c.shut)}</p>` : ''}
      ${c.light ? '' : `<p>${c.lost ? 'People died here, so please treat it as you would a grave. ' : ''}${LEAVE}</p>`}
      ${v ? `<label for="c-date">When you were here</label><input type="date" id="c-date" value="${esc(v.date)}"><button class="alt" data-coastbeen="${c.key}">Not been here after all</button>` : `<button class="go" data-coastbeen="${c.key}">I have been here</button>`}
      ${photos(c)}
      <h3>Getting there</h3>${c.reach ? `<p>${esc(c.reach)}</p>` : ''}${c.track ? `<p>The nearest track is ${c.track.name ? `<strong>${esc(c.track.name)}</strong>` : 'one with no name on the maps'}, ${far(c.track.m)} away in a straight line.${isUnofficial(c.track.kind) ? ' It is an unofficial route, and may be unmarked or overgrown.' : c.track.kind === 'route' ? ' It is a route, so it may be unmarked.' : ''}</p>` : c.reach || c.shut ? '' : '<p>No track on this site goes within 2 km. The land around it may be private, so ask first.</p>'}
      ${c.tide || c.cross ? tides().lowNear(c, c.cross) : ''}
      ${c.rough ? '<p><small>The sign is placed from a description, so it is only roughly where this is.</small></p>' : ''}
      <button class="alt" data-coastat>Show it on the map</button>
      ${went.length ? `<h3>Tramps past here</h3>${went.map((x) => card(x.t)).join('')}` : ''}
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ x }) => `<button data-hut="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      ${next.length ? `<h3>Others near here</h3><ul>${next.map(({ x, m }) => row(x, `${far(m)} away`)).join('')}</ul>` : ''}
      ${c.sources.length ? `<p class="from">From ${c.sources.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`).join(', ')}, in our own words, read in December 2026.</p>` : ''}
      <p><small>${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}. ${CREDIT}</small></p>`;
  }
  /** For a hut's page: the closest few. */
  function atHut(h) {
    const near = look.coast && list ? list.map((c) => ({ c, m: distance(c.lat, c.lon, h.lat, h.lon) })).filter((x) => x.m < 5000).sort((a, b) => a.m - b.m).slice(0, 3) : [];
    return near.length ? `<h3>Lighthouses and shipwrecks near here</h3><ul>${near.map(({ c, m }) => row(c, `${far(m)} away`)).join('')}</ul>` : '';
  }
  /** The ones whose name matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.coast ? (list ?? []).filter((c) => c.name && plain(c.name).includes(q)).sort(inOrder).slice(0, 20) : [];
    return found.length ? `<li class="apart"><h3>Lighthouses and shipwrecks</h3></li>${found.map((c) => row(c, c.region ? esc(areaName(c.region)) : '')).join('')}` : '';
  }
  /** Turns a visit on or off. A recorded tramp that went past gives the date. */
  function toggle(c) {
    const on = !been(c);
    if (on) state.coast[c.key] = { date: passed(c)[0]?.t.date ?? '' }; else delete state.coast[c.key];
    keep(); drawMarks();
    if (!on) return;
    const n = (list ?? []).filter((x) => x.light === c.light && been(x)).length;
    toast(title(c), `${plural(n, c.light ? 'lighthouse' : 'shipwreck')} so far`);
  }
  async function pick(c) {
    const from = ui.open?.coasts ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.coast ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ coast: c, from }, 'huts');
    await goTo(c);
    if (ui.open?.coast === c) show('focus', c.lat, c.lon);
  }
  const find = (key) => list?.find((c) => c.key === key);
  /** What to call one, or '' until the list has loaded. */
  const nameOf = (key) => { const c = find(key); return c ? title(c) : ''; };
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const s = b.dataset;
    if (s.coast) { const c = find(s.coast); if (c) pick(c); }
    else if (s.coastbeen) { const c = find(s.coastbeen); if (c) { toggle(c); redrawHere(); document.querySelector(`#body [data-coastbeen="${c.key}"]`)?.focus({ preventScroll: true }); } }
    else if ('coasts' in s) { const to = ui.open?.from ?? { coasts: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (s.coastshow) { ui.open.which = s.coastshow; delete ui.open.more; redrawHere(); }
    else if ('coastwide' in s) { ui.open.all = !ui.open.all; delete ui.open.more; redrawHere(); }
    else if ('coastmore' in s) { ui.open.more = true; redrawHere(); }
    else if ('coastat' in s) show('focus', ui.open.coast.lat, ui.open.coast.lon);
    else return false;
    return true;
  }
  /** Typing in this file's fields: true if the record changed, null if only the list did, false if the field is not one of them. */
  function input(el) {
    if (el.id === 'c-date' && ui.open?.coast && been(ui.open.coast)) { state.coast[ui.open.coast.key].date = el.value; return true; }
    if (el.id !== 'c-find') return false;
    ui.open.find = el.value;
    document.getElementById('coastlist').innerHTML = rows();
    return null;
  }
  return { load, nameOf, button, view, coastView, atHut, matching, pick, press, input, drawMarks };
}
