// Ghosts and strange tales: haunted huts, birds that should be gone, beasts nobody can find, and other mysteries, pinned where they are said to have happened.
// The list is src/data/strange.json, kept by hand. It comes with the site, so it can be read in a hut with no reception.
import { distance, onMap } from './geo.js';
import { plain } from './names.js';
import { tale } from './look/tales.js';

export const KINDS = [['ghost', 'Ghosts', 'Ghost story'], ['bird', 'Lost birds', 'Lost bird'], ['beast', 'Strange beasts', 'Strange beast'], ['odd', 'Mysteries', 'Mystery']];
const ORDER = KINDS.map(([k]) => k), ONE = Object.fromEntries(KINDS.map(([k, , one]) => [k, one]));
export const unpack = (s) => ({ ...s, id: `strange/${s.id}`, key: s.id, strange: true });
/** By kind, in the order of KINDS, and as listed within each. */
export const inOrder = (list) => ORDER.flatMap((k) => list.filter((s) => s.kind === k));
/** The tale to read after this one: the next on the list, and round to the first again. */
export const after = (list, s) => { const all = inOrder(list); return all[(all.indexOf(s) + 1) % all.length]; };
const GLYPH = {
  ghost: '<path class="h" d="M7.2 18V10.800a4.8 4.8 0 0 1 9.6 0V18l-1.6-1.400L13.6 18 12 16.6 10.4 18l-1.6-1.400z"/><circle class="e" cx="10.3" cy="10.8" r="1"/><circle class="e" cx="13.7" cy="10.8" r="1"/>',
  bird: '<path class="h" d="M10 18.500l.8-3.700q-4-.6-4.3-3.7 0-3 3.4-3.7 2-.3 3.5.6 1.3-.1 1.1-2.3-.1-1.9 1.5-1.9 1.2 0 1.5 1l1.7.9-1.9.3q-.5.3-.3 1.7.3 4-2.2 5.900l-.9.7.7 4.200z"/>',
  beast: '<path class="h" d="M12 11.500c2.4 0 4.3 2.5 4.3 4.3 0 1.3-.9 1.9-2 1.9-.9 0-1.5-.4-2.3-.4s-1.4.4-2.3.4c-1.1 0-2-.6-2-1.9 0-1.8 1.9-4.3 4.3-4.300z"/><ellipse class="h" cx="6.7" cy="11.3" rx="1.3" ry="1.8"/><ellipse class="h" cx="10" cy="8" rx="1.4" ry="2"/><ellipse class="h" cx="14" cy="8" rx="1.4" ry="2"/><ellipse class="h" cx="17.3" cy="11.3" rx="1.3" ry="1.8"/>',
  odd: '<path class="q" d="M9.3 9.600a2.8 2.8 0 1 1 4.2 2.400c-1 .6-1.5 1.1-1.5 2.2"/><circle class="h" cx="12" cy="17.2" r="1.2"/>',
};
/** The sign on both maps and in lists. */
export const strangeSign = (s) => `<svg viewBox="0 0 24 24" class="strangesign" aria-hidden="true"><circle class="b" cx="12" cy="12" r="10.4"/>${GLYPH[s.kind]}</svg>`;
export const told = (s) => `${s.name}, ${ONE[s.kind].toLowerCase()}`;

