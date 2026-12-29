// Times from a guide, for the stretches where the sum of distance and climb comes out well short of them: rough, overgrown or steep ground
// that the maps can't show. A plan that uses such a stretch, or part of it, takes the guide's time for it, in the direction walked.
import { findWay } from './network.js';
import times from './data/guidetimes.json' with { type: 'json' };

const SHORT = 0.85; // of the guide's time: anything nearer than this is left alone
const REACH = 150; // metres from a place in the list to its track

const listed = (region) => times.flatMap((t, i) => (t.region === region ? [{ ...t, ends: ['from', 'to'].map((k) => (typeof t[k] === 'string' ? t[k] : `time-${i}/${k}`)) }] : []));
/** The ends of the timed stretches that are not huts or road ends, for joinCamps and joinRoutes to put on the network. */
export const timeEnds = (region) => listed(region).flatMap((t) => ['from', 'to'].flatMap((k, i) => (typeof t[k] === 'string' ? [] : [{ id: t.ends[i], lat: t[k][0], lon: t[k][1], reach: REACH }])));

/** Which part of a whole track a step is, as fractions of it. */
const part = (e) => (e.cut ? { of: e.cut.of, from: e.cut.from, to: e.cut.to } : { of: e, from: 0, to: 1 });
/** Gives the network the guide's times. Call it after joinCamps and joinRoutes, and again whenever they are. */
export function useTimes(net, region) {
  const steps = [...net.steps.values(), ...net.beside.values()].flat();
  for (const s of steps) if (s.sum) { Object.assign(s, s.sum); delete s.sum; delete s.timed; } // as it was, so that it can be done again
  for (const t of listed(region)) for (const [hours, a, b] of [[t.there, ...t.ends], [t.back, ...[...t.ends].reverse()]]) {
    const way = hours && findWay(net, a, b);
    if (!way || way.hours >= hours * SHORT) continue;
    const longer = hours / way.hours - 1, on = way.parts.map((p) => ({ ...part(p.edge), back: p.turned }));
    for (const s of steps) {
      const { of, from, to } = part(s.e), shared = on.reduce((n, o) => (o.of === of && o.back === s.back && to > from ? n + Math.max(0, Math.min(to, o.to) - Math.max(from, o.from)) / (to - from) : n), 0);
      if (shared < 0.01) continue;
      s.sum ??= { hours: s.hours, cost: s.cost };
      const extra = s.hours * Math.min(1, shared) * longer;
      s.cost ??= s.hours; // the way chosen stays the same, or a plan would swap to a line drawn beside the slow track, which is just as slow
      s.hours += extra;
      s.timed = { ...s.timed, [t.no]: (s.timed?.[t.no] ?? 0) + extra };
    }
  }
}
const NAMED = new Map(times.filter((t) => t.by).map((t) => [t.no, t.by])); // times that are not from Tararua Footprints say where they come from
/** Where some of a way's hours come from, in words, or '': sections of Tararua Footprints, or what the list says. */
export function timedBy(way) {
  const nos = (way?.timed ?? []).filter((no) => !NAMED.has(no)), named = (way?.timed ?? []).filter((no) => NAMED.has(no)).map((no) => NAMED.get(no));
  return [...(nos.length ? [`Tararua Footprints (${nos.length > 1 ? 'sections' : 'section'} ${nos.join(', ').replace(/, ([^,]*)$/, ' and $1')})`] : []), ...named].join(', and ');
}
