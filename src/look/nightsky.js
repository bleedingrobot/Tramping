// Paints the night: stars, Milky Way, moon and twilight behind the land, on one WebGL canvas that is used again for every picture.
import starsUrl from '../data/sky/stars.bin?url';
import milkyUrl from '../data/sky/milkyway.webp?url';
import { lightFor } from './sky.js';
import { GALAXY, moonAt, planetsAt, skyTurn, starVector, sunNow, toward, turned } from './heavens.js';
import { LAND } from './nightland.js';

const RAD = Math.PI / 180;
export const MOON_SIZE = 0.6; // degrees from its middle to its edge: a little over twice life, or it is only a dot

const SHARED = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D crest; uniform float moonGlow, dark;
const float PI = 3.14159265;
float ridge(vec3 v) { // how high the land stands that way, in degrees
  float u = fract(atan(v.x, v.y) / (2.0 * PI)) * ${LAND.w}.0 - 0.5, k = floor(u);
  ivec2 a = ivec2(int(mod(k, ${LAND.w}.0)), 0), b = ivec2(int(mod(k + 1.0, ${LAND.w}.0)), 0);
  return mix(texelFetch(crest, a, 0).r, texelFetch(crest, b, 0).r, u - k);
}
float thick(float up) { return 1.0 / (max(up, 0.0) + 0.05); } // how much air the light comes through`;

