// Road ends someone has added for themselves. Each is kept as a track note of the kind 'roadend', with its name on the first line
// of the note, so it saves, syncs and backs up as the notes do. On the maps and in plans it is a road end like any other.
import { state, newId } from './store.js';
import { distance, regionOf } from './geo.js';
import { position } from './placer.js';

export const OWN = 'roadend';
export const isOwn = (pin) => pin.kind === OWN;
/** The track notes, without the road ends kept among them. */
export const trackNotes = (pins) => pins.filter((p) => !isOwn(p));
const NEAR = 300; // metres: a road end this close to a mapped track starts from it
const NAME = 80;

const oneLine = (s) => s.replace(/\s+/g, ' ').trim().slice(0, NAME);
export function readNote(note) {
  const cut = note.indexOf('\n');
  return { name: oneLine(cut < 0 ? note : note.slice(0, cut)) || 'My road end', notes: cut < 0 ? '' : note.slice(cut + 1) };
}
export const writeNote = (name, notes) => `${oneLine(name)}${notes ? `\n${notes}` : ''}`;
/** A name that nothing else in the area has, as plans find their stops by name. */
export function freeName(name, taken) {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  let out = name;
  for (let i = 1; used.has(out.toLowerCase()); i++) out = `${name} (mine${i > 1 ? ` ${i}` : ''})`;
  return out;
}

const made = new Map(); // pin id -> its road end, the same object each time as a page may be showing it
/** Puts the road ends in someone's record among the places, in place of any there before. */
export function fillPlaces(places, pins) {
  for (let i = places.length - 1; i >= 0; i--) if (places[i].own) places.splice(i, 1);
  for (const pin of pins.filter(isOwn)) {
    const region = regionOf([[pin.lat, pin.lon]]);
    if (!region) continue;
    const { name } = readNote(pin.note), end = made.get(pin.id) ?? {};
    const taken = places.filter((p) => p.region === region).flatMap((p) => [p.name, ...(p.aka ?? [])]);
    made.set(pin.id, Object.assign(end, { id: `${region}/own-${pin.id}`, own: pin.id, name: freeName(name, taken), region, lat: pin.lat, lon: pin.lon, reach: NEAR }));
    places.push(end);
  }
}

export function createOwnEnds({ esc, ui, places, keep, go, toast, show, placer, changed, openEnd, startAt, sign }) {
  const pinOf = (end) => state.pins.find((p) => p.id === end?.own), tidy = (n) => +n.toFixed(6);
  const box = `<div class="placing-pin">${sign}</div>`;
  const onArea = (at) => !!regionOf([[at.lat, at.lon]]) || (toast('Not saved there', 'That spot is outside the hut areas, so plans could not use it.'), false);

  const addButton = () => '<button class="alt" data-addend>Add a road end</button><p><small>For one that is missing. Works with no reception.</small></p>';
  /** For a plan whose start is not on the map: what is added becomes its start, if it has none that is on the map. */
  const startLink = () => '<button class="link" data-addend style="display:block">Start not listed? Add a road end</button>';
  let addedFor = null; // { own, plan }: the road end just added from a plan, to go back to it
  /** The part of a road end's page that only one's own has. */
  function form(end) {
    const pin = pinOf(end);
    if (!pin) return '';
    const { name, notes } = readNote(pin.note);
    const back = addedFor?.own === end.own && state.plans.includes(addedFor.plan);
    return `<p>You added this road end. Only you can see it.</p>
      <label for="own-name">Name</label><input id="own-name" maxlength="${NAME}" value="${esc(name)}" autocomplete="off">
      <label for="own-notes">Notes</label><textarea id="own-notes" placeholder="How to get there, where to park, whose land it crosses">${esc(notes)}</textarea>${back ? '<button class="go" data-ownplan style="margin-top:14px">Back to your plan</button>' : ''}`;
  }
  const foot = () => '<div class="pick" style="margin-top:22px"><button class="alt" data-ownmove>Move it</button><button class="alt" data-owngone>Remove it</button></div>';

  async function add() {
    const from = ui.open, here = matchMedia('(pointer:coarse)').matches ? position() : null;
    let at = await placer.open({ top: box, put: 'Put it here', here });
    if (at === undefined) {
      toast('Finding where you are', 'The topo map is not on this device, so the road end goes where you are now.');
      at = await (here ?? position());
      if (!at) return toast('Not added', 'There is no topo map here and no position yet. Try again in the open.');
    }
    if (!at || !onArea(at)) return go(from);
    const pin = { id: newId(), kind: OWN, lat: tidy(at.lat), lon: tidy(at.lon), note: 'My road end', seen: '' };
    state.pins.push(pin); changed();
    const end = places.find((p) => p.own === pin.id);
    pin.note = end.name; keep(); // the name it was given, if there was one like it already
    const plan = from?.plan, used = !!plan && startAt(plan, end);
    addedFor = plan ? { own: pin.id, plan } : null;
    await openEnd(end);
    toast('Road end added', used ? 'Your plan starts there. Give it a name.' : 'Give it a name.');
    const field = document.getElementById('own-name');
    field?.focus(); field?.select();
  }
  async function move(end) {
    const pin = pinOf(end), at = await placer.open({ top: box, at: end });
    if (at === undefined) return toast('The topo map is not ready', 'Moving a road end needs it. Try again in a moment.');
    if (at && onArea(at)) { pin.lat = tidy(at.lat); pin.lon = tidy(at.lon); keep(); changed(); show('focus', pin.lat, pin.lon); }
    go({ end: places.find((p) => p.own === pin.id) ?? end });
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset, end = ui.open?.end;
    if ('addend' in d) add();
    else if ('ownplan' in d) go({ plan: addedFor.plan }, 'plan');
    else if ('ownmove' in d) move(end);
    else if ('owngone' in d) {
      if (!confirm('Remove this road end? Plans that use it keep its name, but lose the way from it.')) return true;
      state.pins.splice(state.pins.indexOf(pinOf(end)), 1); keep(); changed(); go({ ends: true }, 'plan');
    } else return false;
    return true;
  }
  /** Typing on a road end's page. False if the field is not one of these. */
  function input(el) {
    const pin = pinOf(ui.open?.end);
    if (!pin || !/^own-(name|notes)$/.test(el.id)) return false;
    if (el.id === 'own-notes') pin.note = writeNote(readNote(pin.note).name, el.value);
    return true;
  }
  /** A name is taken in once it is finished, and plans that start or stop there follow it. */
  function rename(el) {
    const end = ui.open?.end, pin = pinOf(end);
    if (!pin || el.id !== 'own-name') return false;
    const was = end.name, others = places.filter((p) => p !== end && p.region === end.region).flatMap((p) => [p.name, ...(p.aka ?? [])]);
    pin.note = writeNote(freeName(oneLine(el.value) || 'My road end', others), readNote(pin.note).notes);
    changed();
    if (end.name !== was) for (const p of state.plans) if (p.region === end.region) for (const l of p.days.flatMap((d) => d.legs)) for (const k of ['from', 'to']) if (l[k] === was) l[k] = end.name;
    keep();
    // Only the name is changed on the page, as the next field may already have been tapped.
    el.value = end.name;
    document.querySelector('#body h2').textContent = end.name;
    return true;
  }
  return { addButton, startLink, form, foot, press, input, rename };
}
