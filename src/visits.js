// How many times each hut has been visited. The day it was bagged and any visits added by hand are in the record;
// the rest come from recorded tramps each time, so nothing has to be entered twice.
const GAP = 3; // days: dates this close together are one trip
const day = (d) => Date.parse(d) / 864e5;
/** Whether two dates are the same trip. */
export const sameTrip = (a, b) => Math.abs(day(a) - day(b)) <= GAP;

/** Dates put together into trips, oldest first: [[date, date], [date]]. */
export function tripsOf(dates) {
  const out = [];
  for (const d of [...new Set(dates)].filter(Boolean).sort()) {
    if (out.length && day(d) - day(out.at(-1).at(-1)) <= GAP) out.at(-1).push(d); else out.push([d]);
  }
  return out;
}

/**
 * Every visit to a hut, oldest first, with any that have no date at the top: { date, by, i }.
 * v is the hut's entry in the record. passed: the dates of recorded tramps that went past it.
 * by: 'bagged', 'hand' (with i, its place in v.again) or 'tramp'. A recorded trip that is already there by hand counts once.
 */
export function visitsTo(v, passed = []) {
  if (!v) return [];
  const mine = [{ date: v.date, by: 'bagged' }, ...(v.again ?? []).map((x, i) => ({ date: x.date, by: 'hand', i }))];
  const trips = tripsOf(passed).filter((t) => !mine.some((m) => m.date && t.some((d) => sameTrip(d, m.date))));
  if (!v.date) trips.shift(); // most likely the day it was bagged
  return [...mine, ...trips.map((t) => ({ date: t[0], by: 'tramp' }))].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
