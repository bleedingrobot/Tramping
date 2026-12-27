// The drawings on the treasure map: mountains, bush, ships and monsters. They stand up wherever the view is from, always about as
// large on the screen, so fewer show from further off. scripts/treasure.py works out where they go and scripts/art/treasure draws them.
import * as THREE from 'three';
import art from '../data/treasure.json' with { type: 'json' };
import { REALM } from './ink.js';

export const KINDS = ['mountain', 'snowy', 'volcano', 'hill', 'trees', 'tussock', 'sheep', 'monster', 'whale', 'ship', 'waves'];
const SIZE = [1.55, 1.7, 2.1, 1.35, 1.05, 0.95, 1.0, 2.4, 1.9, 2.0, 1.15]; // how wide each is, for the room it has
const STEP = 4.9, SEA = 7; // the first kind that belongs at sea
const ROOM = 23; // of these fit across the distance to the middle of the view
const MOST = 6000; // drawings on the map at once
export const NEAR = 21000, FAR = 34000; // metres: between these the drawings sink into the ground and the real hills take over

/** The places in treasure.bin, the ones seen from furthest off first. */
export function read(buffer) {
  const v = new DataView(buffer), n = buffer.byteLength / 8, x = new Float32Array(n), z = new Float32Array(n), up = new Float32Array(n), kind = new Uint8Array(n), first = new Float32Array(n);
  for (let i = 0, o = 0; i < n; i++, o += 8) { x[i] = v.getUint16(o, true) / STEP; z[i] = v.getUint16(o + 2, true) / STEP; up[i] = v.getUint16(o + 4, true); kind[i] = v.getUint8(o + 6); first[i] = v.getUint8(o + 7) / 16; }
  return { n, x, z, up, kind, first };
}
/** How far down the list to go for a view from `reach` metres: a drawing shows while `first` is above this. */
export const levelFor = (reach) => Math.log2(Math.max(1, reach / ROOM / 1500));

