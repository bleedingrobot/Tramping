// Rivers and streams on the 3D map: they catch the light and flow downhill, and run high and brown in a storm.
import * as THREE from 'three';
import { toWorld } from '../geo.js';
import { loadRange } from '../range.js';
import { still } from '../low.js';

const STEP = 90; // metres between points, so the water follows the ground

/** [kind, lat, lon, then the change to each next point], in 1/100,000 of a degree -> [[lat, lon], ...], top to bottom. */
export function unpack(line) {
  let lat = line[1], lon = line[2];
  const out = [[lat / 1e5, lon / 1e5]];
  for (let i = 3; i < line.length; i += 2) { lat += line[i]; lon += line[i + 1]; out.push([lat / 1e5, lon / 1e5]); }
  return out;
}

/** Cuts the corners off a line of { x, z }, so it bends like water. Both ends stay put. */
export function bend(line) {
  if (line.length < 3) return line;
  const out = [line[0]];
  for (let i = 0; i < line.length - 1; i++) for (const f of [0.25, 0.75]) out.push({ x: line[i].x + (line[i + 1].x - line[i].x) * f, z: line[i].z + (line[i + 1].z - line[i].z) * f });
  out.push(line.at(-1));
  return out;
}

/** The same for a creek, a small stream that scripts/creeks.py adds so that its name has a line to lie on: no kind, and in 1/10,000 of a degree. */
export const unpackCreek = (line) => unpack([1, ...line.map((v) => v * 10)]);

const CREEKS_TO = 26000; // metres: creeks fade out by here, as thousands of them would cover the hills, and their names are only read from close by

