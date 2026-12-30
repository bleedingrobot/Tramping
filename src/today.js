// The page to use while tramping: how far to the next hut, today's way, the light left, the saved weather, and words for the hut book.
// Where someone is up to stays on this device. It works with no reception, from what "Get ready to go" saved.
import { forecastsFor, isFresh, savedFor } from './ahead.js';
import { nzHour, picture, readDays } from './forecast.js';
import { distance, regionById } from './geo.js';
import { heightIn, loadHeights } from './heights.js';
import { addDay, tellTime } from './home.js';
import { WORDS } from './look/weather.js';
import { ART, paintingOf } from './look/moods.js';
import { daylight, nzTime, sunAt } from './look/sun.js';
import { against } from './pins.js';
import { position } from './placer.js';
import { ago } from './ready.js';

const HOUR = 3600e3, ON_WAY = 300, AT_STOP = 120, ALIKE = 60; // metres
const RETRY = 5 * 60000; // before asking again for a forecast that did not arrive

/** Which day of a plan a date is, from 0, or -1 if it is not one of its days. */
export function dayOf(plan, date) {
  if (!plan.start) return -1;
  const i = Math.round((Date.parse(date) - Date.parse(plan.start)) / 864e5);
  return i >= 0 && i < plan.days.length ? i : -1;
}
/** The plans with a day on this date and not marked completed, the one that started last first. */
export const underWay = (plans, date) => plans.filter((p) => !p.done && dayOf(p, date) >= 0).sort((a, b) => b.start.localeCompare(a.start));

/** How far along a leg's track a point is: { m: metres off it, left: the share of its walking time still to come }. */
export function alongWay(way, lat, lon) {
  const all = way.parts.reduce((n, p) => n + p.hours, 0) || 1;
  let best = { m: Infinity, left: 1 }, gone = 0;
  for (const p of way.parts) {
    const { m, along } = against(p.points, lat, lon), length = p.points.reduce((n, q, i) => (i ? n + distance(...p.points[i - 1], ...q) : 0), 0) || 1;
    if (m < best.m) best = { m, left: Math.max(0, 1 - (gone + p.hours * Math.min(1, along / length)) / all) };
    gone += p.hours;
  }
  return best;
}
/**
 * Where a point is on the legs still to walk: { done: legs finished, left: share of the next one to come }, or { off: metres } if it is not on them.
 * Going out and back passes the same ground twice, so the first leg not yet finished is taken.
 */
export function locate(legs, done, { lat, lon }) {
  const found = [];
  legs.forEach((l, k) => {
    if (k < done || !l.from || !l.to) return;
    if (distance(lat, lon, l.to.lat, l.to.lon) < AT_STOP) found.push({ k, m: 0, done: k + 1, left: 1 });
    else if (l.way) found.push({ k, done: k, ...alongWay(l.way, lat, lon) });
  });
  const near = Math.min(...found.map((f) => f.m));
  if (!(near <= ON_WAY)) return { off: near };
  const at = found.find((f) => f.m <= near + ALIKE);
  return { done: at.done, left: at.left };
}
/** When each stop should be reached. mine: { done, left, at } with at 0 until there is something to count from. Hours are walking time, without stops. */
export function arrivals(legs, mine, now) {
  const out = [];
  let t = mine.at || now;
  for (let k = mine.done; k < legs.length; k++) {
    const h = legs[k].hours;
    t = h && t !== null ? Math.max(now, t + h * (k === mine.done ? mine.left : 1) * HOUR) : null; // behind time, so the rest moves back too
    out[k] = t;
  }
  return out;
}

/** What to write in a hut book, as [heading, words] pairs, from what DOC asks for: who, when, and the planned way in detail. */
export function bookLines({ names, arrived, from, staying, leaving, ahead, due }) {
  const chain = (legs) => legs.map((l) => `${l.toName}${l.way?.names.length ? ` by ${l.way.names.slice(0, 3).join(' and ')}` : ''}`).join(', then ');
  return [
    ['Who', names || ''], ['Arrived', arrived], ['Came from', from], ['Leaving', staying ? leaving : 'Today, passing through'],
    ...ahead.map(([when, legs]) => [when, legs.length ? chain(legs) : 'Rest day']), ['Out by', due],
  ].filter(([k, v]) => v || k === 'Who');
}

