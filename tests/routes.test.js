import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNetwork, findWay, joinCamps, joinRoutes, roadPlaces, routeEnds } from '../src/network.js';
import { against, arrows, cleanRoute, endsIn, facing, pointed, readNotes, routeFrom, sections, routesOn, setNotes, turnRound, wholeWay } from '../src/routes.js';
import { readRecording } from '../src/tracks.js';
import { timeEnds, timedBy, useTimes } from '../src/guidetimes.js';
import { campsOn } from '../src/camps.js';
import * as store from '../src/store.js';
import { distance } from '../src/geo.js';
import given from '../src/data/guided.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };

const gpx = (body, creator = 'http://routeguides.co.nz/') => new TextEncoder().encode(`<gpx xmlns='http://www.topografix.com/GPX/1/0' version='1.0' creator='${creator}'>${body}</gpx>`).buffer;
const file = gpx(`<trk><name>
  Low Hut to High Point via The Spur
 </name><author> someone </author><url>
  http://routeguides.co.nz/routes/-12
 </url><trkseg><trkpt lat='-41' lon='175'><ele>100</ele></trkpt><trkpt lat='-41' lon='175.02'><ele>500</ele></trkpt><trkpt lat='-41' lon='175.03'><ele>450</ele></trkpt></trkseg></trk>`);
const route = async (over = {}) => ({ ...routeFrom((await readRecording('x.gpx', file))[0], 'gr-test', 'tararua'), ...over });
/** Two tracks with a gap between them that only the route fills. */
const net = () => {
  const mk = (a, b, points) => ({ a, b, kind: 'track', name: '', km: 1, up: 0, down: 0, top: null, points }), low = mk(1, 2, [[-41.01, 175], [-41, 175]]), high = mk(3, 4, [[-41, 175.03], [-41.01, 175.03]]), n = { places: { car: 1, end: 4 }, steps: new Map(), lines: [low, high], beside: new Map() };
  for (const e of n.lines) { n.steps.set(e.a, [{ to: e.b, e, back: false, up: 0, hours: 1 }]); n.steps.set(e.b, [{ to: e.a, e, back: true, up: 0, hours: 1 }]); }
  return n;
};
const join = (n, routes, stops = []) => { joinCamps(n, routeEnds(routes)); joinRoutes(n, routes, stops); return n; };

