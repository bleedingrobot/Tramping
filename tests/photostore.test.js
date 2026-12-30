import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createR2 } from '../supabase/functions/photos/r2.js';
import { createPhotosHandler } from '../supabase/functions/photos/handler.js';

const keys = { account: 'acc', id: 'AKID', secret: 's3cr3t', now: () => Date.UTC(2026, 11, 30, 2, 3, 4) };
const signature = (url) => new URL(url).searchParams.get('X-Amz-Signature');

test('addresses are signed as Amazon\'s own library signs them', async () => {
  const r2 = createR2(keys); // the answers are from botocore, for the same keys and time
  assert.equal(signature(await r2.sign('GET', 'tramping-photos', 'u-1/abc-s.jpg')), 'e399445dd6847d0b3a858f4191f8829a68485feb4124d214a4c39efc40eee8e9');
  assert.equal(signature(await r2.sign('PUT', 'tramping-photos', 'u-1/abc.jpg', { headers: { 'content-type': 'image/jpeg', 'content-length': 123 }, secs: 600 })), 'b61fd2be8b4913f481f97dc7532301ab7b7202c2af655afe0d8c8f709c27c469');
  assert.equal(signature(await r2.sign('GET', 'b', '', { query: { 'list-type': 2, prefix: 'u-1/', 'continuation-token': 'a+b/c=' } })), '7aa991cb165b5275b28f3f5aed89b89777b1b17cb5f06dd83d5c4df5c20eae16');
  assert.equal(createR2({ ...keys, secret: undefined }), null);
});
test('a long list is read to the end, and a refusal is never taken for an empty one', async () => {
  const page = (name, next) => `<ListBucketResult><IsTruncated>${!!next}</IsTruncated><Contents><Key>${name}</Key><Size>7</Size></Contents>${next ? `<NextContinuationToken>${next}</NextContinuationToken>` : ''}</ListBucketResult>`;
  const asked = [], get = async (url) => { const t = new URL(url).searchParams.get('continuation-token'); asked.push(t); return new Response(t ? page('u/b.jpg') : page('u/a&amp;.jpg', 'n&amp;1')); };
  assert.deepEqual([...await createR2({ ...keys, fetch: get }).list('b')], [['u/a&.jpg', 7], ['u/b.jpg', 7]]);
  assert.deepEqual(asked, [null, 'n&1']);
  await assert.rejects(createR2({ ...keys, fetch: async () => new Response('<Error><Code>AccessDenied</Code></Error>', { status: 403 }) }).list('b'), /403 AccessDenied/);
  await assert.rejects(createR2({ ...keys, fetch: async () => new Response('') }).list('b'), /no list/);
});
test('people only ever reach their own folder', async () => {
  const did = [], r2 = { sign: async (m, b, n, o) => `${m} ${b}/${n} ${o?.headers?.['content-length'] ?? ''}`.trim(), remove: async (b, n) => did.push(n) };
  const h = createPhotosHandler({ r2, bucket: 'p', userOf: async (req) => req.headers.get('x-me') });
  const ask = async (body, me = 'me', on = h) => { const r = await on(new Request('https://x', { method: 'POST', headers: me ? { 'x-me': me } : {}, body: JSON.stringify(body && { who: 'me', ...body }) })); return [r.status, await r.json()]; };
  assert.deepEqual(await ask({ act: 'get', names: ['abc123.jpg', 'abc123-s.jpg'] }), [200, { urls: { 'abc123.jpg': 'GET p/me/abc123.jpg', 'abc123-s.jpg': 'GET p/me/abc123-s.jpg' } }]);
  assert.deepEqual(await ask({ act: 'put', names: ['abc123.jpg'], size: 9 }), [200, { url: 'PUT p/me/abc123.jpg 9' }]);
  assert.equal((await ask({ act: 'remove', names: ['abc123.jpg'] }))[0], 200); assert.deepEqual(did, ['me/abc123.jpg']);
  for (const names of [['../you/abc123.jpg'], ['abc123.png'], [], 'abc123.jpg', [1], Array(201).fill('abc123.jpg')]) assert.equal((await ask({ act: 'get', names }))[0], 400);
  for (const size of [0, 4e6, 1.5, '9', undefined]) assert.equal((await ask({ act: 'put', names: ['abc123.jpg'], size }))[0], 400);
  assert.equal((await ask({ act: 'other', names: ['abc123.jpg'] }))[0], 400); assert.equal((await ask(null))[0], 401);
  assert.deepEqual(await ask({ act: 'get', names: ['abc123.jpg'] }, ''), [401, { error: 'signed-out' }]);
  assert.deepEqual(await ask({ act: 'get', names: ['abc123.jpg'] }, 'you'), [401, { error: 'signed-out' }]); // the device changed hands
  assert.deepEqual(await ask({ act: 'get', names: ['abc123.jpg'] }, 'me', createPhotosHandler({ r2: null, bucket: 'p', userOf: async () => 'me' })), [503, { error: 'not-ready' }]);
});
