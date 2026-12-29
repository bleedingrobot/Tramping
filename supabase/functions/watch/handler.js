// Carries routes from the site to the Hut Tracker app on a Garmin watch.
// The site sends them as the signed-in person. The watch has no sign-in: it holds a key, tied to a person once by a short code they type into the site.
// Kept apart from index.ts so the tests can run it with a stand-in database.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export const CODE_LASTS = 15 * 60e3;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // none that look alike
const WAITING = 200, ROUTES = 20, BIGGEST = 400000; // codes waiting at once, routes a person can have, letters of base64 in one

class Refused extends Error { constructor(why, status) { super(why); this.status = status; } }
const answer = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
/** Only a fingerprint of the key is kept, so the table can't be used to pose as a watch. */
const printOf = async (key) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))));
function newCode() {
  let code = '';
  while (code.length < 6) for (const b of crypto.getRandomValues(new Uint8Array(8))) if (b < 248 && code.length < 6) code += LETTERS[b % 31];
  return code;
}

/**
 * userOf(request) gives the caller's id or null.
 * links: tidy(before) drops old codes and says how many wait, add(row), owner(print) gives { user_id } or null, claim(code, user, since) is true if it took, has(user), drop(user).
 * routes: list(user) newest first, get(user, id), put(user, row), drop(user, id), clear(user).
 */
export function createWatchHandler({ userOf, links, routes, now = Date.now }) {
  const forSite = {
    async status(user) { return answer({ linked: await links.has(user), routes: await routes.list(user) }); },
    async link(user, { code }) {
      const clean = String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (clean.length !== 6 || !await links.claim(clean, user, now() - CODE_LASTS)) throw new Refused('bad-code', 422);
      return forSite.status(user);
    },
    async unlink(user) { await links.drop(user); await routes.clear(user); return answer({ linked: false, routes: [] }); },
    async send(user, { id, name, km, fit }) {
      const ok = /^[\w-]{1,100}$/.test(id) && typeof name === 'string' && name.trim() && Number.isFinite(km) && km >= 0 && km < 10000 && typeof fit === 'string' && fit.length <= BIGGEST && /^[A-Za-z0-9+/]+=*$/.test(fit);
      if (!ok || atob(fit.slice(0, 16)).slice(8, 12) !== '.FIT') throw new Refused('bad-request', 400);
      if (!await links.has(user)) throw new Refused('not-linked', 409);
      await routes.put(user, { id, name: name.trim().slice(0, 60), km, fit, sent: now() });
      for (const old of (await routes.list(user)).slice(ROUTES)) await routes.drop(user, old.id);
      return forSite.status(user);
    },
    async drop(user, { id }) { await routes.drop(user, String(id)); return forSite.status(user); },
  };
  async function forWatch(req) {
    const ask = new URL(req.url).searchParams, what = ask.get('do');
    if (what === 'new') {
      if (await links.tidy(now() - CODE_LASTS) >= WAITING) throw new Refused('busy', 429);
      const key = hex(crypto.getRandomValues(new Uint8Array(24))), code = newCode();
      await links.add({ print: await printOf(key), code, made: now() });
      return answer({ key, code });
    }
    const key = req.headers.get('x-watch-key') ?? '', link = /^[0-9a-f]{48}$/.test(key) ? await links.owner(await printOf(key)) : null;
    if (!link) throw new Refused('unknown', 401);
    if (what === 'list') return answer({ linked: !!link.user_id, routes: link.user_id ? await routes.list(link.user_id) : [] });
    if (what !== 'route') throw new Refused('bad-request', 400);
    const fit = link.user_id && await routes.get(link.user_id, ask.get('id') ?? '');
    if (!fit) throw new Refused('no-route', 404);
    return new Response(Uint8Array.from(atob(fit), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': 'application/vnd.ant.fit', 'Cache-Control': 'no-store' } });
  }

  return async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    try {
      if (req.method === 'GET') return await forWatch(req);
      if (req.method !== 'POST') throw new Refused('bad-request', 405);
      const user = await userOf(req);
      if (!user) throw new Refused('signed-out', 401);
      const body = await req.json().catch(() => null);
      if (!body || !Object.hasOwn(forSite, body.do)) throw new Refused('bad-request', 400);
      return await forSite[body.do](user, body);
    } catch (e) {
      if (e instanceof Refused) return answer({ error: e.message }, e.status);
      console.error('watch function failed:', e?.message); // never the request, which may hold a key
      return answer({ error: 'server' }, 500);
    }
  };
}
