import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

// Vite reads JSON imports without an attribute; give Node the same behaviour.
registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { readRecording, joinDays, thin } = await import('../src/tracks.js');
const { legsOf, measure, findPlace, planTotals, planHuts } = await import('../src/analyse.js');
const { distance, GAPS, isGap, MAPS, middleOf, nearestArea, nextArea, regionOf, REGIONS } = await import('../src/geo.js');
const { HOME, areaOf } = await import('../src/areas.js');
const store = await import('../src/store.js');
const huts = JSON.parse(readFileSync(new URL('../src/data/huts.json', import.meta.url)));
const hut = (n) => huts.find((h) => h.name === n);
const buf = (b) => Uint8Array.from(b).buffer;

// A straight walk between two huts at 1 m/s.
function walk(a, b, t0, n = 200) {
  return Array.from({ length: n + 1 }, (_, i) => [a.lat + (b.lat - a.lat) * i / n, a.lon + (b.lon - a.lon) * i / n, a.alt + (b.alt - a.alt) * i / n, t0 + i * 30, 120]);
}
const gpx = (pts, name = 'A &amp; B') => `<?xml version="1.0"?><gpx><metadata><name>no</name></metadata><trk><name>${name}</name><trkseg>${pts.map((p) => `<trkpt lat="${p[0]}" lon="${p[1]}"><ele>${p[2]}</ele><time>${new Date(p[3] * 1000).toISOString()}</time><extensions><ns3:TrackPointExtension><ns3:hr>${p[4]}</ns3:hr></ns3:TrackPointExtension></extensions></trkpt>`).join('')}</trkseg></trk></gpx>`;
function fit(pts) {
  const out = [0x40, 0, 0, 20, 0, 5, 253, 4, 0x86, 0, 4, 0x85, 1, 4, 0x85, 2, 2, 0x84, 3, 1, 2];
  const dv = new DataView(new ArrayBuffer(4));
  const u32 = (x) => { dv.setInt32(0, x, true); out.push(...new Uint8Array(dv.buffer)); };
  for (const p of pts) {
    out.push(0); u32(p[3] - 631065600); u32(Math.round(p[0] * 2 ** 31 / 180)); u32(Math.round(p[1] * 2 ** 31 / 180));
    const a = Math.round((p[2] + 500) * 5); out.push(a & 255, a >> 8, p[4]);
  }
  const head = [14, 0x20, 0, 0, 0, 0, 0, 0, 46, 70, 73, 84, 0, 0];
  new DataView(dv.buffer).setUint32(0, out.length, true);
  head.splice(4, 4, ...new Uint8Array(dv.buffer));
  return [...head, ...out, 0, 0];
}
function zip(name, data) {
  const z = deflateRawSync(Uint8Array.from(data)), n = Buffer.from(name);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(n.length, 26);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(z.length, 20); cen.writeUInt16LE(n.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + n.length + z.length, 16);
  return [...local, ...n, ...z, ...cen, ...n, ...end];
}
const A = hut('Powell Hut'), B = hut('Jumbo Hut'), C = hut('Atiwhakatu Hut');

test('GPX, FIT and zipped FIT give the same track', async () => {
  const pts = walk(A, B, 1760000000);
  const [g] = await readRecording('x.gpx', new TextEncoder().encode(gpx(pts)).buffer);
  const [f] = await readRecording('x.fit', buf(fit(pts)));
  const [z] = await readRecording('x.zip', buf(zip('123_ACTIVITY.fit', fit(pts))));
  assert.equal(g.name, 'A & B');
  for (const r of [g, f, z]) {
    assert.equal(r.points.length, 201);
    r.points.forEach((p, i) => p.forEach((v, k) => assert.ok(Math.abs(v - pts[i][k]) < [1e-6, 1e-6, .2, 1, 0.1][k])));
  }
});

test('damaged files are refused with a message', async () => {
  await assert.rejects(readRecording('a.gpx', buf([1, 2, 3])), /not a GPX or FIT/);
  await assert.rejects(readRecording('a.gpx', new TextEncoder().encode('<gpx></gpx>').buffer), /no GPS track/);
});

test('day recordings join, and legs run hut to hut', () => {
  const d1 = { name: 'one', points: walk(A, B, 1760000000) }, d2 = { name: 'two', points: walk(B, C, 1760000000 + 60000) };
  const joined = joinDays([d2, d1]);
  assert.equal(joined.length, 1);
  assert.equal(joined[0].name, 'one');
  const pts = thin(joined[0].points);
  assert.equal(regionOf(pts), 'tararua');
  const { legs } = legsOf(pts, huts);
  assert.deepEqual(legs.map((l) => [l.from, l.to]), [['Powell Hut', 'Jumbo Hut'], ['Jumbo Hut', 'Atiwhakatu Hut']]);
  assert.ok(measure(pts).moving.at(-1) < 12100); // the night in the hut is not moving time
});

test('places match with or without "Hut", and plans add up', () => {
  assert.equal(findPlace('te matawai', huts).name, 'Te Matawai Hut');
  assert.equal(findPlace('Makaretu', huts).name, 'Mākāretu Hut');
  assert.equal(findPlace('Hut', huts), null);
  const plan = { days: [{ legs: [{ from: 'Poads Road', to: 'Te Matawai', hours: 6 }, { from: 'Te Matawai', to: 'Arete', hours: 5 }] }, { legs: [{ from: 'Arete Hut', to: '', hours: '' }] }] };
  assert.deepEqual(planTotals(plan), { days: [11, 0], total: 11 });
  assert.deepEqual(planHuts(plan, huts).map((x) => x.hut.name), ['Te Matawai Hut', 'Arete Hut']);
});

test('every hut name is found as itself', () => {
  for (const h of huts) assert.equal(findPlace(h.name, huts.filter((x) => x.region === h.region)), h, h.name);
});

test('every hut is on the map of its area, and a walk belongs to the area whose huts it is nearest', () => {
  for (const h of huts) assert.equal(regionOf([[h.lat, h.lon]]), h.region, h.id);
  assert.equal(regionOf([[-36.85, 174.76]]), null);
  assert.equal(new Set(huts.map((h) => h.id)).size, huts.length);
});

test('what DOC says about each hut is in the shape the pages expect', () => {
  for (const h of huts) {
    assert.ok(!h.link || /^[0-9a-f]{32}$/.test(h.link), h.id);
    assert.ok(!h.bunks || (Number.isInteger(h.bunks) && h.bunks < 100), h.id);
    assert.ok(!h.type || ['basic', 'standard', 'serviced', 'great walk', 'serviced alpine', 'lodge'].includes(h.type), h.id);
  }
  assert.ok(huts.filter((h) => h.link && h.bunks).length > 900);
});

