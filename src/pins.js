// Track notes: pins for slips, windfall, crossings, campsites and the like, dropped on the map and shown again on any plan that passes them.
import { state, newId } from './store.js';
import { distance, regionOf } from './geo.js';
import { nearestHut } from './near.js';
import { position } from './placer.js';
import { isOwn, trackNotes } from './ownends.js';
import { createHuntLog, HUNT_KINDS, isHunt } from './huntlog.js';

const line = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
// Things to be careful of are on amber diamonds, like road signs. Good things are on green rounds.
export const KINDS = [
  ['slip', 'Slip', 'warn', `${line('M6.5 7.5 11 17.5h7')}<circle cx="12.5" cy="8.3" r="1.7"/><circle cx="15.8" cy="12" r="1.9"/><circle cx="12.6" cy="13.4" r="1.2"/>`],
  ['windfall', 'Windfall', 'warn', `${line('M6 15.5 18 9.5M10 13.5 8.8 9.8M13 12l-1.3-4M12.5 12.3l3 3.2M9.5 13.8l2 3')}`],
  ['river', 'River crossing', 'warn', line('M6.5 9.5q1.4-1.7 2.8 0t2.7 0 2.7 0 2.8 0M6.5 13.2q1.4-1.7 2.8 0t2.7 0 2.7 0 2.8 0M9.3 16.9q1.35-1.7 2.7 0t2.7 0')],
  ['lost', 'Hard to follow', 'warn', `${line('M9.2 9.6a2.9 2.9 0 1 1 4.3 2.5c-1 .6-1.5 1.1-1.5 2.3')}<circle cx="12" cy="17.5" r="1.35"/>`],
  ['damage', 'Damaged track or bridge', 'warn', line('M5.8 11h4.7l-1 2.5M18.2 11h-4.7l1.2 3.2M7.5 11v4M16.5 11v4M7 8h2.8M14.2 8H17')],
  ['camp', 'Good campsite', 'good', line('M12 7 6 17h12zM12 12.5 9.8 17M12 12.5l2.2 4.5')],
  ['water', 'Water', 'good', '<path d="M12 5.5c3 3.9 4.5 6.1 4.5 8.2a4.5 4.5 0 0 1-9 0c0-2.1 1.5-4.3 4.5-8.2z"/>'],
  ['other', 'Something else', 'plain', `${line('M7.5 16.5 8.5 13l6.5-6.5 2.5 2.5L11 15.5z')}`],
];
const BY = Object.fromEntries([...KINDS, ...HUNT_KINDS].map(([id, name, tone, art]) => [id, { id, name, tone, art }]));
const BACK = { warn: '<rect class="b" x="4.3" y="4.3" width="15.4" height="15.4" rx="2.4" transform="rotate(45 12 12)"/>', good: '<circle class="b" cx="12" cy="12" r="10"/>', hunt: '<circle class="b" cx="12" cy="12" r="10.5"/>', plain: '<rect class="b" x="2.5" y="2.5" width="19" height="19" rx="4"/>' };
export const pinKind = (p) => BY[p.kind] ?? BY.other;
export const pinSign = (p) => { const k = pinKind(p); return `<svg viewBox="0 0 24 24" class="psign ${k.tone}" aria-hidden="true">${BACK[k.tone]}<g fill="currentColor">${k.art}</g></svg>`; };

const REACH = 250, AT_STOP = 400, OLD = 365; // metres, metres, days
const M = 111320;
/** How far a point is from a line in metres, and how far along the line that is. */
export function against(points, lat, lon) {
  const wide = Math.cos(lat * Math.PI / 180) * M;
  let m = Infinity, along = 0, run = 0;
  for (let i = 1; i < points.length; i++) {
    const [aLat, aLon] = points[i - 1], [bLat, bLon] = points[i];
    const px = (aLon - lon) * wide, py = (aLat - lat) * M, dx = (bLon - aLon) * wide, dy = (bLat - aLat) * M, len = Math.hypot(dx, dy);
    const f = len ? Math.min(1, Math.max(0, -(px * dx + py * dy) / len ** 2)) : 0, d = Math.hypot(px + dx * f, py + dy * f);
    if (d < m) { m = d; along = run + len * f; }
    run += len;
  }
  return { m, along };
}
/** The pins on or beside a plan's way, in the order they are met: { pin, day, leg }. legs: [{ day, leg, from, to, way }], where from and to have lat and lon. */
export function pinsAlong(pins, legs) {
  const out = [], met = new Set();
  for (const { day, leg, from, to, way } of legs) {
    const points = way?.parts.flatMap((p) => p.points), here = [];
    for (const pin of pins) {
      if (met.has(pin.id)) continue;
      const end = distance(pin.lat, pin.lon, to.lat, to.lon), start = distance(pin.lat, pin.lon, from.lat, from.lon);
      const on = points ? against(points, pin.lat, pin.lon) : { m: Infinity, along: 0 };
      if (on.m <= REACH) here.push({ pin, day, leg, along: on.along });
      else if (start <= AT_STOP) here.push({ pin, day, leg, along: -1 });
      else if (end <= AT_STOP) here.push({ pin, day, leg, along: Infinity });
    }
    for (const x of here.sort((a, b) => a.along - b.along)) { met.add(x.pin.id); out.push({ pin: x.pin, day: x.day, leg: x.leg }); }
  }
  return out;
}

