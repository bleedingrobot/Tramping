// Someone's own hunts and private hunting spots. Each is kept as a track note of the kind 'hunt' or 'huntspot', so it saves, syncs and
// backs up as the notes do, but it is left out of plans, trip sheets and everything that is shared. A spot has its name on the first line of
// its note. A hunt has the day it was in `seen`, and what was met in `hunt`: [{ a: animal, seen, got }].
import { distance } from './geo.js';

const line = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
/** In the same shape as the track notes' own kinds. */
export const HUNT_KINDS = [
  ['hunt', 'Hunt', 'hunt', line('M10.6 18.5V15C7.5 14.6 5.8 12 6 7.2M6.2 10.6 8.9 8M13.4 18.5V15c3.1-.4 4.8-3 4.6-7.8M17.8 10.6 15.1 8M10.6 18.5h2.8')],
  ['huntspot', 'Private spot', 'hunt', `<circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.9"/>${line('M12 5.5v3.6M12 14.9v3.6M5.5 12h3.6M14.9 12h3.6')}`],
];
export const isHunt = (pin) => pin.kind === 'hunt' || pin.kind === 'huntspot';

export const ANIMALS = { red: 'Red deer', sika: 'Sika', fallow: 'Fallow deer', whitetail: 'White-tailed deer', wapiti: 'Wapiti', chamois: 'Chamois', tahr: 'Tahr', pig: 'Pig', goat: 'Goat', wallaby: 'Wallaby', small: 'Rabbit or hare', bird: 'Game bird', other: 'Something else' };
const MOST = 999, whole = (n) => Math.min(MOST, Math.max(0, Math.floor(+n) || 0));
/** What was met, from a backup or another device: only what this site knows, each animal once, and none got that was not seen. */
export function cleanBag(list) {
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || !Object.hasOwn(ANIMALS, x.a) || out.some((y) => y.a === x.a)) continue;
    const got = whole(x.got);
    out.push({ a: x.a, seen: Math.max(got, whole(x.seen)), got });
  }
  return out;
}
const NAME = 80, oneLine = (s) => s.replace(/\s+/g, ' ').trimStart().slice(0, NAME);
export const readSpot = (note) => { const cut = note.indexOf('\n'); return { name: oneLine(cut < 0 ? note : note.slice(0, cut)).trim(), notes: cut < 0 ? '' : note.slice(cut + 1) }; };
export const writeSpot = (name, notes) => `${oneLine(name).trim()}${notes ? `\n${notes}` : ''}`;
/** What was met in a few words. */
export const bagWords = (bag = []) => bag.map(({ a, seen, got }) => `${ANIMALS[a]}: ${[seen && `${seen} seen`, got && `${got} got`].filter(Boolean).join(', ') || 'signs only'}`).join('. ');
/** Hunts, animals seen and animals got, of some hunts. */
export const totals = (hunts) => hunts.reduce((t, h) => { for (const x of h.hunt ?? []) { t.seen += x.seen; t.got += x.got; } return t; }, { hunts: hunts.length, seen: 0, got: 0 });

