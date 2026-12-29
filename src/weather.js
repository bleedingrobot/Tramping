// The go or no-go check: mountain forecast and river flows for the days of a plan. It only ever warns;
// it never says a trip is safe.
import { distance } from './geo.js';

const FORECAST = 'https://api.open-meteo.com/v1/forecast', RIVERS = { wellington: 'https://hilltop.gw.govt.nz/Data.hts', marlborough: 'https://hydro.marlborough.govt.nz/data.hts' };
export const DAYS_AHEAD = 10;
export const GRADES = ['go', 'care', 'stop'];
const GUSTY = 1.4; // MetService's mountain forecasts put gusts of 90 with a steady 60 km/h, and 120 with 90

/** Hourly forecasts for [{ lat, lon, alt }], each worked out for its own height. They start yesterday, as that rain is still in the rivers today. */
export async function getForecasts(points) {
  const q = new URLSearchParams({
    latitude: points.map((p) => p.lat.toFixed(3)).join(), longitude: points.map((p) => p.lon.toFixed(3)).join(), elevation: points.map((p) => Math.round(p.alt)).join(),
    hourly: 'temperature_2m,apparent_temperature,precipitation,snowfall,wind_speed_10m,wind_gusts_10m,wind_speed_925hPa,wind_speed_850hPa,freezing_level_height,weather_code',
    timezone: 'Pacific/Auckland', forecast_days: DAYS_AHEAD, past_days: 1,
  });
  const r = await fetch(`${FORECAST}?${q}`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('The forecast did not arrive. Try again in a few minutes.');
  const all = await r.json();
  return Array.isArray(all) ? all : [all];
}

/** The steady wind on high ground in one hour, or null lower down. Surface wind in a forecast is for smoothed-out hills, so on the tops the free wind at that height is a better guide. */
const steadyAt = (h, i, alt) => (alt >= 1200 ? h.wind_speed_850hPa : alt >= 700 ? h.wind_speed_925hPa : null)?.[i] ?? null;
/** The strongest gust in one hour: the forecast's own, or what the free wind would gust to if that is more. Null if neither is known. */
export function gustAt(h, i, alt) {
  const known = [h.wind_gusts_10m?.[i], (steadyAt(h, i, alt) ?? NaN) * GUSTY].filter(Number.isFinite);
  return known.length ? Math.max(...known) : null;
}
/** How cold one hour feels. The forecast's own figure uses the wind of smoothed-out hills, so high ground also gets the usual wind chill sum with its free wind. */
export function feelsAt(h, i, alt) {
  const t = h.temperature_2m?.[i], v = steadyAt(h, i, alt), told = h.apparent_temperature?.[i];
  const chill = Number.isFinite(t) && v >= 5 && t <= 10 ? 13.12 + 0.6215 * t + (0.3965 * t - 11.37) * v ** 0.16 : NaN;
  const known = [told, chill].filter(Number.isFinite);
  return known.length ? Math.min(...known) : null;
}

/** The part of a forecast that matters for walking on one day at one height, or null if the day is out of reach. */
export function dayAt(forecast, date, alt) {
  const h = forecast.hourly, all = h.time.map((t, i) => i).filter((i) => h.time[i].startsWith(date));
  if (all.length < 20) return null;
  const light = all.filter((i) => { const n = +h.time[i].slice(11, 13); return n >= 7 && n <= 19; });
  const nums = (key, list) => list.map((i) => h[key]?.[i]).filter(Number.isFinite);
  const min = (key, list) => { const v = nums(key, list); return v.length ? Math.min(...v) : null; };
  const sum = (key) => nums(key, all).reduce((a, b) => a + b, 0);
  const over = (at) => light.map((i) => at(h, i, alt)).filter((v) => v !== null), gusts = over(gustAt), feels = over(feelsAt);
  if (!gusts.length || !nums('precipitation', all).length) return null;
  return { alt, gust: Math.max(...gusts), rain: sum('precipitation'), snow: sum('snowfall'), feels: feels.length ? Math.min(...feels) : null, freezing: min('freezing_level_height', light), thunder: light.some((i) => h.weather_code?.[i] >= 95) };
}

/** Grades one day from its forecast: { grade: 0 go, 1 care, 2 stop, why: [...] }. rainBefore is the day before's, still in the rivers. */
export function gradeDay(w, rainBefore = 0) {
  const why = [];
  let grade = 0;
  const flag = (g, text) => { grade = Math.max(grade, g); why.push(text); };
  if (w.gust >= 90) flag(2, 'Wind strong enough to knock you over on the tops'); else if (w.gust >= 60) flag(1, 'Hard walking into the wind on the tops');
  const wet = w.rain + rainBefore / 2;
  if (wet >= 60) flag(2, 'Enough rain to flood rivers and side streams'); else if (wet >= 25) flag(1, 'Rivers and side streams will be up');
  if (w.thunder) flag(1, 'Thunderstorms possible, with sudden floods');
  if (w.snow >= 10) flag(2, 'Heavy snow'); else if (w.snow >= 1) flag(1, 'Snow likely');
  if (w.feels !== null) { if (w.feels <= -15) flag(2, 'Dangerous wind chill'); else if (w.feels <= -5) flag(1, 'Bitter wind chill'); }
  if (w.freezing !== null && w.freezing < w.alt && w.snow < 1) flag(1, 'Freezing on the tops, so expect ice');
  return { grade, why };
}

export const riversNear = (rivers, points, reach = 22000, most = 4) => rivers
  .map((r) => ({ ...r, m: Math.min(...points.map((p) => distance(r.lat, r.lon, p[0], p[1]))) }))
  .filter((r) => r.m < reach).sort((a, b) => a.m - b.m).slice(0, most);

/** Reads Hilltop's answer: the latest flow, and how it has moved over about three hours. */
export function parseFlow(xml) {
  const e = [...xml.matchAll(/<E>\s*<T>([^<]+)<\/T>\s*<I1>([^<]+)<\/I1>/g)].map((m) => [m[1], +m[2]]).filter(([, v]) => v >= 0);
  if (!e.length) return null;
  const [time, flow] = e.at(-1), at = Date.parse(`${time}Z`), before = e.filter(([t]) => at - Date.parse(`${t}Z`) >= 3 * 3600e3).at(-1)?.[1];
  return { time, flow, trend: before === undefined ? '' : flow > before * 1.1 ? 'rising' : flow < before * 0.9 ? 'falling' : 'steady' };
}
export async function getFlow(river) {
  const q = `Service=Hilltop&Request=GetData&Site=${encodeURIComponent(river.site)}&Measurement=Flow&TimeInterval=PT8H/now`;
  const r = await fetch(`${RIVERS[river.by ?? 'wellington']}?${q}`, { signal: AbortSignal.timeout(20000) });
  const got = r.ok ? parseFlow(await r.text()) : null;
  if (!got) return null;
  const grade = got.flow >= river.high ? 2 : got.flow >= river.up || got.trend === 'rising' ? 1 : 0;
  return { ...got, grade, level: got.flow >= river.high ? 'Very high' : got.flow >= river.up ? 'High' : got.flow > river.usual * 1.3 ? 'Above usual' : got.flow < river.usual * 0.6 ? 'Low' : 'About usual' };
}
