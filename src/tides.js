// Tide times for the crossings and beaches that depend on them, and whether a plan gets to each at the right time.
// src/data/crossings.json has the places and DOC's rule for each, written by hand. src/data/tides.json has LINZ's predicted
// tides, made by scripts/tides.py. Both come with the site, so they work with no reception.
import { distance, onMap } from './geo.js';
import { daylight, nzTime } from './look/sun.js';
import { against } from './pins.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const SET_OFF = 8; // the hour a day is taken to start at, as the Today page does
const SPARE = 30 * MIN; // less than this before a crossing closes is too tight to suggest
const SHORT = 20 * MIN; // less daylight than this in a crossing time is not worth offering
const AHEAD = 14; // days to look through for a better start
const FAR = 25000; // metres: how near a tide place must be to be worth naming on a hut's page

// ---- The tides themselves --------------------------------------------------
const FIRST = 35, BASE = 90; // the packed text uses 90 plain characters from '#', less the backslash
const digit = (text, i) => { const c = text.charCodeAt(i); return c - FIRST - (c > 92 ? 1 : 0); };
/** One port's tides: [{ t: unix ms, h: metres, low }]. Each is three characters: two for the minutes since the one before, one for the height. */
export function unpackTides({ from, tides }) {
  const out = [];
  let t = Date.parse(from);
  for (let i = 0; i < tides.length; i += 3) {
    t += (digit(tides, i) * BASE + digit(tides, i + 1)) * MIN;
    out.push({ t, h: (digit(tides, i + 2) - 10) / 10 });
  }
  out.forEach((x, i) => { x.low = i ? x.h < out[i - 1].h : x.h < out[1].h; });
  return out;
}
/** Gives each port its tides when they are first asked for. One with `of` is worked out from another by LINZ's differences for it. */
export function openPorts(ports) {
  const open = new Map(Object.entries(ports).map(([id, p]) => [id, { id, ...p }]));
  for (const p of open.values()) {
    let all = null;
    const work = () => (p.of ? open.get(p.of).all.map((x) => ({ t: x.t + (x.low ? p.low : p.high) * MIN, h: (x.h - p.msl[0]) * p.ratio + p.msl[1], low: x.low })) : unpackTides(p));
    Object.defineProperty(p, 'all', { get: () => (all ??= work()) });
  }
  return open;
}
const isoOf = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(t);
export const nextDay = (iso, n = 1) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);

/** The tides at a place around one New Zealand day, moved by its difference from the port. Null past the end of the tables. */
export function tidesAround(place, port, date) {
  const a = nzTime(date, 0).getTime(), z = nzTime(nextDay(date), 0).getTime(), shift = (place.shift ?? 0) * MIN;
  if (a < port.all[0].t + shift || z > port.all.at(-1).t + shift) return null;
  const list = port.all.map((x) => ({ ...x, t: x.t + shift })).filter((x) => x.t > a - 14 * HOUR && x.t < z + 14 * HOUR);
  return { a, z, list, day: list.filter((x) => x.t >= a && x.t < z) };
}
/** Whether DOC gives the minutes either side of the tide, so that it can be said when a crossing opens and shuts. */
export const isTimed = (c) => c.before > 0;
/**
 * When a place can be crossed on a day: { tides, sun: [rise, set], open: [[from, to]] }, with open cut to daylight. Open is
 * null where nobody gives the minutes. Null past the end of the tables.
 */
export function crossingDay(c, port, date) {
  const around = tidesAround(c, port, date);
  if (!around) return null;
  const { rise, set } = daylight(date, c.lat, c.lon), sun = [nzTime(date, rise).getTime(), nzTime(date, set).getTime()];
  let open = null;
  if (isTimed(c)) {
    const near = around.list.filter((x) => x.low === (c.at === 'low')).map((x) => [x.t - c.before * MIN, x.t + c.after * MIN]);
    if (c.at === 'low') open = near;
    else { open = []; let from = around.list[0].t; for (const [a, b] of near) { open.push([from, a]); from = b; } open.push([from, around.list.at(-1).t]); }
    open = open.map(([a, b]) => [Math.max(a, sun[0]), Math.min(b, sun[1])]).filter(([a, b]) => b - a >= SHORT);
  }
  return { ...around, sun, open };
}