test('a Route Guides file is known as a route, with its page and author', async () => {
  const [r] = await readRecording('x.gpx', file);
  assert.deepEqual([r.name, r.guided, r.src, r.by], ['Low Hut to High Point via The Spur', true, 'https://www.routeguides.co.nz/routes/-12', 'someone']);
  await assert.rejects(readRecording('empty.gpx', new TextEncoder().encode("<gpx version='1.0' creator='http://routeguides.co.nz/'/>").buffer), /no line in it/);
  const [own] = await readRecording('x.gpx', gpx('<trk><trkseg><trkpt lat="-41" lon="175"/><trkpt lat="-41" lon="175.1"/></trkseg></trk>', 'Garmin Connect'));
  assert.equal(own.guided, undefined);
});
test('the guide\'s words turn a route round when they go the other way from the file', async () => {
  const r = await route(), words = 'Distance: 3 km (2.5 DOC hours)\nFrom High Point to Low Hut via The Spur View\nGPX info source: Drawn on map';
  assert.deepEqual(readNotes(words), { title: { from: 'High Point', to: 'Low Hut', via: 'The Spur View' }, hours: 2.5, rough: true });
  assert.equal(setNotes(r, words), true);
  assert.deepEqual([r.from, r.to, r.flip, r.name, r.way], ['High Point', 'Low Hut', true, 'High Point to Low Hut via The Spur', '']);
  assert.equal(setNotes(r, words), false, 'pasting them again changes nothing');
  assert.equal(facing(r).points[0][1], 175.03);
  assert.equal(endsIn('Carkeek Ridge'), null);
});
test('climb and hours swap over when a route is turned round', async () => {
  const r = await route(), one = facing(r);
  assert.deepEqual([one.up, one.down], [400, 50]);
  turnRound(r);
  const other = facing(r);
  assert.deepEqual([other.up, other.down], [50, 400]);
  assert.ok(Math.abs(one.back - other.hours) < 1e-9);
});
test('a plan joins a route to the tracks at its ends, both ways, and knows when it goes against it', async () => {
  const r = facing(await route({ notes: 'Up the spur.' })), n = join(net(), [r]), there = findWay(n, 'car', 'end'), back = findWay(n, 'end', 'car');
  assert.ok(there && back);
  const on = routesOn([r], [{ day: 0, way: there }]), off = routesOn([r], [{ day: 1, way: back }]);
  assert.deepEqual([on[0].back, off[0].back], [false, true]);
  assert.equal(against(on[0]), '');
  assert.match(against(off[0]), /notes are written from Low Hut to High Point/);
  assert.match(against({ r: { ...r, way: 'one', why: 'Loose scree' }, back: true }), /wrong way along a one way.*Loose scree\.$/);
  assert.equal(against({ r: { ...r, way: 'either' }, back: true }), '');
  assert.ok(back.hours < 20 && there.up === 400 && Math.round(back.up) === 50);
});
test('a plan goes the long way round before it goes against a one way route, and its hours stay honest', async () => {
  const r = facing(await route({ way: 'one' })), n = net(), e = { a: 2, b: 3, kind: 'track', name: 'Long way', km: 20, up: 0, down: 0, top: null, points: [[-41, 175], [-41.1, 175.01], [-41, 175.03]] };
  assert.ok(findWay(join(net(), [r]), 'end', 'car').hours < 20, 'the only way is still shown, at its real hours');
  n.lines.push(e); n.steps.get(2).push({ to: 3, e, back: false, up: 0, hours: 9 }); n.steps.get(3).push({ to: 2, e, back: true, up: 0, hours: 9 });
  join(n, [r]);
  assert.ok(findWay(n, 'car', 'end').names.includes(r.name));
  assert.deepEqual(findWay(n, 'end', 'car').names, ['Long way']);
});
test('a hut with no other track is reached by a route, and let go when the route is deleted', async () => {
  const r = facing(await route()), hut = { id: 'lone', lat: -41.0005, lon: 175.02 }, n = join(net(), [r], [hut]);
  assert.ok(findWay(n, 'car', 'lone').up > 390);
  join(n, [], [hut]);
  assert.equal(n.places.lone, undefined);
  assert.equal(findWay(n, 'car', 'end'), null);
});
test('Carkeek Ridge goes from the Pinnacles to the hut, as its guide does, and joins the main range', () => {
  const r = facing(cleanRoute(given.find((x) => x.id === 'rg-679'))), hut = huts.find((h) => h.name === 'Carkeek Hut');
  assert.deepEqual([r.from, r.to, Math.round(r.up), Math.round(r.down), r.hours, r.way, r.rough], ['Waiohine Pinnacles', 'Carkeek Hut', 257, 618, 3, 'either', true]);
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url)))), near = huts.filter((h) => h.region === 'tararua');
  joinCamps(n, [...campsOn('tararua'), ...routeEnds([r])]); joinRoutes(n, [r], near);
  const w = findWay(n, 'tararua/tarn-ridge-hut', hut.id), on = routesOn([r], [{ day: 0, way: w }]);
  assert.equal(on[0]?.back, false);
  assert.equal(routesOn([r], [{ day: 0, way: findWay(n, hut.id, 'tararua/tarn-ridge-hut') }])[0]?.back, true);
  const whole = wholeWay([r], { id: 'a', lat: r.points[0][0], lon: r.points[0][1] }, hut);
  assert.equal(whole.hours, 3);
  assert.equal(wholeWay([r], hut, { id: 'a', lat: r.points[0][0], lon: r.points[0][1] }), null);
});
test('arrows point along the line, and a short line still has one', () => {
  const [[a, tip, b]] = arrows([[0, 0], [10, 0]], 100, 2);
  assert.ok(tip[0] > a[0] && tip[0] > b[0] && tip[1] === 0 && a[1] === -b[1]);
  assert.equal(arrows([[0, 0], [100, 0], [100, 100]], 50, 2).length, 4);
});
test('a route is kept, synced and backed up like the rest of the record', async () => {
  const r = await route({ way: 'one', why: 'Steep', src: 'javascript:alert(1)' }), ids = new Set();
  assert.equal(cleanRoute(r).src, '');
  assert.equal(cleanRoute({ ...r, points: [['x', 1], [2, 3]] }), null);
  assert.equal(cleanRoute({ ...r, way: 'constructor' }).way, '');
  store.state.sync = {};
  assert.ok(store.applyItem({ kind: 'guide', id: r.id, data: r, edited: 5, deleted: false }, ids));
  assert.equal(store.state.guides[0].way, 'one');
  assert.match(store.backup(), /"guides":\[\{"id":"gr-test"/);
  const print = store.state.sync['guide/gr-test'][0];
  turnRound(store.state.guides[0]); store.stampEdits();
  assert.notEqual(store.state.sync['guide/gr-test'][0], print, 'turning it round counts as a change');
  assert.ok(store.applyItem({ kind: 'guide', id: r.id, edited: Date.now() + 1e6, deleted: true }, ids));
  assert.equal(store.state.guides.length, 0);
});

const seg = (...points) => `<trkseg>${points.map(([a, b]) => `<trkpt lat="${a}" lon="${b}"><ele>100</ele></trkpt>`).join('')}</trkseg>`;
test('a file of tracks that branch comes in as a section for each stretch between junctions', async () => {
  const [rec] = await readRecording('x.gpx', gpx(`<trk><name>The lot</name>${seg([-41, 175], [-41, 175.01], [-41, 175.02])}${seg([-41.01, 175.01], [-41.0001, 175.01])}</trk>`));
  const all = sections(rec, [{ name: 'The Hut', lat: -41, lon: 175.0201 }]);
  assert.deepEqual(all.map((r) => [r.from, r.to]), [['Junction 1', 'Junction 2'], ['Junction 2', 'The Hut'], ['Junction 3', 'Junction 2']]);
  assert.ok(all.every((r) => r.set === 'The lot' && !r.pieces));
});
test('pieces that only follow on from each other are one route, and a plain file is left alone', async () => {
  const [rec] = await readRecording('x.gpx', gpx(`<trk><name>One</name>${seg([-41, 175], [-41, 175.01])}${seg([-41, 175.0101], [-41, 175.02])}</trk>`));
  assert.deepEqual(sections(rec).map((r) => [r.name, r.points.length]), [['One', 4]]);
  const [plain] = await readRecording('x.gpx', file);
  assert.equal(sections(plain)[0], plain);
});
test('a track that is in the file twice comes in once, and a wandering recording is steadied', async () => {
  const a = [[-41, 175], [-41, 175.01], [-41, 175.02]], b = [[-41, 175.02], [-41.01, 175.02]], walked = Array.from({ length: 101 }, (_, i) => [-41.01 - i * 0.0001, 175.02 + (i % 2) * 0.00004]);
  const [rec] = await readRecording('x.gpx', gpx(`<trk><name>Twice</name>${seg(...a)}${seg(...b)}${seg(...walked)}${seg([-41, 175.02], [-41, 175.04])}${seg(...a)}${seg(...[...b].reverse())}</trk>`));
  const all = sections(rec), long = (ps) => ps.slice(1).reduce((n, p, i) => n + distance(ps[i][0], ps[i][1], p[0], p[1]), 0);
  assert.equal(all.length, 4);
  assert.deepEqual(all[0].points.length, 3);
  assert.ok(all[2].points.length < 45 && long(all[2].points) < long(walked), 'fewer points, and shorter');
  assert.deepEqual([all[2].points[0], all[2].points.at(-1)].map((p) => p.slice(0, 2)), [walked[0], walked.at(-1)].map((p) => p.map((x) => +x.toFixed(5))));
});
test('a route with no direction and no words has no arrows and gives no warning', async () => {
  const bare = facing(await route()), told = facing(await route({ notes: 'Up.' }));
  assert.deepEqual([bare, told, { ...bare, way: 'either' }, { ...bare, way: 'one' }].map(pointed), [false, true, false, true]);
  assert.equal(against({ r: bare, back: true }), '');
});
test('a direction works on a track the map already has, without a second line for plans', () => {
  const n = net(), line = n.lines[0], r = facing(cleanRoute({ id: 'gr-over', name: 'Low Road', region: 'tararua', from: 'a', to: 'b', way: 'one', points: line.points.map((p) => [...p, 100]) }));
  join(n, [r]);
  assert.ok(n.mapped.has('gr-over'));
  n.places.fork = 2;
  const up = findWay(n, 'car', 'fork'), down = findWay(n, 'fork', 'car');
  assert.deepEqual([up.unofficialKm, down.unofficialKm], [0, 0]);
  assert.equal(routesOn([r], [{ day: 0, way: up }])[0].back, false);
  assert.match(against(routesOn([r], [{ day: 0, way: down }])[0]), /wrong way/);
});
test('the Mangahao sections meet, and join Dam No. 1 to Burn Hut by College Creek', () => {
  const rs = given.filter((x) => /Massey Knob/.test(x.set)).map((x) => facing(cleanRoute(x)));
  assert.equal(rs.length, 8);
  assert.ok(rs.every((r) => r.way === 'either'), 'James2: always fine both ways');
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url)))), near = huts.filter((h) => h.region === 'tararua');
  joinCamps(n, [...campsOn('tararua'), ...routeEnds(rs)]); joinRoutes(n, rs, near);
  const w = findWay(n, 'rg-650-8/start', 'tararua/burn-hut');
  assert.ok(w.km > 5.5 && w.km < 7, `${w.km}`);
  assert.deepEqual(routesOn(rs, [{ day: 0, way: w }]).map((x) => [x.r.id, x.back]), [['rg-650-8', false], ['rg-650-4', true], ['rg-650-2', true]]);
  assert.ok(findWay(n, 'tararua/burn-hut', 'rg-650-7/finish').unofficialKm > 4, 'Massey Knob has no other track');
});
test('the Putara Road sections join Herepai Hut to the main range and to the Mangahao River', () => {
  const rs = given.filter((x) => /Putara/.test(x.set)).map((x) => facing(cleanRoute(x))), all = given.map((x) => facing(cleanRoute(x)));
  assert.deepEqual(rs.map((r) => r.way), Array(9).fill('either'));
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url)))), near = huts.filter((h) => h.region === 'tararua');
  joinCamps(n, [...campsOn('tararua'), ...routeEnds(all)]); joinRoutes(n, all, near);
  const w = findWay(n, 'tararua/herepai-hut', 'rg-713-8/finish');
  assert.ok(w.km > 6 && w.km < 10, `${w.km}`);
  assert.deepEqual(routesOn(all, [{ day: 0, way: w }]).map((x) => [x.r.id, x.back]), [['rg-713-3', false], ['rg-713-4', false], ['rg-713-6', false], ['rg-713-8', false]]);
  assert.ok(n.mapped.has('rg-713-9') && n.mapped.has('rg-713-1'), 'the valley track and the road end track were on the map already');
});
test('climb and descent swap over when a plan goes the other way, on every section that comes with the site', () => {
  const all = given.map((x) => facing(cleanRoute(x))), n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url)))), near = huts.filter((h) => h.region === 'tararua');
  joinCamps(n, [...campsOn('tararua'), ...routeEnds(all)]); joinRoutes(n, all, near);
  for (const r of all) {
    const [there, back] = [findWay(n, `${r.id}/start`, `${r.id}/finish`), findWay(n, `${r.id}/finish`, `${r.id}/start`)], rise = r.points.at(-1)[2] - r.points[0][2];
    assert.ok(Math.abs(there.up - back.down) < 5 && Math.abs(there.down - back.up) < 5, `${r.name}: ${[there.up, there.down, back.up, back.down].map(Math.round)}`);
    assert.ok(Math.abs(there.up - there.down - rise) < 30, `${r.name} rises ${rise} m, not ${Math.round(there.up - there.down)}`);
  }
  const way = (a, b) => findWay(n, `${a}`, `${b}`), west = way('rg-713-6/start', 'rg-713-6/finish');
  assert.ok(west.up > 170 && west.down > 190, 'East Peak to West Peak goes down to a saddle and up again');
  assert.ok(way('tararua/herepai-hut', 'rg-713-3/finish').hours > way('rg-713-3/finish', 'tararua/herepai-hut').hours, 'Ruapae takes longer up than down');
  const carkeek = all.find((r) => r.id === 'rg-679');
  assert.deepEqual([carkeek.up, carkeek.down].map(Math.round), [257, 618], 'the gain and loss its guide gives');
});
test('the Waiopehu to Mitre Flats sections join the Oriwa Ridge and the upper Otaki to the tracks', () => {
  const all = given.map((x) => facing(cleanRoute(x))), rs = all.filter((r) => r.id.startsWith('rg-2275')), n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url)))), near = huts.filter((h) => h.region === 'tararua');
  assert.equal(rs.length, 23, 'two of its 25 are on the site from other files');
  joinCamps(n, [...campsOn('tararua'), ...routeEnds(all)]); joinRoutes(n, all, near);
  const otaki = findWay(n, 'tararua/te-matawai-hut', 'rg-2275-2/start'), oriwa = findWay(n, 'tararua/waiopehu-hut', 'rg-2275-19/finish');
  assert.ok(otaki.down > 440 && otaki.down - otaki.up > 440, 'down the Otaki from the hut');
  assert.ok(oriwa.km > 5 && oriwa.km < 8, `${oriwa.km}`);
});
test('every section that comes with the site starts and ends at the huts and peaks it is named for', () => {
  const peaks = ['tararua', 'remutaka', 'ruahine'].flatMap((id) => JSON.parse(readFileSync(new URL(`../public/range/${id}.json`, import.meta.url))).peaks), spots = [...huts.map((h) => [h.name, h.lat, h.lon, 150]), ...peaks.map(([name, lat, lon]) => [name, lat, lon, 260])];
  let checked = 0;
  for (const r of given.map((x) => facing(cleanRoute(x)))) for (const [name, p] of [[r.from, r.points[0]], [r.to, r.points.at(-1)]]) {
    const same = spots.filter((s) => s[0] === name);
    if (!same.length) continue;
    checked++;
    assert.ok(same.some((s) => distance(p[0], p[1], s[1], s[2]) < s[3]), `${r.name}: ${name}`);
  }
  assert.ok(checked > 35, `${checked}`);
});

