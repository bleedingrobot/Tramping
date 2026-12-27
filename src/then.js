// Then and now: two clubs' old photos of a hut, and someone's own photo of the same view beside each.
// A lost hut's page shows the old ones on their own.
// An old photo is never cropped or changed. Which of someone's photos goes with it is kept on that photo, as photo.then.
import old from './data/then.json' with { type: 'json' };

const src = (o) => `/art/then/${o.hut?.split('/')[0] ?? 'tararua'}/${o.key}.jpg`;
const CLUBS = { ttc: 'Tararua Tramping Club', wtmc: 'Wellington Tramping and Mountaineering Club' };
const picture = (o, esc) => `<img src="${src(o)}" width="${o.width}" height="${o.height}" alt="${esc(o.about)}">`;
const credit = (o, esc) => `<small>${/^Photographer not/.test(o.by) ? o.by : `Photo: ${esc(o.by)}`}, <a href="${esc(o.page)}" target="_blank" rel="noopener">${CLUBS[o.club ?? 'ttc']}</a></small>`;
const alone = (o, esc) => `<figure class="oldpic">${picture(o, esc)}<figcaption>${esc(o.about)}${credit(o, esc)}</figcaption></figure>`;
/** The old photos of a hut that has gone, by its id in lost.json. */
export const lostPictures = (id, esc) => old.filter((o) => o.lost === id).map((o) => alone(o, esc)).join('');
/** The part of a camera picture, w by h, that the old photo's shape cuts from its middle: { x, y, w, h }. */
export function middle(w, h, shape) {
  const cw = Math.min(w, h * shape), ch = cw / shape;
  return { x: (w - cw) / 2, y: (h - ch) / 2, w: cw, h: ch };
}
/** The newest of someone's photos put beside an old one, if there is one. */
export const beside = (key, photos) => photos.filter((p) => p.then === key).sort((a, b) => b.t - a.t)[0] ?? null;

