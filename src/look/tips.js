// Press and hold an icon button on a touch screen to read its name. Letting go does not press it.
const BUTTONS = '#tools button,#hud .ic';
const HOLD = 420, LINGER = 1100; // milliseconds

export function holdForNames() {
  let timer = 0, away = 0, held = null;
  const hide = () => { clearTimeout(away); document.querySelector('.tip')?.classList.remove('tip'); };
  addEventListener('pointerdown', (e) => {
    clearTimeout(timer); held = null; hide();
    const b = e.pointerType !== 'mouse' && e.target.closest?.(BUTTONS);
    if (b) timer = setTimeout(() => { held = b; b.classList.add('tip'); navigator.vibrate?.(12); }, HOLD);
  }, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { clearTimeout(timer); if (held) away = setTimeout(hide, LINGER); }, true);
  addEventListener('click', (e) => { if (held?.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } held = null; }, true);
  addEventListener('contextmenu', (e) => { if (e.target.closest?.(BUTTONS)) e.preventDefault(); });
}