test('files are told apart by area', () => {
  assert.equal(areaOf('/terrain/te-urewera-dawn2.webp'), 'te-urewera');
  assert.equal(areaOf('/art/huts/tararua/powell-hut.webp'), 'tararua');
  assert.equal(areaOf('/art/posters/south-fiordland.webp'), 'south-fiordland');
  assert.equal(areaOf('/range/remutaka.json'), 'remutaka');
  assert.equal(areaOf('/names/remutaka.json'), 'remutaka');
  assert.equal(areaOf('/art/nz.webp'), null);
  assert.equal(areaOf('/terrain/nz/all-dawn.webp'), null); // the land between the areas is kept everywhere
  assert.equal(areaOf('/terrain/nz/6-3-plain.webp'), null);
});

test('the topo map of a place between the hut areas is saved only once it is chosen', async () => {
  const { keepAreas, keptAreas, keptMaps } = await import('../src/areas.js');
  assert.ok(!keptMaps().some(isGap));
  keepAreas(['near-rotorua'], true);
  assert.deepEqual(keptMaps().filter(isGap), ['near-rotorua']);
  assert.ok(!keptAreas().includes('near-rotorua'));
  keepAreas(['near-rotorua'], false);
  assert.ok(!keptMaps().some(isGap));
});

test('topo maps saved before areas had their own editions still count as saved', async () => {
  const { split, packsAt } = await import('../src/packs.js');
  assert.equal(packsAt(8, 252, 160)[0], 'nz'); // far out, one pack has it all
  assert.deepEqual(packsAt(12, 4037, 2504), ['near-auckland', 'nz-between']); // farmland south of Auckland
  assert.deepEqual(split({ version: 'a', prefix: 'a/', ranges: { tararua: { parts: [3, 4] } }, index: { tararua: { '9/1/1': [0, 0, 3] } } }),
    { tararua: { v: 'a', parts: [3, 4], prefix: 'a/', index: { '9/1/1': [0, 0, 3] } } });
});

test('restoring a backup keeps what is already recorded', () => {
  const ids = new Set(huts.map((h) => h.id));
  store.state.visits[A.id] = { date: '2020-01-01', note: 'mine' };
  const text = JSON.stringify({ kind: 'tramping-record', visits: { [A.id]: {}, [B.id]: { date: '<b>' }, nope: {} }, plans: [{ id: 'p', days: [{ legs: [{ from: 'x', to: 3 }] }] }], tramps: [{ points: [['a']] }] });
  assert.deepEqual(store.restore(text, ids), { huts: 1, plans: 1, tramps: 0, pins: 0, birds: 0, guides: 0, falls: 0, dips: 0, caves: 0, coast: 0, relics: 0, plants: 0, trees: 0, finds: 0, bridges: 0, people: 0 });
  assert.equal(store.state.visits[A.id].note, 'mine');
  assert.equal(store.state.visits[B.id].date, '');
  assert.throws(() => store.restore('{}', ids), /not a hut record/);
});

test('a new browser starts with an empty record', () => {
  const s = store.state;
  Object.assign(s, { visits: {}, plans: [], tramps: [], times: {}, pins: [], birds: {}, sync: null });
  assert.equal(store.begin(), true);
  assert.deepEqual([s.visits, s.plans, s.times, s.sync], [{}, [], {}, {}]);
  assert.equal(store.begin(), false);
});

test('changes on two devices meet, and the latest wins', async () => {
  const { compare } = await import('../src/sync.js');
  const ids = new Set(huts.map((h) => h.id)), s = store.state, k = (h) => `visit/${h.id}`;
  s.visits = { [A.id]: { date: '2026-01-01', note: '' } }; s.plans = []; s.tramps = []; s.times = {}; s.sync = {};
  store.stampEdits(100);
  store.stampEdits(200);
  assert.equal(s.sync[k(A)][1], 100, 'an unchanged hut keeps its time');
  const row = (h, edited, data, deleted = false) => ({ kind: 'visit', id: h.id, edited, data, deleted });
  assert.equal(store.applyItem(row(A, 50, { date: '2001-01-01' }), ids), false);
  assert.equal(store.applyItem(row(A, 150, { note: 'wet', date: '2026-01-02' }), ids), true);
  assert.deepEqual(s.visits[A.id], { date: '2026-01-02', note: 'wet' });
  store.stampEdits(300);
  assert.equal(s.sync[k(A)][1], 150, 'taking in a change is not itself a change');
  delete s.visits[A.id];
  store.stampEdits(400);
  assert.deepEqual(s.sync[k(A)], ['', 400]);
  const { fetch, send } = compare(s.sync, [{ kind: 'visit', id: A.id, edited: 150 }, { kind: 'visit', id: B.id, edited: 1 }]);
  assert.deepEqual([fetch.map((r) => r.id), send], [[B.id], [k(A)]]);
  assert.equal(store.applyItem(row(B, 500, null, true), ids), true);
  assert.equal(store.applyItem({ kind: 'plan', id: 'q', edited: 9, data: { id: 'q', name: 'Loop', days: [] } }, ids), true);
  const plan = s.plans[0];
  store.applyItem({ kind: 'plan', id: 'q', edited: 10, data: { id: 'q', name: 'Loop 2', days: [] } }, ids);
  assert.equal(plan.name, 'Loop 2', 'an open plan is updated in place');
  assert.equal(store.applyItem(row({ id: 'nope' }, 9, {}), ids), false);
});

test('a browser from before syncing keeps its record, and real changes elsewhere beat it', async () => {
  const { compare } = await import('../src/sync.js');
  const ids = new Set(huts.map((h) => h.id)), s = store.state, k = (h) => `visit/${h.id}`;
  Object.assign(s, { visits: { [A.id]: { date: '', note: '' }, [B.id]: { date: '', note: '' } }, plans: [], tramps: [], times: {}, pins: [], birds: {}, seeded: true, sync: null });
  assert.equal(store.begin(), true);
  assert.deepEqual(Object.keys(s.visits), [A.id, B.id]);
  const { fetch, send } = compare(s.sync, [{ kind: 'visit', id: A.id, edited: 500 }]);
  assert.deepEqual([fetch.map((r) => r.id), send], [[A.id], [k(B)]]);
  store.applyItem({ kind: 'visit', id: A.id, edited: 500, data: { date: '2024-01-02', note: '' }, deleted: false }, ids);
  assert.equal(s.visits[A.id].date, '2024-01-02');
  const saved = JSON.parse(store.backup());
  assert.ok(!('sync' in saved) && !('seeded' in saved));
});