export function createToday({ esc, plural, metres, hrs, huts, planLegs, hoursOf, tidesOn, badge, alerts, outNow, isBagged, gps, need, redraw }) {
  const kmh = (n) => `${Math.round(n / 5) * 5} km/h`, deg = (n) => `${Math.round(n) || 0}°`, mm = (n) => `${n > 0 && n < 1 ? '<1' : Math.round(n)} mm`;
  const clock = (ms) => new Date(ms).toLocaleTimeString('en-NZ', { timeZone: 'Pacific/Auckland', hour: 'numeric', minute: '2-digit' });
  const named = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(`${d}T12:00`).toLocaleDateString('en-NZ', o);
  const hour = (h) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
  const iso = (ms = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(ms);
  const isHut = (p) => !!p && huts.some((h) => h.id === p.id);
  let held = null, wx = null, finding = false, trouble = '', looked = 0;

  /** Where this person is up to, kept on this device. It starts again each day. */
  function mineOf(p, date) {
    if (held?.id !== p.id) {
      let s = null;
      try { s = JSON.parse(localStorage.getItem(`today:${p.id}`)); } catch { /* storage blocked */ }
      held = { names: '', ...s, id: p.id };
    }
    if (held.date !== date) held = { id: p.id, names: held.names, date, done: 0, left: 1, at: 0, times: {}, off: 0 };
    return held;
  }
  function keep() { try { localStorage.setItem(`today:${held.id}`, JSON.stringify(held)); } catch { /* storage full or blocked */ } }
  function legsOn(p, day) {
    return planLegs(p).filter((l) => l.day === day && (l.leg.from || l.leg.to)).map((l) => ({ ...l, fromName: l.leg.from || 'your start', toName: l.leg.to || 'the next stop', hours: hoursOf(l) }));
  }
  /** Everything about the day being shown. Before a trip it shows the first day as it will look. */
  function dayFor(p, now = Date.now()) {
    const today = iso(now), i = dayOf(p, today), live = i >= 0, day = Math.max(0, i), date = live ? today : p.start || today;
    const legs = legsOn(p, day), mine = live ? mineOf(p, date) : { done: 0, left: 1, at: 0, times: {}, off: 0, names: '' };
    mine.done = Math.min(mine.done, legs.length); // the plan may have been changed
    const from = live ? now : nzTime(date, 8).getTime();
    return { live, day, date, legs, mine, now: from, due: arrivals(legs, mine, from) };
  }

  // ---- Finding the place -----------------------------------------------------
  function take(p, fix) {
    const { live, legs, mine } = dayFor(p);
    if (!live || !legs.length) return;
    const got = locate(legs, mine.done, fix), now = Date.now();
    if (got.off !== undefined) mine.off = Number.isFinite(got.off) ? got.off : -1;
    else {
      for (let k = mine.done + 1; k <= got.done; k++) mine.times[k] = k === got.done && got.left === 1 ? now : 0; // passed at some time not known
      Object.assign(mine, { done: got.done, left: got.left, at: now, off: 0 });
    }
    keep();
  }
  async function find(p, asked = true) {
    if (finding || (!asked && Date.now() - looked < 120000)) return;
    looked = Date.now(); finding = asked; trouble = '';
    if (asked) redraw();
    const [fix] = await Promise.all([gps.here ?? position(), need(p.region).catch(() => {})]); // the tracks have to be here to be placed on
    finding = false;
    if (fix) take(p, fix); else if (asked) trouble = 'No position yet. Allow location for this site, and stand where there is open sky. Or tap the last place you reached.';
    redraw();
  }
  /** Finds the place without being asked, but only for someone who has already allowed it. */
  async function quietly(p) {
    if (dayOf(p, iso()) < 0) return;
    const ok = gps.here || (await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null))?.state === 'granted';
    if (ok) await find(p, false);
  }
  function reached(p, k) {
    const { live, mine } = dayFor(p);
    if (!live) return;
    for (const j of Object.keys(mine.times)) if (+j > k) delete mine.times[j];
    if (k) mine.times[k] = Date.now();
    Object.assign(mine, { done: k, left: 1, at: Date.now(), off: 0 });
    keep(); trouble = ''; redraw();
  }

  // ---- Weather ---------------------------------------------------------------
  const spotsOn = (legs) => legs.flatMap((l) => [l.way?.top && { lat: l.way.top[0], lon: l.way.top[1], alt: l.way.top[2] }, ...[l.from, l.to].filter((x) => x?.alt)]).filter(Boolean);
  const topOf = (legs) => spotsOn(legs).reduce((a, b) => (!a || b.alt > a.alt ? b : a), null);
  async function weather(p) {
    const top = topOf(dayFor(p).legs), key = top && `${top.lat},${top.lon}`;
    if (!top || (wx?.key === key && (wx.busy || isFresh(wx.at) || !navigator.onLine || Date.now() - wx.tried < RETRY))) return;
    const mine = wx = { ...(wx?.key === key ? wx : { at: 0, data: null }), key, busy: true, tried: Date.now(), alt: top.alt };
    const show = (f) => { if (wx === mine && f.at > mine.at) { Object.assign(mine, { at: f.at, data: f.data }); redraw(); } };
    const saved = await savedFor(top).catch(() => null);
    if (saved?.close) show(saved);
    if (navigator.onLine && !isFresh(mine.at)) await forecastsFor([top]).then((f) => { if (!f.saved) show({ at: f.at, data: f.list[0] }); }).catch(() => {});
    mine.busy = false;
    if (wx === mine) redraw();
  }
  function weatherHtml({ date, live, legs }) {
    const top = topOf(legs), head = '<h3>Weather on the tops today</h3>';
    if (!top) return '';
    if (!wx?.data) return `${head}<p>${wx?.busy !== false ? 'Looking for the forecast…' : `No forecast for here is saved on this device.${live ? ' It needs reception.' : ''}`}</p>`;
    const d = readDays(wx.data, wx.alt, nzHour()).find((x) => x.date === date);
    if (!d) return `${head}<p>${live ? 'The saved forecast does not cover the rest of today.' : 'The forecast does not reach this day yet.'}</p>`;
    const word = WORDS[d.code] ?? 'mixed weather', stale = Date.now() - wx.at > 12 * HOUR;
    return `${head}<div class="td-wx">${picture(d.code)}<p><b>${word[0].toUpperCase()}${word.slice(1)}</b><small>Gusts to ${kmh(d.gust)}, ${mm(d.rain)} of rain, at ${metres(wx.alt)}</small></p>${badge(d.grade)}</div>
      ${d.why.length ? `<ul class="why">${d.why.map((w) => `<li>${w}</li>`).join('')}</ul>` : ''}
      <div class="hours" tabindex="0" role="group" aria-label="Today, every three hours">${d.parts.map((x) => `<div><small>${hour(x.hour)}</small>${picture(x.code, x.hour < 6 || x.hour >= 21)}<b>${deg(x.temp)}</b><small>${mm(x.rain)}</small><small>${Math.round(x.wind / 5) * 5}<i> km/h</i></small></div>`).join('')}</div>
      <p><small>Forecast from ${ago(wx.at)}.${stale ? ' <b>That is old, so trust the sky more.</b>' : ''}</small></p>`;
  }

  // ---- Drawing ---------------------------------------------------------------
  /** The sun's path over the day, with the sun where it is now and a hut at each time of arrival. */
  function light({ live, date, legs, due, now, mine }) {
    const spot = legs.at(-1)?.to ?? legs.find((l) => l.from)?.from;
    if (!spot) return '';
    const { rise, set } = daylight(date, spot.lat, spot.lon), sunset = nzTime(date, set).getTime(), sunrise = nzTime(date, rise).getTime();
    const W = 340, H = 104, base = 78, from = sunrise - HOUR, to = sunset + 2.5 * HOUR, x = (t) => 8 + (Math.min(to, Math.max(from, t)) - from) / (to - from) * (W - 16);
    const high = (t) => sunAt(new Date(t), spot.lat, spot.lon).alt, peak = high((sunrise + sunset) / 2), y = (t) => base - high(t) / peak * 60;
    const arc = Array.from({ length: 41 }, (_, i) => from + (to - from) * i / 40).map((t) => `${x(t).toFixed(1)} ${Math.min(H, y(t)).toFixed(1)}`).join('L');
    const last = due.at(-1), left = sunset - now, late = last && last > sunset, close = last && !late && last > sunset - HOUR;
    const marks = legs.map((l, k) => (due[k] && isHut(l.to) ? `<path transform="translate(${x(due[k]).toFixed(1)} ${base - 1}) scale(.5)" d="M0-19-18-3h5V10h26V-3h5z" fill="${late && due[k] > sunset ? '#c8261b' : '#f2622e'}" stroke="#fff" stroke-width="2.5"/>` : '')).join('');
    const say = !live ? `Sunrise ${clock(sunrise)}` : now < sunrise ? `Sunrise ${clock(sunrise)}` : left > 0 ? `${hrs(left / HOUR)} of daylight left` : 'The sun has set';
    return `<h3>Sunset ${clock(sunset)}</h3><p>${say}.${late && mine.done < legs.length ? ` <b class="warned">At this pace you get to ${esc(legs.at(-1).toName)} after dark, about ${clock(last)}.</b>` : close ? ` <b class="warned">That is within an hour of when you get in.</b>` : ''}</p>
      <svg class="td-sun" viewBox="0 0 ${W} ${H}" role="img" aria-label="The sun's path today, and when you should reach each hut"><defs><linearGradient id="td-sky" x1="0" x2="1"><stop offset="0" stop-color="#33506a"/><stop offset=".12" stop-color="#eaa66b"/><stop offset=".3" stop-color="#8fbccb"/><stop offset=".62" stop-color="#8fbccb"/><stop offset=".82" stop-color="#ee8f57"/><stop offset=".9" stop-color="#4c4a6b"/><stop offset="1" stop-color="#1b2c40"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#td-sky)"/><path d="M${arc}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.5" stroke-dasharray="3 4"/>
      <path d="M0 ${base}l28-7 26 5 34-9 30 8 40-6 36 7 44-9 38 8 30-5 34 8V${H}H0z" fill="#14281f"/>${live && now > from && now < sunset ? `<circle cx="${x(now).toFixed(1)}" cy="${Math.min(base, y(now)).toFixed(1)}" r="8" fill="#fff0bd" stroke="#f3c54b" stroke-width="3"/>` : ''}${marks}
      <g fill="#f3e6c4" font-family="Barlow Condensed, sans-serif" font-weight="600" font-size="14"><text x="${x(sunrise).toFixed(1)}" y="98" text-anchor="middle">${clock(sunrise)}</text><text x="${x(sunset).toFixed(1)}" y="98" text-anchor="middle">${clock(sunset)}</text></g></svg><small>Under trees and behind ridges it gets dark sooner.</small>`;
  }
  /** The tide places still ahead today, with when each should be reached. */
  function tideHtml({ live, date, legs, mine, due }) {
    const reach = ({ index, done }) => {
      if (live && (index < mine.done || (index === mine.done && done !== null && done < 1 - mine.left))) return undefined; // behind
      return done === null || !due[index] ? null : due[index] - (1 - done) * legs[index].hours * HOUR;
    };
    return tidesOn(date, legs, reach);
  }
  function hero(p, { live, day, date, legs, mine, due, now }) {
    const next = legs[mine.done], at = mine.done ? legs[mine.done - 1].to : legs[0]?.from, place = next?.to ?? at, hut = place && huts.find((h) => h.id === place.id), region = regionById(p.region);
    const pic = hut && hut.art !== false ? [paintingOf(hut), `${ART}huts/${hut.id}.webp`] : region?.poster !== false ? [`${ART}posters/${p.region}.webp`] : [];
    const t = next && due[mine.done], togo = t && (t - now) / HOUR, started = mine.at > 0, over = `Day ${day + 1} of ${p.days.length}, ${named(date, { weekday: 'long', day: 'numeric', month: 'short' })}`;
    let big, small;
    if (!legs.length) { big = 'Rest day'; small = 'Nothing planned to walk.'; } else if (!next) { big = `At ${esc(at?.name ?? legs.at(-1).toName)}`; small = 'That is today\'s walking done.'; } else {
      big = !togo ? 'On the way' : started && togo < 0.05 ? 'Any minute' : hrs(Math.max(1 / 12, Math.round(togo * 12) / 12));
      small = `to ${esc(next.toName)}${t ? `, about ${clock(t)}${started ? '' : live ? ' if you set off now' : ' if you set off at 8 am'}` : '. Add hours to the plan to see a time.'}`;
    }
    const fade = 'linear-gradient(#0c161133,#0c161100 35%,#0c1611f2)';
    return `<section class="td-hero${hut ? '' : ' wide'}" style="background-image:${[fade, ...pic.map((u) => `url('${u}')`)].join()}"><small>${esc(over)}</small><div><b>${big}</b><p>${small}</p></div></section>`;
  }
  function stops({ live, legs, mine, due }) {
    if (!legs.length) return '';
    const row = (k, name, place, sub) => {
      const past = k < mine.done, here = live && k === mine.done && mine.left === 1 && mine.at > 0;
      return `<li class="${past ? 'past' : here ? 'here' : ''}"><button ${live ? `data-reached="${k}"` : 'disabled'} ${here ? 'aria-current="step"' : ''}><i class="${isHut(place) ? 'stay' : ''}"></i><span><strong>${esc(name)}</strong><small>${sub}</small></span></button></li>`;
    };
    return `<h3>Today's way</h3><div id="td-prof"></div><ol class="td-stops">${row(0, legs[0].fromName, legs[0].from, mine.done === 0 && mine.at && mine.left < 1 ? 'Left' : 'Start')}${legs.map((l, i) => {
      const k = i + 1, been = mine.times[k];
      const facts = [l.way && `${l.way.km.toFixed(1)} km`, l.way && `${metres(l.way.up)} up, ${metres(l.way.down)} down`, l.hours && hrs(l.hours)].filter(Boolean).join(', ');
      return row(k, l.toName, l.to, [k <= mine.done ? (been ? `Reached ${clock(been)}` : 'Passed') : due[i] && `<b>${clock(due[i])}</b>`, facts].filter(Boolean).join('. '));
    }).join('')}</ol>${live ? '<p><small>Times are walking only, so add your stops. Tap a place when you reach it, or to go back to it.</small></p>' : ''}`;
  }
  /** The entry for the hut someone is at, or else the next one on the way. */
  function book(p, { live, day, date, legs, mine, due, now }) {
    let k = mine.done;
    const hereNow = k > 0 && mine.left === 1 && isHut(legs[k - 1]?.to);
    if (!hereNow) { k = legs.findIndex((l, i) => i >= mine.done && isHut(l.to)) + 1; if (!k) return ''; }
    const leg = legs[k - 1], last = k === legs.length, more = p.days.length - 1 > day, at = hereNow ? mine.times[k] : due[k - 1];
    const ahead = [[last ? '' : 'Today', legs.slice(k)], ...p.days.slice(day + 1).map((_, i) => [named(addDay(date, i + 1), { weekday: 'long' }), legsOn(p, day + 1 + i)])].filter(([w]) => w);
    const lines = bookLines({
      names: mine.names || p.party || '', arrived: `${named(date)}${at ? `, ${hereNow ? '' : 'about '}${clock(at)}` : ''}`, from: leg.fromName, staying: last,
      leaving: more ? named(addDay(date, 1)) : named(date), ahead, due: p.due ? tellTime(p.due) : named(addDay(p.start || date, p.days.length - 1)),
    });
    return `<h3>For the hut book</h3><p>Copy this into the book at ${esc(leg.toName)}, even if you are only passing. It tells searchers where to look.</p>
      <dl class="td-book">${lines.map(([t, v]) => `<div><dt>${esc(t)}</dt><dd${t === 'Who' ? ' id="td-who"' : ''}>${esc(v || 'Everyone\'s names')}</dd></div>`).join('')}<div class="self"><dt>Then add</dt><dd>The weather, anything others should know about the track, and your hut pass number if you have one</dd></div></dl>
      ${live ? `<label for="td-names">How many of you, and your names</label><input id="td-names" value="${esc(mine.names || p.party || '')}" placeholder="2 people: names">` : ''}<p><small>Anyone can read a hut book, so leave out phone numbers and health details.</small></p>`;
  }
  function view(p, others) {
    const d = dayFor(p), { live, legs, mine } = d, at = live && mine.done && mine.left === 1 ? legs[mine.done - 1].to : null;
    const closed = alerts().onPlan(legs).slice(0, 4), hut = isHut(at) && !isBagged(at.id) ? at : null;
    return `<button class="back" data-toplan>The whole plan</button><h2>${esc(p.name || 'Today')}</h2>
      ${live ? '' : `<p>${p.start ? `This is how the page will look on day 1. It comes up by itself on ${named(p.start)}.` : 'Set the first day on the plan, and this comes up by itself on the day.'}</p>`}
      ${hero(p, d)}
      ${live && mine.done < legs.length ? `<button class="alt" data-locate ${finding ? 'disabled' : ''}>${finding ? 'Finding you…' : 'Work it out from where I am'}</button>` : ''}
      ${trouble ? `<div class="msg" role="status"><p>${trouble}</p></div>` : ''}
      ${mine.off ? `<p class="access">${mine.off > 0 ? `You are ${mine.off < 1000 ? `${Math.round(mine.off / 50) * 50} m` : `${(mine.off / 1000).toFixed(1)} km`} from the rest of today's way` : 'Today\'s way has no mapped track to place you on'}, so this still counts from ${esc(mine.done ? legs[mine.done - 1].toName : legs[0].fromName)}${mine.at ? ` at ${clock(mine.at)}` : ''}.</p>` : ''}
      ${hut ? `<button class="go" data-bag="${hut.id}">Bag ${esc(hut.name)}</button>` : ''}
      ${live ? outNow(p) : ''}
      ${stops(d)}${closed.length ? `<h3>${plural(closed.length, 'DOC alert')} today</h3><ul class="why">${closed.map((a) => `<li>${esc(alerts().words(a))}</li>`).join('')}</ul>` : ''}
      ${tideHtml(d)}${light(d)}${weatherHtml(d)}${book(p, d)}
      ${others.length ? `<h3>Also today</h3>${others.map((o) => `<button class="alt" data-today="${esc(o.id)}">${esc(o.name || 'Untitled plan')}</button>`).join('')}` : ''}
      <button class="alt" data-sos="first">Emergency guide</button>
      <p><small>Worked out from the map and your plan, so use it beside a paper map, not in place of one.</small></p>`;
  }
  const shapes = new Map();
  /** Draws the heights of today's way with the huts and this person on it. Left out when some of it has no mapped track. */
  async function drawProfile(p) {
    const { legs, mine, live } = dayFor(p);
    if (!legs.length || !legs.every((l) => l.way)) return;
    const key = `${p.region}|${legs.map((l) => `${l.from.id}>${l.to.id}>${l.way.km.toFixed(2)}`).join()}`;
    if (!shapes.has(key)) {
      const region = regionById(p.region), grid = await loadHeights(p.region).catch(() => null);
      if (!grid) return;
      const pts = [], ends = [0];
      let km = 0;
      for (const l of legs) {
        const way = l.way.parts.flatMap((x) => x.points);
        way.forEach((q, i) => { if (i) km += distance(...way[i - 1], ...q) / 1000; const alt = heightIn(grid, region, q[0], q[1]); if (alt !== null) pts.push([km, alt]); });
        ends.push(km);
      }
      shapes.set(key, { pts, ends, km });
    }
    const box = document.getElementById('td-prof'), { pts, ends, km } = shapes.get(key);
    if (!box || pts.length < 3 || !km) return;
    const W = 340, H = 110, lo = Math.min(...pts.map((q) => q[1])), hi = Math.max(...pts.map((q) => q[1])), span = Math.max(150, hi - lo), x = (v) => 10 + v / km * (W - 20), y = (v) => H - 16 - (v - lo) / span * 58;
    const altAt = (v) => pts.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a))[1], line = pts.map((q) => `${x(q[0]).toFixed(1)} ${y(q[1]).toFixed(1)}`).join('L');
    const me = mine.done < legs.length ? ends[mine.done] + placeOn(legs[mine.done].way, mine.left) * (ends[mine.done + 1] - ends[mine.done]) : km, top = pts.reduce((a, b) => (b[1] > a[1] ? b : a));
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Heights along today's way, ${metres(lo)} to ${metres(hi)}"><defs><clipPath id="td-gone"><rect width="${x(me).toFixed(1)}" height="${H}"/></clipPath></defs>
      <path d="M${line}L${x(km)} ${H}L10 ${H}Z" class="land"/>${live ? `<path d="M${line}L${x(km)} ${H}L10 ${H}Z" class="gone" clip-path="url(#td-gone)"/>` : ''}<path d="M${line}" class="edge"/>
      <text x="${Math.min(W - 28, Math.max(28, x(top[0])))}" y="13" text-anchor="middle">${metres(top[1])}</text>
      ${ends.map((e, k) => { const s = k ? legs[k - 1].to : legs[0].from; return isHut(s) ? `<path transform="translate(${x(e).toFixed(1)} ${(y(altAt(e)) - 7).toFixed(1)}) scale(.5)" d="M0-19-18-3h5V10h26V-3h5z" class="h"/>` : `<circle cx="${x(e).toFixed(1)}" cy="${y(altAt(e)).toFixed(1)}" r="4" class="r"/>`; }).join('')}
      ${live && mine.at ? `<circle cx="${x(me).toFixed(1)}" cy="${y(altAt(me)).toFixed(1)}" r="6" class="me"/>` : ''}</svg>`;
  }
  /** After the page is on the screen: the drawing, and the weather if it is not here yet. */
  function shown(p) { drawProfile(p).catch(() => {}); weather(p).catch(() => {}); }
  function names(p, text) { const { mine } = dayFor(p); mine.names = text.slice(0, 300); keep(); const w = document.getElementById('td-who'); if (w) w.textContent = text || 'Everyone\'s names'; }
  /** The button that leads here from the lists while a tramp is under way. */
  function button(plans) {
    const p = underWay(plans, iso())[0];
    if (!p) return '';
    const { day, legs } = dayFor(p), to = legs.at(-1)?.toName;
    return `<button class="td-open" data-today="${esc(p.id)}"><span><strong>${esc(p.name || 'Your tramp')}</strong><small>Day ${day + 1} of ${p.days.length}${to ? `, to ${esc(to)}` : ''}</small></span><b>Today</b></button>`;
  }
  return { view, shown, find, quietly, reached, names, button, current: (plans) => underWay(plans, iso()) };
}
/** How far along a way's length someone is when this share of its walking time is left. */
export function placeOn(way, left) {
  const long = way.parts.map((p) => p.points.reduce((n, q, i) => (i ? n + distance(...p.points[i - 1], ...q) : 0), 0)), hours = way.parts.reduce((n, p) => n + p.hours, 0) || 1, all = long.reduce((a, b) => a + b, 0) || 1;
  let gone = (1 - left) * hours, km = 0;
  for (const [i, p] of way.parts.entries()) { const f = Math.min(1, gone / (p.hours || 1e-9)); km += long[i] * f; gone -= p.hours * f; if (f < 1) break; }
  return km / all;
}