test('a stretch the guide says is slow takes the guide\'s time, in the direction it speaks of', () => {
  const routes = given.map(cleanRoute).map(facing).filter((r) => r.region === 'tararua'), near = huts.filter((h) => h.region === 'tararua');
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url))));
  joinCamps(n, [...campsOn('tararua'), ...routeEnds(routes), ...timeEnds('tararua')]);
  joinRoutes(n, routes, [...near, ...campsOn('tararua'), ...timeEnds('tararua')]);
  const go = (a, b) => findWay(n, `tararua/${a}`, `tararua/${b}`), plain = go('cow-creek-hut', 'mitre-flats-hut').hours;
  const before = go('cow-creek-hut', 'arete-forks-hut');
  assert.ok(before.hours < 3);
  const all = () => JSON.stringify([...n.steps.values(), ...n.beside.values()].flat().map((s) => [s.hours, s.cost]));
  useTimes(n, 'tararua');
  const once = all();
  assert.equal(go('cow-creek-hut', 'arete-forks-hut').km, before.km, 'the way itself stays the same');
  for (const [a, b] of [['cow-creek-hut', 'arete-forks-hut'], ['arete-forks-hut', 'cow-creek-hut']]) assert.equal(go(a, b).hours.toFixed(1), '4.5');
  assert.equal(go('dundas-hut', 'cattle-ridge-hut').hours.toFixed(1), '4.5');
  assert.match(timedBy(go('dundas-hut', 'cattle-ridge-hut')), /^Tararua Footprints \(section 2\.8\)$/);
  assert.equal(go('atiwhakatu-hut', 'jumbo-hut').hours.toFixed(1), '2.0');
  assert.equal(go('jumbo-hut', 'atiwhakatu-hut').hours.toFixed(1), '1.5');
  assert.equal(go('cow-creek-hut', 'mitre-flats-hut').hours.toFixed(2), plain.toFixed(2), 'one that was right already is left alone');
  assert.equal(timedBy(go('cow-creek-hut', 'mitre-flats-hut')), '');
  useTimes(n, 'tararua');
  assert.equal(all(), once, 'doing it again adds nothing');
});

