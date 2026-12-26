// Where this device is, for both maps. It works without reception, and the position never leaves the device.

const EVERY = 120000; // ms between looks when saving power: about 100 m of walking
const GOOD = 25, SETTLE = 20000, GIVE_UP = 90000; // a look ends once it is this close in metres, or this long after its first position, or with none at all

/**
 * `onFix(fix, go)` gets every position, with go true when the map should travel to it. `onState({on, follow, error})` is for the button.
 * `inView()` says whether anyone can see the map, which only matters when saving power.
 */
export function createGps({ onFix, onState, inView = () => true, geo = globalThis.navigator?.geolocation }) {
  let on = false, watch = null, follow = false, here = null;
  let slow = false, next = 0, end = 0, looked = 0; // saving power: the wait for the next look, what ends this one, and when it began
  const tell = (error = '') => onState({ on, follow, error });
  function place({ coords: c, timestamp }) {
    const first = !here;
    here = { lat: c.latitude, lon: c.longitude, accuracy: c.accuracy, heading: c.speed > 0.5 && Number.isFinite(c.heading) ? c.heading : null, at: timestamp || Date.now() };
    const away = !inNZ(here);
    if (away && follow) { follow = false; tell('You are outside New Zealand, so you are not on these maps.'); }
    onFix(here, first && follow);
  }
  function quiet() {
    clearTimeout(next); clearTimeout(end);
    if (watch !== null) geo.clearWatch(watch);
    watch = null;
  }
  function stop() {
    quiet();
    on = follow = false; here = null;
    onFix(null, false);
    tell();
  }
  /** Turns the receiver on: for good, or when saving power until it has a good position. */
  function listen() {
    quiet();
    looked = Date.now();
    let settling = false;
    if (slow) end = setTimeout(rest, GIVE_UP);
    watch = geo.watchPosition((p) => {
      place(p);
      if (!slow || !on) return;
      if (p.coords.accuracy <= GOOD) rest(); else if (!settling) { settling = true; clearTimeout(end); end = setTimeout(rest, SETTLE); }
    }, (e) => {
      if (e.code === 1) { stop(); tell('Allow location for this site in your browser settings, then try again.'); } else if (!here) tell('No position yet. It can take a few minutes under trees or in a valley.');
    }, { enableHighAccuracy: true, maximumAge: slow ? 0 : 5000, timeout: 30000 });
    tell();
  }
  function rest() {
    quiet();
    next = setTimeout(wake, Math.max(0, looked + EVERY - Date.now()));
    tell();
  }
  /** Looks again if it is time to and the map can be seen. The page calls this when the map comes back into view. */
  function wake() { if (on && slow && watch === null && inView() && Date.now() - looked >= EVERY) listen(); }
  return {
    get here() { return here; },
    get follow() { return follow; },
    get on() { return on; },
    /** Whether a look is under way just now, when saving power. */
    get looking() { return slow && watch !== null; },
    /** The button: find me, then stop. If the map has been moved away since, it comes back to me first. */
    press() {
      if (on && follow) return stop();
      if (!geo) return tell('This browser cannot give its position.');
      if (here && !inNZ(here)) return stop();
      follow = true;
      if (on) { if (here) onFix(here, true); return tell(); }
      on = true;
      listen();
    },
    /** Looks now and then instead of all the time, or goes back to all the time. */
    save(yes) {
      if (slow === yes) return;
      slow = yes;
      if (!on) return;
      if (slow && here) { looked = Date.now(); rest(); } else listen();
    },
    wake,
    /** When saving power and the map is out of sight, a look under way stops. */
    hide() { if (on && slow && watch !== null) { quiet(); looked = 0; tell(); } },
    /** Looks straight away. */
    now() { if (on) listen(); },
    /** The map was moved by hand or sent somewhere else, so it stops following but still shows the position. */
    loose() { if (follow) { follow = false; tell(); } },
  };
}
export const inNZ = ({ lat, lon }) => lat > -47.6 && lat < -34 && lon > 166 && lon < 179;
