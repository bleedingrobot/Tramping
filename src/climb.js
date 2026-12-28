// How much a line goes up and down. Small bumps are left out, as heights along a line are never quite right,
// but the climb less the descent is always the height of the end less the height of the start.
export const JITTER = 10; // metres: a rise or fall smaller than this in the middle of a line is not counted. scripts/climbs.py does the same sums

/** Metres climbed and dropped by each point of a list of heights: { up: [], down: [] }. */
export function gains(h, jitter = JITTER) {
  const turns = [0], last = h.length - 1;
  let way = 0, low = 0, high = 0;
  for (let i = 1; i <= last; i++) {
    if (way >= 0 && h[i] > h[high]) high = i;
    if (way <= 0 && h[i] < h[low]) low = i;
    if (way === 0 && h[high] - h[low] >= jitter) { way = low < high ? 1 : -1; const at = Math.min(low, high); if (at) turns.push(at); if (way > 0) low = high; else high = low; }
    else if (way > 0 && h[high] - h[i] >= jitter) { turns.push(high); way = -1; low = i; }
    else if (way < 0 && h[i] - h[low] >= jitter) { turns.push(low); way = 1; high = i; }
  }
  const end = way > 0 ? high : way < 0 ? low : 0;
  if (end > turns.at(-1)) turns.push(end);
  if (last > turns.at(-1)) turns.push(last);
  const up = [0], down = [0];
  for (let t = 1; t < turns.length; t++) {
    const a = turns[t - 1], b = turns[t], rise = h[b] >= h[a], u = up[a], d = down[a];
    let far = 0;
    for (let i = a + 1; i <= b; i++) {
      far = i === b ? Math.abs(h[b] - h[a]) : Math.min(Math.abs(h[b] - h[a]), Math.max(far, rise ? h[i] - h[a] : h[a] - h[i]));
      up.push(rise ? u + far : u); down.push(rise ? d : d + far);
    }
  }
  return { up, down };
}
