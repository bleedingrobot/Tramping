// The distance, climb, descent and hours of a day or a whole plan, in the words used on its page and on everything made from it.

/**
 * Adds up legs, { from, to, hours, way }: the names typed in, the hours filled in, and the way on the map or null.
 * `out` lists the stretches the map has no track for, so nothing of them is in the distance or climb. `untimed` lists those with no hours.
 */
export function addUp(legs) {
  const t = { km: 0, up: 0, down: 0, hours: 0, ways: 0, out: [], untimed: [] };
  for (const { from, to, hours, way } of legs) {
    const a = from?.trim(), b = to?.trim(), name = a ? `${a} to ${b}` : `the way to ${b}`;
    t.hours += +hours || 0;
    if (!b || (a === b && !way)) continue; // not finished yet, or a day at the same hut
    if (way) { t.km += way.km; t.up += way.up; t.down += way.down; t.ways++; } else t.out.push(name);
    if (!+hours) t.untimed.push(name);
  }
  return t;
}
const some = (list) => (list.length > 3 ? `${list.length} parts of the way` : [list.slice(0, -1).join(', '), list.at(-1)].filter(Boolean).join(' and '));
/**
 * { way, time, note }: "12.3 km, 900 m up, 850 m down", "about 6 h walking", and what the figures leave out. Any of them may be ''.
 * loaded: whether the tracks are here. Until they are, nothing can be said about the distance.
 */
export function totalWords(t, { metres, hrs, loaded = true }) {
  return {
    way: t.ways ? `${t.km.toFixed(1)} km, ${metres(t.up)} up, ${metres(t.down)} down` : '',
    time: t.hours ? `about ${hrs(t.hours)} walking` : '',
    note: [loaded && t.ways && t.out.length && `The distance and climb leave out ${some(t.out)}, as the map has no track there.`,
      t.hours && t.untimed.length && `The hours leave out ${some(t.untimed)}.`].filter(Boolean).join(' '),
  };
}
/** All of it as one piece of text. */
export const inOneLine = ({ way, time, note }) => [[way, time].filter(Boolean).join(', '), note].filter(Boolean).join('. ');
