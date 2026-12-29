import { test } from 'node:test';
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
if (!globalThis.navigator?.onLine) Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const { createCheck } = await import('../src/check.js');
const { duskNote } = await import('../src/dusk.js');

const isoDay = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(d);
const addDays = (s, n) => { const d = new Date(`${s}T12:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const today = isoDay(new Date()), GAUGED = { lat: -40.9, lon: 175.4, alt: 1200 }, BARE = { lat: -45.4, lon: 167.6, alt: 1200 };

/** A plan of one day, checked with a made-up sky, gauge and list of alerts. rain is by day from today, such as { '-1': 120 }. */
async function checked({ rain = {}, yesterday = true, flow = 1, alerts = [], heard = true, spot = GAUGED, start = today } = {}) {
  kept.clear();
  globalThis.fetch = async (url) => {
    if (!String(url).includes('open-meteo')) return flow === null ? new Response('<Error/>') : new Response([1, 7].map((h) => `<E><T>2026-12-24T0${h}:00:00</T><I1>${flow}</I1></E>`).join(''));
    const time = Array.from({ length: 11 * 24 }, (_, i) => `${addDays(today, Math.floor(i / 24) - 1)}T${String(i % 24).padStart(2, '0')}:00`).slice(yesterday ? 0 : 24), flat = (v) => time.map(() => v);
    const hourly = { time, temperature_2m: flat(12), apparent_temperature: flat(10), precipitation: time.map((t) => { const n = [-1, 0, 1, 2].find((k) => t.startsWith(addDays(today, k))); return (rain[n] ?? 0) / 24; }), snowfall: flat(0), wind_gusts_10m: flat(20), wind_speed_925hPa: flat(10), wind_speed_850hPa: flat(10), freezing_level_height: flat(3000), weather_code: flat(1) };
    return Response.json(new URL(url).searchParams.get('latitude').split(',').map(() => ({ hourly })));
  };
  const p = { id: 'p', start, region: 'tararua', days: [{ legs: [{ from: 'A', to: 'B' }] }] };
  const check = createCheck({
    esc: String, plural: String, when: String, metres: (m) => `${m} m`, hrs: String, addDays, isoDay, huts: [], networks: {}, need() {}, isBagged: () => false,
    planLines: () => [{ from: spot, to: spot, way: null }], planLegs: () => [], inRegion: () => [], hutOf() {}, isShut: () => false, tidesOn: () => '', redraw() {},
    alerts: () => ({ onPlan: () => alerts.map((title) => ({ title, text: '' })), heard: () => heard, planSection: () => '' }),
  });
  await check.renew(p);
  return { page: check.view(p), line: check.summary(p) };
}

test('a quiet trip with everything read looks good, rivers and all', async () => {
  const { page, line } = await checked();
  assert.equal(line, ': looks good so far'); assert.match(page, /wind, rain, cold or rivers stands out/);
});
test('rain from yesterday counts for a trip that starts today, and is asked after when it is missing', async () => {
  const wet = await checked({ rain: { '-1': 120 } });
  assert.equal(wet.line, ': no-go'); assert.match(wet.page, /flood rivers/); assert.doesNotMatch(wet.page, /not in this forecast/);
  assert.match((await checked({ yesterday: false })).page, /rain from the day before is not in this forecast/);
});
test('a slip is weighed up, and a broken toilet is not', async () => {
  const slip = await checked({ alerts: ['Lower Waiohine Track slip'] });
  assert.equal(slip.line, ': think twice'); assert.match(slip.page, /DOC has an alert about the way/);
  assert.match((await checked({ alerts: ['Track closed'] })).page, /closed or unsafe/);
  assert.equal((await checked({ alerts: ['Zoo Hut toilet damage'] })).line, ': looks good so far');
});
test('it never looks good while DOC\'s alerts are missing', async () => {
  const { page, line } = await checked({ heard: false });
  assert.equal(line, ': alerts not checked'); assert.match(page, /verdict g1/); assert.match(page, /closed tracks and huts are not checked/);
  assert.equal((await checked({ heard: false, rain: { 0: 80 } })).line, ': no-go');
});
test('rivers are only said to be fine when a gauge was read', async () => {
  for (const [with_, say] of [[{ spot: BARE }, /no river gauge to check here/], [{ flow: null }, /no reading came through/], [{ start: addDays(today, 3) }, /more than a day off/]]) {
    const { page } = await checked(with_);
    assert.match(page, say); assert.doesNotMatch(page, /cold or rivers/);
  }
  assert.equal((await checked({ flow: 1e6 })).line, ': no-go');
});
test('a long day is told if it ends near or after dark', () => {
  const spot = { lat: -40.9, lon: 175.4 };
  assert.equal(duskNote(6, '2026-12-29', spot), '');
  assert.match(duskNote(12.5, '2026-12-29', spot), /close to dark.*8:30 pm.*Sunset is 8:5\d pm/);
  assert.match(duskNote(10, '2027-06-21', spot), /^This day finishes after dark.*6:00 pm.*Sunset is 5:0\d pm|^This day finishes after dark.*Sunset is 4:5\d pm/);
  assert.match(duskNote(17, '2026-12-29', spot), /1:00 am the next day/);
  assert.match(duskNote(10, '', spot), /midwinter/); assert.equal(duskNote(6, '', spot), ''); assert.equal(duskNote(10, '2026-12-29', undefined), '');
});
