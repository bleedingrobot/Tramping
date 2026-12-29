// "Someone at home": what one chosen person sees about a trip. Used by the shared page and by its preview, so they always match.
// Everything here may have come from a link, so all of it is escaped or turned into a number before it is shown.
import huts from './data/huts.json' with { type: 'json' };
import { REGIONS } from './geo.js';
import { esc } from './look/stamps.js';

const TZ = 'Pacific/Auckland';
/** The time in New Zealand as 2026-12-27T18:00, the form trip times are kept in, so they compare as text wherever the reader is. */
export const nzTime = (ms = Date.now()) => new Date(ms).toLocaleString('sv-SE', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' }).replace(' ', 'T');
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/, DAY = /^\d{4}-\d\d-\d\d$/;
const date = (d, opt = { weekday: 'long', day: 'numeric', month: 'long' }) => (DAY.test(d) ? new Date(`${d}T12:00`).toLocaleDateString('en-NZ', opt) : '');
/** "Sunday, 27 December at 6 pm" */
export function tellTime(t) {
  if (!TIME.test(t ?? '')) return '';
  const h = +t.slice(11, 13), m = t.slice(14);
  return `${date(t.slice(0, 10))} at ${h % 12 || 12}${m === '00' ? '' : `:${m}`} ${h < 12 ? 'am' : 'pm'}`;
}
export const addDay = (d, n) => { const x = new Date(`${d}T12:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
/** The times offered for a trip that has none set: due out at 6 pm on the last day, and worry at 9 pm. */
export function usualTimes(plan) {
  if (!plan.start) return { due: '', alarm: '' };
  const last = addDay(plan.start, plan.days.length - 1), due = plan.due || `${last}T18:00`;
  return { due, alarm: plan.alarm || (plan.due ? `${due.slice(0, 11)}23:00` : `${last}T21:00`) };
}
/** Gives a plan another first day. Times already set move with it, and the usual ones fill in where there are none that fit. */
export function moveStart(plan, start) {
  const from = plan.start, day = (x) => Date.parse(`${x}T00:00Z`), by = Math.round((day(start) - day(from)) / 864e5);
  plan.start = start;
  if (!DAY.test(start) || start < '2000') return; // the year is still being typed
  if (DAY.test(from) && from >= '2000') for (const k of ['due', 'alarm']) if (TIME.test(plan[k] ?? '')) plan[k] = addDay(plan[k].slice(0, 10), by) + plan[k].slice(10);
  if (!plan.due || !plan.alarm || plan.due.slice(0, 10) < addDay(start, plan.days.length - 1) || plan.alarm <= plan.due) Object.assign(plan, usualTimes({ start, days: plan.days }));
}
/** Three weeks past the time to worry: a link must never run out while someone may still be needing it. */
export const tripEnds = (alarm) => Date.parse(`${alarm}:00+12:00`) + 21 * 864e5;

/** Where the trip is up to: before | out | late | alarm | safe. */
export function stageOf(data, outAt, now = nzTime()) {
  if (outAt) return 'safe';
  if (now.slice(0, 10) < data.start) return 'before';
  return now <= data.due ? 'out' : now <= data.alarm ? 'late' : 'alarm';
}
function banner(data, outAt, now) {
  const s = stageOf(data, outAt, now), i = Math.round((Date.parse(`${now.slice(0, 10)}T00:00Z`) - Date.parse(`${data.start}T00:00Z`)) / 864e5), d = data.days[i];
  const [title, text] = {
    before: [`Leaves ${date(data.start)}`, `Due out by ${tellTime(data.due)}.`],
    out: [d ? `Day ${i + 1} of ${data.days.length}` : now.slice(0, 10) === data.due.slice(0, 10) ? 'Due out today' : 'On the way out', `${d?.hut ? `Tonight: ${d.hut.name}. ` : ''}Due out by ${tellTime(data.due)}.`],
    late: ['Due out, no word yet', `They were due by ${tellTime(data.due)}. Being slow is common, and there may be no reception. Try ringing them. If there is still no word by ${tellTime(data.alarm)}, call 111.`],
    alarm: ['Overdue: call 111', `There was to be word by ${tellTime(data.alarm)}. Ring them once more in case they are out and forgot to say. If there is no answer, call 111, ask for the Police, say a tramping party is overdue and read them this page.`],
    safe: ['Out safe', `They said so on ${tellTime(nzTime(outAt))}.`],
  }[s];
  return `<div class="hp-now ${s}" role="status"><b>${esc(title)}</b><p>${esc(text)}</p></div>`;
}
const picture = (id) => { const h = huts.find((x) => x.id === id); return h && h.art !== false ? `<img src="${import.meta.env?.BASE_URL ?? '/'}art/huts/${esc(h.id)}.webp" alt="" loading="lazy">` : '<i></i>'; };
const CAR = '<svg viewBox="0 0 104 104" aria-hidden="true"><path d="M49 56h6v34h-6z" fill="#6b5138"/><rect x="32" y="18" width="40" height="40" rx="4" fill="#14281f"/><path d="M46 49V27h8a7 7 0 0 1 0 14h-8" fill="none" stroke="#f3e6c4" stroke-width="5"/></svg>';
const CREDIT = 'Not for navigation. Tracks: LINZ, CC BY 4.0. Huts: Department of Conservation, CC BY 4.0. Terrain: Mapzen, LINZ.';

export function homeHtml(data, { outAt = null, changed = 0, now = nzTime() } = {}) {
  const row = (t, v) => (v ? `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>` : ''), area = REGIONS.find((r) => r.id === data.region)?.long ?? '';
  const last = data.days.length - 1;
  return `<article class="hp"><header><h1>${esc(data.name || 'Tramping trip')}</h1><p>${esc([area, last ? `${date(data.start, { day: 'numeric', month: 'long' })} to ${date(addDay(data.start, last), { day: 'numeric', month: 'long', year: 'numeric' })}` : date(data.start)].filter(Boolean).join(', '))}</p></header>
    ${banner(data, outAt, now)}
    <canvas data-way width="1200" height="900" role="img" aria-label="Map of the way"></canvas>
    ${last && data.total ? `<p class="hp-total"><b>Whole trip</b> ${esc(data.total)}</p>` : ''}
    <ol class="hp-days">${data.days.map((d, i) => `<li${!outAt && addDay(data.start, i) === now.slice(0, 10) ? ' class="today"' : ''}>${d.hut ? picture(d.hut.id) : i === last ? CAR : '<i></i>'}<div><small>${esc(date(addDay(data.start, i)))}</small><b>${esc(d.way)}</b>
      ${d.facts ? `<p>${esc(d.facts)}</p>` : ''}<p>${d.hut ? `Night at ${esc(d.hut.name)}, ${Math.round(+d.hut.alt)} m` : i === last ? `<strong>Due out by ${esc(tellTime(data.due))}</strong>` : ''}</p></div></li>`).join('')}</ol>
    ${outAt ? '' : `<section class="hp-late"><h2>If you have not heard from them</h2><ol><li>From <b>${esc(tellTime(data.due))}</b>, try ringing them.</li><li>At <b>${esc(tellTime(data.alarm))}</b>, call <b>111</b> and ask for the Police.</li><li>Tell them what is on this page: the way, the huts, the car and the beacon.</li></ol>
      <button type="button" data-ics>Put that time in my calendar</button><p><small>This page cannot ring or message you, so set yourself a reminder.</small></p></section>`}
    ${data.checks?.length ? `<section class="hp-checks"><h2>Parts that are not official tracks</h2>${data.checks.map((t) => `<p>${esc(t)}</p>`).join('')}</section>` : ''}
    <dl>${row('Who is going', data.party)}${row('Phones and beacon', data.contact)}${row('Car and where it is parked', data.car)}${row('Notes and other ways out', data.notes)}</dl>
    <p class="hp-fine">${changed ? `Last changed ${esc(tellTime(nzTime(changed)))}. ` : ''}${CREDIT}${data.lines.some((l) => l.kind === 'unofficial') ? ' Dotted lines are unofficial routes, some © OpenStreetMap contributors, ODbL.' : ''} Dashed lines are rougher routes, or legs with no mapped track.</p></article>`;
}

/** A calendar entry at the time to worry, with an alarm on it. */
export function calendar(data, url = '') {
  const utc = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''), at = nzToMs(data.alarm);
  const text = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hut tracker//Trip//EN', 'BEGIN:VEVENT', `UID:${data.alarm}-${data.start}@tramping`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(at)}`, `DTEND:${utc(at + 18e5)}`,
    `SUMMARY:${text(`Heard from the trampers? (${data.name || 'trip'})`)}`, `DESCRIPTION:${text(`If there has been no word, call 111 and ask for the Police.${url ? `\n${url}` : ''}`)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Heard from the trampers?', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
/** The moment a New Zealand clock shows this time, daylight saving included. */
export function nzToMs(t) {
  const utc = Date.parse(`${t}:00Z`), off = (ms) => Date.parse(`${nzTime(ms)}:00Z`) - Math.floor(ms / 6e4) * 6e4;
  return utc - off(utc - off(utc));
}
/** Only what the page needs, in the shapes it expects, whatever was sent. Null if it is not a trip. */
export function cleanTrip(d) {
  const s = (x, n = 5000) => (typeof x === 'string' ? x.slice(0, n) : ''), list = (x) => (Array.isArray(x) ? x : []);
  if (!d || !DAY.test(d.start) || !TIME.test(d.due) || !TIME.test(d.alarm) || !list(d.days).length) return null;
  const spot = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  return {
    name: s(d.name, 200), region: s(d.region, 20), start: d.start, due: d.due, alarm: d.alarm, party: s(d.party), contact: s(d.contact), car: s(d.car), notes: s(d.notes), total: s(d.total, 500), checks: list(d.checks).slice(0, 100).map((x) => s(x, 2000)).filter(Boolean),
    days: list(d.days).slice(0, 60).map((x) => ({ way: s(x?.way, 1000), facts: s(x?.facts, 500), hut: x?.hut ? { id: s(x.hut.id, 100), name: s(x.hut.name, 100), alt: +x.hut.alt || 0 } : null })),
    lines: list(d.lines).map((l) => ({ kind: s(l?.kind, 20), points: list(l?.points).filter(spot) })).filter((l) => l.points.length > 1),
    stops: list(d.stops).filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon)).map((p) => ({ lat: p.lat, lon: p.lon, name: s(p.name, 100), hut: !!p.hut })),
  };
}
