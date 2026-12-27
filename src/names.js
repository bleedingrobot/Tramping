// Where the names on the map came from: the origin stories in the official place names register, for each area.
// public/names/<area>.json is baked by scripts/names.py as { stories: [[register id, name, type, lat, lon, height or 0, story], ...], elsewhere: [[id, name, type], ...] }.
import { distance } from './geo.js';

const line = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
const ART = {
  top: '<path d="M4.5 17 10 7.5l3 4.8 1.7-2.4L19.5 17z" fill="currentColor"/>',
  water: line('M5.5 9.5q1.6-1.9 3.25 0t3.25 0 3.25 0 3.25 0M5.5 14.5q1.6-1.9 3.25 0t3.25 0 3.25 0 3.25 0'),
  land: line('M12 8.2C10.4 7 8.4 6.7 6 6.8v9.6c2.4-.1 4.4.2 6 1.4 1.6-1.2 3.6-1.5 6-1.4V6.8c-2.4-.1-4.4.2-6 1.4zv9.6'),
};
const TOPS = /^(hill|peak|mountain|range|ridge|spur|saddle|pass|trig station|volcano|cone|crater|pinnacle|bluff|cliff|rock)/i;
const WATER = /^(stream|river|lake|waterfall|bay|lagoon|spring|rapid|swamp|wetland|inlet|estuary|harbour|gorge|reservoir|fiord|sound|glacier|sea)/i;
/** What a type of place is drawn as: top, water or land. */
export const sort = (type) => (TOPS.test(type) ? 'top' : WATER.test(type) ? 'water' : 'land');
export const nameSign = (s) => `<svg viewBox="0 0 24 24" class="tale ${sort(s.type)}" aria-hidden="true"><circle class="b" cx="12" cy="12" r="10.4"/><g>${ART[sort(s.type)]}</g></svg>`;

export const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** The names a place goes by, without the word for what it is: "Pukeamoamo / Mitre" and "Mount Hector" -> [pukeamoamo, mitre], [hector]. */
const called = (name) => name.split(/\s*[/(]\s*/).map((s) => plain(s).replace(/\)/g, '').replace(/^(mount|mt|lake) /, '').replace(/ (hut|biv|bivvy|bivouac|shelter|lodge|peak|stream|river|creek|saddle|ridge|trig)$/, '').trim()).filter(Boolean);
const sameName = (a, b) => { const x = called(a); return called(b).some((n) => x.includes(n)); };

/** The stories to offer on a hut's page: whatever shares its name first, then the closest. */
export function nearHut(list, hut) {
  return list.map((s) => ({ s, m: distance(s.lat, s.lon, hut.lat, hut.lon) })).map((x) => ({ ...x, same: x.m < 12000 && sameName(x.s.name, hut.name) }))
    .filter((x) => x.same || x.m < 5000).sort((a, b) => b.same - a.same || a.m - b.m).slice(0, 4);
}
/** The story of a summit on the skyline, matched by name and place, or undefined. */
export const ofPeak = (list, peak) => list.find((s) => sort(s.type) !== 'water' && distance(s.lat, s.lon, peak.lat, peak.lon) < 1500 && sameName(s.name, peak.name));

const unpack = ([id, name, type, lat, lon, alt, story]) => ({ id: `name/${id}`, ref: id, name, type, lat, lon, alt, story });

