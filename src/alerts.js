// DOC's closures and alerts: on a hut's page, on any plan that uses the hut or track, and listed for each area.
import { ALERTS_OLD, fetchAlerts, savedAlerts } from './ahead.js';
import { distance, regionOf } from './geo.js';
import { against } from './pins.js';
import { ago } from './ready.js';
import walks from './data/walks.json' with { type: 'json' };

const NEAR = 150, STEP = 100; // metres: DOC's line and Topo50's can differ by this much
const AT_HUT = 300, SHARED = 400;
/** Whether an alert says the hut itself is not there any more, rather than its fireplace or a bridge near it. */
const isGone = (a) => /\b(hut|biv(vy|ouac)?|lodge|shelter)( (has|have|been|was|is|now|temporarily|permanently|completely))* (destroyed|demolished|removed|gone|dismantled|burn(t|ed)( down)?|washed away|no longer (there|exists|standing))\b/i.test(a.title);
/** Whether an alert's title says a place or the way to it is shut or unsafe. A closed fireplace or toilet does not count. */
const ABOUT_PART = /\b(re-?opened|now open|fire ?(place|pit)s?|toilets?|cookers?)\b/i;
const saysShut = (a) => isGone(a) || (/\b(clos(ed|ure|ures|ing)|unsafe|unavailable|inaccessible|destroyed|impassable|do not enter|no (through-)?access)\b/i.test(a.title) && !ABOUT_PART.test(a.title));
/** Whether an alert says so another way: a warning to keep away, or a title that only tells of a slip while its words say the track is closed. */
const warnsOff = (a) => !ABOUT_PART.test(a.title) && (/\b(avoid|dangerous|hazardous)\b/i.test(a.title)
  || (/\b(tracks?|routes?|huts?|biv(vy|ouac)|bridges?|roads?|walk(way)?s?) (is|are|remains?) (\w+ )?closed\b/i.test(a.text ?? '') && !/\bopen\b/i.test(a.title)));
export const isClosure = (a) => saysShut(a) || warnsOff(a);
/** Alerts that change what to pack or know but not whether the way is good: hut fittings, fees, and pest and weed control. */
const MINOR = /\b(fire ?(place|pit|wood)s?|toilets?|cookers?|coal range|heating|radio|defibrillator|bunk capacity|didymo|noise|penguins?|(water tank|tank water|drinking water|extra water|limited water|no water at|water leak)|fees?|toxins?|spraying|((pest|predator|possum|rabbit|wallaby|ungulate|pig|weed|conifer) control))\b/i;
const IN_THE_WAY = /\b(slips?|washouts?|tree ?falls?|windfalls?|bridges?|floods?|erosion|storm|re-?routed?)\b/i;
/** Whether an alert bears on the way itself. DOC words these so many ways that anything not known to be minor counts. */
export const isHazard = (a) => isClosure(a) || !MINOR.test(a.title) || IN_THE_WAY.test(a.title);
/** Whether it is the hut itself that is shut, not a track or road to it. */
const hutShut = (a) => isGone(a) || (saysShut(a) && /\b(hut|biv(vy|ouac)?|lodge|shelter)\b/i.test(a.title) && !/\b(tracks?|access|road|route|bridge)\b/i.test(a.title));
const campShut = (a) => saysShut(a) && /\bcamp(site|ground)s?\b/i.test(a.title);
const DATED = /\d ?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\bfrom\b/i;
/** Whether the hut is closed now or gone, so no trip should be suggested to it. One that is unsafe but open, or has dates for its closure, is left to the reader. */
export const closedNow = (a) => isGone(a) || (hutShut(a) && /\bclos(ed|ure)\b/i.test(a.title) && (/\buntil\b/i.test(a.title) || !DATED.test(a.title)));

function boxOf(points) {
  let s = Infinity, n = -Infinity, w = Infinity, e = -Infinity;
  for (const [lat, lon] of points) { s = Math.min(s, lat); n = Math.max(n, lat); w = Math.min(w, lon); e = Math.max(e, lon); }
  return { s, n, w, e };
}
const PAD = 0.004; // degrees, a little over AT_HUT
const meet = (a, b) => a.s - PAD < b.n && a.n + PAD > b.s && a.w - PAD < b.e && a.e + PAD > b.w;
/** A line as points STEP metres apart, so that counting them measures it. */
function evenly(points) {
  const out = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], n = Math.max(1, Math.round(distance(a[0], a[1], b[0], b[1]) / STEP));
    for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}
