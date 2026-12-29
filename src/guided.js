// The guided routes pages, and what a plan says about the routes it follows. The rules are in routes.js.
import given from './data/guided.json' with { type: 'json' };
import pages from './data/guidepages.json' with { type: 'json' };
import { state, newId } from './store.js';
import { distance, regionOf } from './geo.js';
import { ownPieces } from './careful.js';
import { timedBy } from './guidetimes.js';
import { WAYS, against, cleanRoute, facing, pointed, routeFrom, routesOn, sections, setNotes, turnRound, wholeWay } from './routes.js';

const ARROW = '<svg viewBox="0 0 48 24" class="way-arrow" aria-hidden="true"><path d="M3 12h38M33 5l8 7-8 7"/></svg>', BOTH = '<svg viewBox="0 0 48 24" class="way-arrow" aria-hidden="true"><path d="M7 12h34M34 5l7 7-7 7M14 5l-7 7 7 7"/></svg>';
const PLAIN = '<svg viewBox="0 0 48 24" class="way-arrow" aria-hidden="true"><path d="M5 12h38"/></svg>';
const sign = (r) => (r.way === 'either' ? BOTH : pointed(r) ? ARROW : PLAIN);
const ICON = '<svg viewBox="0 0 48 24" aria-hidden="true"><path d="M3 20c8 0 6-9 14-9s6 6 13 5 5-10 11-10M36 2l5 4-5 5"/></svg>';