test('the Papatahi Crossing takes the hours people need, both ways, and says where they come from', () => {
  const routes = given.map(cleanRoute).map(facing).filter((r) => r.region === 'remutaka'), stops = [...campsOn('remutaka'), ...timeEnds('remutaka')];
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/remutaka.json', import.meta.url))));
  joinCamps(n, [...stops, ...routeEnds(routes)]);
  joinRoutes(n, routes, [...huts.filter((h) => h.region === 'remutaka'), ...stops]);
  useTimes(n, 'remutaka');
  const road = 'rg-77-7/finish', hut = 'remutaka/wharepapa-hut', far = 'remutaka/papatahi-hut';
  for (const [a, b, hours] of [[road, hut, 4], [hut, far, 4.5], [road, far, 8.5]]) for (const w of [findWay(n, a, b), findWay(n, b, a)]) {
    assert.equal(w.hours.toFixed(1), hours.toFixed(1), `${a} to ${b}`);
    assert.equal(timedBy(w), 'times from the track sign and from past parties on the Papatahi Crossing');
  }
});

test('McGregor Bivvy is reached from the main ridge, and Mitre Flats Hut from Blue Range over Te Mara', () => {
  const routes = given.map(cleanRoute).map(facing), near = huts.filter((h) => h.region === 'tararua'), n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url))));
  joinCamps(n, routeEnds(routes));
  joinRoutes(n, routes, near);
  const bivvy = findWay(n, 'tararua/jumbo-hut', 'tararua/mcgregor-bivvy'), over = findWay(n, 'tararua/mitre-flats-hut', 'tararua/blue-range-hut');
  assert.ok(bivvy.km < 6 && bivvy.names.includes('McGregor Bivvy to McGregor Bivvy turn-off'), `${bivvy.km} km`);
  assert.ok(over.km < 8 && over.up > 800, `${over.km} km, ${over.up} m`);
});

