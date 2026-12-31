// Road ends and campsites someone has added for themselves. Each is kept as a track note of the kind 'roadend' or 'campsite', with its
// name on the first line of the note, so it saves, syncs and backs up as the notes do. On the maps and in plans it is like any other.
import { state, newId } from './store.js';
import { distance, regionOf } from './geo.js';
import { position } from './placer.js';
import { isHunt } from './huntlog.js';
import { areasOver, camps, setOwnCamps } from './camps.js';

const SORTS = {
  roadend: { word: 'road end', first: 'My road end', hint: 'How to get there, where to park, whose land it crosses', lost: 'the way from it', used: 'Your plan starts there. Give it a name.', page: (end) => ({ end }), list: { ends: true } },
  campsite: { word: 'campsite', first: 'My campsite', hint: 'Water, shelter, flat ground, whose land it is on', lost: 'the way to it', used: 'Your plan stops there. Give it a name.', page: (camp) => ({ camp }), list: { camps: true } },
};
const sortOf = (place) => SORTS[place.camp ? 'campsite' : 'roadend'];
export const isOwn = (pin) => Object.hasOwn(SORTS, pin.kind);
/** The track notes, without the road ends, campsites, hunts and private hunting spots kept among them. */
export const trackNotes = (pins) => pins.filter((p) => !isOwn(p) && !isHunt(p));
const NEAR = 300; // metres: one this close to a mapped track is joined to it
const NAME = 80;

const oneLine = (s) => s.replace(/\s+/g, ' ').trim().slice(0, NAME);
export function readNote(note, kind = 'roadend') {
  const cut = note.indexOf('\n');
  return { name: oneLine(cut < 0 ? note : note.slice(0, cut)) || SORTS[kind].first, notes: cut < 0 ? '' : note.slice(cut + 1) };
}
export const writeNote = (name, notes) => `${oneLine(name)}${notes ? `\n${notes}` : ''}`;
/** A name that nothing else in the area has, as plans find their stops by name. */
export function freeName(name, taken) {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  let out = name;
  for (let i = 1; used.has(out.toLowerCase()); i++) out = `${name} (mine${i > 1 ? ` ${i}` : ''})`;
  return out;
}

const made = new Map(); // pin id -> its road end or campsite, the same object each time as a page may be showing it
const namesOf = (list) => list.flatMap((p) => [p.name, ...(p.aka ?? [])]);
/** The names a road end or campsite can't have, as another place that the same plans can stop at has them. */
function takenBy(places, spot, but = null) {
  const areas = new Set([spot.region, ...(spot.camp ? areasOver(spot.lat, spot.lon) : [])]);
  return namesOf([...places, ...camps].filter((p) => p !== but && areas.has(p.region)));
}
/** Puts the road ends and campsites in someone's record among the places, in place of any there before. */
export function fillPlaces(places, pins) {
  for (let i = places.length - 1; i >= 0; i--) if (places[i].own) places.splice(i, 1);
  setOwnCamps([]);
  for (const kind of ['roadend', 'campsite']) for (const pin of pins.filter((p) => p.kind === kind)) {
    const region = regionOf([[pin.lat, pin.lon]]);
    if (!region) continue;
    const spot = made.get(pin.id) ?? {};
    Object.assign(spot, { id: `${region}/own-${pin.id}`, own: pin.id, region, lat: pin.lat, lon: pin.lon, reach: NEAR, ...(kind === 'campsite' && { camp: true }) });
    spot.name = freeName(readNote(pin.note, kind).name, takenBy(places, spot, spot));
    made.set(pin.id, spot);
    if (spot.camp) setOwnCamps([...camps.filter((c) => c.own), spot]); else places.push(spot);
  }
}

