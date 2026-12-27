// Photos anywhere on the map: adding them, finding where each was taken, looking at them, and bringing them in from Google Photos.
import { state, newId } from './store.js';
import { account } from './sync.js';
import { distance, regionOf, REGIONS } from './geo.js';
import { dayFinder, nearestHut, placeAt, trampFinder } from './near.js';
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
const AT_HUT = 250, AT_PIN = 100, AT_SPOT = 100; // metres

export function createAlbum({ esc, plural, when, huts, guides, ui, keep, draw, go, toast, show, placer, setRegion, fallName = () => '', dipName = () => '', bridgeName = () => '', caveName = () => '', coastName = () => '', relicName = () => '', treeName = () => '' }) {
  const hutOf = (p) => { if (p.lat === null) return null; const n = nearestHut(huts, p.lat, p.lon); return n.m <= AT_HUT ? n.hut : null; };
  function where(p) {
    if (p.lat === null) return 'No place yet';
    const { hut, m } = nearestHut(huts, p.lat, p.lon);
    return m <= AT_HUT ? hut.name : m < 30000 ? `${m < 1000 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(1)} km`} from ${hut.name}` : `${Math.round(m / 1000)} km from ${hut.name}`;
  }
  const told = (p) => [(p.fall && fallName(p.fall)) || (p.dip && dipName(p.dip)) || (p.bridge && bridgeName(p.bridge)) || (p.cave && caveName(p.cave)) || (p.coast && coastName(p.coast)) || (p.relic && relicName(p.relic)) || (p.tree && treeName(p.tree)) || where(p), p.t && `${when(photoDay(p))}, ${clock(p)}`].filter(Boolean).join('. ');
  const byTime = (list) => [...list].sort((a, b) => a.t - b.t);
  const placed = () => state.photos.filter((p) => p.lat !== null);
  const lost = () => byTime(state.photos.filter((p) => p.lat === null));
  const atHut = (hut) => byTime(state.photos.filter((p) => hutOf(p) === hut));
  const atPin = (pin) => byTime(state.photos.filter((p) => p.lat !== null && distance(p.lat, p.lon, pin.lat, pin.lon) < AT_PIN));
  /** The ones taken of a waterfall, hot spring, swimming spot, cave, lighthouse, shipwreck, giant tree or bridge from its page, and any others from right beside it. as: 'fall', 'dip', 'cave', 'coast', 'tree' or 'bridge'. */
  const ofSpot = (s, as) => byTime(state.photos.filter((p) => (p[as] ? p[as] === s.key : p.lat !== null && distance(p.lat, p.lon, s.lat, s.lon) < AT_SPOT)));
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
  const pickers = (small, snap = 'Take a photo') => `<div class="pick">${matchMedia('(pointer:coarse)').matches ? `<button class="alt" data-snap>${snap}</button>` : ''}<button class="${small ? 'alt' : 'go'}" data-pickphotos>${small ? 'Add photos' : 'Choose photos'}</button></div>`;
  function hutPhotos(hut) {
    const list = atHut(hut);
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true)}`;
  }
  function pinPhotos(pin) {
    const list = atPin(pin);
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true)}`;
  }
  function fallPhotos(f) {
    const list = ofSpot(f, 'fall');
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true, 'Take a photo of this waterfall')}`;
  }
  const cavePhotos = (c) => dipPhotos(c, 'cave');
  function dipPhotos(d, as = 'dip') {
    const list = ofSpot(d, as);
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true, 'Take a photo of this place')}`;
  }
  function coastPhotos(c) {
    const list = ofSpot(c, 'coast');
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true, `Take a photo of this ${c.light ? 'lighthouse' : 'wreck'}`)}`;
  }
  function treePhotos(t) {
    const list = ofSpot(t, 'tree');
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true, 'Take a photo of this tree')}`;
  }
  function relicPhotos(d) {
    const list = ofSpot(d, 'relic');
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true, 'Take a photo of this place')}`;
  }
  function bridgePhotos(b) {
    const list = ofSpot(b, 'bridge');
    return `<h3>Photos</h3>${list.length ? grid(list) : ''}${pickers(true, `Take a photo of this ${b.kind === 'cable' ? 'cableway' : 'bridge'}`)}`;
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
      : `<p><small>${plural(n, 'photo')} only on this device. Sign in from Settings to back them up and see them everywhere.</small></p>`;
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
    const fall = ui.open?.fall ?? null, dip = ui.open?.dip ?? null, bridge = ui.open?.bridge ?? null, cave = ui.open?.cave ?? null, coast = ui.open?.coast ?? null, relic = ui.open?.relic ?? null, tree = ui.open?.tree ?? null, hut = ui.open?.hut ?? (fall ? { ...fall, name: fallName(fall.key) } : dip ? { ...dip, name: dipName(dip.key) } : bridge ? { ...bridge, name: bridgeName(bridge.key) } : cave ? cave : coast ? { ...coast, name: coastName(coast.key) } : relic ? relic : tree ? tree : ui.open?.pin ? { ...ui.open.pin, name: 'this track note' } : null);
    el.onchange = () => { if (el.files.length) add([...el.files], { hut, fall, dip, bridge, cave, coast, relic, tree, snapped: kind === 'snap' }); };
    el.click();
  }
  const tidy = (n) => (n === null ? null : +n.toFixed(6));
  const have = (t, file) => t && file && state.photos.find((p) => p.t === t && p.file === file);
  async function store(blob, { t, lat, lon, file, note = '', guess = false, fall = null, dip = null, bridge = null, cave = null, coast = null, relic = null, tree = null, takeout = false }) {
    const id = newId();
    await keepPhoto(id, blob, { takeout });
    state.photos.push({ id, t, lat: tidy(lat), lon: tidy(lon), note, file, ...(guess && { guess }), ...(takeout && { takeout }), ...(fall && { fall: fall.key }), ...(dip && { dip: dip.key }), ...(bridge && { bridge: bridge.key }), ...(cave && { cave: cave.key }), ...(coast && { coast: coast.key }), ...(relic && { relic: relic.key }), ...(tree && { tree: tree.key }) });
    return state.photos.at(-1);
  }
  /** bridge: the bridge or cableway they are of. relic: the old tramway or mine they are of. fall, dip, cave, coast, tree: the waterfall, hot spring, swimming spot, cave, lighthouse or shipwreck or giant tree they are of. stay: leave the page where it is. Gives the photos, with any that were here before. */
  async function add(files, { hut = null, fall = null, dip = null, bridge = null, cave = null, coast = null, relic = null, tree = null, snapped = false, stay = false } = {}) {
    const from = { photo: 0, tramp: 0, here: 0, hut: 0, none: 0 }, added = [], here = [];
    let failed = 0, linked = 0;
    for (const [i, f] of files.entries()) {
      if (files.length > 1) toast('Adding photos', `${i + 1} of ${files.length}`);
      try {
        const x = await readTaken(f);
        if (snapped && !x.t) x.t = Math.round(Date.now() / 1000);
        const had = have(x.t, f.name);
        if (had) { here.push(had); for (const [as, s] of [['fall', fall], ['dip', dip], ['bridge', bridge], ['cave', cave], ['coast', coast], ['relic', relic], ['tree', tree]]) if (s && had[as] !== s.key) { had[as] = s.key; linked++; } continue; }
        let how = 'photo', at = x.lat === null ? null : x;
        if (!at) { how = 'tramp'; at = placeAt(state.tramps, x.t); }
        if (!at && (snapped || (x.t && Math.abs(Date.now() / 1000 - x.t) < 900))) { how = 'here'; at = await (nowAt ??= position()); }
        if (!at && hut) { how = 'hut'; at = hut; }
        if (!at) how = 'none';
        added.push(await store(f, { t: x.t, lat: at?.lat ?? null, lon: at?.lon ?? null, file: f.name, fall, dip, bridge, cave, coast, relic, tree }));
        from[how]++;
      } catch (e) { console.warn('Photo not added', e); failed++; }
    }
    nowAt = null;
    if (added.length || linked) keep();
    const bits = [
      from.photo && `${from.photo} placed from the photo itself`, from.tramp && `${from.tramp} placed from your recorded tramp`,
      from.here && `${from.here} placed where you are`, from.hut && `${from.hut} placed at ${hut?.name}`,
      from.none && `${from.none} with no place, ready for you to set`, here.length && `${here.length} already here`, failed && `${failed} could not be read`,
    ].filter(Boolean);
    toast(added.length ? `${plural(added.length, 'photo')} added` : 'No photos added', bits.join('. '));
    if (stay) { if (added.length) draw(); return [...added, ...here]; }
    if ((fall && ui.open?.fall === fall) || (dip && ui.open?.dip === dip) || (bridge && ui.open?.bridge === bridge) || (cave && ui.open?.cave === cave) || (coast && ui.open?.coast === coast) || (relic && ui.open?.relic === relic) || (tree && ui.open?.tree === tree)) return added.length || linked ? draw() : undefined; // they are on this page wherever they were taken from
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
    if (at) { for (const p of list) { p.lat = tidy(at.lat); p.lon = tidy(at.lon); delete p.guess; } keep(); }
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
    if ('vdrop' in b.dataset && confirm(`Delete this photo from the site? ${p.takeout ? 'No second copy is kept here, but the original in Google Photos' : 'The original on your phone'} is not touched.`)) {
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
  const found = { list: [], on: new Set(), busy: null, text: '', why: '' }, nz = (n) => n.toLocaleString('en-NZ');
  const linesOf = async (id) => [...(await loadRange(id)).edges.map((e) => decode(e.line)), ...guides(id).map((r) => r.points)];
  const foundName = (f) => f.near ??= nameFor(f);
  const nameFor = (f) => { const { hut, m } = nearestHut(huts, f.lat, f.lon); return m < 5000 ? hut.name : areaCalled(photoRegion(f)) ?? 'Your tramps'; };
  const picks = () => `<button class="go" data-addfound ${found.on.size ? '' : 'disabled'}>Add ${plural(found.on.size, 'photo')}</button>`;
  function foundDays(list) { // list: numbers in found.list
    const groups = new Map();
    for (const i of list) { const k = photoDay(found.list[i]); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
    return [...groups].sort(([a], [b]) => b.localeCompare(a)).map(([d, ids]) => `<div class="found"><h3>${d ? when(d) : 'No date'}<small> near ${esc([...new Set(ids.map((i) => foundName(found.list[i])))].slice(0, 2).join(' and '))}</small></h3><button class="link" data-foundday="${ids.join()}">${ids.every((i) => found.on.has(i)) ? 'None' : 'All'} of these</button>
          <div class="shots">${ids.map((i) => `<button data-found="${i}" aria-pressed="${found.on.has(i)}" aria-label="${esc(found.list[i].name)}"><img data-foundthumb="${i}" alt=""></button>`).join('')}</div></div>`).join('');
  }
  function takeoutView() {
    const sure = [], maybe = [], choose = '<button class="go" data-zips>Choose Takeout zips</button><button class="link" data-zipfolder>Zips already opened? Choose the folder instead</button>';
    for (const [i, f] of found.list.entries()) (f.guess ? maybe : sure).push(i);
    return `<button class="back" data-photos>All photos</button><h2>Find my tramping photos</h2>
      ${found.text ? `<div class="msg" role="status" id="t-say">${found.text}</div>` : ''}${found.why}
      ${found.busy ? '<button class="alt" data-stopfind>Stop</button>' : found.list.length ? `<p>Tap the ones to add. Nothing is copied until you press Add.</p>
        ${foundDays(sure)}
        ${maybe.length ? `<h2>The date fits</h2><p>These ${nz(maybe.length)} have no location, but were taken on the day of a tramp or hut visit in your record, or soon before or after a photo above. Some may be from home. Their places are a guess, and you can move any of them later.</p>${foundDays(maybe)}` : ''}
        <div class="stick" id="t-add">${picks()}</div>`
      : `<p>Google no longer lets other sites search your photos, but it will give you a copy of them. This page looks through that copy on your own computer and picks out the ones taken near a hut or track in any area, or during one of your recorded tramps. Photos with no location are matched by date. Only the ones you choose are added.</p>
        <ol><li>Open <a href="https://takeout.google.com/" target="_blank" rel="noopener">Google Takeout</a>, choose Deselect all, then tick Google Photos.</li><li>To make it smaller, choose only the yearly albums with tramps in them.</li><li>Ask for zip files. Google emails you when they are ready, which can take hours or days.</li><li>Download them all to a computer and choose them here together. Zips from two Google accounts can go in together too.</li></ol>
        ${state.tramps.length ? '' : '<p><strong>There are no recorded tramps on this device.</strong> Photos with no location are found by matching their times to your tramps, so sign in from Settings or add your tramps from the Tramps tab first.</p>'}
        ${choose}`}`;
  }
  const redraw = () => { if (ui.open?.takeout) { draw(); watchFound(); } };
  /** What became of every photo, in words and year by year. n: the counts. */
  function reasons(n, years) {
    const rows = [
      [n.near, 'near a hut or track, or on a recorded tramp'], [n.day, 'have no location, but the date fits'],
      [n.lost, 'have no location, and no tramp or hut visit in your record is from that day'], [n.off, 'were in a hut area, but not near a hut or track'], [n.away, 'were taken somewhere else'],
      [n.already, 'are already on the site'], [n.twice, 'are second copies, from an album or another account'], [n.bad, 'could not be read'],
    ].filter(([k]) => k);
    const list = [...years].sort(([a], [b]) => (a || '9').localeCompare(b || '9')), tramped = [...new Set(state.tramps.filter((t) => t.points[0][3]).map((t) => photoDay({ t: t.points[0][3] }).slice(0, 4)))].sort().filter((y) => !years.has(y));
    return `<details class="sums" open><summary>What happened to all ${nz(n.photos)} photos</summary><ul>${rows.map(([k, text]) => `<li><b>${nz(k)}</b> ${text}</li>`).join('')}</ul>${n.videos ? `<p>${plural(n.videos, 'video')} passed over.</p>` : ''}
      <table><thead><tr><th scope="col">Year<th scope="col">Photos<th scope="col">No location<th scope="col">Found</thead><tbody>${list.map(([y, c]) => `<tr><th scope="row">${y || 'No date'}<td>${nz(c.all)}<td>${nz(c.none)}<td>${nz(c.found)}`).join('')}</tbody></table>
      ${tramped.length ? `<p><strong>You have recorded tramps from ${tramped.join(', ')}, but these files have no photos from ${tramped.length > 1 ? 'those years' : 'that year'}.</strong> Google splits an export into parts, so check that every zip was chosen.</p>` : ''}</details>`;
  }
  async function search(files) {
    const stop = new AbortController();
    Object.assign(found, { list: [], on: new Set(), busy: stop, text: '<p>Reading the zips…</p>', why: '' });
    redraw();
    try {
      const { searchTakeout } = await import('./takeout.js');
      const best = new Map(), years = new Map(), n = { photos: 0, near: 0, day: 0, lost: 0, off: 0, away: 0, already: 0, moved: 0, twice: 0, bad: 0, alone: 0 }, finder = trampFinder({ huts, tramps: state.tramps, linesOf });
      let hits = 0;
      const same = (t, name) => `${t}/${name.replace(/-edited(?=[.(])/, '')}`; // Google keeps an edited copy beside the original, and one in each album
      const year = (f) => { const y = photoDay(f).slice(0, 4); if (!years.has(y)) years.set(y, { all: 0, none: 0, found: 0 }); return years.get(y); };
      const { videos } = await searchTakeout(files, finder.check, {
        signal: stop.signal,
        onPhoto: (f) => {
          n.photos++;
          if (f.bad) return n.bad++;
          const k = f.t ? same(f.t, f.name) : `${n.photos}`, had = best.get(k);
          if (had) n.twice++;
          if (had && (had.lat != null || f.lat == null)) return; // of two copies, perhaps from two accounts, the one with a location counts
          best.set(k, f);
          hits += !!f.hit - !!had?.hit;
        },
        onStep: (done, total) => { found.text = done ? `<p>Checked ${nz(done)} of ${nz(total)} photos. ${nz(hits)} found so far.</p>` : `<p>Reading Google's notes for ${nz(total)} photos…</p>`; if ($('t-say')) $('t-say').innerHTML = found.text; },
      });
      const here = new Map(state.photos.filter((p) => p.t && p.file).map((p) => [same(p.t, p.file), p])), none = [];
      for (const [k, f] of best) {
        const y = year(f), p = here.get(k);
        y.all++;
        if (f.lat == null) { y.none++; if (!f.noted) n.alone++; }
        if (p) {
          n.already++;
          if (f.lat != null && (p.guess || p.lat === null)) { p.lat = tidy(f.lat); p.lon = tidy(f.lon); delete p.guess; n.moved++; } // now it is known where it was taken
        } else if (f.hit) { n.near++; y.found++; found.list.push({ name: f.name, t: f.t, ...f.hit, load: f.load }); }
        else if (f.lat == null) none.push(f);
        else if (photoRegion(f)) n.off++; else n.away++;
      }
      if (n.moved) keep();
      const guess = dayFinder({ tramps: state.tramps, placed: found.list, visits: state.visits, huts }), more = [];
      for (const f of none) { const at = guess(f.t); if (at) { more.push({ name: f.name, t: f.t, ...at, load: f.load, guess: true }); n.day++; year(f).found++; } else n.lost++; }
      found.list = [...found.list, ...more].sort((a, b) => a.t - b.t);
      found.text = `<p>${found.list.length ? `Found ${plural(found.list.length, 'photo')} that may be from tramps, out of ${nz(n.photos)}${n.near && n.day ? `: ${nz(n.near)} by where they were taken or your recorded tramps, and ${nz(n.day)} by the date` : ''}.` : `None of these ${nz(n.photos)} photos matched a hut, a track or a tramp.`}</p>`;
      if (n.alone) found.text += `<p>For ${nz(n.alone)}, Google's note of when and where was not in these files. If your export came in several parts, choose them all together.</p>`;
      if (n.moved) found.text += `<p>${plural(n.moved, 'photo')} already on the site had no sure place. These files say where, so ${n.moved > 1 ? 'they have' : 'it has'} been moved there.</p>`;
      const missed = [...finder.missed].map(areaCalled);
      if (missed.length) found.text += `<p><strong>The tracks did not load for ${esc(missed.join(', '))}.</strong> Photos near a track there may be missing from this list. Search again when you have a connection.</p>`;
      found.why = n.photos ? reasons({ ...n, videos }, years) : '';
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
      try { const r = photoRegion(await store(await f.load(), { ...f, file: f.name, takeout: true })); if (r) added.set(r, (added.get(r) ?? 0) + 1); } catch { failed++; }
      if (n % 10 === 0) keep();
    }
    keep();
    found.list.forEach((f) => f.url && URL.revokeObjectURL(f.url));
    Object.assign(found, { list: [], on: new Set(), text: '', why: '' });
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
    else if (d.placehut) { const [id, h] = d.placehut.split(','), hut = huts.find((x) => x.id === h), p = state.photos.find((x) => x.id === id); p.lat = hut.lat; p.lon = hut.lon; delete p.guess; keep(); draw(); toast('Photo placed', hut.name); }
    else if ('takeout' in d) { go({ takeout: true }); watchFound(); }
    else if ('zips' in d || 'zipfolder' in d) { const el = document.createElement('input'); el.type = 'file'; el.multiple = true; if ('zips' in d) el.accept = '.zip'; else el.webkitdirectory = true; el.onchange = () => el.files.length && search([...el.files]); el.click(); }
    else if ('stopfind' in d) found.busy?.abort();
    else if (d.found) { const i = +d.found; if (!found.on.delete(i)) found.on.add(i); b.setAttribute('aria-pressed', found.on.has(i)); $('t-add').innerHTML = picks(); }
    else if (d.foundday) { const ids = d.foundday.split(',').map(Number), all = ids.every((i) => found.on.has(i)); for (const i of ids) if (all) found.on.delete(i); else found.on.add(i); redraw(); }
    else if ('addfound' in d) { b.disabled = true; addFound(); }
    else return false;
    return true;
  }
  return { atHut, onTramp, view, takeoutView, hutPhotos, pinPhotos, fallPhotos, dipPhotos, bridgePhotos, cavePhotos, coastPhotos, relicPhotos, treePhotos, trampPhotos, fill, drawMarks, redrawMarks, refresh, press, add, look, setThumb };
}
