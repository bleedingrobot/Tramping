// Films the 3D map as a tall clip to send: a flight along a tramp, or a slow pass over a whole range.
import { chooseMusic } from './music.js';
import { some } from './shots.js';
import { nzTime, sunAt } from './sun.js';

const W = 720, H = 1280, END = 4; // the picture, and seconds on the closing card
const SHOT = 2.6; // seconds the walker waits for each photo
const CARD = 772; // how far down a hut's card sits: just under the walker, just above the figures
const FACE = '"Barlow Condensed","Arial Narrow",sans-serif';
const TYPES = ['video/mp4;codecs=avc1.4D401F', 'video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
const WITH_SOUND = ['video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']; // AAC first: every phone and chat app plays it
export const filmType = (sound = false) => (globalThis.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? (sound ? WITH_SOUND : TYPES).find((t) => MediaRecorder.isTypeSupported(t)) ?? null : null);

/** Seconds of flying for a tramp: long ones and ones of several days get longer, but nobody watches a long clip. */
export const lengthOf = (km, days = 1) => Math.round(Math.min(26, Math.max(12, 9 + km * 0.35))) + 5 * Math.min(6, days - 1);

/** Seconds a tramp's video lasts with this many photos in it. */
export const clipSecs = (km, photos, days) => lengthOf(km, days) + photos * SHOT + END;

const ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const picture = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

/** music() says whether to ask for a track first. */
export function createFilm({ box, map, download, trouble, begin, ended, music = () => false }) {
  let on = false, stop = null;

  function shade(cx, low) { // darkens the top and bottom so the words read
    let g = cx.createLinearGradient(0, 0, 0, 330);
    g.addColorStop(0, 'rgba(13,28,21,.82)'); g.addColorStop(1, 'rgba(13,28,21,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, 330);
    g = cx.createLinearGradient(0, H - low, 0, H);
    g.addColorStop(0, 'rgba(13,28,21,0)'); g.addColorStop(0.7, 'rgba(13,28,21,.88)'); cx.fillStyle = g; cx.fillRect(0, H - low, W, low);
  }
  /** Writes a name as large as fits, over two lines if it is long. Returns the next free height. */
  function title(cx, text, y, size = 92) {
    cx.fillStyle = '#f3e6c4'; cx.textBaseline = 'alphabetic';
    const words = text.toUpperCase().split(' ');
    let lines = [words.join(' ')];
    cx.font = `700 ${size}px ${FACE}`;
    if (cx.measureText(lines[0]).width > W - 88 && words.length > 1) {
      const cut = words.map((_, i) => i).slice(1).sort((a, b) => Math.abs(words.slice(0, a).join(' ').length - words.slice(a).join(' ').length) - Math.abs(words.slice(0, b).join(' ').length - words.slice(b).join(' ').length))[0];
      lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
    }
    const wide = Math.max(...lines.map((l) => cx.measureText(l).width)), s = Math.min(size, size * (W - 88) / wide);
    cx.font = `700 ${s}px ${FACE}`;
    for (const l of lines) { y += s * 0.92; cx.fillText(l, 44, y); }
    return y;
  }
  const small = (cx, text, y, size = 34, colour = '#f3e6c4') => { cx.fillStyle = colour; cx.font = `600 ${size}px ${FACE}`; cx.fillText(text, 44, y, W - 88); };
  function figures(cx, list, y) {
    const wide = (W - 88) / list.length;
    list.forEach(([n, t], i) => {
      cx.fillStyle = '#f3e6c4'; cx.font = `700 60px ${FACE}`; cx.fillText(n, 44 + i * wide, y, wide - 14);
      cx.fillStyle = '#b9c4a6'; cx.font = `600 28px ${FACE}`; cx.fillText(t, 44 + i * wide, y + 34, wide - 14);
    });
  }
  function pins(cx, spots) {
    for (const s of spots.sort((a, b) => b.d - a.d)) {
      cx.save(); cx.translate(s.x, s.y); cx.scale(1.5, 1.5);
      cx.beginPath(); cx.moveTo(0, -10); cx.lineTo(-11, 0); cx.lineTo(-7.5, 0); cx.lineTo(-7.5, 9); cx.lineTo(7.5, 9); cx.lineTo(7.5, 0); cx.lineTo(11, 0); cx.closePath();
      cx.fillStyle = s.bagged ? '#f2622e' : '#14281f'; cx.fill(); cx.strokeStyle = s.bagged ? '#fff' : '#f3e6c4'; cx.lineWidth = 1.6; cx.lineJoin = 'round'; cx.stroke(); cx.restore();
      if (!s.name) continue;
      cx.font = `600 25px ${FACE}`; cx.textBaseline = 'middle';
      const w = cx.measureText(s.name).width + 18;
      cx.fillStyle = 'rgba(20,40,31,.85)'; cx.beginPath(); cx.roundRect(s.x + 20, s.y - 17, w, 34, 4); cx.fill();
      cx.fillStyle = '#f3e6c4'; cx.fillText(s.name, s.x + 29, s.y + 1); cx.textBaseline = 'alphabetic';
    }
  }
  /** A hut's card slides in under the walker as the tramp goes by. `lift` runs from 0 to 1 as it fades over to a place above them, for when the dot comes too low. */
  function painting(cx, art, name, t, lift) {
    if (!art) return;
    const a = Math.min(ease(t / 0.35), ease((2.6 - t) / 0.35));
    if (a <= 0) return;
    const h = 160, w = h * art.width / art.height;
    cx.save(); cx.font = `700 42px ${FACE}`;
    const text = Math.min(cx.measureText(name).width, W - 88 - w - 64), all = w + text + 64, x = W - (all + 44) * a + (1 - a) * 30, y = lift < 0.5 ? CARD : 300;
    cx.globalAlpha = a * Math.abs(1 - 2 * lift); cx.shadowColor = 'rgba(0,0,0,.45)'; cx.shadowBlur = 24; cx.fillStyle = '#f3e6c4'; cx.fillRect(x, y, all, h + 20); cx.shadowBlur = 0;
    cx.drawImage(art, x + 10, y + 10, w, h); cx.fillStyle = '#14281f'; cx.textBaseline = 'middle'; cx.fillText(name, x + w + 32, y + h / 2 + 12, text); cx.restore();
  }
  /** A photo from the walk, as a print laid over the map. a runs from 0 to 1 as it comes and goes. */
  function print(cx, { art, note }, a, k) {
    const s = Math.min((W - 120) / art.width, 640 / art.height), w = art.width * s, h = art.height * s, foot = note ? 74 : 16;
    cx.save(); cx.globalAlpha = 0.45 * a; cx.fillStyle = '#0d1c15'; cx.fillRect(0, 0, W, H); cx.globalAlpha = a;
    cx.translate(W / 2, 650); cx.rotate((k % 2 ? 0.022 : -0.022) * a); cx.scale(0.9 + 0.1 * a, 0.9 + 0.1 * a);
    cx.shadowColor = 'rgba(0,0,0,.5)'; cx.shadowBlur = 36; cx.fillStyle = '#fffdf6'; cx.fillRect(-w / 2 - 16, -h / 2 - 16, w + 32, h + 16 + foot); cx.shadowBlur = 0;
    cx.drawImage(art, -w / 2, -h / 2, w, h);
    if (note) {
      cx.fillStyle = '#14281f'; cx.font = `600 34px ${FACE}`; cx.textAlign = 'center';
      let text = note;
      while (text.length > 1 && cx.measureText(text).width > w) text = `${text.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
      cx.fillText(text, 0, h / 2 + 48);
    }
    cx.restore();
  }
  /** Draws the middle of a picture to fill a box. */
  function fill(cx, a, x, y, w, h) {
    const s = Math.max(w / a.width, h / a.height), sw = w / s, sh = h / s;
    cx.drawImage(a, (a.width - sw) / 2, (a.height - sh) / 2, sw, sh, x, y, w, h);
  }
  /** A photo made small enough that several can be held at once, or null if it can't be had. */
  async function shrunk(shot) {
    try {
      const full = await createImageBitmap(await shot.load()), s = Math.min(1, 900 / Math.max(full.width, full.height));
      if (s === 1) return { ...shot, art: full };
      const c = document.createElement('canvas');
      c.width = Math.round(full.width * s); c.height = Math.round(full.height * s);
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high'; cx.drawImage(full, 0, 0, c.width, c.height); full.close();
      return { ...shot, art: c };
    } catch { return null; }
  }
  /** pictures: [{ art, name }], the huts of a tramp with their names, or photos without. */
  function closing(cx, k, name, line, list, pictures) {
    cx.fillStyle = `rgba(20,40,31,${0.95 * ease(k * 3)})`; cx.fillRect(0, 0, W, H);
    cx.save(); cx.globalAlpha = ease(k * 3 - 0.35);
    let y = title(cx, name, 250, 112);
    y += 52; small(cx, line, y, 38, '#ffd0b8');
    y += 110; figures(cx, list, y);
    const across = pictures.length > 4 ? 3 : 2, w = (W - 88 - 20 * (across - 1)) / across, h = w * 0.725;
    pictures.forEach((p, i) => {
      const x = 44 + (i % across) * (w + 20), top = y + 84 + Math.floor(i / across) * (h + 20);
      if (p.art) fill(cx, p.art, x, top, w, h); else { cx.fillStyle = '#2b4a3a'; cx.fillRect(x, top, w, h); }
      if (!p.name) return;
      cx.fillStyle = 'rgba(20,40,31,.85)'; cx.fillRect(x, top + h - 38, w, 38);
      cx.fillStyle = '#f3e6c4'; cx.font = `600 27px ${FACE}`; cx.fillText(p.name, x + 10, top + h - 10, w - 20);
    });
    cx.restore();
  }

  /** shot: { name, line, figures, huts: [{id, name}], file, ask(box): asks which photos go in and gives [{at, note, load}], or null to stop, and either tramp {points, m, visits, profile, days: [{i, line}], where each day starts and what to write over it} or range {region, lat, lon} } */
  async function make(shot) {
    if (on || !box.hidden) return;
    if (!filmType()) return trouble('No video on this browser', 'Try Chrome, Edge or Safari, up to date.');
    box.hidden = false;
    const picked = shot.ask ? await shot.ask(box) : [];
    if (!picked) return close();
    const tune = music() ? await chooseMusic(box, trouble) : { id: '', player: null };
    if (!tune) return close();
    const { player } = tune, type = filmType(!!player) ?? filmType();
    on = true; begin();
    box.innerHTML = '<div class="reel"><canvas width="720" height="1280"></canvas><p role="status">Filming. Keep this page open.</p><div class="bar"><i class="y"></i></div><button class="alt" data-cancel>Cancel</button></div>';
    box.querySelector('[data-cancel]').onclick = () => finish(null);
    box.focus();
    const cv = box.querySelector('canvas'), cx = cv.getContext('2d', { alpha: false }), bar = box.querySelector('i');
    cx.fillStyle = '#14281f'; cx.fillRect(0, 0, W, H);
    let rec = null, tail = 0, clock = 0, over = false, seen = [], tick = null, lit = null, shots = [], up = null, shown = 0, due = false;
    const secs = shot.tramp ? lengthOf(shot.tramp.m.km.at(-1), shot.tramp.days.length) : 13, mid = map().light;

    function finish(blob) {
      if (over) return;
      over = true; stop = null;
      document.removeEventListener('visibilitychange', rest);
      map().film(null); map().fly.stop(); map().tour(null);
      if (rec && rec.state !== 'inactive') { rec.onstop = null; rec.stop(); }
      rec?.stream.getTracks().forEach((t) => t.stop());
      player?.end();
      on = false;
      ended(!!shot.range && !mid);
      if (blob) show(blob, shot, !!player); else close();
    }
    const rest = () => { if (!rec) return; player?.wait(document.hidden); if (document.hidden && rec.state === 'recording') rec.pause(); else if (!document.hidden && rec.state === 'paused') rec.resume(); };
    stop = () => finish(null);
    try {
      const arts = await Promise.all(shot.huts.map((h) => picture(h.art)));
      await document.fonts?.load(`700 90px ${FACE}`);
      shots = (await Promise.all(picked.map(shrunk))).filter(Boolean);
      if (over) return;
      // It ends on the huts of the tramp, then its photos if there is room.
      const huts = shot.huts.map((h, i) => ({ id: h.id, name: h.name, art: arts[i] })).filter((h, i, all) => all.findIndex((x) => x.id === h.id) === i);
      const last = shot.tramp ? some(huts, 9) : huts.filter((h) => h.art).map(({ art }) => ({ art }));
      if (last.length < 4) last.push(...some(shots, 4 - last.length).map(({ art }) => ({ art })));
      map().film({ W, H, after(gl, dt, spots, dot) {
        if (over) return;
        clock += dt;
        if (rec?.state === 'inactive') return;
        cx.drawImage(gl, 0, 0, W, H);
        pins(cx, spots);
        if (dot) { cx.beginPath(); cx.arc(dot.x, dot.y, 18, 0, 7); cx.fillStyle = '#f2622e'; cx.fill(); cx.lineWidth = 6; cx.strokeStyle = '#fff'; cx.stroke(); } // again, so no hut covers it
        shade(cx, shot.tramp ? 430 : 260);
        const y = title(cx, shot.name, 40);
        small(cx, (shot.tramp && tick && shot.tramp.days.findLast((d) => d.i <= tick.i)?.line) || shot.line, y + 46);
        if (shot.tramp && tick) {
          const { points, m, visits, profile } = shot.tramp, p = points[tick.i], x0 = 44, w = W - 88, top = H - 210, h = 130;
          figures(cx, [[`${tick.km.toFixed(1)} km`, 'walked'], [p[2] === null ? '–' : `${Math.round(p[2]).toLocaleString('en-NZ')} m`, 'altitude'], [`${Math.round(m.climb[tick.i]).toLocaleString('en-NZ')} m`, 'climbed']], H - 268);
          cx.beginPath(); cx.moveTo(x0, top + h);
          for (const [f, v] of profile) cx.lineTo(x0 + f * w, top + h - v * h);
          cx.lineTo(x0 + w, top + h); cx.closePath();
          cx.fillStyle = 'rgba(243,230,196,.28)'; cx.fill();
          cx.save(); cx.beginPath(); cx.rect(x0, top - 9, w * tick.at, h + 20); cx.clip();
          cx.beginPath(); cx.moveTo(x0, top + h); for (const [f, v] of profile) cx.lineTo(x0 + f * w, top + h - v * h); cx.lineTo(x0 + w, top + h); cx.closePath(); cx.fillStyle = '#f2622e'; cx.fill(); cx.restore();
          cx.fillStyle = 'rgba(20,40,31,.9)'; for (const d of shot.tramp.days.slice(1)) cx.fillRect(x0 + m.km[d.i] / m.km.at(-1) * w - 2, top - 9, 4, h + 9); // the nights
          cx.fillStyle = '#fff'; cx.fillRect(x0 + tick.at * w - 1.5, top - 6, 3, h + 6);
          const low = dot?.y > CARD - 40;
          // Every hut gets its card, in turn. Where they come quickly, the next waits a moment for the last.
          due = visits[seen.length]?.from <= tick.i;
          if (due && !up && rec && !(clock - (seen.at(-1)?.at ?? -9) < 1.6)) { seen.push({ k: seen.length, at: clock, lift: low ? 1 : 0 }); due = false; }
          const s = seen.at(-1);
          if (s) {
            if (low || s.lift > 0) s.lift = Math.min(1, s.lift + dt / 0.3);
            painting(cx, arts[s.k], shot.huts[s.k].name, clock - s.at, s.lift);
          }
          // The walker waits while a photo is up. One that comes with a hut's card waits for the card to go.
          if (up && clock - up.from >= SHOT) { up = null; shown++; map().fly.speed(1); }
          if (!up && !due && rec && shots[shown] && tick.at >= Math.min(0.97, Math.max(0.06, shots[shown].at)) && !(s && clock - s.at < 2.6)) { up = { from: clock }; map().fly.speed(0); }
          if (up) { const t = clock - up.from; print(cx, shots[shown], Math.min(ease(t / 0.35), ease((SHOT - t) / 0.35)), shown); }
        } else if (shot.range) {
          figures(cx, shot.figures, H - 130);
          if (!mid && !lit) lit = map().setSky({ ...sunAt(nzTime(`${new Date().getFullYear()}-03-28`, 7.9 + 2 * Math.min(1, clock / secs)), shot.range.lat, shot.range.lon), weather: 'clear', quick: true }).then(() => { lit = null; }, () => {}); // without the pictures for it, the painted light stays
        }
        const flown = shot.tramp ? tick?.at ?? 0 : Math.min(1, clock / secs);
        if (flown >= 1 && !up && (tail || !(due || shots[shown] || clock - (seen.at(-1)?.at ?? -9) < 1.8))) { tail += dt; player?.level(Math.max(0, 1 - tail / (END - 0.3))); closing(cx, tail / END, shot.name, shot.line, shot.figures, last); }
        bar.style.width = `${Math.min(100, (flown * secs + shown * SHOT + tail) / (secs + shots.length * SHOT + END) * 100)}%`;
        if (!rec && !document.hidden) record();
        else if (tail >= END && rec.state === 'recording') { rec.stop(); }
      } });
      if (shot.tramp) map().fly.start(shot.tramp.points, shot.tramp.m, (t) => { tick = t; }, { secs, far: Math.min(8500, 4300 + shot.tramp.m.km.at(-1) * 60) });
      else map().tour({ secs, far: 25000, from: 0.7, to: 0.4, turn: [0.5, -0.15], tilt: [0.86, 1.08] });
      function record() {
        const parts = [];
        const stream = cv.captureStream(30);
        if (player) { stream.addTrack(player.track()); player.play(tune.id).catch(() => {}); } // loaded already
        rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 7e6, ...(player && { audioBitsPerSecond: 160000 }) });
        rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
        rec.onstop = () => { const blob = new Blob(parts, { type: type.split(';')[0] }); if (blob.size) finish(blob); else { finish(null); trouble('The video did not save', 'Try again, or use another browser.'); } };
        rec.onerror = () => { finish(null); trouble('The video stopped', 'Try again, or use another browser.'); };
        rec.start(1000);
        clock = 0;
      }
      document.addEventListener('visibilitychange', rest);
    } catch (e) { console.warn(e); finish(null); trouble('The video did not start', 'Try again, or use another browser.'); }
  }

  let url = '';
  function close() { box.hidden = true; box.replaceChildren(); if (url) URL.revokeObjectURL(url); url = ''; }
  function show(blob, shot, sound) {
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm', file = new File([blob], `${shot.file}.${ext}`, { type: blob.type });
    let can = false;
    try { can = !!navigator.canShare?.({ files: [file] }); } catch { /* no sharing here */ }
    url = URL.createObjectURL(blob);
    box.innerHTML = `<div class="reel"><video controls loop playsinline></video><p>${(blob.size / 1e6).toFixed(blob.size < 1e7 ? 1 : 0)} MB</p><div class="pick">${can ? '<button class="go" data-send>Share</button>' : ''}<button class="${can ? 'alt' : 'go'}" data-keep>Save</button><button class="alt" data-done>Done</button></div></div>`;
    const v = box.querySelector('video');
    v.src = url; v.muted = !sound;
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); // some browsers only start a silent one
    box.querySelector('[data-keep]').onclick = () => download(blob, file.name);
    box.querySelector('[data-done]').onclick = close;
    if (can) box.querySelector('[data-send]').onclick = () => navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') trouble('It could not be shared', 'Save it, then send it from your gallery.'); });
    box.querySelector('.go').focus();
  }
  box.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; e.stopPropagation(); if (stop) stop(); else close(); });
  return { make, get on() { return on || !box.hidden; } };
}
