// Swingbridges, footbridges, walkwires and cableways on tramping tracks: how long each is, what it crosses, and the ones someone has been over.
// The list is src/data/bridges.json, made by scripts/bridges.py. It comes with the site, so it works with no reception.
// Crossings are kept as state.bridges, { bridge id: { date } }.
import { distance, onMap } from './geo.js';
import { plain } from './names.js';
import { isUnofficial } from './network.js';
import { against } from './pins.js';
import { state } from './store.js';

const FIRST = 60; // how many the list shows before Show all
const OVER = 30; // metres: how close a recorded tramp has to come to the middle and to both ends to have crossed

export const KINDS = { swing: ['swingbridge', 'Swingbridge'], foot: ['footbridge', 'Footbridge'], wire: ['walkwire', 'Walkwire'], cable: ['cableway', 'Cableway'] };
const trackName = (name) => (name && !name.startsWith('(') ? name : ''); // OpenStreetMap has some called "(route only - unmarked)"
export const unpack = ([id, name, kind, lat, lon, long, bearing, alt, region, track, river, note = '', link = '', shut = 0]) => ({
  id: `bridge/${id}`, key: id, bridge: true, name, kind, lat, lon, long, bearing, alt, region, river, note, link, shut: !!shut,
  track: track ? { m: track[0], name: trackName(track[1]), kind: track[2] } : null,
});
/** Its own name, or one made from the water it crosses or the track it is on. */
export const title = (b) => b.name || (b.river ? `${b.river} ${KINDS[b.kind][0]}` : b.track?.name ? `${KINDS[b.kind][1]} on ${b.track.name}` : `${KINDS[b.kind][1]} with no name`);
export const inOrder = (a, b) => b.long - a.long || a.key.localeCompare(b.key);

const been = (b) => !!state.bridges[b.key];
const PICTURE = {
  swing: '<path class="w" d="M4.4 15h15.2M7.6 18V7.4M16.4 18V7.4M4.4 11.4l3.2-4q4.4 7.4 8.8 0l3.2 4M12 11.4V15"/>',
  foot: '<path class="w" d="M4.4 15.6h15.2M6.4 15.6V9.2M12 15.6V9.2M17.6 15.6V9.2M4.4 9.2h15.2"/>',
  wire: '<path class="w" d="M4.4 7q7.6 4.6 15.2 0M4.4 9.6q7.6 9.4 15.2 0M12 9.4v5"/>',
  cable: '<path class="w" d="M4.4 6.6h15.2M12 6.6v3.6M8 10.2h8v6.2H8z"/>',
};
/** The sign on both maps and in lists. A tick means that someone has been over it. */
export const bridgeSign = (b) => `<svg viewBox="0 0 24 24" class="fallsign span${been(b) ? ' v' : ''}" aria-hidden="true"><rect class="b" x="1.8" y="1.8" width="20.4" height="20.4" rx="5"/>${PICTURE[b.kind]}${been(b) ? '<circle class="t" cx="20" cy="4" r="5.4"/><path class="k" d="m17.5 4.1 1.8 1.8 3.2-3.5"/>' : ''}</svg>`;

/** The two ends of a bridge, as [lat, lon]. */
export function ends(b) {
  const turn = b.bearing * Math.PI / 180, up = Math.cos(turn) * b.long / 2 / 111320, over = Math.sin(turn) * b.long / 2 / (111320 * Math.cos(b.lat * Math.PI / 180));
  return [[b.lat + up, b.lon + over], [b.lat - up, b.lon - over]];
}
/** The bridges that a line of points goes over, in the order it meets them. Going past one end is not enough. points: [[lat, lon, ...]]. */
export function crossedBy(list, points) {
  if (points.length < 2) return [];
  let [s, w] = points[0], n = s, e = w;
  for (const p of points) { s = Math.min(s, p[0]); n = Math.max(n, p[0]); w = Math.min(w, p[1]); e = Math.max(e, p[1]); }
  const out = [];
  for (const b of list) {
    if (b.lat < s || b.lat > n || b.lon < w || b.lon > e) continue;
    const mid = against(points, b.lat, b.lon);
    if (mid.m > OVER) continue;
    const [x, y] = ends(b).map(([lat, lon]) => against(points, lat, lon));
    if (x.m <= OVER && y.m <= OVER && Math.abs(x.along - y.along) >= b.long / 2) out.push({ b, along: mid.along });
  }
  return out.sort((x, y) => x.along - y.along).map((x) => x.b);
}

export const CABLE_CARE = 'DOC says not to use a cableway unless you are in a larger party or carry a locator beacon. Read the instructions beside it before you cross. Keep your hands off the main cable, and keep hands, clothes and long hair clear of the wheels. If it gets stuck, stay where you are and set off the beacon, or have your party get help.';
const WIRE_CARE = 'A walkwire, or three-wire bridge, is one wire to walk on and others to hold. Stow poles and ice axes on your pack first.';

