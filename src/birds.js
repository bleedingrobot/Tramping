// The birds likely at each hut, their calls, and the ones someone has heard or seen. Kept as state.birds, one entry for
// each bird at each hut: { 'hut id|bird id': { heard, seen, date } }.
import list from './data/birds.json';
import { state } from './store.js';

export const BIRDS = new Map(list.map((b) => [b.id, b]));
export const OFTEN = ['', 'Now and then', 'Sometimes', 'Often'];
const NORTH_OF = -41.75; // no hut on the site is on the wrong side of this, but those in the north of the South Island are further west
export const isleOf = (h) => (h.lat > NORTH_OF && !(h.lat < -40.4 && h.lon < 174.45) ? 'N' : 'S');
const keyOf = (hut, bird) => `${hut}|${bird}`;

/** What someone has met, as { bird id: [{ hut, heard, seen, date }] }, the latest first. */
export function met(birds = state.birds) {
  const out = {};
  for (const [k, v] of Object.entries(birds)) { const at = k.lastIndexOf('|'); (out[k.slice(at + 1)] ??= []).push({ hut: k.slice(0, at), ...v }); }
  for (const l of Object.values(out)) l.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return out;
}
/** Turns heard or seen on or off for a bird at a hut. An entry with neither goes. */
export function tick(hut, bird, how, today, birds = state.birds) {
  const k = keyOf(hut, bird), v = birds[k] ?? { heard: false, seen: false, date: today };
  v[how] = !v[how];
  if (v.heard || v.seen) birds[k] = v; else delete birds[k];
  return v[how];
}
/** The likely birds at a hut, most often met first: [{ bird, often }]. Null where nobody has recorded enough to say. */
export function likely(table, hut) {
  const text = table?.huts[hut];
  if (!text) return null;
  return text.split(' ').map((x) => ({ bird: BIRDS.get(table.birds[parseInt(x.slice(0, -1), 36)]), often: +x.at(-1) })).filter((x) => x.bird);
}

