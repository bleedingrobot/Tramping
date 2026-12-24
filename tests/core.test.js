import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

// Vite reads JSON imports without an attribute; give Node the same behaviour.
registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { readRecording, joinDays, thin } = await import('../src/tracks.js');
const { legsOf, measure, findPlace, planTotals, planHuts } = await import('../src/analyse.js');
const { regionOf } = await import('../src/geo.js');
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

test('restoring a backup keeps what is already recorded', () => {
  const ids = new Set(huts.map((h) => h.id));
  store.state.visits[A.id] = { date: '2020-01-01', note: 'mine' };
  const text = JSON.stringify({ kind: 'tramping-record', visits: { [A.id]: {}, [B.id]: { date: '<b>' }, nope: {} }, plans: [{ id: 'p', days: [{ legs: [{ from: 'x', to: 3 }] }] }], tramps: [{ points: [['a']] }] });
  assert.deepEqual(store.restore(text, ids), { huts: 1, plans: 1, tramps: 0 });
  assert.equal(store.state.visits[A.id].note, 'mine');
  assert.equal(store.state.visits[B.id].date, '');
  assert.throws(() => store.restore('{}', ids), /not a hut record/);
});

test('the starting record loads once and does not bring removed huts back', () => {
  const ids = new Set(huts.map((h) => h.id));
  const record = JSON.parse(readFileSync(new URL('../src/data/record.json', import.meta.url)));
  for (const id of Object.keys(record.visits)) assert.ok(ids.has(id), id);
  for (const id of Object.keys(store.state.visits)) delete store.state.visits[id];
  assert.equal(store.seed(record, ids), true);
  const n = (r) => Object.keys(store.state.visits).filter((id) => id.startsWith(r)).length;
  assert.deepEqual([n('tararua'), n('aorangi')], [35, 6]);
  delete store.state.visits['tararua/alpha-hut'];
  assert.equal(store.seed(record, ids), false);
  assert.equal(n('tararua'), 34);
  assert.ok(!('seeded' in JSON.parse(store.backup())));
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

test('a browser from before syncing sends its real changes, not the starting record', () => {
  const ids = new Set(huts.map((h) => h.id)), s = store.state;
  const record = JSON.parse(readFileSync(new URL('../src/data/record.json', import.meta.url)));
  Object.assign(s, { visits: {}, plans: [], tramps: [], times: {}, seeded: false, sync: null });
  store.seed(record, ids);
  assert.ok(Object.values(s.sync).every((x) => x[1] === 0));
  s.sync = null;
  delete s.visits['tararua/alpha-hut'];
  assert.equal(store.seed(record, ids), true);
  const edited = Object.entries(s.sync).filter(([, x]) => x[1] > 0);
  assert.deepEqual(edited.map(([k, x]) => [k, x[0]]), [['visit/tararua/alpha-hut', '']]);
  assert.ok(!('sync' in JSON.parse(store.backup())));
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
  const read = (r) => JSON.parse(readFileSync(new URL(`../src/data/tracks/${r}.json`, import.meta.url)));
  for (const r of ['tararua', 'aorangi', 'ruahine', 'taranaki']) {
    const net = buildNetwork(read(r)), here = huts.filter((h) => h.region === r);
    for (const id of Object.keys(net.places)) assert.ok(id.startsWith(r), id);
    const roads = roadPlaces(net, r, here, huts);
    assert.equal(new Set(roads.map((p) => p.name)).size, roads.length, 'every road end has its own name');
    for (const p of roads) assert.ok(here.some((h) => Math.hypot(h.lat - p.lat, h.lon - p.lon) < 0.4), p.name);
    for (const nights of [0, 1, 2]) for (const t of suggestTrips(net, { huts: here, isBagged: () => false, nights, dayHours: 6 })) {
      assert.equal(t.days.length, Math.max(1, nights + 1));
      assert.ok(t.huts.length && t.days.every((d) => d.hours <= 6));
      assert.ok(Math.abs(t.days.reduce((s, d) => s + d.hours, 0) - t.hours) < 1e-6);
    }
  }
});
