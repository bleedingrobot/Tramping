// Which way the back of the phone points, from its compass and tilt sensors.
const RAD = Math.PI / 180;
// A compass points east of true north by region.east degrees (World Magnetic Model 2025, for the start of 2027).

/** The phone's way out through its back and up its screen, as [east, north, up], from the browser's three angles. */
export function pointing(alpha, beta, gamma, turned = 0) {
  const a = alpha * RAD, b = beta * RAD, g = gamma * RAD, t = turned * RAD;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  // The phone's own x, y and z axes (right, top, towards you) laid over the ground
  const x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], y = [-sa * cb, ca * cb, sb], z = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg];
  return { out: z.map((v) => -v), up: x.map((v, i) => v * Math.sin(t) + y[i] * Math.cos(t)) };
}
/** The bearing of that, in degrees. Held flat like a map, the top of the phone leads instead. */
export function bearingOf({ out, up }) {
  const flat = Math.min(1, Math.max(0, (Math.abs(out[2]) - 0.75) / 0.2)), way = out[2] < 0 ? 1 : -1;
  const e = out[0] * (1 - flat) + up[0] * way * flat, n = out[1] * (1 - flat) + up[1] * way * flat;
  return (Math.atan2(e, n) / RAD + 360) % 360;
}

export function createCompass(moved) {
  let raw = null, now = null, north = 0;
  const feel = (e) => {
    const apple = Number.isFinite(e.webkitCompassHeading);
    if (e.beta === null || e.gamma === null || (e.alpha === null && !apple) || (!apple && !e.absolute)) return;
    raw = pointing(apple ? 360 - e.webkitCompassHeading : e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? 0);
    if (!now) { now = raw; moved(); }
  };
  return {
    get live() { return !!now; },
    get heading() { return now ? (bearingOf(now) + north) % 360 : 0; },
    setNorth(east) { north = east; },
    start() {
      addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', feel);
      window.DeviceOrientationEvent?.requestPermission?.().catch(() => {}); // iPhones ask first, and stay quiet until allowed
    },
    stop() { raw = now = null; removeEventListener('deviceorientationabsolute', feel); removeEventListener('deviceorientation', feel); },
    /** Eases towards the newest reading, slowly when nearly still so the names don't tremble. True if it moved. */
    settle() {
      if (!raw || !now) return false;
      let far = 0;
      for (const k of ['out', 'up']) far = Math.max(far, Math.hypot(...raw[k].map((v, i) => v - now[k][i])));
      if (far < 0.0015) return false;
      const by = Math.min(0.5, 0.06 + far * 1.6);
      now = Object.fromEntries(['out', 'up'].map((k) => [k, now[k].map((v, i) => v + (raw[k][i] - v) * by)]));
      return true;
    },
    /** Which way the phone looks and which way its top points, as [east, north, up] from true north, turned by drift degrees. */
    axes(drift = 0) {
      const a = (north + drift) * RAD, turn = ([e, n, u]) => [e * Math.cos(a) + n * Math.sin(a), n * Math.cos(a) - e * Math.sin(a), u];
      return { out: turn(now.out), up: turn(now.up) };
    },
    /** Where a bearing and height sit in the camera's picture. f is the lens in pixels; drift and tip are corrections by hand. */
    camera(drift, W, H, f, tip) {
      const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
      const out = unit(now.out), k = now.up.reduce((s, v, i) => s + v * out[i], 0), up = unit(now.up.map((v, i) => v - k * out[i]));
      const right = [out[1] * up[2] - out[2] * up[1], out[2] * up[0] - out[0] * up[2], out[0] * up[1] - out[1] * up[0]];
      return (bearing, angle) => {
        const b = (bearing - north - drift) * RAD, a = angle * RAD, v = [Math.sin(b) * Math.cos(a), Math.cos(b) * Math.cos(a), Math.sin(a)];
        const dot = (o) => v[0] * o[0] + v[1] * o[1] + v[2] * o[2], z = dot(out);
        if (z < 0.05) return [-1e5, -1e5];
        return [W / 2 + dot(right) / z * f, H / 2 - dot(up) / z * f + tip];
      };
    },
  };
}