test('the Remutaka sections join up with the huts there, and none of the site\'s routes says its direction is a guess', () => {
  const routes = given.map(cleanRoute).map(facing), mine = routes.filter((r) => r.region === 'remutaka'), near = huts.filter((h) => h.region === 'remutaka'), n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/remutaka.json', import.meta.url))));
  joinCamps(n, [...campsOn('remutaka'), ...routeEnds(mine)]);
  joinRoutes(n, mine, [...near, ...campsOn('remutaka')]);
  const boar = findWay(n, 'remutaka/raukawa-lodge', 'remutaka/boar-inn'), over = findWay(n, 'remutaka/waiorongomai-hut', 'remutaka/papatahi-hut'), head = findWay(n, 'rg-77-1/start', 'remutaka/waiorongomai-hut');
  assert.ok(boar.km < 1, `${boar.km}`);
  assert.ok(over.km < 14 && over.up > 1000, `${over.km} km, ${over.up} m`);
  assert.ok(head.km > 19 && head.km < 21, `${head.km}`);
  for (const r of routes) { assert.equal(r.way, 'either', r.name); assert.doesNotMatch(r.why, /Assumed|Nobody has said/, r.name); }
});

test('the southern Ruahine joins up: Kumeti Road takes the hours DOC gives, and Kiritaki Hut can be left for Wharite Peak', () => {
  const routes = given.map(cleanRoute).map(facing).filter((r) => r.region === 'ruahine'), stops = [...campsOn('ruahine'), ...timeEnds('ruahine')];
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/ruahine.json', import.meta.url)))), hut = 'ruahine/kiritaki-hut';
  joinCamps(n, [...stops, ...routeEnds(routes)]);
  joinRoutes(n, routes, [...huts.filter((h) => h.region === 'ruahine'), ...stops]);
  useTimes(n, 'ruahine');
  for (const w of [findWay(n, 'ruahine/kumeti-road', hut), findWay(n, hut, 'ruahine/kumeti-road')]) {
    assert.equal(w.hours.toFixed(1), '5.5');
    assert.equal(timedBy(w), "DOC's time for Kumeti Road to Kiritaki Hut");
  }
  const over = findWay(n, hut, 'rg-492-4/start'); // the Wharite Peak Track dips over the edge of the area, so the map has it in two pieces
  assert.ok(over.km > 11 && over.km < 14 && over.up > 1200, `${over.km} km`);
  assert.ok(!over.names.includes('Wharite Peak Track to Ridge towards Ross Peak'), 'a few metres along the end of a route is not that route');
  const down = findWay(n, hut, 'rg-492-6/start');
  assert.ok(down.down > 600 && down.up < 320, 'down to No. 1 Line');
});

