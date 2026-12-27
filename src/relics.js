// Old bush tramways, gold diggings and mines: where they are, their stories, the nearest track, and the ones someone has been to.
// The list is src/data/relics.json, made by scripts/relics.py. It comes with the site, so it works with no reception.
// Visits are kept as state.relics, { relic id: { date } }.
import { distance, onMap } from './geo.js';
import { past } from './falls.js';
import { plain } from './names.js';
import { isUnofficial } from './network.js';
import { state } from './store.js';

const PAST = 100; // metres: how close a recorded tramp has to come to have gone past, as in src/falls.js
const FIRST = 60; // how many the list shows before Show all

/** What each kind is called: one of them, several, the button that shows only those, and the word on its page. */
export const KINDS = {
  tram: { one: 'Bush tramway', count: 'tramway', button: 'Tramways', word: 'Tramway' },
  gold: { one: 'Gold diggings', count: 'gold site', button: 'Gold', word: 'Gold' },
  mine: { one: 'Old mine', count: 'other mine', button: 'Other mines', word: 'Mine' },
};
export const unpack = ([id, name, kind, lat, lon, alt, region, track, about, sources, near]) => ({
  id: `relic/${id}`, key: id, relic: true, name, kind, lat, lon, alt, region, about, sources, near: !!near,
  track: track ? { m: track[0], name: track[1], kind: track[2] } : null,
});
/** The ones with a story first, then by name. */
export const inOrder = (a, b) => !a.about - !b.about || a.name.localeCompare(b.name, 'en-NZ') || b.lat - a.lat;

const been = (d) => !!state.relics[d.key];
const DRAWN = {
  tram: '<path class="h" fill-rule="evenodd" d="M4.6 5h6.8v3.8h3.1V5.6h-.7V4.2h4.1v1.4h-.7v3.2h1.6v5.2H5.4V6.6h-.8zM6.9 6.8v2.6h2.8V6.800z"/><circle class="h" cx="7.7" cy="16" r="1.9"/><circle class="h" cx="12.2" cy="16" r="1.9"/><circle class="h" cx="16.7" cy="16" r="1.9"/><path class="w" d="M4.8 19.4h14.4" style="stroke-width:1.3"/>', // a small steam engine on its rails
  gold: '<path class="h" d="M4.4 12.4h15.2c-.7 4-3.7 6.2-7.6 6.2s-6.9-2.2-7.6-6.2z"/><path class="g" d="m10.8 3.4 1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1zM17 6.4l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/>', // a pan with a glint in it
  mine: '<path class="w" d="M5.4 18.6V11a6.6 6.6 0 0 1 13.2 0v7.6"/><path class="h" d="M8.6 18.6v-7.2a3.4 3.4 0 0 1 6.8 0v7.2z"/><path class="w" d="M4.4 18.6h15.2"/>', // the mouth of a tunnel
};
/** The sign on both maps and in lists. A tick means that someone has been there. */
export const relicSign = (d) => `<svg viewBox="0 0 24 24" class="fallsign relic ${d.kind}${been(d) ? ' v' : ''}" aria-hidden="true"><rect class="b" x="1.8" y="1.8" width="20.4" height="20.4" rx="5"/>${DRAWN[d.kind]}${been(d) ? '<circle class="t" cx="20" cy="4" r="5.4"/><path class="k" d="m17.5 4.1 1.8 1.8 3.2-3.5"/>' : ''}</svg>`;

export const CARE = 'Don\'t go into a tunnel or near a shaft unless a sign there says it is open to the public: old mines cave in, and the air inside can kill. Stay on the track, as shafts can be hidden by bush. Leave what you find where it is.';
const DUG = ' Wash your hands before you eat, as the soil at some old gold batteries and mines still holds arsenic, mercury or cyanide.';

