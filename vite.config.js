import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

// Writes dist/sw.js from src/sw.js, with the names of the built files filled in so the site opens offline.
const serviceWorker = {
  name: 'service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const stamp = (dir) => { // changes whenever a file in the folder does, so a new version replaces the saved one
      const hash = createHash('sha256'), files = existsSync(dir) ? readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()) : [];
      for (const f of files.map((x) => `${x.parentPath}/${x.name}`).sort()) hash.update(f).update(readFileSync(f));
      return hash.digest('hex').slice(0, 10);
    };
    const files = Object.keys(bundle).filter((f) => !/\.woff$/.test(f)).map((f) => `/${f}`).filter((f) => f !== '/index.html');
    const core = ['/', '/manifest.webmanifest', '/icon-192.png', ...files];
    const page = createHash('sha256').update(core.join() + readFileSync('index.html')).digest('hex').slice(0, 10);
    this.emitFile({
      type: 'asset', fileName: 'sw.js',
      source: `const CORE = ${JSON.stringify(core)}, SITE = 'site-${page}', TERRAIN = 'terrain-${stamp('public/terrain')}', ART = 'art-${stamp('public/art')}';\n${readFileSync('src/sw.js', 'utf8')}`,
    });
  },
};
export default { plugins: [serviceWorker] };
