// Flying a plan on the 3D map before it is walked: its legs as one line with the hours to each point, its days, and the places to stop at.
// It is worked out from the tracks on this device, so it works with no reception.
import { hutVisits } from './analyse.js';
import { distance } from './geo.js';

const STEP = 60; // metres: the most between two points, so that the line lies on the ground
const JOIN = 200; // metres: a hole in the line this small is only where a track stops short of a hut or road end
const ALIKE = 0.5; // km: a hut this near to where the plan stops at it is the same visit
export const NIGHT = 2.5, CARD = 4; // seconds the flight waits where a night is spent, and how long a hut's picture stays after it moves on

/**
 * legs are those of planLegs in src/main.js, with `hours` for each. A place that is not on the map is flown past in a straight line, as a gap.
 * Gives null if there is nothing to fly, or
 * points: [[lat, lon]], km: how far the flight has gone at each, walked: the same without the gaps, as the plan's own distance has it,
 * hours: walking time so far, gap: whether the piece that ends at a point has no track,
 * days: [{ day, i, end, from, to }] for each day that goes somewhere, from and to as they are written in the plan, and
 * stops: [{ place, i, km, night, nights }] in order. night is the first night there, from 1, or 0 for a place only passed.
 */
export function flightOver(legs, huts = []) {
  const points = [], km = [], walked = [], hours = [], gap = [], days = [], stops = [];
  const add = (p, blank, h) => {
    if (!points.length) { points.push([p[0], p[1]]); km.push(0); walked.push(0); hours.push(0); gap.push(false); return; }
    const a = points.at(-1), m = distance(a[0], a[1], p[0], p[1]);
    if (!m) { hours.push(hours.pop() + h); return; }
    const n = Math.max(1, Math.ceil(m / STEP)), from = [km.at(-1), walked.at(-1), hours.at(-1)];
    for (let k = 1; k <= n; k++) {
      points.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]);
      km.push(from[0] + m * k / n / 1000); walked.push(from[1] + (blank ? 0 : m * k / n / 1000)); hours.push(from[2] + h * k / n); gap.push(blank);
    }
  };
  /** A line walked in `h` hours, with the time shared out by distance. The way to where it starts is a gap unless it is short. */
  const follow = (line, h, blank) => {
    const a = points.at(-1);
    add(line[0], !!a && distance(a[0], a[1], line[0][0], line[0][1]) > JOIN, 0);
    const long = line.reduce((n, p, i) => n + (i ? distance(...line[i - 1].slice(0, 2), p[0], p[1]) : 0), 0);
    line.slice(1).forEach((p, i) => add(p, blank, long ? h * distance(line[i][0], line[i][1], p[0], p[1]) / long : 0));
  };
  for (const { day, leg, from, to, way, hours: h } of legs) {
    if (!to) { if (leg.to?.trim()) stops.push({ place: null, day }); continue; } // somewhere the map doesn't know, so nobody can say where that day ends
    const start = Math.max(0, points.length - 1), here = points.at(-1), before = from ? [from.lat, from.lon] : here;
    if (way) {
      const all = way.parts.reduce((n, p) => n + p.hours, 0), hrs = +h || way.hours;
      for (const p of way.parts) follow(p.points, all ? hrs * p.hours / all : hrs / way.parts.length, false);
      const base = walked[start] ?? 0, long = walked.at(-1) - base; // the plan's own distance is measured more finely than this line
      if (way.km && long) for (let i = start + 1; i < walked.length; i++) walked[i] = base + (walked[i] - base) * way.km / long;
    } else if (before && from !== to) follow([before, [to.lat, to.lon]], +h || 0, true);
    else if (!here) add([to.lat, to.lon], false, 0); // the start, or a rest before setting off
    if (points.length - 1 > start) {
      if (days.at(-1)?.day === day) Object.assign(days.at(-1), { end: points.length - 1, to: leg.to });
      else days.push({ day, i: start, end: points.length - 1, from: leg.from, to: leg.to });
    }
    stops.push({ place: to, i: points.length - 1, day });
  }
  if (points.length < 2) return null;

  // One entry for each time a place is come to, with the nights there.
  const out = [], last = stops.at(-1).day, first = legs.find((l) => l.from ?? l.to), origin = first.from ?? first.to;
  stops.forEach((s, n) => {
    if (!s.place) return;
    const night = s.day < last && stops[n + 1].day !== s.day, nights = night ? stops[n + 1].day - s.day : 0;
    const been = out.at(-1);
    if (been?.place === s.place && been.i === s.i) { been.night ||= night ? s.day + 1 : 0; been.nights += nights; }
    else out.push({ place: s.place, i: s.i, night: night ? s.day + 1 : 0, nights });
  });
  for (const v of hutVisits(points, huts)) {
    if (v.at > 0 && !(v.hut.id === origin.id && km[v.at] < ALIKE) && !out.some((s) => s.place.id === v.hut.id && Math.abs(km[s.i] - km[v.at]) < ALIKE)) out.push({ place: v.hut, i: v.at, night: 0, nights: 0 });
  }
  return { points, km, walked, hours, gap, days, stops: out.map((s) => ({ ...s, km: km[s.i] })).sort((a, b) => a.i - b.i) };
}

/** "Night 2 at Jumbo Hut", "Nights 1 and 2 at Powell Hut", or just the name of a place that is passed. */
export function stopWords({ place, night, nights }) {
  if (!night) return place.name;
  const end = night + nights - 1;
  return `${nights > 1 ? `Nights ${night} ${nights > 2 ? 'to' : 'and'} ${end}` : `Night ${night}`} at ${place.name}`;
}
/** Which stop the flight has come to at a distance along it, or -1. */
export const lastStop = (stops, km) => stops.findLastIndex((s) => s.km <= km + 1e-6);