export function createRelics({ esc, plural, metres, when, huts, ui, look, tramps, here, areaName, keep, go, goTo, redraw, redrawHere, show, card, toast, photos }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/relics.json').then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.relics || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setRelics', look.relics && list ? list : []); }

  const boxes = new WeakMap(), met = new Map(); // key -> the tramps past it, until a tramp comes or goes
  let of = '';
  function passed(d) {
    const now = tramps().map((t) => `${t.id}:${t.points.length}`).join();
    if (now !== of) { met.clear(); of = now; }
    if (!met.has(d.key)) met.set(d.key, past(d, tramps(), boxes));
    return met.get(d.key);
  }

  const far = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
  const nearTrack = (d) => (d.track ? `${far(d.track.m)} from ${d.track.name ? esc(d.track.name) : 'a track'}` : 'no track within 2 km');
  function row(d, more = '') {
    const v = state.relics[d.key], say = [more, v ? (v.date ? `been, ${when(v.date)}` : 'been') : '', KINDS[d.kind].one.toLowerCase(), nearTrack(d)].filter(Boolean).join(' · ');
    return `<li class="hut"><button class="tick" data-relicbeen="${d.key}" aria-pressed="${!!v}" aria-label="Been to ${esc(d.name)}">${relicSign(d)}</button>`
      + `<button class="row" data-relic="${d.key}"><span><strong>${esc(d.name)}</strong><small>${say[0].toUpperCase()}${say.slice(1)}</small></span></button></li>`;
  }
  const listed = (some) => (some.length > 1 ? `${some.slice(0, -1).join(', ')} and ${some.at(-1)}` : some[0]);
  const count = () => Object.keys(state.relics).length;
  const button = () => `<button class="lines" data-relics><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M7 4h20l-3 9H10zM2 21h44M34 13h10M37 13v8M41 13v8"/><circle cx="12.5" cy="17" r="2.5"/><circle cx="21.5" cy="17" r="2.5"/></svg><span>Old tramways and mines${count() ? `<small>${count()} visited</small>` : ''}</span></button>`;

  const SHOWN = { all: () => true, tram: (d) => d.kind === 'tram', gold: (d) => d.kind === 'gold', mine: (d) => d.kind === 'mine', been, past: (d) => !been(d) && passed(d).length > 0 };
  const onHere = () => (list ?? []).filter((d) => onMap(here(), d.lat, d.lon));
  function rows() {
    const q = plain((ui.open.find ?? '').trim()), some = (ui.open.all ? list : onHere()).filter((d) => SHOWN[ui.open.which ?? 'all'](d) && (!q || plain(d.name).includes(q))).sort(inOrder);
    const cut = ui.open.more ? some : some.slice(0, FIRST);
    return `<ul>${cut.map((d) => row(d, ui.open.all && d.region ? esc(areaName(d.region)) : '')).join('')}</ul>${some.length ? '' : '<p>None match.</p>'}${some.length > cut.length ? `<button class="alt" data-relicmore>Show all ${some.length}</button>` : ''}`;
  }
  const CREDIT = 'Places and most of the facts: Department of Conservation, and Toitū Te Whenua Land Information New Zealand, both <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.';
  function view() {
    const all = ui.open.all, head = `<button class="back" data-back>Done</button><h2>Old tramways and mines ${all ? 'in New Zealand' : `in ${esc(areaName(here()))}`}</h2>`;
    if (!list) { load(); return `${head}<p role="status">Loading the list…</p>`; }
    const some = all ? list : onHere(), n = (f) => some.filter(f).length, wide = `<button class="alt" data-relicwide>${all ? 'Only this area' : 'All of New Zealand'}</button>`;
    if (!some.length) return `${head}<p>None are known here.</p>${wide}`;
    const kinds = Object.entries(KINDS).filter(([k]) => n(SHOWN[k]));
    const seg = [['all', 'All'], ...(kinds.length > 1 ? kinds.map(([k, t]) => [k, t.button]) : []), ['been', 'Visited'], ...(n(SHOWN.past) || ui.open.which === 'past' ? [['past', 'Walked past']] : [])];
    return `${head}<p>${listed(kinds.map(([k, t]) => plural(n(SHOWN[k]), t.count)))}${n(been) ? `, and you have been to ${n(been)}` : ''}. ${look.relics ? 'Tap one here or on the map.' : 'Turn on Old tramways and mines in Settings to see them on the map.'}</p>
      <input type="search" id="relic-find" placeholder="Find a place" aria-label="Find an old tramway or mine by name" value="${esc(ui.open.find ?? '')}">
      <div class="seg wrap">${seg.map(([k, t]) => `<button data-relicshow="${k}" aria-pressed="${(ui.open.which ?? 'all') === k}">${t}</button>`).join('')}</div>
      ${ui.open.which === 'past' ? `<p>Your recorded tramps went within ${PAST} m of these. Tick the ones you stopped at.</p>` : ''}
      <div id="reliclist">${rows()}</div>${wide}
      <p><small>About 1,000 bush tramways once ran in New Zealand, so this is only a few of them. ${CREDIT} Stories of the Tararua Range: thank you to the Tararua Tramping Club.</small></p>`;
  }
  function relicView(d) {
    const v = state.relics[d.key], went = passed(d);
    const by = (some, most) => some.map((x) => ({ x, m: distance(d.lat, d.lon, x.lat, x.lon) })).filter((x) => x.m < most).sort((a, b) => a.m - b.m).slice(0, 3);
    const near = by(huts, 12000), next = by((list ?? []).filter((x) => x !== d), 10000);
    return `<button class="back" data-relics>All old tramways and mines</button><h2>${esc(d.name)}</h2>
      <div class="figs"><div><b>${KINDS[d.kind].word}</b><span>${d.about ? 'long ago' : 'disused'}</span></div>${d.alt === null ? '' : `<div><b>${metres(d.alt)}</b><span>altitude</span></div>`}${d.track ? `<div><b>${far(d.track.m)}</b><span>to a track</span></div>` : ''}</div>
      <p>${d.about ? esc(d.about) : 'It is on today\'s map as a disused mine. That is all we know about it so far, and it may be on private land.'}</p>
      <p class="access"><b>Look, but take care.</b> ${CARE}${d.kind === 'tram' ? '' : DUG}</p>
      ${d.sources.map(([who, link]) => `<p>${who === 'DOC' ? `<a href="${esc(link)}" target="_blank" rel="noopener">DOC's page</a> has the latest on this place.` : `From <a href="${esc(link)}" target="_blank" rel="noopener">${esc(who)}</a>.${link.includes('ttc.org.nz') ? ' Thank you to the Tararua Tramping Club.' : ''}`}</p>`).join('')}
      ${v ? `<label for="relic-date">When you were here</label><input type="date" id="relic-date" value="${esc(v.date)}"><button class="alt" data-relicbeen="${d.key}">Not been here after all</button>` : `<button class="go" data-relicbeen="${d.key}">I have been here</button>`}
      ${photos(d)}
      <h3>Getting there</h3>${d.track ? `<p>The nearest track is ${d.track.name ? `<strong>${esc(d.track.name)}</strong>` : 'one with no name on the maps'}, ${far(d.track.m)} away in a straight line.${isUnofficial(d.track.kind) ? ' It is an unofficial route, and may be unmarked or overgrown.' : d.track.kind === 'route' ? ' It is a route, so it may be unmarked.' : ''}</p>` : '<p>No track on this site goes within 2 km.</p>'}
      ${d.near ? '<p><small>The sign shows about where it is. Expect to look around.</small></p>' : ''}
      <button class="alt" data-relicat>Show it on the map</button>
      ${went.length ? `<h3>Tramps past here</h3>${went.map((x) => card(x.t)).join('')}` : ''}
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ x }) => `<button data-hut="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      ${next.length ? `<h3>Others near here</h3><ul>${next.map(({ x, m }) => row(x, `${far(m)} away`)).join('')}</ul>` : ''}
      <p><small>${d.lat.toFixed(5)}, ${d.lon.toFixed(5)}. ${CREDIT}</small></p>`;
  }
  /** For a hut's page: the closest few. */
  function atHut(h) {
    const near = look.relics && list ? list.map((d) => ({ d, m: distance(d.lat, d.lon, h.lat, h.lon) })).filter((x) => x.m < 3000).sort((a, b) => a.m - b.m).slice(0, 3) : [];
    return near.length ? `<h3>Old tramways and mines near here</h3><ul>${near.map(({ d, m }) => row(d, `${far(m)} away`)).join('')}</ul>` : '';
  }
  /** The ones whose name matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.relics ? (list ?? []).filter((d) => plain(d.name).includes(q)).sort(inOrder).slice(0, 20) : [];
    return found.length ? `<li class="apart"><h3>Old tramways and mines</h3></li>${found.map((d) => row(d, d.region ? esc(areaName(d.region)) : '')).join('')}` : '';
  }
  /** Turns a visit on or off. A recorded tramp that went past gives the date. */
  function toggle(d) {
    const on = !been(d);
    if (on) state.relics[d.key] = { date: passed(d)[0]?.t.date ?? '' }; else delete state.relics[d.key];
    keep(); drawMarks();
    if (on) toast(d.name, `${plural(count(), 'relic')} so far`);
  }
  async function pick(d) {
    const from = ui.open?.relics ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.relic ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ relic: d, from }, 'huts');
    await goTo(d);
    if (ui.open?.relic === d) show('focus', d.lat, d.lon);
  }
  const find = (key) => list?.find((d) => d.key === key);
  /** What to call one, or '' until the list has loaded. */
  const nameOf = (key) => { const d = find(key); return d ? d.name : ''; };
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const s = b.dataset;
    if (s.relic) { const d = find(s.relic); if (d) pick(d); }
    else if (s.relicbeen) { const d = find(s.relicbeen); if (d) { toggle(d); redrawHere(); document.querySelector(`#body [data-relicbeen="${d.key}"]`)?.focus({ preventScroll: true }); } }
    else if ('relics' in s) { const to = ui.open?.from ?? { relics: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (s.relicshow) { ui.open.which = s.relicshow; delete ui.open.more; redrawHere(); }
    else if ('relicwide' in s) { ui.open.all = !ui.open.all; delete ui.open.more; redrawHere(); }
    else if ('relicmore' in s) { ui.open.more = true; redrawHere(); }
    else if ('relicat' in s) show('focus', ui.open.relic.lat, ui.open.relic.lon);
    else return false;
    return true;
  }
  /** Typing in this file's fields: true if the record changed, null if only the list did, false if the field is not one of them. */
  function input(el) {
    if (el.id === 'relic-date' && ui.open?.relic && been(ui.open.relic)) { state.relics[ui.open.relic.key].date = el.value; return true; }
    if (el.id !== 'relic-find') return false;
    ui.open.find = el.value;
    document.getElementById('reliclist').innerHTML = rows();
    return null;
  }
  return { load, nameOf, button, view, relicView, atHut, matching, pick, press, input, drawMarks };
}