const SKY_V = `#version 300 es
in vec2 at; out vec2 p; uniform vec2 span; void main() { p = at * span; gl_Position = vec4(at, 0.0, 1.0); }`;
const SKY_F = `${SHARED}
in vec2 p; out vec4 ink;
uniform mat3 eye, galaxy; uniform sampler2D milky, face, tint; uniform vec3 haze, warm, cool, sun, moon, moonLight, moonNorth; uniform float sunAlt, moonLit, milk;
float hash(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
float puff(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
float tufts(vec2 q) { return puff(q) * 0.4 + puff(q * 2.3 + 9.0) * 0.33 + puff(q * 5.1 + 31.0) * 0.27; } // tussock and scrub, finer than the height grid knows
vec3 heaven(vec3 v, float deg, float milk) {
  float up = max(deg, 0.0), sunward = 0.0;
  if (sunAlt > -18.0) { vec2 h = normalize(v.xy + 1e-5), s = normalize(sun.xy + 1e-5); sunward = pow(max(dot(h, s), 0.0) , 1.6); }
  float dusk = smoothstep(-18.0, -5.0, sunAlt);
  vec3 band = mix(warm, mix(cool, haze, 0.55), dusk * (1.0 - sunward)), low = mix(haze, mix(cool, haze, 0.6), dusk * (1.0 - sunward));
  vec3 c = mix(low, band, smoothstep(0.0, 9.0, up));
  c = mix(c, cool, smoothstep(4.0, 58.0, up));
  c += vec3(0.012, 0.042, 0.032) * dark * exp(-pow((up - 11.0) / 9.0, 2.0)); // the air's own faint glow
  float near = max(dot(v, moon), -1.0), off = acos(min(near, 1.0)) / PI * 180.0;
  c += moonGlow * (vec3(0.024, 0.05, 0.095) * (1.0 + 0.5 * exp(-up / 14.0)) + vec3(0.30, 0.33, 0.34) * exp(-off / 5.0) * 0.6 + vec3(0.13, 0.17, 0.21) * exp(-off / 22.0));
  if (milk > 0.0) {
    vec3 g = v * galaxy; // along the middle, the side and the pole of the galaxy
    vec2 st = vec2(0.5 - atan(g.y, g.x) / (2.0 * PI), 0.5 - asin(clamp(g.z, -1.0, 1.0)) / PI);
    float t = textureLod(milky, st, 0.0).r, soft = textureLod(milky, st, 4.5).r, lum = pow(max(t - 0.07, 0.0), 1.75);
    vec3 glow = lum * mix(vec3(0.52, 0.66, 1.0), vec3(1.08, 0.88, 0.66), smoothstep(0.25, 0.85, soft)) * 1.25;
    glow += vec3(0.085, 0.03, 0.022) * smoothstep(0.04, 0.3, soft - t); // dust lanes are brown, not empty
    c += glow * milk * exp(-0.055 * thick(v.z));
  }
  return c;
}
void main() {
  float rr = dot(p, p);
  vec3 v = eye * (vec3(2.0 * p, 1.0 - rr) / (1.0 + rr));
  float deg = asin(clamp(v.z, -1.0, 1.0)) / PI * 180.0, top = ridge(v), az = fract(atan(v.x, v.y) / (2.0 * PI)), soft = max(fwidth(deg), 0.004);
  float crestAway = 60.0 * exp(texture(face, vec2(az, clamp((top - 0.1 - ${LAND.low}.0) / ${LAND.high - LAND.low}.0, 0.001, 0.999))).b * log(1500.0));
  top -= 0.55 * tufts(vec2(az * 1440.0, 3.0)) * smoothstep(900.0, 90.0, crestAway);
  float land = clamp((top - deg) / soft + 0.5, 0.0, 1.0);
  vec3 c = vec3(0.0);
  if (land < 1.0) {
    c = heaven(v, deg, milk);
    float off = acos(min(dot(v, moon), 1.0)) / PI * 180.0 / ${MOON_SIZE.toFixed(2)};
    if (off < 1.1 && moon.z > -0.05) {
      vec3 up = normalize(moonNorth - dot(moonNorth, moon) * moon), right = cross(moon, up);
      vec2 q = vec2(dot(v, right), dot(v, up)) / sin(${MOON_SIZE.toFixed(2)} * PI / 180.0); // the face, with its north upwards
      vec3 n = q.x * right + q.y * up - sqrt(max(0.0, 1.0 - dot(q, q))) * moon;
      float lit = smoothstep(-0.03, 0.22, dot(n, moonLight)), sea = 0.0;
      vec4 seas[9] = vec4[9](vec4(-0.24, 0.54, 0.30, 1.0), vec4(0.41, 0.47, 0.19, 1.0), vec4(0.51, 0.14, 0.24, 1.0), vec4(0.82, 0.29, 0.12, 1.0), vec4(0.77, -0.13, 0.19, 0.8), vec4(0.55, -0.26, 0.12, 0.8), vec4(-0.72, 0.28, 0.34, 0.9), vec4(-0.57, -0.41, 0.14, 0.9), vec4(-0.27, -0.36, 0.22, 0.8));
      for (int i = 0; i < 9; i++) sea = max(sea, seas[i].w * smoothstep(1.25, 0.65, length(q - seas[i].xy) / seas[i].z));
      vec3 rock = mix(vec3(1.0, 0.985, 0.93), vec3(0.60, 0.63, 0.68), sea) + 0.06 * smoothstep(0.16, 0.0, length(q - vec2(-0.14, -0.68)));
      float disc = clamp((1.0 - off) / max(fwidth(off), 0.002) + 0.5, 0.0, 1.0);
      vec3 low = mix(vec3(1.0, 0.72, 0.42), vec3(1.0), smoothstep(0.02, 0.28, moon.z)); // red near the horizon, like the sun
      c = mix(c, c * (1.0 - 0.8 * lit) + rock * low * (0.96 * lit + 0.045 * dark), disc);
    }
  }
  if (land > 0.0) {
    float e = min(deg, top - 0.02);
    vec2 st = vec2(az, clamp((e - ${LAND.low}.0) / ${LAND.high - LAND.low}.0, 0.001, 0.999));
    vec4 f = texture(face, st); vec3 base = pow(texture(tint, st).rgb, vec3(1.25));
    vec2 lean = (f.rg * 255.0 - 128.0) / 127.0; vec3 n = vec3(lean, sqrt(max(0.05, 1.0 - dot(lean, lean))));
    float metres = 60.0 * exp(f.b * log(1500.0));
    base *= 1.0 + (tufts(vec2(az * 900.0, deg * 5.5)) - 0.5) * 1.05 * smoothstep(2500.0, 120.0, metres);
    float byMoon = max(dot(n, moon), 0.0) * moonGlow, day = smoothstep(-9.0, 4.0, sunAlt);
    vec3 dim = mix(vec3(dot(base, vec3(0.3, 0.55, 0.15))), base, 0.35 + 0.65 * day);
    vec3 g = dim * (cool * 0.9 + haze * 0.55 + vec3(0.10, 0.135, 0.15)) * (0.25 + 0.75 * n.z) * (1.0 + 0.55 * dot(n.xy, vec2(-0.55, 0.35)));
    g += dim * byMoon * vec3(0.50, 0.62, 0.80) * 1.15;
    if (sunAlt > -8.0) g += dim * warm * max(dot(n, normalize(vec3(sun.xy, 0.25))), 0.0) * 0.8 * day;
    vec3 air = heaven(vec3(v.xy, 0.02), 4.5, 0.0);
    g = mix(g, air * 0.92, (1.0 - exp(-metres / 21000.0)) * 0.97);
    g += (air * 0.10 + 0.012) * smoothstep(0.5, 0.0, top - deg); // a thin edge of light along the skyline
    c = mix(c, g, land);
  }
  ink = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 160.0, 1.0);
}`;

