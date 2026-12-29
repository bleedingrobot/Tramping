// Follows the mouse over a map, to say what is under it. Looking takes a moment, so it is not done for every move.
const WAIT = 50; // ms between looks

/** Calls look(event) for where the mouse is, at most once every WAIT and always for the last move. Fingers have no pointer to change. */
export function onRest(el, look) {
  let last = null, timer = 0;
  const run = () => { timer = 0; if (last) { const e = last; last = null; look(e); timer = setTimeout(run, WAIT); } };
  el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; last = e; if (!timer) run(); });
  el.addEventListener('pointerleave', () => { last = null; });
}
