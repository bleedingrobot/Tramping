// Low battery mode: a choice for this device that sits over the settings without changing them, so turning it off puts everything back.
const KEY = 'lowbattery', ASKED = 'lowasked';
const recall = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };

const saved = recall(KEY);
export const low = { on: saved?.on === true, dark: saved?.dark !== false };
export function setLow(change) { Object.assign(low, change); store(KEY, low); }

const reduced = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)');
/** Whether nothing should move by itself, in this mode or because the device asks for less movement. */
export const still = () => low.on || !!reduced?.matches;

export const OFFER = 0.2, AGAIN = 0.3; // the share of the battery left when the mode is offered, and what it must charge past to be offered another time
/** What to do about the battery: 'offer' the mode, 'forget' that it was offered, or nothing. */
export function advise({ level, charging }, { on, asked }) {
  if (asked) return level > AGAIN ? 'forget' : '';
  return !on && !charging && level <= OFFER ? 'offer' : '';
}
/** Calls offer(level) once each time the battery runs down to 20%, where the browser tells pages about it (Chrome and Edge do). offer returns false if now is a bad time. */
export async function watchBattery(offer, nav = globalThis.navigator) {
  const battery = await nav?.getBattery?.().catch(() => null);
  if (!battery) return;
  const look = () => {
    const say = advise(battery, { on: low.on, asked: recall(ASKED) === true });
    if (say === 'forget') store(ASKED, false);
    if (say === 'offer' && offer(battery.level) !== false) store(ASKED, true);
  };
  battery.addEventListener('levelchange', look);
  battery.addEventListener('chargingchange', look);
  look();
}
