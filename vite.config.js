import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const fingerprint = (data) => createHash('sha256').update(data).digest('hex').slice(0, 10);
// Writes dist/sw.js from src/sw.js, with the names of the built files filled in so the site opens offline.
const serviceWorker = {
  name: 'service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    // Every painting, 3D map, track, access land, rock, steepness, phone signal and music file, as { address: [fingerprint, bytes] }, so only what changes is fetched again.
    const list = {};
    for (const dir of ['terrain', 'art', 'range', 'land', 'hunt', 'rock', 'ice', 'signal', 'steep', 'names', 'footprints', 'birds', 'plants', 'music']) {
      const found = existsSync(`public/${dir}`) ? readdirSync(`public/${dir}`, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()) : [];
      for (const f of found.map((x) => `${x.parentPath}/${x.name}`).sort()) {
        const data = readFileSync(f);
        list[f.replace(/^public/, '')] = [fingerprint(data), data.length];
      }
    }
    this.emitFile({ type: 'asset', fileName: 'files.json', source: JSON.stringify(list) });
    const files = Object.keys(bundle).filter((f) => !/\.woff$/.test(f)).map((f) => `/${f}`).filter((f) => !/\.html$/.test(f));
    const core = ['/', '/share.html', '/manifest.webmanifest', '/icon-192.png', '/files.json', ...files];
    const page = createHash('sha256').update(core.join() + JSON.stringify(list) + readFileSync('index.html') + readFileSync('share.html')).digest('hex').slice(0, 10);
    this.emitFile({
      type: 'asset', fileName: 'sw.js',
      source: `const CORE = ${JSON.stringify(core)}, SITE = 'site-${page}', FILES = ${JSON.stringify(Object.fromEntries(Object.entries(list).map(([k, v]) => [k, v[0]])))};\n${readFileSync('src/sw.js', 'utf8')}`,
    });
  },
};
// The 3D map is fetched beside the page's own script, not after it.
const mapFirst = {
  name: 'map-first',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_, { path, bundle }) {
      const map = path === '/index.html' && Object.values(bundle).find((f) => f.type === 'chunk' && f.facadeModuleId?.endsWith('/src/map.js'));
      return map ? [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${map.fileName}`, onload: 'askEarly()' }, injectTo: 'head' }] : [];
    },
  },
};
// Which file of tracks each area's page was built with, as { id: '?fingerprint' }, so that a page never uses tracks from before an update.
const trackFiles = {
  name: 'track-files',
  apply: 'build',
  transformIndexHtml(_, { path }) {
    if (path !== '/index.html') return [];
    const all = Object.fromEntries(readdirSync('public/range').filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), `?${fingerprint(readFileSync(`public/range/${f}`))}`]));
    return [{ tag: 'script', children: `trackFiles=${JSON.stringify(all)}`, injectTo: 'head-prepend' }];
  },
};
// share.html is the page a shared link opens. It is small, and never loads the 3D map or anyone's record.
export default { plugins: [mapFirst, trackFiles, serviceWorker], build: { rollupOptions: { input: ['index.html', 'share.html'] } } };
