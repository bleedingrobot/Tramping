// The handle on the panel's edge that makes it wider or narrower, on a computer or tablet. Phones have #grip instead.
// The width kept is the one asked for. style.css (--sheet) holds it to what the window has room for, so it comes back in a larger window.
export const USUAL = 380, LEAST = 320, MAP = 320; // px: the width to start with, the narrowest, and the map that is always left. Also in style.css

/** The widest the panel can be in a window this wide. */
export const most = (window) => Math.max(LEAST, window - MAP);
export const within = (w, window) => Math.round(Math.min(most(window), Math.max(LEAST, w)));

const KEY = 'panelwide';
/** moving() is called at each change while it is dragged, and done() once it is let go. */
export function createWiden({ handle, panel, moving, done }) {
  const root = document.documentElement.style;
  let drag = null;
  const tell = () => { handle.setAttribute('aria-valuemin', LEAST); handle.setAttribute('aria-valuemax', most(innerWidth)); handle.setAttribute('aria-valuenow', Math.round(panel.offsetWidth)); };
  const set = (w) => { root.setProperty('--wide', `${within(w, innerWidth)}px`); tell(); moving(); };
  function keep() {
    try { localStorage.setItem(KEY, parseInt(root.getPropertyValue('--wide'), 10) || USUAL); } catch { /* storage blocked */ }
    done();
  }
  try { const w = +localStorage.getItem(KEY); if (w >= LEAST) root.setProperty('--wide', `${w}px`); } catch { /* storage blocked */ }
  tell();
  handle.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault(); // or the words in the panel would be selected
    drag = { x: e.clientX, w: panel.offsetWidth, moved: false };
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove', (e) => {
    if (!drag || (!drag.moved && Math.abs(e.clientX - drag.x) < 4)) return;
    drag.moved = true;
    set(drag.w + e.clientX - drag.x);
  });
  const letGo = () => { if (drag?.moved) keep(); drag = null; };
  handle.addEventListener('pointerup', letGo);
  handle.addEventListener('pointercancel', letGo);
  handle.addEventListener('dblclick', () => { set(USUAL); keep(); });
  handle.addEventListener('keydown', (e) => {
    const w = { ArrowLeft: panel.offsetWidth - 40, ArrowRight: panel.offsetWidth + 40, Home: LEAST, End: most(innerWidth) }[e.key];
    if (w === undefined) return;
    e.preventDefault(); e.stopPropagation(); // the arrow keys move the map as well
    set(w); keep();
  });
  addEventListener('resize', tell);
}