const NEAR = 1000; // metres from a spot that a hunt still belongs to it
export function createHuntLog({ esc, plural, when, where, sign, pins, photos, today, look }) {
  const newest = (list) => [...list].sort((a, b) => (b.seen || '').localeCompare(a.seen || ''));
  const hunts = () => newest(pins().filter((p) => p.kind === 'hunt'));
  const spots = () => pins().filter((p) => p.kind === 'huntspot').sort((a, b) => readSpot(a.note).name.localeCompare(readSpot(b.note).name));
  const spotName = (p) => readSpot(p.note).name || 'Private spot';
  /** A hunt or spot in a list. */
  function row(p) {
    const spot = p.kind === 'huntspot', said = spot ? readSpot(p.note).notes : p.note;
    return `<button class="pinrow" data-pin="${p.id}">${sign(p)}<span><strong>${esc(spot ? spotName(p) : p.seen ? when(p.seen) : 'Hunt with no date')}</strong><small>${esc([where(p), !spot && (bagWords(p.hunt) || 'Nothing met')].filter(Boolean).join('. '))}</small>${said ? `<em>${esc(said)}</em>` : ''}</span></button>`;
  }
  const privacy = '<p class="access"><b>Only you can see these.</b> They are never part of a shared plan, link or trip sheet. If you sign in, they sync between your own devices. A backup file you save does hold them, so take care who you give one to. Photos are different: one taken here can show its place in a tramp you share.</p>';
  const adders = `<div class="kinds two"><button data-newpin="hunt">${sign({ kind: 'hunt' })}<span>Log a hunt</span></button><button data-newpin="huntspot">${sign({ kind: 'huntspot' })}<span>Add a private spot</span></button></div>`;
  function view() {
    const all = hunts(), mine = spots(), years = new Map();
    for (const h of all) { const y = h.seen.slice(0, 4) || 'No date'; years.set(y, [...(years.get(y) ?? []), h]); }
    return `<button class="back" data-back>Done</button><h2>My hunting</h2>${adders}
      <p><small>Works with no reception.</small></p>${privacy}
      <button class="switch" role="switch" aria-checked="${look.huntpins}" data-switch="huntpins"><span>Show them on the maps<small>Turn it off before you show someone your map</small></span><i></i></button>
      ${mine.length ? `<h3>Private spots</h3>${mine.map(row).join('')}` : ''}
      ${[...years].map(([y, list]) => { const t = totals(list); return `<h3>Hunts${y === 'No date' ? ' with no date' : ` in ${y}`}</h3><p>${plural(t.hunts, 'hunt')}, ${plural(t.seen, 'animal')} seen, ${t.got} got.</p>${list.map(row).join('')}`; }).join('')}
      <button class="alt" data-hunt style="margin-top:18px">Where you can hunt</button>`;
  }
  const tally = (a, what, n) => `<div class="tally"><span>${what === 'seen' ? 'Seen' : 'Got'}</span><button data-tally="${a}|${what}|-1" aria-label="One less ${what}, ${ANIMALS[a]}"${n ? '' : ' disabled'}>−</button><b>${n}</b><button data-tally="${a}|${what}|1" aria-label="One more ${what}, ${ANIMALS[a]}">+</button></div>`;
  const foot = (gone) => `<div class="pick" style="margin-top:22px"><button class="alt" data-pinmove>Move it</button><button class="alt" data-pingone>${gone}</button></div>`;
  const head = (p, title) => `<button class="back" data-huntlog>My hunting</button><div class="pinhead">${sign(p)}<div><h2>${esc(title)}</h2><small>${esc(where(p))}. Only you can see it.</small></div></div>`;
  /** The page of a hunt or a spot. */
  function page(p) {
    if (p.kind === 'huntspot') {
      const { name, notes } = readSpot(p.note), here = hunts().filter((h) => distance(h.lat, h.lon, p.lat, p.lon) <= NEAR);
      return `${head(p, spotName(p))}<button class="go" data-huntfrom>Log a hunt here</button>
        <label for="hs-name">Name</label><input id="hs-name" maxlength="${NAME}" value="${esc(name)}" autocomplete="off" placeholder="Something you will know it by">
        <label for="hs-notes">Notes</label><textarea id="hs-notes" placeholder="Best wind, time of day, the way in, where they feed">${esc(notes)}</textarea>
        ${photos(p)}${here.length ? `<h3>Your hunts within 1 km</h3>${here.map(row).join('')}` : ''}${foot('Remove it')}`;
    }
    const bag = p.hunt ?? [];
    return `${head(p, 'Hunt')}<label for="pin-seen">Day</label><input type="date" id="pin-seen" value="${p.seen}" max="${today()}">
      <h3>What did you see?</h3><p><small>Tap each animal you saw, or saw signs of.</small></p><div class="beasts">${Object.entries(ANIMALS).map(([a, name]) => `<button data-beast="${a}" aria-pressed="${bag.some((x) => x.a === a)}">${name}</button>`).join('')}</div>
      ${bag.map((x) => `<div class="beast"><strong>${ANIMALS[x.a]}</strong>${tally(x.a, 'seen', x.seen)}${tally(x.a, 'got', x.got)}</div>`).join('')}
      <label for="pin-note">Notes</label><textarea id="pin-note" placeholder="Wind, weather, who you went with, what worked">${esc(p.note)}</textarea>
      ${photos(p)}${foot('Remove it')}`;
  }
  /** Changes what was met on a hunt, for a press on an animal or its numbers. False if the button was neither. */
  function change(p, { beast, tally: step }) {
    if (p?.kind !== 'hunt' || !(beast || step)) return false;
    const bag = p.hunt ?? [];
    if (beast) p.hunt = bag.some((x) => x.a === beast) ? bag.filter((x) => x.a !== beast) : [...bag, { a: beast, seen: 0, got: 0 }];
    else {
      const [a, what, by] = step.split('|'), x = bag.find((y) => y.a === a);
      if (!x) return false;
      x[what] = whole(x[what] + +by);
      if (what === 'got') x.seen = Math.max(x.seen, x.got); else x.got = Math.min(x.got, x.seen);
    }
    return true;
  }
  /** Typing on a spot's page. False if the field is not one of these. */
  function input(p, el) {
    if (p?.kind !== 'huntspot' || !/^hs-(name|notes)$/.test(el.id)) return false;
    const { name, notes } = readSpot(p.note);
    p.note = el.id === 'hs-name' ? writeSpot(el.value, notes) : writeSpot(name, el.value);
    return true;
  }
  return { view, page, row, change, input };
}
