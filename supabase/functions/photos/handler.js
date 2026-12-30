// Lets the signed-in person send, fetch and remove their own pictures in R2. The pictures go straight between the browser and
// R2, at addresses made here that work for one file each. Kept apart from index.ts so the tests can run it.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const answer = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const NAME = /^[a-z0-9]{6,40}(-s)?\.jpg$/, BIGGEST = 3145728, MOST = 200;

/** userOf(req) gives the person's id or null. r2 comes from r2.js, or is null while there are no keys. */
export function createPhotosHandler({ userOf, r2, bucket }) {
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method !== 'POST') return answer({ error: 'method' }, 405);
    try {
      const user = await userOf(req);
      if (!user) return answer({ error: 'signed-out' }, 401);
      if (!r2) return answer({ error: 'not-ready' }, 503);
      const { act, names, size, who } = (await req.json().catch(() => null)) ?? {};
      if (who !== user) return answer({ error: 'signed-out' }, 401); // someone else signed in on that device meanwhile
      if (!Array.isArray(names) || !names.length || names.length > MOST || !names.every((n) => typeof n === 'string' && NAME.test(n))) return answer({ error: 'names' }, 400);
      if (act === 'get') return answer({ urls: Object.fromEntries(await Promise.all(names.map(async (n) => [n, await r2.sign('GET', bucket, `${user}/${n}`)]))) });
      if (act === 'put') { // the size is part of what is signed, so nothing bigger gets in
        if (names.length !== 1 || !Number.isInteger(size) || size < 1 || size > BIGGEST) return answer({ error: 'size' }, 400);
        return answer({ url: await r2.sign('PUT', bucket, `${user}/${names[0]}`, { headers: { 'content-type': 'image/jpeg', 'content-length': size }, secs: 600 }) });
      }
      if (act === 'remove') { await Promise.all(names.map((n) => r2.remove(bucket, `${user}/${n}`))); return answer({ ok: true }); }
      return answer({ error: 'act' }, 400);
    } catch (e) {
      console.error('photos function failed:', e?.message);
      return answer({ error: 'server' }, 500);
    }
  };
}
