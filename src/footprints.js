// Tararua Footprints: the Tararua Tramping Club's route descriptions, in its own words, linked to the huts and tracks they cover.
// They are in public/footprints/tararua.json, fetched the first time they are needed and kept with the area for use without reception.
import { distance } from './geo.js';
import { decode } from './network.js';

const ICON = '<svg viewBox="0 0 48 24" class="prints" aria-hidden="true"><ellipse cx="8" cy="12" rx="3.2" ry="4.6"/><circle cx="8" cy="20" r="2.4"/><ellipse cx="20" cy="5" rx="3.2" ry="4.6"/><circle cx="20" cy="13" r="2.4"/><ellipse cx="32" cy="12" rx="3.2" ry="4.6"/><circle cx="32" cy="20" r="2.4"/><ellipse cx="43" cy="5" rx="3.2" ry="4.6"/><circle cx="43" cy="13" r="2.4"/></svg>';
const LICENCE = 'https://creativecommons.org/licenses/by-nc-nd/4.0/';
export const GRADES = { FG: ['Family Group', 'Well defined trails, so finding the way should not be hard. They can still be long.'], OT: ['Ordinary Tramper', 'Needs navigation and bushcraft skills. It can take care to stay on the route.'], BN: ['Bushcraft and Navigation', 'For fit people very experienced at finding their own way. Often no markers.'] };
const NEAR = 80, PART = 0.8; // a plan covers a route when this much of the route's line is within NEAR metres of the plan's

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const textOf = (w) => (typeof w === 'string' ? w : w[1]).replace(/\[\[[^|\]]*\||\]\]/g, '');
/** The routes with all the words typed, in the order of the book. The ones with them in the name come first. */
export function searchRoutes(routes, typed) {
  const want = plain(typed).split(/\s+/).filter(Boolean), has = (s) => { const all = plain(s); return want.every((w) => all.includes(w)); };
  const named = routes.filter((r) => has(`${r.no} ${r.name}`));
  return [...named, ...routes.filter((r) => !named.includes(r) && has(`${r.name} ${r.words.map(textOf).join(' ')}`))];
}
/** The routes whose line a plan follows for most of its length. path: the plan's points as [lat, lon], with null between legs that do not join. */
export function routesAlong(routes, path) {
  const cells = new Set(), size = 0.001, cell = (lat, lon) => `${Math.round(lat / size)},${Math.round(lon / size)}`, on = [];
  let last = null;
  for (const p of path) { // every 25 m or so along the way, in a grid of about 100 m, so that no two long lines are compared point by point
    const n = p && last ? Math.max(1, Math.ceil(distance(last[0], last[1], p[0], p[1]) / 25)) : 1;
    if (p) for (let i = 1; i <= n; i++) { const f = i / n, q = last ? [last[0] + (p[0] - last[0]) * f, last[1] + (p[1] - last[1]) * f] : p; cells.add(cell(...q)); on.push(q); }
    last = p;
  }
  const byCell = new Map();
  for (const q of on) { const k = cell(...q); if (!byCell.has(k)) byCell.set(k, []); byCell.get(k).push(q); }
  const close = ([lat, lon]) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (byCell.get(cell(lat + i * size, lon + j * size))?.some((q) => distance(lat, lon, q[0], q[1]) <= NEAR)) return true; return false; };
  return routes.filter((r) => {
    if (!r.line) return false;
    const points = decode(r.line);
    let all = 0, met = 0;
    for (let i = 1; i < points.length; i++) { const m = distance(...points[i - 1], ...points[i]); all += m; if (close(points[i])) met += m; }
    return all > 0 && met / all >= PART;
  });
}

