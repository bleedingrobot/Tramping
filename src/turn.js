// Turns the topo map. Leaflet can't, so its whole box is turned with CSS and made large enough to still fill the screen,
// and what Leaflet works out from the screen is turned back. Signs, names and pop-ups stay upright.
// With north up the box is as Leaflet left it.
import L from 'leaflet';
import { onTwist } from './twist.js';
import { around, near, roomy } from './angles.js';

const calm = matchMedia('(prefers-reduced-motion:reduce)');
const SNAP = 5 * Math.PI / 180; // this close to north, it was not meant

// ---- Upright signs and pop-ups -------------------------------------------
// --turn is on the map's box, so they all follow it with nothing to do for each.
const UPRIGHT = ' rotate(calc(-1 * var(--turn, 0deg)))';
const stand = (el, origin) => { el.style.transformOrigin = origin; el.style.transform += UPRIGHT; };
const setPos = L.Marker.prototype._setPos;
L.Marker.include({
  _setPos(pos) {
    setPos.call(this, pos);
    if (!this._icon) return;
    const { iconAnchor, iconSize } = this.options.icon.options, a = iconAnchor ? L.point(iconAnchor) : L.point(iconSize ?? [0, 0]).divideBy(2);
    stand(this._icon, `${a.x}px ${a.y}px`);
  },
});
const { _updatePosition, _animateZoom, _adjustPan } = L.Popup.prototype;
const hold = (p) => stand(p._container, `${-p._containerLeft}px calc(100% + ${p._containerBottom + (parseFloat(getComputedStyle(p._container).marginBottom) || 0)}px)`); // the place it points at
L.Popup.include({
  _updatePosition() { _updatePosition.call(this); if (this._map) hold(this); },
  _animateZoom(e) { _animateZoom.call(this, e); hold(this); },
  /** Moves the map until the whole pop-up shows. Leaflet's own does it along the sides of the box. */
  _adjustPan() {
    const turner = this._map.turner;
    if (!turner?.angle) return _adjustPan.call(this);
    this._map._panAnim?.stop();
    const r = this._container.getBoundingClientRect(), s = turner.screen(), o = this.options, [l, t] = o.autoPanPaddingTopLeft ?? o.autoPanPadding, [right, b] = o.autoPanPaddingBottomRight ?? o.autoPanPadding;
    let x = Math.max(0, r.right - s.left + right - s.width), y = Math.max(0, r.bottom - s.top + b - s.height);
    if (r.left - s.left - x < l) x = r.left - s.left - l;
    if (r.top - s.top - y < t) y = r.top - s.top - t;
    if (x || y) this._map.panBy(turner.back(L.point(x, y)));
  },
});

/**
 * middle() is the point of the screen to turn about, unless the fingers are somewhere else. onTurn(radians) comes with every
 * change, and onRest() once the map is still again.
 */
