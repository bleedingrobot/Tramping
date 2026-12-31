// Hot springs and swimming spots: where they are, what is known about getting in, the nearest track, and the ones someone has been to.
// The list is src/data/dips.json, made by scripts/dips.py, with LAWA's monitored swimming spots from src/data/lawa.json, made by scripts/lawa.py.
// Both come with the site, so they work with no reception. LAWA's results are never shown here: each of its spots links to LAWA instead.
// Visits are kept as state.dips, { spot id: { date } }.
import { distance, onMap } from './geo.js';
import { past } from './falls.js';
import { plain } from './names.js';
import { isUnofficial } from './network.js';
import { state } from './store.js';

const PAST = 100; // metres: how close a recorded tramp has to come to have gone past, as in src/falls.js
const FIRST = 60; // how many the list shows before Show all

export const unpack = ([id, name, kind, lat, lon, alt, region, track, about, link, near]) => ({
  id: `dip/${id}`, key: id, dip: true, name, hot: kind !== 'swim', soak: kind === 'soak', lat, lon, alt, region, about, link, near: !!near,
  track: track ? { m: track[0], name: track[1], kind: track[2] } : null,
});
/** LAWA's spots: { spots, same }. spots are places of their own, and same holds what LAWA has on places that are already in dips.json, by id. */
export const unpackLawa = ({ spots }) => spots.map(([id, name, kind, lat, lon, alt, region, track, council, link]) => ({ ...unpack([id, name, 'swim', lat, lon, alt, region, track, '', '', 0]), lawa: { kind, council, link } }));
/** Both lists as one. */
export const together = (dips, lawa) => [...dips.map(unpack).map((d) => { const x = lawa.same[d.key]; return x ? { ...d, lawa: { kind: x[0], council: x[1], link: x[2] } } : d; }), ...unpackLawa(lawa)];
const what = (d) => (d.hot ? 'Hot spring' : 'Swimming spot');
export const title = (d) => d.name || `${what(d)} with no name`;
/** The ones people get into first, then by name, with the unnamed springs last. */
export const inOrder = (a, b) => !a.name - !b.name || a.name.localeCompare(b.name, 'en-NZ') || b.lat - a.lat;

const been = (d) => !!state.dips[d.key];
const HOT = '<path class="w" d="M7.6 5.2q-2 2 0 4t0 4M12 5.2q-2 2 0 4t0 4M16.4 5.2q-2 2 0 4t0 4M5.4 17.6q1.65-1.7 3.3 0t3.3 0 3.3 0 3.3 0"/>';
const SWIM = '<circle class="h" cx="16.4" cy="8.3" r="2"/><path class="w" d="m6 13.2 5.2-3.4-2.4-2.6 4-1.4M11.2 9.8l3.6 3.4M5.4 17.6q1.65-1.7 3.3 0t3.3 0 3.3 0 3.3 0"/>';
/** The sign on both maps and in lists. A tick means that someone has been there. */
export const dipSign = (d) => `<svg viewBox="0 0 24 24" class="fallsign ${d.hot ? 'hot' : 'swim'}${been(d) ? ' v' : ''}" aria-hidden="true"><rect class="b" x="1.8" y="1.8" width="20.4" height="20.4" rx="5"/>${d.hot ? HOT : SWIM}${been(d) ? '<circle class="t" cx="20" cy="4" r="5.4"/><path class="k" d="m17.5 4.1 1.8 1.8 3.2-3.5"/>' : ''}</svg>`;

export const HOT_CARE = 'Keep your head out of hot pools, and don\'t let the water up your nose: a rare but deadly infection, amoebic meningitis, gets in that way. Feel the water with a hand first, as it can scald and can change from day to day.';
export const SWIM_CARE = 'Nobody watches the water here. Look for snags, depth and current before you get in, and stay out after rain, when rivers run fast and dirty.';
export const BEACH_CARE = 'Don\'t count on anyone watching the water here. Look for rips, waves and rocks before you get in, and stay out after rain, when drains and streams wash dirt into the sea.';
const careOf = (d) => (d.hot ? HOT_CARE : d.lawa?.kind === 'beach' ? BEACH_CARE : SWIM_CARE);