export function createBridges({ esc, plural, metres, when, huts, ui, look, tramps, here, areaName, keep, go, goTo, redraw, redrawHere, show, card, toast, photos, alerts, celebrate }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/bridges.json').then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.bridges || ui.open?.hut || ui.open?.tramp || ui.open?.plan || ui.open?.badges || ui.open?.badge) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setBridges', look.bridges && list ? list : []); }

  const over = new WeakMap(); // a tramp's points -> the bridges it crossed
  function on(t) {
    if (!over.has(t.points)) over.set(t.points, crossedBy(list, t.points));
    return over.get(t.points);
  }
  const went = (b) => tramps().filter((t) => on(t).includes(b)).sort((x, y) => (x.date || '').localeCompare(y.date || ''));

  const far = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
  const where = (b) => (!b.track ? 'no track within 2 km' : b.track.m <= 50 ? (b.track.name ? `on ${esc(b.track.name)}` : 'on a track') : `${far(b.track.m)} from ${b.track.name ? esc(b.track.name) : 'a track'}`);
  function row(b, more = '') {
    const v = state.bridges[b.key], say = [more, v ? (v.date ? `crossed ${when(v.date)}` : 'crossed') : '', b.shut ? '<b>closed</b>' : '', `${b.long} m`, b.name ? KINDS[b.kind][0] : '', where(b)].filter(Boolean).join(' · ');
    return `<li class="hut"><button class="tick" data-bridgebeen="${b.key}" aria-pressed="${!!v}" aria-label="Crossed ${esc(title(b))}, ${b.long} metres">${bridgeSign(b)}</button>`
      + `<button class="row" data-bridge="${b.key}"><span><strong>${esc(title(b))}</strong><small>${say[0].toUpperCase()}${say.slice(1)}</small></span></button></li>`;
  }
  const count = () => Object.keys(state.bridges).length;
  const button = () => `<button class="lines" data-bridges><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M2 17h44M12 22V4M36 22V4M2 11l10-7q12 15 24 0l10 7M18 9.6V17M24 11.4V17M30 9.6V17"/></svg><span>Swingbridges and cableways${count() ? `<small>${count()} crossed</small>` : ''}</span></button>`;

  const SHOWN = { all: () => true, bridge: (b) => b.kind === 'swing' || b.kind === 'foot', wire: (b) => b.kind === 'wire', cable: (b) => b.kind === 'cable', been, tramps: (b) => !been(b) && went(b).length > 0 };
  const some = () => (ui.open.all ? list : (list ?? []).filter((b) => onMap(here(), b.lat, b.lon)));
  function rows() {
    const q = plain((ui.open.find ?? '').trim()), fit = some().filter((b) => SHOWN[ui.open.which ?? 'all'](b) && (!q || plain(`${title(b)} ${b.track?.name ?? ''}`).includes(q))).sort(inOrder);
    const cut = ui.open.more ? fit : fit.slice(0, FIRST);
    return `<ul>${cut.map((b) => row(b, ui.open.all && b.region ? esc(areaName(b.region)) : '')).join('')}</ul>${fit.length ? '' : '<p>None match.</p>'}${fit.length > cut.length ? `<button class="alt" data-bridgemore>Show all ${fit.length}</button>` : ''}`;
  }
  const CREDIT = 'Bridges and cableways: Toitū Te Whenua Land Information New Zealand, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Which ones swing, and some names: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors.';
  const tickAll = (n) => `<button class="go" data-bridgeall>${n === 1 ? 'Tick it off' : `Tick off all ${n}`}</button>`;
  function view() {
    const all = !!ui.open.all, head = `<button class="back" data-back>Done</button><h2>Swingbridges and cableways ${all ? 'in New Zealand' : `in ${esc(areaName(here()))}`}</h2>`;
    if (!list) { load(); return `${head}<p role="status">Loading the bridges…</p>`; }
    const these = some(), n = (f) => these.filter(f).length, wide = `<button class="alt" data-bridgewide>${all ? 'Only this area' : 'All of New Zealand'}</button>`;
    if (!these.length) return `${head}<p>LINZ's maps have none on the tracks here.</p>${wide}`;
    const left = n(SHOWN.tramps), seg = [['all', 'All'], ['bridge', 'Bridges'], ...(n(SHOWN.wire) ? [['wire', 'Walkwires']] : []), ...(n(SHOWN.cable) ? [['cable', 'Cableways']] : []), ['been', 'Crossed'], ...(left || ui.open.which === 'tramps' ? [['tramps', 'On your tramps']] : [])];
    return `${head}<p>${[plural(n(SHOWN.bridge), 'bridge'), n(SHOWN.wire) && plural(n(SHOWN.wire), 'walkwire'), n(SHOWN.cable) && plural(n(SHOWN.cable), 'cableway')].filter(Boolean).join(', ')}, longest first${n(been) ? `. You have crossed <strong>${n(been)} of ${these.length}</strong>` : ''}. ${look.bridges ? 'Tap one here or on the map.' : 'Turn on Swingbridges and cableways in Settings to see them on the map.'}</p>
      <input type="search" id="b-find" placeholder="Find by river or track" aria-label="Find a bridge by its name, river or track" value="${esc(ui.open.find ?? '')}">
      <div class="seg wrap">${seg.map(([k, t]) => `<button data-bridgeshow="${k}" aria-pressed="${(ui.open.which ?? 'all') === k}">${t}</button>`).join('')}</div>
      ${ui.open.which === 'tramps' && left ? `<p>Your recorded tramps went over ${left === 1 ? 'this one' : 'these'}, going by the GPS line.</p>${tickAll(left)}` : ''}
      <div id="bridgelist">${rows()}</div>${wide}
      <p><small>The maps say which are footbridges, but seldom which of those swing, so most are just called footbridges here. Footbridges under 20 m are left out unless they have a name or are known to swing. ${CREDIT}</small></p>`;
  }
  function bridgeView(b) {
    const v = state.bridges[b.key], past = list ? went(b) : [], doc = alerts(b);
    const by = (of, most) => of.map((x) => ({ x, m: distance(b.lat, b.lon, x.lat, x.lon) })).filter((x) => x.m < most).sort((x, y) => x.m - y.m).slice(0, 3);
    const near = by(huts, 12000), next = by((list ?? []).filter((x) => x !== b), 5000);
    const what = { swing: '', foot: '<p>LINZ maps this as a footbridge. It may be a swingbridge, but nobody has said so on the maps.</p>', wire: `<p class="access"><b>Wires, not a deck.</b> ${WIRE_CARE}</p>`, cable: `${b.link ? '' : '<p class="access"><b>Don\'t count on this one.</b> We found nothing that says walkers can use it. Cableways can be locked, private or only for people who measure the river.</p>'}<p class="access"><b>Before you use a cableway.</b> ${CABLE_CARE}</p>` }[b.kind];
    return `<button class="back" data-bridges>All swingbridges and cableways</button><h2>${esc(title(b))}</h2>
      <div class="figs"><div><b>${b.long} m</b><span>long</span></div><div><b>${KINDS[b.kind][1]}</b><span>kind</span></div>${b.alt === null ? '' : `<div><b>${metres(b.alt)}</b><span>altitude</span></div>`}</div>
      ${b.note ? `<p${b.shut ? ' class="access"' : ''}>${b.shut ? '<b>Closed.</b> ' : ''}${esc(b.note)} <a href="${esc(b.link)}" target="_blank" rel="noopener">DOC's page</a></p>` : ''}
      ${b.name && b.river ? `<p>Over the ${esc(b.river)}.</p>` : ''}${what}
      ${v ? `<label for="b-date">When you crossed it</label><input type="date" id="b-date" value="${esc(v.date)}"><button class="alt" data-bridgebeen="${b.key}">Not crossed after all</button>` : `<button class="go" data-bridgebeen="${b.key}">I have crossed this</button>`}
      ${photos(b)}
      <h3>Where it is</h3>${b.track ? `<p>${b.track.m <= 50 ? 'On' : `${far(b.track.m)} from`} ${b.track.name ? `<strong>${esc(b.track.name)}</strong>` : 'a track with no name on the maps'}.${isUnofficial(b.track.kind) ? ' That is an unofficial route, and may be unmarked or overgrown.' : b.track.kind === 'route' ? ' That is a route, so it may be unmarked.' : ''}</p>` : '<p>No track on this site goes within 2 km.</p>'}
      <button class="alt" data-bridgeat>Show it on the map</button>
      ${doc}<p><small>Bridges get closed, or go in floods, before the maps catch up. Follow the sign at the bridge about how many can be on it at once.</small></p>
      ${past.length ? `<h3>Tramps over it</h3>${past.map((t) => card(t)).join('')}` : ''}
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ x }) => `<button data-hut="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      ${next.length ? `<h3>Others near here</h3><ul>${next.map(({ x, m }) => row(x, `${far(m)} away`)).join('')}</ul>` : ''}
      <p><small>${b.lat.toFixed(5)}, ${b.lon.toFixed(5)}. ${CREDIT}</small></p>`;
  }
  /** For a hut's page: the closest few. */
  function atHut(h) {
    const near = look.bridges && list ? list.map((b) => ({ b, m: distance(b.lat, b.lon, h.lat, h.lon) })).filter((x) => x.m < 3000).sort((a, b) => a.m - b.m).slice(0, 3) : [];
    return near.length ? `<h3>Bridges near here</h3><ul>${near.map(({ b, m }) => row(b, `${far(m)} away`)).join('')}</ul>` : '';
  }
  /** For a tramp's page: the ones it went over. */
  function onTramp(t) {
    const all = look.bridges && list ? on(t) : [], left = all.filter((b) => !been(b)).length;
    return all.length ? `<h3>${plural(all.length, 'bridge')} on this tramp</h3>${left ? tickAll(left) : ''}<ul>${all.map((b) => row(b)).join('')}</ul>` : '';
  }
  /** For a plan's page: how many its way goes over, and the ones to know about before going. */
  function onPlan(legs) {
    if (!look.bridges || !list) return '';
    const all = [...new Set(legs.flatMap((l) => { const points = l.way?.parts.flatMap((p) => p.points); return points?.length ? crossedBy(list, points) : []; }))], n = (...k) => all.filter((b) => k.includes(b.kind)).length;
    if (!all.length) return '';
    const heed = all.filter((b) => b.shut || b.kind === 'wire' || b.kind === 'cable'), fresh = all.filter((b) => !been(b)).length;
    return `<h3>Bridges on the way</h3><p>${[n('swing', 'foot') && plural(n('swing', 'foot'), 'bridge'), n('wire') && plural(n('wire'), 'walkwire'), n('cable') && plural(n('cable'), 'cableway')].filter(Boolean).join(', ')}${fresh ? `, ${fresh === all.length ? (fresh === 1 ? 'new to you' : 'all new to you') : `${fresh} new to you`}` : ''}.</p>${heed.length ? `<ul>${heed.map((b) => row(b)).join('')}</ul>` : ''}`;
  }
  /** The ones whose name or river matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.bridges ? (list ?? []).filter((b) => (b.name || b.river) && plain(title(b)).includes(q)).sort(inOrder).slice(0, 20) : [];
    return found.length ? `<li class="apart"><h3>Bridges</h3></li>${found.map((b) => row(b, b.region ? esc(areaName(b.region)) : '')).join('')}` : '';
  }
  /** Turns crossings on, or one of them off. A recorded tramp that went over gives the date. */
  function mark(some, on) {
    celebrate(() => {
      for (const b of some) if (on) state.bridges[b.key] = { date: went(b)[0]?.date ?? '' }; else delete state.bridges[b.key];
      keep(); drawMarks();
    });
    if (on) toast(some.length > 1 ? `${some.length} crossings ticked off` : title(some[0]), `${plural(count(), 'crossing')} so far`);
  }
  async function pick(b) {
    const from = ui.open?.bridges ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.bridge ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ bridge: b, from }, 'huts');
    await goTo(b);
    if (ui.open?.bridge === b) show('focus', b.lat, b.lon);
  }
  const find = (key) => list?.find((b) => b.key === key);
  /** What to call one, or '' until the list has loaded. */
  const nameOf = (key) => { const b = find(key); return b ? title(b) : ''; };
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(el) {
    const s = el.dataset;
    if (s.bridge) { const b = find(s.bridge); if (b) pick(b); }
    else if (s.bridgebeen) { const b = find(s.bridgebeen); if (b) { mark([b], !been(b)); redrawHere(); document.querySelector(`#body [data-bridgebeen="${b.key}"]`)?.focus({ preventScroll: true }); } }
    else if ('bridgeall' in s) { const left = (ui.open?.tramp ? on(ui.open.tramp) : some().filter(SHOWN.tramps)).filter((b) => !been(b)); if (left.length) mark(left, true); if (ui.open?.which === 'tramps') ui.open.which = 'been'; redrawHere(); }
    else if ('bridges' in s) { const to = ui.open?.from ?? { bridges: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (s.bridgeshow) { ui.open.which = s.bridgeshow; delete ui.open.more; redrawHere(); }
    else if ('bridgewide' in s) { ui.open.all = !ui.open.all; delete ui.open.more; redrawHere(); }
    else if ('bridgemore' in s) { ui.open.more = true; redrawHere(); }
    else if ('bridgeat' in s) show('focus', ui.open.bridge.lat, ui.open.bridge.lon);
    else return false;
    return true;
  }
  /** Typing in this file's fields: true if the record changed, null if only the list did, false if the field is not one of them. */
  function input(el) {
    if (el.id === 'b-date' && ui.open?.bridge && been(ui.open.bridge)) { state.bridges[ui.open.bridge.key].date = el.value; return true; }
    if (el.id !== 'b-find') return false;
    ui.open.find = el.value;
    document.getElementById('bridgelist').innerHTML = rows();
    return null;
  }
  return { load, nameOf, button, view, bridgeView, atHut, onTramp, onPlan, matching, pick, press, input, drawMarks, all: () => list };
}