test('Stanfield Hut is reached from Tamaki West Road by Homes Ridge, not over the tops, and the river between the Pohangina huts takes the time it does', () => {
  const routes = given.map(cleanRoute).map(facing).filter((r) => r.region === 'ruahine'), stops = [...campsOn('ruahine'), ...timeEnds('ruahine')], at = (id) => `ruahine/${id}`;
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/ruahine.json', import.meta.url))));
  joinCamps(n, [...stops, ...routeEnds(routes)]);
  joinRoutes(n, routes, [...huts.filter((h) => h.region === 'ruahine'), ...stops]);
  useTimes(n, 'ruahine');
  const ridge = findWay(n, at('tamaki-west-road'), at('stanfield-hut'));
  assert.ok(ridge.km < 5.5 && ridge.up < 450 && ridge.up > ridge.down, `${ridge.km} km, ${ridge.up} m up`);
  for (const [a, b, hours] of [['mid-pohangina-hut', 'ngamoko-hut', 2.5], ['cattle-creek-hut', 'mid-pohangina-hut', 2.5], ['ngamoko-hut', 'piripiri-hut', 5], ['takapari-road', 'mid-pohangina-hut', 6.5]]) for (const w of [findWay(n, at(a), at(b)), findWay(n, at(b), at(a))]) assert.equal(w.hours.toFixed(1), hours.toFixed(1), `${a} to ${b}`);
  const bivvy = findWay(n, at('limestone-road'), at('toka-bivvy')), view = findWay(n, 'rg-2226-23/start', at('longview-hut'));
  assert.ok(bivvy.km < 8 && Math.abs(bivvy.hours - 4.5) < 0.5, `along the tops to Toka Bivvy, not by the river: ${bivvy.km} km, ${bivvy.hours} h`);
  assert.ok(view.km < 3.6 && view.up > 400, `${view.km} km from the Kashmir Road car park to Longview`);
  assert.equal(findWay(n, at('longview-hut'), at('makaretu-hut')).hours.toFixed(1), '4.5');
  const river = findWay(n, at('ngamoko-hut'), at('mid-pohangina-hut'));
  assert.ok(river.down > river.up, 'down the river');
});