const STAR_V = `${SHARED}
in vec3 at; in vec2 look; uniform mat3 eye, turn; uniform vec2 span; uniform float px, limit, time, grounded; uniform vec3 moon; out vec4 tone; out float big;
void main() {
  vec3 v = grounded > 0.5 ? at : turn * at, c = v * eye;
  float deg = asin(clamp(v.z, -1.0, 1.0)) / PI * 180.0, air = thick(v.z);
  gl_Position = vec4(c.xy / (1.0 + c.z) / span, 0.0, 1.0); gl_PointSize = 0.0; tone = vec4(0.0); big = 0.0;
  if (c.z < -0.6 || deg < ridge(v) || (moon.z > 0.0 && dot(v, moon) > cos(${(MOON_SIZE * 1.1).toFixed(2)} * PI / 180.0))) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  float m = look.x + 0.13 * (air - 0.95), shine = limit - m;
  if (shine < 0.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  float flicker = 1.0 + 0.10 * min(air, 6.0) * sin(time * (5.0 + fract(at.x * 91.7) * 6.0) + at.y * 400.0) * 0.5;
  big = clamp((2.6 - m) / 4.0, 0.0, 1.0);
  gl_PointSize = px * (1.6 + 0.6 * clamp(4.8 - m, 0.0, 9.0) + 24.0 * big * big + 7.0 * big);
  float b = look.y;
  vec3 hue = b < 0.4 ? mix(vec3(0.66, 0.78, 1.0), vec3(1.0, 0.99, 0.97), clamp((b + 0.3) / 0.7, 0.0, 1.0)) : mix(vec3(1.0, 0.99, 0.97), vec3(1.0, 0.70, 0.42), clamp((b - 0.4) / 1.3, 0.0, 1.0));
  hue = mix(hue, hue * vec3(1.0, 0.8, 0.6), clamp((air - 4.0) / 14.0, 0.0, 0.8));
  tone = vec4(hue, clamp(0.2 + shine * 0.17 + max(0.0, 4.4 - m) * 0.17, 0.0, 1.0) * smoothstep(0.0, 0.8, shine) * flicker);
}`;
const STAR_F = `#version 300 es
precision highp float; in vec4 tone; in float big; out vec4 ink;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
  float core = exp(-r * r * mix(3.0, 40.0, sqrt(big))), halo = big * 0.42 * exp(-r * 4.6) * (1.0 - r);
  ink = vec4(mix(tone.rgb, vec3(1.0), core * big * 0.75) * (core + halo) * tone.a, 0.0);
}`;

let kit = null, last = null;

async function build() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) throw new Error('no WebGL');
  canvas.addEventListener('webglcontextlost', () => { kit = null; last = null; });
  const [milk, stars] = await Promise.all([fetch(milkyUrl).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })), fetch(starsUrl).then((r) => r.arrayBuffer())]);
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
    return { p, at };
  };
  const texture = (unit, wrap) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  };
  const sky = program(SKY_V, SKY_F), star = program(STAR_V, STAR_F);
  texture(0, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, milk); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  texture(1, gl.REPEAT); texture(2, gl.REPEAT); texture(3, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const holder = (data, size, p, list, use) => {
    const vao = gl.createVertexArray(), b = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use);
    let off = 0;
    for (const [name, n] of list) { const at = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, size * 4, off * 4); off += n; }
    return { vao, b };
  };
  const page = holder(new Float32Array([-1, -1, 3, -1, -1, 3]), 2, sky.p, [['at', 2]], gl.STATIC_DRAW);
  const many = stars.byteLength / 6, d = new DataView(stars), pts = new Float32Array(many * 5);
  for (let i = 0; i < many; i++) pts.set([...starVector(d.getUint16(i * 6, true) / 65536 * 360, d.getInt16(i * 6 + 2, true) / 32767 * 90), d.getUint8(i * 6 + 4) / 25 - 2, d.getUint8(i * 6 + 5) / 100 - 0.4], i * 5);
  const field = holder(pts, 5, star.p, [['at', 3], ['look', 2]], gl.STATIC_DRAW), wander = holder(new Float32Array(25), 5, star.p, [['at', 3], ['look', 2]], gl.DYNAMIC_DRAW);
  gl.blendFunc(gl.ONE, gl.ONE);
  return { canvas, gl, sky, star, page, field, wander, many };
}
/** Gets the painter ready. Rejects on a device that cannot do it. */
export async function painter() {
  if (kit && !(await kit.catch(() => null))) kit = null;
  kit ??= build();
  const k = await kit;
  return { canvas: k.canvas, setLand: (land) => setLand(k, land), paint: (view, sky) => paint(k, view, sky) };
}
function setLand({ gl }, land) {
  if (last === land) return;
  last = land;
  for (const [unit, data] of [[1, land.face], [2, land.tint]]) { gl.activeTexture(gl.TEXTURE0 + unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, land.w, land.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); }
  gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, land.w, 1, 0, gl.RED, gl.FLOAT, land.crest);
}

