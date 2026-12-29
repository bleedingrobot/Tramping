// Whether a day of a plan would finish after dark. A plan's hours leave out stops, so a day that ends close to sunset is told too.
import { daylight } from './look/sun.js';

const START = 8, CLOSE = 1; // hours: when a day is taken to begin, as on the Today page and for tides, and how near sunset is close
const MIDWINTER = '2027-06-21';
export function clock(h) {
  const m = Math.round(h * 12) * 5 % 1440, hour = Math.floor(m / 60);
  return `${hour % 12 || 12}:${String(m % 60).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
}
/** A warning in plain words, or ''. With no date it goes by the shortest day of the year. */
export function duskNote(hours, date, spot) {
  if (!hours || !spot) return '';
  const { set } = daylight(date || MIDWINTER, spot.lat, spot.lon), end = START + hours;
  if (!date) return end > set ? 'In midwinter this day would finish after dark, even with no stops.' : '';
  if (end <= set - CLOSE) return '';
  return `${end > set ? 'This day finishes after dark.' : 'This day finishes close to dark.'} Leaving at 8:00 am with no stops, you get in about ${clock(end)}${end >= 24 ? ' the next day' : ''}. Sunset is ${clock(set)}.`;
}
