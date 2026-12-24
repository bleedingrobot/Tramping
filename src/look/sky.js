// Moving sun, night and weather for the 3D map. Off, it leaves the painted dawn alone.
import * as THREE from 'three';
import { castShadows } from './sun.js';

export const WEATHERS = [['clear', 'Clear'], ['cloud', 'Cloud'], ['mist', 'Mist'], ['storm', 'Storm'], ['snow', 'Snow']];
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const RAD = Math.PI / 180;

// Light for each height of the sun: [degrees, sky light, sunlight, horizon, band above it, overhead].
const LIGHT = [
  [-14, [.15, .18, .28], [0, 0, 0], '#101a2c', '#17243c', '#070d1c'],
  [-6, [.24, .27, .38], [0, 0, 0], '#4a4a66', '#97606a', '#1d2c4e'],
  [-1, [.36, .37, .48], [.25, .12, .08], '#b98a80', '#ee9a68', '#48648a'],
  [3, [.44, .47, .55], [1.15, .68, .36], '#e3b48c', '#f7b071', '#7c9fb4'],
  [12, [.45, .51, .56], [1.16, .94, .68], '#e9d3b4', '#f4d3a4', '#94bccb'],
  [35, [.42, .47, .51], [.86, .80, .70], '#dde5e0', '#cbdfe6', '#79add0'],
];
const MOON = [.23, .27, .37];
const SKIES = { // how much light is left, and the colour the horizon turns to
  clear: { sun: 1, sky: 1, haze: null, near: 1 },
  cloud: { sun: 1, sky: 1.02, haze: '#d5dcd8', mix: .35, near: 1 },
  mist: { sun: .85, sky: 1.02, haze: '#e4e6dc', mix: .6, near: .8 },
  storm: { sun: .05, sky: .72, haze: '#6e7a80', mix: .92, near: .45 },
  snow: { sun: .3, sky: 1.12, haze: '#cdd5da', mix: .88, near: .5 },
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function lightFor(alt) {
  let i = 0;
  while (i < LIGHT.length - 2 && alt > LIGHT[i + 1][0]) i++;
  const [a, b] = [LIGHT[i], LIGHT[i + 1]], t = Math.min(1, Math.max(0, (alt - a[0]) / (b[0] - a[0])));
  return { sky: blend(a[1], b[1], t), sun: blend(a[2], b[2], t), haze: blend(rgb(a[3]), rgb(b[3]), t), warm: blend(rgb(a[4]), rgb(b[4]), t), cool: blend(rgb(a[5]), rgb(b[5]), t) };
}

export function createSky({ scene, dome, lift, sharp }) {
  const blank = (v) => { const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return t; };
  const u = {
    skyOn: { value: 0 }, plainMap: { value: blank(128) }, slopeMap: { value: blank(128) }, shadeMap: { value: blank(255) },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunLight: { value: new THREE.Vector3() }, skyLight: { value: new THREE.Vector3() }, hazeRaw: { value: new THREE.Vector3() },
    snowLine: { value: 1e5 }, cloudy: { value: 0 }, mistTop: { value: 0 }, skyTime: { value: 0 }, flash: { value: 0 }, size: { value: new THREE.Vector2(1, 1) },
  };
  Object.assign(dome, { sunDir: u.sunDir, disc: { value: new THREE.Vector3() }, stars: { value: 0 }, flash: u.flash });
  let on = false, want = null, region = null, grid = null, top = 0, shade = null, rough = null, ticket = 0, kept = null, nextFlash = 3;

  /** Adds the relighting to the ground's shader, before its own close-up grain. */
  function patch(s) {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float skyOn, snowLine, cloudy, mistTop, skyTime, flash; uniform sampler2D plainMap, slopeMap, shadeMap;
      uniform vec3 sunDir, sunLight, skyLight, hazeRaw; uniform vec2 size;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      if (skyOn > 0.5) {
        vec3 base = texture2D(plainMap, vMapUv).rgb, face = texture2D(slopeMap, vMapUv).rgb;
        vec2 lean = (face.rg * 255.0 - 128.0) / 127.0;
        vec3 n = vec3(lean.x, sqrt(max(0.04, 1.0 - dot(lean, lean))), lean.y);
        float lit = texture2D(shadeMap, vec2(vMapUv.x, 1.0 - vMapUv.y)).r * max(dot(n, sunDir), 0.0);
        if (cloudy > 0.0) {
          vec2 c = (vAt.xz + 60000.0) / 5200.0 + vec2(skyTime * 0.035, skyTime * 0.012);
          float f = grain(c) * 0.55 + grain(c * 2.3 + 7.0) * 0.3 + grain(c * 5.1) * 0.15;
          lit *= 1.0 - cloudy * smoothstep(0.42, 0.62, f);
        }
        if (snowLine < 9000.0) {
          float up = vAt.y / ${lift.toFixed(2)} + (grain(mat2(0.8, 0.6, -0.6, 0.8) * vAt.xz / 610.0 + 300.0) * 0.5 + grain(mat2(0.28, 0.96, -0.96, 0.28) * vAt.xz / 210.0 + 500.0) * 0.3 + grain(vAt.xz / 70.0 + 900.0) * 0.2 - 0.5) * 300.0;
          float land = smoothstep(0.0, 0.05, vAt.y - 3.0);
          base = mix(base, vec3(0.93, 0.96, 1.0), land * smoothstep(snowLine - 90.0, snowLine + 170.0, up) * smoothstep(0.42, 0.74, n.y) * 0.96);
        }
        vec3 c = base * (skyLight * n.y * (0.62 + 0.76 * face.b) * (1.0 + flash * 1.6) + sunLight * lit);
        if (mistTop > 0.0) { // mist lies in the valleys and the tops stand clear of it
          vec2 m = vAt.xz / 3800.0 + vec2(skyTime * 0.02, -skyTime * 0.011) + 80.0;
          float wave = (grain(m) * 0.6 + grain(m * 2.7) * 0.4 - 0.5) * 0.6;
          float depth = 1.0 - vAt.y / (mistTop * ${lift.toFixed(2)}) + wave;
          c = mix(c, hazeRaw * (0.94 + wave * 0.12), smoothstep(-0.05, 0.55, depth) * 0.93);
        }
        vec2 edge = min(vMapUv, 1.0 - vMapUv) * size;
        c = mix(hazeRaw, c, smoothstep(4.0, 210.0, min(edge.x, edge.y)));
        diffuseColor.rgb = pow(clamp(c, 0.0, 1.0), vec3(2.2));
      }`);
  }

  // Rain and snow fall in a box that travels in front of the camera, metres from the lens.
  const falling = (n, streak) => {
    const seed = new Float32Array(n * 3 * (streak ? 2 : 1)), end = new Float32Array(n * (streak ? 2 : 1));
    for (let i = 0; i < n; i++) {
      const p = [Math.random(), Math.random(), Math.random()];
      if (streak) { seed.set([...p, ...p], i * 6); end[i * 2 + 1] = 1; } else seed.set(p, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('end', new THREE.BufferAttribute(end, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false, uniforms: { t: u.skyTime, ink: { value: new THREE.Vector4(1, 1, 1, 1) }, px: { value: 1 } },
      vertexShader: `attribute float end; uniform float t, px; varying float a;
        void main(){ vec3 s = position; float z = -(120.0 + s.z * 700.0), wide = -z * 1.3;
          ${streak ? 'float y = fract(s.y - t * (1.5 + s.z * 0.5)) + end * 0.05; float x = fract(s.x + (1.0 - y) * 0.12);'
    : 'float y = fract(s.y - t * (0.055 + 0.04 * s.x)); float x = fract(s.x + t * 0.02 + sin(t * 0.7 + s.z * 40.0) * 0.012);'}
          vec3 p = vec3((x - 0.5) * wide, (y - 0.5) * wide, z);
          a = ${streak ? '0.55 - 0.4 * s.z' : '0.95 - 0.5 * s.z'};
          gl_Position = projectionMatrix * vec4(p, 1.0); gl_PointSize = px * (1.6 + 4.2 * (1.0 - s.z) * (0.5 + s.x * 0.5)); }`,
      fragmentShader: `uniform vec4 ink; varying float a; void main(){ ${streak ? 'float e = 1.0;' : 'float e = 1.0 - smoothstep(0.25, 0.5, length(gl_PointCoord - 0.5));'} gl_FragColor = vec4(ink.rgb, ink.a * a * e); }`,
    });
    const it = streak ? new THREE.LineSegments(g, mat) : new THREE.Points(g, mat);
    it.frustumCulled = false; it.visible = false; it.renderOrder = 20;
    scene.add(it);
    return it;
  };
  let rain = null, flakes = null;

  // At night a lamp is lit in every bagged hut.
  const lamps = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: lampPicture(), color: 0xffc36b, size: 46, sizeAttenuation: false, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }));
  lamps.visible = false; lamps.frustumCulled = false; lamps.renderOrder = 8;
  scene.add(lamps);
  function lampPicture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  function setLamps(points) {
    lamps.geometry.dispose();
    lamps.geometry = new THREE.BufferGeometry().setFromPoints(points);
  }

  function setGround(r, g) {
    region = r; grid = g; top = Math.min(1500, g.data.reduce((m, v) => Math.max(m, v), 0));
    (shade ?? u.shadeMap.value).dispose();
    shade = new THREE.DataTexture(new Uint8Array(g.w * g.h), g.w, g.h, THREE.RedFormat);
    shade.magFilter = shade.minFilter = THREE.LinearFilter;
    shade.unpackAlignment = 1;
    u.shadeMap.value = shade;
    u.size.value.set(r.w, r.h);
    rough?.map.dispose(); rough = null;
    if (on) { u.skyOn.value = 0; return apply(); }
  }
  // Every second point of the grid: a quarter of the work, for light that never stops moving.
  function makeRough() {
    const w = (grid.w + 1) >> 1, h = (grid.h + 1) >> 1, data = new Float32Array(w * h);
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) data[r * w + c] = grid.data[r * 2 * grid.w + c * 2];
    const map = new THREE.DataTexture(new Uint8Array(w * h), w, h, THREE.RedFormat);
    map.magFilter = map.minFilter = THREE.LinearFilter; map.unpackAlignment = 1;
    return { grid: { data, w, h }, map };
  }
  async function pictures() {
    if (kept === region.id) return true;
    const mine = ++ticket, id = region.id, load = (f) => new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}terrain/${id}-${f}.webp`);
    const [plain, slope] = await Promise.all([load('plain'), load(sharp ? 'slope2' : 'slope')]);
    if (mine !== ticket) { plain.dispose(); slope.dispose(); return false; }
    u.plainMap.value.dispose(); u.slopeMap.value.dispose();
    plain.anisotropy = slope.anisotropy = 4;
    u.plainMap.value = plain; u.slopeMap.value = slope;
    kept = id;
    return true;
  }

  /** look: { az, alt, weather, snowLine, quick } or null to go back to the painted light. True once it shows. */
  async function set(look) {
    want = look; on = !!look;
    if (on) return apply();
    ticket++;
    u.skyOn.value = 0; u.flash.value = 0; dome.stars.value = 0; dome.disc.value.set(0, 0, 0);
    [rain, flakes, lamps].forEach((x) => { if (x) x.visible = false; });
    return true;
  }
  async function apply() {
    if (!region || !want) return false;
    if (!await pictures()) return false;
    if (!on) return false;
    const { az, alt, weather } = want, w = SKIES[weather], l = lightFor(alt);
    const night = Math.min(1, Math.max(0, (-3 - alt) / 7));
    // Once the sun is well down, the moon takes over from the other side.
    const byMoon = alt < -2, a = byMoon ? (az + 150) % 360 : az, e = byMoon ? 38 : Math.max(alt, 0.6);
    if (want.quick) rough ??= makeRough();
    const g = want.quick ? rough.grid : grid, map = want.quick ? rough.map : shade;
    castShadows(g, region.sx / (g.w - 1), lift, a, e, map.image.data);
    map.needsUpdate = true;
    u.shadeMap.value = map;
    u.sunDir.value.set(Math.sin(a * RAD) * Math.cos(e * RAD), Math.sin(e * RAD), -Math.cos(a * RAD) * Math.cos(e * RAD));
    const light = (byMoon ? MOON.map((v) => v * night) : l.sun).map((v) => v * w.sun);
    const bright = Math.min(1, (l.sky[0] + l.sky[1] + l.sky[2]) / 1.5);
    const grey = w.haze && rgb(w.haze).map((v) => v * bright * bright);
    const tint = (c, k = 1) => (grey ? blend(c, grey, w.mix * k) : c);
    const haze = tint(l.haze);
    u.sunLight.value.fromArray(light);
    u.skyLight.value.fromArray(l.sky.map((v) => v * w.sky));
    u.hazeRaw.value.fromArray(haze);
    dome.haze.value.setRGB(...haze, THREE.SRGBColorSpace);
    dome.warm.value.setRGB(...tint(l.warm), THREE.SRGBColorSpace);
    dome.cool.value.setRGB(...tint(l.cool, 0.9), THREE.SRGBColorSpace);
    scene.fog.color.copy(dome.haze.value);
    dome.disc.value.fromArray(light.map((v) => v * (byMoon ? 1.6 : 1)));
    dome.stars.value = night * (weather === 'clear' ? 1 : weather === 'cloud' ? 0.4 : 0);
    u.cloudy.value = weather === 'cloud' ? 0.8 : 0;
    u.mistTop.value = weather === 'mist' ? top * 0.62 : 0;
    u.snowLine.value = want.snowLine ?? (weather === 'snow' ? 700 : 1e5);
    if (weather === 'storm' && !rain) rain = falling(900, true);
    if (weather === 'snow' && !flakes) flakes = falling(1500, false);
    if (rain) { rain.visible = weather === 'storm'; rain.material.uniforms.ink.value.set(.8, .87, .92, .2 + .3 * bright); }
    if (flakes) { flakes.visible = weather === 'snow'; flakes.material.uniforms.ink.value.set(1, 1, 1, .45 + .5 * bright); flakes.material.uniforms.px.value = Math.min(2, devicePixelRatio); }
    lamps.visible = night > 0;
    lamps.material.opacity = night;
    u.skyOn.value = 1;
    return true;
  }

  /** Moves the weather along. True while something is moving and the map needs drawing again. */
  function tick(dt) {
    if (!u.skyOn.value || calm.matches) return false;
    const w = want?.weather;
    if (w !== 'cloud' && w !== 'mist' && w !== 'storm' && w !== 'snow') return false;
    u.skyTime.value += dt;
    if (w === 'storm') {
      nextFlash -= dt; // one soft flash at a time, seconds apart
      if (nextFlash < 0) { u.flash.value = 1; nextFlash = 5 + Math.random() * 8; }
      u.flash.value = Math.max(0, u.flash.value - dt * 1.8);
    } else u.flash.value = 0;
    return true;
  }
  /** The light the map is under, for other things that lie on it, or null for the painted light. */
  const mood = () => (on && u.skyOn.value ? { weather: want.weather, light: u.sunLight.value.toArray(), sky: u.skyLight.value.toArray(), night: Math.min(1, Math.max(0, (-3 - want.alt) / 7)) } : null);
  const reach = () => (on && u.skyOn.value ? SKIES[want.weather].near : 1);
  return { patch, set, setGround, setLamps, tick, reach, mood, repaint: apply, get on() { return on; } };
}
