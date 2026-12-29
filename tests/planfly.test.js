import test from 'node:test';
import assert from 'node:assert/strict';
import { flightOver, lastStop, stopWords } from '../src/planfly.js';

// Places 0.01 degrees of latitude apart, about 1.11 km, and a track between any two of them.
const at = (id, n) => ({ id, name: id, lat: -41 + n / 100, lon: 175.3 });
const end = at('Road', 0), a = at('Hut A', 1), b = at('Hut B', 2), c = at('Hut C', 3), all = [end, a, b, c];
const track = (x, y, hours = 1) => ({ hours, parts: [{ hours, points: [[x.lat, x.lon], [y.lat, y.lon]] }] });
const leg = (day, from, to, o = {}) => ({ day, leg: { from: from?.name ?? 'Nowhere', to: to?.name ?? 'Nowhere' }, from, to, way: from && to && from !== to ? track(from, to) : null, hours: 1, ...o });
const near = (x, y, m = 0.02) => assert.ok(Math.abs(x - y) < m, `${x} is not ${y}`);

test('a plan becomes one line, with its days, its distance and its hours', () => {
  const f = flightOver([leg(0, end, a), leg(0, a, b, { hours: 2 }), leg(1, b, c, { hours: 3 })], all.slice(1));
  near(f.km.at(-1), 3.336); near(f.walked.at(-1), 3.336); near(f.hours.at(-1), 6, 1e-6);
  assert.deepEqual(f.days.map((d) => [d.day, d.from, d.to]), [[0, 'Road', 'Hut B'], [1, 'Hut B', 'Hut C']]);
  assert.deepEqual(f.stops.map(stopWords), ['Hut A', 'Night 1 at Hut B', 'Hut C']);
  near(f.hours[f.stops[1].i], 3, 1e-6);
  for (const k of ['km', 'walked', 'hours', 'gap']) assert.equal(f[k].length, f.points.length);
  assert.ok(f.km.every((x, i) => !i || (x > f.km[i - 1] && x - f.km[i - 1] < 0.061)));
});
test('the distance ends on the same figure as the plan', () => {
  const f = flightOver([leg(0, end, a, { way: { ...track(end, a), km: 1.2 } }), leg(1, a, b, { way: { ...track(a, b), km: 1.3 } })], []);
  near(f.walked.at(-1), 2.5, 1e-6); near(f.walked[f.stops[0].i], 1.2, 1e-6);
});
test('huts passed without a stop are shown, and out and back passes twice', () => {
  const f = flightOver([leg(0, end, c), leg(1, c, end)], all.slice(1));
  assert.deepEqual(f.stops.map(stopWords), ['Hut A', 'Hut B', 'Night 1 at Hut C', 'Hut B', 'Hut A', 'Road']);
});
test('a rest day is another night at the same hut', () => {
  const f = flightOver([leg(0, end, a), leg(1, a, a), leg(2, a, a), leg(3, a, b)], all);
  assert.deepEqual(f.stops.map(stopWords), ['Nights 1 to 3 at Hut A', 'Hut B']);
  assert.deepEqual(f.days.map((d) => d.day), [0, 3]);
});
test('a stretch with no track is flown straight, and is not in the distance', () => {
  const f = flightOver([leg(0, end, a), leg(0, a, b, { way: null }), leg(0, b, c)], []);
  near(f.km.at(-1), 3.336); near(f.walked.at(-1), 2.224); near(f.hours.at(-1), 3, 1e-6);
  assert.ok(f.gap.some(Boolean) && !f.gap.at(-1));
});
test('a day that ends somewhere the map does not know is not given a night elsewhere', () => {
  const f = flightOver([leg(0, end, a), leg(0, a, null), leg(1, null, c)], []);
  assert.deepEqual(f.stops.map(stopWords), ['Hut A', 'Hut C']);
  near(f.walked.at(-1), 1.112);
});
test('there is nothing to fly in a plan that goes nowhere', () => {
  assert.equal(flightOver([]), null);
  assert.equal(flightOver([leg(0, null, null)]), null);
  assert.equal(flightOver([leg(0, a, a)]), null);
  assert.equal(flightOver([leg(0, a, null, { leg: { from: 'Hut A', to: '' } })]), null);
});
test('the last stop come to is found by distance', () => {
  const stops = [{ km: 1 }, { km: 2 }];
  assert.deepEqual([0, 1, 1.5, 2, 9].map((k) => lastStop(stops, k)), [-1, 0, 0, 1, 1]);
});