test('the way between huts takes the quickest open track and says how much is a route', async () => {
  const { buildNetwork, findWay, decode } = await import('../src/network.js');
  assert.deepEqual(decode('_p~iF~ps|U_ulLnnqC_mqNvxq`@'), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
  const edge = (a, b, kind, km, up, down, name = '') => ({ a, b, kind, km, up, down, name, line: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' });
  const net = buildNetwork({
    places: { x: 0, y: 1, z: 3, far: 9 },
    edges: [edge(0, 1, 'track', 4, 100, 600, 'Ridge Track'), edge(1, 2, 'route', 2, 0, 0), edge(3, 2, 'vehicle', 2, 0, 500), edge(1, 3, 'track', 20, 0, 0), edge(0, 3, 'closed', 0.1, 0, 0), edge(8, 9, 'track', 1, 0, 0)],
  });
  const way = findWay(net, 'x', 'z');
  assert.deepEqual([way.km, way.up, way.routeKm, way.names], [8, 600, 2, ['Ridge Track']]);
  assert.deepEqual(way.parts.map((p) => p.formed), [true, false, true]);
  assert.deepEqual(way.parts[2].points[0], [43.252, -126.453], 'walked backwards');
  assert.ok(findWay(net, 'y', 'x').hours > findWay(net, 'x', 'y').hours, 'uphill takes longer');
  assert.equal(findWay(net, 'x', 'x'), null);
  assert.equal(findWay(net, 'x', 'far'), null);
  assert.equal(findWay(net, 'x', 'nowhere'), null);
});

test('trip ideas fit the longest day and are worth the walk', async () => {
  const { buildNetwork, roadPlaces } = await import('../src/network.js');
  const { suggestTrips } = await import('../src/suggest.js');
  const read = (r) => JSON.parse(readFileSync(new URL(`../public/range/${r}.json`, import.meta.url)));
  for (const { id: r } of REGIONS) {
    const net = buildNetwork(read(r)), here = huts.filter((h) => h.region === r);
    assert.ok(here.some((h) => net.places[h.id] !== undefined), `${r} has a hut on a track`);
    const roads = roadPlaces(net, r, here, huts);
    assert.equal(new Set(roads.map((p) => p.name)).size, roads.length, 'every road end has its own name');
    for (const p of roads) assert.ok(here.some((h) => Math.hypot(h.lat - p.lat, h.lon - p.lon) < 1.2), p.name);
    for (const nights of [0, 1, 2]) for (const t of suggestTrips(net, { huts: here, isBagged: () => false, nights, dayHours: 6 })) {
      assert.equal(t.days.length, Math.max(1, nights + 1));
      assert.ok(t.huts.length && t.days.every((d) => d.hours <= 6));
      assert.ok(Math.abs(t.days.reduce((s, d) => s + d.hours, 0) - t.hours) < 1e-6);
    }
  }
});

const { cameraTime } = await import('../src/photos.js');
const { nearLines, placeAt, gather, trampFinder, dayFinder } = await import('../src/near.js');
const { listZip, noteKeys, readEntry, searchTakeout, sidecarKeys } = await import('../src/takeout.js');

test('camera times are New Zealand time unless the photo says otherwise', () => {
  const utc = (s) => Date.parse(s) / 1000;
  assert.equal(cameraTime('2026:12:20 09:30:00'), utc('2026-12-19T20:30:00Z')); // summer, +13
  assert.equal(cameraTime('2026:06:20 09:30:00'), utc('2026-06-19T21:30:00Z')); // winter, +12
  assert.equal(cameraTime('2026:12:20 09:30:00', '-01:30'), utc('2026-12-20T11:00:00Z'));
  assert.equal(cameraTime('0000:00:00 00:00:00'), 0);
  assert.equal(cameraTime(undefined), 0);
});

test('a photo with only a time is placed from the tramp under way', () => {
  const a = hut('Alpha Hut'), b = hut('Cone Hut'), pts = walk(a, b, 1e9);
  const at = placeAt([{ points: pts }], 1e9 + 100 * 30 + 15);
  assert.ok(Math.abs(at.lat - (a.lat + b.lat) / 2) < 0.001);
  assert.equal(placeAt([{ points: pts }], 1e9 + 1e6), null);
  assert.equal(placeAt([{ points: [pts[0], pts[200]] }], 1e9 + 3000), null); // nothing recorded near that time
  assert.equal(placeAt([{ points: pts.map((p) => [p[0], p[1], p[2], null]) }], 1e9), null);
});

test('points near a track are told from points away from it', () => {
  const near = nearLines([[[-40.9, 175.3], [-40.9, 175.4]]], 300); // long straight line: 0.0027 degrees is 300 m
  assert.ok(near(-40.9025, 175.35));
  assert.ok(!near(-40.9035, 175.35));
  assert.ok(near(-40.9, 175.4025));
  assert.ok(!near(-40.9, 175.41));
});

test('photos close together on the map are gathered', () => {
  const g = gather([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 90, y: 0 }], 46);
  assert.deepEqual(g.map((x) => x.items.length), [2, 1]);
});

test('Takeout notes are matched to their photos', () => {
  assert.ok(sidecarKeys('T/Photos from 2024/a.jpg.supplemental-metadata.json').includes('Photos from 2024/a.jpg'));
  assert.ok(sidecarKeys('T/Y/a.jpg.supplemental-metadata(1).json').includes('Y/a(1).jpg'));
  assert.ok(sidecarKeys('T/Y/a.jpg.json').includes('Y/a.jpg'));
  assert.ok(sidecarKeys('T/Y/a.jpg.suppl.json').includes('Y/a.jpg'));
});

test('a Takeout zip is searched without unpacking it', async () => {
  const note = (lat, lon) => Buffer.from(JSON.stringify({ photoTakenTime: { timestamp: '1700000000' }, geoData: { latitude: lat, longitude: lon } }));
  const file = new Blob([zipMany([['T/Y/in.jpg', Buffer.from('in')], ['T/Y/in.jpg.supplemental-metadata.json', note(-40.9, 175.3)], ['T/Y/out.jpg', Buffer.from('out')], ['T/Y/out.jpg.json', note(-36, 174)], ['T/Y/none.jpg', Buffer.from('?')], ['T/Y/none.jpg.json', note(0, 0)]])]);
  assert.equal((await listZip(file)).length, 6);
  assert.equal((await (await readEntry((await listZip(file))[0])).text()), 'in');
  const all = [];
  file.name = 'takeout-1.zip';
  await searchTakeout([file], (x) => (x.lat < -40 ? x : null), { onPhoto: (f) => all.push(f), onStep() {} });
  const found = all.filter((f) => f.hit);
  assert.deepEqual(found.map((f) => [f.name, f.t, f.lat, f.noted]), [['in.jpg', 1700000000, -40.9, true]]);
  assert.equal(await (await found[0].load()).text(), 'in');
  assert.deepEqual(all.map((f) => f.lat), [-40.9, -36, null]);
  await assert.rejects(listZip(new Blob(['no'])), /not a zip/);
});

test('notes are found for copies, edited photos and names Google cut short', () => {
  const pairs = [['a.jpg', 'a.jpg.supplemental-metadata.json'], ['a(2).jpg', 'a.jpg.supplemental-metadata(2).json'], ['a-edited.jpg', 'a.jpg.supplemental-metadata.json'], ['a-edited(1).jpg', 'a.jpg.supplemental-metadata(1).json'],
    ['PXL_20230101_123456789.PORTRAIT.ORIGINAL.jpg', 'PXL_20230101_123456789.PORTRAIT.ORIGINAL.jpg.s.json'], [`${'x'.repeat(47)}.jpg`, `${'x'.repeat(46)}.json`], [`${'x'.repeat(47)}(1).jpg`, `${'x'.repeat(46)}(1).json`], ['PXL_1.MP.jpg', 'PXL_1.MP.jpg.supplemental-meta.json']];
  for (const [photo, note] of pairs) assert.ok(noteKeys(`T/Y/${photo}`).some((k) => sidecarKeys(`T/Y/${note}`).includes(k)), photo);
  assert.ok(!noteKeys('T/Y/a(2).jpg').some((k) => sidecarKeys('T/Y/a.jpg.supplemental-metadata.json').includes(k)));
});

test('two exports with the same names in them are kept apart', async () => {
  const note = (t, lat) => Buffer.from(JSON.stringify({ title: 'a.jpg', photoTakenTime: { timestamp: String(t) }, geoData: { latitude: lat, longitude: 175 } })), pic = Buffer.from('x');
  const zip = (name, files) => Object.assign(new Blob([zipMany(files)]), { name }), go = async (zips) => { const out = []; await searchTakeout(zips, () => null, { onPhoto: (f) => out.push([f.t, f.lat, f.noted]), onStep() {} }); return out.sort(); };
  assert.deepEqual(await go([
    zip('takeout-20261224T010000Z-001.zip', [['Y/a.jpg', pic]]), zip('takeout-20261224T010000Z-002 (1).zip', [['Y/a.jpg.json', note(1500000000, -40)]]),
    zip('takeout-20261225T010000Z-001.zip', [['Y/a.jpg.json', note(1600000000, -41)]]), zip('takeout-20261225T010000Z-002.zip', [['Y/a.jpg', pic]]),
  ]), [[1500000000, -40, true], [1600000000, -41, true]]);
  assert.deepEqual(await go([zip('one.zip', [['Y/a.jpg', pic]]), zip('two.zip', [['Y/a.jpg.json', note(1500000000, -40)]])]), [[1500000000, -40, true]]); // renamed
  assert.deepEqual(await go([zip('one.zip', [['Y/a.jpg', pic]]), zip('two.zip', [['Y/a.jpg.json', note(1500000000, -40)]]), zip('three.zip', [['Y/a.jpg.json', note(1600000000, -41)]])]), [[0, null, false]]); // either could be right
});

test('unzipped folders and zips made on a Mac are read too', async () => {
  const note = JSON.stringify({ title: 'a.jpg', photoTakenTime: { timestamp: '1700000000' }, geoData: { latitude: -40.9, longitude: 175.3 } }), seen = [];
  const loose = [['a.jpg', 'x'], ['a.jpg.json', note], ['._a.jpg', 'junk']].map(([n, x]) => Object.assign(new Blob([x]), { name: n, webkitRelativePath: `Y/${n}` }));
  await searchTakeout(loose, (x) => x, { onPhoto: (f) => seen.push(f), onStep() {} });
  assert.deepEqual(seen.map((f) => [f.name, f.lat]), [['a.jpg', -40.9]]);
  // Past 4 GB a Mac's zip keeps only the low half of each position. This one has 4 GB of nothing before its last file.
  const z = zipMany([['Y/a.txt', Buffer.from('one')], ['Y/b.txt', Buffer.from('two')], ['Y/c.txt', Buffer.from('six')]]), dir = z.readUInt32LE(z.length - 6), third = dir + 2 * 53 + 42, cut = z.readUInt32LE(third);
  z.writeUInt32LE(cut - 60, third); z.writeUInt32LE(dir - 60, z.length - 6); // 4 GB less 60 bytes are put in after the second file
  const gap = 2 ** 32 - 60, huge = { name: 'mac.zip', size: z.length + gap, slice: (a, b) => new Blob([Uint8Array.from({ length: b - a }, (_, i) => (a + i < cut ? z[a + i] : a + i < cut + gap ? 0 : z[a + i - gap]))]) };
  const list = await listZip(huge);
  assert.deepEqual(list.map((f) => f.name), ['Y/a.txt', 'Y/b.txt', 'Y/c.txt']);
  assert.equal(list[2].at, cut + gap);
  assert.equal(await (await readEntry(list[2])).text(), 'six');
});

test('photos with no place are offered by date', () => {
  const a = hut('Alpha Hut'), b = hut('Cone Hut'), t0 = Date.parse('2024-01-10T09:00:00+13:00') / 1000, pts = walk(a, b, t0), at = (s) => Date.parse(s) / 1000;
  const f = dayFinder({ tramps: [{ points: pts }], placed: [{ t: at('2017-03-04T12:00:00+13:00'), lat: -39, lon: 174 }], visits: { [b.id]: { date: '2020-02-02', again: [{ date: '2021-05-05' }] } }, huts });
  assert.deepEqual(f(at('2024-01-10T20:00:00+13:00')), { lat: pts.at(-1)[0], lon: pts.at(-1)[1] }); // that evening, where the tramp ended
  assert.deepEqual(f(at('2024-01-10T07:00:00+13:00')), { lat: a.lat, lon: a.lon });
  assert.equal(f(at('2024-01-11T09:00:00+13:00')), null);
  assert.deepEqual(f(at('2020-02-02T10:00:00+13:00')), { lat: b.lat, lon: b.lon });
  assert.deepEqual(f(at('2021-05-05T10:00:00+12:00')), { lat: b.lat, lon: b.lon });
  assert.deepEqual(f(at('2017-03-04T14:00:00+13:00')), { lat: -39, lon: 174 });
  assert.equal(f(at('2017-03-04T18:00:00+13:00')), null);
  assert.equal(f(0), null);
});

test('photos are matched to the tracks of every area, and to recorded tramps', async () => {
  const { decode } = await import('../src/network.js'), asked = [];
  const linesOf = async (id) => { asked.push(id); return JSON.parse(readFileSync(new URL(`../public/range/${id}.json`, import.meta.url))).edges.map((e) => decode(e.line)); };
  const f = trampFinder({ huts, tramps: [], linesOf });
  for (const { id } of REGIONS) { // a spot on a track well away from any hut
    const p = (await linesOf(id)).flat().find(([lat, lon]) => regionOf([[lat, lon]]) === id && huts.every((h) => distance(lat, lon, h.lat, h.lon) > 600));
    assert.ok(await f.check({ t: 0, lat: p[0], lon: p[1] }), id);
  }
  asked.length = 0;
  await Promise.all([1, 2, 3].map(() => f.check({ t: 0, lat: -40.9, lon: 175.3 })));
  assert.deepEqual(asked, []); // each area is only read once
  assert.equal(await f.check({ t: 0, lat: -36.8485, lon: 174.7633 }), null); // Auckland, in no hut area
  assert.equal(f.missed.size, 0);

  const sea = [-41.9, 177], pts = Array.from({ length: 100 }, (_, i) => [sea[0] + i * 1e-4, sea[1], 0, 1e9 + i * 60]); // a recording far from any track
  const g = trampFinder({ huts, tramps: [{ points: pts }], linesOf: async () => { throw new Error('No reception'); } });
  assert.deepEqual(await g.check({ t: 1e9 + 600, lat: sea[0], lon: sea[1] + 0.005 }), { lat: sea[0], lon: sea[1] + 0.005 }); // keeps its own place
  assert.ok(await g.check({ t: 1e9 + 600, lat: null, lon: null }));
  assert.equal(await g.check({ t: 1e9 + 600, lat: -36.8485, lon: 174.7633 }), null); // someone else's photo from the same time
  assert.equal(await g.check({ t: 1e9 + 1e6, lat: sea[0], lon: sea[1] }), null);
  const h = hut('Alpha Hut');
  assert.ok(await g.check({ t: 0, lat: h.lat, lon: h.lon })); // huts need no tracks
  assert.equal(g.missed.size, 0);
  assert.equal(await g.check({ t: 0, lat: h.lat + 0.01, lon: h.lon }), null);
  assert.ok(g.missed.has('tararua'));
});

test('photos and the fuller hut log sync, and bad ones are refused', () => {
  const ids = new Set(huts.map((h) => h.id)), id = hut('Alpha Hut').id;
  const p = { id: 'abc123def', t: 1700000000, lat: -40.9, lon: 175.3, note: 'Tops', file: 'a.jpg' };
  assert.ok(store.applyItem({ kind: 'photo', id: p.id, data: p, edited: 5e12 }, ids));
  assert.deepEqual(store.itemsOf(store.state)[`photo/${p.id}`], p);
  assert.ok(store.applyItem({ kind: 'photo', id: p.id, data: { ...p, guess: true }, edited: 51e11 }, ids));
  assert.equal(store.state.photos[0].guess, true);
  assert.ok(store.applyItem({ kind: 'photo', id: p.id, data: p, edited: 52e11 }, ids));
  assert.deepEqual(store.state.photos[0], p); // placed for sure on another device
  assert.ok(store.applyItem({ kind: 'photo', id: p.id, data: { ...p, takeout: true }, edited: 53e11 }, ids));
  assert.deepEqual(store.itemsOf(store.state)[`photo/${p.id}`], { ...p, takeout: true }); // the nightly backup goes by this
  assert.ok(!store.applyItem({ kind: 'photo', id: '../x', data: { ...p, id: '../x' }, edited: 5e12 }, ids));
  assert.ok(!('photos' in JSON.parse(store.backup())));
  assert.ok(store.applyItem({ kind: 'photo', id: p.id, deleted: true, edited: 6e12 }, ids));
  assert.equal(store.state.photos.length, 0);
  assert.ok(store.applyItem({ kind: 'visit', id, data: { date: '', note: '', company: 'Sam', condition: 'good', x: 1 }, edited: 5e12 }, ids));
  assert.deepEqual(store.state.visits[id], { date: '', note: '', company: 'Sam', condition: 'good' });
});

const { sheetText, startGear, wayMap } = await import('../src/sheet.js');
test('gear lists start from the last one of the same kind', () => {
  const day = { days: [{}], start: '2026-01-10' }, night = { days: [{}, {}], start: '2026-07-10' };
  const names = (l) => l.map((g) => g.name);
  assert.ok(!names(startGear(day, [])).includes('Sleeping bag'));
  assert.ok(names(startGear(night, [])).some((n) => /Ice axe/.test(n)));
  const used = { days: [{}, {}], gear: [{ name: 'Ukulele', packed: true }] };
  assert.deepEqual(startGear(night, [night, used]), [{ name: 'Ukulele', packed: false }]);
  assert.ok(names(startGear(day, [used])).includes('Rain jacket'));
});
test('a trip sheet reads as plain text and draws its way', () => {
  const t = sheetText({ name: '', dates: '', days: [{ title: 'Day 1', way: 'A to B', facts: '3 km' }], plan: { party: 'Sam', overdue: 'Sunday 8 pm' } });
  assert.equal(t, 'Tramping trip\n\nDay 1: A to B (3 km)\n\nWho: Sam\nIf you have not heard from us by Sunday 8 pm, call 111 and ask for the Police.');
  const svg = wayMap([{ points: [[-40.9, 175.3], [-40.8, 175.4]], formed: true }], [{ lat: -40.9, lon: 175.3, name: 'A', hut: true }], (s) => s);
  assert.ok(svg.startsWith('<svg') && !svg.includes('NaN'));
  assert.equal(wayMap([], [], (s) => s), '');
});

const { dayAt, gradeDay, parseFlow, riversNear } = await import('../src/weather.js');
test('a day of forecast is summed up and graded', () => {
  const time = Array.from({ length: 24 }, (_, i) => `2026-12-25T${String(i).padStart(2, '0')}:00`), flat = (v) => time.map(() => v);
  const f = (over) => ({ hourly: { time, apparent_temperature: flat(6), precipitation: flat(0), snowfall: flat(0), wind_gusts_10m: flat(30), wind_speed_925hPa: flat(20), wind_speed_850hPa: flat(25), freezing_level_height: flat(3000), weather_code: flat(1), ...over } });
  const at = (over, alt = 1400, before = 0) => gradeDay(dayAt(f(over), '2026-12-25', alt), before);
  assert.deepEqual(at({}), { grade: 0, why: [] });
  assert.equal(at({ wind_speed_850hPa: flat(95) }).grade, 2);
  assert.equal(at({ wind_speed_850hPa: flat(95) }, 400).grade, 0); // that wind is far above a valley hut
  assert.equal(at({ wind_gusts_10m: time.map((_, i) => (i === 2 ? 120 : 20)) }).grade, 0); // gone before anyone is walking
  assert.equal(at({ precipitation: flat(1.2) }).grade, 1);
  assert.equal(at({ precipitation: flat(1.2) }, 1400, 70).grade, 2); // on top of the day before
  assert.equal(at({ freezing_level_height: flat(1200) }).grade, 1);
  assert.equal(at({ weather_code: flat(95) }).grade, 1);
  assert.equal(dayAt(f({}), '2026-12-27', 1400), null);
  assert.equal(dayAt(f({ wind_gusts_10m: flat(null), wind_speed_850hPa: flat(null) }), '2026-12-25', 1400), null); // no wind is not calm
  assert.equal(dayAt(f({ precipitation: flat(null) }), '2026-12-25', 1400), null);
});
test('river readings give a trend and skip broken ones', () => {
  const xml = (list) => list.map(([h, v]) => `<E><T>2026-12-24T${h}:00:00</T><I1>${v}</I1></E>`).join('');
  assert.deepEqual(parseFlow(xml([['08', 5], ['12', 9]])), { time: '2026-12-24T12:00:00', flow: 9, trend: 'rising' });
  assert.equal(parseFlow(xml([['08', 5], ['12', 5.1]])).trend, 'steady');
  assert.equal(parseFlow(xml([['12', 5]])).trend, '');
  assert.equal(parseFlow(xml([['12', -0.12]])), null);
  assert.equal(parseFlow('<Error>No data</Error>'), null);
  for (const r of JSON.parse(readFileSync(new URL('../src/data/rivers.json', import.meta.url)))) assert.ok(r.usual < r.up && r.up < r.high && [undefined, 'marlborough'].includes(r.by), r.site);
  assert.deepEqual(riversNear([{ lat: -41, lon: 175 }, { lat: -39, lon: 175 }], [[-41.01, 175]]).length, 1);
});

/** A zip with several files, every other one packed. */
function zipMany(files) {
  const parts = [], index = [];
  let at = 0;
  files.forEach(([name, data], i) => {
    const n = Buffer.from(name), body = i % 2 ? deflateRawSync(data) : data, h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(i % 2 ? 8 : 0, 8); h.writeUInt32LE(body.length, 18); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(i % 2 ? 8 : 0, 10); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, body); index.push(c, n); at += 30 + n.length + body.length;
  });
  const dir = Buffer.concat(index), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(dir.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, e]);
}