export function createRivers({ scene, sky, heightAt, lift, small }) {
  const u = {
    t: { value: 0 }, view: { value: 1 }, ink: { value: new THREE.Vector3() }, glint: { value: new THREE.Vector3() }, high: { value: 1 }, solid: { value: 1 },
    haze: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 2 },
  };
  const water = (creek) => new THREE.ShaderMaterial({
    defines: creek ? { CREEK: '', HEAD: '250.0' } : { HEAD: '900.0' }, // HEAD: metres it fades in over at the top
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 way; attribute float wide; uniform float view, high; varying float along, side, far, bed;
      void main(){ vec4 mid = modelViewMatrix * vec4(position, 1.0); far = -mid.z;
        float px = max(far, 1.0) * view, w = max(wide * high, px * (0.55 + wide * 0.032) * mix(1.0, high, 0.6)); // never thinner than a line can be drawn
        vec3 p = position + vec3(way.x, 0.0, way.y) * w * way.z; p.y += w * 0.5;
        along = way.w; side = way.z; bed = w;
        vec4 v = modelViewMatrix * vec4(p, 1.0); v.xyz *= 1.0 - min(170.0, far * 0.007) / max(far, 1.0); // a little nearer, so coarse far ground doesn't cut it
        gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 ink, glint; uniform vec3 haze; uniform float t, solid, fogNear, fogFar, high; varying float along, side, far, bed;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float grain(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
      float ripple(float size){ float d = along / size; // long glints sliding down the river, quicker in the middle
        return grain(vec2(d - t * (0.75 - side * side * 0.2), side * 1.6 + 9.0)) * 0.6 + grain(vec2(d * 2.3 - t * 1.25, side * 2.4 + 31.0)) * 0.4; }
      void main(){
        float l = log2(clamp(bed * 13.0, 160.0, 5200.0)), f = fract(l), r = mix(ripple(exp2(floor(l))), ripple(exp2(floor(l) + 1.0)), f); // the same look from near and far
        float shine = smoothstep(0.5, 0.78, r);
        vec3 c = mix(ink * (0.9 + 0.2 * r), glint, shine * 0.85);
        c = mix(c, haze, smoothstep(fogNear, fogFar, far));
        float edge = 1.0 - smoothstep(0.55, 1.0, abs(side));
        gl_FragColor = vec4(c, edge * solid * (0.72 + 0.28 * shine) * smoothstep(0.0, HEAD, along));
        #ifdef CREEK
        gl_FragColor.a *= 1.0 - smoothstep(${(CREEKS_TO * 0.6).toFixed(1)}, ${CREEKS_TO.toFixed(1)}, far);
        #endif
        #include <colorspace_fragment>
      }`,
  });
  const mat = water(false), creekMat = water(true);
  let mesh = null, creeks = null, on = false, region = null, ticket = 0, style = 'dawn', since = 0, stirred = performance.now();
  for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(e, (x) => { if (!x.target.closest?.('#panel')) stirred = performance.now(); }, { passive: true, capture: true });

  /** lines: [big, points]. Creeks are bent less and have fewer points, as there are so many. */
  function build(lines, creek) {
    const pos = [], way = [], wide = [], index = [];
    for (const line of lines) {
      const [big, points] = line, pts = [], step = creek ? 120 : STEP, laid = points.map(([lat, lon]) => toWorld(region, lat, lon));
      let last = null;
      for (const p of creek ? bend(laid) : bend(bend(laid))) {
        if (last) { const n = Math.ceil(Math.hypot(p.x - last.x, p.z - last.z) / step); for (let k = 1; k < n; k++) pts.push({ x: last.x + (p.x - last.x) * k / n, z: last.z + (p.z - last.z) * k / n }); }
        pts.push(p); last = p;
      }
      let d = 0;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
        if (i) d += Math.hypot(p.x - a.x, p.z - a.z);
        const y = heightAt(p.x, p.z) * lift + 9, w = big ? 9 + 17 * Math.min(1, d / 30000) : (creek ? 4 : 5) + 5 * Math.min(1, d / 12000), n = pos.length / 3;
        for (const s of [-1, 1]) { pos.push(p.x, y, p.z); way.push(-dz / l, dx / l, s, d); wide.push(w); }
        if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('way', new THREE.Float32BufferAttribute(way, 4));
    g.setAttribute('wide', new THREE.Float32BufferAttribute(wide, 1));
    g.setIndex(index);
    return g;
  }
  function drop() { for (const m of [mesh, creeks]) if (m) { scene.remove(m); m.geometry.dispose(); } mesh = creeks = null; }
  async function draw() {
    const mine = ++ticket;
    drop();
    if (!on || !region) return;
    const { streams = [], creeks: small = [] } = await loadRange(region.id);
    if (mine !== ticket) return;
    const lay = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -2; scene.add(o); return o; };
    mesh = lay(build(streams.map((l) => [l[0] === 2, unpack(l)]), false), mat);
    if (small.length) creeks = lay(build(small.map((l) => [false, unpackCreek(l)]), true), creekMat);
  }

  /** The water's colours for the light there is now. */
  function dye() {
    const m = sky.mood(), storm = m?.weather === 'storm', snow = m?.weather === 'snow';
    let ink = style === 'sun' ? [.07, .3, .55] : style === 'treasure' ? [.2, .36, .36] : style === 'swiss' ? [.2, .42, .5] : [.16, .4, .44], glint = style === 'sun' ? [.3, .62, .85] : style === 'treasure' ? [.42, .56, .5] : [1, .9, .68];
    u.high.value = 1; u.solid.value = 1;
    if (m) {
      if (storm) { ink = [.42, .22, .07]; glint = [.86, .6, .3]; u.high.value = 1.9; }
      else if (snow) { ink = [.09, .17, .24]; glint = [.5, .62, .7]; }
      else if (m.weather === 'mist') u.solid.value = 0.3;
      const lit = m.light.map((v, i) => Math.min(1.15, m.sky[i] * (storm ? 0 : 1.35) + v * 0.4 + (storm ? m.sky[0] * 2.3 : 0))); // night dims it, and the moon leaves it silver
      ink = ink.map((v, i) => v * lit[i]); glint = glint.map((v, i) => Math.min(1, v * (lit[i] * 0.85 + m.night * 0.3)));
    }
    u.ink.value.fromArray(ink); u.glint.value.fromArray(glint);
  }

  return {
    async show(to) { if (to === on) return; on = to; await draw(); },
    async setGround(r) { region = r; await draw(); },
    clear() { ticket++; drop(); },
    setStyle(s) { style = s; },
    /** Called just before each picture. */
    ready(camera, h) {
      if (!mesh) return;
      if (creeks) creeks.visible = camera.position.y - Math.max(0, heightAt(camera.position.x, camera.position.z)) * lift < CREEKS_TO; // none is near enough to see from higher up
      u.view.value = Math.tan(camera.fov * Math.PI / 360) * 2 / h;
      u.haze.value.copy(scene.fog.color); u.fogNear.value = scene.fog.near; u.fogFar.value = scene.fog.far;
      dye();
    },
    /** Moves the water along. True when the map needs drawing for it: 24 times a second at most, and on a phone only until it is left alone, to save the battery. */
    tick(dt, busy) {
      if (!mesh || still()) return false;
      since += dt;
      if (!busy && (since < 1 / 25 || (small && performance.now() - stirred > 15000))) return false;
      u.t.value = (u.t.value + Math.min(since, 0.1) * (u.high.value > 1 ? 2 : 1)) % 4096;
      since = 0;
      return true;
    },
  };
}
