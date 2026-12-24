// Finds the tramps that bag the most new huts for the walking involved.
import { isFormed, isUnofficial } from './network.js';

/** Quickest times from one node to every other, no further than `limit` hours. */
export function reach(net, start, limit) {
  const best = new Map([[start, { cost: 0 }]]), open = new Set([start]);
  while (open.size) {
    let at = null;
    for (const n of open) if (at === null || best.get(n).cost < best.get(at).cost) at = n;
    open.delete(at);
    for (const step of net.steps.get(at) ?? []) {
      const cost = best.get(at).cost + step.hours;
      if (cost <= limit && cost < (best.get(step.to)?.cost ?? Infinity)) { best.set(step.to, { cost, from: at, step }); open.add(step.to); }
    }
  }
  return best;
}

/**
 * Every round trip worth doing from a road end with `nights` nights in huts and no day over `dayHours`,
 * or under an hour on the way to a bed. Trips that bag the same new huts count once, at their quickest.
 * Returns [{start, road, days: [{from, to, hours, passes}], huts, hours, km, up, routeKm, unofficialKm}], where huts are the new ones.
 * Stops are hut ids, or null for the road end. pace stretches or shortens the guide hours.
 */
export function allTrips(net, { huts, isBagged, nights = 1, dayHours = 7, pace = 1 }) {
  const limit = dayHours / pace;
  const hutAt = new Map();
  for (const h of huts) { const n = net.places[h.id]; if (n !== undefined) hutAt.set(n, h.id); }
  const from = new Map();
  const legs = (node) => {
    if (from.has(node)) return from.get(node);
    const best = reach(net, node, limit), out = new Map();
    for (const [n, b] of best) {
      if (n === node || !(hutAt.has(n) || net.roads[n] !== undefined)) continue;
      const passes = [];
      let km = 0, up = 0, routeKm = 0, unofficialKm = 0, top = null;
      for (let k = n; k !== node; k = best.get(k).from) {
        const { step } = best.get(k);
        if (hutAt.has(k)) passes.unshift(hutAt.get(k));
        km += step.e.km; up += step.up; if (!isFormed(step.e.kind)) routeKm += step.e.km;
        if (isUnofficial(step.e.kind)) unofficialKm += step.e.km;
        if (step.e.top && (!top || step.e.top[2] > top[2])) top = step.e.top;
      }
      out.set(n, { hours: b.cost * pace, passes, km, up, routeKm, unofficialKm, top });
    }
    from.set(node, out);
    return out;
  };

  const found = new Map(); // the same huts from different road ends count once, at their quickest
  const walk = (start, at, stops, sum) => {
    if (stops.length === nights) {
      const home = nights ? legs(at).get(start) : null;
      if (!home) return;
      finish(start, [...stops, { ...home, node: start }], sum + home.hours);
      return;
    }
    for (const [n, leg] of legs(at)) {
      if (!hutAt.has(n) || leg.hours < 1 || stops.some((s) => s.node === n)) continue;
      walk(start, n, [...stops, { ...leg, node: n }], sum + leg.hours);
    }
  };
  const finish = (start, days, hours) => {
    const seen = new Set(days.flatMap((d) => d.passes)), fresh = [...seen].filter((id) => !isBagged(id));
    if (!fresh.length) return;
    const key = fresh.sort().join('|');
    if (found.has(key) && found.get(key).hours <= hours) return;
    const total = (k) => days.reduce((s, d) => s + d[k], 0);
    found.set(key, {
      start, road: net.roads[start], huts: fresh, hours, km: total('km'), up: total('up'), routeKm: total('routeKm'), unofficialKm: total('unofficialKm'),
      days: days.map((d, i) => ({ from: i ? hutAt.get(days[i - 1].node) : null, to: hutAt.get(d.node) ?? null, hours: d.hours, passes: d.passes, top: d.top })),
    });
  };
  for (const start of Object.keys(net.roads).map(Number)) {
    if (nights) walk(start, start, [], 0);
    else for (const [n, out] of legs(start)) { // a day trip is out to a hut and back
      const back = hutAt.has(n) && legs(n).get(start);
      if (back && out.hours + back.hours <= dayHours) finish(start, [{ ...out, node: n, hours: out.hours + back.hours, km: out.km + back.km, up: out.up + back.up, routeKm: out.routeKm + back.routeKm, unofficialKm: out.unofficialKm + back.unofficialKm }], out.hours + back.hours);
    }
  }
  return [...found.values()];
}

/** How much a trip is worth: new huts matter most, for the walking they take. */
export const worth = (t) => t.huts.length / (t.hours + 3);
/** The best `count` of those trips, best first and without near-repeats. */
export function suggestTrips(net, { count = 5, ...options }) {
  const ranked = allTrips(net, options).sort((a, b) => worth(b) - worth(a));
  const picked = [];
  for (const t of ranked) {
    if (picked.some((p) => t.huts.filter((h) => p.huts.includes(h)).length > t.huts.length / 2)) continue;
    picked.push(t);
    if (picked.length === count) break;
  }
  return picked;
}

/** The highest place on each day of a trip: on the track, or the hut it ends at. */
export const dayTops = (t, hutOf) => t.days.map((d) => {
  const h = d.to && hutOf(d.to), top = d.top && { lat: d.top[0], lon: d.top[1], alt: d.top[2] };
  return h && !(top?.alt >= h.alt) ? { lat: h.lat, lon: h.lon, alt: h.alt } : top;
});
