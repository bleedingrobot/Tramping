// The Weather tab: the next ten days for the tops of a range or any of its huts, and its rivers. Shows the saved forecast at once, then the newest.
import rivers from './data/rivers.json' with { type: 'json' };
import { flowsFor, forecastsFor, savedFor } from './ahead.js';
import { loadRange } from './range.js';
import { councilLinks } from './councils.js';
import { distance } from './geo.js';
import { WORDS } from './look/weather.js';
import { ago } from './ready.js';
import { dayAt, gradeDay, riversNear } from './weather.js';

const FRESH = 30 * 60000;
const CLOUD = '<path d="M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 9.3a4.4 4.4 0 0 1 0 8.7z"/>';
const HIGH = '<path d="M7 15a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 6.3a4.4 4.4 0 0 1 0 8.7z"/>';
const PICTURES = {
  sun: '<circle class="s" cx="12" cy="12" r="4.5"/><path class="s" d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3 19 19M5 19l1.7-1.7M17.3 6.7 19 5"/>',
  moon: '<path class="s" d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5z"/>',
  some: `<path class="s" d="M12.5 5.5a4 4 0 1 1 6.5 4.5M15.5 1v1.5M22.5 7.5H21M20.5 2.5l-1 1"/>${CLOUD}`,
  cloud: CLOUD,
  fog: '<path d="M4 7h13M7 11h13M3 15h14M8 19h11"/>',
  rain: `${HIGH}<path class="r" d="M8.5 18l-1 3M12.5 18l-1 3M16.5 18l-1 3"/>`,
  snow: `${HIGH}<path class="r" d="M8 19h.01M12 18h.01M16 19h.01M10 22h.01M14 22h.01"/>`,
  thunder: `${HIGH}<path class="s" d="M13 13l-3 4.5h3.5L11 22"/>`,
};
/** Which picture stands for a weather code. */
export function pictureOf(code, dark = false) {
  if (code >= 95) return 'thunder';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  if (code === 3) return 'cloud';
  return dark ? 'moon' : code === 2 ? 'some' : 'sun';
}
export const picture = (code, dark) => `<svg class="wi" viewBox="0 0 24 24" aria-hidden="true">${PICTURES[pictureOf(code, dark)]}</svg>`;

/** One weather code for a whole day: the wettest if it is wet for long enough to matter, or else the usual sky. */
export function dayCode(codes, rain) {
  const wet = codes.filter((c) => c >= 51).sort((a, b) => a - b), dry = codes.filter((c) => c < 51).sort((a, b) => a - b);
  return wet.length && (wet.length >= 3 || rain >= 3 || !dry.length) ? wet.at(-1) : dry[dry.length >> 1];
}
const finite = (list) => list.filter(Number.isFinite);
/** The strongest wind in some hours: gusts at the ground, or on high ground the free wind at that height if it is stronger. */
function windIn(h, hours, alt) {
  const free = alt >= 1200 ? h.wind_speed_850hPa : alt >= 700 ? h.wind_speed_925hPa : null;
  return Math.max(0, ...finite(hours.flatMap((i) => [h.wind_gusts_10m[i], free?.[i]])));
}
/** The days a forecast still covers, from today on. now is New Zealand time, as 2026-12-24T17. */
export function readDays({ hourly: h }, alt, now) {
  const today = now.slice(0, 10), dates = [...new Set(h.time.map((t) => t.slice(0, 10)))].filter((d) => d >= today), out = [];
  for (const date of dates) {
    const w = dayAt({ hourly: h }, date, alt);
    if (!w) continue;
    const all = h.time.map((_, i) => i).filter((i) => h.time[i].startsWith(date)), hour = (i) => +h.time[i].slice(11, 13), light = all.filter((i) => hour(i) >= 7 && hour(i) <= 19);
    const before = new Date(`${date}T12:00Z`); before.setUTCDate(before.getUTCDate() - 1);
    const temps = finite(all.map((i) => h.temperature_2m[i])), parts = [];
    for (let k = 0; k < all.length; k += 3) {
      const three = all.slice(k, k + 3);
      if (h.time[three.at(-1)].slice(0, 13) < now) continue; // already gone
      parts.push({ hour: hour(three[0]), code: Math.max(...finite(three.map((i) => h.weather_code[i]))), temp: h.temperature_2m[three[Math.min(1, three.length - 1)]], rain: finite(three.map((i) => h.precipitation[i])).reduce((a, b) => a + b, 0), wind: windIn(h, three, alt) });
    }
    out.push({ date, ...w, ...gradeDay(w, dayAt({ hourly: h }, before.toISOString().slice(0, 10), alt)?.rain ?? 0), code: dayCode(finite(light.map((i) => h.weather_code[i])), w.rain), high: Math.max(...temps), low: Math.min(...temps), parts });
  }
  return out;
}
/** This hour, or null if the forecast does not reach it. */
export function readNow({ hourly: h }, alt, now) {
  const i = h.time.findIndex((t) => t.startsWith(now));
  return i < 0 ? null : { temp: h.temperature_2m[i], feels: h.apparent_temperature[i], code: h.weather_code[i], wind: windIn(h, [i], alt) };
}
export const nzHour = (date = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' }).formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}`;
};

