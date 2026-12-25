// Which recorded tramps a tap on either map means.
import { against } from './pins.js';

const FINGER = 14, TIE = 8; // pixels: how far from a line a finger may land, and how much further off another line can be and still be meant
const STRAY = 100; // metres a recording may be from the mapped track that was coloured in for it, with some to spare

/** Pixels from a point to a line. pts: [{ x, y }], where null is a break in the line. */
export function pixelsTo(pts, x, y) {
  let best = Infinity;
  pts.forEach((b, i) => {
    if (!b) return;
    const a = pts[i - 1] ?? b, dx = b.x - a.x, dy = b.y - a.y, f = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(a.x + dx * f - x, a.y + dy * f - y));
  });
  return best;
}

/**
 * The tramps under a finger, the latest first. More than one means they shared the track there.
 * tap: { lat, lon, reach, gap }, where reach is how many metres wide of it a finger may be, and gap gives the pixels from the finger to a line.
 * walked: the coloured pieces of the mapped tracks, which can be a little way from the recording that coloured them.
 */
export function trampsAt(tramps, { lat, lon, reach, gap }, walked = []) {
  const near = tramps.map((t) => ({ t, px: gap(t.points) })).filter((x) => x.px <= FINGER), least = Math.min(...near.map((x) => x.px));
  let found = near.filter((x) => x.px <= least + TIE).map((x) => x.t);
  if (!found.length && walked.some((piece) => gap(piece) <= FINGER)) found = tramps.filter((t) => against(t.points, lat, lon).m <= STRAY + reach);
  return found.sort((a, b) => b.date.localeCompare(a.date));
}
