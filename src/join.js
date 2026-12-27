// Tramps recorded a day at a time: finding the recordings that follow on from each other, joining them into one tramp, and taking them apart again.
import { distance } from './geo.js';

const NIGHT = 36 * 3600, HALF_DAY = 4 * 3600; // seconds
export const CLOSE = 1000; // metres: the next day starts where the last one ended, so it can be joined without asking
const REACH = 15000; // metres: further than this between two days is another tramp. A watch started late or a boat ride fits inside it
const LOOP = 500, AT_HUT = 1000; // metres

const first = (t) => t.points[0], last = (t) => t.points.at(-1);
const apart = (a, b) => distance(a[0], a[1], b[0], b[1]);
const loop = (t) => apart(first(t), last(t)) < LOOP;

/** Whether b carries on from a. sleeps: huts and campsites. Two walks that each end where they began, with nowhere to stay there, are walks from home or a car. */
export function follows(a, b, sleeps, reach = REACH) {
  const [end, start] = [last(a), first(b)];
  if (b.apart || end[3] == null || start[3] == null) return false;
  const wait = start[3] - end[3], m = apart(end, start);
  if (wait < 0 || wait >= NIGHT || m > (wait < HALF_DAY ? CLOSE : reach)) return false;
  return !(loop(a) && loop(b)) || sleeps.some((h) => Math.abs(h.lat - end[0]) < 0.02 && distance(h.lat, h.lon, end[0], end[1]) < AT_HUT);
}

/** The tramps that look like days of one trip, as lists in walking order, the latest trip first. */
export function trips(tramps, sleeps, reach) {
  const out = [];
  for (const t of tramps.filter((x) => first(x)[3] != null).sort((a, b) => first(a)[3] - first(b)[3])) {
    const run = out.at(-1);
    if (run && follows(run.at(-1), t, sleeps, reach)) run.push(t); else out.push([t]);
  }
  return out.filter((x) => x.length > 1).reverse();
}

const from = (t) => first(t)[3] ?? Date.parse(t.date || 0) / 1000, to = (t) => last(t)[3] ?? from(t);
/** Any tramps in the order they were walked. */
export const inOrder = (list) => [...list].sort((a, b) => from(a) - from(b));
/** The tramps that could be joined to this one by hand, the closest in time first. Two recordings of the same hours can't be. */
export function joinable(t, tramps) {
  const wait = (x) => Math.max(from(x) - to(t), from(t) - to(x));
  return tramps.filter((x) => x !== t && wait(x) >= 0).sort((a, b) => wait(a) - wait(b));
}

/** One name for several days: the words they all start with, without "day 1" and the like, or the first day's name. */
export function nameFor(names) {
  const words = names.map((n) => n.trim().split(/\s+/)), same = [];
  for (const [i, w] of words[0].entries()) { if (!words.every((x) => x[i]?.toLowerCase() === w.toLowerCase())) break; same.push(w); }
  const tidy = same.join(' ').replace(/[\s,:;(–-]*\b(day|part|stage|leg)?[\s,:;(–-]*$/i, '');
  return tidy.length > 3 ? tidy : names[0];
}

const blank = { words: '', cover: '', ends: true, notes: true, company: false, pics: {} };
/** The days' stories as one. Whatever any day keeps private stays private. */
function oneStory(days) {
  const all = days.map((d) => ({ ...blank, ...d.story }));
  if (!days.some((d) => d.story)) return null;
  return {
    words: all.map((s) => s.words.trim()).filter(Boolean).join('\n\n'), cover: all.find((s) => s.cover)?.cover ?? '',
    ends: all.some((s) => s.ends), notes: all.every((s) => s.notes), company: all.every((s) => s.company), pics: Object.assign({}, ...all.map((s) => s.pics)),
  };
}
const extras = (d) => ({ ...(d.story && { story: d.story }), ...(d.film && { film: d.film }), ...(d.apart && { apart: true }) });

/** Several tramps as one, with a new id. `parts` remembers each day, so that it can be undone. */
export function join(list, id) {
  const parts = list.flatMap((t) => t.parts ?? [{ name: t.name, n: t.points.length, ...extras(t) }]), story = oneStory(list);
  return {
    id, name: nameFor(list.map((t) => t.name)), region: list[0].region, date: list[0].date, points: list.flatMap((t) => t.points), parts,
    ...(story && { story }), ...(list.every((t) => t.film) && { film: list.flatMap((t) => t.film) }), ...(list[0].apart && { apart: true }),
  };
}

/** The days of a joined tramp as tramps of their own again, marked so that they are not put together a second time. */
export function split(t, { newId, dayOf, regionOf }) {
  let at = 0;
  const rewritten = t.story && JSON.stringify(t.story) !== JSON.stringify(oneStory(t.parts));
  return t.parts.map((p, i) => {
    const points = t.points.slice(at, at += p.n);
    return { id: newId(), name: p.name, region: regionOf(points) ?? t.region, date: dayOf(points[0][3]), points, ...extras(p), ...(rewritten && !i && { story: t.story }), ...(i && { apart: true }) };
  });
}

/** Where each day of a tramp starts: [{ i, date }]. dayOf(seconds) gives the date. */
export function daysOf(points, dayOf) {
  const out = [];
  let hour = null;
  points.forEach((p, i) => {
    const h = p[3] == null ? null : Math.floor(p[3] / 1800); // midnight always falls on a half hour, and asking for the date is slow
    if (h === null || h === hour) return;
    hour = h;
    const date = dayOf(p[3]);
    if (out.at(-1)?.date !== date) out.push({ i: out.length ? i : 0, date });
  });
  return out;
}
