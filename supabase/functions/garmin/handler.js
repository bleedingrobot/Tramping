// Talks to Garmin for the signed-in person, so their key never goes back to a browser.
// Kept apart from index.ts so the tests can run it with a stand-in Garmin.
const GARMIN = 'https://personal.connectapi.garmin.com';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const HOUR = 3600e3;
const FIELDS = ['activityId', 'activityName', 'startTimeGMT', 'startLatitude', 'startLongitude', 'distance', 'elapsedDuration'];

class Refused extends Error { constructor(why, status) { super(why); this.status = status; } }
const answer = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const number = (x, low, high) => typeof x === 'number' && x >= low && x <= high;

function endOf(token) { // the token says when it runs out
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), end = Number(JSON.parse(atob(part)).exp) * 1000;
    if (end > 0) return end;
  } catch { /* not a token */ }
  throw new Refused('garmin-down', 502);
}

/** userOf(request) gives the caller's id or null. links has get(id), put(id, row) and drop(id). */
export function createHandler({ userOf, links, fetch, now = Date.now }) {
  const ask = async (path, headers, method = 'GET') => {
    try { return await fetch(GARMIN + path, { method, headers, signal: AbortSignal.timeout(60000) }); } catch { throw new Refused('garmin-down', 502); }
  };
  async function newToken(key) {
    const res = await ask('/personalapitoken-service/personal-api/personal-api-key/token', { Accept: '*/*', Authorization: `ApiKey ${key}` }, 'POST');
    if (res.status === 429) throw new Refused('garmin-busy', 429);
    if (res.status >= 400 && res.status < 500) throw new Refused('bad-key', 422);
    if (!res.ok) throw new Refused('garmin-down', 502);
    const token = (await res.text()).trim();
    return { key, token, token_ends: endOf(token) };
  }
  async function get(user, path, accept) {
    let link = await links.get(user);
    if (!link) throw new Refused('not-linked', 404);
    let fresh = false;
    const renew = async () => { link = await newToken(link.key); await links.put(user, link); fresh = true; };
    if (link.token_ends - now() < HOUR) await renew();
    const go = () => ask(path, { Accept: accept, Authorization: `Bearer ${link.token}` });
    let res = await go();
    if (res.status === 401 && !fresh) { await renew(); res = await go(); }
    if (res.status === 429) throw new Refused('garmin-busy', 429);
    if (res.status === 401 || res.status === 403) throw new Refused('bad-key', 422);
    if (res.status === 404) throw new Refused('no-file', 404);
    if (!res.ok) { console.error('Garmin answered', res.status, path.split('?')[0]); throw new Refused('garmin-down', 502); }
    return res;
  }

  const jobs = {
    status: async (user) => answer({ linked: !!await links.get(user) }),
    async link(user, { key }) {
      const clean = typeof key === 'string' ? key.trim() : '';
      if (!/^[\x21-\x7e]{8,4096}$/.test(clean)) throw new Refused('bad-key', 422);
      await links.put(user, await newToken(clean));
      return answer({ linked: true });
    },
    async unlink(user) { await links.drop(user); return answer({ linked: false }); },
    /** One page of activities that began inside a box, newest first. */
    async list(user, { box, start = 0 }) {
      const ok = Array.isArray(box) && box.length === 4 && number(box[0], -90, 90) && number(box[1], -90, 90) && number(box[2], -180, 180) && number(box[3], -180, 180);
      if (!ok || !Number.isInteger(start) || start < 0) throw new Refused('bad-request', 400);
      const [upperLatitude, lowerLatitude, rightLongitude, leftLongitude] = box;
      const q = new URLSearchParams({ start, limit: 50, upperLatitude, lowerLatitude, rightLongitude, leftLongitude });
      const all = await (await get(user, `/activitylist-service/activities/search/activities?${q}`, 'application/json')).json().catch(() => null) ?? [];
      if (!Array.isArray(all)) throw new Refused('garmin-down', 502);
      return answer({ activities: all.map((a) => ({ ...Object.fromEntries(FIELDS.map((f) => [f, a[f] ?? null])), type: a.activityType?.typeKey ?? '' })), more: all.length === 50 });
    },
    async file(user, { id }) {
      if (!/^\d{1,20}$/.test(String(id))) throw new Refused('bad-request', 400);
      const res = await get(user, `/download-service/files/activity/${id}`, '*/*');
      return new Response(res.body, { headers: { ...CORS, 'Content-Type': 'application/octet-stream' } });
    },
  };

  return async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    try {
      if (req.method !== 'POST') throw new Refused('bad-request', 405);
      const user = await userOf(req);
      if (!user) throw new Refused('signed-out', 401);
      const body = await req.json().catch(() => null);
      if (!body || !Object.hasOwn(jobs, body.do)) throw new Refused('bad-request', 400);
      return await jobs[body.do](user, body);
    } catch (e) {
      if (e instanceof Refused) return answer({ error: e.message }, e.status);
      console.error('garmin function failed:', e?.message); // never the request, which may hold a key
      return answer({ error: 'server' }, 500);
    }
  };
}
