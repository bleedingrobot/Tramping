// Which areas of the country this device keeps for use without reception. The four home ranges, until someone changes it.
import { MAPS, REGIONS } from './geo.js';
import { oldPacks } from './old.js';

export const HOME = ['tararua', 'aorangi', 'ruahine', 'taranaki'];
const KEY = 'areas';
let kept = new Set(HOME);
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (Array.isArray(saved)) kept = new Set(saved.filter((id) => MAPS.some((r) => r.id === id)));
} catch { /* storage blocked, or no localStorage as in the tests */ }

export const isKept = (id) => kept.has(id);
/** The ids of the kept areas, in the order the site lists them. */
export const keptAreas = () => REGIONS.filter((r) => kept.has(r.id)).map((r) => r.id);
let withOld = true;
/** Whether the old maps of the kept areas are kept too. */
export const keepOld = (on) => { withOld = on; };
/** The same, with the sheets between the hut areas. */
export const keptSheets = () => MAPS.filter((r) => kept.has(r.id)).map((r) => r.id);
/** The pack of closer tiles that an area's own leaves out. */
export const closer = (id) => `more-${id}`;
/** The packs that make up today's topo map of an area. */
export const packsOf = (id) => [id, closer(id)];
/** The topo packs to keep: all of those, and the map of the rest of the country (28 MB), so that scrolling away from them never meets a blank. Old maps come last. */
export const keptMaps = () => { const ids = keptSheets(); return ids.length ? [...ids, 'nz', 'nz-between', ...ids.map(closer), ...(withOld ? oldPacks(ids) : [])] : []; };
export function keepAreas(ids, on) {
  for (const id of ids) if (on) kept.add(id); else kept.delete(id);
  try { localStorage.setItem(KEY, JSON.stringify([...kept])); } catch { /* storage blocked */ }
}

/** The area a painting, 3D map, track or access land file belongs to, or null if it is for the whole site. */
export function areaOf(path) {
  const m = /^\/terrain\/([^/]+)-(?:height|dawn|swiss|slope|plain)2?\.\w+$/.exec(path) ?? /^\/art\/(?:huts|night|snow)\/([^/]+)\//.exec(path)
    ?? /^\/art\/posters\/([^/]+)\.\w+$/.exec(path) ?? /^\/(?:range|land|names)\/([^/]+)\.json$/.exec(path);
  return m?.[1] ?? null;
}
