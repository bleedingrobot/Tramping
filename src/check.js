// The page that shows the go or no-go check for a plan, better days for it, and trips with better weather.
import rivers from './data/rivers.json' with { type: 'json' };
import { keptAreas } from './areas.js';
import { councilLinks } from './councils.js';
import { REGIONS } from './geo.js';
import { dayTops, suggestTrips } from './suggest.js';
import { flowsFor, forecastsFor } from './ahead.js';
import { ago } from './ready.js';
import { DOC_PAGE, isClosure, isHazard } from './alerts.js';
import { DAYS_AHEAD, dayAt, gradeDay, riversNear } from './weather.js';

const ICON = ['<path d="M5 12l5 5 9-10"/>', '<path d="M12 4v10M12 18.5v.5"/>', '<path d="M6 6l12 12M18 6L6 18"/>'];
export const badge = (g) => `<span class="badge g${g}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[g]}</svg></span>`;
const SAY = ['Looks good so far', 'Think twice', 'No-go'], OLD = 6 * 3600e3;

export function createCheck({ esc, plural, when, metres, hrs, addDays, isoDay, huts, networks, need, isBagged, planLines, planLegs, inRegion, hutOf, isShut, alerts, tidesOn, carefulOn = () => '', redraw }) {
  const seen = new Map(); // plan id -> the last check, also kept on the device for when there is no reception
  const recall = (p) => { if (!seen.has(p.id)) { try { const c = JSON.parse(localStorage.getItem(`check:${p.id}`)); if (c) seen.set(p.id, c); } catch { /* none kept */ } } return seen.get(p.id); };
  let busy = '', trouble = '';

  /** The highest place on each day: on the track itself when it is known, or a hut or road end. */
  function tops(p) {
    return p.days.map((d) => {
      const spots = planLines({ ...p, days: [d] }).flatMap((l) => [l.way?.top && { lat: l.way.top[0], lon: l.way.top[1], alt: l.way.top[2] }, ...[l.from, l.to].filter((x) => x.alt).map((x) => ({ lat: x.lat, lon: x.lon, alt: x.alt }))]).filter(Boolean);
      return spots.length ? spots.reduce((a, b) => (b.alt > a.alt ? b : a)) : null;
    });
  }
  /** Grades a run of days. points and forecasts line up with the days; a day with no point is left out. */
  function gradeTrip(points, forecasts, start) {
    const days = points.map((pt, i) => {
      if (!pt) return null;
      const date = addDays(start, i), w = dayAt(forecasts[i], date, pt.alt), before = dayAt(forecasts[i], addDays(date, -1), pt.alt);
      if (!w || date < isoDay(new Date())) return { date, far: true };
      return { date, ...w, ...gradeDay(w, before?.rain ?? 0), noRain: !before };
    });
    const known = days.filter((d) => d && !d.far);
    return { days, whole: known.length > 0 && known.length === days.filter(Boolean).length, grade: Math.max(0, ...known.map((d) => d.grade)), rough: known.reduce((s, d) => s + d.gust + d.rain, 0) };
  }
  async function fetchFor(lists) { // one request, with a day's point left empty where there is none
    const points = lists.flat().filter(Boolean), got = points.length ? await forecastsFor(points) : { at: Date.now(), saved: false, list: [] };
    let k = 0;
    return { ...got, lists: lists.map((l) => l.map((pt) => (pt ? got.list[k++] : null))) };
  }

  /** Works out the check and keeps it on this device. Uses the saved forecast when there is no reception. */
  async function renew(p) {
    const points = tops(p);
    if (!points.some(Boolean)) throw new Error('Add huts or road ends to the plan first, so there is somewhere to check.');
    const path = planLines(p).flatMap((l) => l.way?.parts.flatMap((x) => x.points) ?? [[l.from.lat, l.from.lon], [l.to.lat, l.to.lon]]).filter((_, i) => i % 8 === 0);
    const near = riversNear(rivers, path);
    const [{ at, saved, lists: [forecasts] }, { at: riversAt, flows }] = await Promise.all([fetchFor([points]), flowsFor(near)]);
    const trip = gradeTrip(points, forecasts, p.start);
    const out = { at, saved, riversAt, start: p.start, shape: shape(p), ...trip, rivers: near.map((r, i) => ({ name: r.name, site: r.site, usual: r.usual, now: flows[i] })), others: null };
    // The same trip on another day
    const today = isoDay(new Date()), tries = [];
    for (let i = 0; i < DAYS_AHEAD; i++) { const start = addDays(today, i), t = gradeTrip(points, forecasts, start); if (t.whole && start !== p.start) tries.push({ start, grade: t.grade, rough: t.rough }); }
    tries.sort((a, b) => a.grade - b.grade || a.rough - b.rough);
    out.better = tries.filter((t) => !trip.whole || t.grade < trip.grade).slice(0, 2).sort((a, b) => (a.start < b.start ? -1 : 1));
    seen.set(p.id, out);
    try { localStorage.setItem(`check:${p.id}`, JSON.stringify(out)); } catch { /* storage full or blocked */ }
  }
  async function run(p) {
    trouble = '';
    if (!p.start) { trouble = 'Set the first day of the plan, then check again.'; return redraw(); }
    busy = 'Getting the mountain forecast and river levels…';
    redraw();
    alerts().load().catch(() => {}); // it draws the page again itself, and can be slow
    try {
      await renew(p);
    } catch (e) { trouble = e.name === 'TimeoutError' || e instanceof TypeError ? 'The forecast did not arrive, and none is saved on this device. Try again when you have reception.' : e.message; }
    busy = '';
    redraw();
  }
  const shape = (p) => JSON.stringify(p.days.map((d) => d.legs.map((l) => [l.from, l.to, ...(l.via?.length ? [l.via] : [])])));

  /** Trips of the same length in the areas kept on this device, with weather better than this plan's. */
  async function swaps(p, { dayHours, pace }) {
    const c = seen.get(p.id);
    busy = 'Looking for trips with better weather…'; trouble = '';
    redraw();
    await new Promise((ok) => setTimeout(ok, 30)); // let that show before the searching starts
    try {
      const areas = [...new Set([...keptAreas(), p.region])];
      await Promise.allSettled(areas.map(need));
      const trips = areas.filter((id) => networks[id]).flatMap((id) => suggestTrips(networks[id], { huts: inRegion(id).filter((h) => !isShut(h)), isBagged, nights: p.days.length - 1, dayHours, pace, count: 3 }).map((t) => ({ region: id, t })));
      const lists = trips.map(({ t }) => dayTops(t, hutOf));
      const { lists: forecasts } = await fetchFor(lists);
      c.others = trips.map((x, i) => { const g = gradeTrip(lists[i], forecasts[i], p.start); return { ...x, grade: g.grade, whole: g.whole, gust: Math.max(...g.days.filter((d) => d && !d.far).map((d) => d.gust)), rain: g.days.reduce((s, d) => s + (d?.rain ?? 0), 0) }; })
        .filter((x) => x.whole && x.grade < Math.max(1, ...c.days.map((d) => d?.grade ?? 0)))
        .sort((a, b) => a.grade - b.grade || b.t.huts.length / (b.t.hours + 3) - a.t.huts.length / (a.t.hours + 3)).slice(0, 4);
    } catch (e) { console.warn(e); trouble = 'The forecasts did not arrive. Try again in a few minutes.'; }
    busy = '';
    redraw();
  }

  /** What the river gauges add: a grade, whether they all count, and what to say if not. A river moves in hours, so an old reading must not make a trip look better or worse. */
  function rivered(c) {
    const read = c.rivers.filter((r) => r.now);
    if (!c.rivers.length) return { grade: 0, say: 'There is no river gauge to check here, so judge the rivers yourself.' };
    if (c.start > addDays(isoDay(new Date()), 1)) return { grade: 0, far: true, say: 'The rivers are not checked, as the trip is more than a day off.' };
    if (!read.length) return { grade: 0, say: 'The rivers are not checked, as no reading came through.' };
    if (Date.now() - c.riversAt >= OLD) return { grade: 0, say: 'The rivers are not checked, as the readings here are too old.' };
    return { grade: Math.max(...read.map((r) => r.now.grade)), all: read.length === c.rivers.length, say: read.length === c.rivers.length ? '' : 'Not every river gave a reading.' };
  }
  /** The result as it stands now: the weather, the rivers and DOC's alerts together. */
  function result(p, c) {
    const legs = planLegs(p), on = alerts().onPlan(legs), shut = on.some(isClosure), hazard = on.some(isHazard), river = rivered(c), sky = Math.max(c.grade, river.grade);
    const grade = Math.max(sky, hazard ? 1 : 0), unheard = !alerts().heard(legs);
    const say = [
      shut ? 'DOC says something on this trip is closed or unsafe. Read it below.' : hazard ? 'DOC has an alert about the way. Read it below.' : '',
      unheard && 'DOC\'s alerts are not all on this device, so closed tracks and huts are not checked.',
      sky === 2 ? 'Something here is dangerous. Change the days or the trip.' : sky === 1 ? 'There is something to weigh up. Read why below.' : `Nothing in the ${river.all ? 'wind, rain, cold or rivers' : 'wind, rain or cold'} stands out.`,
      sky < 2 && river.say, !c.whole && 'Some days are too far off to know yet.',
    ].filter(Boolean).join(' ');
    return { grade, river, say, colour: grade || +unheard, name: !grade && unheard ? 'Alerts not checked' : SAY[grade] };
  }
  const kmh = (n) => `${Math.round(n / 5) * 5} km/h`;
  const named = (d, o = { weekday: 'long', day: 'numeric', month: 'short' }) => new Date(`${d}T12:00`).toLocaleDateString('en-NZ', o);
  function dayCard(d, i) {
    if (!d) return `<div class="wx"><h3>Day ${i + 1}</h3><p>No places set for this day.</p></div>`;
    if (d.far) return `<div class="wx"><h3>${named(d.date)}</h3><p>${d.date < isoDay(new Date()) ? 'This day has passed.' : `Too far off. The forecast reaches ${named(addDays(isoDay(new Date()), DAYS_AHEAD - 1))}.`}</p></div>`;
    return `<div class="wx">${badge(d.grade)}<h3>${named(d.date)}<small>on the tops, ${metres(d.alt)}</small></h3>
      <div class="figs"><div><b>${kmh(d.gust)}</b><span>strongest gusts</span></div><div><b>${Math.round(d.rain)} mm</b><span>rain</span></div><div><b>${Number.isFinite(d.feels) ? `${Math.round(d.feels)}°` : '–'}</b><span>feels like</span></div></div>
      ${d.why.length ? `<ul class="why">${d.why.map((w) => `<li>${w}</li>`).join('')}</ul>` : ''}${d.freezing !== null ? `<small>Freezing level ${metres(Math.round(d.freezing / 100) * 100)}. </small>` : ''}${d.noRain ? '<small>The rain from the day before is not in this forecast, so rivers may be higher than it says.</small>' : ''}</div>`;
  }
  function riverRow(r) {
    if (!r.now) return `<li><span><b>${esc(r.name)}</b><small>No reading right now</small></span></li>`;
    return `<li>${badge(r.now.grade)}<span><b>${esc(r.name)}</b><small>${r.now.level}${r.now.trend ? ` and ${r.now.trend}` : ''}: ${r.now.flow.toFixed(1)} m³/s, usually ${r.usual.toFixed(1)}</small></span></li>`;
  }
  function view(p) {
    const c = recall(p), back = '<button class="back" data-toplan>Back to the plan</button><h2>Go or no-go</h2>';
    const say = `${trouble ? `<div class="msg" role="status"><p>${esc(trouble)}</p></div>` : ''}${busy ? `<div class="msg" role="status"><p>${busy}</p></div>` : ''}`;
    const stale = c && (c.start !== p.start || c.shape !== shape(p));
    if (!c || stale) return `${back}${say}<p>Checks the wind, rain, cold and rivers for each day of this plan, at its highest point.</p>${busy ? '' : '<button class="go" data-check>Check this trip</button>'}${carefulOn(p)}${alerts().planSection(planLegs(p))}${tidesOn(p)}${links()}`;
    const known = c.days.some((d) => d && !d.far), old = Date.now() - c.at > OLD, clock = (at) => new Date(at).toLocaleString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const r = result(p, c);
    const worst = Math.max(0, ...c.days.map((d) => d?.grade ?? 0));
    return `${back}${say}
      ${known ? `<div class="verdict g${r.colour}">${badge(r.colour)}<div><strong>${r.name}</strong><p>${r.say}</p></div></div>` : ''}
      <p><small>Forecast fetched ${ago(c.at)}, ${clock(c.at)}.${old ? ` <b>That is old, so ${navigator.onLine ? 'check again' : 'trust it less, and check again when you have reception'}.</b>` : ''}${c.saved ? ' Worked out from the saved forecast for the nearest hut, adjusted for height, so it is a little rougher.' : ''}</small></p>
      ${carefulOn(p)}${alerts().planSection(planLegs(p))}${tidesOn(p)}
      ${c.days.map(dayCard).join('')}
      ${c.better.length ? `<h3>Better days for this trip</h3>${c.better.map((b) => `<button class="swap" data-startday="${b.start}">${badge(b.grade)}<span><b>Start ${named(b.start)}</b><small>${b.grade ? SAY[b.grade] : 'Better weather'}</small></span></button>`).join('')}<small>These go by the weather alone.</small>` : ''}
      <h3>Rivers</h3>${c.rivers.length ? `<small>${c.riversAt ? `Fetched ${ago(c.riversAt)}, ${clock(c.riversAt)}. ` : ''}${c.riversAt && Date.now() - c.riversAt >= OLD ? '<b>Too old to rely on, so they do not count towards the result.</b> ' : ''}</small><ul class="rivers">${c.rivers.map(riverRow).join('')}</ul><small>${!r.river.far ? '' : 'Your trip is more than a day off, so these do not count towards the result. '}Measured where the rivers leave the hills. Side streams can rise much faster.</small>` : `<p>There is no river gauge this site can read for this trip.${councilLinks(p.region) ? ` The levels are with ${councilLinks(p.region)}.` : ''}</p>`}
      ${worst && c.whole ? `<h3>Go somewhere else</h3>${c.others ? c.others.map((x, i) => `<button class="swap" data-swap="${i}">${badge(x.grade)}<span><b>${x.t.huts.map((id) => esc(hutOf(id).name)).join(', ')}</b><small>${REGIONS.find((r) => r.id === x.region).name}, ${plural(x.t.huts.length, 'new hut')}, about ${hrs(Math.round(x.t.hours * 4) / 4)}. Gusts to ${kmh(x.gust)}, ${Math.round(x.rain)} mm of rain.</small></span></button>`).join('') || '<p>Nothing better on these days in the areas you keep on this device. Another day would be the way to go.</p>' : `<button class="alt" data-swaps ${busy ? 'disabled' : ''}>Find trips with better weather</button>`}` : ''}
      <div style="height:16px"></div><button class="alt" data-check ${busy ? 'disabled' : ''}>Check again</button>${links()}`;
  }
  const links = () => `<h3>Always read these too</h3><ul class="links"><li><a href="https://www.metservice.com/warnings/home" target="_blank" rel="noopener">MetService warnings</a></li><li><a href="https://www.metservice.com/mountains-and-parks/national-parks" target="_blank" rel="noopener">MetService mountain forecasts</a></li><li><a href="${DOC_PAGE}" target="_blank" rel="noopener">DOC alerts for tracks and huts</a></li></ul>
    <p><small>This is a computer forecast and can be wrong. Beyond the alerts DOC has put on huts and tracks, it does not know about closed tracks, broken bridges, slips, avalanches or your party. Weather: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>, CC BY 4.0. Rivers: Greater Wellington and Marlborough councils.</small></p>`;
  /** One line for the plan page. */
  function summary(p) {
    const c = recall(p);
    if (!c || c.start !== p.start || c.shape !== shape(p) || !c.days.some((d) => d && !d.far)) return '';
    return `: ${result(p, c).name.toLowerCase()}`;
  }
  /** When the forecast behind a plan's check was fetched, or 0 if the plan has changed since or was never checked. */
  function checkedAt(p) {
    const c = recall(p);
    return c && c.start === p.start && c.shape === shape(p) ? c.at : 0;
  }
  return { view, links, run, renew, checkedAt, swaps, summary, chosen: (p, i) => seen.get(p.id).others[i] };
}
