// Choosing a spot on the topo map by hand: the map moves under a cross in the middle of the screen.
import { distance } from './geo.js';

const $ = (id) => document.getElementById(id);

/** Where this device is, as { lat, lon }, or null. Works without reception, but can take a while. */
export const position = () => new Promise((ok) => {
  if (!navigator.geolocation) return ok(null);
  navigator.geolocation.getCurrentPosition(({ coords: c }) => ok({ lat: c.latitude, lon: c.longitude }), () => ok(null), { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 });
});

export function createPlacer({ ui, topoMap, toast, inSight }) {
  let job = null, opening = false;
  const say = (text) => { const p = $('placer').querySelector('p'); if (p) p.textContent = text; };

  /**
   * Gives the chosen { lat, lon }, null if the person cancels, or undefined if there is no topo map to choose on.
   * top is HTML for the corner, put the main button's words, at where to start, and shown is called once the box is up.
   * With still, it starts on what the map in use already shows, as near in.
   * here is a promise of this device's position ({ lat, lon } or null), to go to unless the map has been moved by then. With still, only if the map shows it.
   */
  async function open({ top = '', put = 'Put it here', at = null, still = false, here = null, shown = () => {} }) {
    if (job || opening) return null;
    opening = true;
    const sight = still ? inSight() : null; // before the topo map comes up, as that moves it
    const wasFlat = document.body.classList.contains('topo'), topo = await topoMap().finally(() => { opening = false; });
    if (!topo) return undefined;
    document.body.classList.add('placing');
    topo.resize();
    if (at) topo.jump(at.lat, at.lon); else if (Number.isFinite(sight?.wide)) topo.lookAt(sight, wasFlat); else topo.setRegion(ui.region);
    $('placer').innerHTML = `${top}<p role="status">${HOW}</p><button class="alt" data-noplace>Cancel</button><button class="go" data-puthere>${put}</button>`;
    shown($('placer'));
    $('placer').querySelector('.go').focus();
    const mine = job = { topo, wasFlat };
    const done = new Promise((ok) => { mine.ok = ok; });
    if (here) goHere(mine, here, sight);
    return done;
  }
  const HOW = 'Move the map until the cross is on the spot, or tap a hut.';
  async function goHere(mine, here, sight) {
    const was = mine.topo.middle(), same = (a, b) => Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lon - b.lon) < 1e-6 && a.zoom === b.zoom;
    say('Finding where you are. You can move the map yourself too.');
    const spot = await here;
    if (job !== mine) return;
    if (!spot || !same(was, mine.topo.middle()) || (sight && distance(spot.lat, spot.lon, sight.lat, sight.lon) > sight.wide / 2)) return say(HOW);
    mine.topo.jump(spot.lat, spot.lon);
    say('The cross is on where you are. Move the map if the spot is somewhere else.');
  }
  function choose(at) {
    const { wasFlat, topo, ok } = job;
    job = null;
    document.body.classList.remove('placing');
    topo.leave(wasFlat);
    ok(at && { lat: at.lat, lon: at.lon });
  }
  $('placer').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !job) return;
    if ('noplace' in b.dataset) return choose(null);
    const at = job.topo.middle();
    if (at.zoom >= 12.5) return choose(at);
    job.topo.jump(at.lat, at.lon); // from far out the cross covers whole valleys
    toast('Now line it up', 'Move the map so the cross is on the spot, then press again.');
  });
  return { open, choose, isPlacing: () => !!job };
}