test('the central and northern Ruahine joins up, by the short ways and not long detours, with the hours DOC and past parties give', () => {
  const at = (id) => `ruahine/${id}`, routes = given.map(cleanRoute).map(facing).filter((r) => r.region === 'ruahine'), stops = [...campsOn('ruahine'), ...timeEnds('ruahine')], near = huts.filter((h) => h.region === 'ruahine');
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/ruahine.json', import.meta.url))));
  roadPlaces(n, 'ruahine', near, JSON.parse(readFileSync(new URL('../src/data/roadends.json', import.meta.url))));
  joinCamps(n, [...stops, ...routeEnds(routes)]);
  joinRoutes(n, routes, [...near, ...stops]);
  useTimes(n, 'ruahine');
  for (const [a, b, km] of [['kashmir-road', 'daphne-hut', 7], ['makaretu-hut', 'hapi-daze-hut', 3.5], ['awatere-hut', 'hapi-daze-hut', 6], ['wakarara-road', 'barlow-hut', 7.5], ['upper-makaroro-hut', 'kylie-bivvy', 5], ['ruahine-corner-hut', 'upper-makaroro-hut', 11], ['aranga-hut', 'kylie-bivvy', 10], ['rockslide-hut', 'aranga-hut', 7], ['waterfall-hut', 'crow-hut', 12], ['no-mans-ruahine-hut', 'dead-dog-hut', 6], ['no-mans-ruahine-hut', 'no-mans-end', 11]]) {
    const w = findWay(n, at(a), at(b)), back = findWay(n, at(b), at(a));
    assert.ok(w?.km < km, `${a} to ${b}: ${w?.km} km`);
    assert.ok(Math.abs(w.up - back.down) < 5 && Math.abs(w.down - back.up) < 5, `${a} to ${b}: the climb going is the descent coming back`);
  }
  for (const [a, b, hours] of [['triangle-hut', 'iron-gate-hut', 2.5], ['north-block-road', 'hinerua-hut', 6], ['waterfall-hut', 'smiths-stream-hut', 7.5], ['iron-bark-hut', 'colenso-hut', 5.5], ['barlow-hut', 'upper-makaroro-hut', 5]]) assert.equal(findWay(n, at(a), at(b)).hours.toFixed(1), hours.toFixed(1), `${a} to ${b}`);
});

