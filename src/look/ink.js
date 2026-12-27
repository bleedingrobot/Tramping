// The treasure map look, for the ground: old paper, washes of colour, pen strokes that run down the slopes, and ripples off the coast.
import * as THREE from 'three';
import beyond from '../data/beyond.json' with { type: 'json' };

export const PAPER = 0xe9d6a8; // the haze and the sky too
const SEA_KM = 16; // how far out from the coast the picture of distances goes
const { side: SIDE, cols: COLS, rows: ROWS } = beyond;
export const REALM = { w: COLS * SIDE, h: ROWS * SIDE }; // the country in zoom 10 pixels, which every place here is measured in

/** Soft random dots that repeat, which the pen strokes are drawn from. The same every time, so the map never changes its hand. */
function dots(n = 256) {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, raw = Array.from({ length: n * n * 2 }, next), out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 2; k++) out[(y * n + x) * 4 + k] = raw[(y * n + x) * 2 + k] * 255;
  const t = new THREE.DataTexture(out, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** How far each place at sea is from land, in cells, by two sweeps over the grid. land is 1 for land. */
export function offshore(land, w, h) {
  const d = new Float32Array(w * h), D = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = land[i] ? 0 : 1e6;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!d[i]) continue;
    let m = d[i];
    if (x) m = Math.min(m, d[i - 1] + 1);
    if (y) { m = Math.min(m, d[i - w] + 1); if (x) m = Math.min(m, d[i - w - 1] + D); if (x < w - 1) m = Math.min(m, d[i - w + 1] + D); }
    d[i] = m;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    if (!d[i]) continue;
    let m = d[i];
    if (x < w - 1) m = Math.min(m, d[i + 1] + 1);
    if (y < h - 1) { m = Math.min(m, d[i + w] + 1); if (x) m = Math.min(m, d[i + w - 1] + D); if (x < w - 1) m = Math.min(m, d[i + w + 1] + D); }
    d[i] = m;
  }
  return d;
}

/** Which way each corner of a tile leans, for `grid` { data, w, h } with `cell` metres between heights. The skirts take after the edge they hang from. */
export function leanOf({ data, w, h }, cell, r0, c0, ch, step = 1) {
  const row = ch + 1, out = new Int8Array((row * row + 4 * row) * 4);
  const put = (k, r, c) => {
    const y = r0 + r, x = c0 + c, a = Math.max(0, x - step), b = Math.min(w - 1, x + step), t = Math.max(0, y - step), u = Math.min(h - 1, y + step);
    const e = (data[y * w + b] - data[y * w + a]) / ((b - a) * cell), s = (data[u * w + x] - data[t * w + x]) / ((u - t) * cell), l = Math.hypot(e, s, 1);
    out[k * 4] = e / l * 127; out[k * 4 + 1] = s / l * 127;
  };
  for (let r = 0; r < row; r++) for (let c = 0; c < row; c++) put(r * row + c, r, c);
  for (let i = 0, b = row * row; i < row; i++) { put(b + i, 0, i); put(b + row + i, ch, i); put(b + 2 * row + i, i, 0); put(b + 3 * row + i, i, ch); }
  return new THREE.BufferAttribute(out, 4, true);
}