// ---- Garmin link ----------------------------------------------------------
const { createHandler } = await import('../supabase/functions/garmin/handler.js');
const { sortOut, utc } = await import('../src/garmin.js');

function standIn({ status = 200, activities = [], hours = 24 } = {}) {
  const rows = new Map(), calls = [], good = new Set(), at = 1.8e12;
  let n = 0;
  const jwt = () => { const t = `h.${Buffer.from(JSON.stringify({ exp: at / 1000 + hours * 3600, n: ++n })).toString('base64url')}.s`; good.add(t); return t; };
  const fetch = async (url, { method, headers }) => {
    const u = new URL(url), auth = headers.Authorization;
    calls.push([method, u.pathname, auth]);
    if (u.pathname.endsWith('/token')) return auth === 'ApiKey good-key-1' ? new Response(jwt()) : new Response('no', { status: 401 });
    if (!good.has(auth.slice(7))) return new Response('', { status: 401 });
    if (status !== 200) return new Response('', { status });
    return u.pathname.startsWith('/download') ? new Response(Uint8Array.of(80, 75)) : new Response(JSON.stringify(activities));
  };
  const handler = createHandler({ fetch, now: () => at, userOf: async (r) => r.headers.get('Authorization'), links: { get: async (id) => rows.get(id) ?? null, put: async (id, r) => void rows.set(id, { ...r }), drop: async (id) => void rows.delete(id) } });
  const call = async (body, who = 'a') => { const r = await handler(new Request('http://x/', { method: 'POST', headers: who ? { Authorization: who } : {}, body: JSON.stringify(body) })); return [r.status, r.headers.get('content-type') === 'application/json' ? await r.json() : new Uint8Array(await r.arrayBuffer())]; };
  return { rows, calls, good, call };
}
test('the Garmin function keeps each key to its owner and never gives it back', async () => {
  const s = standIn({ activities: [{ activityId: 7, activityName: 'Walk', startTimeGMT: 'x', activityType: { typeKey: 'hiking' }, ownerId: 99 }] });
  assert.deepEqual(await s.call({ do: 'status' }, null), [401, { error: 'signed-out' }]);
  assert.deepEqual(await s.call({ do: 'link', key: 'wrong-key-1' }), [422, { error: 'bad-key' }]);
  assert.deepEqual(await s.call({ do: 'link', key: 'two\nlines-long' }), [422, { error: 'bad-key' }]);
  assert.equal(s.rows.size, 0);
  assert.deepEqual(await s.call({ do: 'link', key: ' good-key-1 ' }), [200, { linked: true }]);
  assert.deepEqual(await s.call({ do: 'status' }), [200, { linked: true }]);
  assert.deepEqual(await s.call({ do: 'list' }, 'b'), [404, { error: 'not-linked' }]);
  const [code, page] = await s.call({ do: 'list' });
  assert.equal(code, 200);
  assert.equal(page.activities[0].type, 'hiking');
  assert.ok(!JSON.stringify(page).includes('99'));
  assert.deepEqual(await s.call({ do: 'file', id: 7 }), [200, Uint8Array.of(80, 75)]);
  assert.deepEqual(await s.call({ do: 'file', id: '../x' }), [400, { error: 'bad-request' }]);
  assert.deepEqual(await s.call({ do: 'constructor' }), [400, { error: 'bad-request' }]);
  assert.deepEqual(await s.call({ do: 'unlink' }), [200, { linked: false }]);
  assert.equal(s.rows.size, 0);
});
test('the Garmin function renews a token that is refused or nearly over', async () => {
  const s = standIn();
  await s.call({ do: 'link', key: 'good-key-1' });
  s.good.clear();
  assert.equal((await s.call({ do: 'list' }))[0], 200);
  assert.equal(s.calls.filter((c) => c[0] === 'POST').length, 2);
  const short = standIn({ hours: 0.5 });
  await short.call({ do: 'link', key: 'good-key-1' });
  await short.call({ do: 'list' });
  assert.equal(short.calls.filter((c) => c[0] === 'POST').length, 2);
  const busy = standIn({ status: 429 });
  await busy.call({ do: 'link', key: 'good-key-1' });
  assert.deepEqual(await busy.call({ do: 'list' }), [429, { error: 'garmin-busy' }]);
});
test('Garmin activities are matched to tramps already here and likely ones are ticked', () => {
  assert.equal(utc('2026-12-24T01:00:00.031'), utc('2026-12-24 01:00:00') + 0.031);
  const h = hut('Powell Hut'), a = (activityId, startTimeGMT, type, far = 0) => ({ activityId, startTimeGMT, type, activityName: 'x', startLatitude: h.lat + far, startLongitude: h.lon });
  const day = utc('2026-01-02T00:00:00'), tramps = [{ points: [[0, 0, 0, day], [0, 0, 0, day + 90000]] }];
  const got = sortOut([a(1, '2026-01-02T00:00:05', 'hiking'), a(2, '2026-01-02T22:00:00', 'hiking'), a(3, '2026-02-01T00:00:00', 'hiking'), a(3, '2026-02-01T00:00:00', 'hiking'), a(4, '2026-02-02T00:00:00', 'mountain_biking'), a(5, '2026-02-03T00:00:00', 'walking', 0.1), a(6, '2026-02-04T00:00:00', 'hiking', 5), { activityId: 8, startTimeGMT: '2026-02-05T00:00:00', type: 'indoor_cycling' }], tramps, [h]);
  assert.deepEqual(got.map((x) => [x.id, x.pick]), [['5', false], ['4', false], ['3', true]]);
});

