import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

// Writes dist/sw.js from src/sw.js, with the names of the built files filled in so the site opens offline.
const serviceWorker = {
  name: 'service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const terrain = readdirSync('public/terrain').map((f) => `/terrain/${f}`);
    const hash = createHash('sha256');
    for (const f of terrain) hash.update(readFileSync(`public${f}`));
    const files = Object.keys(bundle).filter((f) => !/\.woff$/.test(f)).map((f) => `/${f}`).filter((f) => f !== '/index.html');
    const core = ['/', '/manifest.webmanifest', '/icon-192.png', ...files];
    const page = createHash('sha256').update(core.join() + readFileSync('index.html')).digest('hex').slice(0, 10);
    this.emitFile({
      type: 'asset', fileName: 'sw.js',
      source: `const CORE = ${JSON.stringify(core)}, SITE = 'site-${page}', TERRAIN = 'terrain-${hash.digest('hex').slice(0, 10)}';\n${readFileSync('src/sw.js', 'utf8')}`,
    });
  },
};
export default { plugins: [serviceWorker] };
