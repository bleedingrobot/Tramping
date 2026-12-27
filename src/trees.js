// Giant and famous trees: where they are, how big, their stories, whether you can get to them, and the ones someone has been to.
// The list is src/data/trees.json, made by scripts/trees.py from scripts/trees.json. It comes with the site, so it works with no reception.
// Visits are kept as state.trees, { tree id: { date } }.
import { distance } from './geo.js';
import { past } from './falls.js';
import { plain } from './names.js';
import { state } from './store.js';

const PAST = 100; // metres: how close a recorded tramp has to come to have gone past, as in src/falls.js
const BESIDE = 300; // metres: a track further off than this is no help in finding the tree
const ARMS = 1.6; // metres: about how far one person reaches around a trunk

export const unpack = (t) => ({ ...t, id: `tree/${t.id}`, key: t.id, tree: true, track: t.track ? { m: t.track[0], name: t.track[1], kind: t.track[2] } : null });
/** How many people it takes to join hands around it. */
export const around = (girth) => Math.ceil(girth / ARMS);
export const byName = (a, b) => a.name.localeCompare(b.name, 'en-NZ');

const been = (t) => !!state.trees[t.key];
const LEAVES = '<path class="h" d="M12 4.2c2.3 0 3.9 1.5 4.1 3.3 1.6.4 2.6 1.6 2.6 3.1 0 1.9-1.6 3.2-3.6 3.2H8.9c-2 0-3.6-1.3-3.6-3.2 0-1.5 1-2.7 2.6-3.1.2-1.8 1.8-3.3 4.1-3.3z"/><path class="w" d="M12 10.5v8.6M12 14.6l2.6-2.4M12 13.2l-2.2-2M9 19.3h6"/>';
/** The sign on both maps and in lists. A tick means that someone has been there. */
export const treeSign = (t) => `<svg viewBox="0 0 24 24" class="fallsign tree${been(t) ? ' v' : ''}" aria-hidden="true"><rect class="b" x="1.8" y="1.8" width="20.4" height="20.4" rx="5"/>${LEAVES}${been(t) ? '<circle class="t" cx="20" cy="4" r="5.4"/><path class="k" d="m17.5 4.1 1.8 1.8 3.2-3.5"/>' : ''}</svg>`;