test('a walk away from the hut areas is offered from Garmin, unticked, and has a map sheet', async () => {
  const { crosses, sheetOf, regionOf, isGap } = await import('../src/geo.js'), town = [-38.1368, 176.2497]; // Rotorua
  const a = (activityId, type, [startLatitude, startLongitude] = town) => ({ activityId, startTimeGMT: `2026-03-0${activityId}T00:00:00`, type, startLatitude, startLongitude });
  assert.equal(regionOf([town]), null);
  assert.equal(sheetOf([town]), 'near-rotorua');
  assert.ok(isGap(sheetOf([town, [-38.14, 176.26]])));
  assert.equal(sheetOf([[-33.87, 151.2]]), null); // Sydney
  const lake = [[-38.22, 176.36], [-38.23, 176.37]]; // on two sheets that overlap, so its line is drawn on both
  assert.deepEqual(['near-rotorua', 'near-whakatane', 'tararua'].map((id) => crosses(id, lake)), [true, true, false]);
  const h = hut('Powell Hut');
  assert.equal(sheetOf([[h.lat, h.lon]]), h.region);
  const got = sortOut([a(1, 'walking'), a(2, 'hiking'), a(3, 'road_biking'), a(4, 'walking', [-33.87, 151.2])], [], [h]);
  assert.deepEqual(got.map((x) => [x.id, x.pick]), [['2', false], ['1', false]]);
});

