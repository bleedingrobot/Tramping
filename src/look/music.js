// Music to go behind a video: ten tracks made for this site, and the page that chooses one.
export const TRACKS = [
  { id: 'mist', name: 'Morning Mist', kind: 'Ambient', easy: true },
  { id: 'tarn', name: 'Still Tarn', kind: 'Piano and strings', easy: true },
  { id: 'stars', name: 'Tops at Night', kind: 'Space ambient', easy: true },
  { id: 'billy', name: 'Billy Tea', kind: 'Lofi', easy: true },
  { id: 'fireside', name: 'Fireside', kind: 'Folk guitar', easy: true },
  { id: 'river', name: 'River Dub', kind: 'Dub reggae' },
  { id: 'swingbridge', name: 'Swingbridge', kind: 'Dubstep' },
  { id: 'ridge', name: 'Ridge Runner', kind: 'Techno' },
  { id: 'scree', name: 'Scree Slide', kind: 'Drum and bass' },
  { id: 'summit', name: 'Summit Push', kind: 'House' },
];
export const fileOf = (id) => `/music/${id}.mp3`;
const KEY = 'track';
/** The track chosen last time on this device: an id, or '' for none. */
export function lastTrack() {
  let id = null;
  try { id = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  return id === '' || TRACKS.some((t) => t.id === id) ? id : TRACKS[0].id;
}
const remember = (id) => { try { localStorage.setItem(KEY, id); } catch { /* storage blocked */ } };

/** Sound that can be heard and recorded at once. Browsers only allow it from a tap. */
export function createPlayer() {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx(), vol = ctx.createGain(), out = ctx.createMediaStreamDestination(), got = new Map();
  let from = null;
  vol.connect(ctx.destination); vol.connect(out);
  const load = (id) => {
    if (!got.has(id)) {
      const p = fetch(fileOf(id)).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b));
      p.catch(() => got.delete(id)); // so that it can be tried again
      got.set(id, p);
    }
    return got.get(id);
  };
  const quiet = () => { try { from?.stop(); } catch { /* not started */ } from?.disconnect(); from = null; };
  return {
    load, quiet,
    async play(id) {
      const buffer = await load(id);
      quiet();
      from = ctx.createBufferSource(); from.buffer = buffer; from.loop = true; from.connect(vol);
      vol.gain.cancelScheduledValues(0); vol.gain.setValueAtTime(1, ctx.currentTime);
      if (ctx.state === 'suspended') await ctx.resume();
      from?.start();
    },
    /** 1 is full, 0 is silent. */
    level(v) { vol.gain.setTargetAtTime(v, ctx.currentTime, 0.06); },
    wait: (on) => (on ? ctx.suspend() : ctx.resume()).catch(() => {}),
    track: () => out.stream.getAudioTracks()[0],
    end() { quiet(); if (ctx.state !== 'closed') ctx.close().catch(() => {}); },
  };
}

/** Asks for a track. Gives { id, player }, with id '' for no music, or null if they back out. */
export function chooseMusic(box, trouble) {
  return new Promise((done) => {
    let id = lastTrack(), playing = '', player = null, busy = false, over = false;
    const row = (t) => `<button data-track="${t.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="p" d="M8 5v14l11-7z"/><path class="s" d="M7 6h3.5v12H7zm6.5 0H17v12h-3.5z"/></svg><b>${t.name}</b><small>${t.kind}</small></button>`;
    box.innerHTML = `<div class="tunes"><h2>Music for the video</h2><p>Tap a track to hear it.</p>
      <div class="list"><h3>Easy going</h3>${TRACKS.filter((t) => t.easy).map(row).join('')}<h3>High energy</h3>${TRACKS.filter((t) => !t.easy).map(row).join('')}</div>
      <button class="none" data-track=""><b>No music</b></button>
      <div class="pick"><button class="alt" data-cancel>Cancel</button><button class="go" data-make>Make the video</button></div></div>`;
    const rows = [...box.querySelectorAll('[data-track]')], go = box.querySelector('[data-make]');
    const draw = () => rows.forEach((b) => { b.setAttribute('aria-pressed', b.dataset.track === id); b.classList.toggle('on', !!playing && b.dataset.track === playing); });
    const hush = () => { if (document.hidden) { playing = ''; player?.quiet(); draw(); } };
    const lost = () => trouble('The music did not load', 'Try again with reception, or choose No music.');
    function leave(answer) {
      over = true; document.removeEventListener('visibilitychange', hush);
      player?.quiet();
      if (!answer?.player) player?.end();
      done(answer);
    }
    document.addEventListener('visibilitychange', hush);
    for (const b of rows) b.onclick = async () => {
      if (busy) return;
      const next = b.dataset.track, stop = playing === next;
      id = next; playing = stop ? '' : next; player?.quiet(); draw();
      if (!playing) return;
      player ??= createPlayer();
      try { await player?.load(next); if (!over && playing === next) await player?.play(next); } catch { if (!over && playing === next) { playing = ''; draw(); lost(); } }
    };
    box.querySelector('[data-cancel]').onclick = () => leave(null);
    go.onclick = async () => {
      if (busy) return;
      if (!id) { remember(''); return leave({ id: '', player: null }); }
      busy = true; go.disabled = true; playing = ''; player?.quiet(); draw();
      player ??= createPlayer(); // made in the tap itself, or a phone keeps it silent
      try { player?.wait(false); await player?.load(id); if (over) return; remember(id); leave({ id: player ? id : '', player }); } catch { if (over) return; busy = false; go.disabled = false; lost(); }
    };
    draw();
    box.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
    go.focus({ preventScroll: true });
  });
}
