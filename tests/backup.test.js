import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackupHandler } from '../supabase/functions/backup/handler.js';

function world(work, { fail = () => false, now } = {}) {
  const w = { copies: [], noted: null };
  const call = createBackupHandler({
    now, todo: async (key) => (key === 'k' ? work : null), done: async (key, result) => { w.noted = result; },
    copy: async (name, from, to) => { if (fail(name)) throw new Error('no'); w.copies.push([name, from, to]); },
  });
  w.run = async (key = 'k', method = 'POST') => { const r = await call(new Request('https://x/', { method, headers: key ? { 'x-backup-key': key } : {} })); return [r.status, await r.json()]; };
  return w;
}
const file = (name, size = 10) => ({ name, size });

test('new photos are copied and lost ones put back', async () => {
  const w = world({ room: 100, copy: [file('u/a.jpg'), file('u/a-s.jpg')], back: [file('u/b.jpg')] });
  assert.deepEqual(await w.run(), [200, { copied: 2, back: 1, failed: 0, left: 0 }]);
  assert.deepEqual(w.copies.sort(), [['u/a-s.jpg', 'photos', 'photo-backups'], ['u/a.jpg', 'photos', 'photo-backups'], ['u/b.jpg', 'photo-backups', 'photos']]);
  assert.deepEqual(w.noted, { copied: 2, back: 1, failed: 0, left: 0 });
});
test('one bad file does not stop the rest, and it is counted', async () => {
  const w = world({ room: 100, copy: [file('a'), file('b'), file('c')], back: [] }, { fail: (n) => n === 'b' });
  assert.deepEqual((await w.run())[1], { copied: 2, back: 0, failed: 1, left: 0 });
});
test('it stops before the storage is full, or when out of time', async () => {
  assert.deepEqual((await world({ room: 25, copy: [file('a'), file('b'), file('c')], back: [] }).run())[1], { copied: 2, back: 0, failed: 0, left: 1 });
  let t = 0;
  assert.equal((await world({ room: 100, copy: [file('a')], back: [] }, { now: () => (t += 101e3) }).run())[1].left, 1);
});
test('nobody without the key gets anything done', async () => {
  const w = world({ room: 100, copy: [file('a')], back: [] });
  assert.equal((await w.run('wrong'))[0], 401);
  assert.equal((await w.run(''))[0], 401);
  assert.equal((await w.run('k', 'GET'))[0], 405);
  assert.deepEqual(w.copies, []);
});
