// Trout: rivers and lakes near huts that DOC or Fish & Game say hold trout, and where to find the rules.
// The list is src/data/trout.json, made by scripts/trout.py. It comes with the site, so it works with no reception; the rules themselves need a connection.
import { distance, onMap } from './geo.js';
import { plain } from './names.js';

const RULES = 'https://www.fishandgame.org.nz/freshwater-fishing-in-new-zealand/fishing-licences-and-regulations/fishing-regulations/';
const CLEAN_GEAR = 'https://www.doc.govt.nz/parks-and-recreation/places-to-go/fiordland/places/fiordland-national-park/know-before-you-go/prevent-the-spread-of-freshwater-pests/';
const TAUPO = 'https://www.doc.govt.nz/parks-and-recreation/places-to-go/central-north-island/places/taupo-trout-fishery/other-pages/licences/';
const out = (url, words) => `<a href="${url}" target="_blank" rel="noopener">${words}</a>`;

export const unpack = (t) => ({ ...t, id: `trout/${t.id}`, key: t.id, trout: true, extra: t.extra ? t.extra.split(' ') : [] });
/** What is known to swim there. Only what the source says: many say trout and no more. */
export const kinds = (t) => ({ br: 'Brown and rainbow trout', b: 'Brown trout', r: 'Rainbow trout' })[t.fish] ?? 'Trout';
export const inOrder = (a, b) => a.name.localeCompare(b.name, 'en-NZ');
/** What is needed on top of an ordinary licence, a sentence or two for each. */
export const EXTRA = {
  designated: 'It was on Fish & Game\'s list of designated waters for 2026/27. Those need a Designated Waters Licence as well as a whole-season licence.',
  controlled: 'It was a controlled fishery for part of the 2026/27 season. In that part you also need a controlled-period licence, for set days.',
  fiordland: `Much of Fiordland needs a Clean Gear Certificate, got no more than 48 hours before you fish. ${out(CLEAN_GEAR, 'DOC says where')}.`,
};
/** The sign on both maps and in lists. */
export const troutSign = () => '<svg viewBox="0 0 24 24" class="fallsign trout" aria-hidden="true"><rect class="b" x="1.8" y="1.8" width="20.4" height="20.4" rx="5"/><path class="h" d="M4.6 12c2.2-3.3 5-4.6 7.6-4.6 2.3 0 4 1.2 5.3 2.9l2.6-2.4v8.2l-2.6-2.4c-1.3 1.7-3 2.9-5.3 2.9-2.6 0-5.4-1.3-7.6-4.6z"/><circle class="e" cx="8.6" cy="11.2" r="1.1"/></svg>';