test('routes from OpenStreetMap, NZ Route Guides and James2\'s recordings join up with the tracks and are counted as unofficial', async () => {
  const { buildNetwork, findWay } = await import('../src/network.js');
  const net = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url)))), id = (n) => hut(n).id;
  for (const [a, b] of [['Herepai Hut', 'Dundas Hut'], ['Dundas Hut', 'Arete Hut'], ['Tarn Ridge Hut', 'Jumbo Hut'], ['Carkeek Hut', 'Dorset Ridge Hut'], ['Tarn Ridge Hut', 'Dorset Ridge Hut'], ['Mid King Bivvy', 'Mitre Flats Hut']]) {
    const way = findWay(net, id(a), id(b));
    assert.ok(way && way.km < 15 && way.unofficialKm > 1 && way.unofficialKm <= way.routeKm + 0.01, `${a} to ${b}: ${way?.km} km`);
    assert.ok(way.parts.some((p) => p.unofficial && !p.formed));
  }
  assert.equal(findWay(net, id('Arete Hut'), id('Tarn Ridge Hut')).unofficialKm, 0); // DOC lists it, though Topo50 does not
  const west = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/taranaki.json', import.meta.url))));
  assert.ok(!(findWay(west, id('Holly Hut'), id('Syme Hut'))?.top[2] > 2000)); // not over the summit
  const kept = findWay(net, id('Atiwhakatu Hut'), id('Holdsworth Lodge'));
  assert.equal(kept.unofficialKm, 0);
});

