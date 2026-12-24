// Photos anywhere on the map: adding them, finding where each was taken, looking at them, and bringing them in from Google Photos.
import { state, newId } from './store.js';
import { account } from './sync.js';
import { distance, regionOf, REGIONS } from './geo.js';
import { nearestHut, placeAt, trampFinder } from './near.js';
import { decode } from './network.js';
import { loadRange } from './range.js';
import { position } from './placer.js';
import { forgetPhoto, fullPicture, keepPhoto, readTaken, shrink, thumbUrl, waiting } from './photos.js';

const $ = (id) => document.getElementById(id);
const TZ = 'Pacific/Auckland';
export const photoDay = (p) => (p.t ? new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(p.t * 1000) : '');
const clock = (p) => new Date(p.t * 1000).toLocaleTimeString('en-NZ', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
export const photoRegion = (p) => (p.lat === null ? null : regionOf([[p.lat, p.lon]]));
const areaCalled = (id) => REGIONS.find((r) => r.id === id)?.name;
const AT_HUT = 250, AT_PIN = 100; // metres

export function createAlbum({ esc, plural, when, huts, guides, ui, keep, draw, go, toast, show, placer, setRegion }) {
  const hutOf = (p) => { if (p.lat === null) return null; const n = nearestHut(huts, p.lat, p.lon); return n.m <= AT_HUT ? n.hut : null; };
  function where(p) {
    if (p.lat === null) return 'No place yet';
    const { hut, m } = nearestHut(huts, p.lat, p.lon);
    return m <= AT_HUT ? hut.name : m < 30000 ? `${m < 1000 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(1)} km`} from ${hut.name}` : `${Math.round(m / 1000)} km from ${hut.name}`;
  }
  const told = (p) => [where(p), p.t && `${when(photoDay(p))}, ${clock(p)}`].filter(Boolean).join('. ');
  const byTime = (list) => [...list].sort((a, b) => a.t - b.t);
  const placed = () => state.photos.filter((p) => p.lat !== null);
  const lost = () => byTime(state.photos.filter((p) => p.lat === null));
  const atHut = (hut) => byTime(state.photos.filter((p) => hutOf(p) === hut));
  const atPin = (pin) => byTime(state.photos.filter((p) => p.lat !== null && distance(p.lat, p.lon, pin.lat, pin.lon) < AT_PIN));
  function onTramp(t) {
    const from = t.points[0][3], to = t.points.at(-1)[3];
    return from == null ? [] : byTime(state.photos.filter((p) => p.t >= from - 3600 && p.t <= to + 3600));
  }

  // ---- Showing them ------------------------------------------------------
  const cell = (p) => `<button data-photo="${p.id}" aria-label="${esc(p.note || `Photo: ${told(p)}`)}"><img data-thumb="${p.id}" alt=""></button>`;
  const grid = (list) => `<div class="shots">${list.map(cell).join('')}</div>`;
  /** Fills in the pictures after some HTML with grids in it has been put on the page. */
  function fill(root) {
    for (const img of root.querySelectorAll('img[data-thumb]')) setThumb(img, img.dataset.thumb);
  }
  async function setThumb(img, id) {
    img.dataset.thumb = id;
    const url = await thumbUrl(id);
    if (url) img.src = url;
    img.closest('button')?.classList.toggle('gone', !url);
  }
  /** After a sync or signing in, pictures that were not here before may be. */
  function refresh() {
    for (const img of document.querySelectorAll('img[data-thumb]:not([src])')) setThumb(img, img.dataset.thumb);
    drawWaiting();
  }
  const pickers = (small) => `<div class="pick">${matchMedia('(pointer:coarse)').matches ? '<button class="alt" data-snap>Take a photo</button>' : ''}<button class="${small ? 'alt' : 'go'}" data-pickphotos>${small ? 'Add photos' : 'Choose photos'}</button></div>`;
  function hutPhotos(hut) {
    const list = atHut(hut);
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true)}`;
  }
  function pinPhotos(pin) {
    const list = atPin(pin);
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true)}`;
  }
  function trampPhotos(t) {
    const list = onTramp(t);
    return list.length ? `<h3>Photos</h3>${grid(list)}` : '';
  }
  function view() {
    const mine = placed().filter((p) => photoRegion(p) === ui.region), days = new Map(), none = lost(), away = placed().filter((p) => !photoRegion(p)), others = new Map();
    for (const p of placed()) { const r = photoRegion(p); if (r && r !== ui.region) others.set(r, (others.get(r) ?? 0) + 1); }
    for (const p of mine.sort((a, b) => b.t - a.t)) { const d = photoDay(p); if (!days.has(d)) days.set(d, []); days.get(d).push(p); }
    queueMicrotask(drawWaiting);
    return `<button class="back" data-back>Done</button><h2>Photos</h2>
      <p>Each photo goes on the map where it was taken.</p>${pickers(false)}
      <button class="link" data-pickfiles>Places missing? Choose from Files instead</button>
      <div id="upwait"></div>
      ${none.length ? `<div class="lost"><h3>${plural(none.length, 'photo')} with no place</h3>${none.length > 1 ? `<button class="alt" data-place="${none.map((p) => p.id).join()}">Put them all in one place</button>` : ''}${none.map(lostRow).join('')}</div>` : ''}
      ${[...days].map(([d, list]) => `<h3>${d ? when(d) : 'No date'}</h3>${grid(byTime(list))}`).join('') || '<p>No photos in this range yet.</p>'}
      ${others.size ? `<h3>In other areas</h3><p>${[...others].sort((a, b) => b[1] - a[1]).map(([id, n]) => `<button class="link" data-photoarea="${id}">${esc(areaCalled(id))}, ${plural(n, 'photo')}</button>`).join('<br>')}</p>` : ''}
      ${away.length ? `<h3>Away from the huts</h3>${grid(away)}` : ''}
      <h3>Google Photos</h3><button class="alt" data-takeout>Find my tramping photos</button>`;
  }
  function lostRow(p) {
    const day = photoDay(p), guess = day ? huts.filter((h) => state.visits[h.id]?.date === day).slice(0, 3) : [];
    return `<div class="lostrow">${cell(p)}<div><small>${p.t ? `${when(day)}, ${clock(p)}` : 'No date either'}</small>
      ${guess.map((h) => `<button class="link" data-placehut="${p.id},${h.id}">At ${esc(h.name)}</button>`).join('')}
      <button class="link" data-place="${p.id}">Place on the map</button></div></div>`;
  }
  async function drawWaiting() {
    const n = await waiting(new Set(state.photos.map((p) => p.id))).catch(() => 0);
    if (!$('upwait')) return;
    $('upwait').innerHTML = !n ? '' : account.email ? `<p><small>${plural(n, 'photo')} still to upload. They go up by themselves when you have reception.</small></p>`
      : `<p><small>${plural(n, 'photo')} only on this device. Sign in on the Garmin tab to back them up and see them everywhere.</small></p>`;
  }
  let marksFor = '';
  function drawMarks(on) {
    const list = on ? byTime(placed()) : [], key = JSON.stringify(list.map((p) => [p.id, p.lat, p.lon]));
    if (key === marksFor) return;
    marksFor = key;
    show('setPhotos', list);
  }
  const redrawMarks = () => { marksFor = ''; }; // a map was added, so the next drawMarks must run

  // ---- Adding ------------------------------------------------------------
  let nowAt = null; // asked for as the camera opens, so there is a good fix by the time the photo is taken
  function choose(kind) {
    const el = document.createElement('input');
    el.type = 'file';
    if (kind === 'snap') { el.accept = 'image/*'; el.capture = 'environment'; nowAt = position(); }
    else { el.multiple = true; if (kind === 'photos') el.accept = 'image/*'; }
    const hut = ui.open?.hut ?? (ui.open?.pin ? { ...ui.open.pin, name: 'this track note' } : null);
    el.onchange = () => { if (el.files.length) add([...el.files], { hut, snapped: kind === 'snap' }); };
    el.click();
  }
  const tidy = (n) => (n === null ? null : +n.toFixed(6));
  const have = (t, file) => t && file && state.photos.some((p) => p.t === t && p.file === file);
  async function store(blob, { t, lat, lon, file, note = '' }) {
    const id = newId();
    await keepPhoto(id, blob);
    state.photos.push({ id, t, lat: tidy(lat), lon: tidy(lon), note, file });
    return state.photos.at(-1);
  }
  async function add(files, { hut = null, snapped = false } = {}) {
    const from = { photo: 0, tramp: 0, here: 0, hut: 0, none: 0 }, added = [];
    let failed = 0, twice = 0;
    for (const [i, f] of files.entries()) {
      if (files.length > 1) toast('Adding photos', `${i + 1} of ${files.length}`);
      try {
        const x = await readTaken(f);
        if (snapped && !x.t) x.t = Math.round(Date.now() / 1000);
        if (have(x.t, f.name)) { twice++; continue; }
        let how = 'photo', at = x.lat === null ? null : x;
        if (!at) { how = 'tramp'; at = placeAt(state.tramps, x.t); }
        if (!at && (snapped || (x.t && Math.abs(Date.now() / 1000 - x.t) < 900))) { how = 'here'; at = await (nowAt ??= position()); }
        if (!at && hut) { how = 'hut'; at = hut; }
        if (!at) how = 'none';
        added.push(await store(f, { t: x.t, lat: at?.lat ?? null, lon: at?.lon ?? null, file: f.name }));
        from[how]++;
      } catch (e) { console.warn('Photo not added', e); failed++; }
    }
    nowAt = null;
    if (added.length) keep();
    const bits = [
      from.photo && `${from.photo} placed from the photo itself`, from.tramp && `${from.tramp} placed from your recorded tramp`,
      from.here && `${from.here} placed where you are`, from.hut && `${from.hut} placed at ${hut?.name}`,
      from.none && `${from.none} with no place, ready for you to set`, twice && `${twice} already here`, failed && `${failed} could not be read`,
    ].filter(Boolean);
    toast(added.length ? `${plural(added.length, 'photo')} added` : 'No photos added', bits.join('. '));
    if (!added.length) return;
    const { hut: openHut, pin } = ui.open ?? {};
    if (from.none || !(openHut ? atHut(openHut) : pin ? atPin(pin) : []).length) go({ photos: true }); else draw();
    const spots = added.filter((p) => p.lat !== null);
    if (!spots.length) return;
    const region = photoRegion(spots.at(-1));
    if (region && region !== ui.region) await setRegion(region);
    if (region) show('frame', spots.filter((p) => photoRegion(p) === region).map((p) => [p.lat, p.lon]));
  }

  // ---- Setting a place by hand -------------------------------------------
  async function place(ids) {
    const list = state.photos.filter((p) => ids.includes(p.id));
    const at = await placer.open({
      top: `<div class="shots">${list.slice(0, 4).map((p) => `<img data-thumb="${p.id}" alt="">`).join('')}</div>`,
      at: list.find((p) => p.lat !== null), put: `Put ${list.length > 1 ? 'them' : 'it'} here`, shown: fill,
    });
    if (at === undefined) return toast('The topo map is not ready', 'Placing a photo needs it. Try again in a moment.');
    if (at) { for (const p of list) { p.lat = tidy(at.lat); p.lon = tidy(at.lon); } keep(); }
    go(ui.open);
    if (at) { toast(`${plural(list.length, 'photo')} placed`, where(list[0])); show('focus', at.lat, at.lon); }
  }

  // ---- Looking at one ----------------------------------------------------
  const box = $('viewer');
  let line = [], now = 0, big = '';
  function look(ids, id) {
    line = ids.map((x) => state.photos.find((p) => p.id === x)).filter(Boolean);
    now = Math.max(0, line.findIndex((p) => p.id === id));
    if (!line.length) return;
    if (!box.open) box.showModal();
    step(0);
  }
  async function step(by) {
    now = (now + by + line.length) % line.length;
    const p = line[now], img = $('v-img');
    img.alt = p.note || `Photo: ${told(p)}`;
    $('v-told').textContent = told(p);
    $('v-cap').value = p.note;
    $('v-count').textContent = line.length > 1 ? `${now + 1} of ${line.length}` : '';
    for (const b of box.querySelectorAll('[data-step]')) b.hidden = line.length < 2;
    img.removeAttribute('src');
    $('v-msg').textContent = '';
    const small = await thumbUrl(p.id);
    if (line[now] !== p) return;
    if (small) img.src = small;
    const full = await fullPicture(p.id);
    if (line[now] !== p) return;
    URL.revokeObjectURL(big);
    big = full ? URL.createObjectURL(full) : '';
    if (full) img.src = big;
    else $('v-msg').textContent = navigator.onLine ? 'The full photo is not here yet. It comes once the device that added it has synced.' : 'The full photo needs reception the first time.';
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'), p = line[now];
    if (!b) return;
    if (b.dataset.step) return step(+b.dataset.step);
    box.close();
    if ('vplace' in b.dataset) place([p.id]);
    if ('vdrop' in b.dataset && confirm('Delete this photo from the site? The original on your phone is not touched.')) {
      state.photos.splice(state.photos.indexOf(p), 1);
      forgetPhoto(p.id).catch(() => {}).then(() => { keep(); draw(); });
    }
  });
  box.addEventListener('close', () => { line = []; $('v-img').removeAttribute('src'); URL.revokeObjectURL(big); big = ''; });
  box.addEventListener('keydown', (e) => { if (e.target.id !== 'v-cap' && /^Arrow(Left|Right)$/.test(e.key)) step(e.key === 'ArrowLeft' ? -1 : 1); });
  $('v-cap').addEventListener('input', (e) => { line[now].note = e.target.value; keep(); });
  let from = null;
  $('v-img').addEventListener('pointerdown', (e) => { from = e.clientX; });
  addEventListener('pointerup', (e) => { if (from !== null && line.length > 1 && Math.abs(e.clientX - from) > 50) step(e.clientX > from ? -1 : 1); from = null; });

  // ---- Google Takeout ----------------------------------------------------
  const found = { list: [], on: new Set(), busy: null, text: '' };
  const linesOf = async (id) => [...(await loadRange(id)).edges.map((e) => decode(e.line)), ...guides(id).map((r) => r.points)];
  const foundName = (f) => f.near ??= nameFor(f);
  const nameFor = (f) => { const { hut, m } = nearestHut(huts, f.lat, f.lon); return m < 5000 ? hut.name : areaCalled(photoRegion(f)) ?? 'Your tramps'; };
  const picks = () => `<button class="go" data-addfound ${found.on.size ? '' : 'disabled'}>Add ${plural(found.on.size, 'photo')}</button>`;
  function takeoutView() {
    const groups = new Map();
    if (!found.busy) for (const [i, f] of found.list.entries()) { const k = photoDay(f); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
    return `<button class="back" data-photos>All photos</button><h2>Find my tramping photos</h2>
      ${found.text ? `<div class="msg" role="status" id="t-say">${found.text}</div>` : ''}
      ${found.busy ? '<button class="alt" data-stopfind>Stop</button>' : found.list.length ? `<p>Tap the ones to add. Nothing is copied until you press Add.</p>
        ${[...groups].sort(([a], [b]) => b.localeCompare(a)).map(([d, ids]) => `<div class="found"><h3>${d ? when(d) : 'No date'}<small> near ${esc([...new Set(ids.map((i) => foundName(found.list[i])))].slice(0, 2).join(' and '))}</small></h3><button class="link" data-foundday="${ids.join()}">${ids.every((i) => found.on.has(i)) ? 'None' : 'All'} of these</button>
          <div class="shots">${ids.map((i) => `<button data-found="${i}" aria-pressed="${found.on.has(i)}" aria-label="${esc(found.list[i].name)}"><img data-foundthumb="${i}" alt=""></button>`).join('')}</div></div>`).join('')}
        <div class="stick" id="t-add">${picks()}</div>`
      : `<p>Google no longer lets other sites search your photos, but it will give you a copy of them. This page looks through that copy on your own computer and picks out the ones taken near a hut or track in any area, or during one of your recorded tramps. Only the ones you choose are added.</p>
        <ol><li>Open <a href="https://takeout.google.com/" target="_blank" rel="noopener">Google Takeout</a>, choose Deselect all, then tick Google Photos.</li><li>To make it smaller, choose only the yearly albums with tramps in them.</li><li>Ask for zip files. Google emails you when they are ready, which can take hours or days.</li><li>Download them all to a computer and choose them here together.</li></ol>
        ${state.tramps.length ? '' : '<p><strong>There are no recorded tramps on this device.</strong> Photos with no place saved are found by matching their times to your tramps, so sign in or add your tramps on the Garmin tab first.</p>'}
        <button class="go" data-zips>Choose Takeout zips</button>`}`;
  }
  const redraw = () => { if (ui.open?.takeout) { draw(); watchFound(); } };
  async function search(files) {
    const stop = new AbortController();
    Object.assign(found, { list: [], on: new Set(), busy: stop, text: '<p>Reading the zips…</p>' });
    redraw();
    try {
      const { searchTakeout } = await import('./takeout.js');
      let already = 0;
      const seen = new Set(), finder = trampFinder({ huts, tramps: state.tramps, linesOf });
      const base = (f) => f.name.replace(/-edited(?=[.(])/, ''); // Google keeps an edited copy beside the original, and one in each album
      const { photos, unplaced, alone } = await searchTakeout(files, finder.check, {
        signal: stop.signal,
        onFind: (f) => { const k = `${f.t}/${base(f)}`; if (have(f.t, f.name)) already++; else if (!seen.has(k)) { seen.add(k); found.list.push(f); } },
        onStep: (done, total) => { found.text = `<p>Looked at ${done.toLocaleString('en-NZ')} of ${total.toLocaleString('en-NZ')} files. ${plural(found.list.length, 'photo')} found.</p>`; if ($('t-say')) $('t-say').innerHTML = found.text; },
      });
      found.list.sort((a, b) => a.t - b.t);
      found.text = `<p>${found.list.length ? `Found ${plural(found.list.length, 'photo')} near huts and tracks or on your recorded tramps, from ${photos.toLocaleString('en-NZ')}.` : `None of these ${photos.toLocaleString('en-NZ')} photos were taken near a hut or track, or on a recorded tramp.`}${already ? ` ${already} more are already on the site.` : ''}${unplaced ? ` ${unplaced.toLocaleString('en-NZ')} have no place saved and were not taken on a recorded tramp, so they could not be matched.` : ''}</p>`;
      if (alone) found.text += `<p>For ${alone.toLocaleString('en-NZ')} of those, Google's note of when and where was not in these zips. If your export came in several parts, choose them all together.</p>`;
      const missed = [...finder.missed].map(areaCalled);
      if (missed.length) found.text += `<p><strong>The tracks did not load for ${esc(missed.join(', '))}.</strong> Photos near a track there may be missing from this list. Search again when you have a connection.</p>`;
    } catch (e) { found.list = []; found.text = e.name === 'AbortError' ? '' : `<p>${esc(e.message)}</p>`; }
    found.busy = null;
    redraw();
  }
  let watcher = null;
  function watchFound() { // makes each small picture only when it scrolls into sight
    watcher?.disconnect();
    watcher = new IntersectionObserver((list) => { for (const { target, isIntersecting } of list) if (isIntersecting) { watcher.unobserve(target); preview(target); } }, { root: $('body'), rootMargin: '300px' });
    for (const img of document.querySelectorAll('[data-foundthumb]')) watcher.observe(img);
  }
  let turn = Promise.resolve();
  function preview(img) { // one at a time: full-size photos take a lot of memory to open
    const f = found.list[img.dataset.foundthumb];
    turn = turn.then(async () => {
      if (!img.isConnected && !f.url) return;
      f.url ??= URL.createObjectURL(await shrink(await f.load(), 360, 0.7));
      img.src = f.url;
    }).catch(() => img.closest('button').classList.add('gone'));
  }
  async function addFound() {
    const list = [...found.on].map((i) => found.list[i]), added = new Map(); // area -> how many went in there
    let failed = 0, n = 0;
    for (const f of list) {
      found.text = `<p>Adding ${++n} of ${list.length}…</p>`;
      if ($('t-say')) $('t-say').innerHTML = found.text;
      try { const r = photoRegion(await store(await f.load(), { ...f, file: f.name })); if (r) added.set(r, (added.get(r) ?? 0) + 1); } catch { failed++; }
      if (n % 10 === 0) keep();
    }
    keep();
    found.list.forEach((f) => f.url && URL.revokeObjectURL(f.url));
    Object.assign(found, { list: [], on: new Set(), text: '' });
    go({ photos: true });
    toast(`${plural(list.length - failed, 'photo')} added`, failed ? `${failed} could not be read. Photos in HEIC format may not open in this browser.` : '');
    if (added.size && !added.has(ui.region)) await setRegion([...added].reduce((a, b) => (b[1] > a[1] ? b : a))[0]); // so that some of them are there to see
  }

  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.photo) { const all = [...b.closest('#body, .shots').querySelectorAll('[data-photo]')].map((x) => x.dataset.photo); look(all, d.photo); }
    else if ('photos' in d) go({ photos: true });
    else if (d.photoarea) setRegion(d.photoarea);
    else if ('snap' in d) choose('snap');
    else if ('pickphotos' in d) choose('photos');
    else if ('pickfiles' in d) choose('files');
    else if (d.place) place(d.place.split(','));
    else if (d.placehut) { const [id, h] = d.placehut.split(','), hut = huts.find((x) => x.id === h), p = state.photos.find((x) => x.id === id); p.lat = hut.lat; p.lon = hut.lon; keep(); draw(); toast('Photo placed', hut.name); }
    else if ('takeout' in d) { go({ takeout: true }); watchFound(); }
    else if ('zips' in d) { const el = document.createElement('input'); el.type = 'file'; el.multiple = true; el.accept = '.zip'; el.onchange = () => el.files.length && search([...el.files]); el.click(); }
    else if ('stopfind' in d) found.busy?.abort();
    else if (d.found) { const i = +d.found; if (!found.on.delete(i)) found.on.add(i); b.setAttribute('aria-pressed', found.on.has(i)); $('t-add').innerHTML = picks(); }
    else if (d.foundday) { const ids = d.foundday.split(',').map(Number), all = ids.every((i) => found.on.has(i)); for (const i of ids) if (all) found.on.delete(i); else found.on.add(i); redraw(); }
    else if ('addfound' in d) { b.disabled = true; addFound(); }
    else return false;
    return true;
  }
  return { onTramp, view, takeoutView, hutPhotos, pinPhotos, trampPhotos, fill, drawMarks, redrawMarks, refresh, press, add, look, setThumb };
}
