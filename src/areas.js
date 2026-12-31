// Which areas of the country this device keeps for use without reception. The four home ranges, until someone changes it.
import { MAPS, REGIONS } from './geo.js';
import { fillPack, oldPacks } from './old.js';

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
let withOld = true, everyOld = false;
try { everyOld = localStorage.getItem('oldmaps') === 'all'; } catch { /* storage blocked */ }
/** Whether the old maps of the home areas are kept with them. */
export const keepOld = (on) => { withOld = on; };
/** Whether this device keeps the old maps of the whole country, which someone has to ask for. */
export const keepsEveryOld = () => everyOld;
export function keepEveryOld(on) {
  everyOld = on;
  try { if (on) localStorage.setItem('oldmaps', 'all'); else localStorage.removeItem('oldmaps'); } catch { /* storage blocked */ }
}
/** The same, with the sheets between the hut areas. */
export const keptSheets = () => MAPS.filter((r) => kept.has(r.id)).map((r) => r.id);
/** The pack of closer tiles that an area's own leaves out. */
export const closer = (id) => `more-${id}`;
/** The packs that make up today's topo map of an area. */
export const packsOf = (id) => [id, closer(id)];
/** The topo packs to keep: all of those, and the map of the rest of the country (28 MB), so that scrolling away from them never meets a blank. The old maps of the home areas come last, after the whole country's from far out. */
export const keptMaps = () => { const ids = keptSheets(); return ids.length ? [...ids, 'nz', 'nz-between', ...ids.map(closer), ...(withOld ? [fillPack('nz'), ...oldPacks(ids.filter((id) => HOME.includes(id)))] : [])] : []; };
/** The old maps of the whole country. The packs share out the tiles where areas overlap, so only all of them together leave no holes. */
export const oldMaps = () => [fillPack('nz'), ...oldPacks(MAPS.map((r) => r.id))];
/** Every pack this device is to hold, in the order to save them: the old maps of the whole country come after all of today's. */
export const allMaps = () => [...new Set([...keptMaps(), ...(withOld && everyOld ? oldMaps() : [])])];
/** Every pack there is, old and new: the whole country. */
export const everyMap = () => ['nz', 'nz-between', ...MAPS.flatMap((r) => packsOf(r.id)), ...oldMaps()];
/** Whether this device is to hold all of it. */
export const keepsAll = () => withOld && everyOld && MAPS.every((r) => kept.has(r.id));
export function keepAreas(ids, on) {
  for (const id of ids) if (on) kept.add(id); else kept.delete(id);
  try { localStorage.setItem(KEY, JSON.stringify([...kept])); } catch { /* storage blocked */ }
}

/** The area a painting, 3D map, track, access land, rock, steepness or phone signal file belongs to, or null if it is for the whole site. */
export function areaOf(path) {
  const m = /^\/terrain\/([^/]+)-(?:height|dawn|swiss|slope|plain)2?\.\w+$/.exec(path) ?? /^\/art\/(?:huts|night|snow|research|then)\/([^/]+)\//.exec(path)
    ?? /^\/art\/posters\/([^/]+)\.\w+$/.exec(path) ?? /^\/(?:range|land|hunt|rock|names|signal|footprints)\/([^/]+)\.json$/.exec(path) ?? /^\/ice\/(?!nz\.)([^/]+)\.png$/.exec(path) ?? /^\/steep\/(?!nz_)([^/_]+)(?:_\d+\.webp|\.json)$/.exec(path);
  return m?.[1] ?? null;
}
