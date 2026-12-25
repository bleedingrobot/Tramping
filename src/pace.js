// How finely the 3D map is drawn. Standing still it is always at its sharpest. If the phone can't keep up while the map
// moves, the moving picture is drawn a little coarser, and it sharpens again as soon as the map comes to rest.

const STEPS = [1, 0.8, 0.62];
const SLOW = 24; // ms between pictures: above this, moving looks jerky
const LOOK = 10; // pictures to go by
const REST = 180; // ms without moving before it sharpens
const FORGET = 60000; // ms after which it gives the finest another try

export function createPace() {
  let level = 0, moved = -Infinity, times = [], moving = false, hush = 0;
  return {
    /** Call before every picture, with whether the map has moved. Returns how much of the full sharpness to draw with. */
    step(now, move) {
      if (move) {
        const gap = now - moved;
        if (gap > FORGET) level = 0;
        if (gap > REST) times = []; // a new gesture
        else if (now > hush && gap < 150) times.push(gap); // anything longer is a stumble of the page, not the drawing
        moved = now; moving = true;
        if (times.length >= LOOK) {
          const mid = [...times].sort((a, b) => a - b)[LOOK >> 1];
          times = [];
          if (mid > SLOW && level < STEPS.length - 1) level++;
        }
      } else if (now - moved > REST) moving = false;
      return moving ? STEPS[level] : 1;
    },
    /** An area is loading, which is slow for reasons of its own, so what follows isn't counted. */
    pause(ms = 2500) { hush = performance.now() + ms; times = []; },
  };
}