/** Everything about the sky at one moment that a picture of it needs. */
export function skyAt(date, { lat, lon, alt }) {
  const sun = sunNow(date, lat, lon, alt), moon = moonAt(date, lat, lon, alt), turn = skyTurn(date, lat, lon, alt);
  const glow = moon.lit ** 1.6 * Math.min(1, Math.max(0, (moon.alt + 1) / 9)), dark = Math.min(1, Math.max(0, (-8 - sun.alt) / 9));
  // The faintest star to show: 7.4 on a black night, about 5 under a full moon and none by day
  const limit = 7.4 - 2.3 * glow - 9 * Math.min(1, Math.max(0, (sun.alt + 15) / 15)) ** 1.5;
  return { date, sun, moon, turn, glow, dark, limit, planets: planetsAt(date, lat, lon, alt), galaxy: Object.values(GALAXY).flatMap((v) => turned(turn, v)), light: lightFor(sun.alt) };
}
/** A way of looking: bearing and tilt of the middle of the picture and how many degrees it takes in from top to bottom, or `axes` from a phone. */
export function lens(W, H, { az = 0, tilt = 0, tall = 70, axes = null }) {
  let f = toward(az, tilt), up = toward(az, tilt + 90);
  if (axes) {
    const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
    f = unit(axes.out); const k = axes.up.reduce((s, v, i) => s + v * f[i], 0); up = unit(axes.up.map((v, i) => v - k * f[i]));
  }
  const right = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], S = H / 2 / Math.tan(tall / 4 * RAD), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return {
    W, H, S, f, eye: [...right, ...up, ...f],
    /** Where a direction lands on the picture, or null if it is behind. */
    spot(v) { const z = dot(v, f); if (z < -0.5) return null; return [W / 2 + dot(v, right) / (1 + z) * S, H / 2 - dot(v, up) / (1 + z) * S]; },
  };
}
function paint({ gl, canvas, sky, star, page, field, wander, many }, { view, scale = 1, time = 0 }, s) {
  const w = Math.round(view.W * scale), h = Math.round(view.H * scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h);
  const span = [view.W / 2 / view.S, view.H / 2 / view.S], sunDir = toward(s.sun.az, s.sun.alt);
  const set = ({ p, at }, one, three, tex) => {
    gl.useProgram(p);
    for (const [k, v] of Object.entries(one)) gl.uniform1f(at[k], v);
    for (const [k, v] of Object.entries(three)) gl.uniform3f(at[k], ...v);
    for (const [k, v] of Object.entries(tex)) gl.uniform1i(at[k], v);
    gl.uniform2f(at.span, ...span); gl.uniformMatrix3fv(at.eye, false, view.eye);
  };
  gl.disable(gl.BLEND);
  set(sky, { sunAlt: s.sun.alt, dark: s.dark, moonGlow: s.glow, milk: s.dark * (1 - 0.8 * s.glow) }, { haze: s.light.haze, warm: s.light.warm, cool: s.light.cool, sun: sunDir, moon: s.moon.dir, moonLight: s.moon.light, moonNorth: s.moon.north }, { milky: 0, face: 1, tint: 2, crest: 3 });
  gl.uniformMatrix3fv(sky.at.galaxy, false, s.galaxy);
  gl.bindVertexArray(page.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND);
  set(star, { px: scale * Math.max(0.8, Math.min(1.35, view.S / 560)), limit: s.limit, time, grounded: 0 }, { moon: s.moon.dir }, { crest: 3 });
  gl.uniformMatrix3fv(star.at.turn, false, s.turn);
  if (s.limit > -1.6) { gl.bindVertexArray(field.vao); gl.drawArrays(gl.POINTS, 0, many); }
  gl.uniform1f(star.at.grounded, 1); gl.uniform1f(star.at.limit, s.limit + 1.5); gl.uniform1f(star.at.time, 0); // planets shine steadily
  gl.bindVertexArray(wander.vao); gl.bindBuffer(gl.ARRAY_BUFFER, wander.b);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(s.planets.flatMap((p) => [...p.dir, p.mag, { Mars: 1.5, Saturn: 0.9 }[p.name] ?? 0.5])));
  gl.drawArrays(gl.POINTS, 0, s.planets.length);
}
