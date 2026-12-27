import test from 'node:test';
import assert from 'node:assert/strict';
import { createAsk } from '../src/ask.js';

test('a page that draws itself again after a failure does not ask again at once', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
  let asked = 0, drawn = 0, online = null, table = null, up = false;
  globalThis.addEventListener = (_, f) => { online = f; };
  globalThis.fetch = async () => { asked++; if (!up) throw new Error('offline'); return { ok: true, json: async () => ({ a: 1 }) }; };
  const list = createAsk('/x.json', (d) => { table = d; });
  const draw = () => { drawn++; if (!table) list.ask(draw); }, settle = () => new Promise((ok) => setTimeout(ok, 20));
  draw(); await settle();
  assert.deepEqual([asked, drawn, list.failed], [1, 2, true]);
  draw(); await settle();
  assert.equal(asked, 1, 'still resting');
  t.mock.timers.tick(31000); draw(); await settle();
  assert.equal(asked, 2, 'tries again later');
  up = true; online(); draw(); await settle();
  assert.deepEqual([asked, table, list.failed], [3, { a: 1 }, false], 'and at once when the connection is back');
  delete globalThis.addEventListener;
});