// ---- Plans -----------------------------------------------------------------
/** How far through a leg's walking a point is, from 0 to 1, and how far off its track. */
export function throughWay(way, lat, lon) {
  const all = way.parts.reduce((n, p) => n + p.hours, 0) || 1;
  let best = { m: Infinity, done: 0 }, gone = 0;
  for (const p of way.parts) {
    const { m, along } = against(p.points, lat, lon), length = p.points.reduce((n, q, i) => (i ? n + distance(...p.points[i - 1], ...q) : 0), 0) || 1;
    if (m < best.m) best = { m, done: (gone + p.hours * Math.min(1, along / length)) / all };
    gone += p.hours;
  }
  return best;
}
/**
 * The tide places on a plan's way, in the order they are met: [{ c, day, from, hours, index, done }]. hours is the walking from the start
 * of that day, or null if some of the day has no time. legs: planLegs, each with its hours.
 */
export function tidesMet(crossings, legs) {
  const out = [], sofar = new Map();
  legs.forEach((l, index) => {
    const before = sofar.has(l.day) ? sofar.get(l.day) : 0, here = [];
    for (const c of crossings) {
      if (l.way) {
        const { m, done } = throughWay(l.way, c.lat, c.lon);
        if (m <= c.near) here.push({ c, done, hours: before === null || !l.hours ? null : before + l.hours * done });
      } else if (l.from !== l.to && c.only?.some((id) => id === l.from?.id || id === l.to?.id)) here.push({ c, done: null, hours: null });
    }
    for (const x of here.sort((a, b) => a.done - b.done)) out.push({ ...x, day: l.day, index, from: legs.find((y) => y.day === l.day)?.from?.name ?? '' });
    sofar.set(l.day, before === null || !l.hours ? null : before + l.hours);
  });
  return out;
}
/**
 * How reaching a place at a time (unix ms, or null) sits with the tide: 'none' if the tide never allows it in daylight that day, 'early',
 * 'late' (nothing more that day), 'fits', or '' when it can't be said. wait is the ms until it opens; spare the ms until it closes; again is whether it was open earlier that day.
 */
export function judge(open, at) {
  if (!open) return { say: '' };
  if (!open.length) return { say: 'none' };
  if (at === null) return { say: '' };
  const now = open.find(([a, b]) => at >= a && at <= b);
  if (now) return { say: 'fits', spare: now[1] - at };
  const next = open.find(([a]) => a > at);
  return next ? { say: 'early', wait: next[0] - at, again: next !== open[0] } : { say: 'late' };
}
/** Whether setting off at 8 am each day suits every timed place on a plan that starts on a date. Null if the tables or the plan can't say. */
export function startSuits(met, portOf, start) {
  const timed = met.filter((x) => isTimed(x.c) && !x.c.around);
  if (!timed.length || timed.some((x) => x.hours === null)) return null;
  for (const x of timed) {
    const date = nextDay(start, x.day), d = crossingDay(x.c, portOf(x.c), date);
    if (!d) return null;
    const { say, spare } = judge(d.open, nzTime(date, SET_OFF).getTime() + x.hours * HOUR);
    if (say !== 'fits' || spare < SPARE) return false;
  }
  return true;
}

// ---- Words -----------------------------------------------------------------
const span = (min) => { const h = Math.floor(min / 60), m = min % 60; return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' '); };
/** The rule in one sentence. */
export function ruleOf(c) {
  if (!isTimed(c)) return c.at === 'low' ? 'Needs low tide' : 'Avoid high tide';
  if (c.at === 'high') return `Keep clear for ${span(c.before)} either side of high tide`;
  return c.before === c.after ? `Cross within ${span(c.before)} either side of low tide` : `Cross from ${span(c.before)} before low tide to ${span(c.after)} after`;
}
const WAVE = 'M3.6 14.2q2.1-2.2 4.2 0t4.2 0 4.2 0 4.2 0M3.6 18.2q2.1-2.2 4.2 0t4.2 0 4.2 0 4.2 0';
/** The sign on both maps and in lists: an arrow down to the water for a place that needs low tide, or up for one to avoid at high tide. */
export const tideSign = (c) => `<svg viewBox="0 0 24 24" class="tidesign" aria-hidden="true"><rect class="b" x="1.8" y="1.8" width="20.4" height="20.4" rx="5"/><path class="a" d="${c?.at === 'high' ? 'M12 11V4.6M8.9 7.4 12 4.3l3.1 3.1' : 'M12 4.2v6.4M8.9 7.8l3.1 3.1 3.1-3.1'}"/><path class="w" d="${WAVE}"/></svg>`;

