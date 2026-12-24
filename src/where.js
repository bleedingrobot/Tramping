// Where this weekend? Sets the forecast beside the new huts in each area someone would drive to, and puts the best trips first.
import { forecastsOver } from './ahead.js';
import { HOME, keptAreas } from './areas.js';
import { nzHour, picture, readDays } from './forecast.js';
import { REGIONS } from './geo.js';
import { paintingOf } from './look/moods.js';
import { ago } from './ready.js';
import { dayTops, suggestTrips, worth } from './suggest.js';
import { DAYS_AHEAD } from './weather.js';

const KEY = 'drive-areas', IDEAS = 10; // trips to weigh up in each area
const SAY = ['Looks good', 'Think twice', 'Bad weather'];

const later = (date, n) => { const d = new Date(`${date}T12:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** The Saturday to look at first: today if it is one, or else the next. On a Sunday that is today, as the weekend is still on. */
export function weekendFrom(today) {
  const day = new Date(`${today}T12:00Z`).getUTCDay();
  return day ? later(today, 6 - day) : today;
}
/**
 * How a trip's weather looks from one day of its forecast: days[i] is the list of readDays() for the high point of day i.
 * Null if any day is out of reach.
 */
export function weigh(days, start) {
  const out = days.map((list, i) => { const date = later(start, i); return list?.find((d) => d.date === date) ?? null; });
  if (out.some((d) => !d)) return null;
  return { days: out, grade: Math.max(...out.map((d) => d.grade)), rough: out.reduce((n, d) => n + d.gust + 2 * d.rain, 0) / out.length };
}
/**
 * An area's square in the table: the best weather any of its trips has from a start day, or null.
 * An area with no trip to show goes by the weather at one place in it, list, for as many days as the trip would take.
 */
export function gradeFrom(trips, list, nights, start) {
  const grades = (trips.length ? trips.map((x) => x.days) : [Array(nights + 1).fill(list)]).map((days) => weigh(days, start)?.grade).filter((g) => g !== undefined);
  return grades.length ? Math.min(...grades) : null;
}
/** The best trips for a start day, no more than two from any area. ideas: [{ region, t, days }]. */
export function bestTrips(ideas, start, count = 6) {
  const all = ideas.map((x) => ({ ...x, wx: weigh(x.days, start) })).filter((x) => x.wx);
  const value = (x) => worth(x.t) / (1 + x.wx.rough / 100), used = {};
  return all.sort((a, b) => a.wx.grade - b.wx.grade || value(b) - value(a))
    .filter((x) => (used[x.region] = (used[x.region] ?? 0) + 1) <= 2).slice(0, count);
}

export function createWhere({ esc, plural, hrs, isoDay, badge, links, hutOf, networks, need, inRegion, isBagged, isShut, pace, startName, startOf, carNote, trip, redraw }) {
  let areas = keptAreas().length && keptAreas().length <= 8 ? keptAreas() : HOME;
  try { const saved = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(saved)) areas = saved.filter((id) => REGIONS.some((r) => r.id === id)); } catch { /* storage blocked */ }
  let start = '', choosing = false, busy = '', weather = null, lost = [], shown = [], turn = 0;
  let made = { key: '', ideas: [], spare: new Map() };
  const nameOf = (id) => REGIONS.find((r) => r.id === id).name;
  const today = () => isoDay(new Date());

  /** Gets the tracks and forecast for the areas chosen. The newest call wins. */
  async function load() {
    const mine = ++turn, list = [...areas];
    busy = 'Looking at the tracks and the forecast…'; redraw();
    const got = await Promise.allSettled(list.map(need)), wx = list.length ? await forecastsOver(list) : null;
    if (mine !== turn) return;
    lost = list.filter((_, i) => got[i].status === 'rejected');
    weather = wx; made.key = ''; busy = '';
    redraw();
  }
  /** Trips worth doing in each area, with the forecast for every day of them. */
  function ideas() {
    const p = pace() ?? 1, hour = nzHour(), key = [areas, trip.nights, trip.dayHours, p.toFixed(3), hour, areas.map((id) => !!networks[id]), areas.flatMap(inRegion).map((h) => +isBagged(h.id) + 2 * isShut(h)).join('')].join('|');
    if (made.key === key || !weather) return made.ideas;
    const read = new Map();
    const daysAt = (id, pt) => {
      if (!pt) return null;
      const k = `${pt.lat},${pt.lon},${pt.alt}`;
      if (!read.has(k)) { const f = weather.of(id, pt); read.set(k, f && readDays(f, pt.alt, hour)); }
      return read.get(k);
    };
    made = { key, ideas: areas.filter((id) => networks[id]).flatMap((region) => suggestTrips(networks[region], { huts: inRegion(region).filter((h) => !isShut(h)), isBagged, nights: trip.nights, dayHours: trip.dayHours, pace: p, count: IDEAS })
      .map((t) => ({ region, t, days: dayTops(t, hutOf).map((pt) => daysAt(region, pt)) }))), spare: new Map() };
    for (const id of areas) if (!made.ideas.some((x) => x.region === id)) { const at = inRegion(id).reduce((a, b) => (b.alt > a.alt ? b : a)), list = daysAt(id, at); if (list) made.spare.set(id, { at, list }); }
    return made.ideas;
  }

  const kmh = (n) => `${Math.round(n / 5) * 5} km/h`, mm = (n) => (n > 0 && n < 1 ? 'Under 1 mm' : `${Math.round(n)} mm`);
  const day = (d, o) => new Date(`${d}T12:00`).toLocaleDateString('en-NZ', o);
  const lastStart = () => later(today(), DAYS_AHEAD - 1 - trip.nights);
  /** The best weather among an area's trips for each start day, as a table with a button for each day. */
  function table(all) {
    const cell = (id, date) => gradeFrom(all.filter((x) => x.region === id), made.spare.get(id)?.list, trip.nights, date);
    const dates = Array.from({ length: DAYS_AHEAD }, (_, i) => later(today(), i));
    return `<div class="compare"><div class="names" aria-hidden="true"><span></span>${areas.map((id) => `<span>${esc(nameOf(id))}</span>`).join('')}</div><div class="cols" tabindex="0" role="group" aria-label="First day of the trip">${dates.map((date) => {
      const grades = areas.map((id) => cell(id, date)), off = date > lastStart(), wd = day(date, { weekday: 'short' });
      return `<button data-wherestart="${date}" class="${/Sat|Sun/.test(wd) ? 'we' : ''}" aria-pressed="${date === start}" ${off ? 'disabled' : ''} aria-label="${day(date, { weekday: 'long', day: 'numeric', month: 'long' })}. ${areas.map((id, i) => `${esc(nameOf(id))}: ${grades[i] === null ? 'nothing to show' : SAY[grades[i]].toLowerCase()}`).join(', ')}"><span><b>${wd}</b><small>${+date.slice(8)}</small></span>${grades.map((g) => `<span>${g === null ? '<i>–</i>' : badge(g)}</span>`).join('')}</button>`;
    }).join('')}</div></div>`;
  }
  function card(x, i) {
    const names = x.t.huts.map((id) => hutOf(id)), lead = names.reduce((a, b) => (b.alt > a.alt && b.art !== false ? b : a)), end = startOf(x.t, x.region), rough = x.t.routeKm;
    return `<li><button class="idea" data-wheretrip="${i}">${lead.art === false ? '' : `<span class="pic"><img src="${paintingOf(lead, { night: false, snowLine: null })}" alt="" loading="lazy"></span>`}
      <span class="top">${badge(x.wx.grade)}<span><strong>${names.map((h) => esc(h.name)).join(', ')}</strong><small>${esc(nameOf(x.region))}, ${plural(names.length, 'new hut')}</small></span></span>
      <span class="sky">${x.wx.days.map((d) => `<span>${picture(d.code)}<span><b>${day(d.date, { weekday: 'short' })}</b><small>${mm(d.rain)}<br>${kmh(d.gust)}</small></span></span>`).join('')}</span>
      <small>From ${esc(startName(x.t, x.region))}. ${x.t.km.toFixed(0)} km, about ${hrs(Math.round(x.t.hours * 4) / 4)}${x.t.days.length > 1 ? ` over ${x.t.days.length} days` : ''}.${rough > 0.5 ? ` ${rough.toFixed(0)} km is on routes or unofficial tracks.` : ''}${carNote(end) ? ` <b>${carNote(end)}.</b>` : ''}${x.wx.grade ? ` ${[...new Set(x.wx.days.flatMap((d) => d.why))].join('. ')}.` : ''}</small></button></li>`;
  }
  /** A better start day than this one, if there is one. */
  function calmer(all, than) {
    for (let d = today(); d <= lastStart(); d = later(d, 1)) { const [b] = d === start ? [] : bestTrips(all, d, 1); if (b && b.wx.grade < than) return { d, grade: b.wx.grade }; }
    return null;
  }
  function picker() {
    const chip = (r) => `<button data-wherearea="${r.id}" aria-pressed="${areas.includes(r.id)}">${esc(r.name)}</button>`, near = REGIONS.filter((r) => choosing || areas.includes(r.id));
    return `<h3>Where would you drive to?</h3><div class="mine" role="group" aria-label="Areas to compare">${near.map(chip).join('')}<button class="more-areas" data-whereall aria-expanded="${choosing}">${choosing ? 'Done' : 'Change'}</button></div>`;
  }
  function view() {
    if (!start || start < today()) start = weekendFrom(today());
    if (start > lastStart()) start = lastStart();
    const seg = (key, list) => `<div class="seg">${list.map(([v, t]) => `<button data-trip="${key},${v}" aria-pressed="${trip[key] === v}">${t}</button>`).join('')}</div>`;
    const all = ideas(), blind = weather ? areas.filter((id) => networks[id] && !lost.includes(id) && !weather.of(id, inRegion(id)[0])) : [];
    shown = bestTrips(all, start);
    const best = shown[0], better = best?.wx.grade ? calmer(all, best.wx.grade) : null, old = weather?.at && Date.now() - weather.at > 6 * 3600e3;
    const list = (ids) => ids.map((id) => esc(nameOf(id))).join(', ');
    return `<button class="back" data-back>All plans</button><h2>Where this weekend?</h2>
      ${busy ? `<div class="msg" role="status"><p>${busy}</p></div>` : ''}
      ${weather && areas.length ? table(all) : ''}
      ${weather?.at ? `<p><small>The best weather for a trip to a new hut, by its first day. Forecast fetched ${ago(weather.at)}.${old ? ` <b>That is old, so trust it less.</b>` : ''}${[...made.spare].filter(([id]) => networks[id]).map(([id, { at }]) => ` No trip to a new hut fits in ${esc(nameOf(id))}, so its row is the weather at ${esc(at.name)}.`).join('')}</small></p>` : ''}
      ${lost.length ? `<div class="msg"><p>The tracks for ${list(lost)} are not on this device. Open this page again when you have reception.</p></div>` : ''}
      ${blind.length && !busy ? `<div class="msg"><p>The forecast for ${list(blind)} did not arrive, and none is saved on this device. Try again when you have reception.</p><p><button class="link" style="color:inherit" data-whereagain>Try again</button></p></div>` : ''}
      ${better ? `<button class="swap" data-wherestart="${better.d}">${badge(better.grade)}<span><b>${day(better.d, { weekday: 'long', day: 'numeric', month: 'short' })} is better</b><small>Tap to see trips that start then</small></span></button>` : ''}
      ${shown.length ? `<h3>${trip.nights ? 'Leaving' : 'On'} ${day(start, { weekday: 'long', day: 'numeric', month: 'long' })}</h3><ul class="ideas">${shown.map(card).join('')}</ul>` : weather && areas.length && !busy && !blind.length ? '<p>No trip to a new hut fits. Try more nights, longer days or another area.</p>' : areas.length ? '' : '<p>Choose at least one area below.</p>'}
      <h3>Nights</h3>${seg('nights', [[0, 'Day trip'], [1, '1'], [2, '2'], [3, '3']])}
      <h3>Longest day</h3>${seg('dayHours', [[5, '5 h'], [7, '7 h'], [9, '9 h']])}
      ${picker()}
      <p><small>Rivers are not counted here. Save a trip as a plan, then use its go or no-go check just before you leave.</small></p>${links()}`;
  }
  return {
    view, load, trip: (i) => shown[i], get start() { return start; },
    day(d) { start = d; },
    choose() { choosing = !choosing; },
    toggle(id) {
      areas = areas.includes(id) ? areas.filter((x) => x !== id) : REGIONS.map((r) => r.id).filter((x) => x === id || areas.includes(x));
      try { localStorage.setItem(KEY, JSON.stringify(areas)); } catch { /* storage blocked */ }
      return load();
    },
  };
}
