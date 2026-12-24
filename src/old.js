// The years of the old maps that slide over the topo map. scripts/pack_old.py makes them.
export const YEARS = [
  [1939, 'Survey map. Few tracks were drawn.'],
  [1969, 'One inch to the mile.'],
  [1979, 'One inch to the mile, the last before metric.'],
  [1999, 'The first 1:50,000 series.'],
];
/** The names of the packs that hold these areas' old maps. */
export const oldPacks = (areas, years = YEARS.map(([y]) => y)) => areas.flatMap((id) => years.map((y) => `old-${id}-${y}`));