export function createGlyphs({ scene, beyond, ink, lift, redraw }) {
  let on = false, places = null, mesh = null, compass = null, asked = null, last = null, charted = false;
  const u = { atlas: { value: null }, level: { value: 0 }, room: { value: 1 }, rise: { value: 0 }, fog: { value: new THREE.Vector2(1, 2) } };
  const attr = {};

  function build(tex) {
    u.atlas.value = tex;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    for (const [name, size] of [['spot', 4], ['box', 4], ['more', 2]]) { attr[name] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size); attr[name].setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, attr[name]); }
    g.instanceCount = 0;
    mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: u,
      vertexShader: `attribute vec4 spot, box; attribute vec2 more; uniform float level, room, rise; varying vec2 vAt2; varying float vDeep, vShow;
        void main(){
          float grow = smoothstep(0.0, 0.45, more.x - level);
          vec4 p = viewMatrix * vec4(spot.xyz, 1.0);
          float wide = spot.w * room * (0.35 + 0.65 * grow), tall = wide * box.w / box.z;
          vDeep = -p.z; vShow = min(1.0, grow * 5.0) * min(1.0, rise * 1.6);
          p.xy += vec2(position.x * wide * more.y, (position.y - 0.09) * tall * (0.4 + 0.6 * rise));
          vAt2 = vec2(box.x + (position.x + 0.5) * box.z, 1.0 - box.y - (1.0 - position.y) * box.w);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `uniform sampler2D atlas; uniform vec2 fog; varying vec2 vAt2; varying float vDeep, vShow;
        void main(){
          vec4 c = texture2D(atlas, vAt2);
          c.a *= vShow * (1.0 - smoothstep(fog.x, fog.y, vDeep));
          if (c.a < 0.01) discard;
          gl_FragColor = c;
          #include <colorspace_fragment>
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -1.5; // over the ground and rivers, under the tracks
    // The compass lies flat on the Tasman Sea, where the rhumb lines meet.
    const [x, y, w, h] = art.boxes.rose[0], s = art.size, r = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), uv = r.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, (x + uv.getX(i) * w) / s, 1 - (y + (1 - uv.getY(i)) * h) / s);
    compass = new THREE.Mesh(r, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    compass.renderOrder = -1.6;
    scene.add(mesh, compass);
  }
  async function load() {
    const base = import.meta.env.BASE_URL, [list, tex] = await Promise.all([
      fetch(`${base}terrain/nz/treasure.bin`).then((r) => { if (!r.ok) throw new Error('No drawings'); return r.arrayBuffer(); }),
      new THREE.TextureLoader().loadAsync(`${base}art/treasure.webp`)]);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2;
    places = read(list);
    build(tex);
    last = null; redraw();
  }
  function chart() {
    if (charted || !beyond.grid) return;
    charted = true;
    ink.chart(beyond.grid);
  }
  /** Picks the drawings for this view and puts the furthest first, so that near ones cover them. */
  function gather(camera, reach, level) {
    const [ox, oz, scale] = beyond.lie, eye = camera.position, ahead = camera.getWorldDirection(new THREE.Vector3()), far = reach * 2.9, list = [], side = Math.hypot(1, camera.aspect) * Math.tan(camera.fov * Math.PI / 360) * 1.25;
    const { n, x, z, up, kind, first } = places;
    for (let i = 0; i < n && first[i] > level; i++) {
      const dx = ox + x[i] * scale - eye.x, dz = oz + z[i] * scale - eye.z, dy = up[i] * lift - eye.y, deep = dx * ahead.x + dy * ahead.y + dz * ahead.z;
      if (deep < 0 || deep > far) continue;
      if (Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - deep * deep)) > deep * side + reach * 0.12) continue;
      list.push([deep, i]);
    }
    if (list.length > MOST) list.length = MOST;
    list.sort((a, b) => b[0] - a[0]);
    const s = art.size;
    list.forEach(([, i], k) => {
      const all = art.boxes[KINDS[kind[i]]], v = (i * 2654435761 >>> 8), b = all[kind[i] === 2 ? (up[i] < 2400 ? 0 : 1) : v % all.length];
      const tall = kind[i] < 2 ? 0.78 + Math.min(0.5, up[i] / 5000) : kind[i] === 7 || kind[i] === 9 ? 1 : 0.88 + (v >> 5) % 100 / 420;
      attr.spot.setXYZW(k, ox + x[i] * scale, up[i] * lift, oz + z[i] * scale, SIZE[kind[i]] * tall);
      attr.box.setXYZW(k, b[0] / s, b[1] / s, b[2] / s, b[3] / s);
      attr.more.setXY(k, first[i], kind[i] >= SEA && (v >> 12) % 2 ? -1 : 1); // mountains keep the light on one side, but ships sail both ways
    });
    for (const a of Object.values(attr)) { a.clearUpdateRanges(); a.addUpdateRange(0, list.length * a.itemSize); a.needsUpdate = true; }
    mesh.geometry.instanceCount = list.length;
  }

  return {
    show(to) {
      on = to; last = null;
      if (mesh) mesh.visible = compass.visible = on;
      if (on && !places) { asked ??= load(); asked.catch(() => { asked = null; }); } // without reception the ground is still drawn in ink
    },
    /** The map has a new area in the middle, so everything lies elsewhere. */
    setGround() { last = null; },
    /** Called just before each picture. */
    ready(camera, target, reach, fog) {
      if (!on) return;
      chart();
      ink.lay(...beyond.lie);
      const rise = THREE.MathUtils.smoothstep(reach, NEAR, FAR);
      ink.u.wide.value = rise;
      ink.u.penSize.value = Math.tan(camera.fov * Math.PI / 360) * 2 / innerHeight * 1.7;
      if (!mesh) return;
      const level = levelFor(reach);
      mesh.visible = rise > 0 && beyond.ready; compass.visible = beyond.ready;
      u.level.value = level; u.room.value = reach / ROOM; u.rise.value = rise; u.fog.value.set(fog.near + (fog.far - fog.near) * 0.35, fog.far * 0.92);
      const [ox, oz, scale] = beyond.lie, wide = THREE.MathUtils.clamp(reach * 0.2, 9000, 170000);
      compass.position.set(ox + ink.u.rose.value.x * REALM.w * scale, 20, oz + ink.u.rose.value.y * REALM.h * scale);
      compass.scale.setScalar(wide);
      if (mesh.visible && (!last || last.p.distanceTo(camera.position) > reach * 0.004 || last.q.angleTo(camera.quaternion) > 0.004)) { gather(camera, reach, level); last = { p: camera.position.clone(), q: camera.quaternion.clone() }; }
    },
  };
}