export function createThen({ esc, look, photos, atHut, add, day, keep, redraw, toast, fullPicture, box }) {
  let picking = null, urls = [], stream = null, now = null, busy = false;
  const camera = () => !!navigator.mediaDevices?.getUserMedia && matchMedia('(pointer:coarse)').matches;

  function pair(o, h) {
    const mine = beside(o.key, photos()), all = atHut(h);
    const frame = mine
      ? `<div class="wipe" style="--at:50%;aspect-ratio:${o.width}/${o.height}">${picture(o, esc)}<img class="mine" data-thumb="${mine.id}" data-thenfull="${mine.id}" alt="${esc(mine.note || 'Your photo of the same view')}"><i aria-hidden="true"></i><b>${esc(o.year)}</b><b>${mine.t ? day(mine).slice(0, 4) : 'Now'}</b><input type="range" min="0" max="100" value="50" data-wipe aria-label="Slide between the old photo and yours"></div>`
      : picture(o, esc);
    const acts = mine ? `<button class="link" data-thendrop="${o.key}">Use a different photo</button>`
      : `<div class="pick">${camera() ? `<button class="alt" data-thensnap="${o.key}">Take the same view</button>` : ''}<button class="alt" data-thenpick="${o.key}" aria-expanded="${picking === o.key}">Use one of mine</button></div>
        ${picking === o.key ? `${all.length ? `<p>Your photos from here:</p><div class="shots">${all.map((p) => `<button data-thenuse="${p.id}" aria-label="${esc(p.note || 'Use this photo')}"><img data-thumb="${p.id}" alt=""></button>`).join('')}</div>` : ''}<button class="alt" data-thenadd="${o.key}">${all.length ? 'Choose another photo' : 'Choose a photo'}</button>` : ''}`;
    return `<figure class="oldpic">${frame}<figcaption>${esc(o.about)}${credit(o, esc)}</figcaption>${acts}</figure>`;
  }
  /** The section on a hut's page, or nothing when there is no old photo of it. */
  function section(h) {
    const mine = look.then ? old.filter((o) => o.hut === h.id) : [], rest = mine.filter((o) => !o.retake), large = rest.filter((o) => o.width > 900), more = rest.filter((o) => o.width <= 900);
    if (!mine.length) return '';
    const credits = more.filter((o, i) => more.findIndex((x) => x.by === o.by && x.page === o.page) === i); // one line for each photographer
    return `<h3>Then and now</h3>${mine.filter((o) => o.retake).map((o) => pair(o, h)).join('')}${large.map((o) => alone(o, esc)).join('')}
      ${more.length ? `<div class="thenmore">${more.map((o) => `<figure class="oldpic" style="flex:${(o.width / o.height).toFixed(3)}">${picture(o, esc)}<figcaption>${esc(o.about)}</figcaption></figure>`).join('')}</div><div class="oldpic">${credits.map((o) => credit(o, esc)).join('')}</div>` : ''}`;
  }
  /** Swaps each small picture of someone's own for the full one, once the page is up. */
  async function fill(root) {
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls = [];
    for (const img of root.querySelectorAll('img[data-thenfull]')) {
      const full = await fullPicture(img.dataset.thenfull);
      if (!full || !img.isConnected) continue;
      const u = URL.createObjectURL(full);
      urls.push(u);
      img.removeAttribute('data-thumb'); // so the small one does not come back over it
      img.src = u;
    }
  }
  function link(key, photo) {
    for (const p of photos()) if (p.then === key) delete p.then;
    if (photo) photo.then = key;
    picking = null;
    keep(); redraw();
  }
  function choose(o, h) {
    const el = document.createElement('input');
    el.type = 'file'; el.accept = 'image/*';
    el.onchange = async () => { if (!el.files.length) return; const [p] = await add([...el.files].slice(0, 1), { hut: h, stay: true }); if (p) link(o.key, p); };
    el.click();
  }

  // ---- The camera, with the old photo over it --------------------------------
  function shut() {
    stream?.getTracks().forEach((t) => t.stop());
    stream = now = null;
    box.hidden = true; box.innerHTML = '';
  }
  async function snap(o, h) {
    now = o;
    box.innerHTML = `<div class="stage" style="--shape:${o.width / o.height}"><video playsinline muted></video><img src="${src(o)}" alt=""></div>
      <div class="acts"><p role="status">Line up the old photo with what you see.</p><label>Old photo<input type="range" min="0" max="100" value="50" aria-label="How strongly the old photo shows"></label>
      <div class="pick"><button class="alt" data-shut>Cancel</button><button class="go" data-take disabled>Take photo</button></div></div>`;
    box.hidden = false; box.focus();
    const video = box.querySelector('video'), take = box.querySelector('[data-take]');
    box.querySelector('input').oninput = (e) => { box.querySelector('.stage img').style.opacity = e.target.value / 100; };
    box.querySelector('[data-shut]').onclick = shut;
    take.onclick = () => shoot(video, o, h);
    try {
      const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1440 } } });
      if (now !== o || !video.isConnected) return got.getTracks().forEach((t) => t.stop());
      stream = got; video.srcObject = got; await video.play();
      take.disabled = false;
    } catch { if (now === o && video.isConnected) box.querySelector('p').textContent = 'The camera is switched off for this site. Allow it in the browser\'s settings, or take a photo as usual and choose it with Use one of mine.'; }
  }
  async function shoot(video, o, h) {
    if (busy || !video.videoWidth) return;
    busy = true;
    try {
      const m = middle(video.videoWidth, video.videoHeight, o.width / o.height), cv = document.createElement('canvas');
      cv.width = Math.round(m.w); cv.height = Math.round(m.h);
      cv.getContext('2d').drawImage(video, m.x, m.y, m.w, m.h, 0, 0, cv.width, cv.height);
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.92));
      shut();
      const [p] = await add([new File([blob], `${o.key}-now-${Date.now()}.jpg`, { type: 'image/jpeg' })], { hut: h, snapped: true, stay: true });
      if (p) { link(o.key, p); toast('Then and now', 'Slide across the picture to compare them.'); }
    } finally { busy = false; }
  }

  /** Handles a press on one of its buttons. h: the hut whose page is open. */
  function press(b, h) {
    const d = b.dataset, find = (key) => old.find((o) => o.key === key);
    if (d.thensnap) snap(find(d.thensnap), h);
    else if (d.thenpick) { picking = picking === d.thenpick ? null : d.thenpick; redraw(); }
    else if (d.thenuse) link(picking, photos().find((p) => p.id === d.thenuse));
    else if (d.thenadd) choose(find(d.thenadd), h);
    else if (d.thendrop) { link(d.thendrop, null); picking = d.thendrop; redraw(); }
    else return false;
    return true;
  }
  function input(el) {
    if (!('wipe' in el.dataset)) return false;
    el.parentElement.style.setProperty('--at', `${el.value}%`);
    return true;
  }
  return { section, fill, press, input, shut };
}