/** planPath(plan) gives a plan's points for routesAlong(). */
export function createFootprints({ esc, when, plural, huts, ui, look, go, redraw, planPath }) {
  let book = null, asked = null, trouble = false;
  const hutOf = (id) => huts.find((h) => h.id === id), find = (id) => book?.routes.find((r) => r.id === id), chapterOf = (r) => book.chapters.find((c) => c.id === r.chapter);
  const load = () => (asked ??= fetch('/footprints/tararua.json').then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); })
    .then((b) => { book = b; trouble = false; }, () => { asked = null; trouble = true; }).then(redraw));
  const waiting = () => { const failed = trouble; trouble = false; if (!failed) load(); return `<p>${failed ? 'The guide is not on this device yet. Open this page again when you are online.' : 'Fetching the guide…'}</p>`; };
  const row = (r) => `<button class="groute" data-footprint="${esc(r.id)}">${ICON}<span><strong>${esc(r.name)}</strong><small>${[r.no && `Section ${esc(r.no)}`, ...r.grades.map((g) => GRADES[g][0]), !r.no && r.name !== chapterOf(r).name && esc(chapterOf(r).name)].filter(Boolean).join(', ') || 'Access and what is there'}</small></span></button>`;
  const credit = (url) => `<p class="fine">Words from <a href="${esc(url)}" target="_blank" rel="noopener">Tararua Footprints</a>, the Tararua Tramping Club's guide, given to the club by Merv Rodgers. Published by the club under <a href="${LICENCE}" target="_blank" rel="noopener">CC BY-NC-ND 4.0</a> and used here with its permission. With thanks to the club.</p>`;
  const folded = (list, title) => (list.length ? `<details><summary>${title}</summary>${list.map(row).join('')}</details>` : '');

  /** On a hut's page: the routes that go there, and then the ones that only speak of it. */
  function atHut(h) {
    if (!look.footprints || h.region !== 'tararua') return '';
    const top = '<section id="footprints"><h3>Tararua Footprints</h3>';
    if (!book) return `${top}${waiting()}</section>`;
    const on = book.routes.filter((r) => r.on.includes(h.id)), named = book.routes.filter((r) => r.huts.includes(h.id));
    if (!on.length && !named.length) return '';
    return `${top}<p>${on.length ? `${plural(on.length, 'route')} to or past this hut, described by the Tararua Tramping Club.` : 'The Tararua Tramping Club\'s guide has no route to this hut by name, but these mention it.'}</p>
      ${on.slice(0, 5).map(row).join('')}${folded(on.slice(5), `${on.length - 5} more to or past here`)}${on.length ? folded(named, `${named.length} more that mention${named.length === 1 ? 's' : ''} it`) : `${named.slice(0, 5).map(row).join('')}${folded(named.slice(5), `${named.length - 5} more`)}`}</section>`;
  }
  /** On a plan's page: the routes it follows. */
  function onPlan(p) {
    if (!look.footprints || p.region !== 'tararua') return '';
    if (!book) { if (!trouble) load(); return ''; }
    const on = routesAlong(book.routes, planPath(p));
    return on.length ? `<h3>Tararua Footprints on the way</h3><p>The Tararua Tramping Club's descriptions. Check which way round each one goes.</p>${on.slice(0, 5).map(row).join('')}${folded(on.slice(5), `${on.length - 5} more`)}` : '';
  }
  const button = (region) => (look.footprints && region === 'tararua' ? `<button class="lines" data-footprints>${ICON}<span>Tararua Footprints<small>The Tararua Tramping Club's route guide</small></span></button>` : '');
  function rows() {
    const typed = (ui.foot ?? '').trim();
    if (typed) { const found = searchRoutes(book.routes, typed); return found.map(row).join('') || '<p>No routes match.</p>'; }
    return book.chapters.map((c) => { const l = book.routes.filter((r) => r.chapter === c.id); return `<details class="footchapter"><summary>${esc(c.name)} (${l.length})</summary>${l.map(row).join('')}</details>`; }).join('');
  }
  function page() {
    return `<button class="back" data-back>Done</button><h2>Tararua Footprints</h2><p>Routes all over the Tararuas, in the words of the Tararua Tramping Club.</p>
      ${book ? `<input type="search" id="footfind" placeholder="Find a route, hut or stream" aria-label="Find a route, hut or stream" value="${esc(ui.foot ?? '')}"><div id="footlist">${rows()}</div>${credit(book.url)}` : waiting()}`;
  }
  /** The guide's words, with its links to its own routes and to other sites. */
  const linked = (s) => s.split(/(\[\[[^|\]]*\|[^\]]*\]\])/).map((x) => {
    const m = /^\[\[([^|]*)\|([^\]]*)\]\]$/.exec(x);
    if (!m) return esc(x);
    return m[1].startsWith('http') ? `<a href="${esc(m[1])}" target="_blank" rel="noopener">${esc(m[2])}</a>` : `<button class="link inline" data-footprint="${esc(m[1])}">${esc(m[2])}</button>`;
  }).join('');
  function words(list) {
    let out = '', open = false;
    for (const w of list) {
      const [kind, text] = typeof w === 'string' ? ['p', w] : w;
      if (open !== (kind === 'li')) { out += open ? '</ul>' : '<ul>'; open = !open; }
      out += { p: `<p>${linked(text)}</p>`, note: `<p class="aside">${linked(text)}</p>`, li: `<li>${linked(text)}</li>`, h: `<h4>${linked(text)}</h4>` }[kind] ?? `<p>${linked(text)}</p>`;
    }
    return out + (open ? '</ul>' : '');
  }
  function view(id) {
    const top = '<button class="back" data-footprints>All of Tararua Footprints</button>';
    if (!book) return `${top}<h2>Tararua Footprints</h2>${waiting()}`;
    const r = find(id);
    if (!r) return `${top}<p>This route is not on the site any more.</p>`;
    const c = chapterOf(r), hutList = (ids) => ids.map(hutOf).filter(Boolean).map((h) => `<button class="link" data-hut="${esc(h.id)}">${esc(h.name)}</button>`).join(' ');
    return `${top}<h2>${esc(r.name)}</h2><p>${[c.name !== r.name && esc(c.name), r.no && `section ${esc(r.no)}`, r.revised && `last revised ${esc(r.revised)}`].filter(Boolean).join(', ').replace(/^./, (x) => x.toUpperCase())}</p>
      ${r.grades.map((g) => `<p><b>${GRADES[g][0]}.</b> ${GRADES[g][1]}</p>`).join('')}
      <p class="access"><b>Check for changes before you go.</b> Slips, closures and access can be newer than these words. ${r.revised ? '' : 'The club gives no date for them. '}Copied from the club's site on ${when(book.read)}.</p>
      ${r.line ? '<button class="alt" data-footshow>Show it on the map</button><p class="fine">The club did not draw this line. It is worked out from the mapped tracks, and may leave out part of the route or a choice of ways.</p>' : r.no ? '<p class="fine">There is no line on the map for this one: the mapped tracks do not go all the way, or part of them is closed.</p>' : ''}
      <div class="grnotes footwords">${words(r.words)}</div>
      <p class="fine">TL and TR are the true left and true right of a river, as you face downstream. L and R are left and right as you face. A number like .745 is a height on the map, and «» marks a choice of ways.</p>
      ${r.on.length ? `<h3>Huts on this route</h3><p>${hutList(r.on)}</p>` : ''}${r.huts.length ? `<h3>${r.on.length ? 'Also mentioned' : 'Huts mentioned'}</h3><p>${hutList(r.huts)}</p>` : ''}
      ${credit(r.url)}`;
  }
  /** The open route's line on the map, as [[lat, lon]], or none. */
  const line = (id) => { const r = find(id); return r?.line ? decode(r.line) : []; };
  function press(b) {
    const d = b.dataset;
    if ('footprints' in d) go({ footprints: true }, 'plan'); else if (d.footprint) go({ footprint: d.footprint }, 'plan'); else return false;
    return true;
  }
  return { atHut, onPlan, button, page, view, line, press, rows };
}
