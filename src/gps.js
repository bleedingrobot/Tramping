// Where this device is, for both maps. It works without reception, and the position never leaves the device.

/** `onFix(fix, go)` gets every position, with go true when the map should travel to it. `onState({on, follow, error})` is for the button. */
export function createGps({ onFix, onState, geo = globalThis.navigator?.geolocation }) {
  let watch = null, follow = false, here = null;
  const tell = (error = '') => onState({ on: watch !== null, follow, error });
  function place({ coords: c }) {
    const first = !here;
    here = { lat: c.latitude, lon: c.longitude, accuracy: c.accuracy, heading: c.speed > 0.5 && Number.isFinite(c.heading) ? c.heading : null };
    const away = !inNZ(here);
    if (away && follow) { follow = false; tell('You are outside New Zealand, so you are not on these maps.'); }
    onFix(here, first && follow);
  }
  function stop() {
    if (watch !== null) geo.clearWatch(watch);
    watch = here = null; follow = false;
    onFix(null, false);
    tell();
  }
  return {
    get here() { return here; },
    get follow() { return follow; },
    /** The button: find me, then stop. If the map has been moved away since, it comes back to me first. */
    press() {
      if (watch !== null && follow) return stop();
      if (!geo) return tell('This browser cannot give its position.');
      if (here && !inNZ(here)) return stop();
      follow = true;
      if (watch !== null) { if (here) onFix(here, true); return tell(); }
      watch = geo.watchPosition(place, (e) => {
        if (e.code === 1) { stop(); tell('Allow location for this site in your browser settings, then try again.'); } else if (!here) tell('No position yet. It can take a few minutes under trees or in a valley.');
      }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
      tell();
    },
    /** The map was moved by hand or sent somewhere else, so it stops following but still shows the position. */
    loose() { if (follow) { follow = false; tell(); } },
  };
}
export const inNZ = ({ lat, lon }) => lat > -47.6 && lat < -34 && lon > 166 && lon < 179;
