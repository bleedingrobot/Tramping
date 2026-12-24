import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { camps, campsOn, drivable, wayIn } from '../src/camps.js';
import { findPlace } from '../src/analyse.js';
import { distance, REGIONS } from '../src/geo.js';
import { buildNetwork, findWay, joinCamps } from '../src/network.js';
import huts from '../src/data/huts.json' with { type: 'json' };

const net = (id) => buildNetwork(JSON.parse(readFileSync(new URL(`../public/range/${id}.json`, import.meta.url))));

test('every campsite is in the country, in a known area or none, with its own id and name', () => {
  assert.ok(camps.length > 300);
  assert.equal(new Set([...camps, ...huts].map((c) => c.id)).size, camps.length + huts.length);
  const names = new Set(huts.map((h) => h.name));
  assert.equal(new Set(camps.map((c) => c.name).filter((n) => !names.has(n))).size, camps.length);
  for (const c of camps) {
    assert.ok(c.lat < -34 && c.lat > -47.5 && c.lon > 166 && c.lon < 179, c.name);
    assert.ok(c.region ? REGIONS.some((r) => r.id === c.region) && Number.isFinite(c.alt) : c.region === null, c.name);
    assert.ok(!/\(except in|\(drin|<|&/.test(c.has ?? ''), c.has);
  }
});
test('a campsite is found by name, and a hut of nearly the same name is not mistaken for it', () => {
  const near = [...huts.filter((h) => h.region === 'nelson-lakes'), ...campsOn('nelson-lakes')];
  assert.equal(findPlace('Angelus Hut Campsite', near).camp, true);
  assert.ok(!findPlace('Angelus Hut', near).camp);
});
test('the way in is told in words', () => {
  assert.equal(wayIn({ way: 'Boat, Foot, Mountain bike' }), 'You can get here by boat, on foot or by mountain bike.');
  assert.equal(wayIn({}), '');
  assert.ok(drivable({ way: '4WD' }) && !drivable({ way: 'Foot' }) && !drivable({}));
});
test('a cut track adds up to the whole, both ways', () => {
  const line = { a: 1, b: 2, kind: 'track', km: 4, up: 400, down: 100, top: [-41, 175.03, 900], points: [[-41, 175], [-41, 175.03], [-41, 175.04]] };
  const n = { places: { x: 1, y: 2 }, steps: new Map(), lines: [line], beside: new Map() };
  n.steps.set(1, [{ to: 2, e: line, back: false, up: 400, hours: 3 }]); n.steps.set(2, [{ to: 1, e: line, back: true, up: 100, hours: 3 }]);
  joinCamps(n, [{ id: 'c1', lat: -41, lon: 175.015 }, { id: 'c2', lat: -41, lon: 175.035 }, { id: 'far', lat: -41.1, lon: 175.02 }]);
  assert.equal(n.places.far, undefined);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
  const w = ['x', 'c1', 'c2', 'y'].slice(1).map((to, i) => findWay(n, ['x', 'c1', 'c2'][i], to)), back = ['c2', 'c1', 'x'].map((to, i) => findWay(n, ['y', 'c2', 'c1'][i], to));
  near(w.reduce((s, x) => s + x.km, 0), 4); near(w.reduce((s, x) => s + x.up, 0), 400); near(back.reduce((s, x) => s + x.up, 0), 100);
  near(w[0].up, 200); near(w[2].up, 0); // the climb ends at the highest point
  assert.deepEqual(w.map((x) => x.top?.[2]), [undefined, 900, undefined]);
  near(back[0].parts[0].points[0][1], 175.04); near(back[0].parts[0].points.at(-1)[1], 175.035);
});
test('a campsite on a loop track is reached either way round', () => {
  const loop = { a: 1, b: 1, kind: 'track', km: 3, up: 90, down: 90, points: [[-41, 175], [-41, 175.01], [-41.01, 175.01], [-41, 175]] };
  const n = { places: { x: 1 }, steps: new Map([[1, [{ to: 1, e: loop, back: false, up: 90, hours: 1 }]]]), lines: [loop], beside: new Map() };
  joinCamps(n, [{ id: 'c', lat: -41, lon: 175.005 }]);
  for (const s of [...n.beside.values()].flat()) assert.ok(s.hours > 0 && s.e.km > 0);
  assert.ok(findWay(n, 'x', 'c').km < 1);
});
test('joining campsites changes no way between huts, and walks to them start and end in the right place', () => {
  let joined = 0;
  for (const { id } of REGIONS) {
    const plain = net(id), with_ = net(id), here = huts.filter((h) => h.region === id && plain.places[h.id] !== undefined).slice(0, 4);
    joinCamps(with_, campsOn(id));
    assert.deepEqual([...with_.steps.keys()], [...plain.steps.keys()]);
    for (const h of here.slice(1)) { const a = findWay(plain, here[0].id, h.id), b = findWay(with_, here[0].id, h.id); assert.ok(Math.abs((a?.hours ?? 0) - (b?.hours ?? 0)) < 1e-6, h.name); }
    for (const c of campsOn(id).filter((x) => with_.places[x.id])) {
      joined += 1;
      const h = here.find((x) => findWay(with_, c.id, x.id));
      if (!h) continue;
      const w = findWay(with_, c.id, h.id), pts = w.parts.flatMap((p) => p.points);
      assert.ok(distance(pts[0][0], pts[0][1], c.lat, c.lon) < 1, c.name);
      for (let i = 1; i < w.parts.length; i++) assert.ok(distance(...w.parts[i].points[0], ...w.parts[i - 1].points.at(-1)) < 30, c.name);
      assert.ok(w.km > 0 && w.up >= -1e-6 && w.hours > 0, c.name);
    }
  }
  assert.ok(joined > 60, `${joined}`);

});