test('saved forecasts cover the ranges kept and are adjusted for height', async () => {
  const { spread } = await import('../src/ahead.js'), home = huts.filter((h) => HOME.includes(h.region)), points = spread(home);
  assert.ok(points.length > 20 && points.length < 60, `${points.length} places`);
  for (const h of home) assert.ok(points.some((p) => distance(p.lat, p.lon, h.lat, h.lon) < 6000), h.name);
  const { ago } = await import('../src/ready.js'), now = 1e12;
  assert.equal(ago(now - 30e3, now), 'just now');
  assert.equal(ago(now - 3600e3, now), '1 hour ago');
  assert.equal(ago(now - 72 * 3600e3, now), '3 days ago');
});

test('the weather tab reads days, three-hour steps and this hour from a forecast', async () => {
  const { dayCode, nzHour, pictureOf, readDays, readNow } = await import('../src/forecast.js');
  const time = Array.from({ length: 72 }, (_, i) => `2026-12-${24 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`), fill = (f) => time.map((_, i) => f(i));
  const f = { hourly: { time, temperature_2m: fill((i) => i % 24), apparent_temperature: fill(() => 3), precipitation: fill((i) => (i >= 24 && i < 48 ? 2 : 0)), snowfall: fill(() => 0), wind_gusts_10m: fill(() => 20), wind_speed_925hPa: fill(() => 40), wind_speed_850hPa: fill(() => 70), freezing_level_height: fill(() => 2500), weather_code: fill((i) => (i >= 24 && i < 48 ? 63 : 0)) } };
  const days = readDays(f, 1500, '2026-12-24T17');
  assert.deepEqual(days.map((d) => [d.date, d.grade, d.code, d.high, d.low, d.parts.length]), [['2026-12-24', 2, 0, 23, 0, 3], ['2026-12-25', 2, 63, 23, 0, 8], ['2026-12-26', 2, 0, 23, 0, 8]]);
  assert.deepEqual([days[0].parts[0].hour, days[1].parts[0].rain, Math.round(days[0].parts[0].wind)], [15, 6, 98]); // a steady 70 on the tops gusts to about 98
  assert.equal(readDays(f, 100, '2026-12-24T17')[0].grade, 0); // the wind up high does not count down low
  assert.deepEqual(readNow(f, 100, '2026-12-24T17'), { temp: 17, feels: 3, code: 0, wind: 20 });
  assert.equal(readDays(f, 100, '2027-01-02T00').length, 0);
  assert.equal(nzHour(new Date('2026-12-24T04:51:51Z')), '2026-12-24T17');
  assert.equal(dayCode([0, 0, 2, 3, 3, 51], 0.2), 2);
  assert.equal(dayCode([0, 0, 61, 63, 80], 6), 80);
  assert.equal(pictureOf(0, true), 'moon');
});

