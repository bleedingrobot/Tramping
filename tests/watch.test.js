import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseOf } from '../src/gpx.js';
import { fitCourse } from '../src/fit.js';
import { CODE_LASTS, createWatchHandler } from '../supabase/functions/watch/handler.js';

const place = (name, lat, lon) => ({ id: name, name, lat, lon }), A = place('Road end', -40.8, 175.4), B = place('Kapakapanui Hut', -40.82, 175.41);
const course = courseOf([{ from: A, to: B, way: { parts: [{ points: [[A.lat, A.lon], [-40.81, 175.401], [B.lat, B.lon]] }], unofficialKm: 0 }, leg: { from: A.name, to: B.name } }]);

/** Reads a FIT file back: { message number: [{ field number: value }] }. */
function readFit(bytes) {
  const v = new DataView(bytes.buffer), kinds = {}, got = {}, stop = 14 + v.getUint32(4, true);
  for (let i = 14; i < stop;) {
    const head = bytes[i++];
    if (head & 0x40) { const n = bytes[i + 4]; kinds[head & 15] = { no: v.getUint16(i + 2, true), fields: Array.from({ length: n }, (_, f) => bytes.slice(i + 5 + f * 3, i + 8 + f * 3)) }; i += 5 + n * 3; continue; }
    const { no, fields } = kinds[head], row = {};
    for (const [f, size, type] of fields) {
      row[f] = type === 7 ? new TextDecoder().decode(bytes.slice(i, i + size)).replace(/\0+$/, '') : size === 1 ? bytes[i] : size === 2 ? v.getUint16(i, true) : type === 0x85 ? v.getInt32(i, true) : v.getUint32(i, true);
      i += size;
    }
    (got[no] ??= []).push(row);
  }
  return got;
}
test('a course for the watch holds the same line, its name, its stops and the walking time', () => {
  const fit = fitCourse({ name: 'Ōtaki 🥾 '.repeat(9), course, hours: 2, height: () => 812.4, now: 1.8e12 }), got = readFit(fit);
  assert.equal(String.fromCharCode(...fit.slice(8, 12)), '.FIT');
  assert.equal(got[0][0][0], 6);
  assert.ok(!got[31][0][5].includes('\ufffd') && got[31][0][5].startsWith('Ōtaki 🥾'), 'a long name is not cut part way through a letter');
  assert.equal(got[20].length, course.points.length);
  const end = got[20].at(-1);
  assert.ok(Math.abs(end[0] * 180 / 2 ** 31 - B.lat) < 1e-6 && Math.abs(end[1] * 180 / 2 ** 31 - B.lon) < 1e-6);
  assert.ok(Math.abs(end[5] / 1e5 - course.km) < 0.01);
  assert.equal(end[253] - got[20][0][253], 7200);
  assert.ok(Math.abs(end[2] / 5 - 500 - 812.4) < 0.2);
  assert.deepEqual(got[32].map((s) => [s[6], s[4]]), [['Road end', 0], ['Kapakapanui Hut', end[5]]]);
  assert.ok(!(2 in readFit(fitCourse({ name: 'x', course, height: (lat) => (lat < -40.81 ? null : 5) }))[20][0]), 'heights go in for the whole line or not at all');
  assert.throws(() => fitCourse({ name: 'x', course: { stops: [], points: Array.from({ length: 13000 }, (_, i) => [-40 - i / 10000, 175]) } }), /too-long/);
});

