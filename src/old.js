// The years of the old maps that slide over the topo map. scripts/pack_old.py makes them.
export const YEARS = [
  [1939, 'Survey map, with few tracks. Blank where there was no map yet.'],
  [1969, 'One inch to the mile. Blank where there was no map yet.'],
  [1979, 'One inch to the mile, the last before metric. Blank where there was no map.'],
  [1999, 'The first 1:50,000 series.'],
];
/** The names of the packs that hold these areas' old maps. */
export const oldPacks = (areas, years = YEARS.map(([y]) => y)) => areas.flatMap((id) => years.map((y) => `old-${id}-${y}`));

// Where no pack holds an old map, it comes straight from MapsPast, whose owner agreed to it on 25 December 2026.
// He asked to be able to tell our requests apart. A page can't set its user agent, so the referrer names the site.
const MAPSPAST = 'https://object-storage.nz-por-1.catalystcloud.io/v1/AUTH_b1d1ad52024f4f1b909bfea0e41fbff8/mapspast/3857';
const SERIES = { 1939: ['nzms13-1939'], 1969: ['nzms1-1969', 'nzms1-1959'], 1979: ['nzms1-1979'], 1999: ['nzms260-1999'] }; // best first
const gone = new Set(); // tiles MapsPast doesn't have, so they are asked for once. Those it has are kept by src/seen.js
export async function oldTile(year, key, signal) {
  if (!navigator.onLine) throw new Error('Old maps here need a connection');
  for (const series of SERIES[year]) {
    if (gone.has(`${series}/${key}`)) continue;
    const r = await fetch(`${MAPSPAST}/${series}/${key}.png`, { signal, referrerPolicy: 'strict-origin-when-cross-origin' });
    if (r.ok) return r.blob();
    r.body?.cancel();
    if (r.status !== 404) throw new Error(`Old map ${key}: ${r.status}`);
    gone.add(`${series}/${key}`);
  }
  return null;
}