/** near(region) gives the places plans know in an area. changed() is called when a route has come, gone or been altered. */
export function createGuided({ esc, plural, metres, hrs, pace, near, ui, keep, go, toast, changed, way }) {
  const made = new Map(); // id -> [what it was made from, the route the way the guide goes]
  const built = given.map(cleanRoute).filter(Boolean);
  /** The routes that come with the site, unless someone has changed one, and then their own. */
  function all() {
    const mine = new Set(state.guides.map((r) => r.id));
    return [...built.filter((r) => !mine.has(r.id)), ...state.guides].map((r) => {
      const mark = JSON.stringify({ ...r, points: r.points.length });
      if (made.get(r.id)?.[0] !== mark) made.set(r.id, [mark, facing(r)]);
      return made.get(r.id)[1];
    });
  }
  const list = (region) => all().filter((r) => r.region === region), find = (id) => all().find((r) => r.id === id);
  /** A route with the figures a plan gives it, when it is on a track the map had already: those follow the track, not the route's own line. */
  function planned(r) {
    const { mapped, there, back } = (!r.notes && way(r)) || {};
    if (!there || !back || Math.abs(there.km - r.km) >= Math.max(0.5, r.km * 0.25)) return r;
    const timed = [...new Set([...there.timed, ...back.timed])];
    if (mapped) return { ...r, tall: true, km: there.km, up: there.up, down: there.down, hours: there.hours, back: back.hours, timed };
    return { ...r, hours: there.timed.length ? there.hours : r.hours, back: back.timed.length ? back.hours : r.back, timed };
  }
  /** The starts and finishes that are not at a place the site has already, so that plans can use them. known: places in the area. */
  function places(region, known) {
    const out = [];
    for (const r of list(region)) for (const [p, name, end] of [[r.points[0], r.from, 'start'], [r.points.at(-1), r.to, 'finish']]) {
      if ([...known, ...out].some((q) => distance(p[0], p[1], q.lat, q.lon) < 150)) continue;
      const taken = (n) => [...known, ...out].some((q) => q.name.toLowerCase() === n.toLowerCase());
      let as = name || r.name;
      for (let n = 1; taken(as); n++) as = `${name || r.name}, ${r.name} ${end}${n > 1 ? ` ${n}` : ''}`;
      out.push({ id: `${r.id}/${end}`, name: as, region, lat: p[0], lon: p[1] });
    }
    return out;
  }
  /** The names a plan knows the two ends by. */
  function endNames(r) {
    const known = near(r.region), at = (p) => known.reduce((a, q) => { const m = distance(p[0], p[1], q.lat, q.lon); return m < a.m ? { m, q } : a; }, { m: 200 }).q?.name;
    return [at(r.points[0]) ?? r.from, at(r.points.at(-1)) ?? r.to];
  }
  const time = (h) => hrs(Math.max(0.25, Math.round(h * (pace() ?? 1) * 4) / 4));
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${esc(text)}</a>`;
  /** Route Guides has a page for each stretch, but a file names only one of them. So a section has its page only where it was matched to one (guidepages.json), and none otherwise. */
  const guidePage = (r) => {
    const on = pages[r.id]?.map(([n, title]) => link(`https://www.routeguides.co.nz/routes/${n}`, title)) ?? (r.src && !r.set ? [link(r.src, r.name)] : []);
    return on.length ? `<p>On NZ Route Guides: ${on.join(', then ')}. ${on.length > 1 ? 'Those links need' : 'That link needs'} reception.</p>` : '';
  };
  const row = (one) => { const r = planned(one); return `<button class="groute" data-groute="${r.id}">${sign(r)}<span><strong>${esc(r.name)}</strong><small>${r.km.toFixed(1)} km, about ${time(r.hours)}. ${r.way ? `<b>${WAYS[r.way][0]}</b>` : 'Direction not said'}</small></span></button>`; };
  const button = (region) => `<button class="lines" data-groutes>${ICON}<span>Guided routes<small>${list(region).length ? `${list(region).length} here, with which way to go` : 'Add one from NZ Route Guides'}</small></span></button>`;
  /** Sections that came in one file, under its name. */
  function together(set, routes) {
    const open = routes.filter((r) => !r.way && !r.notes).length;
    return `<h3>${esc(set)}</h3><p><small>${plural(routes.length, 'section')} that meet, each with its own direction. ${open ? `Nobody has said for ${open} of them.` : ''}</small></p><button class="alt" data-grset-show="${esc(set)}">Show them on the map</button>
      ${routes.map(row).join('')}${open ? `<button class="link" data-grall="${esc(set)}">The other ${open} are fine either way</button>` : ''}`;
  }
  function page() {
    const mine = list(ui.region), sets = [...new Set(mine.map((r) => r.set).filter(Boolean))], here = mine, away = all().length - here.length;
    return `<button class="back" data-back>Done</button><h2>Guided routes</h2><p>Routes someone has written up. Arrows on both maps show which way to go, once the guide or you have said.</p>
      ${ui.msg}${here.filter((r) => !r.set).map(row).join('') || (here.length ? '' : '<p>None in this area yet.</p>')}${sets.map((s) => together(s, here.filter((r) => r.set === s))).join('')}
      ${away ? `<p><small>${plural(away, 'more route')} in other areas.</small></p>` : ''}
      <h3>Add a route</h3><input type="file" id="groutefile" multiple accept=".gpx,.zip" class="sr"><label class="filebtn" for="groutefile"><b>Choose GPX files</b></label>
      <ol><li>On a route's page at <a href="https://www.routeguides.co.nz" target="_blank" rel="noopener">NZ Route Guides</a>, press Download GPX and add the file here.</li><li>Copy the words from the same page and paste them on the route's page here.</li><li>Say which way round it should be walked. A file with tracks that branch comes in as sections, one for each stretch between junctions.</li></ol>
      <p><small>A GPX file does not say whether a route is safe the other way, so this site never guesses.</small></p>`;
  }
  function view(id) {
    const known = find(id), r = known && planned(known), top = '<button class="back" data-groutes>All guided routes</button>';
    if (!r) return `${top}<p>This route is not on the site any more.</p>`;
    const own = state.guides.some((x) => x.id === id), ours = built.some((x) => x.id === id), [from, to] = [r.from, r.to].map(esc);
    return `${top}<h2>${esc(r.name)}</h2>${ui.msg}
      <div class="figs"><div><b>${r.km.toFixed(1)} km</b><span>long</span></div><div><b>${r.tall ? metres(r.up) : '–'}</b><span>up</span></div><div><b>${r.tall ? metres(r.down) : '–'}</b><span>down</span></div></div>
      <div class="grway"><span>${from}</span>${sign(r)}<span>${to}</span></div>
      <p><b>${WAYS[r.way][0]}${r.way ? '.' : ': one way or either?'}</b> ${WAYS[r.way][r.way || r.notes ? 1 : 2]}${r.why ? ` ${esc(r.why)}` : ''}</p>
      ${guidePage(r)}
      <p>About ${time(r.hours)} this way, and ${time(r.back)} the other way${r.way === 'one' ? ' if you had to turn back' : ''}.${timedBy(r) ? ` It is rough or steep going, so these hours use ${timedBy(r)}.` : ''}</p>
      ${r.rough ? `<p class="access"><b>The line is approximate.</b> ${/drawn on (?:a |the )?map/i.test(r.notes) ? 'It was drawn on a map, not recorded on the ground' : 'Its points are far apart, so it cuts corners'}, so don\'t follow it to the metre.</p>` : ''}
      <button class="go" data-grplan="${r.id}">Plan this route</button><button class="alt" data-grshow="${r.id}">Show it on the map</button>
      ${r.notes ? `<h3>The guide</h3><div class="grnotes">${r.notes.split(/\n\s*\n/).map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('')}</div>` : ''}
      ${r.set ? `<h3>Meets</h3>${list(r.region).filter((x) => x.set === r.set && x !== r && [r.points[0], r.points.at(-1)].some((p) => [x.points[0], x.points.at(-1)].some((q) => distance(p[0], p[1], q[0], q[1]) < 60))).map(row).join('') || '<p>No other section.</p>'}` : ''}
      ${r.src ? `<p><small>Line${r.notes ? ' and words' : ''}: ${r.by ? `${esc(r.by)}, ` : ''}${link('https://www.routeguides.co.nz', 'NZ Route Guides')}, used with permission.</small></p>` : ''}
      <h3>Which way round?</h3><div class="seg four" role="group" aria-label="Which way round">${Object.entries(WAYS).map(([k, [name]]) => `<button data-grset="${k || 'none'}" aria-pressed="${r.way === k}">${name}</button>`).join('')}</div>
      ${r.way === 'one' || r.way === 'better' ? `<label for="gr-why">Why?</label><input id="gr-why" data-grfield="why" value="${esc(r.why)}" placeholder="Steep scree, easier to climb than to go down" maxlength="1000">` : ''}
      <button class="alt" data-grturn>Swap the start and finish</button>
      <details class="gredit"><summary>${r.notes ? 'Change the name or words' : 'Add the guide\'s words'}</summary>
        <label for="gr-notes">The guide's words</label><textarea id="gr-notes" data-grfield="notes" placeholder="Paste the description from the route's page">${esc(r.notes)}</textarea><p><small>If they go the other way from the file, the route is turned round to match.</small></p>
        <label for="gr-name">Name</label><input id="gr-name" data-grfield="name" value="${esc(r.name)}" maxlength="200"><label for="gr-from">Start</label><input id="gr-from" data-grfield="from" value="${from}" maxlength="100"><label for="gr-to">Finish</label><input id="gr-to" data-grfield="to" value="${to}" maxlength="100"></details>
      ${own ? `<button class="link danger" data-grdel>${ours ? 'Undo my changes to this route' : 'Delete this route'}</button>` : ''}`;
  }
  /** The route on its own page, as it is kept. One that comes with the site is copied into the record the first time it is changed. */
  function mine(id) {
    let r = state.guides.find((x) => x.id === id);
    if (!r) { r = structuredClone(built.find((x) => x.id === id)); state.guides.push(r); }
    return r;
  }
  const again = (say = '') => { keep(); changed(); ui.msg = say && `<div class="msg" role="status"><p>${say}</p></div>`; };
  function edit(id, field, value) {
    const r = mine(id);
    if (field === 'notes') { const turned = setNotes(r, value.trim()); return again(turned ? 'Those words go the other way from the file, so the route now starts where they do.' : ''); }
    r[field] = value.trim();
    again();
  }
  /** Adds routes from files that have been read. Returns the last one added. */
  function add(recs, notes) {
    let last = null;
    const before = all(), told = new Set();
    for (const rec of recs) {
      const had = rec.src && before.find((r) => r.src === rec.src);
      if (had) { if (!told.has(rec.src)) notes.push(`${rec.set || rec.name}: already here${had.set ? '' : `, as ${had.name}`}.`); told.add(rec.src); last = had; continue; }
      const region = regionOf(rec.points), r = region && routeFrom(rec, `gr-${newId()}`, region);
      if (!r) { notes.push(`${rec.name}: this route is not near any of the areas on this site.`); continue; }
      state.guides.push(r); last = r;
    }
    if (last) again();
    return last && find(last.id);
  }
  /** Handles the buttons of these pages. Returns whether it was one. */
  function press(d, show) {
    const id = ui.open?.groute;
    if ('groutes' in d) go({ groutes: true }, 'plan');
    else if (d.groute) show(find(d.groute));
    else if (d.grsetShow) show(list(ui.region).filter((r) => r.set === d.grsetShow), true);
    else if (d.grall) { for (const r of list(ui.region)) if (r.set === d.grall && !r.way && !r.notes) mine(r.id).way = 'either'; again(); return 'way'; }
    else if (d.grshow) show(find(d.grshow), true);
    else if (d.grset) { mine(id).way = d.grset === 'none' ? '' : d.grset; again(); return 'way'; }
    else if ('grturn' in d) {
      const r = mine(id);
      r.hours = 0; turnRound(r); again(r.notes ? 'Turned round. The guide\'s words still go the way they were written, so check them against the arrows.' : ''); return 'turn';
    } else if ('grdel' in d) {
      const ours = built.some((r) => r.id === id);
      if (!confirm(ours ? 'Put this route back as it came?' : 'Delete this route? Plans that use it will lose its line.')) return true;
      state.guides.splice(state.guides.findIndex((r) => r.id === id), 1); again();
      if (!ours) { go({ groutes: true }, 'plan'); toast('Route deleted'); } else return 'way';
    } else return false;
    return true;
  }
  const say = (x, n) => `${against(x)}${n > 1 ? ` (Day ${x.days.map((i) => i + 1).join(' and ')})` : ''}`;
  /** What a plan says about the routes it follows. */
  function onPlan(legs, n) {
    const on = routesOn(all(), legs);
    return on.length ? `<h3>Guided routes on the way</h3>${on.map((x) => (against(x) ? `<p class="access wrongway"><b>${x.r.way === 'one' ? 'Wrong way.' : 'Against the arrows.'}</b> ${esc(say(x, n))}</p>` : '')).join('')}${[...new Set(on.map((x) => x.r))].map(row).join('')}` : '';
  }
  /** The warnings alone, in plain words, for a trip sheet. */
  const words = (legs, n) => routesOn(all(), legs).filter(against).map((x) => say(x, n));
  const atHut = (h) => { const on = all().filter((r) => [r.points[0], r.points.at(-1)].some((p) => distance(p[0], p[1], h.lat, h.lon) < 200)); return on.length ? `<h3>Guided routes to or from here</h3>${on.map(row).join('')}` : ''; };
  const label = (r) => `<b>${esc(r.name)}</b><br>${r.way ? WAYS[r.way][0] : r.notes ? 'Notes go the way of the arrows' : 'Direction not said'}${r.rough ? '<br>The line is approximate' : ''}<br><button class="popgo" data-groute="${r.id}">${r.notes ? 'Read the guide' : 'Open this route'}</button>`;
  /** What a file holds, a section at a time. */
  const split = (recs) => recs.flatMap((rec) => { const region = regionOf(rec.points); return sections(rec, region ? near(region) : []); });
  /** The way along a whole route that is not on the map's own tracks, for a plan, with a guide's time where there is one. */
  function whole(from, to, region, net) {
    const w = wholeWay(list(region).filter((r) => !net.mapped?.has(r.id)), from, to), r = w && find(w.parts[0].guided), p = r && planned(r);
    if (w) w.unofficialKm = w.routeKm = Math.min(w.km, ownPieces(net, r.id).reduce((s, e) => s + e.km, 0)); // the rest is on tracks the map has
    return p?.timed?.length && p.hours !== w.hours ? { ...w, hours: p.hours, timed: p.timed, parts: [{ ...w.parts[0], hours: p.hours }] } : w;
  }
  return { all, list, split, find, places, endNames, button, page, view, edit, add, press, onPlan, words, atHut, label, whole };
}
