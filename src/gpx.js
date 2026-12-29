// A plan as a GPX file, for a watch or another map app. Garmin Connect turns the track into a course.
import { distance } from './geo.js';

const JUMP = 300; // metres: legs that start further than this from where the last one ended have a hole between them
const STEP = 100; // metres between points at most, so the climb between two far points is not lost

/**
 * One line along a list of legs, { from, to, way, leg }, where from and to are places or null when the name is not on the map.
 * `straight` lists the stretches with no mapped track, where the line only joins two places. `unknown` lists stops left out,
 * and `blank` the known stops that have no start or finish filled in beside them.
 */
export function courseOf(legs, isHut = () => false) {
  const points = [], stops = new Map(), straight = [], unknown = new Set(), blank = [];
  let last = null, unofficial = false, km = 0;
  const add = (p) => {
    const q = points.at(-1), d = q ? distance(q[0], q[1], p[0], p[1]) : 0;
    if (q && d < 0.5) return;
    for (let i = 1, n = Math.ceil(d / STEP); i < n; i++) points.push([q[0] + (p[0] - q[0]) * i / n, q[1] + (p[1] - q[1]) * i / n]);
    points.push([p[0], p[1]]);
    km += d / 1000;
  };
  // A stop is marked where the line passes it, as Garmin only keeps the ones that are on the course.
  const mark = (place) => { if (!stops.has(place.id)) stops.set(place.id, { name: place.name, hut: isHut(place), camp: !!place.camp, at: points.at(-1) }); };
  for (const { from, to, way, leg } of legs) {
    for (const [place, name] of [[from, leg.from], [to, leg.to]]) if (!place && name?.trim()) unknown.add(name.trim());
    if (from && !leg.to?.trim()) blank.push(`after ${from.name}`);
    if (to && !leg.from?.trim()) blank.push(`before ${to.name}`);
    if (!from || !to || from === to) continue;
    const line = way ? way.parts.flatMap((x) => x.points) : [[from.lat, from.lon], [to.lat, to.lon]], end = points.at(-1);
    if (end && distance(end[0], end[1], line[0][0], line[0][1]) > JUMP) straight.push([last.name, from.name]);
    if (!way) straight.push([from.name, to.name]);
    unofficial ||= !!way?.unofficialKm;
    add(line[0]); mark(from);
    line.slice(1).forEach(add); mark(to);
    last = to;
  }
  return { points, stops: [...stops.values()], straight, unknown: [...unknown], blank, unofficial, km };
}

// The characters after the first five are ones XML does not allow at all.
const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');

/** The file's text. total: the distance, climb and hours in words. `height(lat, lon)` gives metres or null. Heights go in for the whole line or not at all, as a missing one reads as sea level. */
export function gpxText({ name, course, total = '', height = () => null }) {
  const tall = course.points.map((p) => height(p[0], p[1])), known = tall.every((h) => h != null);
  const at = (p) => `lat="${p[0].toFixed(5)}" lon="${p[1].toFixed(5)}"`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Hut tracker" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
<metadata><name>${xml(name)}</name><desc>${xml(`${total ? `${total.replace(/\.$/, '')}. ` : ''}Tracks: LINZ, CC BY 4.0${course.unofficial ? ', and © OpenStreetMap contributors, ODbL' : ''}. A plan, not a recording. Not for navigation on its own.`)}</desc></metadata>
${course.stops.map((s) => `<wpt ${at(s.at)}><name>${xml(s.name)}</name><sym>${s.hut ? 'Lodge' : s.camp ? 'Campground' : 'Trail Head'}</sym></wpt>\n`).join('')}<trk><name>${xml(name)}</name>${total ? `<desc>${xml(total)}</desc>` : ''}<type>hiking</type><trkseg>
${course.points.map((p, i) => `<trkpt ${at(p)}>${known ? `<ele>${Math.round(tall[i])}</ele>` : ''}</trkpt>`).join('\n')}
</trkseg></trk>
</gpx>
`;
}
