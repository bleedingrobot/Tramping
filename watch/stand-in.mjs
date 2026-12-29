// A stand-in for the watch function, for trying the app in Garmin's simulator without touching anyone's account: node watch/stand-in.mjs
// Point SERVER in source/RouteApp.mc at http://localhost:8787 in a local copy. Any code is linked by itself after 12 seconds, with one route ready.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createWatchHandler } from '../supabase/functions/watch/handler.js';

const links = [], fit = readFileSync(new URL('../public/watch-test.fit', import.meta.url)).toString('base64');
const handler = createWatchHandler({
  userOf: async () => null,
  links: {
    tidy: async () => 0,
    async add(row) { const link = { user_id: null, ...row }; links.push(link); setTimeout(() => { link.user_id = 'me'; }, 12000); },
    owner: async (print) => links.find((l) => l.print === print) ?? null,
  },
  routes: { list: async () => [{ id: 'one', name: 'Day 1 Powell and Jumbo loop', km: 7.2 }, { id: 'gone', name: 'Ōtaki Forks, a route that is missing', km: 12 }], get: async (_, id) => (id === 'one' ? fit : null) },
});
createServer(async (req, res) => {
  const got = await handler(new Request(`http://localhost${req.url}`, { headers: req.headers }));
  console.log(req.url, req.headers['x-watch-key'] ? 'with a key' : 'no key', got.status);
  res.writeHead(got.status, Object.fromEntries(got.headers)).end(Buffer.from(await got.arrayBuffer()));
}).listen(8787, () => console.log('http://localhost:8787'));
