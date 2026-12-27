// The page that asks which photos go in a tramp's video.
import { some } from './shots.js';

export const FEW = 8; // how many go in until someone chooses
export const MOST = 30; // more would make a video too big to send

/** The photos to start with: what was chosen last time for this tramp, or a spread of those in its story. `list` is [{ p, at }], first to last. */
export function startWith(list, { film, cover, inStory }) {
  if (film) return new Set(list.filter((x) => film.includes(x.p.id)).map((x) => x.p.id));
  return new Set(some(list.filter((x) => inStory(x.p)), FEW, (x) => x.p.id === cover).map((x) => x.p.id));
}

const lasts = (s) => { const t = Math.round(s / 5) * 5; return t < 60 ? `${t} seconds` : `${Math.floor(t / 60)} min${t % 60 ? ` ${t % 60} s` : ''}`; };

/**
 * Asks which photos to put in. Gives { ids, changed }, or null if they back out.
 * list(): the photos to choose from, [{ p, at }]. on: ids ticked to begin with. thumb(img, id) puts a picture in.
 * add(files) takes in more from the device and gives their photos. secs(n): how long the video is with n photos.
 */
export function choosePhotos(box, { list, on, thumb, add, secs, label, next }) {
  return new Promise((done) => {
    let changed = false, busy = false, over = false, full = false;
    const count = (n) => `${n} photo${n === 1 ? '' : 's'}`;
    box.innerHTML = `<div class="tunes choose"><h2>Photos for the video</h2><p data-say role="status"></p><div class="both"><button class="link" data-all>Choose all</button><button class="link" data-none>Choose none</button></div>
      <div class="list"><div class="shots"></div></div>
      <button class="alt" data-more>Add photos from this device</button><input type="file" accept="image/*" multiple hidden>
      <div class="pick"><button class="alt" data-cancel>Cancel</button><button class="go" data-next>${next}</button></div></div>`;
    const $ = (s) => box.querySelector(s), grid = $('.shots'), file = $('input'), go = $('[data-next]');
    function draw() {
      const all = list().length;
      for (const b of grid.children) b.setAttribute('aria-pressed', on.has(b.dataset.pickshot));
      $('.both').hidden = !all;
      $('[data-say]').textContent = !all ? 'No photos from this tramp yet. You can add some, or carry on without.'
        : `${full ? `${MOST} is the most a video can hold. ` : 'Tap a photo to add it or leave it out. '}${on.size} of ${count(all)} chosen, so the video lasts about ${lasts(secs(on.size))}.`;
      full = false;
    }
    function lay() {
      grid.innerHTML = list().map(({ p }, i) => `<button data-pickshot="${p.id}" aria-label="${label(p, i)}"><img alt=""></button>`).join('');
      for (const b of grid.children) thumb(b.firstChild, b.dataset.pickshot);
      draw();
    }
    const leave = (answer) => { over = true; done(answer); };
    grid.onclick = (e) => {
      const id = e.target.closest('[data-pickshot]')?.dataset.pickshot;
      if (!id) return;
      if (!on.delete(id)) { if (on.size >= MOST) full = true; else on.add(id); }
      if (!full) changed = true;
      draw();
    };
    $('[data-all]').onclick = () => { const all = list(); on = new Set(some(all, MOST).map((x) => x.p.id)); full = all.length > MOST; changed = true; draw(); };
    $('[data-none]').onclick = () => { on = new Set(); changed = true; draw(); };
    $('[data-more]').onclick = () => file.click();
    file.onchange = async () => {
      if (busy || !file.files.length) return;
      busy = true; go.disabled = $('[data-more]').disabled = true;
      try {
        for (const p of await add([...file.files])) { if (on.has(p.id)) continue; if (on.size >= MOST) full = true; else { on.add(p.id); changed = true; } }
      } finally {
        file.value = ''; busy = false;
        if (!over) { go.disabled = $('[data-more]').disabled = false; lay(); }
      }
    };
    $('[data-cancel]').onclick = () => leave(null);
    go.onclick = () => leave({ ids: [...on], changed });
    lay();
    go.focus({ preventScroll: true });
  });
}
