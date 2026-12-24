// Where the camera flies on a tramp. It stands on the downhill side: behind the walker on a climb, out in front on the way down,
// so the mountains stay in the picture both ways. The whole flight is planned first, to turn slowly and keep hills out of the way.
const WAYS = 32, FULL = Math.PI * 2;
const LOW = 0.37, HIGH = 1.05; // how far above the horizontal the camera sits, in radians
const SLOW = 5; // how strongly turning is held back

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (list, reach) => list.map((_, i) => {
  let sum = 0, all = 0;
  for (let k = -reach; k <= reach; k++) {
    const w = reach + 1 - Math.abs(k);
    sum += list[Math.min(list.length - 1, Math.max(0, i + k))] * w;
    all += w;
  }
  return sum / all;
});

/**
 * at(km) gives the walker's place { x, y, z } and ground(x, z) the height of the land, all in metres.
 * Returns a function from 0 to 1 along the tramp to { turn, up, front }: the camera's bearing from the walker, its angle above them,
 * and 1 when it looks the way they walk down to -1 when it looks back at them.
 */
export function planFlight({ at, total, secs, far, ground }) {
  const n = Math.max(24, Math.min(200, Math.round(secs * 2))), dt = secs / n;
  const near = Math.min(0.8, total / 4), wide = Math.min(1.5, total / 4);
  const spots = Array.from({ length: n + 1 }, (_, i) => {
    const km = i / n * total, here = at(km);
    const a = at(Math.max(0, km - near)), b = at(Math.min(total, km + near)), c = at(Math.max(0, km - wide)), d = at(Math.min(total, km + wide));
    const long = Math.min(total, km + wide) - Math.max(0, km - wide);
    const climb = long > 0 ? (d.y - c.y) / (long * 1000) : 0;
    const behind = Math.hypot(b.x - a.x, b.z - a.z) > 40 ? Math.atan2(a.x - b.x, a.z - b.z) : null;
    // From 1, well behind the walker, to -1, well in front. On the flat it stays behind.
    const side = Math.max(-1, Math.min(1, climb * 9 + 0.45));
    const ways = Array.from({ length: WAYS }, (_, w) => {
      const turn = w / WAYS * FULL, sx = Math.sin(turn), sz = Math.cos(turn);
      let up = LOW;
      for (let r = 200; r <= far; r += r < 1200 ? 125 : 300) up = Math.max(up, Math.atan2(ground(here.x + sx * r, here.z + sz * r) + 70 - here.y, r));
      const hidden = up - LOW, over = Math.max(0, up - HIGH);
      return { up: Math.min(HIGH, up), cost: hidden * 2.2 + over * 8 + (behind === null ? 0 : (1 - side * Math.cos(turn - behind)) * 0.8) };
    });
    return { behind, ways };
  });

  // The cheapest way through: each step weighs the view against how far the camera has to turn for it.
  const turnCost = Array.from({ length: WAYS }, (_, k) => SLOW * (wrap(k / WAYS * FULL) / dt) ** 2 * dt);
  let costs = spots[0].ways.map((w) => w.cost * dt);
  const from = [];
  for (let i = 1; i <= n; i++) {
    const back = [];
    costs = spots[i].ways.map((way, w) => {
      let best = Infinity;
      for (let v = 0; v < WAYS; v++) {
        const c = costs[v] + turnCost[(w - v + WAYS) % WAYS];
        if (c < best) { best = c; back[w] = v; }
      }
      return best + way.cost * dt;
    });
    from.push(back);
  }
  const picks = [costs.indexOf(Math.min(...costs))];
  for (let i = n - 1; i >= 0; i--) picks.unshift(from[i][picks[0]]);

  const turns = [];
  picks.forEach((w, i) => { const t = w / WAYS * FULL; turns.push(i ? turns[i - 1] + wrap(t - turns[i - 1]) : t); });
  const reach = Math.max(2, Math.round(2.5 / dt));
  const turn = smooth(turns, reach), up = smooth(picks.map((w, i) => spots[i].ways[w].up), reach);
  let last = turn[0];
  const front = smooth(spots.map((s, i) => { if (s.behind !== null) last = s.behind; return Math.cos(turn[i] - last); }), reach);
  return (f) => {
    const p = Math.min(1, Math.max(0, f)) * n, i = Math.min(n - 1, Math.floor(p)), k = p - i, mix = (l) => l[i] + (l[i + 1] - l[i]) * k;
    return { turn: mix(turn), up: mix(up), front: mix(front) };
  };
}
