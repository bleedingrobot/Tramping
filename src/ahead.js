// The forecast and river levels and DOC's alerts fetched ahead of a trip, kept on this device for when there is no reception.
import rivers from './data/rivers.json' with { type: 'json' };
import huts from './data/huts.json' with { type: 'json' };
import { isKept } from './areas.js';
import { distance } from './geo.js';
import { KEY, URL } from './supabase.js';
import { getFlow, getForecasts } from './weather.js';

const NAME = 'ahead', FRESH = 3 * 3600e3;
let held = null; // a promise of { weather: { at, points, forecasts }, rivers: { at, flows }, alerts: { huts, tracks, camps } }

/** Huts spread over the ground these ones cover. The forecast's own grid is coarser than this, so every place is near enough to one. */
export function spread(list, gap = 6000) {
  const out = [];
  for (const h of [...list].sort((a, b) => b.alt - a.alt)) if (!out.some((o) => distance(o.lat, o.lon, h.lat, h.lon) < gap)) out.push(h);
  return out.map(({ lat, lon, alt }) => ({ lat, lon, alt }));
}
const recall = () => (held ??= (async () => {
  const found = {};
  try {
    const c = await caches.open(NAME);
    for (const k of ['weather', 'rivers', 'alerts']) { const r = await c.match(`/${NAME}/${k}`); if (r) found[k] = await r.json(); }
  } catch { /* storage blocked */ }
  return found;
})());
async function keep(k, data) {
  (await recall())[k] = data;
  await (await caches.open(NAME)).put(`/${NAME}/${k}`, new Response(JSON.stringify(data)));
}
/** When each was fetched, in ms, or 0. */
export async function aheadTimes() { const h = await recall(); return { weather: h.weather?.at ?? 0, rivers: h.rivers?.at ?? 0, alerts: Math.min(h.alerts?.huts?.at ?? 0, h.alerts?.tracks?.at ?? 0, h.alerts?.camps?.at ?? 0) }; }
export const isFresh = (at) => Date.now() - at < FRESH;

/** A long list of places goes in several requests, as an address can only be so long. */
async function inTurn(points, most = 60) {
  const out = [];
  for (let i = 0; i < points.length; i += most) out.push(...await getForecasts(points.slice(i, i + most)));
  return out;
}
export async function fetchWeather() {
  const points = spread(huts.filter((h) => isKept(h.region))), forecasts = await inTurn(points);
  if (forecasts.length !== points.length) throw new Error('The forecast did not all arrive.');
  await keep('weather', { at: Date.now(), points, forecasts: forecasts.map((f) => ({ hourly: f.hourly })) });
}
export async function fetchRivers() {
  const got = await Promise.all(rivers.map((r) => getFlow(r).catch(() => null)));
  if (!got.some(Boolean)) throw new Error('The river levels did not arrive.');
  await keep('rivers', { at: Date.now(), flows: Object.fromEntries(rivers.map((r, i) => [r.site, got[i]])) });
}

export const ALERTS_OLD = FRESH;
/** DOC's alerts for the whole country, by way of the doc-alerts function, which asks DOC at most once an hour. */
export async function fetchAlerts() {
  const r = await fetch(`${URL}/functions/v1/doc-alerts`, { headers: { apikey: KEY }, signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error('DOC\'s alerts did not arrive.');
  const data = await r.json();
  await keep('alerts', data);
  return data;
}
export const savedAlerts = async () => (await recall()).alerts ?? null;

const LAPSE = 6.5 / 1000; // degrees cooler for each metre up
function nearest({ points, forecasts }, { lat, lon, alt }) {
  let best = 0, m = Infinity;
  points.forEach((p, i) => { const d = distance(p.lat, p.lon, lat, lon); if (d < m) { m = d; best = i; } });
  const { hourly } = forecasts[best], cooler = (alt - points[best].alt) * LAPSE, shift = (list) => list?.map((t) => (Number.isFinite(t) ? t - cooler : t));
  return { hourly: { ...hourly, temperature_2m: shift(hourly.temperature_2m), apparent_temperature: shift(hourly.apparent_temperature) } };
}
/** Forecasts for these places: live, or else the saved ones. at is when they were fetched. Throws if there are neither. */
export async function forecastsFor(points) {
  try {
    if (!navigator.onLine) throw new TypeError('offline');
    return { at: Date.now(), saved: false, list: await inTurn(points) };
  } catch (e) {
    const { weather } = await recall();
    if (!weather) throw e;
    return { at: weather.at, saved: true, list: points.map((p) => nearest(weather, p)) };
  }
}
const NEAR = 15000; // metres: a forecast from further off says little about a place
/** The saved forecast for one place, or null. close is false when it is really for somewhere else. */
export async function savedFor(place) { const { weather } = await recall(); return weather ? { at: weather.at, saved: true, close: covers(weather, [place]), data: nearest(weather, place) } : null; }
const covers = (w, list) => !!w && list.every((h) => w.points.some((p) => distance(p.lat, p.lon, h.lat, h.lon) < NEAR));
const more = new Map(); // area -> its forecast, for areas that are not kept or were kept only just now
/**
 * One forecast to compare whole areas by. The one already on this device does while it is fresh, which spares asking for the same places again.
 * Returns { at, of(area, place) }: when the oldest part was fetched, and the forecast for a place, or null where there is none.
 */
export async function forecastsOver(areas) {
  const here = (id) => huts.filter((h) => h.region === id), good = (w, id) => covers(w, here(id)) && isFresh(w.at);
  let { weather } = await recall();
  if (navigator.onLine) {
    if (areas.some((id) => isKept(id) && !good(weather, id))) { await fetchWeather().catch(() => {}); ({ weather } = await recall()); }
    for (const id of areas) {
      if (good(weather, id) || good(more.get(id), id)) continue;
      const points = spread(here(id)), list = await inTurn(points).catch(() => null);
      if (list?.length === points.length) more.set(id, { at: Date.now(), points, forecasts: list });
    }
  }
  const from = new Map(areas.map((id) => [id, [weather, more.get(id)].filter((w) => covers(w, here(id))).sort((a, b) => b.at - a.at)[0]]).filter(([, w]) => w));
  return { at: from.size ? Math.min(...[...from.values()].map((w) => w.at)) : 0, of: (id, place) => (from.has(id) ? nearest(from.get(id), place) : null) };
}
/** River flows by site, live or else saved, and when they were fetched. A river that did not answer is null. */
export async function flowsFor(list) {
  if (!list.length) return { at: Date.now(), flows: [] };
  const live = navigator.onLine ? await Promise.all(list.map((r) => getFlow(r).catch(() => null))) : [];
  if (live.some(Boolean)) return { at: Date.now(), flows: live };
  const { rivers: r } = await recall();
  return { at: r?.at ?? 0, flows: list.map((x) => r?.flows[x.site] ?? null) };
}
/** The saved forecast for one place at this hour, in the shape of Open-Meteo's "current", with at. Null if there is none. */
export async function savedNow(lat, lon, alt, now = new Date()) {
  const { weather } = await recall();
  if (!weather) return null;
  const { hourly } = nearest(weather, { lat, lon, alt });
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' }).formatToParts(now).map((x) => [x.type, x.value]));
  const i = hourly.time.indexOf(`${p.year}-${p.month}-${p.day}T${p.hour}:00`);
  if (i < 0) return null;
  return { at: weather.at, ...Object.fromEntries(['temperature_2m', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m'].map((k) => [k, hourly[k]?.[i] ?? 0])) };
}