const SPIRES = ['Coast redwood', 'Redwood'], POLES = ['Tōtara', 'Rimu', 'Kahikatea', 'Mataī', 'Mountain ash'];
// Clumps of leaves as [across, down, radius], in parts of the tree's height.
const CROWNS = {
  kauri: [[0, 0.1, 0.1], [-0.12, 0.13, 0.09], [0.13, 0.12, 0.09], [-0.23, 0.2, 0.09], [0.24, 0.19, 0.09], [-0.33, 0.28, 0.07], [0.34, 0.26, 0.07], [0.05, 0.21, 0.09], [-0.08, 0.24, 0.08], [0.16, 0.27, 0.07], [-0.2, 0.31, 0.06]],
  pole: [[0, 0.08, 0.08], [-0.08, 0.15, 0.08], [0.08, 0.16, 0.08], [0, 0.23, 0.09], [-0.13, 0.26, 0.07], [0.13, 0.28, 0.07], [-0.07, 0.35, 0.07], [0.07, 0.37, 0.07], [-0.15, 0.39, 0.05], [0.15, 0.42, 0.05]],
  round: [[0, 0.12, 0.12], [-0.15, 0.17, 0.11], [0.16, 0.16, 0.11], [-0.28, 0.28, 0.1], [0.29, 0.27, 0.1], [0, 0.28, 0.12], [-0.16, 0.34, 0.1], [0.16, 0.35, 0.1], [-0.36, 0.41, 0.08], [0.36, 0.42, 0.08], [-0.24, 0.45, 0.07], [0.25, 0.46, 0.07]],
};
const n1 = (x) => +x.toFixed(1);
/** The tree beside a hut and a person, all to one scale. Its trunk is as wide as it was measured. */
export function heightPicture({ height: h, girth, kind }) {
  const W = 320, H = 190, base = 172, s = 156 / Math.max(h, 16), top = base - h * s, x = 118, trunk = Math.max(2, (girth ? girth / Math.PI : h / 25) * s);
  const tall = h * s, at = (x0, y0, r) => `<circle cx="${n1(x + x0 * tall)}" cy="${n1(top + y0 * tall)}" r="${n1(r * tall)}"/>`;
  const clumps = CROWNS[POLES.includes(kind) ? 'pole' : kind === 'Kauri' ? 'kauri' : 'round'];
  const limbs = clumps.map(([cx, cy]) => `M${x} ${n1(top + tall * Math.min(0.62, cy + 0.24))}L${n1(x + cx * tall)} ${n1(top + cy * tall)}`).join('');
  const crown = SPIRES.includes(kind)
    ? [0, 1, 2, 3, 4, 5].map((i) => { const y = top + tall * i * 0.125, w = tall * (0.045 + i * 0.02); return `<path class="${i % 2 ? 'mid' : 'dark'}" d="M${x} ${n1(y)} ${n1(x + w)} ${n1(y + tall * 0.2)}Q${x} ${n1(y + tall * 0.16)} ${n1(x - w)} ${n1(y + tall * 0.2)}z"/>`; }).reverse().join('')
    : `<path class="limb" stroke-width="${n1(Math.max(1.5, trunk * 0.22))}" d="${limbs}"/>` + [['dark', 0, 0, 1], ['mid', -0.012, -0.018, 0.8], ['light', -0.026, -0.036, 0.42]].map(([tone, dx, dy, k]) => `<g class="${tone}">${clumps.map(([cx, cy, r]) => at(cx + dx, cy + dy, r * k)).join('')}</g>`).join('');
  const hut = 4 * s, hx = 226, man = 1.7 * s, mx = 290;
  return `<svg class="treepic" viewBox="0 0 ${W} ${H}" role="img" aria-label="The tree, ${h} metres high, beside a hut 4 metres high and a person">
    <path class="ground" d="M0 ${base}h${W}"/>
    ${[['trunk', 1], ['shade', 0]].map(([c, whole]) => `<path class="${c}" d="M${n1(whole ? x - trunk * 0.62 : x + trunk * 0.1)} ${base}Q${n1(whole ? x - trunk * 0.46 : x + trunk * 0.08)} ${n1(base - trunk * 0.7)} ${n1(whole ? x - trunk * 0.38 : x + trunk * 0.06)} ${n1(base - tall * 0.7)}H${n1(x + trunk * 0.38)}Q${n1(x + trunk * 0.46)} ${n1(base - trunk * 0.7)} ${n1(x + trunk * 0.62)} ${base}z"/>`).join('')}<g class="crown">${crown}</g>
    <path class="hutpic" d="M${n1(hx - hut * 0.75)} ${base}v${n1(-hut * 0.55)}l${n1(hut * 0.75)} ${n1(-hut * 0.45)} ${n1(hut * 0.75)} ${n1(hut * 0.45)}v${n1(hut * 0.55)}z"/>
    <path class="man" stroke-width="${n1(Math.max(1, man * 0.13))}" d="M${n1(mx - man * 0.14)} ${base}L${mx} ${n1(base - man * 0.45)}L${n1(mx + man * 0.14)} ${base}M${mx} ${n1(base - man * 0.45)}V${n1(base - man * 0.72)}M${n1(mx - man * 0.18)} ${n1(base - man * 0.45)}L${mx} ${n1(base - man * 0.7)}L${n1(mx + man * 0.18)} ${n1(base - man * 0.45)}"/><circle class="manhead" cx="${mx}" cy="${n1(base - man * 0.88)}" r="${n1(Math.max(1.1, man * 0.13))}"/>
    <path class="rule" d="M14 ${base}V${n1(top)}M10 ${base}h8M10 ${n1(top)}h8"/><text x="22" y="${n1(Math.max(12, top + 12))}">${h} m</text><text x="${hx}" y="186" text-anchor="middle">Hut</text><text x="${mx}" y="186" text-anchor="middle">You</text></svg>`;
}
/** The trunk from above, with people holding hands around it. */
export function trunkPicture(girth) {
  const n = around(girth), r = girth / 2 / Math.PI, s = 62 / (r + 0.9), c = 75, at = (i, d) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return [n1(c + Math.cos(a) * d * s), n1(c + Math.sin(a) * d * s)]; };
  const people = Array.from({ length: n }, (_, i) => { const [x, y] = at(i, r + 0.42); return `<circle cx="${x}" cy="${y}" r="${n1(Math.min(0.26 * s, 7))}"/>`; }).join('');
  return `<svg class="trunkpic" viewBox="0 0 150 150" role="img" aria-label="The trunk from above, with ${n} people around it"><circle class="hands" cx="${c}" cy="${c}" r="${n1((r + 0.42) * s)}"/><circle class="bark" cx="${c}" cy="${c}" r="${n1(r * s)}"/>${[0.8, 0.6, 0.4, 0.2].map((k) => `<circle class="ring" cx="${c}" cy="${c}" r="${n1(r * s * k)}"/>`).join('')}<g class="people">${people}</g></svg>`;
}