/** Whether a way follows some of a track, rather than only crossing it: 400 m of it, or half of a shorter one. */
export function follows(way, lines) {
  const box = boxOf(way);
  let on = 0, all = 0;
  for (const l of lines) {
    const points = evenly(l), near = meet(box, boxOf(l));
    all += points.length;
    if (near) on += points.filter(([lat, lon]) => lat > box.s - PAD && lat < box.n + PAD && lon > box.w - PAD && lon < box.e + PAD && against(way, lat, lon).m <= NEAR).length;
  }
  return on > 0 && on >= Math.min(SHARED / STEP, all / 2);
}
/** Whether two tracks in pieces run together: DOC's follows one of the pieces, or is beside half or more of them. A very short piece also gets the alerts of a track that crosses it, as one too many is safer than one missed. */
export function along(lines, doc) {
  const box = boxOf(doc.flat());
  if (!lines.some((l) => meet(boxOf(l), box))) return false;
  if (lines.some((l) => follows(l, doc))) return true;
  const spots = lines.flatMap(evenly);
  return spots.filter(([lat, lon]) => doc.some((l) => against(l, lat, lon).m <= NEAR)).length >= spots.length / 2;
}
/** The same alert is often on several tracks, so each is told once: { title, date, text, on: [names] }. Closures come first. */
export function gather(items) {
  const by = new Map();
  for (const { name, alerts } of items) for (const a of alerts) {
    const key = `${a.title}|${a.date}|${a.text}`;
    if (!by.has(key)) by.set(key, { ...a, on: [] });
    if (!by.get(key).on.includes(name)) by.get(key).on.push(name);
  }
  return [...by.values()].sort((a, b) => isClosure(b) - isClosure(a));
}

const SHUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#c8261b"/><rect x="5.5" y="9.7" width="13" height="4.6" rx=".8" fill="#fff"/></svg>';
const CARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2 23 21H1z" fill="#f3c54b" stroke="#f3c54b" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 8.5v6M12 17.4v.6" stroke="#10241a" stroke-width="2.4" stroke-linecap="round"/></svg>';
export const DOC_PAGE = 'https://www.doc.govt.nz/parks-and-recreation/know-before-you-go/alerts/';

