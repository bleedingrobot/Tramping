import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Vite reads .json without being told what it is; node wants telling.
registerHooks({ load: (url, ctx, next) => next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx) });
const { nzTime, sunAt, daylight, castShadows } = await import('../src/look/sun.js');
const { readWeather } = await import('../src/look/weather.js');

test('New Zealand clock times allow for daylight saving', () => {
  assert.equal(nzTime('2026-06-21', 12).toISOString(), '2026-06-21T00:00:00.000Z');
  assert.equal(nzTime('2026-12-21', 6.5).toISOString(), '2026-12-20T17:30:00.000Z');
});
test('the sun is north at midday and rises when it should', () => {
  // At noon on a solstice the sun stands 90 - |latitude - tilt| degrees up.
  const top = (day) => Math.max(...Array.from({ length: 80 }, (_, i) => sunAt(nzTime(day, 11 + i / 20), -40.8, 175.4).alt));
  assert.ok(Math.abs(top('2026-12-21') - 72.6) < 0.2);
  assert.ok(Math.abs(top('2026-06-21') - 25.8) < 0.2);
  const noon = sunAt(nzTime('2026-06-21', 12.3), -40.8, 175.4).az;
  assert.ok(noon < 3 || noon > 357);
  assert.ok(sunAt(nzTime('2026-06-21', 9), -40.8, 175.4).az < 90, 'the morning sun is in the east');
  const { rise, set } = daylight('2026-03-20', -40.8, 175.4); // equinox: 12 hours, and a little for the bending of light
  assert.ok(set - rise > 12 && set - rise < 12.3, `${rise} ${set}`);
});
test('a ridge throws its shadow away from the sun, longer when the sun is low', () => {
  const w = 60, h = 40, data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) data[r * w + 30] = 100;
  const dark = (az, alt) => { const out = castShadows({ data, w, h }, 20, 1, az, alt); return Array.from(out.slice(20 * w, 21 * w)).flatMap((v, i) => (v < 255 ? [i] : [])); };
  const low = dark(90, 30), high = dark(90, 60);
  assert.ok(low.length > high.length && high.length > 0);
  assert.ok(low.every((c) => c < 30), 'sun in the east, shade to the west');
  assert.ok(Math.abs(low.length - 100 / Math.tan(Math.PI / 6) / 20) <= 1);
  assert.ok(dark(270, 30).every((c) => c > 30));
  assert.equal(castShadows({ data, w, h }, 20, 1, 90, -5).some((v) => v), false);
});
test('the forecast picks a weather and a snow line', () => {
  const now = (weather_code, temperature_2m) => readWeather({ weather_code, temperature_2m, wind_speed_10m: 40.4, wind_gusts_10m: 62 }, 1400);
  assert.equal(now(0, 12).weather, 'clear');
  assert.equal(now(65, 6).weather, 'storm');
  assert.equal(now(63, -1).weather, 'snow');
  assert.equal(now(73, -0.95).snowLine, 1100);
  assert.equal(now(73, 0).text, 'Now at 1,400 m: 0°, snow, wind 40 km/h, gusts 62.');
});

const { moodOf, paintingOf } = await import('../src/look/moods.js');
test('hut paintings follow the light and the snow line', () => {
  const high = { id: 'tararua/a', alt: 1300 }, low = { id: 'tararua/b', alt: 300 };
  assert.match(paintingOf(high, moodOf({ alt: 30, weather: 'clear' })), /huts\/tararua\/a/);
  assert.match(paintingOf(high, moodOf({ alt: 30, weather: 'snow' })), /snow\/tararua\/a/);
  assert.match(paintingOf(low, moodOf({ alt: 30, weather: 'snow' })), /huts\/tararua\/b/);
  assert.match(paintingOf(high, moodOf({ alt: -10, weather: 'snow' })), /night\/tararua\/a/);
  assert.match(paintingOf(low, moodOf({ alt: 30, weather: 'clear', snowLine: 200 })), /snow\/tararua\/b/);
});