export function createDips({ esc, plural, metres, when, huts, ui, look, tramps, here, areaName, keep, go, goTo, redraw, redrawHere, show, card, toast, photos }) {
  let list = null, asked = null;
  const load = () => (asked ??= Promise.all([import('./data/dips.json'), import('./data/lawa.json')]).then(([d, l]) => { list = together(d.default, l.default); drawMarks(); if (ui.open?.dips || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setDips', look.dips && list ? list : []); }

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
    const v = state.dips[d.key], say = [more, v ? (v.date ? `been, ${when(v.date)}` : 'been') : '', d.soak ? 'people bathe here' : d.name ? `${what(d).toLowerCase()}${d.lawa ? `, ${d.lawa.kind}` : ''}` : '', nearTrack(d)].filter(Boolean).join(' · ');
    return `<li class="hut"><button class="tick" data-dipbeen="${d.key}" aria-pressed="${!!v}" aria-label="Been to ${esc(title(d))}">${dipSign(d)}</button>`
      + `<button class="row" data-dip="${d.key}"><span><strong>${esc(title(d))}</strong><small>${say[0].toUpperCase()}${say.slice(1)}</small></span></button></li>`;
  }
  const count = () => Object.keys(state.dips).length;
  const button = () => `<button class="lines" data-dips><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M12 2q-3 3 0 6t0 6M20 2q-3 3 0 6t0 6M28 2q-3 3 0 6t0 6M4 20q3.3-3 6.6 0t6.6 0 6.6 0 6.6 0 6.6 0 6.6 0"/></svg><span>Hot springs and swimming${count() ? `<small>${count()} visited</small>` : ''}</span></button>`;

  const SHOWN = { all: () => true, hot: (d) => d.hot, soak: (d) => d.soak, swim: (d) => !d.hot, lawa: (d) => !!d.lawa, been, past: (d) => !been(d) && passed(d).length > 0 };
  const onHere = () => (list ?? []).filter((d) => onMap(here(), d.lat, d.lon));
  function rows() {
    const q = plain((ui.open.find ?? '').trim()), some = (ui.open.all ? list : onHere()).filter((d) => SHOWN[ui.open.which ?? 'all'](d) && (!q || plain(d.name).includes(q))).sort(inOrder);
    const cut = ui.open.more ? some : some.slice(0, FIRST);
    return `<ul>${cut.map((d) => row(d, ui.open.all && d.region ? esc(areaName(d.region)) : '')).join('')}</ul>${some.length ? '' : '<p>None match.</p>'}${some.length > cut.length ? `<button class="alt" data-dipmore>Show all ${some.length}</button>` : ''}`;
  }
  const CREDIT = 'Hot springs: Toitū Te Whenua Land Information New Zealand, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, and © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors. Bathing and swimming: Department of Conservation, CC BY 4.0, and OpenStreetMap.';
  const lawaCredit = (who) => `Tested swimming spots: data sourced from <a href="https://www.lawa.org.nz/" target="_blank" rel="noopener">LAWA (Land, Air, Water Aotearoa)</a> and ${who}, used with LAWA's permission. LAWA's data is <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> unless it says otherwise. Some names have been changed.`;
  function view() {
    const all = ui.open.all, head = `<button class="back" data-back>Done</button><h2>Hot springs and swimming ${all ? 'in New Zealand' : `in ${esc(areaName(here()))}`}</h2>`;
    if (!list) { load(); return `${head}<p role="status">Loading the list…</p>`; }
    const some = all ? list : onHere(), n = (f) => some.filter(f).length, wide = `<button class="alt" data-dipwide>${all ? 'Only this area' : 'All of New Zealand'}</button>`;
    if (!some.length) return `${head}<p>None are known here.</p>${wide}`;
    const seg = [['all', 'All'], ['soak', 'Bathing'], ['hot', 'Hot springs'], ['swim', 'Swimming'], ['lawa', 'Water tested'], ['been', 'Visited'], ...(n(SHOWN.past) || ui.open.which === 'past' ? [['past', 'Walked past']] : [])];
    return `${head}<p>${[n(SHOWN.hot) && plural(n(SHOWN.hot), 'hot spring'), n(SHOWN.swim) && plural(n(SHOWN.swim), 'swimming spot')].filter(Boolean).join(' and ')}${n(been) ? `, and you have been to ${n(been)}` : ''}. ${look.dips ? 'Tap one here or on the map.' : 'Turn on Hot springs and swimming in Settings to see them on the map.'}</p>
      <input type="search" id="d-find" placeholder="Find a spot" aria-label="Find a hot spring or swimming spot by name" value="${esc(ui.open.find ?? '')}">
      <div class="seg wrap">${seg.map(([k, t]) => `<button data-dipshow="${k}" aria-pressed="${(ui.open.which ?? 'all') === k}">${t}</button>`).join('')}</div>
      ${ui.open.which === 'past' ? `<p>Your recorded tramps went within ${PAST} m of these. Tick the ones you stopped at.</p>` : ''}
      <div id="diplist">${rows()}</div>${wide}
      <p><small>The swimming spots are ones that councils test, or that DOC or OpenStreetMap mention, so many good ones are missing. Tested does not mean clean: look a place up on LAWA before you swim. ${lawaCredit('LAWA partner agencies')} ${CREDIT}</small></p>`;
  }
  function dipView(d) {
    const v = state.dips[d.key], went = passed(d);
    const by = (some, most) => some.map((x) => ({ x, m: distance(d.lat, d.lon, x.lat, x.lon) })).filter((x) => x.m < most).sort((a, b) => a.m - b.m).slice(0, 3);
    const near = by(huts, 12000), next = by((list ?? []).filter((x) => x !== d), 10000);
    return `<button class="back" data-dips>All hot springs and swimming spots</button><h2>${esc(title(d))}</h2>
      <div class="figs"><div><b>${d.hot ? 'Hot' : 'Cold'}</b><span>${d.hot ? 'spring' : 'water'}</span></div>${d.alt === null ? '' : `<div><b>${metres(d.alt)}</b><span>altitude</span></div>`}${d.track ? `<div><b>${far(d.track.m)}</b><span>to a track</span></div>` : ''}</div>
      ${d.about ? `<p>${esc(d.about)}</p>` : ''}
      ${d.lawa ? `<p class="access"><b>Is the water clean today?</b> ${esc(d.lawa.council)} tests the water here, but this site does not have the results, and some tested places are often unsafe. <a href="${esc(d.lawa.link)}" target="_blank" rel="noopener">${d.lawa.link.endsWith('/explore-data/swimming') ? 'Look it up on LAWA' : 'See its page on LAWA'}</a> before you swim. It needs a connection.</p>` : ''}
      ${d.hot && !d.soak ? '<p class="access"><b>Nothing here says you can bathe in it.</b> It may be scalding, tiny, or on private or Māori land.</p>' : ''}
      <p class="access"><b>Before you get in.</b> ${careOf(d)}</p>
      ${d.link ? `<p><a href="${esc(d.link)}" target="_blank" rel="noopener">DOC's page</a> has the latest on this place.</p>` : ''}
      ${v ? `<label for="d-date">When you were here</label><input type="date" id="d-date" value="${esc(v.date)}"><button class="alt" data-dipbeen="${d.key}">Not been here after all</button>` : `<button class="go" data-dipbeen="${d.key}">I have been here</button>`}
      ${photos(d)}
      <h3>Getting there</h3>${d.track ? `<p>The nearest track is ${d.track.name ? `<strong>${esc(d.track.name)}</strong>` : 'one with no name on the maps'}, ${far(d.track.m)} away in a straight line.${isUnofficial(d.track.kind) ? ' It is an unofficial route, and may be unmarked or overgrown.' : d.track.kind === 'route' ? ' It is a route, so it may be unmarked.' : ''}</p>` : '<p>No track on this site goes within 2 km.</p>'}
      ${d.near ? '<p><small>The sign is close to the water, not exactly at it.</small></p>' : ''}
      <button class="alt" data-dipat>Show it on the map</button>
      ${went.length ? `<h3>Tramps past here</h3>${went.map((x) => card(x.t)).join('')}` : ''}
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ x }) => `<button data-hut="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      ${next.length ? `<h3>Others near here</h3><ul>${next.map(({ x, m }) => row(x, `${far(m)} away`)).join('')}</ul>` : ''}
      <p><small>${d.lat.toFixed(5)}, ${d.lon.toFixed(5)}. ${d.lawa ? `${lawaCredit(esc(d.lawa.council))} ` : ''}${d.lawa && !d.about ? '' : CREDIT}</small></p>`;
  }
  /** For a hut's page: the closest few. */
  function atHut(h) {
    const near = look.dips && list ? list.map((d) => ({ d, m: distance(d.lat, d.lon, h.lat, h.lon) })).filter((x) => x.m < 3000).sort((a, b) => a.m - b.m).slice(0, 3) : [];
    return near.length ? `<h3>Hot springs and swimming near here</h3><ul>${near.map(({ d, m }) => row(d, `${far(m)} away`)).join('')}</ul>` : '';
  }
  /** The ones whose name matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.dips ? (list ?? []).filter((d) => d.name && plain(d.name).includes(q)).sort(inOrder).slice(0, 20) : [];
    return found.length ? `<li class="apart"><h3>Hot springs and swimming</h3></li>${found.map((d) => row(d, d.region ? esc(areaName(d.region)) : '')).join('')}` : '';
  }
  /** Turns a visit on or off. A recorded tramp that went past gives the date. */
  function toggle(d) {
    const on = !been(d);
    if (on) state.dips[d.key] = { date: passed(d)[0]?.t.date ?? '' }; else delete state.dips[d.key];
    keep(); drawMarks();
    if (on) toast(title(d), `${plural(count(), 'spot')} so far`);
  }
  async function pick(d) {
    const from = ui.open?.dips ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.dip ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ dip: d, from }, 'huts');
    await goTo(d);
    if (ui.open?.dip === d) show('focus', d.lat, d.lon);
  }
  const find = (key) => list?.find((d) => d.key === key);
  /** What to call one, or '' until the list has loaded. */
  const nameOf = (key) => { const d = find(key); return d ? title(d) : ''; };
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const s = b.dataset;
    if (s.dip) { const d = find(s.dip); if (d) pick(d); }
    else if (s.dipbeen) { const d = find(s.dipbeen); if (d) { toggle(d); redrawHere(); document.querySelector(`#body [data-dipbeen="${d.key}"]`)?.focus({ preventScroll: true }); } }
    else if ('dips' in s) { const to = ui.open?.from ?? { dips: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (s.dipshow) { ui.open.which = s.dipshow; delete ui.open.more; redrawHere(); }
    else if ('dipwide' in s) { ui.open.all = !ui.open.all; delete ui.open.more; redrawHere(); }
    else if ('dipmore' in s) { ui.open.more = true; redrawHere(); }
    else if ('dipat' in s) show('focus', ui.open.dip.lat, ui.open.dip.lon);
    else return false;
    return true;
  }
  /** Typing in this file's fields: true if the record changed, null if only the list did, false if the field is not one of them. */
  function input(el) {
    if (el.id === 'd-date' && ui.open?.dip && been(ui.open.dip)) { state.dips[ui.open.dip.key].date = el.value; return true; }
    if (el.id !== 'd-find') return false;
    ui.open.find = el.value;
    document.getElementById('diplist').innerHTML = rows();
    return null;
  }
  return { load, nameOf, button, view, dipView, atHut, matching, pick, press, input, drawMarks };
}