export function createStrange({ esc, plural, huts, ui, look, here, areaName, go, goTo, redraw, redrawHere, show }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/strange.json').then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.stranges || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setStrange', look.strange && list ? list : []); }
  const far = (m) => (m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1)} km`);
  const row = (s, more = '') => `<li class="hut strange"><button class="row" data-strange="${s.key}">${strangeSign(s)}<span><strong>${esc(s.name)}</strong><small>${[more, esc(s.when)].filter(Boolean).join(' · ')}</small></span></button></li>`;
  const button = () => '<button class="lines" data-stranges><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V10.500a7 7 0 0 1 14 0V21l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2zM9.5 10v1M14.5 10v1"/></svg><span>Strange tales</span></button>';

  function view() {
    const head = '<button class="back" data-back>Done</button><h2>Ghosts and strange tales</h2>';
    if (!list) { load(); return `${head}<p role="status">Loading the tales…</p>`; }
    const which = ui.open.which ?? 'all', some = inOrder(list).filter((s) => which === 'all' || s.kind === which), near = some.filter((s) => onMap(here(), s.lat, s.lon)), rest = some.filter((s) => !near.includes(s));
    const groups = KINDS.map(([k, title]) => [title, rest.filter((s) => s.kind === k)]).filter(([, l]) => l.length);
    return `${head}<div class="talepic">${tale('figure')}</div><p>${plural(list.length, 'tale')} from around the country, for reading aloud when the fire is low. Each one ends with what it may really have been.</p>
      <button class="go" data-strangeany>Tell me one</button>
      <div class="seg wrap">${[['all', 'All'], ...KINDS].map(([k, t]) => `<button data-strangeshow="${k}" aria-pressed="${which === k}">${t}</button>`).join('')}</div>
      ${near.length ? `<h3>In ${esc(areaName(here()))}</h3><ul>${near.map((s) => row(s)).join('')}</ul>` : ''}
      ${groups.map(([title, l]) => `<h3>${title}${near.length ? ' elsewhere' : ''}</h3><ul>${l.map((s) => row(s, s.region ? esc(areaName(s.region)) : '')).join('')}</ul>`).join('')}
      ${look.strange ? '' : '<p>Turn on Strange tales in Layers to see them on the map.</p>'}`;
  }
  const PLACE = { spot: 'The pin is at the place itself.', near: 'The pin is close to the place.', rough: 'The pin is only roughly where it is said to have happened.' };
  function taleView(s) {
    const near = huts.map((x) => ({ x, m: distance(s.lat, s.lon, x.lat, x.lon) })).filter((o) => o.m < 12000).sort((a, b) => a.m - b.m).slice(0, 3), next = after(list, s);
    return `<button class="back" data-stranges>All the tales</button>
      <article class="taletext"><div class="talepic">${tale(s.art)}</div><p class="talekind">${ONE[s.kind]} · ${esc(s.when)}</p><h2>${esc(s.name)}</h2><p class="taleline">${esc(s.line)}</p>
      ${s.story.map((p) => `<p>${esc(p)}</p>`).join('')}
      <details><summary>What was it really?</summary><p>${esc(s.maybe)}</p></details></article>
      <button class="go" data-strange="${next.key}">Next: ${esc(next.name)}</button>
      <button class="alt" data-strangeat>Show it on the map</button>
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ x }) => `<button data-hut="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      <p class="from">Told in our own words from ${s.sources.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`).join(', ')}.</p>
      <p><small>${PLACE[s.place]}</small></p>`;
  }
  /** For a hut's page: tales from the hut itself or close by. */
  function atHut(x) {
    const near = look.strange && list ? list.map((s) => ({ s, m: distance(s.lat, s.lon, x.lat, x.lon) })).filter((o) => o.m < 5000).sort((a, b) => a.m - b.m).slice(0, 3) : [];
    return near.length ? `<h3>Strange tales near here</h3><ul>${near.map(({ s, m }) => row(s, m < 100 ? 'At this hut' : `${s.place === 'rough' ? 'about ' : ''}${far(m)} away`)).join('')}</ul>` : '';
  }
  /** The ones whose name matches what was typed in the hut search, already in plain letters. */
  function matching(q) {
    const found = look.strange ? (list ?? []).filter((s) => plain(s.name).includes(q)) : [];
    return found.length ? `<li class="apart"><h3>Strange tales</h3></li>${found.map((s) => row(s, s.region ? esc(areaName(s.region)) : '')).join('')}` : '';
  }
  async function pick(s) {
    const from = ui.open?.stranges ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.strange ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ strange: s, from }, 'explore');
    document.getElementById('body').scrollTop = 0;
    await goTo(s);
    if (ui.open?.strange === s) show('focus', s.lat, s.lon);
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.strange) { const s = list?.find((x) => x.key === d.strange); if (s) pick(s); }
    else if ('stranges' in d) { const to = ui.open?.from ?? { stranges: true }; go(to, 'explore'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if ('strangeany' in d) { const some = list.filter((s) => (ui.open.which ?? 'all') === 'all' || s.kind === ui.open.which); pick(some[Math.floor(Math.random() * some.length)]); }
    else if (d.strangeshow) { ui.open.which = d.strangeshow; redrawHere(); }
    else if ('strangeat' in d) show('focus', ui.open.strange.lat, ui.open.strange.lon);
    else return false;
    return true;
  }
  return { load, button, view, taleView, atHut, matching, pick, press, drawMarks };
}
