import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fewestTrips, finishArea, joined } from '../src/finish.js';
import { bestTrips, gradeFrom, weekendFrom, weigh } from '../src/where.js';
import { dayTops } from '../src/suggest.js';
import { buildNetwork, roadPlaces } from '../src/network.js';
import { REGIONS } from '../src/geo.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const huts = read('src/data/huts.json'), roadends = read('src/data/roadends.json');

/** Tries every set of trips, so it is right but slow. */
function byForce(goals, trips) {
  let best = null;
  const reach = goals.filter((g) => trips.some((t) => t.huts.includes(g)));
  for (let m = 0; m < 1 << trips.length; m++) {
    const set = trips.filter((_, i) => m >> i & 1), hours = set.reduce((n, t) => n + t.hours, 0);
    if (!reach.every((g) => set.some((t) => t.huts.includes(g)))) continue;
    if (!best || set.length < best.n || (set.length === best.n && hours < best.hours)) best = { n: set.length, hours };
  }
  return best;
}

test('the fewest trips match trying every combination', () => {
  let seed = 7;
  const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
  for (let round = 0; round < 150; round++) {
    const goals = Array.from({ length: 3 + rand(6) }, (_, i) => `h${i}`);
    const trips = Array.from({ length: 2 + rand(9) }, () => ({ huts: goals.filter(() => rand(3) === 0).concat('elsewhere'), hours: 1 + rand(20) }));
    const got = fewestTrips(goals, trips), want = byForce(goals, trips);
    assert.ok(got.proven);
    assert.deepEqual([got.trips.length, got.trips.reduce((n, t) => n + t.hours, 0)], [want.n, want.hours], `round ${round}`);
  }
});

test('finishing an area leaves out only huts that no trip reaches, in every area', () => {
  for (const { id } of REGIONS) {
    const net = buildNetwork(read(`public/range/${id}.json`)), here = huts.filter((h) => h.region === id && !h.closed);
    roadPlaces(net, id, here, [...huts, ...roadends]);
    const on = joined(net), goals = here.filter((h) => on.has(net.places[h.id])).map((h) => h.id);
    const { trips, adds, out } = finishArea(net, { huts: here, goals, isBagged: () => false, nights: 2, dayHours: 7 });
    assert.deepEqual([...adds.flat(), ...out].filter((x) => goals.includes(x)).sort(), [...goals].sort(), id);
    assert.ok(adds.every((a) => a.length), `${id}: every trip bags something the ones before it did not`);
    assert.ok(trips.every((t) => t.days.length <= 3 && t.days.every((d) => d.hours <= 7)));
  }
});

test('the weekend is this one until Sunday night', () => {
  assert.equal(weekendFrom('2026-12-24'), '2026-12-26');
  assert.equal(weekendFrom('2026-12-26'), '2026-12-26');
  assert.equal(weekendFrom('2026-12-27'), '2026-12-27');
  assert.equal(weekendFrom('2026-12-28'), '2027-01-02');
});

test('a trip is judged on its worst day, and good weather beats more huts', () => {
  const at = (grades) => grades.map((grade, i) => ({ date: `2026-12-${26 + i}`, grade, gust: 20, rain: 0 }));
  const fine = at([0, 0, 0]), turning = at([0, 2, 0]);
  assert.equal(weigh([fine, turning], '2026-12-26').grade, 2);
  assert.equal(weigh([fine, turning], '2026-12-27').grade, 0);
  assert.equal(weigh([fine, fine], '2026-12-28'), null); // the second day is past the forecast
  assert.equal(weigh([fine, null], '2026-12-26'), null);
  assert.equal(weigh([fine, [fine[0], fine[2]]], '2026-12-26'), null); // a day missing from the forecast is not made up from the next
  const t = (n, hours) => ({ huts: Array(n).fill('x'), hours });
  const ideas = [{ region: 'a', t: t(4, 10), days: [turning, turning] }, { region: 'b', t: t(1, 10), days: [fine, fine] }, { region: 'b', t: t(2, 10), days: [fine, fine] }, { region: 'b', t: t(1, 12), days: [fine, fine] }];
  assert.deepEqual(bestTrips(ideas, '2026-12-26').map((x) => [x.region, x.t.huts.length]), [['b', 2], ['b', 1], ['a', 4]]);
});

test('the weather is read at the highest place of each day', () => {
  const hut = { lat: 1, lon: 2, alt: 900 }, tops = dayTops({ days: [{ to: 'h', top: [3, 4, 1400] }, { to: 'h', top: [3, 4, 600] }, { to: null, top: [3, 4, 600] }, { to: 'h', top: null }] }, () => hut);
  assert.deepEqual(tops.map((p) => p.alt), [1400, 900, 600, 900]);
});

test('an area with no trip to a new hut still shows its weather', () => {
  const list = [0, 0, 2].map((grade, i) => ({ date: `2026-12-${26 + i}`, grade, gust: 20, rain: 0 }));
  assert.equal(gradeFrom([], list, 1, '2026-12-26'), 0);
  assert.equal(gradeFrom([], list, 1, '2026-12-27'), 2);
  assert.equal(gradeFrom([], list, 1, '2026-12-28'), null);
  assert.equal(gradeFrom([], undefined, 1, '2026-12-26'), null);
  assert.equal(gradeFrom([{ days: [list] }, { days: [list.map((d) => ({ ...d, grade: 1 }))] }], undefined, 0, '2026-12-28'), 1); // its trips count when it has any
});
