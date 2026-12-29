import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addUp, inOneLine, totalWords } from '../src/totals.js';
import { sheetText } from '../src/sheet.js';
import { cleanTrip, homeHtml } from '../src/home.js';
import { letter } from '../src/tell.js';
import { gpxText } from '../src/gpx.js';

const say = { metres: (n) => `${Math.round(n)} m`, hrs: (h) => `${h} h` };
const leg = (from, to, hours, km) => ({ from, to, hours, way: km ? { km, up: km * 100, down: km * 50 } : null });

test('legs add up, and the words say what they leave out', () => {
  const whole = totalWords(addUp([leg('A', 'B', 2, 3), leg('B', 'C', 4, 5.5)]), say);
  assert.equal(inOneLine(whole), '8.5 km, 850 m up, 425 m down, about 6 h walking');
  const part = totalWords(addUp([leg('A', 'B', 2, 3), leg('B', 'C', 4), leg('C', 'C', ''), leg('', 'D', '', 1), leg('D', '', '')]), say);
  assert.equal(part.way, '4.0 km, 400 m up, 200 m down');
  assert.equal(part.note, 'The distance and climb leave out B to C, as the map has no track there. The hours leave out the way to D.');
});
test('nothing is said about the distance until the tracks are here', () => {
  const t = addUp([leg('A', 'B', 2)]);
  assert.equal(inOneLine(totalWords(t, { ...say, loaded: false })), 'about 2 h walking');
  assert.equal(inOneLine(totalWords(addUp([]), say)), '');
});
test('the total is on the sheet, the page for home, its email and the watch file', () => {
  const total = { way: '8.5 km, 850 m up, 425 m down', time: 'about 6 h walking', note: '' }, line = inOneLine(total), day = { title: 'Day 1', way: 'A to B', facts: '3 km' };
  assert.match(sheetText({ name: 'T', dates: '', days: [day, day], total, plan: {} }), /^T\nWhole trip: 8\.5 km, 850 m up/);
  assert.doesNotMatch(sheetText({ name: 'T', dates: '', days: [day], total, plan: {} }), /Whole trip/);
  const trip = { name: 'T', start: '2026-12-26', due: '2026-12-27T18:00', alarm: '2026-12-27T21:00', days: [day, day], total: line };
  assert.ok(homeHtml(cleanTrip(trip)).includes(line));
  assert.doesNotMatch(homeHtml(cleanTrip({ ...trip, total: undefined })), /Whole trip/); // links made before totals
  assert.ok(letter(trip, 'x').body.includes(`Whole trip: ${line}\n`));
  assert.equal(gpxText({ name: 'T', total: line, course: { points: [[-41, 175]], stops: [] } }).split(line).length, 3);
});