export function createTrout({ esc, plural, huts, ui, look, here, areaName, go, goTo, redraw, redrawHere, show }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/trout.json', { with: { type: 'json' } }).then((d) => { list = d.default.map(unpack).sort(inOrder); drawMarks(); if (ui.open?.trouts || ui.open?.hut || ui.open?.plan) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setTrout', look.trout && list ? list : []); }
  const hutsBy = (t) => t.huts.map((id) => huts.find((h) => h.id === id)).filter(Boolean);
  const row = (t, more = '') => `<li class="hut lost"><button class="row" data-trout="${t.key}">${troutSign()}<span><strong>${esc(t.name)}</strong><small>${[more, kinds(t), t.extra.some((x) => x !== 'fiordland') ? 'extra licence' : ''].filter(Boolean).join(' · ')}</small></span></button></li>`;
  const onHere = () => (list ?? []).filter((t) => onMap(here(), t.lat, t.lon));
  const button = () => '<button class="lines" data-trouts><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M7 11c5-7 11-8 16-7 5 1 8 4 10 6l7-5v12l-7-5c-2 2-5 5-10 6-5 1-11 0-16-7zM14 9.6v.2M3 22q4-2 8 0t8 0 8 0 8 0 8 0"/></svg><span>Trout near huts</span></button>';

  const LICENCE = `Everyone who fishes needs a licence, and the open dates, bag limits and gear allowed differ from river to river and change each year.`;
  const CREDIT = `From the Department of Conservation, ${out('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}, and what Fish &amp; Game publish, in our words. Read December 2026.`;
  function rows() {
    const q = plain((ui.open.find ?? '').trim()), all = ui.open.all, some = (all ? list : onHere()).filter((t) => !q || plain(t.name).includes(q) || hutsBy(t).some((h) => plain(h.name).includes(q)));
    return some.length ? `<ul>${some.map((t) => row(t, all ? esc(areaName(t.region)) : '')).join('')}</ul>` : '<p>None match.</p>';
  }
  function view() {
    const all = ui.open.all, head = `<button class="back" data-back>Done</button><h2>Trout near huts ${all ? 'in New Zealand' : `in ${esc(areaName(here()))}`}</h2>`;
    if (!list) { load(); return `${head}<p role="status">Loading the list…</p>`; }
    const some = all ? list : onHere(), wide = `<button class="alt" data-troutwide>${all ? 'Only this area' : 'All of New Zealand'}</button>`;
    const rules = `<p class="access"><b>Check the rules first.</b> ${LICENCE} ${out(RULES, 'Current rules from Fish &amp; Game')}. Rivers that run into Lake Taupō have ${out(TAUPO, 'their own licence from DOC')}.</p>`;
    if (!some.length) return `${head}<p>We found nothing published about trout near the huts here. That doesn't mean there are none.</p>${wide}${rules}`;
    return `${head}<p>${plural(some.length, 'place')} worth carrying a rod to. ${look.trout ? 'Tap one here or on the map.' : 'Turn on Trout near huts in Settings to see them on the map.'}</p>${rules}
      <input type="search" id="tr-find" placeholder="Find a river or hut" aria-label="Find trout water by its name or a hut's" value="${esc(ui.open.find ?? '')}">
      <div id="troutlist">${rows()}</div>${wide}
      <p><small>Only water that DOC or Fish &amp; Game mention is here, so many good rivers are missing. ${CREDIT}</small></p>`;
  }
  function troutView(t) {
    const near = hutsBy(t), next = (list ?? []).filter((x) => x !== t).map((x) => ({ x, m: distance(t.lat, t.lon, x.lat, x.lon) })).filter((o) => o.m < 25000).sort((a, b) => a.m - b.m).slice(0, 3);
    return `<button class="back" data-trouts>All trout water</button><h2>${esc(t.name)}</h2>
      <p><strong>${kinds(t)}.</strong> ${esc(t.about)}</p>
      <h3>Before you fish</h3>
      <p class="access"><b>Check the rules while you have reception.</b> ${LICENCE} This is in Fish &amp; Game's ${esc(t.rules)} region. ${out(RULES, 'Current rules and licences')}.</p>
      ${t.extra.map((x) => `<p class="access">${EXTRA[x]}</p>`).join('')}
      <p>Clean and dry your gear between rivers so that you don't spread didymo and other pests. Felt-soled boots and waders are banned. Stay out of the river when it is high or rising.</p>
      ${near.length ? `<h3>${near.length > 1 ? 'Huts' : 'Hut'} to fish from</h3><div class="mine">${near.map((h) => `<button data-hut="${h.id}">${esc(h.name)}</button>`).join('')}</div>` : ''}
      <button class="alt" data-troutat>Show it on the map</button>
      <p><small>The sign marks the water near ${near[0] ? esc(near[0].name) : 'the hut'}, not a particular pool.</small></p>
      ${next.length ? `<h3>More trout water near here</h3><ul>${next.map(({ x, m }) => row(x, `${Math.max(1, Math.round(m / 1000))} km away`)).join('')}</ul>` : ''}
      <p class="from">From ${t.sources.map(([name, url]) => out(esc(url), esc(name))).join('; ')}.</p>
      <p><small>${CREDIT}</small></p>`;
  }
  const by = (id) => (look.trout && list ? list.filter((t) => t.huts.includes(id)) : []);
  /** For a hut's page: the water to fish from it. */
  function atHut(h) {
    const near = by(h.id);
    return near.length ? `<h3>Trout near here</h3><ul>${near.map((t) => row(t)).join('')}</ul>` : '';
  }
  /** For a plan's page: the water beside the huts it stops at. */
  function onPlan(legs) {
    const met = new Set(legs.flatMap((l) => [l.from, l.to]).flatMap((s) => by(s?.id)));
    return met.size ? `<h3>Worth carrying a rod</h3><p>There are trout near huts on this trip. You need a licence, and some water is closed for part of the year.</p><ul>${[...met].map((t) => row(t)).join('')}</ul>` : '';
  }
  /** The ones whose name matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.trout ? (list ?? []).filter((t) => plain(t.name).includes(q)).slice(0, 20) : [];
    return found.length ? `<li class="apart"><h3>Trout near huts</h3></li>${found.map((t) => row(t, esc(areaName(t.region)))).join('')}` : '';
  }
  async function pick(t) {
    const from = ui.open?.trouts ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.water ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ water: t, from }, 'huts');
    await goTo(t);
    if (ui.open?.water === t) show('focus', t.lat, t.lon);
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.trout) { const t = list?.find((x) => x.key === d.trout); if (t) pick(t); }
    else if ('trouts' in d) { const to = ui.open?.from ?? { trouts: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if ('troutwide' in d) { ui.open.all = !ui.open.all; redrawHere(); }
    else if ('troutat' in d) show('focus', ui.open.water.lat, ui.open.water.lon);
    else return false;
    return true;
  }
  function input(el) {
    if (el.id !== 'tr-find') return false;
    ui.open.find = el.value;
    document.getElementById('troutlist').innerHTML = rows();
    return true;
  }
  return { load, button, view, troutView, atHut, onPlan, matching, pick, press, input, drawMarks };
}