test('the 3D land beyond the areas has every picture it lists and lies under every area', () => {
  const grid = JSON.parse(readFileSync(new URL('../src/data/beyond.json', import.meta.url))), have = new Set(readdirSync(new URL('../public/terrain/nz/', import.meta.url)));
  const areas = JSON.parse(readFileSync(new URL('../src/data/regions.json', import.meta.url)));
  assert.ok(have.has('height.png'));
  for (const id of ['all', ...grid.land]) for (const kind of ['dawn', 'swiss', 'plain', 'slope']) assert.ok(have.has(`${id}-${kind}.webp`), `${id}-${kind}`);
  assert.ok(have.has('treasure.bin')); // the drawings of the treasure map
  assert.equal(have.size, 2 + 4 * (1 + grid.land.length));
  for (const a of areas) {
    assert.ok(a.x0 / 4 >= grid.x0 && a.y0 / 4 >= grid.y0, a.id);
    assert.ok((a.x0 + a.w) / 4 <= grid.x0 + grid.cols * grid.side && (a.y0 + a.h) / 4 <= grid.y0 + grid.rows * grid.side, a.id);
  }
});

test('scrolling out of an area goes to the one under the view, and never wanders off down the country', () => {
  const areas = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'far' }], rooms = { a: -20000, b: 9000, c: 3000, far: -300000 }, room = (x) => rooms[x.id];
  assert.equal(nextArea(areas, 'a', room).id, 'b');
  assert.equal(nextArea(areas, 'a', room, (id) => id === 'b').id, 'c');
  assert.equal(nextArea(areas, 'b', room), null);
  rooms.a = -90000; rooms.b = -30000; rooms.c = -40000; // between areas
  assert.equal(nextArea(areas, 'a', room).id, 'b');
  assert.equal(nextArea(areas, 'a', room, (id) => id === 'b'), null); // it waits for the nearest one
});

test('the map sheets between the hut areas have their files, hold no hut areas and lead to the nearest one', () => {
  const ids = new Set(MAPS.map((r) => r.id));
  assert.equal(ids.size, REGIONS.length + GAPS.length);
  const topoPacks = JSON.parse(readFileSync(new URL('../public/topo/index.json', import.meta.url))).ranges;
  for (const g of GAPS) {
    assert.ok(isGap(g.id) && !REGIONS.some((r) => r.id === g.id));
    for (const f of ['height.png', 'dawn.webp', 'swiss.webp', 'plain.webp', 'slope.webp']) assert.ok(existsSync(new URL(`../public/terrain/${g.id}-${f}`, import.meta.url)), `${g.id}-${f}`);
    const range = JSON.parse(readFileSync(new URL(`../public/range/${g.id}.json`, import.meta.url)));
    assert.deepEqual([range.places, range.roads, range.access.ends], [{}, {}, {}], g.id); // nothing is planned there
    const topo = topoPacks[g.id].parts;
    topo.forEach((size, i) => assert.equal(statSync(new URL(`../public/topo/${g.id}-${i}.bin`, import.meta.url)).size, size, g.id));
    const { lat, lon } = middleOf(g);
    assert.ok(Math.abs(lat - g.lat) < 0.01 && REGIONS.some((r) => r.id === nearestArea(lat, lon)));
  }
  assert.equal(regionOf([[-36.85, 174.76]]), null); // Auckland is on a sheet, and still in no hut area
});

test('topo tiles that were only looked at go longest unseen first, and no more than needed', async () => {
  const { oldest } = await import('../src/seen.js');
  const list = new Map([['new', { size: 40, at: 3 }], ['oldest', { size: 40, at: 1 }], ['older', { size: 40, at: 2 }]]);
  assert.deepEqual(oldest(list, 120), []);
  assert.deepEqual(oldest(list, 80), ['oldest']);
  assert.deepEqual(oldest(list, 70), ['oldest', 'older']);
});
test('high ground counts gusts and wind chill, not the steady wind of smoothed-out hills', async () => {
  const { feelsAt, getForecasts, gustAt } = await import('../src/weather.js');
  const h = { temperature_2m: [0], apparent_temperature: [-2], wind_gusts_10m: [30], wind_speed_925hPa: [40], wind_speed_850hPa: [70] };
  assert.equal(gustAt(h, 0, 400), 30); assert.equal(Math.round(gustAt(h, 0, 900)), 56); assert.equal(Math.round(gustAt(h, 0, 1400)), 98);
  assert.equal(gustAt({ wind_gusts_10m: [null] }, 0, 1400), null);
  assert.equal(feelsAt(h, 0, 400), -2); assert.ok(feelsAt(h, 0, 1400) < -8 && feelsAt(h, 0, 1400) > -11);
  const was = globalThis.fetch; let asked;
  globalThis.fetch = async (u) => { asked = u; return Response.json({ hourly: {} }); };
  try { await getForecasts([{ lat: -41, lon: 175, alt: 900 }]); } finally { globalThis.fetch = was; }
  assert.match(asked, /past_days=1/, 'yesterday\'s rain is needed for a trip that starts today');
});