export function createBirds({ esc, plural, when, isoDay, huts, ui, keep, go, toast, look }) {
  const $ = (id) => document.getElementById(id), byId = new Map(huts.map((h) => [h.id, h]));
  let table = null, asked = null, trouble = false;
  const get = () => (asked ??= fetch('/birds/huts.json').then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); }).then((t) => { table = t; trouble = false; }, () => { asked = null; trouble = true; }));
  const callsAt = (b, h) => { const isle = h && isleOf(h); return [...b.calls].sort((x, y) => (y.isle === isle) - (x.isle === isle)); };
  const native = (b) => b.kind !== 'introduced';
  const both = (b) => `${esc(b.name)}${b.maori ? ` <i lang="mi">${esc(b.maori)}</i>` : ''}`;
  const playButton = (b, c, wide = false) => `<button class="call${wide ? ' wide' : ''}" data-call="${c.file}" aria-pressed="${playing === c.file}" aria-label="Play ${esc(b.name)}, ${esc(c.say)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="p" d="M8 5v14l11-7z"/><path class="s" d="M7 6h10v12H7z"/></svg><span class="song" style="--song:url(/birds/${c.file}.webp)"></span></button>`;
  const ticks = (b, hut) => { const v = state.birds[keyOf(hut, b.id)]; return `<span class="ticks">${['heard', 'seen'].map((how) => `<button data-met="${how}" data-of="${b.id}" data-athut="${hut}" aria-pressed="${!!v?.[how]}" aria-label="${how === 'heard' ? 'Heard' : 'Seen'} ${esc(b.name)} here">${how === 'heard' ? 'Heard' : 'Seen'}</button>`).join('')}</span>`; };
  const row = ({ bird: b, often }, h) => { const c = callsAt(b, h)[0]; return `<li class="bird">${c ? playButton(b, c) : '<span class="call none">No call to play</span>'}<button class="who" data-bird="${b.id}" data-near="${h.id}"><strong>${both(b)}</strong>${often ? `<small>${OFTEN[often]}</small>` : ''}</button>${ticks(b, h.id)}</li>`; };
  const credit = '<p><small>Calls: <a href="https://www.doc.govt.nz/nature/native-animals/birds/bird-songs-and-calls/" target="_blank" rel="noopener">Department of Conservation</a>, shortened. Play them quietly, as a loud call can draw a bird off its nest.</small></p>';
  const basis = '<p><small>From birds people have recorded within about 10 km since 2000, by way of <a href="https://www.gbif.org" target="_blank" rel="noopener">GBIF</a>. It is a guide: a bird on the list may not be there, and one that is not may turn up.</small></p>';
  const waiting = () => `<p>${trouble ? 'The bird list is not on this device yet. Open this page again when you are online.' : 'Fetching the bird list…'}</p>`;

  // ---- Playing a call
  let playing = null, audio = null, turn = 0, link = '';
  function marks() { for (const x of document.querySelectorAll('[data-call]')) { const on = x.dataset.call === playing; x.setAttribute('aria-pressed', on); if (!on) x.style.removeProperty('--at'); } }
  function hush() { turn++; audio?.pause(); playing = null; if (link) URL.revokeObjectURL(link); link = ''; marks(); }
  async function play(file) {
    if (playing === file) return hush();
    hush();
    const mine = turn;
    playing = file; marks();
    audio ??= new Audio();
    try {
      const r = await fetch(`/birds/${file}.mp3`);
      if (!r.ok) throw new Error(`${r.status}`);
      const blob = await r.blob();
      if (mine !== turn) return;
      audio.src = link = URL.createObjectURL(blob);
      audio.onended = hush;
      await audio.play();
      const step = () => { if (mine !== turn) return; for (const x of document.querySelectorAll('[data-call][aria-pressed=true]')) x.style.setProperty('--at', `${100 * audio.currentTime / (audio.duration || 1)}%`); requestAnimationFrame(step); };
      step();
    } catch (e) { if (mine !== turn) return; hush(); toast('That call would not play', navigator.onLine ? 'Try again in a moment.' : 'It is not saved on this device yet.'); }
  }

  /** The short list on a hut's page. */
  function atHut(h) {
    if (!look.birds) return '';
    const all = table && likely(table, h.id);
    if (!table) { get().then(() => { if (ui.open?.hut === h && $('birds')) $('birds').outerHTML = atHut(h); }); return `<section id="birds"><h3>Birds here</h3>${waiting()}</section>`; }
    if (!all) return `<section id="birds"><h3>Birds here</h3><p>Too few birds have been recorded near here to say what is likely.</p><button class="alt" data-birdsat="${h.id}">Tick off a bird</button></section>`;
    const here = Object.keys(state.birds).filter((k) => k.startsWith(`${h.id}|`)).length;
    return `<section id="birds"><h3>Birds here</h3>${here ? `<p>You have met ${plural(here, 'bird')} here.</p>` : ''}<ul>${all.filter((x) => native(x.bird)).slice(0, 5).map((x) => row(x, h)).join('')}</ul><button class="alt" data-birdsat="${h.id}">All ${all.length} likely birds</button></section>`;
  }
  /** Every likely bird at a hut, the rest of the list below. */
  function hutBirds(id) {
    const h = byId.get(id);
    if (!table) { get().then(() => { if (ui.open?.birdsAt === id) $('body').innerHTML = hutBirds(id); }); return `<button class="back" data-hut="${id}">${esc(h.name)}</button><h2>Birds at ${esc(h.name)}</h2>${waiting()}`; }
    const all = likely(table, id) ?? [], got = new Set(all.map((x) => x.bird.id)), group = (title, l, open = true) => (l.length ? (open ? `<h3>${title}</h3><ul>${l.map((x) => row(x, h)).join('')}</ul>` : `<details><summary>${title}</summary><ul>${l.map((x) => row(x, h)).join('')}</ul></details>`) : '');
    const rest = list.filter((b) => !got.has(b.id)).map((bird) => ({ bird, often: 0 })), isMet = (x) => state.birds[keyOf(id, x.bird.id)];
    return `<button class="back" data-hut="${id}">${esc(h.name)}</button><h2>Birds at ${esc(h.name)}</h2>
      ${all.length ? '' : '<p>Too few birds have been recorded near here to say what is likely.</p>'}
      ${[3, 2, 1].map((n) => group(OFTEN[n], all.filter((x) => x.often === n && native(x.bird)))).join('')}
      ${group('Introduced birds', all.filter((x) => !native(x.bird)))}
      ${group('Others you have met here', rest.filter(isMet))}${group('Something else?', rest.filter((x) => !isMet(x)), false)}
      ${all.length ? basis : ''}${credit}`;
  }
  /** Everything about one bird, and where it has been met. */
  function birdView(id, near) {
    const b = BIRDS.get(id), h = byId.get(near), been = met()[id] ?? [];
    const back = h ? `<button class="back" data-birdsat="${near}">Birds at ${esc(h.name)}</button>` : '<button class="back" data-birds>Your birds</button>';
    return `${back}<h2>${esc(b.name)}</h2><p class="maori">${b.maori ? `<b lang="mi">${esc(b.maori)}</b> · ` : ''}${{ endemic: 'Found only in New Zealand', native: 'Native', introduced: 'Introduced' }[b.kind]}</p>
      ${callsAt(b, h).map((c) => `<div class="tune">${playButton(b, c, true)}<small>${esc(c.say)}</small></div>`).join('') || '<p><small>There is no recording free to use for this one yet.</small></p>'}
      <h3>What it sounds like</h3><p>${esc(b.listen)}</p><h3>What it looks like</h3><p>${esc(b.look)}</p>
      ${h ? `<h3>At ${esc(h.name)}</h3>${ticks(b, near)}` : ''}
      ${been.length ? `<h3>Where you have met it</h3><ul class="been">${been.filter((x) => byId.has(x.hut)).map((x) => `<li><button class="who" data-hut="${x.hut}"><strong>${esc(byId.get(x.hut).name)}</strong><small>${[x.heard && 'Heard', x.seen && 'Seen'].filter(Boolean).join(' and ')}</small></button><input type="date" data-metdate="${x.hut}|${id}" value="${x.date}" aria-label="Date at ${esc(byId.get(x.hut).name)}"></li>`).join('')}</ul>` : ''}
      ${b.calls.length ? credit : ''}`;
  }
  /** The list of every bird, with the ones met filled in. */
  function view() {
    const m = met(), line = (b) => { const l = m[b.id], c = b.calls[0], h = l && byId.get(l[0].hut); return `<li class="bird life${l ? ' got' : ''}">${c ? playButton(b, c) : '<span class="call none">No call to play</span>'}<button class="who" data-bird="${b.id}"><strong>${both(b)}</strong><small>${l ? `${[l.some((x) => x.heard) && 'Heard', l.some((x) => x.seen) && 'Seen'].filter(Boolean).join(' and ')}${h ? `, last at ${esc(h.name)}` : ''}${l[0].date ? `, ${when(l[0].date)}` : ''}` : 'Not met yet'}</small></button></li>`; };
    const nat = list.filter(native), got = nat.filter((b) => m[b.id]).length, other = list.filter((b) => !native(b)), order = (l) => [...l.filter((b) => m[b.id]), ...l.filter((b) => !m[b.id])];
    return `<button class="back" data-back>Done</button><h2>Your birds</h2><div class="won"><b>${got}</b><span>of ${nat.length} native birds met</span></div>
      <p>Tick a bird as heard or seen on a hut’s page and it is added here.</p>
      <h3>Native birds</h3><ul>${order(nat).map(line).join('')}</ul><h3>Introduced birds</h3><ul>${order(other).map(line).join('')}</ul>${credit}`;
  }
  const button = () => (look.birds ? '<button class="lines" data-birds><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M13 14c2-6 7-8 12-7l4-3 4 3 4 1-4 2c0 6-5 9-11 9H12l-6 3zM19 13c2 2 5 2 8 0M22 19v3M26 19v3"/></svg>Birds you have met</button>' : '');

  /** Handles a press on anything of ours. Returns true if it was. */
  function press(b) {
    const d = b.dataset;
    if (d.call) { play(d.call); return true; }
    if (d.met) {
      const on = tick(d.athut, d.of, d.met, isoDay(new Date()));
      keep();
      if (ui.open?.bird) { const at = $('body').scrollTop; $('body').innerHTML = birdView(ui.open.bird, ui.open.near); $('body').scrollTop = at; $('body').querySelector(`[data-met="${d.met}"]`)?.focus({ preventScroll: true }); } else b.setAttribute('aria-pressed', on);
      if (on && met()[d.of].length === 1 && Object.values(met()[d.of][0]).filter((x) => x === true).length === 1) toast(`${BIRDS.get(d.of).name} added to your birds`, `${plural(Object.keys(met()).length, 'bird')} so far`);
      return true;
    }
    if (d.bird) { go({ bird: d.bird, near: d.near }); return true; }
    if (d.birdsat) { go({ birdsAt: d.birdsat }); return true; }
    if ('birds' in d) { go({ birds: true }); return true; }
    return false;
  }
  function input(el) {
    const v = el.dataset.metdate && state.birds[el.dataset.metdate];
    if (!v) return false;
    v.date = el.value;
    return true;
  }
  return { atHut, hutBirds, birdView, view, button, press, input, hush };
}
