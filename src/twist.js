// Turning a map by hand, the same way on the 3D map and the topo map.

/**
 * Watches el for a twist of two fingers, two fingers sideways on a trackpad, and Safari's own trackpad twist.
 * spin(radians, at) turns the map clockwise, where at is { x, y } on the page if the turn has a place of its own.
 * pinch(ratio) comes with Safari's twist: over 1 is closer in.
 */
export function onTwist(el, { spin, pinch }) {
  // Touch screens: the maps already pinch by themselves, and this adds the twist.
  const fingers = new Map();
  let twist = null;
  const slant = () => { const [a, b] = [...fingers.values()]; return Math.atan2(b.y - a.y, b.x - a.x); };
  const touch = (e) => { if (e.pointerType === 'touch') { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); return true; } };
  el.addEventListener('pointerdown', (e) => { if (touch(e)) twist = fingers.size === 2 ? { was: slant(), sum: 0 } : null; });
  addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    touch(e);
    if (!twist || fingers.size !== 2) return;
    const now = slant(), by = Math.atan2(Math.sin(now - twist.was), Math.cos(now - twist.was)), [a, b] = [...fingers.values()];
    twist.was = now; twist.sum += by;
    if (Math.abs(twist.sum) > 0.12) spin(by, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); // a plain pinch is never quite straight
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { fingers.delete(e.pointerId); twist = null; });
  // Trackpads: Chrome and Firefox don't tell pages about a twist, so two fingers sideways turn the map there. Up and down still zooms.
  let swipe = { at: 0, side: false };
  el.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return; // a pinch
    if (e.timeStamp - swipe.at > 180) swipe.side = Math.abs(e.deltaX) > Math.abs(e.deltaY); // one swipe does one thing
    swipe.at = e.timeStamp;
    if (!swipe.side) return;
    e.preventDefault(); e.stopImmediatePropagation(); // and not the browser's own swipe back a page
    spin(e.deltaX * (e.deltaMode === 1 ? 0.06 : 0.0035));
  }, { passive: false, capture: true });
  // Safari does tell pages about a twist, and about a pinch in the same way.
  let hold = null;
  el.addEventListener('gesturestart', (e) => { e.preventDefault(); if (!fingers.size) hold = { turn: e.rotation, size: e.scale }; });
  el.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    if (!hold) return;
    spin((e.rotation - hold.turn) * Math.PI / 180);
    pinch(e.scale / hold.size);
    hold = { turn: e.rotation, size: e.scale };
  });
  el.addEventListener('gestureend', (e) => { e.preventDefault(); hold = null; });
  /** Whether any finger is on the screen. */
  return { get busy() { return fingers.size > 0 || !!hold; } };
}