test('Island Forks Hut is reached up the river from Waitewaewae Hut, and over the tops from the Mick Track', () => {
  const routes = given.map(cleanRoute).map(facing).filter((r) => r.region === 'tararua'), near = huts.filter((h) => h.region === 'tararua'), hut = 'tararua/island-forks-hut';
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url))));
  const roads = roadPlaces(n, 'tararua', near, JSON.parse(readFileSync(new URL('../src/data/roadends.json', import.meta.url))));
  joinCamps(n, [...campsOn('tararua'), ...routeEnds(routes)]); joinRoutes(n, routes, near);
  const river = findWay(n, 'tararua/waitewaewae-hut', hut);
  assert.ok(river.km < 7 && Math.abs(river.hours - 2.5) < 0.4, `a party took 2 h 30, not ${river.hours}`);
  const west = findWay(n, hut, 'rg-2659-2/finish');
  assert.ok(west.up > 500 && west.up > west.down, 'up to Mick');
  assert.ok(roads.some((r) => findWay(n, r.id, hut)?.names.includes('Mick Track')), 'and from a road by the Mick Track');
});

test('each route from NZ Route Guides links to its own page, not to the one page its file names', () => {
  const pages = JSON.parse(readFileSync(new URL('../src/data/guidepages.json', import.meta.url))), routes = given.map(cleanRoute);
  for (const id of Object.keys(pages)) assert.ok(routes.some((r) => r.id === id && r.src), `${id} is a route from Route Guides`);
  for (const on of Object.values(pages)) for (const [n, title] of on) assert.ok(n > 0 && title.includes(' to '));
  assert.deepEqual(routes.filter((r) => r.src && !pages[r.id]).map((r) => r.id), ['rg-2226-2'], 'only this one has no sure match');
  const of = (id) => pages[id].map(([n]) => n);
  assert.deepEqual([of('rg-2226-1'), of('rg-2226-10'), of('rg-671-1'), of('rg-671-5'), of('rg-494-4')], [[2226], [2227], [671], [674], [31, 32]]);
  // The title names the hut at an end that is a hut, unless the page is for a longer or shorter stretch.
  for (const id of ['rg-2659-1', 'rg-2275-14', 'rg-462-12', 'rg-671-7']) { const r = routes.find((x) => x.id === id); assert.ok([r.from, r.to].some((n) => pages[id][0][1].includes(n.replace(/ Hut$/, ''))), id); }
});