function stand() {
  let links = [], routes = [], clock = 1e12;
  const handler = createWatchHandler({
    now: () => clock, userOf: async (req) => req.headers.get('Authorization'),
    links: {
      async tidy(before) { links = links.filter((l) => l.user_id || l.made >= before); return links.filter((l) => !l.user_id).length; },
      async add(row) { links.push({ user_id: null, ...row }); },
      async owner(print) { return links.find((l) => l.print === print) ?? null; },
      async claim(code, user, since) { const l = links.find((x) => x.code === code && !x.user_id && x.made >= since); if (!l) return false; links = links.filter((x) => x.user_id !== user); Object.assign(l, { user_id: user, code: null }); return true; },
      async has(user) { return links.some((l) => l.user_id === user); },
      async drop(user) { links = links.filter((l) => l.user_id !== user); },
    },
    routes: {
      async list(user) { return routes.filter((r) => r.user === user).sort((a, b) => b.sent - a.sent).map(({ id, name, km }) => ({ id, name, km })); },
      async get(user, id) { return routes.find((r) => r.user === user && r.id === id)?.fit ?? null; },
      async put(user, row) { await this.drop(user, row.id); routes.push({ user, ...row }); },
      async drop(user, id) { routes = routes.filter((r) => r.user !== user || r.id !== id); },
      async clear(user) { routes = routes.filter((r) => r.user !== user); },
    },
  });
  const read = async (res) => [res.status, await res.json()];
  return {
    later: (ms) => { clock += ms; }, saved: () => links,
    site: async (user, body) => read(await handler(new Request('https://x/watch', { method: 'POST', headers: user ? { Authorization: user } : {}, body: JSON.stringify(body) }))),
    watch: async (ask, key) => { const res = await handler(new Request(`https://x/watch?${ask}`, { headers: key ? { 'X-Watch-Key': key } : {} })); return res.headers.get('Content-Type') === 'application/vnd.ant.fit' ? new Uint8Array(await res.arrayBuffer()) : read(res); },
  };
}
const fit = fitCourse({ name: 'Trip', course }), route = { do: 'send', id: 'p1', name: 'Trip', km: 2.4, fit: Buffer.from(fit).toString('base64') };
test('a watch is linked by its code, then gets only its own person\'s routes', async () => {
  const s = stand(), [, { key, code }] = await s.watch('do=new');
  assert.ok(!JSON.stringify(s.saved()).includes(key), 'the key itself is not kept');
  assert.deepEqual(await s.watch('do=list', key), [200, { linked: false, routes: [] }]);
  assert.deepEqual(await s.site('me', route), [409, { error: 'not-linked' }]);
  assert.deepEqual(await s.site('me', { do: 'link', code: `${code.slice(0, 3)} ${code.slice(3).toLowerCase()}` }), [200, { linked: true, routes: [] }]);
  assert.equal((await s.site('other', { do: 'link', code }))[0], 422, 'a code works once');
  await s.site('me', route);
  assert.deepEqual(await s.watch('do=list', key), [200, { linked: true, routes: [{ id: 'p1', name: 'Trip', km: 2.4 }] }]);
  assert.deepEqual(await s.watch('do=route&id=p1', key), fit);
  const [, two] = await s.watch('do=new');
  await s.site('other', { do: 'link', code: two.code });
  assert.deepEqual(await s.watch('do=route&id=p1', two.key), [404, { error: 'no-route' }]);
  await s.site('me', { do: 'unlink' });
  assert.deepEqual(await s.watch('do=list', key), [401, { error: 'unknown' }]);
});
test('strangers, old codes and bad files are refused', async () => {
  const s = stand(), [, { code, key }] = await s.watch('do=new');
  assert.equal((await s.site(null, { do: 'status' }))[0], 401);
  assert.equal((await s.watch('do=list'))[0], 401);
  assert.equal((await s.watch('do=list', 'f'.repeat(48)))[0], 401);
  s.later(CODE_LASTS + 1);
  assert.equal((await s.site('me', { do: 'link', code }))[0], 422);
  const [, next] = await s.watch('do=new');
  assert.equal((await s.watch('do=list', key))[0], 401, 'an old code\'s key is forgotten');
  await s.site('me', { do: 'link', code: next.code });
  for (const bad of [{ id: '../x' }, { name: ' ' }, { km: 'x' }, { fit: 'AAAA' }, { fit: `${route.fit.slice(0, 16)}<` }]) assert.equal((await s.site('me', { ...route, ...bad }))[0], 400);
  for (let i = 0; i < 25; i++) { s.later(1); await s.site('me', { ...route, id: `r${i}` }); }
  const [, { routes }] = await s.site('me', { do: 'status' });
  assert.deepEqual([routes.length, routes[0].id], [20, 'r24']);
});
