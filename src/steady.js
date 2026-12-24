// Keeps the map's names and signs from blinking while the map moves.
// Without this, one that only just fits is taken down and put up again several times a second.

export const REST = 600; // ms: one that has been taken down stays down at least this long
export const ROOM = 8; // pixels: how much more space one needs to go up than to stay up

export const fresh = () => ({ on: false, off: -Infinity });

/** Whether to draw something now. `clear(room)` says if its place is free with that many pixels to spare. */
export function steady(state, clear, now) {
  const on = state.on ? clear(0) : now - state.off >= REST && clear(ROOM);
  if (state.on && !on) state.off = now;
  state.on = on;
  return on;
}

/** How far off something counts as when places are given out, nearest first: one that is up counts as nearer, so two at the same distance don't swap. */
export const rank = (p) => p.d * (p.name.on ? 0.8 : p.sign?.on ? 0.9 : 1);