const CREDIT = 'Tide predictions: Toitū Te Whenua Land Information New Zealand (LINZ).';
const CARE = 'Wind, low air pressure, big swells and rain can all make the water higher than predicted, so look before you cross and turn back if in doubt.';

export function createTides({ esc, plural, ui, look, go, goTo, redraw, redrawHere, show, here, middle, legsOf, onLoaded }) {
  let list = null, ports = null, asked = null;
  const load = () => (asked ??= Promise.all([import('./data/crossings.json'), import('./data/tides.json')]).then(([c, t]) => {
    ports = openPorts(t.default.ports);
    list = c.default.map((x) => ({ ...x, tide: true }));
    drawMarks(); onLoaded();
  }, () => { asked = null; }));
  function drawMarks() { show('setTides', look.tides && list ? list : []); }
  const portOf = (c) => (c.port ? ports.get(c.port) : c);
  const today = () => isoOf(Date.now());

  const clock = (t) => new Date(t).toLocaleTimeString('en-NZ', { timeZone: 'Pacific/Auckland', hour: 'numeric', minute: '2-digit' });
  const named = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(`${d}T12:00`).toLocaleDateString('en-NZ', o);
  const either = (some) => (some.length > 1 ? `${some.slice(0, -1).join(', ')} or ${some.at(-1)}` : some[0]);
  const spans = (open) => either(open.map(([a, b]) => `${clock(a)} to ${clock(b)}`));
  const times = (d, low) => { const some = d.day.filter((x) => x.low === low).map((x) => clock(x.t)); return some.length ? `${low ? 'Low' : 'High'} tide ${some.join(' and ')}` : ''; };
  const ended = () => `The tide tables here run to ${named(isoOf([...ports.values()][0].end), { day: 'numeric', month: 'long', year: 'numeric' })}.`;
  const marksOn = (c, d) => (c.marks ?? []).map(([what, min]) => { const at = d.day.filter((x) => x.low).map((x) => x.t + min * MIN).filter((t) => t >= d.sun[0] && t <= d.sun[1]); return at.length ? `${what} ${either(at.map(clock))}` : ''; }).filter(Boolean);
  /** The day in a few words, for a list or a week. */
  function brief(c, date) {
    const d = crossingDay(c, portOf(c), date);
    if (!d) return ended();
    if (d.open) return d.open.length ? `${c.at === 'low' ? 'Cross' : 'Clear'} ${spans(d.open)}` : 'Not in daylight';
    return times(d, c.at !== 'high') || (c.at === 'high' ? 'No high tide this day' : 'No low tide this day');
  }

  // ---- Pages ---------------------------------------------------------------
  /** The sea's height over a day, with the times to cross in green and the night darkened. */
  function chart(c, d) {
    const W = 340, H = 142, top = 26, floor = 104, hs = d.list.map((x) => x.h), lo = Math.min(...hs), hi = Math.max(...hs);
    const x = (t) => (t - d.a) / (d.z - d.a) * W, y = (h) => floor - (h - lo) / (hi - lo || 1) * (floor - top);
    const pts = [];
    for (let i = 1; i < d.list.length; i++) {
      const [p, q] = [d.list[i - 1], d.list[i]];
      for (let k = 0; k < 12; k++) pts.push(`${x(p.t + (q.t - p.t) * k / 12).toFixed(1)} ${y(p.h + (q.h - p.h) * (1 - Math.cos(Math.PI * k / 12)) / 2).toFixed(1)}`);
    }
    const line = pts.join('L'), box = ([a, b], cls) => `<rect class="${cls}" x="${x(a).toFixed(1)}" width="${(x(b) - x(a)).toFixed(1)}" height="${H - 18}"/>`, now = Date.now();
    const words = d.day.map((t) => `${t.low ? 'low' : 'high'} ${clock(t.t)}`).join(', ');
    return `<svg class="tidechart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`The tide on this day: ${words}`)}">
      <rect class="sky" width="${W}" height="${H - 18}"/>${(d.open ?? []).map((o) => box(o, 'ok')).join('')}
      <path class="sea" d="M${line}L${W * 2} ${H - 18}L${-W} ${H - 18}Z"/><path class="top" d="M${line}"/>
      ${box([d.a, d.sun[0]], 'dark')}${box([d.sun[1], d.z], 'dark')}
      ${now > d.a && now < d.z ? `<path class="now" d="M${x(now).toFixed(1)} 0V${H - 18}"/>` : ''}
      ${d.day.map((t) => { const at = Math.min(W - 26, Math.max(26, x(t.t))); return `<circle class="dot" cx="${x(t.t).toFixed(1)}" cy="${y(t.h).toFixed(1)}" r="3.2"/><text x="${at.toFixed(1)}" y="${(y(t.h) + (t.low ? 16 : -8)).toFixed(1)}" text-anchor="middle">${clock(t.t).replace(/ /g, '')}</text>`; }).join('')}
      <g class="hrs">${[6, 12, 18].map((h) => `<text x="${(W * h / 24).toFixed(1)}" y="${H - 4}" text-anchor="middle">${h === 12 ? 'noon' : `${h % 12} ${h < 12 ? 'am' : 'pm'}`}</text>`).join('')}</g></svg>`;
  }
  const ask = (date) => `<label for="tide-date">Day</label><div class="tideday"><button class="alt" data-tideday="-1" aria-label="The day before">‹</button><input type="date" id="tide-date" value="${date}"><button class="alt" data-tideday="1" aria-label="The day after">›</button></div>`;
  const heights = (d) => `<ul class="tidelist">${d.day.map((x) => `<li><b>${clock(x.t)}</b> ${x.low ? 'low' : 'high'}, ${x.h.toFixed(1)} m</li>`).join('')}</ul>`;
  const from = (c) => {
    const p = portOf(c), km = Math.max(1, Math.round(distance(c.lat, c.lon, p.lat, p.lon) / 1000));
    return `${CREDIT} ${p === c ? '' : `They are for ${esc(p.name)}, about ${km} km away${c.shift ? `, ${c.shift > 0 ? 'plus' : 'less'} ${Math.abs(c.shift)} minutes, as DOC says to do` : ', so times here can differ by some minutes'}. `}${p.of ? `LINZ gives ${esc(p.name)} only as a usual difference from ${esc(ports.get(p.of).name)}${p.out ? `, and on some days it is up to ${p.out} minutes out` : ', and calls it approximate'}. ` : ''}Heights are above chart datum, about the lowest tide. These are not official tide tables, and not for navigation.`;
  };
  const backTo = () => `<button class="back" data-tides>${ui.open.from && !ui.open.from.tides ? 'Back' : 'All tide times'}</button>`;
  function crossingView(c) {
    const date = ui.open.date || today(), d = crossingDay(c, portOf(c), date), marks = d ? marksOn(c, d) : [];
    return `${backTo()}<h2>${esc(c.name)}</h2>
      <p class="tiderule">${tideSign(c)}<b>${ruleOf(c)}</b></p>
      ${ask(date)}
      ${!d ? `<p>${ended()}</p>` : `${chart(c, d)}
      ${d.open ? (d.open.length ? `<p class="tidesay"><small>${c.at === 'low' ? 'Cross in daylight' : 'Clear of high tide, in daylight'}</small><b>${d.open.map(([a, b]) => `${clock(a)} to ${clock(b)}`).join('<br>')}</b></p>` : '<p class="access"><b>The tide does not allow it in daylight on this day.</b></p>') : ''}
      ${marks.length ? `<p class="tidesay"><small>DOC's times for this day</small><b>${marks.map(esc).join('<br>')}</b></p>` : ''}
      ${heights(d)}`}
      ${c.notes.length || c.around ? `<h3>What to know</h3><ul class="why">${c.around ? `<li><b>${esc(c.around)}</b></li>` : ''}${c.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      <p>${CARE}</p>
      <h3>The next week</h3><ul class="tidelist">${Array.from({ length: 7 }, (_, i) => nextDay(date, i)).map((day) => `<li><b>${named(day, { weekday: 'short', day: 'numeric', month: 'short' })}</b> ${brief(c, day)}</li>`).join('')}</ul>
      <button class="alt" data-tideat>Show it on the map</button>
      <p><small>The rule is from <a href="${esc(c.src)}" target="_blank" rel="noopener">${esc(c.by ?? 'DOC')}'s page</a>, read on ${named(c.checked, { day: 'numeric', month: 'long', year: 'numeric' })}. ${from(c)}</small></p>`;
  }
  function portView(p) {
    const date = ui.open.date || today(), place = { ...p, notes: [] }, d = crossingDay(place, p, date);
    return `${backTo()}<h2>Tides at ${esc(p.name)}</h2>${ask(date)}
      ${d ? `${chart(place, d)}${heights(d)}<p>Sunrise ${clock(d.sun[0])}, sunset ${clock(d.sun[1])}.</p>` : `<p>${ended()}</p>`}
      <p>${CARE}</p><button class="alt" data-tideat>Show it on the map</button><p><small>${from(p)}</small></p>`;
  }
  const row = (c, say) => `<li class="hut"><button class="row camprow" data-tide="${c.id}">${tideSign(c)}<span><strong>${esc(c.name)}</strong><small>${say}</small></span></button></li>`;
  function view() {
    const head = '<button class="back" data-back>Done</button><h2>Tide times</h2>';
    if (!list) { load().then(redraw); return `${head}<p role="status">Loading the tides…</p>`; }
    const at = middle(), far = (x) => distance(at.lat, at.lon, x.lat, x.lon), date = today(), near = [...ports.values()].sort((a, b) => far(a) - far(b)).slice(0, 3);
    const mine = list.filter((c) => onMap(here(), c.lat, c.lon)), rest = list.filter((c) => !mine.includes(c)), some = (l) => `<ul>${l.sort((a, b) => far(a) - far(b)).map((c) => row(c, `${ruleOf(c)}<br>Today: ${brief(c, date)}`)).join('')}</ul>`;
    return `${head}<p>Walks and river mouths where the tide decides when you can pass. A plan that uses one says so.</p>
      ${mine.length ? `<h3>On this map</h3>${some(mine)}` : ''}
      <h3>Nearest tides</h3>${near.map((p) => { const d = tidesAround({}, p, date); return `<button class="trip" data-tideport="${p.id}"><strong>${esc(p.name)}</strong><small>${d ? d.day.map((x) => `${x.low ? 'Low' : 'High'} ${clock(x.t)}`).join(', ') : ended()}</small></button>`; }).join('')}
      <h3>${mine.length ? 'Elsewhere' : 'Places that depend on the tide'}</h3>${some(rest)}
      <p><small>These are the ones found on DOC's pages for its huts, tracks and walks, and one from a tramper's guide. Others need low tide too, so ask locally. ${CREDIT}</small></p>`;
  }
  /** For a hut's page: the tide places close to it. */
  function atHut(h) {
    const near = list ? list.map((c) => ({ c, m: distance(c.lat, c.lon, h.lat, h.lon) })).filter((x) => x.m < 12000 || (x.m < FAR && x.c.only?.includes(h.id))).sort((a, b) => a.m - b.m).slice(0, 4) : [];
    return near.length ? `<h3>Tides near here</h3><ul>${near.map(({ c }) => row(c, `${ruleOf(c)}<br>Today: ${brief(c, today())}`)).join('')}</ul>` : '';
  }
  /** For a day walk's page. */
  function onWalk(w) {
    const some = (list ?? []).filter((c) => c.walks?.includes(w.link));
    return some.length ? `<h3>Check the tide</h3><ul>${some.map((c) => row(c, `${ruleOf(c)}<br>Today: ${brief(c, today())}`)).join('')}</ul>` : '';
  }

  // ---- On a plan -----------------------------------------------------------
  /** What to say about one place on a plan. at: when it is reached (unix ms), if that is known better than from an 8 am start. */
  function tell(x, date, at) {
    const { c, hours, from: start } = x, d = date && crossingDay(c, portOf(c), date), out = { x, date, warn: false, lines: [] };
    if (!date) { out.lines.push(c.at === 'low' || isTimed(c) ? 'Set the first day to see the tide times.' : 'Set the first day to see when high tide is.'); return out; }
    if (!d) { out.lines.push(ended()); return out; }
    const guess = at === undefined, there = guess ? (hours === null ? null : nzTime(date, SET_OFF).getTime() + hours * HOUR) : at;
    const { say, wait, again, spare } = judge(d.open, there), about = there && clock(Math.round(there / (5 * MIN)) * 5 * MIN), if8 = guess ? `Setting off at 8 am you get there about ${about}` : `You should get there about ${about}`;
    if (d.open?.length) out.lines.push(`${c.at === 'low' ? 'Cross' : 'Clear of high tide'} ${spans(d.open)}.`);
    else if (!d.open) out.lines.push(`${times(d, c.at === 'low') || `No ${c.at} tide this day`}.`);
    out.lines.push(...marksOn(c, d).map((m) => `${m}.`));
    const go = guess && hours > 0.1 && d.open?.length ? d.open.map(([a, b]) => [a - hours * HOUR, b - hours * HOUR]) : [];
    if (say === 'none') { out.warn = true; out.lines.push('The tide does not allow this in daylight on this day.'); }
    else if (say === 'late') { out.warn = true; out.lines.push(`${if8}, too late for the tide.`); }
    else if (say === 'early') { out.warn = wait > 15 * MIN; out.lines.push(`${if8}, ${again ? 'between the tides, and ' : ''}${span(Math.max(5, Math.round(wait / MIN / 5) * 5))} before it opens${again ? ' again' : ''}.`); }
    else if (there) out.lines.push(`${if8}${say !== 'fits' ? '' : spare < SPARE ? `, with only ${Math.max(1, Math.round(spare / MIN))} min before it closes` : ', which fits the tide'}.`);
    if (go.length && say !== 'fits') out.lines.push(`To fit it, leave ${start || 'your start'} between ${either(go.map(([a, b]) => `${clock(a)} and ${clock(b)}`))}.`);
    if (c.around) { out.warn = false; out.lines.push(c.around); }
    return out;
  }
  const metOn = (p) => (list ? tidesMet(list, legsOf(p)) : []);
  const dayOf = (p, i) => (p.start ? nextDay(p.start, i) : '');
  const card = (t, days) => `<li><button class="row camprow" data-tide="${t.x.c.id}" data-tidewhen="${t.date}">${tideSign(t.x.c)}<span><strong>${esc(t.x.c.name)}</strong><small>${days > 1 ? `Day ${t.x.day + 1}. ` : ''}${ruleOf(t.x.c)}</small></span></button><p>${t.lines.map((l) => ((t.warn || !t.x.c.around) && /too late|does not allow|before it opens|before it closes/.test(l) ? `<b class="warned">${esc(l)}</b>` : esc(l))).join(' ')}</p></li>`;
  /** The section on a plan's page. */
  function onPlan(p) {
    if (!list) { load(); return ''; }
    const met = metOn(p);
    if (!met.length) return '';
    const told = met.map((x) => tell(x, dayOf(p, x.day))), bad = told.some((t) => t.warn), better = bad ? betterDays(p, met) : [];
    const gaps = met.some((x) => x.hours === null) ? '<p><small>Fill in the hours for each leg of that day to see when you would get there.</small></p>' : '';
    return `<div class="tideplan${bad ? ' bad' : ''}"><h3>${bad ? 'The tide does not fit this plan' : `${plural(met.length, 'place')} on this trip ${met.length === 1 ? 'depends' : 'depend'} on the tide`}</h3><ul>${told.map((t) => card(t, p.days.length)).join('')}</ul>
      ${better.length ? `<p><b>First days that fit, setting off at 8 am:</b>${met.some((x) => isTimed(x.c) && x.c.around) ? '<br><small>Places with an all-tide way round are left out of this.</small>' : ''}</p><div class="mine">${better.map((b) => `<button data-tidestart="${b}">${named(b, { weekday: 'short', day: 'numeric', month: 'short' })}</button>`).join('')}</div>` : ''}${gaps}<p><small>Times are walking only, so add your stops. ${CARE}</small></p></div>`;
  }
  /** The next first days that fit the tide, soonest first. */
  function betterDays(p, met = metOn(p)) {
    const first = p.start > today() ? nextDay(p.start, -3) : today(), from = first < today() ? today() : first;
    return Array.from({ length: AHEAD }, (_, i) => nextDay(from, i)).filter((s) => s !== p.start && startSuits(met, portOf, s)).slice(0, 4);
  }
  /** For the Today page. legs: that day's, with their hours. reach(index, done) gives when a point on a leg should be reached, or null once it is behind. */
  function onDay(date, legs, reach) {
    const met = list ? tidesMet(list, legs).filter((x) => reach(x) !== undefined) : [];
    return met.length ? `<h3>Tides today</h3><ul class="tidetoday">${met.map((x) => card(tell(x, date, reach(x)), 1)).join('')}</ul>` : '';
  }
  /** In plain words, for the trip sheet. */
  const words = (p) => metOn(p).map((x) => { const t = tell(x, dayOf(p, x.day)); return `${p.days.length > 1 ? `Day ${x.day + 1}, ` : ''}${x.c.name}: ${ruleOf(x.c).toLowerCase()}. ${t.lines.join(' ')}`; });

  const find = (id) => list?.find((c) => c.id === id);
  async function pick(c, date) {
    const from = ui.open?.tide ? ui.open.from : ui.open && { ...ui.open, at: document.getElementById('body').scrollTop }; // so that Back lands where the page was left
    go({ tide: c, date: date || '', from }, ui.tab);
    await goTo(c);
    if (ui.open?.tide === c) show('focus', c.lat, c.lon);
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.tide) { const c = find(d.tide); if (c) pick(c, d.tidewhen); }
    else if (d.tideport) pick(ports.get(d.tideport));
    else if (d.tideday) { const at = ui.open.date || today(); ui.open.date = nextDay(at, +d.tideday); redrawHere(); }
    else if ('tideat' in d) show('focus', ui.open.tide.lat, ui.open.tide.lon);
    else if ('tides' in d) { const to = ui.open?.tide && ui.open.from ? ui.open.from : { tides: true }; go(to, ui.tab); document.getElementById('body').scrollTop = to.at ?? 0; }
    else return false;
    return true;
  }
  /** A new date on a tide page. */
  function change(el) { if (el.id !== 'tide-date' || !ui.open?.tide) return false; ui.open.date = el.value; redrawHere(); return true; }
  const tideView = (x) => (x.port || x.notes ? crossingView(x) : portView(x));
  /** For a lighthouse or wreck best seen, or only reached, at low tide: DOC's rule for the way there if it has one, or today's low tides nearby. */
  function lowNear(at, id) {
    if (!list) { load(); return ''; }
    const c = id && find(id);
    if (c) return `<ul>${row(c, `${ruleOf(c)}<br>Today: ${brief(c, today())}`)}</ul>`;
    const far = (x) => distance(at.lat, at.lon, x.lat, x.lon), p = [...ports.values()].reduce((a, b) => (far(b) < far(a) ? b : a)), d = tidesAround({}, p, today());
    return `<button class="trip" data-tideport="${p.id}"><strong>Go near low tide</strong><small>${d ? `Today at ${esc(p.name)}: ${times(d, true).toLowerCase() || 'no low tide'}` : ended()}</small></button>`;
  }
  return { load, drawMarks, lowNear, view, tideView, atHut, onWalk, onPlan, onDay, words, pick, press, change };
}