export function createNames({ esc, plural, metres, huts, areaName, ui, look, go, show, redraw, isFall = () => false }) {
  const areas = new Map(), others = new Map(), asked = new Map(); // area -> its stories, and the promise of them
  const all = () => [...new Map([...areas.values()].flat().map((s) => [s.id, s])).values()]; // neighbouring maps overlap, so some are in both
  const ofArea = (id) => areas.get(id) ?? [];
  /** Loads an area's stories once. Never throws: the site does without them. */
  function learn(id) {
    if (!asked.has(id)) {
      asked.set(id, fetch(`${import.meta.env?.BASE_URL ?? '/'}names/${id}.json`).then((r) => { if (!r.ok) throw new Error('No names'); return r.json(); }).then((list) => {
        areas.set(id, list.stories.map(unpack)); others.set(id, list.elsewhere);
        drawMarks();
        if (ui.open?.hut?.region === id || ui.open?.names) redraw();
      }).catch(() => { asked.delete(id); }));
    }
    return asked.get(id);
  }
  function drawMarks() { show('setNames', look.origins ? all().filter((s) => !isFall(s.ref)) : []); }

  /** The register's own word for a kind of place, but it calls every mountain a hill and every river a stream. */
  const word = (s) => (s.type === 'Hill' && s.alt >= 600 ? 'Peak' : s.type === 'Stream' && /\b(river|awa)\b/i.test(s.name) ? 'River' : s.type);
  const kind = (s) => [word(s), s.alt ? metres(s.alt) : ''].filter(Boolean).join(', ');
  const row = (s, about = kind(s)) => `<button class="pinrow talerow" data-name="${s.ref}">${nameSign(s)}<span><strong>${esc(s.name)}</strong><small>${esc(about)}</small><em>${esc(s.story)}</em></span></button>`;
  const far = (m) => (m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m away` : `${(m / 1000).toFixed(1)} km away`);
  function atHut(h) {
    if (!look.origins) return '';
    const near = nearHut(ofArea(h.region), h);
    return near.length ? `<h3>Names around here</h3>${near.map(({ s, m }) => row(s, `${kind(s)}, ${far(m)}`)).join('')}` : '';
  }
  const SORTS = [['all', 'All'], ['top', 'Tops'], ['water', 'Water'], ['land', 'Other']];
  function rows() {
    const q = plain((ui.open.find ?? '').trim()), which = ui.open.sort ?? 'all';
    const list = ofArea(ui.region).filter((s) => (which === 'all' || sort(s.type) === which) && (!q || plain(s.name).includes(q) || plain(s.story).includes(q)));
    return list.sort((a, b) => a.name.localeCompare(b.name, 'en-NZ')).map((s) => row(s)).join('') || '<p>No stories match.</p>';
  }
  const register = (ref) => `https://gazetteer.linz.govt.nz/place/${ref}`;
  /** Names whose story is someone else's to tell: the register quotes a book, or points to another atlas. */
  function away() {
    const list = others.get(ui.region) ?? [];
    return list.length ? `<details class="awaynames"><summary>${plural(list.length, 'more name')} to read about on the register</summary>
      <p><small>The register quotes a published book for these, or points to another atlas, so their stories can't be copied here. The links need a connection.</small></p>
      <ul>${list.map(([ref, name, type]) => `<li><a href="${register(ref)}" target="_blank" rel="noopener">${esc(name)}</a> <small>${esc(word({ type, name, alt: 0 }))}</small></li>`).join('')}</ul></details>` : '';
  }
  function listView() {
    const n = ofArea(ui.region).length, head = `<button class="back" data-back>Done</button><h2>Place names in ${esc(areaName(ui.region))}</h2>`;
    if (!areas.has(ui.region)) learn(ui.region);
    if (!areas.has(ui.region)) return `${head}<p>The stories for this area are not on this device yet. They load by themselves when you have reception.</p>`;
    if (!n) return `${head}<p>There are no stories to show for this area yet.</p>${away()}`;
    return `${head}<p>${plural(n, 'name')} with a recorded origin. ${look.origins ? 'Tap one here or on the map.' : 'Turn on Place name stories in Settings to see them on the map.'}</p>
      <input type="search" id="n-find" placeholder="Find a name or a word" aria-label="Find a name or a word in its story" value="${esc(ui.open.find ?? '')}">
      <div class="seg">${SORTS.map(([k, t]) => `<button data-namesort="${k}" aria-pressed="${(ui.open.sort ?? 'all') === k}">${t}</button>`).join('')}</div>
      <div id="namelist">${rows()}</div>${away()}`;
  }
  function view(s) {
    const near = huts.map((h) => ({ h, m: distance(s.lat, s.lon, h.lat, h.lon) })).filter((x) => x.m < 12000).sort((a, b) => a.m - b.m).slice(0, 3);
    return `<button class="back" data-names>All place names</button>
      <div class="pinhead talehead">${nameSign(s)}<div><h2>${esc(s.name)}</h2><small>${esc(kind(s))}</small></div></div>
      ${s.story.split(/\n+/).map((p) => `<p class="origin">${esc(p)}</p>`).join('')}
      <button class="alt" data-nameat>Show it on the map</button>
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ h }) => `<button data-hut="${h.id}">${esc(h.name)}</button>`).join('')}</div>` : ''}
      <p class="from"><small>This includes Toitū Te Whenua Land Information New Zealand data, from the <a href="${register(s.ref)}" target="_blank" rel="noopener">New Zealand Gazetteer</a>, kept by the New Zealand Geographic Board Ngā Pou Taunaha o Aotearoa, licensed for reuse under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Office notes and quotes from books are left out. A place can have other stories that the register does not hold.</small></p>`;
  }
  function pick(s) {
    const from = ui.open?.names ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.from; // so that Back lands where the list was left
    go({ name: s, from }, 'huts');
    show('focus', s.lat, s.lon);
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.name) { const s = all().find((x) => `${x.ref}` === d.name); if (s) pick(s); }
    else if ('names' in d) { const to = ui.open?.from ?? { names: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if (d.namesort) { ui.open.sort = d.namesort; redraw(); }
    else if ('nameat' in d) show('focus', ui.open.name.lat, ui.open.name.lon);
    else return false;
    return true;
  }
  /** Typing in the search box. False if the field is not this one. */
  function input(el) {
    if (el.id !== 'n-find') return false;
    ui.open.find = el.value;
    document.getElementById('namelist').innerHTML = rows();
    return true;
  }
  /** A waterfall's own story, for its page. The waterfall has its own sign, so this one stays off the map. */
  const ofRef = (ref) => { const s = ref && look.origins && all().find((x) => x.ref === ref); return s ? row(s) : ''; };
  return { learn, ofRef, atHut, listView, view, pick, press, input, drawMarks, ofPeak: (peak) => ofPeak(all(), peak), count: () => ofArea(ui.region).length };
}
