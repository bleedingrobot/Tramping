import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchPart, packsAt, sound } from '../src/packs.js';
import { HOME, allMaps, closer, keepAreas, keepEveryOld, keepOld, keptMaps, oldMaps, packsOf } from '../src/areas.js';
import { MAPS } from '../src/geo.js';

const FILE = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
/** A server that breaks off after `cut` bytes, if given, and notes where each answer began. */
function serve(cuts, seen = [], { ranges = true } = {}) {
  globalThis.fetch = async (_, { headers }) => {
    const from = ranges ? +(/bytes=(\d+)-/.exec(headers?.Range ?? '')?.[1] ?? 0) : 0, cut = cuts.shift();
    seen.push(from);
    const body = new ReadableStream({ start(c) { c.enqueue(FILE.slice(from, cut === undefined ? 1000 : from + cut)); if (cut === undefined) c.close(); else setTimeout(() => c.error(new TypeError('network error'))); } });
    return new Response(body, { status: from ? 206 : 200 });
  };
  return seen;
}
const { signal } = new AbortController();
const same = async (blob) => assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), FILE);

test('a map file that breaks off carries on from where it stopped', async () => {
  const got = { chunks: [], size: 0 }, seen = serve([300, 200]);
  await assert.rejects(fetchPart('/f', 1000, got, signal));
  await assert.rejects(fetchPart('/f', 1000, got, signal));
  await same(await fetchPart('/f', 1000, got, signal));
  assert.deepEqual(seen, [0, 300, 500]);
});
test('it starts again if the server can only send the whole file', async () => {
  const got = { chunks: [], size: 0 };
  serve([300], [], { ranges: false });
  await assert.rejects(fetchPart('/f', 1000, got, signal));
  await same(await fetchPart('/f', 1000, got, signal));
});
test('a file of the wrong size is never kept', async () => {
  const got = { chunks: [], size: 0 };
  serve([]);
  await assert.rejects(fetchPart('/f', 900, got, signal), /size/);
  assert.equal(got.size, 0);
});
test('the closer tiles of an area are saved with it and looked for after its own', () => {
  assert.deepEqual(packsOf('otago'), ['otago', closer('otago')]);
  assert.ok(keptMaps().includes('more-tararua'));
  assert.deepEqual(packsAt(13, 7942, 5258).slice(-1), ['more-otago']);
});
test('the old maps of the whole country are only saved once asked for, after all of today\'s', () => {
  const ids = MAPS.map((r) => r.id), others = ids.filter((id) => !HOME.includes(id)), old = (list) => list.filter((id) => id.startsWith('old-'));
  keepAreas(others, true);
  assert.equal(old(allMaps()).length, 5 * HOME.length + 1); // four years, what fills them, and the country from far out
  keepEveryOld(true);
  const all = allMaps();
  assert.deepEqual(all.slice(0, keptMaps().length), keptMaps());
  assert.deepEqual(old(all).sort(), oldMaps().sort());
  keepOld(false);
  assert.deepEqual(old(allMaps()), []);
  keepOld(true); keepEveryOld(false); keepAreas(others, false);
});
test('only what is really a picture is shown as a tile', async () => {
  const webp = new Blob(['RIFF1234WEBP']), png = new Blob([Uint8Array.of(0x89, 0x50, 0x4e, 0x47)]);
  assert.equal((await sound(webp)).type, 'image/webp');
  assert.equal((await sound(png)).type, 'image/png');
  for (const bad of [new Blob([]), new Blob([new Uint8Array(50)]), new Blob(['<html>']), { size: 9, arrayBuffer: () => Promise.reject(new Error('gone')) }]) assert.equal(await sound(bad), null);
});