export function createOwnEnds({ esc, ui, places, keep, go, toast, show, placer, changed, openEnd, openCamp, startAt, stopAt, plansAt, joined, signs }) {
  const pinOf = (end) => state.pins.find((p) => p.id === end?.own), tidy = (n) => +n.toFixed(6);
  const box = (kind) => `<div class="placing-pin">${signs[kind]}</div>`;
  const find = (id) => [...places, ...camps].find((p) => p.own === id);
  const openNow = () => { const p = ui.open?.end ?? ui.open?.camp; return p?.own ? p : null; };
  const onArea = (at) => !!regionOf([[at.lat, at.lon]]) || (toast('Not saved there', 'That spot is outside the hut areas, so plans could not use it.'), false);

  const addButton = () => '<button class="alt" data-addend>Add a road end</button><p><small>For one that is missing. Works with no reception.</small></p>';
  /** For a plan whose start is not on the map: what is added becomes its start, if it has none that is on the map. */
  const startLink = () => '<button class="link" data-addend style="display:block">Start not listed? Add a road end</button>';
  const addCampButton = () => '<button class="alt" data-addcamp>Add a campsite</button><p><small>For one that is missing, or a good spot of your own. Works with no reception.</small></p>';
  /** For a day of a plan with a stop missing: what is added becomes that stop. */
  const stopLink = (day) => `<button class="link" data-addcamp="${day}" style="display:block">Camping somewhere not listed? Add a campsite</button>`;
  let addedFor = null; // { own, plan }: the place just added from a plan, to go back to it
  /** The part of a road end's or campsite's page that only one's own has. */
  function form(end) {
    const pin = pinOf(end);
    if (!pin) return '';
    const { name, notes } = readNote(pin.note, pin.kind), { word, hint } = SORTS[pin.kind];
    const back = addedFor?.own === end.own && state.plans.includes(addedFor.plan);
    return `<p>You added this ${word}. Only you can see it.</p>
      <label for="own-name">Name</label><input id="own-name" maxlength="${NAME}" value="${esc(name)}" autocomplete="off">
      <label for="own-notes">Notes</label><textarea id="own-notes" placeholder="${hint}">${esc(notes)}</textarea>${back ? '<button class="go" data-ownplan style="margin-top:14px">Back to your plan</button>' : ''}`;
  }
  const foot = () => '<div class="pick" style="margin-top:22px"><button class="alt" data-ownmove>Move it</button><button class="alt" data-owngone>Remove it</button></div>';

  /** kind is 'roadend' or 'campsite', and day the day of the open plan that a campsite is for. */
  async function add(kind, day) {
    const from = ui.open, { word, first, used } = SORTS[kind], Word = word[0].toUpperCase() + word.slice(1);
    let at = await placer.open({ top: box(kind), put: 'Put it here', still: true });
    if (at === undefined) {
      toast('Finding where you are', `The topo map is not on this device, so the ${word} goes where you are now.`);
      at = await position();
      if (!at) return toast('Not added', 'There is no topo map here and no position yet. Try again in the open.');
    }
    if (!at || !onArea(at)) return go(from);
    const pin = { id: newId(), kind, lat: tidy(at.lat), lon: tidy(at.lon), note: first, seen: '' };
    state.pins.push(pin); changed();
    const spot = find(pin.id);
    pin.note = spot.name; keep(); // the name it was given, if there was one like it already
    const plan = from?.plan, taken = !!plan && (spot.camp ? stopAt(plan, spot, day) : startAt(plan, spot));
    addedFor = plan ? { own: pin.id, plan } : null;
    await (spot.camp ? openCamp : openEnd)(spot);
    toast(`${Word} added`, taken ? used : 'Give it a name.');
    const field = document.getElementById('own-name');
    field?.focus(); field?.select();
  }
  async function move(spot) {
    const pin = pinOf(spot), { word, page } = sortOf(spot), at = await placer.open({ top: box(pin.kind), at: spot });
    if (at === undefined) return toast('The topo map is not ready', `Moving a ${word} needs it. Try again in a moment.`);
    if (at && onArea(at)) { pin.lat = tidy(at.lat); pin.lon = tidy(at.lon); keep(); changed(); show('focus', pin.lat, pin.lon); }
    go(page(find(pin.id) ?? spot));
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset, spot = openNow();
    if ('addend' in d) add('roadend');
    else if ('addcamp' in d) add('campsite', +d.addcamp);
    else if ('ownplan' in d) go({ plan: addedFor.plan }, 'plan');
    else if ('ownmove' in d) move(spot);
    else if ('owngone' in d) {
      const { word, lost, list } = sortOf(spot);
      if (!confirm(`Remove this ${word}? Plans that use it keep its name, but lose ${lost}.`)) return true;
      state.pins.splice(state.pins.indexOf(pinOf(spot)), 1); keep(); changed(); go({ ...list }, 'plan');
    } else return false;
    return true;
  }
  /** Typing on the page of one's own road end or campsite. False if the field is not one of these. */
  function input(el) {
    const pin = pinOf(openNow());
    if (!pin || !/^own-(name|notes)$/.test(el.id)) return false;
    if (el.id === 'own-notes') pin.note = writeNote(readNote(pin.note, pin.kind).name, el.value);
    return true;
  }
  /** A name is taken in once it is finished, and plans that start or stop there follow it. */
  function rename(el) {
    const spot = openNow(), pin = pinOf(spot);
    if (!pin || el.id !== 'own-name') return false;
    const was = spot.name, plans = plansAt(spot);
    pin.note = writeNote(freeName(oneLine(el.value) || SORTS[pin.kind].first, takenBy(places, spot, spot)), readNote(pin.note, pin.kind).notes);
    changed();
    if (spot.name !== was) for (const p of plans) for (const l of p.days.flatMap((d) => d.legs)) for (const k of ['from', 'to']) if (l[k] === was) l[k] = spot.name;
    keep();
    // Only the name is changed on the page, as the next field may already have been tapped.
    el.value = spot.name;
    document.querySelector('#body h2').textContent = spot.name;
    return true;
  }
  return { addButton, addCampButton, startLink, stopLink, joined, form, foot, press, input, rename };
}