export function createPins({ esc, plural, when, isoDay, huts, ui, keep, draw, go, toast, show, placer, album, setRegion, plansPast, celebrate, look }) {
  const today = () => isoDay(new Date());
  const regionOfPin = (p) => regionOf([[p.lat, p.lon]]);
  const daysOld = (p) => (p.seen ? Math.round((Date.parse(today()) - Date.parse(p.seen)) / 864e5) : Infinity);
  function where(p) {
    const { hut, m } = nearestHut(huts, p.lat, p.lon);
    return m < 100 ? `At ${hut.name}` : `${m < 1000 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(m < 20000 ? 1 : 0)} km`} from ${hut.name}`;
  }
  const seenText = (p) => (!p.seen ? 'No date' : daysOld(p) === 0 ? 'Seen today' : `Seen ${when(p.seen)}`);
  /** One note in a list. lead goes in front of where it is. */
  function row(p, lead = '') {
    return `<button class="pinrow" data-pin="${p.id}">${pinSign(p)}<span><strong>${esc(pinKind(p).name)}</strong><small>${esc([lead || where(p), seenText(p)].join('. '))}${daysOld(p) > OLD && p.seen ? '. <b>Over a year old</b>' : ''}</small>${p.note ? `<em>${esc(p.note)}</em>` : ''}</span></button>`;
  }
  const log = createHuntLog({ esc, plural, when, where, today, look, sign: pinSign, pins: () => state.pins, photos: (p) => album.pinPhotos(p) });
  const shown = (ids) => state.pins.filter((p) => ids.includes(p.id) && !isOwn(p));
  const newest = (list) => [...list].sort((a, b) => b.seen.localeCompare(a.seen));

  function view(ids) {
    if (ids) return `<button class="back" data-back>Done</button><h2>Notes here</h2>${newest(shown(ids)).map((p) => (isHunt(p) ? log.row(p) : row(p))).join('')}`;
    const mine = newest(trackNotes(state.pins).filter((p) => regionOfPin(p) === ui.region)), away = trackNotes(state.pins).length - mine.length;
    return `<button class="back" data-back>Done</button><h2>Track notes</h2><p>What did you find?</p>
      <div class="kinds">${KINDS.map(([id, name]) => `<button data-newpin="${id}">${pinSign({ kind: id })}<span>${name}</span></button>`).join('')}</div>
      <p><small>Works with no reception. You will see each note again when you plan a tramp past it.</small></p>
      ${mine.length ? `<h3>In this area</h3>${mine.map((p) => row(p)).join('')}` : ''}
      ${away ? `<p><small>${plural(away, 'more note')} in other areas.</small></p>` : ''}`;
  }
  function pinView(p) {
    if (isHunt(p)) return log.page(p);
    const k = pinKind(p), plans = plansPast(p);
    return `<button class="back" data-pins>All track notes</button>
      <div class="pinhead">${pinSign(p)}<div><h2>${esc(k.name)}</h2><small>${esc(where(p))}</small></div></div>
      <label for="pin-note">What should you know next time?</label><textarea id="pin-note" placeholder="How bad it is, the way round, how deep, room for how many tents">${esc(p.note)}</textarea>
      <label for="pin-seen">Last seen</label><input type="date" id="pin-seen" value="${p.seen}" max="${today()}">
      ${p.seen === today() ? '' : '<button class="alt" data-pinstill>Still there today</button>'}
      <h3>Kind of note</h3><div class="kindrow">${KINDS.map(([id, name]) => `<button data-pinkind="${id}" aria-pressed="${k.id === id}" aria-label="${name}" title="${name}">${pinSign({ kind: id })}</button>`).join('')}</div>
      ${album.pinPhotos(p)}
      ${plans ? `<h3>Plans that pass it</h3>${plans}` : ''}
      <div class="pick" style="margin-top:22px"><button class="alt" data-pinmove>Move it</button><button class="alt" data-pingone>It is gone, remove it</button></div>`;
  }
  /** The notes on a plan, for its page. met comes from pinsAlong. */
  function onPlan(met, days) {
    if (!met.length) return '';
    return `<h3>${plural(met.length, 'track note')} on the way</h3>${met.map((x) => row(x.pin, `${days > 1 ? `Day ${x.day + 1}, ` : ''}${x.leg.from} to ${x.leg.to}`)).join('')}`;
  }
  /** The same in plain words, for the trip sheet. */
  const words = ({ pin, day, leg }) => `Day ${day + 1}, ${leg.from} to ${leg.to}: ${pinKind(pin).name.toLowerCase()}${pin.note ? `. ${pin.note.trim()}` : ''}${pin.seen ? ` (seen ${when(pin.seen)})` : ''}`;
  function atHut(h) {
    const near = newest(trackNotes(state.pins).filter((p) => distance(p.lat, p.lon, h.lat, h.lon) < 1500));
    return near.length ? `<h3>Track notes near here</h3>${near.map((p) => row(p)).join('')}` : '';
  }

  const tidy = (n) => +n.toFixed(6);
  const box = (kind) => `<div class="placing-pin">${pinSign({ kind })}</div>`;
  async function add(kind) {
    const hunting = isHunt({ kind }), from = ui.open, near = from?.near ?? null, phone = matchMedia('(pointer:coarse)').matches;
    const here = phone ? position() : null;
    let at = await placer.open({ top: box(kind), put: 'Put it here', at: near, still: !near, here: near ? null : here });
    if (at === undefined) { // no topo map on this device, so the best there is is where the person stands
      toast('Finding where you are', 'The topo map is not on this device, so it goes where you are now.');
      at = await (here ?? position());
      if (!at) return toast('Not added', 'There is no topo map here and no position yet. Try again in the open.');
    }
    if (!at) return go(from);
    const pin = { id: newId(), kind, lat: tidy(at.lat), lon: tidy(at.lon), note: '', seen: kind === 'huntspot' ? '' : today(), ...(kind === 'hunt' && { hunt: [] }) };
    celebrate(() => { state.pins.push(pin); keep(); });
    open(pin);
    toast(hunting ? `${pinKind(pin).name} added` : 'Track note added', where(pin));
  }
  /** A hunt at a private spot, with no need to find it on the map again. */
  function logAt({ lat, lon }) {
    const pin = { id: newId(), kind: 'hunt', lat, lon, note: '', seen: today(), hunt: [] };
    state.pins.push(pin); keep(); go({ pin });
    toast('Hunt added', where(pin));
  }
  async function move(p) {
    const at = await placer.open({ top: box(p.kind), at: p });
    if (at === undefined) return toast('The topo map is not ready', 'Moving a note needs it. Try again in a moment.');
    if (at) { p.lat = tidy(at.lat); p.lon = tidy(at.lon); keep(); }
    go({ pin: p });
    if (at) show('focus', p.lat, p.lon);
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset, p = ui.open?.pin;
    if (d.pin) { const to = state.pins.find((x) => x.id === d.pin); if (to && !isOwn(to)) open(to); }
    else if ('huntlog' in d) go({ huntlog: true });
    else if ('huntfrom' in d) logAt(p);
    else if (log.change(p, d)) { keep(); draw(); document.querySelector(d.beast ? `[data-beast="${d.beast}"]` : `[data-tally="${d.tally}"]`)?.focus({ preventScroll: true }); }
    else if ('pins' in d) go({ pins: true });
    else if (d.newpin) add(d.newpin);
    else if (d.pinkind) { p.kind = d.pinkind; keep(); draw(); document.querySelector(`[data-pinkind="${d.pinkind}"]`)?.focus({ preventScroll: true }); }
    else if ('pinstill' in d) { p.seen = today(); keep(); draw(); toast('Date updated', 'Seen today'); }
    else if ('pinmove' in d) move(p);
    else if ('pingone' in d) {
      const hunt = isHunt(p);
      if (!confirm(hunt ? `Remove this ${pinKind(p).name.toLowerCase()} for good?` : 'Remove this track note from the map and your plans?')) return true;
      state.pins.splice(state.pins.indexOf(p), 1); keep(); go(hunt ? { huntlog: true } : { pins: true });
    } else return false;
    return true;
  }
  /** Opens a note's page, on its own area's map. */
  async function open(p) {
    const region = regionOfPin(p), away = region && region !== ui.region;
    if (away) ui.region = region;
    go({ pin: p });
    if (away) await setRegion(region);
    if (ui.open?.pin === p) show('focus', p.lat, p.lon);
  }
  /** From the map: one note, or several that sit on top of each other. */
  function pick(ids) {
    const list = shown(ids);
    if (list.length === 1) open(list[0]); else if (list.length) go({ pins: ids });
  }
  /** Typing on a note's page. False if the field is not one of these. */
  function input(el) {
    const p = ui.open?.pin;
    if (log.input(p, el)) return true;
    if (!p || !/^pin-(note|seen)$/.test(el.id)) return false;
    p[el.id.slice(4)] = el.value;
    return true;
  }
  let marksFor = '';
  function drawMarks(on, hunts) {
    const list = [...(on ? trackNotes(state.pins) : []), ...(hunts ? state.pins.filter(isHunt) : [])], key = JSON.stringify(list.map((p) => [p.id, p.kind, p.lat, p.lon]));
    if (key === marksFor) return;
    marksFor = key;
    show('setPins', list);
  }
  return { view, pinView, huntView: log.view, onPlan, words, atHut, press, input, pick, drawMarks, redrawMarks: () => { marksFor = ''; } };
}