export function createAlerts({ esc, plural, huts, camps = [], redraw }) {
  const known = [...huts, ...camps], byDoc = new Map(known.filter((h) => h.doc).map((h) => [String(h.doc), h]));
  let got = null, busy = false, own = new Map(), tracks = [];

  function take(data) {
    if (!data) return;
    got = data; walked.clear();
    own = new Map([...(data.huts?.list ?? []), ...(data.camps?.list ?? [])].filter((x) => byDoc.has(x.id)).map((x) => [byDoc.get(x.id).id, x]));
    tracks = (data.tracks?.list ?? []).map((t) => {
      const walk = t.lines.length ? null : walks.find((w) => w.name === t.name); // no line from DOC, so go by the huts on it
      const spots = t.lines.length ? t.lines.flat() : huts.filter((h) => walk?.huts.includes(h.id)).map((h) => [h.lat, h.lon]);
      return { ...t, huts: walk?.huts ?? [], box: spots.length ? boxOf(spots) : null, region: spots.length ? regionOf(spots) : null };
    });
  }
  /** Shows what is saved, then gets the newest if that is getting old. */
  async function load(force = false) {
    if (!got) { take(await savedAlerts()); if (got) redraw(); }
    if (busy || !navigator.onLine || (!force && got && !isOld(ALERTS_OLD))) return;
    busy = true;
    if (force) redraw();
    try { take(await fetchAlerts()); } catch { /* the page says how old what is here is */ }
    busy = false;
    redraw();
  }
  const BOTH = ['huts', 'tracks'], ALL = [...BOTH, 'camps'], ONE = { huts: 'hut', tracks: 'track', camps: 'campsite' };
  const from = (kinds = ALL) => (got ? Math.min(...kinds.map((k) => got[k]?.at ?? 0)) : 0);
  const isOld = (ms, kinds) => Date.now() - from(kinds) > ms;
  const whole = (kinds) => kinds.every((k) => got?.[k]);
  /** What is missing or out of date. An empty list must never pass for an all clear when DOC could not be asked. */
  function age(kinds = BOTH) {
    if (!got) return `<p><small>DOC's alerts are not on this device yet. ${navigator.onLine ? '' : 'They need reception the first time. '}</small></p>`;
    const lacks = kinds.filter((k) => !got[k]).map((k) => ONE[k]).join(' and ');
    return `<p><small>${lacks ? `<b>DOC's ${lacks} alerts did not arrive</b>, so look on its site too. ` : ''}From DOC, read ${ago(from(kinds) || Math.max(...ALL.map((k) => got[k]?.at ?? 0)))}.${!lacks && isOld(24 * 3600e3, kinds) ? ` <b>That is old, so ${navigator.onLine ? 'get the newest' : 'check again when you have reception'}.</b>` : ''}</small></p>`;
  }

  const named = (on) => (on.length > 3 ? `${on.slice(0, 2).join(', ')} and ${on.length - 2} more` : on.join(', '));
  const row = (a) => `<details class="alert"><summary>${isClosure(a) ? SHUT : CARE}<span><strong>${esc(a.title)}</strong><small>${esc([named(a.on), a.date].filter(Boolean).join('. '))}</small></span></summary>${a.text ? a.text.split('\n').map((l) => `<p>${esc(l)}</p>`).join('') : '<p>DOC gives no more than this.</p>'}</details>`;
  const pastHut = (h) => tracks.filter((t) => t.huts.includes(h.id) || (t.box && t.lines.length && meet(t.box, { s: h.lat, n: h.lat, w: h.lon, e: h.lon }) && t.lines.some((l) => against(l, h.lat, h.lon).m <= AT_HUT)));

  /** For a hut's page: its own alerts, then those on the tracks that reach it. */
  function atHut(h) {
    if (!got) return '';
    const mine = own.has(h.id) ? gather([{ ...own.get(h.id), name: h.name }]) : [], near = gather(pastHut(h));
    return `<h3>DOC alerts</h3>${mine.map(row).join('')}${near.map(row).join('')}${mine.length || near.length || !got.huts || !got.tracks ? '' : '<p>None for this hut or the DOC tracks at it.</p>'}${age()}`;
  }
  /** For a campsite's page: only what DOC has put on the campsite itself. */
  function atCamp(c) {
    if (!got) return '';
    const mine = own.has(c.id) ? gather([{ ...own.get(c.id), name: c.name }]) : [];
    return `<h3>DOC alerts</h3>${mine.map(row).join('')}${mine.length || !got.camps ? '' : '<p>None for this campsite.</p>'}${age(['camps'])}`;
  }
  /** For a bridge's page: what is on the DOC tracks at it. */
  function atSpot({ lat, lon }) {
    if (!got) return '';
    const list = gather(tracks.filter((t) => t.box && t.lines.length && meet(t.box, { s: lat, n: lat, w: lon, e: lon }) && t.lines.some((l) => against(l, lat, lon).m <= NEAR)));
    return `<h3>DOC alerts</h3>${list.map(row).join('')}${list.length || !got.tracks ? '' : '<p>None for the DOC tracks here.</p>'}${age(['tracks'])}`;
  }
  /** For a track's page: what is on the DOC tracks that run along it. lines are its pieces, and names are for tracks DOC gives no line for. */
  function onTrack(lines, names) {
    if (!got) return `<h3>DOC alerts</h3>${age(['tracks'])}`;
    const list = gather(tracks.filter((t) => (t.lines.length ? along(lines, t.lines) : names.includes(t.name))));
    return `<h3>DOC alerts</h3>${list.map(row).join('')}${list.length || !got.tracks ? '' : '<p>None for the DOC tracks along here.</p>'}${age(['tracks'])}`;
  }
  // ---- Day walks ---------------------------------------------------------
  const walked = new Map(); // walk -> the alerts on its track, until newer ones arrive
  function forWalk(w) {
    if (!walked.has(w)) {
      const box = boxOf(w.lines.flat());
      walked.set(w, gather(tracks.filter((t) => t.name === w.name || (t.lines.length && meet(t.box, box) && w.lines.some((l) => follows(l, t.lines))))));
    }
    return walked.get(w);
  }
  /** For a day walk's page. */
  function onWalk(w) {
    if (!got) return '';
    const list = forWalk(w);
    return `<h3>DOC alerts</h3>${list.map(row).join('')}${list.length || !got.tracks ? '' : '<p>None for this track.</p>'}${age(['tracks'])}`;
  }
  /** A word for a day walk in a list, or ''. */
  const markWalk = (w) => { const list = got ? forWalk(w) : []; return !list.length ? '' : list.some(isClosure) ? 'Closed or unsafe' : 'DOC alert'; };
  /** For a road end's page: what is on the DOC tracks that start there. names are DOC's walks from it, for tracks DOC gives no line for. */
  function atEnd(end, names = []) {
    const link = `<p><small>Alerts about the road itself are mostly only on <a href="${DOC_PAGE}" target="_blank" rel="noopener">DOC's alerts page</a>, which needs reception.</small></p>`;
    if (!got) return `<h3>DOC alerts</h3>${age(['tracks'])}${link}`;
    const spots = [[end.lat, end.lon], ...(end.join ? [end.join] : [])];
    const list = gather(tracks.filter((t) => names.includes(t.name) || (t.box && t.lines.length && spots.some(([lat, lon]) => meet(t.box, { s: lat, n: lat, w: lon, e: lon }) && t.lines.some((l) => against(l, lat, lon).m <= AT_HUT)))));
    return `<h3>DOC alerts</h3>${list.map(row).join('')}${list.length || !got.tracks ? '' : '<p>None for the DOC tracks from here.</p>'}${age(['tracks'])}${link}`;
  }
  // DOC has nothing to say about a campsite someone added themselves, so that is never told as clear.
  const kindsOf = (legs) => (legs.some((l) => [l.from, l.to].some((s) => s?.camp && !s.own)) ? ALL : BOTH);
  /** Whether every kind of alert that bears on a plan is on this device. Until then, none on the trip means nothing. */
  const heard = (legs) => whole(kindsOf(legs));
  /** Those that bear on a plan. legs come from planLegs, so a place that is not filled in yet is null. */
  function onPlan(legs) {
    if (!got) return [];
    const stops = [...new Map(legs.flatMap((l) => [l.from, l.to]).filter(Boolean).map((p) => [p.id, p])).values()];
    const ways = legs.map((l) => l.way?.parts.flatMap((p) => p.points)).filter((w) => w?.length > 1);
    return gather([
      ...stops.filter((s) => own.has(s.id)).map((s) => ({ ...own.get(s.id), name: s.name })),
      ...tracks.filter((t) => (t.lines.length ? ways.some((w) => follows(w, t.lines)) : stops.some((s) => t.huts.includes(s.id)))),
    ]);
  }
  /** The section on a plan's page. */
  function planSection(legs) {
    if (!legs.some((l) => l.from || l.to)) return '';
    if (!got) return `<h3>DOC alerts</h3>${age()}`;
    const list = onPlan(legs), unseen = legs.some((l) => !l.way && l.from !== l.to), kinds = kindsOf(legs);
    return `<h3>${list.length ? `${plural(list.length, 'DOC alert')} on this trip` : 'DOC alerts'}</h3>${list.map(row).join('')}${list.length || !whole(kinds) ? '' : `<p>None for the ${[kinds === ALL ? 'huts, campsites' : 'huts', !unseen && 'tracks'].filter(Boolean).join(' and ')} on this trip.</p>`}${unseen ? '<p>Some legs have no mapped track or are not filled in, so the way there is not checked.</p>' : ''}${age(kinds)}`;
  }
  const inArea = (region) => gather([...own].filter(([id]) => known.find((h) => h.id === id).region === region).map(([, x]) => x).concat(tracks.filter((t) => t.region === region)));
  function view(region, name) {
    const list = inArea(region), shut = list.filter(isClosure), rest = list.filter((a) => !isClosure(a));
    return `<button class="back" data-tab="plan">All plans</button><h2>DOC alerts</h2><p>${esc(name)}</p>
      ${shut.length ? `<h3>Closed or unsafe</h3>${shut.map(row).join('')}` : ''}${rest.length ? `<h3>${shut.length ? 'Other alerts' : 'Alerts'}</h3>${rest.map(row).join('')}` : ''}
      ${whole(ALL) && !list.length ? '<p>None for the huts, campsites and tracks here.</p>' : ''}${age(ALL)}
      ${busy ? '<p role="status">Getting the newest…</p>' : navigator.onLine ? '<button class="alt" data-alertsnew>Get the newest</button>' : ''}
      <p><small>These are the alerts DOC has put on a hut, a campsite or a track. It also has some for whole parks and roads, which are only on <a href="${DOC_PAGE}" target="_blank" rel="noopener">its alerts page</a>. Alerts: Crown copyright, Department of Conservation Te Papa Atawhai, CC BY 4.0.</small></p>`;
  }
  /** A word for a hut or campsite in a list, or ''. */
  const mark = (h) => { const a = own.get(h.id)?.alerts; return !a ? '' : a.some(h.camp ? campShut : hutShut) ? 'Closed or unsafe' : 'DOC alert'; };
  /** In plain words, for the trip sheet. */
  const words = (a) => `${named(a.on)}: ${a.title}${a.date ? ` (${a.date})` : ''}`;
  /** DOC puts some alerts on the next hut along too, so one that names another hut and not this one does not shut it. */
  const aboutOther = (a, h) => !a.title.includes(h.name) && huts.some((x) => x !== h && a.title.includes(x.name));
  const shut = (h) => !!own.get(h.id)?.alerts.some((a) => closedNow(a) && !aboutOther(a, h));
  return { load, take, shut, atHut, atCamp, atSpot, onTrack, onWalk, markWalk, onPlan, planSection, atEnd, heard, view, mark, words, count: (region) => inArea(region).length };
}
