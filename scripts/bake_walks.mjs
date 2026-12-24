/**
 * Finds which of the Department of Conservation's walks pass each hut and road end, for the links to their pages.
 *
 *   node scripts/bake_walks.mjs      (writes src/data/walks.json; run it again after changing tracks or road ends)
 *
 * Data: Department of Conservation, CC BY 4.0.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ load: (url, ctx, next) => next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx) });
const { REGIONS } = await import('../src/geo.js');
const { buildNetwork, roadPlaces } = await import('../src/network.js');

const BASE = 'https://services1.arcgis.com/3JjYDyG3oajxU6HO/arcgis/rest/services', NEAR = 250; // metres
const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)));
async function all(service, more) {
  for (let out = []; ;) {
    const r = await fetch(`${BASE}/${service}/FeatureServer/0/query?where=1%3D1&outFields=*&f=json&outSR=4326&orderByFields=OBJECTID&resultRecordCount=1000&resultOffset=${out.length}&${more}`);
    const got = await r.json();
    if (!got.features) throw new Error(`${service}: ${JSON.stringify(got.error)}`);
    out = out.concat(got.features);
    if (!got.exceededTransferLimit) return out;
  }
}
const [pages, lines] = await Promise.all([all('DOC_Walking_Experiences', 'returnGeometry=false'), all('DOC_WebsiteWalkingandTrampingLns_DTO', 'maxAllowableOffset=0.0001&geometryPrecision=5')]);
const shape = new Map(lines.filter((f) => f.geometry).map((f) => [f.attributes.EPISERVERGUID.replaceAll('-', '').toLowerCase(), f.geometry.paths]));
const walks = pages.map(({ attributes: a }) => {
  const link = a.walkingAndTrampingWebPage?.match(/link\/([0-9a-f]{32})/)?.[1], paths = shape.get(link);
  if (!paths) return null;
  const points = paths.flat(), lons = points.map((p) => p[0]), lats = points.map((p) => p[1]);
  return { name: a.name.trim(), time: a.completionTime?.trim().length < 50 ? a.completionTime.trim() || undefined : undefined, // DOC cuts longer ones short
     link, paths, box: [Math.min(...lats) - 0.005, Math.max(...lats) + 0.005, Math.min(...lons) - 0.005, Math.max(...lons) + 0.005], huts: [], ends: [] };
}).filter(Boolean);

/** Metres from a place to the nearest part of a walk's line. */
function gap(p, paths) {
  const x = 111320 * Math.cos((p.lat * Math.PI) / 180), y = 111320;
  let best = Infinity;
  for (const path of paths) {
    const q = path.map(([lon, lat]) => [(lon - p.lon) * x, (lat - p.lat) * y]);
    for (let i = 0; i < q.length; i++) {
      const [ax, ay] = q[i], [bx, by] = q[i + 1] ?? q[i], dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
  }
  return best;
}
const passing = (p) => walks.filter(({ box: b }) => p.lat > b[0] && p.lat < b[1] && p.lon > b[2] && p.lon < b[3]).filter((w) => gap(p, w.paths) < NEAR);

const huts = read('src/data/huts.json'), listed = read('src/data/roadends.json'), places = [...huts, ...listed];
for (const { id } of REGIONS) {
  const net = buildNetwork(read(`public/range/${id}.json`));
  places.push(...roadPlaces(net, id, huts.filter((h) => h.region === id), places));
}
for (const h of huts) for (const w of passing(h)) w.huts.push(h.id);
for (const e of places.slice(huts.length)) for (const w of passing(e)) w.ends.push([+e.lat.toFixed(4), +e.lon.toFixed(4)]);
const kept = walks.filter((w) => w.huts.length || w.ends.length).sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(new URL('../src/data/walks.json', import.meta.url), `[\n${kept.map(({ paths, box, ...w }) => JSON.stringify(w)).join(',\n')}\n]\n`);
console.log(`${kept.length} walks, passing ${new Set(kept.flatMap((w) => w.huts)).size} huts and ${new Set(kept.flatMap((w) => w.ends.map(String))).size} road ends`);
