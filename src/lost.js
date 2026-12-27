// Lost huts: where huts used to stand, what became of them, and the old maps that still show them.
// The list is src/data/lost.json, kept by hand; scripts/lost.py finds more on the old maps. It comes with the site, so it works with no reception.
import { distance, onMap } from './geo.js';
import { plain } from './names.js';
import { lostPictures } from './then.js';

const FIRST = 60; // how many the list shows before Show all

export const unpack = (h) => ({ ...h, id: `lost/${h.id}`, key: h.id, lost: true, story: h.story ?? [], sources: h.sources ?? [], years: h.years ?? [] });
export const title = (h) => h.name || 'Hut with no name';
/** The ones with a story first, by name, then the rest, with the nameless last. */
export const inOrder = (a, b) => !a.story.length - !b.story.length || !a.name - !b.name || a.name.localeCompare(b.name, 'en-NZ') || b.lat - a.lat;
/** The sign on both maps and in lists: the outline of a hut that is not there. */
export const lostSign = (h) => `<svg viewBox="0 0 24 24" class="lostsign${h.story.length ? ' told' : ''}" aria-hidden="true"><circle class="b" cx="12" cy="12" r="10.4"/><path class="h" d="M12 5.6 5.2 11.4h1.9v6h9.8v-6h1.9z"/></svg>`;
const ENDS = { fire: 'Burnt', wind: 'Blown away', flood: 'Lost to a river', slip: 'Lost to a slip', avalanche: 'Lost to an avalanche', removed: 'Taken down', ruin: 'Fell into ruin' };
/** How it ended, in a few words, or '' where nobody says. */
export const ending = (h) => (h.why || h.gone ? `${ENDS[h.why] ?? 'Gone'}${h.gone ? `${/^(by|before|after|about|in) /.test(h.gone) ? ' ' : ', '}${h.gone}` : ''}` : '');
const list3 = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
/** Which old maps show it: "On the 1979 and 1999 maps". */
export const onMaps = (h) => (h.years.length ? `On the ${list3(h.years)} map${h.years.length > 1 ? 's' : ''}` : '');