export function createTurner(map, { middle, onTurn, onRest }) {
  const box = map.getContainer(), room = box.parentElement;
  let angle = 0, timer = 0, moving = false, frame = 0, bound = null; // bound is the angle it is on its way to by itself

  const screen = () => room.getBoundingClientRect();
  const half = () => L.point(room.clientWidth, room.clientHeight).divideBy(2);
  const spun = (p, by) => { const [x, y] = around(p.x, p.y, by); return L.point(x, y); };
  /** A distance on the screen, as Leaflet has it. */
  const back = (p) => spun(p, -angle);
  /** A point of the screen, as Leaflet has it, and the other way round. */
  const toBox = (p) => back(L.point(p).subtract(half())).add(map.getSize().divideBy(2));
  const toScreen = (p) => spun(L.point(p).subtract(map.getSize().divideBy(2)), angle).add(half());

  /** Makes the box fill the screen: any way round while it turns, and no larger than it has to be at rest. */
  function size() {
    const w = room.clientWidth, h = room.clientHeight, s = box.style;
    if (!angle && !moving) s.inset = s.width = s.height = s.transform = '';
    else {
      const [x, y] = roomy(w, h, moving ? null : angle); // px more on each side
      s.inset = `${-y}px auto auto ${-x}px`; s.width = `${w + 2 * x}px`; s.height = `${h + 2 * y}px`;
      s.transform = `rotate(${angle}rad)`;
    }
    map.invalidateSize({ animate: false });
    if (map.touchZoom._zooming) map.touchZoom._centerPoint = map.getSize().divideBy(2); // a pinch under way measures from here
  }

  // ---- What Leaflet reads from the screen --------------------------------
  map.mouseEventToContainerPoint = (e) => { const r = screen(); return toBox([e.clientX - r.left, e.clientY - r.top]); };
  const drag = map.dragging._draggable;
  drag.on('predrag', () => {
    if (!angle) return;
    const by = drag._newPos.subtract(drag._startPos), { x, y } = drag._parentScale; // Leaflet takes a turned box for a stretched one
    drag._newPos = drag._startPos.add(back(L.point(by.x * x, by.y * y)));
  });
  /** The arrow keys go along the screen. */
  function keys() {
    const k = map.keyboard;
    k._setPanDelta(map.options.keyboardPanDelta);
    for (const code in k._panKeys) { const p = back(L.point(k._panKeys[code])); k._panKeys[code] = [p.x, p.y]; }
  }

  // ---- Turning -----------------------------------------------------------
  function start() {
    cancelAnimationFrame(frame);
    bound = null;
    if (moving) return;
    moving = true;
    size();
  }
  /** Turns it clockwise by radians, about a point of the screen. */
  function spin(by, at, force = false) {
    if (map._animatingZoom && !force) return;
    start();
    const pinching = map.touchZoom._zooming, p = L.point(at ?? middle()), ll = !pinching && map.containerPointToLatLng(toBox(p));
    if (!pinching) map._panAnim?.stop();
    angle = near(angle + by);
    box.style.transform = `rotate(${angle}rad)`;
    box.style.setProperty('--turn', `${angle}rad`);
    if (ll) { map._rawPanBy(map.latLngToContainerPoint(ll).subtract(toBox(p))); map.fire('move'); } // a pinch keeps the land under the fingers by itself
    onTurn(angle);
    clearTimeout(timer);
    timer = setTimeout(rest, 200);
  }
  function rest() {
    clearTimeout(timer);
    if (hands.busy || pulled || map._animatingZoom || map.dragging.moving()) { timer = setTimeout(rest, 100); return; }
    if (angle && Math.abs(angle) < SNAP) return to(0);
    moving = false;
    size();
    keys();
    onRest();
  }
  /** Turns it to an angle, the short way. */
  function to(goal, jump = false) {
    const by = near(goal - angle);
    if (!by) return;
    start();
    clearTimeout(timer);
    const finish = () => { angle = near(goal); spin(0, null, true); rest(); };
    if (jump || calm.matches) { spin(by, null, true); return finish(); }
    let t0 = null, done = 0;
    const step = (now) => {
      if (map._animatingZoom) { frame = requestAnimationFrame(step); return; }
      const t = Math.min(1, (now - (t0 ??= now)) / 350), e = by * (1 - (1 - t) ** 3);
      spin(e - done); done = e;
      if (t < 1) { bound = goal; frame = requestAnimationFrame(step); } else finish();
    };
    bound = goal;
    frame = requestAnimationFrame(step);
  }

  // ---- Hands -------------------------------------------------------------
  const spot = (at) => { const r = screen(); return at && [at.x - r.left, at.y - r.top]; };
  const hands = onTwist(box, { spin: (by, at) => spin(by, spot(at)), pinch: (ratio) => map.setZoomAround(toBox(middle()), map.getZoom() + Math.log2(ratio), { animate: false }) });
  // A mouse turns it with the right button, or with Ctrl or Cmd held down, as on the 3D map.
  let pulled = null, turned = false;
  box.addEventListener('mousedown', (e) => {
    turned = false;
    if (e.button !== 2 && !(e.button === 0 && (e.ctrlKey || e.metaKey))) return;
    e.preventDefault(); e.stopPropagation();
    pulled = { x: e.clientX, from: e.clientX };
  }, true);
  addEventListener('mousemove', (e) => {
    if (!pulled) return;
    if (!turned && Math.abs(e.clientX - pulled.from) < 4) return;
    turned = true;
    spin(-2 * Math.PI * (e.clientX - pulled.x) / room.clientHeight);
    pulled.x = e.clientX;
  });
  addEventListener('mouseup', () => { pulled = null; });
  box.addEventListener('click', (e) => { if (turned) { turned = false; e.stopPropagation(); } }, true);
  box.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('resize', size);

  return { get angle() { return angle; }, screen, back, spun: (p) => spun(p, angle), toBox, toScreen, size, to, by: (r) => to((bound ?? angle) + r) };
}
