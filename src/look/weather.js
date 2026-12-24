// The weather on the tops right now, from Open-Meteo's forecast model (CC BY 4.0), or the forecast saved for this hour when there is no reception.
import { savedNow } from '../ahead.js';
import { ago } from '../ready.js';

export const WORDS = { 0: 'clear', 1: 'mostly clear', 2: 'some cloud', 3: 'cloudy', 45: 'fog', 48: 'freezing fog', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains', 80: 'light showers', 81: 'showers', 82: 'heavy showers', 85: 'snow showers', 86: 'heavy snow showers', 95: 'thunderstorms', 96: 'thunder and hail', 97: 'heavy thunderstorms', 99: 'thunder and hail' };

/** Turns the model's numbers into one of the map's weathers, a snow line in metres and a sentence. */
export function readWeather(now, top) {
  const code = now.weather_code, t = now.temperature_2m;
  const wet = code >= 51, snow = (code >= 71 && code <= 77) || code === 85 || code === 86 || (wet && t <= 0.5);
  const weather = snow ? 'snow' : wet ? 'storm' : code === 45 || code === 48 ? 'mist' : code >= 2 ? 'cloud' : 'clear';
  // Air cools about 6.5 degrees a kilometre, and falling snow settles down to about 1 degree.
  const snowLine = snow ? Math.max(0, Math.round(top + (t - 1) / 0.0065)) : null;
  return { weather, snowLine, text: `Now at ${top.toLocaleString('en-NZ')} m: ${Math.round(t)}°, ${WORDS[code] ?? 'mixed weather'}, wind ${Math.round(now.wind_speed_10m)} km/h, gusts ${Math.round(now.wind_gusts_10m)}.` };
}

const kept = new Map(); // range -> { at, found }
export async function weatherNow(id, lat, lon, top) {
  const old = kept.get(id);
  if (old && Date.now() - old.at < 15 * 60000) return old.found;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&elevation=${top}&current=temperature_2m,weather_code,wind_speed_10m,wind_gusts_10m`;
  let now;
  try {
    if (!navigator.onLine) throw new Error('Offline');
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error('No forecast');
    now = (await res.json()).current;
  } catch (e) {
    now = await savedNow(lat, lon, top);
    if (!now) throw e;
    const found = readWeather(now, top);
    return { ...found, text: `${found.text} Saved ${ago(now.at)}.` };
  }
  const found = readWeather(now, top);
  kept.set(id, { at: Date.now(), found });
  return found;
}
