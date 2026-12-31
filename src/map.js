import { steady, fresh, rank, REST } from './steady.js';
import { createPace } from './pace.js';
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { onTwist } from './twist.js';
import { onRest } from './hover.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { paintLand } from './land.js';
import { signalPicture, signalShader } from './signal.js';
import { MAPS, REGIONS, fromWorld, isGap, nextArea, onMap, toWorld, regionById } from './geo.js';
import { loadHeights } from './heights.js';
import { pinKind, pinSign } from './pins.js';
import { nameSign } from './names.js';
import { gather } from './near.js';
import { pixelsTo } from './tap.js';
import { SIGN } from './roadends.js';
import { TENT } from './camps.js';
import { tideSign } from './tides.js';
import { fallSign } from './falls.js';
import { koreroSign } from './korero.js';
import { lostSign, title as lostTitle } from './lost.js';
import { wreckSign } from './wrecks.js';
import { strangeSign, told as strangeTold } from './strange.js';
import { bridgeSign, KINDS as BRIDGES, title as bridgeTitle } from './bridges.js';
import { stepSign, stepTitle } from './explorers.js';
import { dipSign, title as dipTitle } from './dips.js';
import { caveSign, what as caveKind } from './caves.js';
import { KINDS as RELICS, relicSign } from './relics.js';
import { treeSign } from './trees.js';
import { spotSign, title as spotTitle } from './mystery.js';
import { troutSign } from './trout.js';
import { coastSign, title as coastTitle, what as coastWhat } from './coast.js';
import { flySecs } from './look/shots.js';
import { createSky } from './look/sky.js';
import { createRivers } from './look/rivers.js';
import { createBeyond, loadPicture } from './look/beyond.js';
import { arrows } from './routes.js';
import { BLANK, GLOW, createGlow } from './glow.js';
import { AQUA } from './mapkey.js';
import { choose, reach as readFrom, slant as lay, upright, write } from './waters.js';
import { planFlight } from './look/flight.js';
import { low } from './low.js';
import { iceOn, loadIce, loadWhole, snowAt } from './ice.js';
import { createIceAge, iceOf } from './look/iceage.js';
import { PAPER, createInk, leanOf } from './look/ink.js';
import { createGlyphs } from './look/glyphs.js';

const HAZE = 0xe9d3b4;
const LIFT = 1.5; // vertical exaggeration
const TALES_FROM = 38000, TALES_TO = 45000; // metres: how close the view has to be for the signs of place names, and how far off they go on
const FADE = 210; // pixels of the ground's picture that its edges take to fade away
const CH = 128; // cells along one side of a terrain tile
const HUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="g" d="M12 3 2 11h3v9h14v-9h3z"/></svg>';
const PICTURE = { swiss: 'swiss', treasure: 'plain' }; // the pictures of the ground a map style uses, if not the dawn ones
const calm = matchMedia('(prefers-reduced-motion:reduce)');