export function createLost({ esc, plural, huts, ui, look, here, areaName, go, goTo, redraw, redrawHere, show, seeOld }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/lost.json').then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.losts || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setLost', look.lost && list ? list : []); }
  const far = (m) => (m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1)} km`);
  const row = (h, more = '') => `<li class="hut lost"><button class="row" data-lost="${h.key}">${lostSign(h)}<span><strong>${esc(title(h))}</strong><small>${[more, esc(ending(h)) || onMaps(h)].filter(Boolean).join(' · ')}</small></span></button></li>`;
  const onHere = () => (list ?? []).filter((h) => onMap(here(), h.lat, h.lon));
  const button = () => '<button class="lines" data-losts><svg viewBox="0 0 48 24" aria-hidden="true"><path stroke-dasharray="3 2.6" d="M24 3 11 13h4v9h18v-9h4z"/><path d="M2 22h8M38 22h8"/></svg><span>Lost huts</span></button>';

  function rows() {
    const q = plain((ui.open.find ?? '').trim()), some = onHere().filter((h) => (ui.open.which !== 'told' || h.story.length) && (!q || plain(h.name).includes(q))).sort(inOrder);
    const cut = ui.open.more ? some : some.slice(0, FIRST);
    return `<ul>${cut.map((h) => row(h)).join('')}</ul>${some.length ? '' : '<p>None match.</p>'}${some.length > cut.length ? `<button class="alt" data-lostmore>Show all ${some.length}</button>` : ''}`;
  }
  function view() {
    const head = `<button class="back" data-back>Done</button><h2>Lost huts in ${esc(areaName(here()))}</h2>`;
    if (!list) { load(); return `${head}<p role="status">Loading the lost huts…</p>`; }
    const all = onHere(), told = all.filter((h) => h.story.length).length;
    if (!all.length) return `${head}<p>None found here yet.</p>`;
    return `${head}<p>${plural(all.length, 'hut')} gone or probably gone${told ? `, ${told === all.length ? 'each' : told} with a story` : ''}. ${look.lost ? 'Tap one here or on the map.' : 'Turn on Lost huts in Settings to see them on the map.'}</p>
      <p class="warned">Don't count on any of these for shelter.</p>
      <input type="search" id="l-find" placeholder="Find a lost hut" aria-label="Find a lost hut by name" value="${esc(ui.open.find ?? '')}">
      ${told && told < all.length ? `<div class="seg">${[['all', 'All'], ['told', 'With a story']].map(([k, t]) => `<button data-lostshow="${k}" aria-pressed="${(ui.open.which ?? 'all') === k}">${t}</button>`).join('')}</div>` : ''}
      <div id="lostlist">${rows()}</div>
      <p><small>Huts without a story were read off old maps by computer and are missing from today's map and hut list. Some may have been renamed or moved, or still stand as private huts. ${CREDIT}</small></p>`;
  }
  const CREDIT = 'Old maps: LINZ and its predecessors, <a href="https://creativecommons.org/licenses/by/3.0/nz/" target="_blank" rel="noopener">CC BY 3.0 NZ</a>, by way of <a href="https://mapspast.org.nz" target="_blank" rel="noopener">MapsPast</a>.';
  const PLACE = { listed: 'Placed from a published position.', mark: 'Placed on the hut\'s own mark on the old map, so within about 100 m.', map: 'Placed by its label on the old map, so the hut may have stood up to 500 m away.', rough: 'Placed from a description, so this is only roughly where it stood.' };
  function lostView(h) {
    const near = huts.map((x) => ({ x, m: distance(h.lat, h.lon, x.lat, x.lon) })).filter((o) => o.m < 12000).sort((a, b) => a.m - b.m).slice(0, 3);
    const next = (list ?? []).filter((x) => x !== h).map((x) => ({ x, m: distance(h.lat, h.lon, x.lat, x.lon) })).filter((o) => o.m < 8000).sort((a, b) => a.m - b.m).slice(0, 3);
    const after = h.now && huts.find((x) => x.id === h.now), facts = [h.built && ['Built', h.built], ending(h) && ['What happened', ending(h)], h.years.length && ['Old maps', onMaps(h)]].filter(Boolean);
    return `<button class="back" data-losts>All lost huts</button><h2>${esc(title(h))}</h2>
      <p class="warned">${after ? `This is the old hut, which is gone. Today's is ${esc(after.name)}.` : `This hut is ${ending(h) ? '' : 'probably '}gone. Don't count on any shelter here.`}</p>
      ${facts.length ? `<dl class="lostfacts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      ${look.then ? lostPictures(h.key, esc) : ''}
      ${h.story.map((p) => `<p>${esc(p)}</p>`).join('') || `<p>We have no story for this one. It is on the old map${h.years.length > 1 ? 's' : ''}, but not on today's map or in today's hut list. It may have been pulled down, renamed or moved, or still stand as a private hut.</p>`}
      ${after ? `<h3>What stands there now</h3><div class="mine"><button data-hut="${after.id}">${esc(after.name)}</button></div>` : ''}
      ${h.years.length ? `<button class="go" data-lostold>See it on the ${h.years.at(-1)} map</button>` : ''}
      <button class="alt" data-lostat>Show it on the map</button>
      ${near.length ? `<h3>Huts nearby today</h3><div class="mine">${near.map(({ x }) => `<button data-hut="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      ${next.length ? `<h3>Other lost huts near here</h3><ul>${next.map(({ x, m }) => row(x, `${far(m)} away`)).join('')}</ul>` : ''}
      ${h.sources.length ? `<p class="from">From ${h.sources.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`).join(', ')}.</p>` : ''}
      ${h.sources.some(([name]) => /^Tararua Tramping Club/.test(name)) ? '<p class="fine">With thanks to the Tararua Tramping Club, who let us draw on what they have published.</p>' : ''}
      ${h.sources.some(([name]) => /^Wellington Tramping/.test(name)) ? '<p class="fine">With thanks to the Wellington Tramping and Mountaineering Club for the use of its archive.</p>' : ''}
      <p><small>${h.lat.toFixed(4)}, ${h.lon.toFixed(4)}. ${PLACE[h.place]} ${h.years.length ? CREDIT : ''}</small></p>`;
  }
  /** For a hut's page: the ones it took over from, then the closest. */
  function atHut(x) {
    const near = look.lost && list ? list.map((h) => ({ h, m: distance(h.lat, h.lon, x.lat, x.lon) })).filter((o) => o.h.now === x.id || o.m < 3000).sort((a, b) => (b.h.now === x.id) - (a.h.now === x.id) || a.m - b.m).slice(0, 4) : [];
    return near.length ? `<h3>Lost huts near here</h3><ul>${near.map(({ h, m }) => row(h, h.now === x.id ? 'Before this hut' : `${far(m)} away`)).join('')}</ul>` : '';
  }
  /** The ones whose name matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.lost ? (list ?? []).filter((h) => h.name && plain(h.name).includes(q)).sort(inOrder).slice(0, 20) : [];
    return found.length ? `<li class="apart"><h3>Lost huts</h3></li>${found.map((h) => row(h, h.region ? esc(areaName(h.region)) : '')).join('')}` : '';
  }
  async function pick(h) {
    const from = ui.open?.losts ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.lost ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ lost: h, from }, 'huts');
    await goTo(h);
    if (ui.open?.lost === h) show('focus', h.lat, h.lon);
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.lost) { const h = list?.find((x) => x.key === d.lost); if (h) pick(h); }
    else if ('losts' in d) { const to = ui.open?.from ?? { losts: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (d.lostshow) { ui.open.which = d.lostshow; delete ui.open.more; redrawHere(); }
    else if ('lostmore' in d) { ui.open.more = true; redrawHere(); }
    else if ('lostat' in d) show('focus', ui.open.lost.lat, ui.open.lost.lon);
    else if ('lostold' in d) seeOld(ui.open.lost, ui.open.lost.years.at(-1));
    else return false;
    return true;
  }
  function input(el) {
    if (el.id !== 'l-find') return false;
    ui.open.find = el.value;
    document.getElementById('lostlist').innerHTML = rows();
    return true;
  }
  return { load, button, view, lostView, atHut, matching, pick, press, input, drawMarks };
}
