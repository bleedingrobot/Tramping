// Answers whoever holds a shared link. The link's id is the only key there is, so this never lists anything and says the
// same for a link that was turned off, has run out or never existed. Kept apart from index.ts so the tests can run it.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const answer = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** find(id) gives the row or null, drop(id) removes it, sign(paths) gives { path: address } for pictures that exist, good for an hour. */
export function createShareHandler({ find, drop, sign, now = Date.now }) {
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    try {
      const id = req.method === 'POST' ? (await req.json().catch(() => null))?.id : null;
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(id)) return answer({ error: 'gone' }, 404);
      const row = await find(id);
      if (!row) return answer({ error: 'gone' }, 404);
      if (row.ends !== null && row.ends < now()) { await drop(id); return answer({ error: 'gone' }, 404); }
      const photos = {};
      if (row.kind === 'story') {
        // Only photos named in the story, and only from its owner's own folder.
        const ids = (Array.isArray(row.data.photos) ? row.data.photos : []).map((p) => p?.id).filter((x) => /^[a-z0-9]{6,40}$/.test(x)).slice(0, 200);
        const got = ids.length ? await sign(ids.map((x) => `${row.user_id}/${x}.jpg`)) : {};
        for (const x of ids) { const url = got[`${row.user_id}/${x}.jpg`]; if (url) photos[x] = url; }
      }
      return answer({ kind: row.kind, data: row.data, outAt: row.out_at, changed: row.changed, photos });
    } catch (e) {
      console.error('share function failed:', e?.message);
      return answer({ error: 'server' }, 500);
    }
  };
}
