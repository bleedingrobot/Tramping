import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackupHandler } from '../supabase/functions/backup/handler.js';

function world(what, { photos = {}, backups = {}, fail = () => false, now } = {}) {
  const w = { did: [], noted: null };
  const act = async (name, how) => { if (fail(name)) throw new Error('no'); w.did.push(`${how} ${name}`); };
  const call = createBackupHandler({
    now, known: async (key) => (key === 'k' ? { live: [], takeout: [], old: [], oldKept: [], ...what } : null), done: async (key, result) => { w.noted = result; },
    list: async (b) => new Map(Object.entries(b === 'photos' ? photos : backups)),
    copy: (name, from, to) => act(name, `${from}>${to}`), bring: (name, to) => act(name, `old>${to}`),
  });
  w.run = async (key = 'k', method = 'POST') => { const r = await call(new Request('https://x/', { method, headers: key ? { 'x-backup-key': key } : {} })); return [r.status, await r.json()]; };
  return w;
}
const none = { moved: 0, copied: 0, back: 0, failed: 0, left: 0 };

test('new photos are copied, lost ones put back, and Takeout ones left alone', async () => {
  const w = world({ live: ['u/a', 'u/b', 'u/t'], takeout: ['u/t'] }, { photos: { 'u/a': 1, 'u/t': 1 }, backups: { 'u/b': 1, 'u/deleted': 1 } });
  assert.deepEqual(await w.run(), [200, { ...none, copied: 1, back: 1 }]);
  assert.deepEqual(w.did.sort(), ['backups>photos u/b', 'photos>backups u/a']);
  assert.deepEqual(w.noted, { ...none, copied: 1, back: 1 });
});
test('what is still in Supabase moves over once, except photos since deleted', async () => {
  const old = ['u/a', 'u/gone', 'u/here'].map((name) => ({ name, size: 1 })), oldKept = ['u/a', 'u/gone'].map((name) => ({ name, size: 1 }));
  const w = world({ live: ['u/a', 'u/here'], old, oldKept }, { photos: { 'u/here': 1 }, backups: { 'u/here': 1 } });
  assert.deepEqual((await w.run())[1], { ...none, moved: 3 });
  assert.deepEqual(w.did.sort(), ['old>backups u/a', 'old>backups u/gone', 'old>photos u/a']);
});
test('one bad file does not stop the rest, and it is counted', async () => {
  const w = world({}, { photos: { a: 1, b: 1, c: 1 }, fail: (n) => n === 'b' });
  assert.deepEqual((await w.run())[1], { ...none, copied: 2, failed: 1 });
});
test('it stops before the storage is full, or when out of time', async () => {
  assert.deepEqual((await world({}, { photos: { a: 3e9, b: 3e9 } }).run())[1], { ...none, copied: 1, left: 1 });
  let t = 0;
  assert.equal((await world({}, { photos: { a: 1 }, now: () => (t += 101e3) }).run())[1].left, 1);
});
test('nobody without the key gets anything done', async () => {
  const w = world({}, { photos: { a: 1 } });
  assert.equal((await w.run('wrong'))[0], 401);
  assert.equal((await w.run(''))[0], 401);
  assert.equal((await w.run('k', 'GET'))[0], 405);
  assert.deepEqual(w.did, []);
});