export function createForecast({ esc, metres, huts, badge, links, redraw }) {
  const got = new Map(), flows = new Map(); // place id -> { at, saved, data }, range -> { at, list }
  const chosen = {}; // range -> place id
  const tops = {}; // range -> its highest peak, once its file is here
  let busy = '', trouble = '', openDay = null;

  const placesIn = (region) => {
    return [...(tops[region] ? [tops[region]] : []), ...huts.filter((h) => h.region === region).sort((a, b) => a.name.localeCompare(b.name))];
  };
  const placeIn = (region) => { const all = placesIn(region); return all.find((p) => p.id === chosen[region]) ?? all[0]; };
  const near = (region) => riversNear(rivers, huts.filter((h) => h.region === region).map((h) => [h.lat, h.lon]), 22000, 8);

  /** Shows what is saved, then gets the newest if what is here is getting old. */
  async function load(region, force = false) {
    if (!tops[region]) {
      const [peak] = (await loadRange(region).catch(() => ({}))).peaks ?? [];
      if (peak) { const [name, lat, lon, alt] = peak; tops[region] = { id: `${region}/tops`, name, lat, lon, alt, tops: true }; }
    }
    const place = placeIn(region), old = got.get(place.id);
    if (busy === place.id || (!force && old && !trouble && (Date.now() - old.at < FRESH || !navigator.onLine))) return;
    busy = place.id; trouble = '';
    try {
      if (!old) { const s = await savedFor(place); if (s) got.set(place.id, s); }
      redraw();
      const [f, r] = await Promise.all([forecastsFor([place]), flowsFor(near(region))]);
      if (!f.saved || !got.get(place.id) || got.get(place.id).at < f.at) got.set(place.id, { at: f.at, saved: f.saved, data: f.list[0] });
      if (f.saved && navigator.onLine) trouble = 'The newest forecast did not arrive, so this is the last one saved.';
      flows.set(region, { at: r.at, list: r.flows });
    } catch { trouble = 'The forecast did not arrive, and none is saved on this device. Try again when you have reception.'; }
    if (busy === place.id) busy = '';
    redraw();
  }

  const kmh = (n) => `${Math.round(n / 5) * 5} km/h`, deg = (n) => `${Math.round(n) || 0}°`, mm = (n) => `${n > 0 && n < 1 ? '<1' : Math.round(n)} mm`;
  const word = (code) => { const w = WORDS[code] ?? 'mixed weather'; return w[0].toUpperCase() + w.slice(1); };
  const named = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' });
  const clock = (h) => (h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h - 12}pm`);
  const dark = (h) => h < 6 || h >= 21;

  function dayRow(d, i, place) {
    const open = openDay === d.date, name = i === 0 && d.date === nzHour().slice(0, 10) ? 'Today' : named(d.date);
    return `<li><button class="day" data-wxday="${d.date}" aria-expanded="${open}">${picture(d.code)}<span class="nm"><b>${name}</b><small>${word(d.code)}</small></span><span class="t"><b>${deg(d.high)}</b><small>${deg(d.low)}</small></span><span class="w"><b>${mm(d.rain)}</b><small>${kmh(d.gust)}</small></span>${badge(d.grade)}</button>
      ${open ? `<div class="more">${d.why.length ? `<ul class="why">${d.why.map((w) => `<li>${place.tops ? w : w.replace(' on the tops', '')}</li>`).join('')}</ul>` : '<p>Nothing in the wind, rain or cold stands out.</p>'}
      <div class="hours" tabindex="0" role="group" aria-label="${name}, every three hours">${d.parts.map((p) => `<div><small>${clock(p.hour)}</small>${picture(p.code, dark(p.hour))}<b>${deg(p.temp)}</b><small>${mm(p.rain)}</small><small>${Math.round(p.wind / 5) * 5}<i> km/h</i></small></div>`).join('')}</div>
      <small>${[Number.isFinite(d.feels) && `Feels like ${deg(d.feels)} at the coldest in daylight.`, Number.isFinite(d.freezing) && `Freezing level ${metres(Math.round(d.freezing / 100) * 100)}.`].filter(Boolean).join(' ')}</small></div>` : ''}</li>`;
  }
  function riverList(region) {
    const list = near(region), f = flows.get(region);
    if (!list.length) return `<h3>Rivers</h3><p>There is no river gauge this site can read here. The levels are with ${councilLinks(region)}.</p>`;
    if (!f) return '<h3>Rivers</h3><p>Getting river levels…</p>';
    const old = Date.now() - f.at > 6 * 3600e3;
    return `<h3>Rivers</h3><small>${f.at ? `Fetched ${ago(f.at)}.${old ? ' <b>Rivers change in hours, so do not rely on these.</b>' : ''}` : 'No river levels are saved on this device.'}</small>
      <ul class="rivers">${list.map((r, i) => { const n = f.list[i]; return `<li>${n ? badge(n.grade) : ''}<span><b>${esc(r.name)}</b><small>${n ? `${n.level}${n.trend ? ` and ${n.trend}` : ''}: ${n.flow.toFixed(1)} m³/s, usually ${r.usual.toFixed(1)}` : 'No reading'}</small></span></li>`; }).join('')}</ul>`;
  }
  function view(region) {
    const place = placeIn(region), all = placesIn(region), f = got.get(place.id);
    const pick = `<label class="wxpick"><span>Weather at</span><select id="wxplace">${all[0].tops ? `<optgroup label="The tops">${option(all[0], place)}</optgroup>` : ''}<optgroup label="Huts">${all.filter((p) => !p.tops).map((p) => option(p, place)).join('')}</optgroup></select></label>`;
    const say = trouble ? `<div class="msg" role="status"><p>${trouble}</p></div>` : '';
    if (!f) return `${pick}${say || '<p role="status">Getting the forecast…</p>'}${trouble ? '<button class="go" data-wxnew>Try again</button>' : ''}`;
    const hour = nzHour(), now = readNow(f.data, place.alt, hour), days = readDays(f.data, place.alt, hour), old = Date.now() - f.at > 12 * 3600e3;
    const home = place.tops ? huts.filter((h) => h.region === region).reduce((a, b) => (distance(b.lat, b.lon, place.lat, place.lon) < distance(a.lat, a.lon, place.lat, place.lon) ? b : a)) : place;
    return `${pick}${say}
      ${now ? `<section class="wxnow" style="background-image:linear-gradient(90deg,#0c1611e6,#0c161159)${home.art === false ? '' : `,url('/art/huts/${home.id}.webp')`}"><div><b class="big">${deg(now.temp)}</b><p><b>${word(now.code)}</b><br>Feels like ${deg(now.feels)}<br>Wind to ${kmh(now.wind)}</p></div>${picture(now.code, dark(+hour.slice(11)))}<small>Now, at ${metres(place.alt)}</small></section>` : ''}
      <p class="age"><small role="status">${busy === place.id ? 'Getting the newest…' : `${f.saved ? 'Saved forecast, fetched' : 'Fetched'} ${ago(f.at)}.${old ? ' <b>That is old, so trust it less.</b>' : ''}`}</small>${busy === place.id ? '' : '<button class="link" data-wxnew>Refresh</button>'}</p>
      ${days.length ? `<div class="daykey" aria-hidden="true"><small>Tap a day for the hours</small><small>High, low</small><small>Rain, wind</small></div><ul class="days">${days.map((d, i) => dayRow(d, i, place)).join('')}</ul>` : '<p>The saved forecast has run out. Refresh it when you have reception.</p>'}
      ${riverList(region)}${links()}`;
  }
  const option = (p, place) => `<option value="${esc(p.id)}" ${p.id === place.id ? 'selected' : ''}>${esc(p.name)}, ${metres(p.alt)}</option>`;
  return {
    view, load,
    choose(region, id) { chosen[region] = id; openDay = null; trouble = ''; },
    toggle(date) { openDay = openDay === date ? null : date; },
  };
}
