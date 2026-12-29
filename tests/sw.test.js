import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const PATH = '/range/ruahine.json', OLD = 'aaaaaaaaaa', NEW = 'bbbbbbbbbb';
/** src/sw.js from before an update, with the old tracks saved. online() stands in for the network. */
function worker(online) {
  const files = new Map([[`${PATH}?${OLD}`, 'old tracks']]), on = {};
  const cache = {
    match: async (key, { ignoreSearch } = {}) => { const hit = [...files].find(([k]) => (ignoreSearch ? k.split('?')[0] === key.split('?')[0] : k === key)); return hit && { ok: true, body: hit[1] }; },
    put: async (key, r) => { files.set(key, r.body); }, keys: async () => [], delete: async () => true,
  };
  const scope = { addEventListener: (name, f) => { on[name] = f; } }, asked = [];
  const fetch = async (r) => { asked.push(r.url); return online(); };
  new Function('self', 'caches', 'fetch', 'location', 'CORE', 'SITE', 'FILES', readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8'))(scope, { open: async () => cache, match: async () => undefined }, fetch, { origin: 'https://x.nz' }, [], 'site-a', { [PATH]: OLD });
  const get = async (search) => { let out; on.fetch({ request: { method: 'GET', mode: 'cors', url: `https://x.nz${PATH}${search}` }, respondWith: (r) => { out = r; } }); return (await out).body; };
  return { get, files, asked };
}
const live = () => ({ ok: true, body: 'new tracks' });

test('a page from after an update gets its own tracks from the service worker of before it', async () => {
  const w = worker(live);
  assert.equal(await w.get(`?${NEW}`), 'new tracks');
  assert.equal(w.files.get(`${PATH}?${OLD}`), 'old tracks', 'the saved ones stay for a page still open');
});
test('with no reception the tracks from before the update are used', async () => {
  assert.equal(await worker(() => { throw new Error('no reception'); }).get(`?${NEW}`), 'old tracks');
});
test('tracks already saved are not fetched again', async () => {
  const w = worker(live);
  assert.equal(await w.get(`?${OLD}`), 'old tracks');
  assert.equal(await w.get(''), 'old tracks');
  assert.deepEqual(w.asked, []);
});