const CAN = { closed: 'Closed', private: 'Private land, look from outside', rough: 'Off track' };
const WHERE = {
  register: 'Placed from the NZ Tree Register.', osm: 'Placed from OpenStreetMap.', overture: 'Placed from Overture Maps, so it may be a little off.',
  track: 'The sign is at the end of the track that DOC gives for it.', near: 'The sign is close by, not exactly at the tree.',
};
const CREDIT = 'Sizes and stories come from the pages named above, in our own words. Some positions: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors.';

export function createTrees({ esc, plural, metres, when, huts, ui, look, tramps, middle, areaName, keep, go, goTo, redraw, redrawHere, show, card, toast, photos }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/trees.json').then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.trees || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setTrees', look.trees && list ? list : []); }

  const boxes = new WeakMap(), met = new Map(); // key -> the tramps past it, until a tramp comes or goes
  let of = '';
  function passed(t) {
    const now = tramps().map((x) => `${x.id}:${x.points.length}`).join();
    if (now !== of) { met.clear(); of = now; }
    if (!met.has(t.key)) met.set(t.key, past(t, tramps(), boxes));
    return met.get(t.key);
  }

  const far = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : m < 10000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 1000)} km`);
  const size = (t) => [t.height && `${t.height} m high`, t.girth && `${t.girth} m around`].filter(Boolean).join(', ');
  function row(t, more = '') {
    const v = state.trees[t.key], say = [t.grove ? `${t.kind} grove` : t.kind, more, v ? (v.date ? `been, ${when(v.date)}` : 'been') : '', CAN[t.access] ?? '', size(t)].filter(Boolean).join(' · ');
    return `<li class="hut"><button class="tick" data-treebeen="${t.key}" aria-pressed="${!!v}" aria-label="Been to ${esc(t.name)}">${treeSign(t)}</button>`
      + `<button class="row" data-tree="${t.key}"><span><strong>${esc(t.name)}</strong><small>${esc(say)}</small></span></button></li>`;
  }
  const count = () => Object.keys(state.trees).length;
  const button = () => `<button class="lines" data-trees><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M24 22V11M24 15l4-3M24 13l-4-3M17 14q-6 0-6-4.5 0-3.5 4-4.5 1-4 9-4t9 4q4 1 4 4.5 0 4.5-6 4.5M4 22h40"/></svg><span>Giant trees${count() ? `<small>${count()} visited</small>` : ''}</span></button>`;

  const SHOWN = { all: () => true, todo: (t) => !been(t), been, past: (t) => !been(t) && passed(t).length > 0 };
  function rows() {
    const q = plain((ui.open.find ?? '').trim()), c = middle();
    const some = list.filter((t) => SHOWN[ui.open.which ?? 'all'](t) && (!q || plain(`${t.name} ${t.kind}`).includes(q))).map((t) => ({ t, m: distance(c.lat, c.lon, t.lat, t.lon) })).sort((a, b) => a.m - b.m);
    return `<ul>${some.map(({ t, m }) => row(t, `${far(m)} away`)).join('')}</ul>${some.length ? '' : '<p>None match.</p>'}`;
  }
  function view() {
    const head = '<button class="back" data-back>Done</button><h2>Giant and famous trees</h2>';
    if (!list) { load(); return `${head}<p role="status">Loading the trees…</p>`; }
    const went = list.filter(been).length, seg = [['all', 'All'], ['todo', 'To visit'], ['been', 'Visited'], ...(list.some(SHOWN.past) || ui.open.which === 'past' ? [['past', 'Walked past']] : [])];
    return `${head}<p>${list.length} of the biggest, oldest and best known trees in New Zealand${went ? `. You have been to ${went}` : ''}. ${look.trees ? 'Nearest to the middle of the map first.' : 'Turn on Giant and famous trees in Settings to see them on the map.'}</p>
      <input type="search" id="tr-find" placeholder="Find a tree, or a kind of tree" aria-label="Find a tree by name or kind" value="${esc(ui.open.find ?? '')}">
      <div class="seg wrap">${seg.map(([k, name]) => `<button data-treeshow="${k}" aria-pressed="${(ui.open.which ?? 'all') === k}">${name}</button>`).join('')}</div>
      ${ui.open.which === 'past' ? `<p>Your recorded tramps went within ${PAST} m of these. Tick the ones you saw.</p>` : ''}
      <div id="treelist">${rows()}</div>
      <p><small>This is a choice, not a full list. The <a href="https://www.treeregister.nz" target="_blank" rel="noopener">NZ Tree Register</a> has many more. ${CREDIT}</small></p>`;
  }
  function treeView(t) {
    const v = state.trees[t.key], went = passed(t);
    const by = (some, most) => some.map((x) => ({ x, m: distance(t.lat, t.lon, x.lat, x.lon) })).filter((x) => x.m < most).sort((a, b) => a.m - b.m).slice(0, 3);
    const near = by(huts, 12000), next = by((list ?? []).filter((x) => x !== t), 60000);
    const stop = { closed: '<b>Closed.</b> ', private: '<b>On private land.</b> ', rough: '<b>No proper track goes to it.</b> Only for people who can find their way in the bush. ' }[t.access];
    return `<button class="back" data-trees>All giant trees</button><h2>${esc(t.name)}</h2>
      <div class="figs">${t.height ? `<div><b>${t.height} m</b><span>high</span></div>` : ''}${t.girth ? `<div><b>${t.girth} m</b><span>around</span></div>` : ''}${t.alt === null ? '' : `<div><b>${metres(t.alt)}</b><span>altitude</span></div>`}</div>
      <p>${t.grove ? `A grove of ${esc(t.kind.toLowerCase())}` : esc(t.kind)}${t.age ? `. ${esc(t.age)}${/planted/i.test(t.age) ? '' : /years$/.test(t.age) ? ' old' : ''}` : ''}.</p>
      ${t.story.map((p) => `<p>${esc(p)}</p>`).join('')}
      ${t.height || t.girth ? `<div class="treesize">${t.height ? heightPicture(t) : ''}${t.girth ? `<div>${trunkPicture(t.girth)}<p>It would take ${around(t.girth)} people to join hands around it.</p></div>` : ''}</div>${t.measured ? `<p><small>Measured in ${t.measured}.</small></p>` : ''}` : ''}
      ${v ? `<label for="tr-date">When you were here</label><input type="date" id="tr-date" value="${esc(v.date)}"><button class="alt" data-treebeen="${t.key}">Not been here after all</button>` : `<button class="go" data-treebeen="${t.key}">I have been here</button>`}
      ${photos(t)}
      <h3>Getting there</h3><p${stop ? ' class="access"' : ''}>${stop ?? ''}${esc(t.way)}</p>
      ${t.track && t.track.m <= BESIDE && t.track.name && t.access === 'open' ? `<p>The nearest track on this site is <strong>${esc(t.track.name)}</strong>, ${far(t.track.m)} away.</p>` : ''}
      ${t.plant === 'kauri' && t.access !== 'closed' ? '<p class="access"><b>Clean your shoes before and after,</b> and stay on the track. A disease in the soil is killing kauri, and it travels on boots.</p>' : t.access === 'closed' ? '' : '<p><small>Stay off the roots. Many feet packing down the soil can kill an old tree.</small></p>'}
      <button class="alt" data-treeat>Show it on the map</button>${t.plant && look.plants ? `<button class="alt" data-plant="${t.plant}">How to know a ${esc(t.kind.toLowerCase())}</button>` : ''}
      ${went.length ? `<h3>Tramps past here</h3>${went.map((x) => card(x.t)).join('')}` : ''}
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ x }) => `<button data-hut="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      ${next.length ? `<h3>Other giant trees near here</h3><ul>${next.map(({ x, m }) => row(x, `${far(m)} away`)).join('')}</ul>` : ''}
      <p class="from">From ${t.sources.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`).join(', ')}.</p>
      <p><small>${t.lat.toFixed(5)}, ${t.lon.toFixed(5)}. ${WHERE[t.place]} ${CREDIT}</small></p>`;
  }
  /** For a hut's page: the closest few. */
  function atHut(h) {
    const near = look.trees && list ? list.map((t) => ({ t, m: distance(t.lat, t.lon, h.lat, h.lon) })).filter((x) => x.m < 8000).sort((a, b) => a.m - b.m).slice(0, 3) : [];
    return near.length ? `<h3>Giant trees near here</h3><ul>${near.map(({ t, m }) => row(t, `${far(m)} away`)).join('')}</ul>` : '';
  }
  /** The ones whose name matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.trees ? (list ?? []).filter((t) => plain(t.name).includes(q)).sort(byName).slice(0, 20) : [];
    return found.length ? `<li class="apart"><h3>Giant trees</h3></li>${found.map((t) => row(t, t.region ? areaName(t.region) : '')).join('')}` : '';
  }
  /** Turns a visit on or off. A recorded tramp that went past gives the date. */
  function toggle(t) {
    const on = !been(t);
    if (on) state.trees[t.key] = { date: passed(t)[0]?.t.date ?? '' }; else delete state.trees[t.key];
    keep(); drawMarks();
    if (on) toast(t.name, `${plural(count(), 'giant tree')} so far`);
  }
  async function pick(t) {
    const from = ui.open?.trees ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.tree ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ tree: t, from }, 'huts');
    await goTo(t);
    if (ui.open?.tree === t) show('focus', t.lat, t.lon);
  }
  const find = (key) => list?.find((t) => t.key === key);
  /** What to call one, or '' until the list has loaded. */
  const nameOf = (key) => find(key)?.name ?? '';
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const s = b.dataset;
    if (s.tree) { const t = find(s.tree); if (t) pick(t); }
    else if (s.treebeen) { const t = find(s.treebeen); if (t) { toggle(t); redrawHere(); document.querySelector(`#body [data-treebeen="${t.key}"]`)?.focus({ preventScroll: true }); } }
    else if ('trees' in s) { const to = ui.open?.from ?? { trees: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (s.treeshow) { ui.open.which = s.treeshow; redrawHere(); }
    else if ('treeat' in s) show('focus', ui.open.tree.lat, ui.open.tree.lon);
    else return false;
    return true;
  }
  /** Typing in this file's fields: true if the record changed, null if only the list did, false if the field is not one of them. */
  function input(el) {
    if (el.id === 'tr-date' && ui.open?.tree && been(ui.open.tree)) { state.trees[ui.open.tree.key].date = el.value; return true; }
    if (el.id !== 'tr-find') return false;
    ui.open.find = el.value;
    document.getElementById('treelist').innerHTML = rows();
    return null;
  }
  return { load, nameOf, button, view, treeView, atHut, matching, pick, press, input, drawMarks };
}
