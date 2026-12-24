import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
// Vite reads .json without being told what it is; node wants telling.
registerHooks({ load: (url, ctx, next) => next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx) });
const { skyTurn, starVector, bearing, turned, moonAt, planetsAt, nightOf, nightWords, newMoon, sunNow, bestWay } = await import('../src/look/heavens.js');
const { sunAt } = await import('../src/look/sun.js');

const HUT = { lat: -40.98, lon: 175.28, alt: 1110 }, near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);
const clock = (t) => new Date(t).toLocaleTimeString('en-NZ', { timeZone: 'Pacific/Auckland', hour: 'numeric', minute: '2-digit' });
/** Where a star stands by the plain textbook sum, from its place among the stars of the day itself. */
function byHand(ra, dec, date, { lat, lon }) {
  const R = Math.PI / 180, d = date.getTime() / 86400000 + 2440587.5 - 2451545, h = ((18.697374558 + 24.06570982441908 * d) * 15 + lon - ra) * R;
  const alt = Math.asin(Math.sin(lat * R) * Math.sin(dec * R) + Math.cos(lat * R) * Math.cos(dec * R) * Math.cos(h));
  return { alt: alt / R, az: (Math.atan2(-Math.sin(h) * Math.cos(dec * R), Math.sin(dec * R) * Math.cos(lat * R) - Math.cos(dec * R) * Math.cos(h) * Math.sin(lat * R)) / R + 360) % 360 };
}
test('stars stand where the textbook puts them', () => {
  // 2000 place, then the place for 2027, 27 years of precession on
  for (const [ra, dec, ra27, dec27] of [[101.287, -16.716, 101.584, -16.747], [95.988, -52.696, 96.138, -52.709], [186.65, -63.099, 187.03, -63.249]]) for (const iso of ['2026-12-24T11:00Z', '2027-07-05T07:30Z']) {
    const date = new Date(iso), a = bearing(turned(skyTurn(date, HUT.lat, HUT.lon), starVector(ra, dec))), b = byHand(ra27, dec27, date, HUT);
    near(a.alt, b.alt, 0.1); near(((a.az - b.az + 540) % 360) - 180, 0, 0.2);
  }
});
test('the sun and the moon agree with each other and with the map', () => {
  const at = new Date('2027-01-10T06:00Z'), a = sunNow(at, HUT.lat, HUT.lon), b = sunAt(at, HUT.lat, HUT.lon);
  near(a.az, b.az, 0.2); near(a.alt, b.alt, 0.2);
  // At a total eclipse of the sun the two stand in one place: Sydney, 22 July 2028, a little before 2 pm there.
  const e = new Date('2028-07-22T04:00Z'), s = sunNow(e, -33.87, 151.21), m = moonAt(e, -33.87, 151.21);
  near(m.alt, s.alt, 0.2); near(m.az, s.az, 0.3); assert.ok(m.lit < 0.001);
  assert.equal(planetsAt(at, HUT.lat, HUT.lon).length, 5);
});
test('the moon is lit on the side the sun is', () => {
  const m = moonAt(new Date('2027-01-14T08:30Z'), HUT.lat, HUT.lon), s = sunNow(new Date('2027-01-14T08:30Z'), HUT.lat, HUT.lon);
  assert.ok(m.lit > 0.2 && m.lit < 0.6);
  near(((bearing(m.light).az - s.az + 540) % 360) - 180, 0, 25);
});
test('a night has its dark hours, and a ridge holds the moon back', () => {
  const flat = nightOf('2026-12-28', HUT), walled = nightOf('2026-12-28', HUT, () => 25);
  assert.match(clock(flat.from), /^(8:5|9:0)\d pm$/);
  assert.ok(flat.dark.length === 1 && flat.moon.up[0][0] < walled.moon.up[0][0]);
  assert.ok(walled.best >= walled.from && walled.best <= walled.to);
  assert.match(nightWords(walled, clock), /^Darkest from .*, before the moon rises\. The moon is \d+% lit and clears the ridge at /);
  assert.match(nightWords(nightOf('2026-12-24', HUT), clock), /The moon is full.* clears the ridge at /);
  assert.match(nightWords(nightOf('2027-01-08', HUT), clock), /no moon to speak of/);
  near(newMoon(new Date('2026-12-24T00:00Z')).getTime(), Date.parse('2027-01-07T20:25Z'), 120000);
});
test('the best way to look has the Milky Way in it', () => {
  const way = bestWay(new Date('2027-01-08T10:00Z'), HUT, () => 5); // the Southern Cross is coming up in the south-east
  assert.ok(way > 110 && way < 190, `${way}`);
});