/** What the ground's shader needs, and the words to put into it. */
export function createInk() {
  const flat = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
  flat.needsUpdate = true;
  const u = { inked: { value: 0 }, dotMap: { value: flat }, coastMap: { value: flat }, realm: { value: new THREE.Vector4(0, 0, 1, 1) }, rose: { value: new THREE.Vector2(0.34, 0.405) }, wide: { value: 0 }, penSize: { value: 0.0016 } };
  return {
    u,
    /** Called once, when the look is first put on. */
    prepare() { if (u.dotMap.value === flat) u.dotMap.value = dots(); },
    /** Where the country lies in the area's measure of the world. */
    lay(x, z, scale) { u.realm.value.set(x, z, scale, scale); },
    /** Works out the distances to the coast from the heights of the country. */
    chart({ data, w, h }) {
      const W = w >> 1, H = h >> 1, land = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * 2 * w + x * 2; land[y * W + x] = data[i] || data[i + 1] || data[i + w] ? 1 : 0; }
      const far = offshore(land, W, H), out = new Uint8Array(W * H), km = REALM.w / W * 0.117;
      for (let i = 0; i < out.length; i++) out[i] = Math.min(255, far[i] * km / SEA_KM * 255);
      const t = new THREE.DataTexture(out, W, H, THREE.RedFormat);
      t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
      u.coastMap.value = t;
      return { far, w: W, h: H, km };
    },
    patch(s) {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 lean; varying vec2 vLean;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLean = lean.xy;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `
        varying vec2 vLean; uniform float inked, wide, penSize; uniform sampler2D dotMap, coastMap; uniform vec4 realm; uniform vec2 rose;
        /** Dots smeared down the slope, so that they become strokes. */
        float strokes(vec2 p, vec2 way) {
          float v = 0.0;
          for (int i = -3; i <= 3; i++) v += textureLod(dotMap, p + way * float(i), 0.0).r;
          return v / 7.0;
        }
        /** Blots of about so many metres. */
        float blots(vec2 m, float wide) { return textureLod(dotMap, m / (wide * 256.0), 0.0).g; }
        vec3 treasure(vec3 raw) {
          vec2 at = (vAt.xz - realm.xy) / realm.z, m = at * 117.0;
          float blot = blots(m, 5200.0) * 0.5 + blots(m, 1700.0) * 0.3 + blots(m, 610.0) * 0.2;
          float fibre = textureLod(dotMap, gl_FragCoord.xy / vec2(700.0, 260.0), 0.0).g;
          float wet = smoothstep(0.10, 0.17, raw.b - raw.r) * smoothstep(-0.10, 0.0, raw.b - raw.g);
          float bush = smoothstep(0.03, 0.12, raw.g - raw.r) * (1.0 - wet), snow = smoothstep(0.80, 0.9, raw.b), stone = smoothstep(0.10, 0.02, raw.r - raw.b) * smoothstep(0.42, 0.55, raw.b) * (1.0 - wet);
          float up = vAt.y / 1.5;
          vec3 paper = mix(vec3(0.905, 0.818, 0.635), vec3(0.955, 0.892, 0.742), smoothstep(0.25, 0.75, blot));
          vec3 ink = vec3(0.23, 0.135, 0.07);
          vec3 land = mix(paper, paper * vec3(0.98, 0.93, 0.80), smoothstep(200.0, 900.0, up));
          land = mix(land, paper * vec3(0.72, 0.79, 0.62), bush * (0.55 + 0.3 * blot));
          land = mix(land, paper * vec3(0.93, 0.84, 0.74), stone * 0.8);
          land = mix(land, vec3(0.975, 0.945, 0.86), snow * 0.9);
          // Each pixel is worked out as land or as water, and only the shoreline as both.
          float sea = texture2D(coastMap, at / vec2(${REALM.w}.0, ${REALM.h}.0)).r * ${SEA_KM}.0, seaStep = fwidth(sea), wetStep = fwidth(wet);
          vec3 water = land;
          float len = length(vLean), slope = len / sqrt(max(0.05, 1.0 - len * len));
          float shade = dot(vLean, normalize(vec2(-0.75, -0.66))); // the light comes from the north-west, as mapmakers draw it
          land *= 1.0 - 0.32 * smoothstep(-0.02, 0.55, shade) * (1.0 - wide * 0.6);
          land = mix(land, vec3(0.98, 0.93, 0.80), 0.35 * smoothstep(0.02, 0.5, -shade));
          if (wet < 0.99 && slope > 0.08) {
          // The pen is always about as thick on the screen, so the strokes are redrawn finer as the view comes closer.
          float size = max(vFar * penSize, 0.5), level = log2(size), low = floor(level), part = smoothstep(0.25, 0.75, level - low);
          vec2 way = (len > 0.001 ? vLean / len : vec2(0.0)) * 1.6 / 256.0;
          float a = exp2(low), fine = part < 1.0 ? strokes(m / (a * 256.0), way) : 0.5, bold = part > 0.0 ? strokes(m / (a * 512.0) + 0.37, way) : 0.5, pen = mix(fine, bold, part);
          float dark = smoothstep(0.10, 0.75, slope) * (0.42 + 0.95 * smoothstep(-0.15, 0.5, shade));
          float line = smoothstep(0.0, 0.055, dark * 0.18 - 0.172 + (pen - 0.5)) * smoothstep(0.08, 0.22, slope);
          land = mix(land, ink, line * 0.78 * (1.0 - wide * 0.72));
          }
          if (wet > 0.01) {
          // Water: a wash that is deepest at the shore, with ripples drawn along the coast.
          water = mix(vec3(0.585, 0.665, 0.585), vec3(0.80, 0.775, 0.625), smoothstep(0.0, 9.0, sea)) * (0.92 + 0.14 * blot);
          float gap = 0.0, wave = sea + (blots(m, 900.0) - 0.5) * 0.35, thin = max(seaStep * 1.1, 0.02);
          for (int i = 1; i <= 4; i++) { float k = float(i), l = 0.55 * k + 0.22 * k * k; gap = max(gap, (1.0 - smoothstep(thin * 0.5, thin * 1.5, abs(wave - l))) * (1.0 - k * 0.2)); }
          float open = smoothstep(0.02, 0.2, sea) * (1.0 - smoothstep(0.35, 1.0, seaStep));
          water = mix(water, ink, gap * open * 0.5);
          // The rhumb lines of an old sea chart, from the compass.
          vec2 off = m - rose * 117.0 * vec2(${REALM.w}.0, ${REALM.h}.0);
          float turn = atan(off.x, off.y) / 6.2831853 * 32.0, near32 = abs(fract(turn + 0.5) - 0.5) / 32.0 * 6.2831853 * length(off), wire = max(vFar * penSize * 0.5, 1.0);
          water = mix(water, vec3(0.45, 0.25, 0.14), (1.0 - smoothstep(wire * 0.6, wire * 1.6, near32)) * 0.28 * smoothstep(1.0, 5.0, sea) * wide);
          }
          float edge = 1.0 - smoothstep(0.0, 1.0, abs(wet - 0.5) / max(wetStep * 1.1, 0.001) * 0.9);
          vec3 c = mix(land, water, wet);
          c = mix(c, ink, edge * 0.85 * step(0.004, wetStep));
          return pow(c * (0.955 + 0.09 * fibre), vec3(2.2));
        }
void main() {`).replace('#include <color_fragment>', 'if (inked > 0.5) diffuseColor.rgb = treasure(texture2D(map, vMapUv).rgb);\n#include <color_fragment>');
    },
  };
}
