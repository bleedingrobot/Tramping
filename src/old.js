import { decode } from './network.js';

// The years of the old maps that slide over the topo map. scripts/pack_old.py makes them.
export const YEARS = [
  [1939, 'Survey map, with few tracks.'],
  [1969, 'One inch to the mile.'],
  [1979, 'One inch to the mile, the last before metric.'],
  [1999, 'The first 1:50,000 series.'],
];
// Some places have no map from a year. They show the nearest other year that has one, and src/sweep.js draws a line round
// them and says which. 1949 is a series for filling 1939 only. scripts/fill_old.py has the same lists.
export const FROM = { 1939: [1949, 1969, 1979, 1999], 1969: [1979, 1999], 1979: [1999], 1999: [1979] };
/** The pack of tiles made up from more than one year. "nz" has the whole country from far out. */
export const fillPack = (id) => `old-${id}-fill`;
/** The names of the packs that hold these areas' old maps. */
export const oldPacks = (areas) => areas.flatMap((id) => [...YEARS.map(([y]) => `old-${id}-${y}`), fillPack(id)]);
/** Where to look for a tile, as [pack, key, year], best first: each year's tile made whole, then the year's own, then the next year's. */
export function oldPlaces(year, key, areas) {
  if (+key.split('/')[0] <= 8) return [[fillPack('nz'), `${year}/${key}`, year]];
  return [year, ...FROM[year].filter((y) => YEARS.some(([k]) => k === y))].flatMap((y) => areas.flatMap((id) => [[fillPack(id), `${y}/${key}`, y], [`old-${id}-${y}`, key, y]]));
}
/** Whether a pack is one of these areas' maps of a year, and not only what fills them. */
export const isYear = (id) => !id.endsWith('-fill');

// Where no pack holds an old map, it comes straight from MapsPast, whose owner agreed to it on 25 December 2026.
// He asked to be able to tell our requests apart. A page can't set its user agent, so the referrer names the site.
const MAPSPAST = 'https://object-storage.nz-por-1.catalystcloud.io/v1/AUTH_b1d1ad52024f4f1b909bfea0e41fbff8/mapspast/3857';
const SERIES = { 1939: ['nzms13-1939'], 1949: ['nzms15-1949'], 1969: ['nzms1-1969', 'nzms1-1959'], 1979: ['nzms1-1979'], 1999: ['nzms260-1999'] }; // best first
const gone = new Set(); // tiles MapsPast doesn't have, so they are asked for once. Those it has are kept by src/seen.js
const WHITE = 250; // the gaps between sheets are this light or lighter, and the maps' own paper never is, as in scripts/pack_old.py
/** Draws a scan under what is there, without the white between its sheets. Returns whether any gap is left. */
function lay(cx, scan) {
  const one = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
  one.drawImage(scan, 0, 0, 256, 256);
  const img = one.getImageData(0, 0, 256, 256), d = img.data;
  for (let i = 0; i < d.length; i += 4) if (d[i] >= WHITE && d[i + 1] >= WHITE && d[i + 2] >= WHITE) d[i + 3] = 0;
  one.putImageData(img, 0, 0);
  cx.globalCompositeOperation = 'destination-over';
  cx.drawImage(one.canvas, 0, 0);
  const now = cx.getImageData(0, 0, 256, 256).data;
  for (let i = 3; i < now.length; i += 4) if (now[i] < 128) return true;
  return false;
}
/** A year's tile, with its gaps filled from the other years, or null if none of them has it. */
export async function oldTile(year, key, signal) {
  if (!navigator.onLine) throw new Error('Old maps here need a connection');
  let cx = null;
  for (const series of [year, ...FROM[year]].flatMap((y) => SERIES[y])) {
    if (gone.has(`${series}/${key}`)) continue;
    const r = await fetch(`${MAPSPAST}/${series}/${key}.png`, { signal, referrerPolicy: 'strict-origin-when-cross-origin' });
    if (r.ok) {
      const scan = await createImageBitmap(await r.blob());
      cx ??= new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
      const gaps = lay(cx, scan);
      scan.close();
      if (gaps) continue;
      break;
    }
    r.body?.cancel();
    if (r.status !== 404) throw new Error(`Old map ${key}: ${r.status}`);
    gone.add(`${series}/${key}`);
  }
  return cx && cx.canvas.convertToBlob({ type: 'image/webp', quality: 0.8 });
}

// ---- Where a year is filled from another ---------------------------------
/** The filled parts of each year, out of src/data/old-gaps.json: { from, rings, box, at, km }. km is the room round its label. */
export const unpackGaps = (data) => Object.fromEntries(Object.entries(data).map(([year, parts]) => [year, parts.map(([from, lines, at, km]) => {
  const rings = lines.map(decode), lats = rings.flat().map((p) => p[0]), lons = rings.flat().map((p) => p[1]);
  return { from, rings, at, km, box: [Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons)] };
})]));
/** The year a place's map is really from. */
export function yearAt(parts, year, lat, lon) {
  for (const { from, rings, box: [s, w, n, e] } of parts) {
    if (lat < s || lat > n || lon < w || lon > e) continue;
    let inside = false;
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][0] > lat) !== (r[j][0] > lat) && lon < (r[j][1] - r[i][1]) * (lat - r[i][0]) / (r[j][0] - r[i][0]) + r[i][1]) inside = !inside;
    if (inside) return from;
  }
  return year;
}
/** What to say of a view, from the years its places are from. */
export function yearWords(year, seen) {
  const others = [...new Set(seen)].filter((y) => y !== year).sort();
  if (!others.length) return YEARS.find(([y]) => y === year)[1];
  if (others.length === 1 && !seen.includes(year)) return `There is no ${year} map of this part. It shows ${others[0]} instead.`;
  return `The outlined parts have no ${year} map. They show ${new Intl.ListFormat('en-NZ', { type: 'disjunction' }).format(others.map(String))} instead.`;
}