export function createMap({ stage, marks, onTap, onHover, onPick, onEnd, onCamp, onTide, onName, onFall, onDip, onBridge, onCave, onCoast, onRelic, onLost, onKorero, onStep, onWreck, onTree, onStrange, onSecret, onTrout, onPhotos, onPins, onWander, onSee, onDrag, onIce, onLook, setThumb, look }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true, powerPreference: 'high-performance' }); // the stencil is for drawGlow
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking holds everything up until each shader is ready
  stage.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, 1, 2);
  const camera = new THREE.PerspectiveCamera(42, 1, 60, 260000);
  const ctl = new MapControls(camera, renderer.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.12, minDistance: 1500, maxPolarAngle: 1.32, zoomToCursor: true });

  let region = null, height = null, gw = 0, gh = 0, ground = null, tiles = [];
  let huts = [], pins = [], lines = [], paths = [], routes = [], guided = [], leads = [], chosen = null;
  let view = { w: 1, h: 1, left: 0, bottom: 0 };
  let style = 'dawn', names = true;
  const sunny = { value: 0 }, fade = { value: new THREE.Vector3(1, 1, 4) };
  const skyColours = {}, landMap = { value: new THREE.Texture() }, landOn = { value: 0 }, signalMap = { value: new THREE.Texture() }, signalOn = { value: 0 }, signalPen = { value: 0 };
  let filming = null; // { W, H, after }: a video is being made at that size
  const pace = createPace(); // how finely to draw while the map moves
  let grain = Math.min(devicePixelRatio, 2); // the pixels it is being drawn with, for each of the page's
  let read = -1e9; // when a list on the panel was last scrolled
  document.getElementById('panel').addEventListener('scroll', () => { read = performance.now(); }, { passive: true, capture: true });
  let dirty = true, glide = null, fly = null, drift = null, last = 0, ticket = 0;
  const small = matchMedia('(max-width:760px)').matches;
  const sharp = !small && renderer.capabilities.maxTextureSize >= 8192;
  const indexes = [1, 2, 4, 8].map(makeIndex);
  const dome = makeSky();
  scene.add(dome);
  const ink = createInk();
  const cold = createIceAge(LIFT);
  const sky = createSky({ scene, dome: skyColours, lift: LIFT, sharp });
  const beyond = createBeyond({ scene, sky, dress, indexes, ch: CH, lift: LIFT, small, iceUp: cold.u.iceUp, redraw: () => { dirty = true; } });
  const glyphs = createGlyphs({ scene, beyond, ink, lift: LIFT, redraw: () => { dirty = true; } });
  const rivers = createRivers({ scene, sky, heightAt, lift: LIFT, small });
  const walker = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), depthTest: false, fog: false, sizeAttenuation: false }));
  walker.scale.setScalar(0.034);
  walker.renderOrder = 10;
  walker.visible = false;
  scene.add(walker);

  // Dawn: haze on the horizon, a warm band above it, cool light overhead.
  function makeSky() {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: Object.assign(skyColours, { haze: { value: new THREE.Color(HAZE) }, warm: { value: new THREE.Color(0xf4c493) }, cool: { value: new THREE.Color(0x9dbcc4) }, sunDir: { value: new THREE.Vector3() }, disc: { value: new THREE.Vector3() }, stars: { value: 0 }, flash: { value: 0 } }),
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p; }',
      fragmentShader: `varying vec3 d; uniform vec3 haze, warm, cool, sunDir, disc; uniform float stars, flash;
        float hash(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        void main(){
          vec3 n = normalize(d); float h = n.y;
          vec3 c = mix(haze, warm, smoothstep(0.0, 0.10, h)); c = mix(c, cool, smoothstep(0.08, 0.5, h));
          float near = max(dot(n, sunDir), 0.0);
          c += disc * (smoothstep(0.99955, 0.99975, near) * 0.8 + pow(near, 90.0) * 0.16) * step(0.0, h);
          if (stars > 0.0) { vec3 q = n * 170.0, i = floor(q); float r = hash(i);
            c += stars * smoothstep(0.02, 0.2, h) * step(0.985, r) * (0.35 + 0.65 * fract(r * 977.0)) * (1.0 - smoothstep(0.05, 0.28, length(fract(q) - 0.5))); }
          gl_FragColor = vec4(c + flash * 0.18, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 24), mat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    return sky;
  }
  function dotTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 26, 0, 7); x.fill();
    x.fillStyle = '#f2622e'; x.beginPath(); x.arc(32, 32, 17, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function makeIndex(step) {
    const row = CH + 1, out = [];
    for (let r = 0; r < CH; r += step) for (let c = 0; c < CH; c += step) {
      const a = r * row + c, b = a + step, d = a + step * row, e = d + step;
      out.push(a, d, b, b, d, e);
    }
    // Skirts hang below each side and hide cracks between tiles of different detail.
    const base = row * row;
    const side = (k, i) => [i, CH * row + i, i * row, i * row + CH][k];
    for (let k = 0; k < 4; k++) for (let i = 0; i < CH; i += step) {
      const a = side(k, i), b = side(k, i + step), as = base + k * row + i, bs = as + step;
      out.push(a, b, as, b, bs, as);
    }
    return new THREE.BufferAttribute(new Uint16Array(out), 1);
  }

  function heightAt(x, z) {
    if (!height) return 0;
    if (beyond.ready && (Math.abs(x) > region.sx / 2 || Math.abs(z) > region.sz / 2)) return beyond.heightAt(x, z);
    const u = Math.min(gw - 1.001, Math.max(0, (x / region.sx + 0.5) * (gw - 1)));
    const v = Math.min(gh - 1.001, Math.max(0, (z / region.sz + 0.5) * (gh - 1)));
    const c = u | 0, r = v | 0, fu = u - c, fv = v - r, i = r * gw + c;
    const at = (a) => (a[i] * (1 - fu) + a[i + 1] * fu) * (1 - fv) + (a[i + gw] * (1 - fu) + a[i + gw + 1] * fu) * fv;
    return at(height) + (ice && cold.u.iceUp.value ? at(ice) * cold.u.iceUp.value : 0);
  }
  const place = (lat, lon, up = 0) => {
    const { x, z } = toWorld(region, lat, lon);
    return new THREE.Vector3(x, heightAt(x, z) * LIFT + up, z);
  };

  /**
   * The light and close-up grain of the ground, for the area's own and for the land beyond it.
   * Close to the ground the baked picture runs out of detail, so it is broken up with canopy-sized grain that fades away with distance.
   */
  function dress(s, own) {
    s.uniforms.sunny = sunny;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying float vFar;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz; vFar = -mvPosition.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAt; varying float vFar; uniform float sunny;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float grain(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float near = 1.0 - smoothstep(3000.0, 15000.0, vFar);
      if (near > 0.0) {
        vec2 q = mod(vAt.xz, 40960.0);
        float g = grain(q / 85.0) * 0.5 + grain(q / 34.0) * 0.32 + grain(q / 14.0) * 0.18 * (1.0 - smoothstep(2500.0, 6000.0, vFar));
        float land = smoothstep(0.0, 0.03, diffuseColor.g - diffuseColor.b);
        diffuseColor.rgb *= 1.0 + (g - 0.5) * 1.1 * near * land * (1.0 - sunny * 0.8);
      }
      // Bright sun: a pale, almost paper map with strong relief that reads outdoors.
      if (sunny > 0.5) {
        float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float t = pow(clamp(lum * 2.6, 0.0, 1.0), 0.42);
        vec3 tint = diffuseColor.rgb / max(lum, 0.002);
        diffuseColor.rgb = t * t * mix(vec3(1.0), clamp(tint, 0.0, 2.2), 0.3) * 0.95;
      }`);
    sky.patch(s, own);
    ink.patch(s);
    cold.patch(s);
  }
  /** The painted ground fades into haze at its edges. This takes the haze back out and lets the land beyond show through instead. */
  async function buildGround(tex, region, height, gw, gh) {
    // Only the tiles at the edges fade, so only they are see-through. The rest are solid: the near ones are drawn first and hide the far ones, which saves a phone a lot of work.
    // One pass is enough for ground: without forceSinglePass, three.js draws anything see-through and two-sided twice.
    const rim = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, forceSinglePass: true });
    const solid = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    const shade = (s) => {
      dress(s);
      Object.assign(s.uniforms, { landMap, landOn, signalMap, signalOn, signalPen });
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D landMap, signalMap; uniform float landOn, signalOn, signalPen;${signalShader}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (landOn > 0.5) { vec4 lot = texture2D(landMap, vMapUv); if (lot.a > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, pow(lot.rgb / lot.a, vec3(2.2)), lot.a); }
          if (signalOn > 0.5) diffuseColor.rgb = signalOver(diffuseColor.rgb, texture2D(signalMap, vMapUv).rg, vAt.xz, vFar, signalPen);`);
    };
    solid.onBeforeCompile = shade;
    rim.onBeforeCompile = (s) => {
      shade(s);
      s.uniforms.fade = fade; s.uniforms.hazePaint = { value: new THREE.Color(HAZE).convertLinearToSRGB() };
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 fade, hazePaint;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 rim = min(vMapUv, 1.0 - vMapUv) * fade.xy; float own = smoothstep(fade.z, ${FADE}.0, min(rim.x, rim.y));
          if (own < (inked > 0.5 ? 0.4 : 0.02)) discard; // drawn in ink, the land beyond looks the same, so it can stop short
          if (own < 0.995) diffuseColor.rgb = pow(clamp((pow(diffuseColor.rgb, vec3(1.0 / 2.2)) - hazePaint * (1.0 - own)) / own, 0.0, 1.0), vec3(2.2));
          diffuseColor.a = own;`)
        .replace('treasure(texture2D(map, vMapUv).rgb)', 'treasure(clamp((texture2D(map, vMapUv).rgb - hazePaint * (1.0 - own)) / own, 0.0, 1.0)); if (inked > 0.5) diffuseColor.a = 1.0');
    };
    const group = new THREE.Group();
    const row = CH + 1, dx = region.sx / (gw - 1), dz = region.sz / (gh - 1);
    const made = [], cell = region.w / (gw - 1), inner = (at, end) => at * cell > FADE && (end - at - CH) * cell > FADE;
    for (let R = 0; R < gh - 1; R += CH) for (let C = 0; C < gw - 1; C += CH) {
      const n = row * row + 4 * row;
      const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      const put = (k, r, c, drop) => {
        const gr = R + r, gc = C + c;
        pos[k * 3] = gc * dx - region.sx / 2;
        pos[k * 3 + 1] = height[gr * gw + gc] * LIFT - drop;
        pos[k * 3 + 2] = gr * dz - region.sz / 2;
        uv[k * 2] = gc / (gw - 1); uv[k * 2 + 1] = 1 - gr / (gh - 1);
      };
      for (let r = 0; r < row; r++) for (let c = 0; c < row; c++) put(r * row + c, r, c, 0);
      for (let i = 0; i < row; i++) {
        const b = row * row;
        put(b + i, 0, i, 300); put(b + row + i, CH, i, 300); put(b + 2 * row + i, i, 0, 300); put(b + 3 * row + i, i, CH, 300);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(indexes[2]);
      g.computeBoundingSphere();
      g.userData.at = [R, C];
      const mesh = new THREE.Mesh(g, inner(C, gw - 1) && inner(R, gh - 1) ? solid : rim);
      mesh.renderOrder = -6;
      group.add(mesh);
      made.push(g);
      if (made.length % 6 === 0) await pause();
    }
    return { group, made };
  }

  const groundMats = () => [...new Set(ground.children.map((m) => m.material))];
  function dropGround() {
    if (!ground) return;
    scene.remove(ground);
    tiles.forEach((g) => g.dispose());
    const mats = groundMats();
    mats[0].map.dispose(); mats.forEach((m) => m.dispose());
    ground = null; tiles = []; height = null; ice = null;
  }

  // ---- The Ice Age ---------------------------------------------------------
  let ice = null, icy = false, iceGoal = 0, iceWait = 0; // metres of ice at each height of the area, whether it is wanted, and how much of it
  /** Puts the ice of the area in view on its ground, and the country's on the land beyond. */
  async function layIce() {
    if (!icy || !region || !height) return;
    const mine = region, grid = { data: height, w: gw, h: gh };
    const lat = region.lat;
    cold.u.snowFrom.value = snowAt(lat);
    cold.u.tussock.value = THREE.MathUtils.smoothstep(-lat, 36.4, 37.6); // forest held on from about Auckland north
    loadWhole().then((w) => { beyond.setIce(w.data); dirty = true; }, () => {});
    const area = await loadIce(region.id).catch(() => null);
    if (region !== mine || !icy || grid.data !== height || ice) return;
    if (area) {
      ice = iceOn(area, gw, gh);
      for (const g of tiles) {
        const a = iceOf(ice, grid, region.sx / (gw - 1), ...g.userData.at, CH, LIFT);
        if (a) { g.setAttribute('ice', a); g.boundingSphere.radius += 900; }
      }
    }
    settle();
  }
  /** Lays the tracks and signs on the ice again once it has stopped moving. */
  function settle() {
    laid++; dirty = true;
    drawPaths(); drawGuided(); drawRoads(); drawRing();
    onIce?.();
  }
  /** Fills the map with ice, or melts it all. */
  async function setIceAge(on) {
    if (on === icy) return;
    icy = on; iceGoal = on ? 1 : 0; dirty = true;
    if (calm.matches || low.on) cold.u.iceUp.value = iceGoal;
    if (on) await layIce(); else settle();
  }
  /** How much of the ice stands, from 0 for today to 1. */
  function iceTo(f) {
    if (!icy) return;
    cold.u.iceUp.value = iceGoal = f; laid++; dirty = true;
    clearTimeout(iceWait); iceWait = setTimeout(settle, 250);
  }
  function tickIce(dt) {
    const v = cold.u.iceUp;
    if (v.value === iceGoal) return;
    v.value = v.value < iceGoal ? Math.min(iceGoal, v.value + dt / 2.4) : Math.max(iceGoal, v.value - dt / 1.6);
    laid++; dirty = true;
    if (v.value === iceGoal) settle();
  }


  // ---- Public access land, rock and phone signal -------------------------
  let lands = [], signals = [], shaded = false, signalled = false;
  let paint = paintLand;
  /** The access land to shade, or none. It is painted onto one picture that lies over the area's ground. The rock comes this way too, with a painter of its own. */
  function setLand(list, painter = paintLand) { lands = list; paint = painter; drawLand(); }
  /** Where a phone has a signal, or none. It goes on top, and the ground's shader draws its patterns. */
  function setSignal(list) { signals = list; drawSignal(); }
  function drawSignal() {
    dirty = true;
    const own = region && signals.find((a) => a.id === region.id);
    signalled = !!own;
    signalMap.value.dispose();
    const t = signalMap.value = own ? new THREE.DataTexture(signalPicture(own), own.w, own.h, THREE.RGFormat) : new THREE.Texture();
    if (!own) return;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.unpackAlignment = 1; t.needsUpdate = true;
  }
  function drawLand() {
    dirty = true;
    landMap.value.dispose(); landMap.value = new THREE.Texture(); shaded = false;
    if (!lands.length || !region) return;
    const c = document.createElement('canvas'), scale = Math.min(2, (small ? 2048 : 4096) / Math.max(region.w, region.h));
    c.width = Math.round(region.w * scale); c.height = Math.round(region.h * scale);
    if (!paint(c.getContext('2d'), lands, { x: region.x0, y: region.y0, scale, wash: 0.42, roads: false })) return;
    const t = landMap.value = new THREE.CanvasTexture(c);
    t.premultiplyAlpha = true;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    shaded = true;
  }
  let tip = null; // words standing at a place on the ground
  /** Shows some words at a place, or puts them away. */
  function tell(lat, lon, html) {
    tip?.el.remove(); tip = null; dirty = true;
    if (!html) return;
    const box = document.createElement('div');
    box.className = 'landtip'; box.setAttribute('role', 'status');
    box.innerHTML = `<div>${html}</div><button aria-label="Close">×</button>`;
    box.lastChild.onclick = () => tell();
    tip = { lat, lon, el: box };
    marks.append(box);
  }
  function drawTip() {
    if (!tip || !region || !height) return;
    V.copy(place(tip.lat, tip.lon, 20)).project(camera);
    const seen = V.z < 1 && Math.abs(V.x) < 1.1 && Math.abs(V.y) < 1.1, half = tip.el.offsetWidth / 2 + 8, x = (V.x + 1) / 2 * view.w, y = (1 - V.y) / 2 * view.h;
    tip.el.style.visibility = seen ? '' : 'hidden';
    const narrow = innerWidth <= 760, at = Math.min(view.w - half - (narrow ? 56 : 0), Math.max(view.left + half, x)); // on a phone, clear of the buttons down the side and the search above
    tip.el.style.setProperty('--tip', `${x - at}px`);
    tip.el.style.transform = `translate(${at.toFixed(1)}px,${Math.max(tip.el.offsetHeight + (narrow ? 72 : 18), y).toFixed(1)}px) translate(-50%,calc(-100% - 10px))`;
  }
  /** The place on the ground under a point of the screen, or null for the sky. */
  function under(px, py) {
    const ray = new THREE.Vector3(px / view.w * 2 - 1, 1 - py / view.h * 2, 0.5).unproject(camera).sub(camera.position).normalize(), at = camera.position.clone();
    const above = (p) => p.y - heightAt(p.x, p.z) * LIFT;
    for (let i = 0, far = 0, step = 0; i < 600 && far < scene.fog.far; i++) {
      const gap = above(at);
      if (gap <= 0) {
        let lo = -step, hi = 0; // it went under on the last step, so close in on where
        for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (above(at.clone().addScaledVector(ray, mid)) > 0) lo = mid; else hi = mid; }
        at.addScaledVector(ray, hi);
        const n = 256 * 4096, x = at.x / region.mpp + region.x0 + region.w / 2, y = at.z / region.mpp + region.y0 + region.h / 2;
        return { lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, lon: x / n * 360 - 180, far };
      }
      step = Math.max(15, gap * 0.35);
      at.addScaledVector(ray, step); far += step;
    }
    return null;
  }

  /** Pixels from a finger to a line as it is drawn. Only the part near `at`, the ground under the finger, is looked at, so a line behind a ridge is not found. */
  function gapTo(points, at, x, y) {
    const across = Math.cos(at.lat * Math.PI / 180), far = (at.far * 0.06 + 60) / 111320, wide = far / across, pts = [];
    const near = (a, b, i, mid, by) => Math.min(a[i], b[i]) < mid + by && Math.max(a[i], b[i]) > mid - by;
    const put = (lat, lon) => { V.copy(place(lat, lon, 35)).project(camera); pts.push(V.z < 1 ? { x: (V.x + 1) / 2 * view.w, y: (1 - V.y) / 2 * view.h } : null); };
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (!a || !b || !near(a, b, 0, at.lat, far) || !near(a, b, 1, at.lon, wide)) { pts.push(null); continue; }
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], (b[1] - a[1]) * across) * 111320 / 80)); // lines are drawn over the ground in steps of 80 m, so a long straight piece is not straight on the screen
      for (let k = pts.at(-1) ? 1 : 0; k <= n; k++) put(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n);
    }
    return pixelsTo(pts, x, y);
  }

  const pause = () => new Promise((ok) => setTimeout(ok));
  const picture = (id, big = sharp && !isGap(id)) => loadPicture(`${import.meta.env.BASE_URL}terrain/${id}-${PICTURE[style] ?? 'dawn'}${big && style !== 'treasure' ? '2' : ''}.webp`).then((tex) => {
    if (style !== 'treasure') tex.colorSpace = THREE.SRGBColorSpace; // its colours only say what grows there
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return tex;
  });
  async function setStyle(next, showNames) {
    names = showNames;
    dirty = true;
    if (next === style && ground) return;
    const swap = PICTURE[next] !== PICTURE[style];
    style = next;
    rivers.setStyle(next);
    beyond.setStyle(next);
    sunny.value = next === 'sun' ? 1 : 0;
    if (next !== 'treasure') ink.u.inked.value = 0;
    glyphs.show(next === 'treasure');
    paths.forEach((l) => l.material.color.set(pathColour(l.userData.walked)));
    leads.forEach((l) => l.material.color.set(leadColour()));
    const horizon = next === 'treasure' ? [PAPER, 0xecdcb4, 0xdcc48f] : next === 'sun' ? [0xfff8ef, 0xfff8ef, 0xcfe0e6] : next === 'swiss' ? [HAZE, 0xf0cfa6, 0x8fb2c2] : [HAZE, 0xf4c493, 0x9dbcc4];
    ['haze', 'warm', 'cool'].forEach((k, i) => skyColours[k].value.set(horizon[i]));
    scene.fog.color.set(horizon[0]); scene.background.set(horizon[0]);
    if (sky.on) sky.repaint();
    if (!ground) return;
    if (next === 'treasure') lean();
    if (!swap) return;
    const id = region.id, tex = await picture(id);
    if (region.id !== id || style !== next || !ground) { tex.dispose(); return; }
    const mats = groundMats();
    mats[0].map.dispose(); mats.forEach((m) => { m.map = tex; });
    ink.u.inked.value = next === 'treasure' ? 1 : 0;
    dirty = true;
  }

  /** Tells the pen which way the ground slopes. Only this look needs it, so it is worked out when it is put on. */
  function lean() {
    ink.prepare();
    for (const g of tiles) if (!g.attributes.lean) g.setAttribute('lean', leanOf({ data: height, w: gw, h: gh }, region.sx / (gw - 1), ...g.userData.at, CH));
  }

  /** Loads an area. With `stay` the view does not move: only the ground under it gets its detail. */
  async function setRegion(id, stay = false) {
    const mine = ++ticket;
    if (!stay) stopFly();
    const next = regionById(id), wore = style;
    pace.pause();
    const [h, tex] = await Promise.all([loadHeights(id), picture(id)]);
    if (mine !== ticket) { tex.dispose(); return false; }
    const { group, made } = await buildGround(tex, next, h.data, h.w, h.h);
    if (mine !== ticket || (stay && (fly || drift || filming))) { made.forEach((g) => g.dispose()); tex.dispose(); return false; }
    dropGround();
    rivers.clear();
    clearLines();
    if (stay) for (const v of [camera.position, ctl.target, ...(glide ? [glide.p0, glide.p1, glide.q0, glide.q1] : [])]) carry(v, region, next);
    region = next; height = h.data; gw = h.w; gh = h.h; ground = group; tiles = made;
    fade.value.set(region.w, region.h, 4 * (region.step ?? 1));
    scene.add(ground);
    if (style === 'treasure') { lean(); ink.u.inked.value = 1; }
    beyond.setGround(region);
    glyphs.setGround();
    sky.setGround(region, h);
    laid++;
    rivers.setGround(region).then(() => { dirty = true; }, () => {}); // the map does without them if they don't load
    if (wore !== style) { const now = style; style = wore; setStyle(now, names); }
    ctl.maxDistance = 600000;
    if (stay) await pause(); else home(true);
    if (mine !== ticket) return false;
    drawPaths(); drawGuided();
    drawRoads();
    drawRing();
    drawLand(); drawSignal();
    layIce();
    beyond.start().then(() => { laid++; drawRing(); dirty = true; }, () => {});
    return true;
  }
  /** Moves a point from one area's measure of the world to another's. */
  function carry(v, a, b) {
    v.x = (v.x / a.mpp + a.x0 + a.w / 2 - b.x0 - b.w / 2) * b.mpp;
    v.z = (v.z / a.mpp + a.y0 + a.h / 2 - b.y0 - b.h / 2) * b.mpp;
  }
  // ---- Going on into the next area ---------------------------------------
  let looked = 0, going = false, still = 0, eye = new THREE.Vector3();
  /** Once the view rests, asks for the tracks of the areas in it. */
  function lookAround(now) {
    if (!eye.equals(camera.position)) { eye.copy(camera.position); still = now; return; }
    if (!still || now - still < 400 || !beyond.ready || fly || drift || filming) return;
    still = 0;
    const wide = Math.min(90000, camera.position.distanceTo(ctl.target) * 0.45), [x, z] = [ctl.target.x, ctl.target.z];
    const off = (r) => { const a = (r.x0 - region.x0 - region.w / 2) * region.mpp, b = (r.y0 - region.y0 - region.h / 2) * region.mpp; return Math.hypot(Math.max(0, a - x, x - a - r.w * region.mpp), Math.max(0, b - z, z - b - r.h * region.mpp)); };
    onSee(MAPS.filter((r) => off(r) < wide).sort((a, b) => off(a) - off(b)).map((r) => r.id));
  }
  const failed = new Map(); // area -> when to try it again
  /** Asks for the area the view has reached, once the one it is in is running out. */
  function wander(now) {
    if (!onWander || going || now - looked < 250 || fly || drift || filming || glide || !beyond.ready) return;
    looked = now;
    const px = ctl.target.x / region.mpp + region.x0 + region.w / 2, py = ctl.target.z / region.mpp + region.y0 + region.h / 2;
    /** Metres inside an area's edge, or below nothing for metres outside it. */
    const room = (r) => { const x = Math.max(r.x0 - px, px - r.x0 - r.w), y = Math.max(r.y0 - py, py - r.y0 - r.h); return -(x < 0 && y < 0 ? Math.max(x, y) : Math.hypot(Math.max(0, x), Math.max(0, y))) * r.mpp; };
    const here = room(region);
    if (here > 7000) return;
    const best = nextArea(MAPS, region.id, room, (id) => failed.get(id) > now);
    if (!best) return;
    failed.set(best.id, now + 20000); // whatever comes of it, not again at once
    going = true; // one at a time, or a slow one would be given up for the next
    const enough = new Promise((ok) => setTimeout(ok, 30000));
    Promise.race([onWander(best.id), enough]).then((ok) => { if (ok) failed.delete(best.id); }, () => {}).finally(() => { going = false; });
  }

  // The panel covers part of the page, so the picture is centred on what is left.
  function resize() {
    const w = filming?.W ?? innerWidth, h = filming?.H ?? innerHeight;
    const inset = filming ? { left: 0, bottom: fly ? 170 : 0 } : document.body.matches('.fly,.saving') ? { left: 0, bottom: 0 } : panelInset();
    view = { w, h, ...inset };
    grain = filming ? 1 : Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(grain);
    renderer.setSize(w, h, !filming);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, -inset.left / 2, inset.bottom / 2, w, h);
    camera.updateProjectionMatrix();
    [...lines, ...paths, ...leads, ...tarmac].forEach((l) => l.material.resolution.set(w, h));
    dirty = true;
  }
  /** Keeps the picture centred on what is left while the panel's edge is dragged. */
  function lean() {
    if (filming || document.body.matches('.fly,.saving')) return;
    Object.assign(view, panelInset());
    camera.setViewOffset(view.w, view.h, -view.left / 2, view.bottom / 2, view.w, view.h);
    dirty = true; wake();
  }
  function panelInset() {
    const r = document.getElementById('panel').getBoundingClientRect();
    return innerWidth > 760 ? { left: r.width, bottom: 0 } : { left: 0, bottom: Math.min(r.height, innerHeight * 0.6) };
  }

  function home(jump = false) {
    if (!region) return;
    const own = huts.filter((h) => h.region === region.id).map((h) => toWorld(region, h.lat, h.lon));
    const list = own.length ? own : [{ x: -region.sx * 0.3, z: -region.sz * 0.3 }, { x: region.sx * 0.3, z: region.sz * 0.3 }];
    const xs = list.map((p) => p.x), zs = list.map((p) => p.z);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const freeW = Math.max(260, view.w - view.left), freeH = Math.max(200, view.h - view.bottom);
    const t = Math.tan(camera.fov * Math.PI / 360) * 2;
    const dist = Math.max((z1 - z0 + 7000) * 0.92 / (t * freeH / view.h), (x1 - x0 + 7000) * 1.25 / (t * freeW / view.h));
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2 + (z1 - z0) * 0.04;
    move(new THREE.Vector3(x, heightAt(x, z) * LIFT, z), dist, 0.72, 0, jump);
  }

  /** Swings the camera to look at `target` from `dist` metres, `tilt` radians off vertical. */
  function move(target, dist, tilt, turn, jump = false) {
    const pos = new THREE.Vector3().setFromSphericalCoords(Math.min(dist, ctl.maxDistance), tilt, turn).add(target);
    if (jump || calm.matches) { camera.position.copy(pos); ctl.target.copy(target); glide = null; dirty = true; return; }
    glide = { t: 0, p0: camera.position.clone(), p1: pos, q0: ctl.target.clone(), q1: target };
  }
  const where = () => {
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(ctl.target));
    return { dist: s.radius, tilt: s.phi, turn: s.theta };
  };

  function focus(lat, lon) {
    if (!region) return;
    const w = where();
    move(place(lat, lon), Math.min(w.dist, 11000), Math.min(1.05, Math.max(w.tilt, 0.85)), w.turn);
  }
  function frame(points) {
    if (!region || !points.length) return;
    const box = new THREE.Box3().setFromPoints(points.map((p) => place(p[0], p[1])));
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const t = Math.tan(camera.fov * Math.PI / 360) * 2;
    const dist = Math.max((s.z + 3000) / (t * (view.h - view.bottom) / view.h), (s.x + 3000) / (t * (view.w - view.left) / view.h));
    move(c, dist * 1.15, 0.8, 0);
  }
  /** The place in the middle of what can be seen, and about how many metres of land are in view. */
  const middle = () => (region ? { ...fromWorld(region, ctl.target.x, ctl.target.z), wide: camera.position.distanceTo(ctl.target) * Math.tan(camera.fov * Math.PI / 360) * 2 * Math.min(1, camera.aspect) } : null);
  const zoom = (f) => { const w = where(); move(ctl.target.clone(), Math.max(ctl.minDistance, w.dist * f), w.tilt, w.turn); };
  const rotate = () => { const w = where(); move(ctl.target.clone(), w.dist, Math.max(w.tilt, 0.5), w.turn + Math.PI / 4); };
  const tilt = () => { const w = where(); move(ctl.target.clone(), w.dist, w.tilt < 0.3 ? 0.95 : 0.02, w.turn); };
  function pan(dx, dy) {
    onDrag();
    const w = where(), k = w.dist * 0.12, c = Math.cos(w.turn), s = Math.sin(w.turn);
    const q = ctl.target.clone();
    q.x += (dx * c + dy * s) * k; q.z += (dy * c - dx * s) * k;
    move(q, w.dist, w.tilt, w.turn);
  }

  function setHuts(list) { huts = list; drawHuts(); }
  /** Whether a place is on this area's map or within so many metres of it. */
  const around = (lat, lon, wide = 40000) => { const { x, z } = toWorld(region, lat, lon); return Math.abs(x) < region.sx / 2 + wide && Math.abs(z) < region.sz / 2 + wide; };
  /** A marker for every hut in the country, so that none waits for its area to load. */
  function drawHuts() {
    pins.forEach((p) => p.el.remove());
    pins = huts.map((h) => {
      const el = document.createElement('button');
      el.className = 'm';
      el.innerHTML = HUT;
      const label = document.createElement('span');
      label.textContent = h.name;
      el.append(label);
      el.setAttribute('aria-label', h.name);
      el.addEventListener('click', () => onPick(h));
      el.style.display = 'none';
      marks.append(el);
      return { h, el, wide: h.name.length * 7.4 + 34, name: fresh() };
    });
    dirty = true;
  }
  function paintHuts(isBagged, id) {
    chosen = id;
    for (const p of pins) {
      const b = isBagged(p.h.id);
      p.el.firstChild.classList.toggle('v', b);
      p.el.classList.toggle('on', p.h.id === id);
      p.el.setAttribute('aria-label', `${p.h.name}, ${b ? 'bagged' : 'not bagged'}`);
      p.bagged = b;
    }
    drawLamps();
    dirty = true;
  }

  const drawLamps = () => { if (region && height) sky.setLamps(pins.filter((p) => p.bagged).map((p) => place(p.h.lat, p.h.lon, 40))); };
  /** Moving sun and weather, or null for the painted light. */
  async function setSky(next) {
    if (next && style === 'treasure') return false; // drawn in ink, there is no light to move
    const done = await sky.set(next);
    if (!next) { const now = style; style = ''; await setStyle(now, names); }
    dirty = true;
    return done;
  }

  // ---- Road ends and campsites ---------------------------------------------
  let openEnd = null, signs = [], roads = [], tarmac = [];
  function setEnds(list) { putSigns(list, false, SIGN, 'road end', onEnd); }
  /** Campsites show anywhere in the country, as huts do. */
  function setCamps(list) { putSigns(list, true, TENT, 'campsite', onCamp); }
  /** Places that depend on the tide show as campsites do. */
  function setTides(list) { putSigns(list, 'tide', tideSign, 'tide times', onTide); }
  function putSigns(list, camp, art, what, pick) {
    signs = signs.filter((p) => { if (p.camp === camp) p.el.remove(); return p.camp !== camp; }).concat(list.map((h) => {
      const el = document.createElement('button');
      el.className = `m end${camp ? ' tent' : ''}`;
      el.innerHTML = typeof art === 'function' ? art(h) : art;
      const label = document.createElement('span');
      label.textContent = h.name;
      el.append(label);
      el.setAttribute('aria-label', `${h.name}, ${what}`);
      el.addEventListener('click', () => pick(h));
      el.style.display = 'none';
      marks.append(el);
      return { h, el, camp, end: !camp, wide: h.name.length * 7 + 30, sign: fresh(), name: fresh() };
    }));
    dirty = true;
  }
  // Place names with a story behind them, waterfalls, hot springs, swimming spots and bridges. There are thousands, so each gets its sign the first time it is to be seen.
  let tales = [];
  const TALES = { // what each sort is called, its sign, and what a tap on it does
    name: { label: (h) => h.name, told: (h) => `${h.name}, the story of its name`, sign: nameSign, tap: (h) => onName(h) },
    fall: { label: (h) => h.name || 'Waterfall', told: (h) => `${h.name || 'Unnamed'}, waterfall`, sign: fallSign, tap: (h) => onFall(h) },
    dip: { label: dipTitle, told: (h) => `${dipTitle(h)}, ${h.hot ? 'hot spring' : 'swimming spot'}`, sign: dipSign, tap: (h) => onDip(h) },
    bridge: { label: bridgeTitle, told: (h) => `${bridgeTitle(h)}, ${BRIDGES[h.kind][0]}, ${h.long} metres`, sign: bridgeSign, tap: (h) => onBridge(h) },
    cave: { label: (h) => h.name, told: (h) => `${h.name}, ${caveKind(h).toLowerCase()}`, sign: caveSign, tap: (h) => onCave(h) },
    coast: { label: coastTitle, told: (h) => `${h.name || 'Unnamed'}, ${coastWhat(h).toLowerCase()}`, sign: coastSign, tap: (h) => onCoast(h) },
    relic: { label: (h) => h.name, told: (h) => `${h.name}, ${RELICS[h.kind].one.toLowerCase()}`, sign: relicSign, tap: (h) => onRelic(h) },
    strange: { label: (h) => h.name, told: strangeTold, sign: strangeSign, tap: (h) => onStrange(h) },
    lost: { label: lostTitle, told: (h) => `${h.name || 'Unnamed'}, lost hut`, sign: lostSign, tap: (h) => onLost(h) },
    korero: { label: (h) => h.name, told: (h) => `${h.name}, a Māori story`, sign: koreroSign, tap: (h) => onKorero(h) },
    step: { label: stepTitle, told: (h) => `${h.climb ? 'Climb ' : ''}${h.no}, ${h.name}`, sign: stepSign, tap: (h) => onStep(h) },
    wreck: { label: (h) => h.name, told: (h) => `${h.name}, plane wreck`, sign: wreckSign, tap: (h) => onWreck(h) },
    tree: { label: (h) => h.name, told: (h) => `${h.name}, giant or famous tree`, sign: treeSign, tap: (h) => onTree(h) },
    secret: { label: spotTitle, told: (h) => `${spotTitle(h)}, mystery spot you have found`, sign: spotSign, tap: (h) => onSecret(h) },
    trout: { label: (h) => h.name, told: (h) => `${h.name}, trout water`, sign: troutSign, tap: (h) => onTrout(h) },
  };
  const setNames = (list) => putTales(list, 'name'), setFalls = (list) => putTales(list, 'fall'), setDips = (list) => putTales(list, 'dip'), setBridges = (list) => putTales(list, 'bridge'), setCaves = (list) => putTales(list, 'cave'), setCoast = (list) => putTales(list, 'coast'), setRelics = (list) => putTales(list, 'relic'), setLost = (list) => putTales(list, 'lost'), setKorero = (list) => putTales(list, 'korero'), setSteps = (list) => putTales(list, 'step'), setWrecks = (list) => putTales(list, 'wreck'), setTrees = (list) => putTales(list, 'tree'), setStrange = (list) => putTales(list, 'strange'), setSecrets = (list) => putTales(list, 'secret'), setTrout = (list) => putTales(list, 'trout');
  function putTales(list, sort) {
    tales = tales.filter((p) => { if (p.sort === sort) p.el?.remove(); return p.sort !== sort; }).concat(list.map((h) => ({ h, sort, el: null, end: true, tale: true, wide: TALES[sort].label(h).length * 7 + 30, sign: fresh(), name: fresh() })));
    dirty = true;
  }
  function makeTale(p) {
    const its = TALES[p.sort];
    p.el = document.createElement('button');
    p.el.className = 'm end name';
    p.el.innerHTML = its.sign(p.h);
    const label = document.createElement('span');
    label.textContent = its.label(p.h);
    p.el.append(label);
    p.el.setAttribute('aria-label', its.told(p.h));
    p.el.addEventListener('click', () => its.tap(p.h));
    marks.append(p.el);
  }
  /** The names worth showing: near ones only, so that the signs come in as the view goes down to the ground. */
  function aimTales() {
    const wide = camera.position.distanceTo(ctl.target), reach = Math.min(TALES_TO, wide * 1.6);
    for (const p of tales) p.show = false;
    return wide > TALES_FROM ? tales.filter((p) => (p.h.id === openEnd || p.sort === 'step') && aim(p)) : tales.filter((p) => (p.show = aim(p) && (p.d < reach * (p.sign.on ? 1.05 : 1) || p.h.id === openEnd || p.sort === 'step'))); // one too far off must not be drawn at all
  }
  // ---- The names of rivers, lakes and the sea ------------------------------
  let waters = [], roadsWritten = 0, close = [], closeTo = null; // all of them, those within reading distance, and where the view was when they were sorted out
  function setWaters(list) {
    rename(waters.filter((p) => p.w.kind !== 'road'), list);
  }
  /** Takes some names down and puts others up. */
  function rename(old, list) {
    old.forEach((p) => p.el?.remove());
    const gone = new Set(old);
    waters = waters.filter((p) => !gone.has(p)).concat(list.map((w) => ({ w, el: null, state: fresh(), up: false })));
    closeTo = null; dirty = true;
  }
  /** There are thousands, so only the ones near enough to read are looked at, and those are sorted out again once the view has moved a little. */
  function nearWaters() {
    const c = camera.position, wide = c.distanceTo(ctl.target);
    if (closeTo && closeTo.laid === laid && closeTo.at.distanceTo(c) < closeTo.wide * 0.05) return close;
    closeTo = { at: c.clone(), wide, laid };
    const slack = wide * 0.05;
    close = waters.filter((p) => {
      if (p.w.region && p.w.region !== region.id) return p.up; // a road that is only drawn on another area's map
      if (p.laid !== laid) {
        if (!p.region) Object.assign(p, toWorld(region, p.w.lat, p.w.lon)); else if (p.region !== region) carry(p, p.region, region); // quicker than from the start
        p.region = region; p.laid = laid; p.at = null;
      }
      return Math.hypot(p.x - c.x, p.z - c.z, c.y) < readFrom(p.w) + slack || p.up;
    });
    return close;
  }
  const W = new THREE.Vector3();
  /** Whether a hill stands between the view and a place on the ground. */
  function behindHill(at) {
    const far = at.distanceTo(camera.position);
    for (let i = 4; i < 24; i++) { // the banks right beside it don't count
      W.lerpVectors(at, camera.position, (i / 24) ** 2);
      if (heightAt(W.x, W.z) * LIFT > W.y + far * 0.006) return true;
    }
    return false;
  }
  function drawWaters(boxes, now) {
    const seen = [], away = [];
    if (region && height) for (const p of nearWaters()) {
      p.at ??= new THREE.Vector3(p.x, Math.max(0, heightAt(p.x, p.z)) * LIFT + 30, p.z);
      const d = p.at.distanceTo(camera.position);
      V.copy(p.at).project(camera);
      const x = (V.x + 1) / 2 * view.w, y = (1 - V.y) / 2 * view.h;
      if (V.z >= 1 || d > readFrom(p.w) || d > scene.fog.far * 0.8 || x < view.left || x > view.w || y < 0 || y > view.h - view.bottom || (p.w.region && p.w.region !== region.id)) { away.push(p); continue; }
      let deg = 0;
      if (p.w.turn !== null) {
        const a = p.w.turn * Math.PI / 180, l = d * 0.02;
        W.set(p.x + Math.sin(a) * l, p.at.y, p.z - Math.cos(a) * l).project(camera);
        deg = upright(Math.atan2((V.y - W.y) * view.h, (W.x - V.x) * view.w) * 180 / Math.PI);
        if (p.up && Math.abs(deg - p.deg) > 90 && Math.abs(deg) > 80) deg += deg > 0 ? -180 : 180; // one that stands on end doesn't flip back and forth
      }
      seen.push({ p, w: p.w, state: p.state, x, y, deg, d });
    }
    for (const p of away) steady(p.state, never, now);
    const taken = new Set([...signs, ...tales].filter((p) => p.show && !p.quiet).map((p) => p.h.name));
    const up = new Set(choose(seen, boxes, { inside: [view.left, 0, view.w, view.h - view.bottom], most: small ? 14 : 34, now, taken, clear: (c) => !behindHill(c.p.at) }).map((c) => {
      const { p } = c;
      if (!p.el) { p.el = write(p.w); marks.prepend(p.el); }
      p.deg = c.deg;
      p.el.style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px)`;
      lay(p.el, c.deg);
      return p;
    }));
    for (const p of close) if (p.up !== up.has(p)) { p.up = !p.up; p.el.style.display = p.up ? '' : 'none'; }
  }
  /** The road end or campsite whose page is open always shows, and its name too. */
  function setOpenEnd(id) { openEnd = id; dirty = true; }
  let planned = null; // while a plan is open, the ids of its stops
  /** While a plan is open, anywhere it could stop goes ahead of all other signs and names, so that it can be tapped. ids: the plan's own stops, or null when none is open. */
  function setPlanning(ids) { planned = ids && new Set(ids); dirty = true; }
  const planning = () => planned && !fly && !filming;
  const ASIDE = [[0, 0], [24, 0], [-24, 0], [0, -26], [48, 0], [-48, 0]], CLOSE = 30000; // pixels, and metres: further off, a step would be too long
  const boxOf = (p, [x, y] = [0, 0]) => (p.h.climb ? [p.x + x - 11, p.y + y - 11, p.x + x + 11, p.y + y + 11, p] : [p.x + x - 9, p.y + y - 19, p.x + x + 9, p.y + y, p]);
  /** Moves a sign that must not be hidden to beside what has its place. */
  function stepAside(boxes, p) {
    const free = (s, room) => !hits(boxes, boxOf(p, s), p, room);
    if (!p.aside || !free(p.aside, 0)) p.aside = ASIDE.find((s) => free(s, 3)) ?? ASIDE[0]; // it stays where it is for as long as there is room
    p.x += p.aside[0]; p.y += p.aside[1];
  }
  /** Gives each of some signs its place, in order, or hides it if that is taken. */
  function giveRoom(list, boxes, now) {
    for (const p of list) {
      const must = p.h.own || p.h.climb || !!planned?.has(p.h.id);
      if (must || (planning() && isStop(p) && p.d < CLOSE)) stepAside(boxes, p);
      const own = boxOf(p);
      p.show = steady(p.sign, (room) => p.h.id === openEnd || must || p.sort === 'step' || !hits(boxes, own, p, room), now);
      if (p.show) boxes.push(own);
    }
  }
  const isStop = (p) => !p.tale && p.camp !== 'tide'; // a road end or a campsite
  const inTurn = (a, b) => (b.sort === 'step') - (a.sort === 'step') || (b.h.id === openEnd) - (a.h.id === openEnd) || !!b.h.own - !!a.h.own || !!planned?.has(b.h.id) - !!planned?.has(a.h.id) || !!a.tale - !!b.tale || rank(a) - rank(b);
  /** Huts come first: any other sign that would sit on a hut is hidden or steps aside, and a name that would cover anything is hidden. first: the signs that have their places already. */
  function drawSigns(boxes, now, first) {
    const rest = [...signs.filter((p) => !(first && isStop(p)) && aim(p)), ...aimTales()].sort(inTurn), seen = [...(first ?? []), ...rest];
    giveRoom(rest, boxes, now);
    for (const p of seen) {
      if (!p.show) continue;
      const b = [p.x + 11, p.y - 22, p.x + p.wide, p.y + 2];
      p.quiet = !steady(p.name, (room) => p.h.id === openEnd || (names && p.h.name && b[2] + room <= view.w && !hits(boxes, b, p, room)), now);
      if (!p.quiet) boxes.push([...b, null]);
    }
    for (const p of [...signs, ...tales]) {
      if (!p.show) { steady(p.sign, never, now); steady(p.name, never, now); }
      if (!p.el) { if (!p.show) continue; makeTale(p); }
      if (p.tale) p.el.classList.toggle('on', p.h.id === openEnd);
      raise(p);
      if (!p.show) continue;
      p.el.classList.toggle('quiet', p.quiet);
      p.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
      p.el.style.zIndex = p.h.id === openEnd ? 19999 : p.sort === 'step' && !p.h.climb ? 5000 - p.h.no : p.h.own ? 5500 + lift() : Math.max(1, 4000 - Math.round(p.d / 40)) + (isStop(p) ? lift() : 0);
    }
  }
  /** list: [{region, surface, points}], drawn on the ground under the rivers and tracks. named: their names, from roadNames in waters.js. */
  function setRoads(list, named = []) {
    roads = list; drawRoads();
    if (named.length !== roadsWritten) { roadsWritten = named.length; rename(waters.filter((p) => p.w.kind === 'road'), named); } // areas only ever add theirs, or all go
  }
  function drawRoads() {
    tarmac.forEach((l) => { scene.remove(l); l.geometry.dispose(); l.material.dispose(); });
    tarmac = [];
    dirty = true;
    if (!region || !height) return;
    const xyz = [], inside = (v) => Math.abs(v.x) < region.sx / 2 && Math.abs(v.z) < region.sz / 2;
    for (const r of roads) {
      if (r.region !== region.id) continue;
      const vs = trace(r.points, 22);
      for (let i = 1; i < vs.length; i++) if (inside(vs[i - 1]) && inside(vs[i])) xyz.push(...vs[i - 1].toArray(), ...vs[i].toArray());
    }
    if (!xyz.length) return;
    for (const [color, linewidth, renderOrder] of [[0xf3e6c4, 4.4, -4], [0x3b2f25, 2.8, -3]]) {
      const l = new LineSegments2(new LineSegmentsGeometry().setPositions(xyz), new LineMaterial({ color, transparent: true, depthWrite: false, fog: false, linewidth, opacity: 0.9 }));
      l.material.resolution.set(view.w, view.h);
      l.frustumCulled = false;
      l.renderOrder = renderOrder;
      scene.add(l);
      tarmac.push(l);
    }
  }

  const V = new THREE.Vector3();
  let laid = 0; // goes up when the ground under the markers changes
  /** Works out where a marker falls on the screen, and whether it can be seen. */
  function aim(p) {
    p.show = false;
    if (!region || (p.end && !around(p.h.lat, p.h.lon)) || !height) return false;
    if (p.laid !== laid) { p.at = place(p.h.lat, p.h.lon, 40); p.laid = laid; }
    V.copy(p.at);
    p.d = V.distanceTo(camera.position);
    V.project(camera);
    p.x = (V.x + 1) / 2 * view.w; p.y = (1 - V.y) / 2 * view.h;
    p.show = V.z < 1 && p.d < scene.fog.far * 0.9 && p.x > view.left - 20 && p.x < view.w + 20 && p.y > -20 && p.y < view.h - view.bottom + 20;
    return p.show;
  }
  // Where the map's buttons are, looked up again now and then as they come and go.
  let covered = [], coveredAt = -1e9;
  function buttons() {
    if (performance.now() - coveredAt > 500) {
      coveredAt = performance.now();
      covered = [...document.querySelectorAll('#tools button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - 4, r.top - 4, r.right + 4, r.bottom + 4, null]);
    }
    return covered;
  }
  const never = () => false;
  /** Shows or hides a marker. There are over a thousand, so the page is only touched when that changes. */
  const raise = (p) => { if (p.up !== p.show) { p.up = p.show; p.el.style.display = p.show ? '' : 'none'; } };
  /** Whether a box, with some room around it, touches any of the others but its own. */
  const hits = (boxes, b, own, room) => boxes.some((o) => o[4] !== own && b[0] - room < o[2] && b[2] + room > o[0] && b[1] - room < o[3] && b[3] + room > o[1]);
  let again = 0;
  const lift = () => (planning() ? 6000 : 0); // over photos and track notes too
  function drawPins() {
    const now = performance.now();
    const seen = pins.filter(aim);
    // Nearest huts get their names first. A name that would cover another hut stays hidden.
    seen.sort((a, b) => (b.h.id === chosen) - (a.h.id === chosen) || rank(a) - rank(b));
    const boxes = [];
    if (!filming) drawAreas(boxes, now, camera.position.distanceTo(ctl.target)); // over the huts, which are only dots from there
    boxes.push(...seen.map((p) => [p.x - 11, p.y - 11, p.x + 11, p.y + 11, p]));
    const me = dotAt(); // no name over the walker either: in a video names are larger, so they start further off
    if (me) boxes.push(filming ? [me.x - 100, me.y - 32, me.x + 30, me.y + 32, null] : [me.x - 18, me.y - 18, me.x + 18, me.y + 18, null]);
    boxes.push(...(filming ? [[0, 0, view.w, view.h * 0.18, null]] : buttons())); // nor under the map's buttons or a video's title
    const first = planning() ? signs.filter((p) => isStop(p) && aim(p)).sort(inTurn) : null;
    if (first) giveRoom(first, boxes, now);
    let named = 0;
    marks.classList.toggle('far', camera.position.distanceTo(ctl.target) > 330000);
    for (const p of seen) {
      const b = filming ? [p.x + 20, p.y - 19, p.x + 40 + p.h.name.length * 12, p.y + 19] : [p.x + 12, p.y - 14, p.x + p.wide, p.y + 12]; // names are larger in a video
      p.quiet = !steady(p.name, (room) => p.h.id === chosen || (names && named <= 40 && b[2] + room <= view.w && !hits(boxes, b, p, room)), now);
      if (!p.quiet) { boxes.push([...b, null]); named++; }
    }
    for (const p of pins) {
      if (!p.show) steady(p.name, never, now);
      raise(p);
      if (!p.show) continue;
      p.el.classList.toggle('quiet', p.quiet);
      p.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
      p.el.style.zIndex = p.h.id === chosen ? 19999 : Math.max(1, 5000 - Math.round(p.d / 40)) + lift();
    }
    drawSigns(boxes, now, first);
    if (!filming) drawWaters(boxes, now);
    // The map may have come to rest by the time a name can go up again, so it is drawn once more then.
    const rests = (s) => s && now - s.off < REST;
    if (!again && ([...pins, ...signs, ...tales].some((p) => rests(p.name) || rests(p.sign)) || close.some((p) => rests(p.state)))) again = setTimeout(() => { again = 0; dirty = true; }, REST + 20);
  }

  // ---- The names of the areas, on the treasure map ------------------------
  const areas = REGIONS.map((r) => ({ r, el: null, state: fresh(), up: false }));
  /** Written large over the land from further off, where hut names no longer fit. */
  function drawAreas(boxes, now, reach) {
    const show = treasure() && names && !fly && reach > 100000 && reach < 900000, mid = areas.map((p) => {
      p.x = (p.r.x0 + p.r.w / 2 - region.x0 - region.w / 2) * region.mpp; p.z = (p.r.y0 + p.r.h / 2 - region.y0 - region.h / 2) * region.mpp;
      return [Math.hypot(p.x - ctl.target.x, p.z - ctl.target.z), p];
    }).sort((a, b) => a[0] - b[0]);
    for (const [, p] of mid) {
      let on = false, x, y;
      if (show) {
        V.set(p.x, heightAt(p.x, p.z) * LIFT, p.z).project(camera);
        x = (V.x + 1) / 2 * view.w; y = (1 - V.y) / 2 * view.h;
        const half = p.r.name.length * 6.6 + 8, b = [x - half, y - 13, x + half, y + 13];
        on = V.z < 1 && steady(p.state, (room) => b[0] > view.left && b[2] < view.w && b[1] > 0 && b[3] < view.h - view.bottom && !boxes.some((o) => b[0] - room < o[2] && b[2] + room > o[0] && b[1] - room < o[3] && b[3] + room > o[1]), now);
        if (on) boxes.push([...b, null]);
      }
      if (on && !p.el) { p.el = document.createElement('div'); p.el.className = 'areaname'; p.el.innerHTML = '<span></span>'; p.el.firstChild.textContent = p.r.name; marks.append(p.el); }
      if (p.up !== on) { p.up = on; p.el.style.display = on ? '' : 'none'; }
      if (on) p.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
  }

  // ---- This device's position ----------------------------------------------
  let here = null, follow = false, seek = false, dot = null, ring = null, hands = null;
  const dropRing = () => { if (ring) { scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); ring = null; } };
  /** Shows where this device is, or stops showing it. With `keep` the view keeps to it, and with `go` it closes in on it. */
  function setHere(fix, keep = false, go = false) {
    here = fix; follow = !!fix && keep; seek = follow && (go || seek);
    if (!fix) { dot?.remove(); dot = null; }
    drawRing();
    if (follow && !seek) stay();
    dirty = true;
  }
  /** The ring around the position is how far off it may be. */
  function drawRing() {
    dropRing();
    if (!here || !region || !height || here.accuracy < 15 || here.accuracy > 20000) return;
    const { x, z } = toWorld(region, here.lat, here.lon), g = new LineGeometry(), points = [];
    for (let i = 0; i <= 72; i++) { const a = i / 36 * Math.PI, px = x + Math.cos(a) * here.accuracy, pz = z + Math.sin(a) * here.accuracy; points.push(px, heightAt(px, pz) * LIFT + 20, pz); }
    g.setPositions(points);
    ring = new Line2(g, new LineMaterial({ color: 0x1769d2, linewidth: 2.5, transparent: true, opacity: 0.85, fog: false, depthTest: false }));
    ring.material.resolution.set(view.w, view.h);
    ring.frustumCulled = false; ring.renderOrder = 5;
    scene.add(ring);
  }
  const busy = () => fly || drift || filming || hands;
  /** Walks the view along with the position. */
  function stay() {
    if (busy() || glide || !region || !height) return;
    const at = place(here.lat, here.lon), w = where();
    if (at.distanceTo(ctl.target) > w.dist * 0.01) move(at, w.dist, w.tilt, w.turn);
  }
  /** Goes to the position once there is ground to show there. A long way off it jumps, and the area there loads as it does when scrolling. */
  function goHere() {
    if (busy() || !region || !height || !(beyond.ready || onMap(region.id, here.lat, here.lon))) return;
    seek = false;
    const at = place(here.lat, here.lon), w = where();
    move(at, Math.min(w.dist, 9000), Math.min(1.05, Math.max(w.tilt, 0.85)), w.turn, at.distanceTo(ctl.target) > 80000);
  }
  function drawHere() {
    if (!here || !region || !height) return;
    if (!dot) { dot = document.createElement('div'); dot.className = 'me'; dot.innerHTML = '<i></i>'; dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', 'You are here'); marks.append(dot); }
    V.copy(place(here.lat, here.lon, 40)).project(camera);
    dot.style.display = V.z < 1 ? '' : 'none';
    dot.style.transform = `translate(${((V.x + 1) / 2 * view.w).toFixed(1)}px,${((1 - V.y) / 2 * view.h).toFixed(1)}px)`;
    dot.classList.toggle('moving', here.heading !== null);
    dot.firstChild.style.transform = here.heading === null ? '' : `rotate(${here.heading + where().turn * 180 / Math.PI}deg)`;
  }

  // ---- Photos --------------------------------------------------------------
  let prints = [];
  function setPhotos(list) {
    prints.forEach((p) => p.el?.remove());
    prints = list.map((p) => ({ ...p, el: null }));
    dirty = true;
  }
  function makePrint(p) {
    p.el = document.createElement('button');
    p.el.className = 'print';
    p.el.innerHTML = '<img alt=""><b></b>';
    p.el.addEventListener('click', () => onPhotos(p.ids));
    marks.append(p.el);
    setThumb(p.el.firstChild, p.id);
  }
  // ---- Track notes ---------------------------------------------------------
  let flags = [];
  function setPins(list) {
    flags.forEach((p) => p.el?.remove());
    flags = list.map((p) => ({ ...p, el: null }));
    dirty = true;
  }
  function makeFlag(p) {
    p.el = document.createElement('button');
    p.el.className = 'pinflag';
    p.el.innerHTML = `${pinSign(p)}<b></b>`;
    p.el.addEventListener('click', () => onPins(p.ids));
    marks.append(p.el);
  }

  /** Puts photos or track notes on the screen, gathering any closer than `gap` pixels. */
  function drawStuck(list, gap, [left, up], make, label) {
    const seen = [];
    for (const p of list) {
      p.ids = null;
      if (!region || !height || !around(p.lat, p.lon)) continue;
      V.copy(place(p.lat, p.lon, 40));
      const d = V.distanceTo(camera.position);
      V.project(camera);
      const x = (V.x + 1) / 2 * view.w, y = (1 - V.y) / 2 * view.h;
      if (V.z < 1 && x > view.left - 20 && x < view.w + 20 && y > 0 && y < view.h - view.bottom + 50) seen.push({ x, y, d, p });
    }
    for (const { x, y, items } of gather(seen, gap)) {
      const { p, d } = items[0];
      p.ids = items.map((i) => i.p.id);
      if (!p.el) make(p);
      p.el.lastChild.textContent = items.length > 1 ? items.length : '';
      p.el.setAttribute('aria-label', label(p, items.length));
      p.el.style.transform = `translate(${(x - left).toFixed(1)}px,${(y - up).toFixed(1)}px)`;
      p.el.style.zIndex = Math.max(1, 5000 - Math.round(d / 40));
    }
    for (const p of list) if (p.el) p.el.style.display = p.ids ? '' : 'none';
  }
  function drawPhotos() {
    drawStuck(prints, 46, [21, 60], makePrint, (_, n) => (n > 1 ? `${n} photos` : 'Photo'));
    drawStuck(flags, 26, [17, 40], makeFlag, (p, n) => (n > 1 ? `${n} track notes` : pinKind(p).name));
  }

  function clearLines() {
    lines.forEach((l) => { scene.remove(l); l.geometry.dispose(); l.material.dispose(); });
    lines = [];
    glow.set([]);
    dirty = true;
  }
  function addLine(vs, opt) {
    const g = new LineGeometry();
    g.setPositions(vs.flatMap((v) => [v.x, v.y, v.z]));
    const l = new Line2(g, new LineMaterial({ transparent: true, fog: false, ...opt }));
    l.material.resolution.set(view.w, view.h);
    l.computeLineDistances();
    l.frustumCulled = false;
    scene.add(l);
    lines.push(l);
    return l;
  }
  const drape = (points) => {
    const every = Math.max(1, Math.floor(points.length / 3000));
    return points.filter((_, i) => i % every === 0 || i === points.length - 1).map((p) => place(p[0], p[1], 35));
  };
  /** The colour of a plan or a tramp on this map style. */
  const wayColour = () => (treasure() ? 0xa3200f : sunny.value ? 0x1b3f8f : 0xffe9b8);
  /** With `faint` they are thinner and the colour of the walked tracks, so that they fill in the stretches no mapped track covers. legs go over them, as in showPlan. */
  function showTracks(list, faint = false, legs = []) {
    clearLines();
    if (!region) return;
    for (const points of list) {
      const vs = drape(points);
      if (faint) { addLine(vs, { color: pathColour(true), linewidth: 2.5, opacity: 0.8 }); continue; }
      addLine(vs, { color: wayColour(), linewidth: 2, opacity: 0.4, depthTest: false });
      addLine(vs, { color: wayColour(), linewidth: 3.5 });
    }
    drawLegs(legs, 1.5);
  }
  // ---- The plan that is open ----------------------------------------------
  // Its arrows and light are on a canvas over the 3D one, so that nothing under them has to be drawn again.
  const shine = stage.appendChild(document.createElement('canvas'));
  shine.className = 'glow';
  let onGround = null; // the walk's points on the ground, for the area and heights they were worked out with
  const glow = createGlow({
    canvas: shine,
    size: () => [view.w, view.h],
    place(pts, xy) {
      if (onGround?.pts !== pts || onGround.laid !== laid || onGround.region !== region) onGround = { pts, laid, region, vs: pts.map((p) => place(p[0], p[1], 35)) };
      onGround.vs.forEach((v, i) => {
        V.copy(v).project(camera);
        const ok = V.z < 1 && Math.abs(V.x) < 6 && Math.abs(V.y) < 6;
        xy[i * 2] = ok ? (V.x + 1) / 2 * view.w : NaN; xy[i * 2 + 1] = ok ? (1 - V.y) / 2 * view.h : NaN;
      });
      return 2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(ctl.target) / view.h;
    },
  });
  /** Two stops with no known track between them: small dots straight through the air. Laid on the ground it bends with the hills, and looks like a way to walk. */
  function noTrack(a, b) {
    const ends = [place(a.lat, a.lon, 90), place(b.lat, b.lon, 90)], dots = { depthTest: false, dashed: true, dashSize: 40, gapSize: 160 };
    addLine(ends, { ...dots, color: 0x14202b, linewidth: 5, opacity: 0.55 }).renderOrder = 1;
    addLine(ends, { ...dots, color: BLANK, linewidth: 3 }).renderOrder = 1.05;
  }
  function drawGlow(legs) {
    glow.set(legs);
    const soft = (n) => ({ depthTest: false, stencilWrite: true, stencilRef: n, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp }); // each spot is coloured once, however often the line crosses itself
    for (const { from: a, to: b, way } of legs) {
      if (!way) { noTrack(a, b); continue; }
      for (const p of way.parts) {
        const vs = trace(p.points), add = (order, opt) => { addLine(vs, { color: GLOW, depthTest: false, ...opt }).renderOrder = order; };
        add(1.1, { linewidth: 34, opacity: 0.24, ...soft(1) });
        add(1.2, { linewidth: 23, opacity: 0.42, ...soft(2) });
        add(p.guides ? 1.35 : 1.3, { linewidth: p.guides ? 13 : 10, color: p.guides ? AQUA : 0xffffff });
        add(1.4, { linewidth: 6, ...(p.unofficial ? { dashed: true, dashSize: 50, gapSize: 110 } : !p.formed && { dashed: true, dashSize: 150, gapSize: 90 }) });
      }
    }
  }
  /** legs: [{ from, to, way, tint }], where tint is a colour of its own for a trip shown among others. Each is a way along the tracks, or a straight dotted line when no track joins its two stops. walk: the legs of the plan that is open, in the order they are walked, which glow under the rest. */
  function showPlan(legs, walk = []) {
    clearLines();
    if (!region) return;
    drawGlow(walk);
    drawLegs(legs);
  }
  /** Many plans at once are seen from further off than one, so theirs are `wide` times the width. */
  function drawLegs(legs, wide = 1) {
    const color = wayColour(), dash = { dashed: true, dashSize: 260, gapSize: 180 };
    for (const { from: a, to: b, way, tint } of legs) {
      if (tint && way) for (const p of way.parts) addLine(trace(p.points), { color: p.guides ? AQUA : 0xfff8e6, linewidth: (p.guides ? 8 : 7) * wide, depthTest: false }).renderOrder = 2; // an edge, so that any colour shows on any ground
      if (way) for (const p of way.parts) addLine(trace(p.points), { color: tint ?? color, linewidth: 4 * wide, depthTest: false, ...(p.unofficial ? { ...dash, dashSize: 50, gapSize: 110 } : p.formed ? {} : { ...dash, dashSize: 150, gapSize: 90 }) }).renderOrder = tint ? 3 : 0; // a climb lies over the plan it is part of
      else noTrack(a, b);
    }
  }

  // ---- The track network, under everything else --------------------------
  const treasure = () => style === 'treasure';
  const pathColour = (walked) => (treasure() ? (walked ? 0xc4301a : 0x6e3c1e) : walked ? (sunny.value ? 0xc93f0c : 0xf2622e) : sunny.value ? 0x4b3324 : 0xfff3d6);
  /** Follows the ground between points, which can be far apart on a straight track. */
  function trace(points, up = 35) {
    const out = [];
    const add = (x, z) => out.push(new THREE.Vector3(x, heightAt(x, z) * LIFT + up, z));
    let a = null;
    for (const p of points) {
      const b = toWorld(region, p[0], p[1]);
      if (a) {
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 80));
        for (let k = 0; k < n; k++) add(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n);
      }
      a = b;
    }
    if (a) add(a.x, a.z);
    return out;
  }
  /** Whether any of a line is on the part of the screen the panel leaves clear, and not lost in the distance. */
  function sees(points) {
    if (!region || !height) return false;
    const xyz = strip(points), far = scene.fog.far * 0.8;
    for (let i = 0; i < xyz.length; i += 3) {
      V.fromArray(xyz, i);
      if (V.distanceTo(camera.position) > far) continue;
      V.project(camera);
      const x = (V.x + 1) / 2 * view.w, y = (1 - V.y) / 2 * view.h;
      if (V.z < 1 && x > view.left && x < view.w && y > 0 && y < view.h - view.bottom) return true;
    }
    return false;
  }
  const strips = new WeakMap(); // the points of a track -> { laid, xyz }, as all tracks are drawn again whenever another area's arrive
  /** The pieces of a track as it lies on the ground: both ends of each, one after the other. */
  function strip(points) {
    const had = strips.get(points);
    if (had?.laid === laid) return had.xyz;
    const vs = trace(points, 25), xyz = new Float32Array(Math.max(0, vs.length - 1) * 6);
    for (let i = 1; i < vs.length; i++) { vs[i - 1].toArray(xyz, i * 6 - 6); vs[i].toArray(xyz, i * 6 - 3); }
    strips.set(points, { laid, xyz });
    return xyz;
  }
  /** routes: [{region, points, formed, unofficial, done, todo}], where done and todo are the walked and unwalked pieces, if any is walked. Formed tracks, routes and unofficial routes are each drawn in one go. */
  function setRoutes(list) { routes = list; drawPaths(); }
  function drawPaths() {
    paths.forEach((l) => { scene.remove(l); l.geometry.dispose(); l.material.dispose(); });
    paths = [];
    dirty = true;
    if (!region || !height) return;
    for (const [kind, walked] of ['track', 'route', 'unofficial'].flatMap((k) => [[k, false], [k, true]])) {
      const formed = kind === 'track', unofficial = kind === 'unofficial';
      const some = [];
      for (const r of routes) {
        if (r.formed !== formed || !!r.unofficial !== unofficial) continue;
        const mid = r.points[r.points.length >> 1];
        if (r.region !== region.id && (onMap(region.id, mid[0], mid[1]) || !around(mid[0], mid[1], 90000))) continue; // neighbours overlap, so each track is drawn once
        for (const piece of r.done ? (walked ? r.done : r.todo) : walked ? [] : [r.points]) some.push(strip(piece));
      }
      const xyz = new Float32Array(some.reduce((n, s) => n + s.length, 0));
      some.reduce((n, s) => (xyz.set(s, n), n + s.length), 0);
      if (!xyz.length) continue;
      const g = new LineSegmentsGeometry().setPositions(xyz);
      const l = new LineSegments2(g, new LineMaterial({ color: pathColour(walked), transparent: true, fog: false, linewidth: walked ? 3.4 : formed ? 1.8 : 1.5, opacity: walked ? 1 : 0.85, dashed: !formed, dashSize: unofficial ? 35 : 110, gapSize: 90 }));
      l.material.resolution.set(view.w, view.h);
      l.computeLineDistances();
      l.frustumCulled = false;
      l.renderOrder = walked ? -0.5 : -1;
      l.userData.walked = walked;
      scene.add(l);
      paths.push(l);
    }
  }

  // ---- Guided routes -----------------------------------------------------
  /** routes: [{ points, way }], the way the guide goes. Arrowheads show it, closer together on a one way route. */
  function setGuided(list) { guided = list; drawGuided(); }
  function leadColour() { return sunny.value || treasure() ? 0x00606b : 0x7fe3da; }
  function drawGuided() {
    leads.forEach((l) => { scene.remove(l); l.geometry.dispose(); l.material.dispose(); });
    leads = [];
    dirty = true;
    if (!region || !height) return;
    const rope = [], heads = [], add = (to, vs) => { for (let i = 1; i < vs.length; i++) to.push(...vs[i - 1].toArray(), ...vs[i].toArray()); };
    for (const r of guided) {
      const mid = r.points[r.points.length >> 1];
      if (!onMap(region.id, mid[0], mid[1])) continue;
      add(rope, trace(r.points, 40));
      if (!r.pointed) continue;
      const wide = 111320 * Math.cos(mid[0] * Math.PI / 180), flat = r.points.map((p) => [(p[1] - mid[1]) * wide, (mid[0] - p[0]) * 111320]);
      for (const a of arrows(flat, r.way === 'one' ? 350 : 800, 95)) add(heads, a.map(([x, y]) => place(mid[0] - y / 111320, mid[1] + x / wide, 55)));
    }
    for (const [xyz, linewidth, renderOrder] of [[rope, 2.6, -0.4], [heads, 3.6, 1]]) {
      if (!xyz.length) continue;
      const l = new LineSegments2(new LineSegmentsGeometry().setPositions(xyz), new LineMaterial({ color: leadColour(), transparent: true, fog: false, linewidth }));
      l.material.resolution.set(view.w, view.h);
      l.frustumCulled = false;
      l.renderOrder = renderOrder;
      scene.add(l);
      leads.push(l);
    }
  }

  // ---- Flyby -------------------------------------------------------------
  function startFly(points, m, onTick, { secs, far = 4300 } = {}) {
    clearLines();
    glide = null;
    const vs = points.map((p) => place(p[0], p[1], 35));
    addLine(vs, { color: wayColour(), linewidth: 2.5, opacity: 0.45, depthTest: false });
    const walked = addLine(vs, { color: 0xf2622e, linewidth: 5, depthTest: false });
    const total = m.km.at(-1);
    const time = secs ?? flySecs(total);
    fly = { vs, km: m.km, total, at: 0, playing: true, speed: 1, onTick, walked, far, secs: time };
    fly.plan = planFlight({ at: (km) => along(km).v, total, secs: time, far, ground: (x, z) => heightAt(x, z) * LIFT });
    ctl.enabled = false;
    resize();
    tickFly(0);
  }
  function stopFly() {
    if (!fly) return;
    fly = null;
    ctl.enabled = true;
    walker.visible = false;
    clearLines();
  }
  function along(km) {
    const a = fly.km;
    let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (a[mid] <= km) lo = mid; else hi = mid; }
    const f = a[hi] > a[lo] ? Math.min(1, Math.max(0, (km - a[lo]) / (a[hi] - a[lo]))) : 0;
    return { i: lo, f, v: fly.vs[lo].clone().lerp(fly.vs[hi], f) };
  }
  function tickFly(dt) {
    if (fly.playing) {
      fly.at = Math.min(1, fly.at + dt * fly.speed / fly.secs);
      if (fly.at >= 1) fly.playing = false;
    }
    const km = fly.at * fly.total, here = along(km);
    const { turn, up, front } = fly.plan(fly.at), ahead = along(Math.min(fly.total, km + 1.2)).v;
    const eye = new THREE.Vector3().setFromSphericalCoords(fly.far, Math.PI / 2 - up, turn).add(here.v);
    eye.y = Math.max(eye.y, heightAt(eye.x, eye.z) * LIFT + 350);
    const look = here.v.clone().lerp(ahead, 0.25 + 0.2 * front);
    look.y = here.v.y + 260;
    walker.position.copy(here.v);
    walker.visible = true;
    const soft = dt === 0 ? 1 : 1 - Math.exp(-dt * 2.5);
    camera.position.lerp(eye, soft);
    ctl.target.lerp(look, soft);
    camera.lookAt(ctl.target);
    fly.walked.geometry.instanceCount = Math.max(1, here.i + 1);
    fly.onTick({ at: fly.at, i: here.i, f: here.f, km, playing: fly.playing });
    dirty = true;
  }
  const flyer = {
    start: startFly, stop: stopFly,
    toggle() { if (!fly) return; if (fly.at >= 1) { fly.at = 0; fly.playing = true; } else fly.playing = !fly.playing; tickFly(0); },
    /** 0 holds the walker where they are. */
    speed(s) { if (fly) fly.speed = s; },
    seek(at) { if (fly) { fly.at = at; tickFly(0); } },
  };

  // ---- Screen saver ------------------------------------------------------
  /** Drifts the camera slowly round the huts for `secs`, passing `far` metres off. Null hands the map back. */
  function tour(shot) {
    drift = null;
    ctl.enabled = !shot;
    if (!shot || !region) return;
    glide = null;
    paths.forEach((l) => { l.material.opacity = 0.42; }); // the ground is the picture here
    const list = huts.filter((h) => h.region === region.id).map((h) => toWorld(region, h.lat, h.lon)), along = (k, f) => { const a = list.map((p) => p[k]).sort((x, y) => x - y); return a[Math.round((a.length - 1) * f)]; };
    const spot = (f) => { const x = along('x', 0.5), z = along('z', f); return new THREE.Vector3(x, heightAt(x, z) * LIFT * 0.8, z); };
    drift = { t: 0, secs: 40, far: 30000, tilt: [1.05, 1.2], turn: [-0.5, 0.5], ...shot, a: spot(shot.from ?? 0.3), b: spot(shot.to ?? 0.7) };
    tickTour(0);
  }
  function tickTour(dt) {
    const d = drift, still = calm.matches;
    d.t = Math.min(1, d.t + (still ? 0 : dt / d.secs));
    const f = still ? 0.5 : d.t, mix = ([a, b]) => a + (b - a) * f, wide = Math.max(1, 1.15 / Math.sqrt(camera.aspect)); // a tall screen needs to stand further back
    ctl.target.lerpVectors(d.a, d.b, f);
    camera.position.setFromSphericalCoords(d.far * wide * (1 - 0.18 * f), mix(d.tilt), mix(d.turn)).add(ctl.target);
    camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) * LIFT + 700);
    camera.lookAt(ctl.target);
    dirty = true;
  }

  // ---- Turning with two fingers ------------------------------------------
  /** Turns the map clockwise under the camera, by radians. */
  function spin(by) {
    if (!region || fly || drift || !by) return;
    glide = null;
    camera.position.sub(ctl.target).applyAxisAngle(camera.up, by).add(ctl.target);
    camera.lookAt(ctl.target);
    dirty = true;
  }
  const el = renderer.domElement;
  onTwist(el, {
    spin,
    pinch(ratio) {
      if (fly || drift) return;
      const far = camera.position.distanceTo(ctl.target), to = THREE.MathUtils.clamp(far / ratio, ctl.minDistance, ctl.maxDistance);
      camera.position.sub(ctl.target).multiplyScalar(to / far).add(ctl.target);
      dirty = true;
    },
  });
  const tapAt = (at, e) => ({ lat: at.lat, lon: at.lon, reach: Math.min(200, at.far * 0.008), gap: (points) => gapTo(points, at, e.clientX, e.clientY) });
  // A tap on the ground, not the end of a drag or a pinch.
  let down = null;
  el.addEventListener('pointerdown', (e) => { down = down && e.pointerType === 'touch' && !e.isPrimary ? null : e; });
  el.addEventListener('pointerup', (e) => {
    const from = down;
    down = null;
    if (from?.pointerId !== e.pointerId || e.button || Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 6 || e.timeStamp - from.timeStamp > 600 || !region || !height || fly || drift || filming) return;
    const at = under(e.clientX, e.clientY);
    if (at) onTap(tapAt(at, e));
  });
  // A mouse over a line that can be clicked is an arrow, and a hand everywhere else.
  onRest(el, (e) => {
    const at = !e.buttons && region && height && !fly && !drift && !filming && under(e.clientX, e.clientY);
    stage.classList.toggle('over', !!at && onHover(tapAt(at, e)));
  });
  // A drag, pinch or scroll that starts on a hut or sign moves the map as if it had started on the ground beside it.
  let held = null, dragged = false;
  const letGo = () => { const e = held; held = null; dragged = true; el.dispatchEvent(new PointerEvent('pointerdown', e)); };
  addEventListener('pointerdown', (e) => {
    if (held) letGo(); // a second finger
    dragged = false;
    if (marks.contains(e.target)) held = e;
  }, true);
  addEventListener('pointermove', (e) => { if (held?.pointerId === e.pointerId && Math.hypot(e.clientX - held.clientX, e.clientY - held.clientY) > 6) letGo(); }, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { held = null; }, true);
  marks.addEventListener('click', (e) => { if (dragged && e.detail) e.stopPropagation(); }, true);
  marks.addEventListener('wheel', (e) => { e.preventDefault(); el.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false });

  // ---- Video -------------------------------------------------------------
  /** Draws at the video's size and hands over every picture with the huts in it, until called with null. */
  function film(to) { filming = to; resize(); wake(); }
  /** Where the walker's dot is in the picture, or null when there is none. */
  function dotAt() {
    if (!walker.visible) return null;
    const p = walker.position.clone().project(camera);
    return { x: (p.x + 1) / 2 * view.w, y: (1 - p.y) / 2 * view.h };
  }

  // ---- Loop --------------------------------------------------------------
  /** Out of sight under the topo map. */
  const hidden = () => !filming && !fly && document.body.classList.contains('topo');
  /** Starts drawing again once the map can be seen. */
  function wake() { if (!asleep || hidden()) return; asleep = false; last = performance.now(); requestAnimationFrame(loop); }
  ctl.addEventListener('change', () => { dirty = true; });
  ctl.addEventListener('start', () => { glide = null; hands = ctl.target.clone(); });
  ctl.addEventListener('end', () => { if (hands && hands.distanceTo(ctl.target) > where().dist * 0.03) onDrag(); hands = null; });

  let asleep = false;
  function loop(now) {
    if (hidden()) { asleep = dirty = true; return; } // nothing runs until wake()
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!region || !ground) { if (dirty) { renderer.render(scene, camera); dirty = false; } return; }
    if (fly) { if (fly.playing) tickFly(dt); }
    else if (drift) tickTour(dt);
    else if (glide) {
      glide.t = Math.min(1, glide.t + dt / 0.9);
      const e = 1 - (1 - glide.t) ** 3;
      camera.position.lerpVectors(glide.p0, glide.p1, e);
      ctl.target.lerpVectors(glide.q0, glide.q1, e);
      camera.lookAt(ctl.target);
      if (glide.t >= 1) glide = null;
      dirty = true;
    } else ctl.update();
    // Moving water and weather need a new picture, but the markers over it stay where they are. On a phone they wait while a list is scrolled, so that the list runs smoothly.
    let flow = false;
    if (!small || now - read > 250) { flow = sky.tick(dt); flow = rivers.tick(dt, dirty) || flow; }
    if (filming) dirty = true;
    tickIce(Math.min(dt, 0.1));
    if (seek) goHere();
    wander(now);
    lookAround(now);
    const fineness = filming ? 1 : Math.min(devicePixelRatio, 2) * pace.step(now, dirty);
    if (fineness !== grain) { grain = fineness; renderer.setPixelRatio(grain); flow = true; }
    if (!dirty && !flow) { if (!small || now - read > 250) glow.tick(now); return; }
    const still = !dirty;
    dirty = false;
    if (!fly && !glide && !drift) {
      const q = ctl.target, to = q.clone();
      if (beyond.ready) beyond.clamp(to); else { to.x = THREE.MathUtils.clamp(q.x, -region.sx * 0.45, region.sx * 0.45); to.z = THREE.MathUtils.clamp(q.z, -region.sz * 0.45, region.sz * 0.45); }
      const { x, z } = to;
      const shift = new THREE.Vector3(x - q.x, (heightAt(x, z) * LIFT - q.y) * 0.25, z - q.z);
      if (shift.lengthSq() > 1) { q.add(shift); camera.position.add(shift); dirty = true; }
    }
    const floor = heightAt(camera.position.x, camera.position.z) * LIFT + 200;
    if (camera.position.y < floor) camera.position.y = floor;
    camera.updateMatrixWorld();
    const reach = camera.position.distanceTo(ctl.target);
    scene.fog.near = Math.max(9000, reach * 1.05) * sky.reach();
    scene.fog.far = Math.max(48000, reach * 3.2) * sky.reach();
    const fine = small ? 0.6 : 1;
    for (const g of tiles) {
      const d = Math.max(0, camera.position.distanceTo(g.boundingSphere.center) - g.boundingSphere.radius);
      const k = d < 9000 * fine ? 0 : d < 34000 * fine ? 1 : d < 70000 ? 2 : 3;
      if (g.index !== indexes[k]) g.setIndex(indexes[k]);
    }
    const near = Math.max(60, reach * 0.008), far = Math.max(260000, scene.fog.far * 1.2);
    if (camera.near !== near || camera.far !== far) { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
    if (beyond.before(camera, ctl.target, scene.fog.far, reach)) dirty = true;
    for (const l of paths) if (!drift) l.material.opacity = (l.userData.walked ? 1 : 0.85) * (treasure() && reach > 90000 ? 0.45 : 1); // or the tracks would blot out the drawings
    glyphs.ready(camera, ctl.target, reach, scene.fog);
    const layers = !fly && !filming && !document.body.classList.contains('saving'); // flybys, videos and the screen saver go without
    landOn.value = shaded && layers ? 1 : 0;
    signalOn.value = signalled && layers ? 1 : 0;
    signalPen.value = 2 * Math.tan(camera.fov * Math.PI / 360) / view.h;
    rivers.ready(camera, view.h);
    renderer.render(scene, camera);
    if (!still) glow.moved();
    glow.tick(now);
    if (still) return;
    onLook();
    drawPins();
    if (filming) { filming.after(renderer.domElement, dt, pins.filter((p) => p.show).map((p) => ({ x: p.x, y: p.y, d: p.d, bagged: p.bagged, name: p.quiet ? '' : p.h.name })), dotAt()); return; }
    drawPhotos();
    drawHere();
    drawTip();
  }

  addEventListener('resize', resize);
  resize();
  setStyle(look.map, look.names);
  requestAnimationFrame(loop);
  const setRivers = (on) => rivers.show(on).then(() => { dirty = true; }, () => {});
  setRivers(look.rivers);
  return { glowAgain: glow.moved, sees, setStyle, setSky, setRivers, setRegion, setHuts, paintHuts, setPhotos, setPins, setLand, setSignal, setIceAge, iceTo, tell, setHere, setEnds, setPlanning, setCamps, setTides, setWaters, setNames, setFalls, setDips, setBridges, setCaves, setCoast, setRelics, setLost, setKorero, setSteps, setWrecks, setTrees, setStrange, setSecrets, setTrout, setOpenEnd, setRoads, showTracks, showPlan, setRoutes, setGuided, clearLines, wake, focus, frame, home, middle, zoom, rotate, tilt, pan, spin, resize, lean, tour, film, get light() { return sky.on; }, get turn() { return where().turn; }, fly: flyer };
}
