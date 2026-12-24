import test from 'node:test';
import assert from 'node:assert/strict';
import { courseOf, gpxText } from '../src/gpx.js';
import { parseGpx } from '../src/tracks.js';
import { heightIn } from '../src/heights.js';
import { REGIONS } from '../src/geo.js';

const place = (name, lat, lon) => ({ id: name, name, lat, lon });
const A = place('Road end', -40.8, 175.4), B = place('First Hut', -40.81, 175.4), C = place('Far & <High> Hut', -40.82, 175.41), D = place('Last Hut', -40.84, 175.41);
const way = (...points) => ({ parts: [{ points }], unofficialKm: 0 });
const leg = (from, to, w, names = {}) => ({ from, to, way: w, leg: { from: from?.name ?? names.from ?? '', to: to?.name ?? names.to ?? '' } });
const on = (p) => [p.lat, p.lon];

test('a course follows the tracks in order, there and back', () => {
  const c = courseOf([leg(A, B, way(on(A), [-40.805, 175.401], on(B))), leg(B, A, way(on(B), [-40.805, 175.401], on(A)))], (p) => p !== A);
  assert.deepEqual(c.points[0], on(A));
  assert.deepEqual(c.points.at(-1), on(A));
  assert.ok(c.points.some((p) => p[0] === -40.805 && p[1] === 175.401));
  assert.deepEqual(c.stops.map((s) => [s.name, s.hut]), [['Road end', false], ['First Hut', true]]);
  assert.deepEqual([c.straight, c.unknown], [[], []]);
  assert.ok(c.km > 2.2 && c.km < 2.3);
});

test('a leg with no track, and a hole left by an unknown stop, are both reported', () => {
  const none = courseOf([leg(A, B, null)]);
  assert.deepEqual(none.straight, [['Road end', 'First Hut']]);
  const c = courseOf([leg(A, B, way(on(A), on(B))), leg(B, null, null, { to: 'Secret camp' }), leg(null, C, null, { from: 'Secret camp' }), leg(C, D, way(on(C), on(D)))]);
  assert.deepEqual(c.unknown, ['Secret camp']);
  assert.deepEqual(c.straight, [['First Hut', 'Far & <High> Hut']]);
  assert.deepEqual(courseOf([leg(null, A, null), leg(A, B, null), leg(B, null, null)]).blank, ['before Road end', 'after First Hut']);
  assert.equal(courseOf([leg(null, null, null)]).points.length, 0);
});

test('the file reads back as the same line, with awkward names', () => {
  const c = courseOf([leg(A, C, way(on(A), on(C)))]), text = gpxText({ name: 'Me & "you" <3\u0001', course: c, height: () => 812.4 });
  const got = parseGpx(text);
  assert.equal(got.points.length, c.points.length);
  assert.ok(got.points.every((p) => p[2] === 812));
  assert.match(text, /<name>Me &amp; &quot;you&quot; &lt;3<\/name>/);
  assert.match(text, /<name>Far &amp; &lt;High&gt; Hut<\/name>/);
  assert.ok(text.indexOf('<wpt') < text.indexOf('<trk>')); // the order GPX asks for
  assert.doesNotMatch(gpxText({ name: 'x', course: c, height: (lat) => (lat < -40.81 ? null : 5) }), /<ele>/);
});

test('heights are read between the points of the grid, and not off its edge', () => {
  const region = REGIONS[0], grid = { data: Float32Array.from([0, 100, 200, 300]), w: 2, h: 2 }, world = 256 * 4096;
  const lon = (region.x0 + region.w / 2) / world * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (region.y0 + region.h / 2) / world))) * 180 / Math.PI;
  assert.ok(Math.abs(heightIn(grid, region, lat, lon) - 150) < 0.01);
  assert.equal(heightIn(grid, region, 0, 0), null);
});
