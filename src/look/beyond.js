// The land beyond the area on the 3D map: the whole country at lower detail, so scrolling never meets an edge.
// It is a grid of squares (scripts/bake_beyond.py). All of them share one small picture, and the ones near the middle of the view get a closer one each.
import * as THREE from 'three';
import grid from '../data/beyond.json' with { type: 'json' };
import { grab } from '../early.js';
import { leanOf } from './ink.js';
import { iceOf } from './iceage.js';
import { readHeights } from '../heights.js';

const { x0: X0, y0: Y0, side: SIDE, cols: COLS, rows: ROWS } = grid;
const LAND = new Set(grid.land), CELL = 4; // zoom 10 pixels between heights
const W = COLS * SIDE / CELL + 1, H = ROWS * SIDE / CELL + 1;
const SEA = 6; // metres the open sea lies low, so that it never shows through the area's own
const SINK = 300; // metres it drops away under the area's own ground, which lies a little differently

/** A picture for the 3D map, unpacked off the main thread so that the map does not stumble. */
export async function loadPicture(url) {
  const r = await grab(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const t = new THREE.Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  t.flipY = false; t.needsUpdate = true;
  t.addEventListener('dispose', () => t.image?.close?.());
  return t;
}

/** `indexes` are the triangles of a tile of `ch` cells at each level of detail, and dress(shader, own) gives the ground its light. */
export function createBeyond({ scene, sky, dress, indexes, ch, lift, small, iceUp, redraw }) {
  const group = new THREE.Group(), url = (name) => `${import.meta.env.BASE_URL}terrain/nz/${name}`;
  group.visible = false;
  scene.add(group);
  const hole = { value: new THREE.Vector4(0, 0, 1, 4) }, lit = { value: 0 };
  const blank = (v) => { const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return t; };
  const grey = blank(128), white = blank(255);
  const all = { dawn: null, swiss: null, plain: null, slope: null }, asked = {}; // the pictures of the whole country
  let ice = null; // metres of ice on the same grid as the heights
  let heights = null, kind = 'dawn', region = null, tiles = [], checked = 0;
  const picture = async (name, colour) => {
    const t = await loadPicture(url(name));
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  // ---- Squares -----------------------------------------------------------
  const cells = [];
  const square = (col, row, whole) => {
    const own = { plainMap: { value: grey }, slopeMap: { value: grey }, shadeMap: { value: white }, skyOn: lit, hole, part: { value: new THREE.Vector4() }, partSky: { value: new THREE.Vector4() } };
    const mat = new THREE.MeshBasicMaterial({ map: grey, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
    mat.onBeforeCompile = (s) => {
      dress(s, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 hole, part, partSky; varying vec2 vSky;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((position.x - part.x) / part.z, 1.0 - (position.z - part.y) / part.w); vSky = vec2((position.x - partSky.x) / partSky.z, 1.0 - (position.z - partSky.y) / partSky.w);')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec2 rim = (hole.xy * 0.5 - abs((modelMatrix * vec4(position, 1.0)).xz)) / hole.z;
          transformed.y -= ${SINK}.0 * smoothstep(hole.w, 150.0, min(rim.x, rim.y));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 hole; varying vec2 vSky;')
        .replace('#include <map_fragment>', 'vec2 rim = (hole.xy * 0.5 - abs(vAt.xz)) / hole.z;\n if (min(rim.x, rim.y) > 205.0) discard;\n#include <map_fragment>')
        .replace(/texture2D\((plain|slope)Map, vMapUv\)/g, 'texture2D($1Map, vSky)');
    };
    return { id: `${col}-${row}`, col, row, x: (col + 0.5) * SIDE, z: (row + 0.5) * SIDE, mat, own, near: {}, land: !whole && LAND.has(`${col}-${row}`), wait: 0, busy: false };
  };
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) cells.push(square(col, row));
  const ocean = square(COLS, ROWS, true); // around the grid, coloured by the sea along its edge
  cells.push(ocean);
  /** Gives a square its own pictures where they are here, and its part of the whole country's where they are not. */
  function hang(c) {
    const close = c.near[kind], shine = c.near.plain && c.near.slope, x = c.col * SIDE, z = c.row * SIDE;
    c.mat.map = close ?? all[kind] ?? grey;
    if (close) c.own.part.value.set(x, z, SIDE, SIDE); else c.own.part.value.set(0, 0, COLS * SIDE, ROWS * SIDE);
    c.own.plainMap.value = shine ? c.near.plain : all.plain ?? grey;
    c.own.slopeMap.value = shine ? c.near.slope : all.slope ?? grey;
    if (shine) c.own.partSky.value.set(x, z, SIDE, SIDE); else c.own.partSky.value.set(0, 0, COLS * SIDE, ROWS * SIDE);
  }
  function drop(c, kinds = Object.keys(c.near)) {
    const old = kinds.map((k) => c.near[k]).filter(Boolean);
    for (const k of kinds) delete c.near[k];
    hang(c);
    old.forEach((t) => t.dispose());
  }
  async function wholeCountry(k) {
    if (all[k] || asked[k] > performance.now()) return;
    asked[k] = performance.now() + 30000; // without reception, not again for a while
    try { all[k] = await picture(`all-${k}.webp`, k === 'dawn' || k === 'swiss'); cells.forEach(hang); redraw(); } catch { /* the area's own ground still shows */ }
  }
  async function fetchNear(c, kinds) {
    c.busy = true;
    try {
      const got = await Promise.all(kinds.map((k) => picture(`${c.id}-${k}.webp`, k === 'dawn' || k === 'swiss')));
      kinds.forEach((k, i) => { c.near[k]?.dispose(); c.near[k] = got[i]; });
      hang(c); redraw();
    } catch { c.wait = performance.now() + 30000; }
    c.busy = false;
  }

  // ---- Ground ------------------------------------------------------------
  const toLocal = (x, z) => [(x - group.position.x) / group.scale.x, (z - group.position.z) / group.scale.z];
  /** Metres above the sea at a place on the map. */
  function heightAt(x, z) {
    if (!heights || !region) return 0;
    const [px, pz] = toLocal(x, z), u = Math.min(W - 1.001, Math.max(0, px / CELL)), v = Math.min(H - 1.001, Math.max(0, pz / CELL));
    const c = u | 0, r = v | 0, fu = u - c, fv = v - r, i = r * W + c;
    const at = (a) => (a[i] * (1 - fu) + a[i + 1] * fu) * (1 - fv) + (a[i + W] * (1 - fu) + a[i + W + 1] * fu) * fv, up = iceUp.value;
    return at(heights) + (ice && up ? at(ice) * up : 0);
  }
  function layOut() {
    const far = 8 * SIDE, w = COLS * SIDE, h = ROWS * SIDE;
    for (const at of [[-far, -far, w + far, 0], [-far, h, w + far, h + far], [-far, 0, 0, h], [w, 0, w + far, h]]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(flat(...at), 3));
      g.setIndex([0, 1, 2, 2, 1, 3]);
      group.add(new THREE.Mesh(g, ocean.mat));
    }
    for (let r = 0; r < H - 1; r += ch) for (let c = 0; c < W - 1; c += ch) {
      let land = false;
      for (let i = r; i <= r + ch && !land; i += 2) for (let j = c; j <= c + ch; j += 2) if (heights[i * W + j]) { land = true; break; }
      tiles.push({ r, c, land, x: (c + ch / 2) * CELL, z: (r + ch / 2) * CELL, cell: cells[Math.floor(r * CELL / SIDE) * COLS + Math.floor(c * CELL / SIDE)], mesh: null });
    }
  }
  const flat = (a, d, b, e) => new Float32Array([a, -SEA, d, a, -SEA, e, b, -SEA, d, b, -SEA, e]);
  /** Which way the ground slopes, for the treasure map's pen. */
  const lean = (t) => { if (t.land && !t.mesh.geometry.attributes.lean) t.mesh.geometry.setAttribute('lean', leanOf({ data: heights, w: W, h: H }, CELL * 117, t.r, t.c, ch)); };
  /** The ice of an Ice Age on a square of ground. */
  const freeze = (t) => { if (!ice || !t.land || t.mesh.geometry.attributes.ice) return; const a = iceOf(ice, { data: heights, w: W, h: H }, CELL * group.scale.x, t.r, t.c, ch, lift); if (a) t.mesh.geometry.setAttribute('ice', a); };
  function build(t) {
    const g = new THREE.BufferGeometry(), row = ch + 1;
    let pos;
    if (t.land) {
      pos = new Float32Array((row * row + 4 * row) * 3);
      const put = (k, r, c, down) => { pos[k * 3] = (t.c + c) * CELL; pos[k * 3 + 1] = heights[(t.r + r) * W + t.c + c] * lift - down; pos[k * 3 + 2] = (t.r + r) * CELL; };
      for (let r = 0; r < row; r++) for (let c = 0; c < row; c++) put(r * row + c, r, c, 0);
      for (let i = 0, b = row * row; i < row; i++) { put(b + i, 0, i, 900); put(b + row + i, ch, i, 900); put(b + 2 * row + i, i, 0, 900); put(b + 3 * row + i, i, ch, 900); }
      g.setIndex(indexes[2]);
    } else { // open sea
      pos = flat(t.c * CELL, t.r * CELL, (t.c + ch) * CELL, (t.r + ch) * CELL);
      g.setIndex([0, 1, 2, 2, 1, 3]);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeBoundingSphere();
    t.mesh = new THREE.Mesh(g, t.cell.mat);
    group.add(t.mesh);
    if (kind === 'plain') lean(t);
    freeze(t);
  }

  let starting = null;
  return {
    heightAt,
    /** The heights of the whole country, once they are here, and where it lies: x, z and how large. */
    get grid() { return heights && { data: heights, w: W, h: H, cell: CELL }; },
    get lie() { return [group.position.x, group.position.z, group.scale.x]; },
    get ready() { return !!heights && group.visible; },
    /** Lines the country up with an area, whose own ground fills the middle. */
    setGround(r) {
      region = r;
      group.scale.set(r.mpp * 4, 1, r.mpp * 4);
      group.position.set((X0 * 4 - r.x0 - r.w / 2) * r.mpp, 0, (Y0 * 4 - r.y0 - r.h / 2) * r.mpp);
      hole.value.set(r.sx, r.sz, r.mpp, 4 * (r.step ?? 1));
    },
    /** Fetches the heights and first picture. Rejects if they are not here and there is no reception. */
    start() {
      starting ??= Promise.all([readHeights(url('height.png'), Uint16Array), picture(`all-${kind}.webp`, kind !== 'plain')]).then(([h, t]) => {
        heights = h.data; all[kind] = t;
        layOut(); cells.forEach(hang);
        group.visible = true; redraw();
      });
      starting.catch(() => { starting = null; });
      return starting;
    },
    /** Metres of ice on the grid of heights. */
    setIce(data) { if (ice || data.length !== W * H) return; ice = data; for (const t of tiles) if (t.mesh) freeze(t); },
    setStyle(style) {
      const next = { swiss: 'swiss', treasure: 'plain' }[style] ?? 'dawn';
      if (next === kind) return;
      kind = next; checked = 0;
      if (heights) wholeCountry(kind);
      cells.forEach((c) => drop(c, ['dawn', 'swiss', ...(sky.on ? [] : ['plain'])]));
      if (kind === 'plain') for (const t of tiles) if (t.mesh) lean(t);
    },
    /** Keeps the target of the camera over the country. */
    clamp(v) {
      if (!heights) return;
      const x = group.position.x, z = group.position.z, s = group.scale.x;
      v.x = THREE.MathUtils.clamp(v.x, x + SIDE * 0.3 * s, x + (COLS - 0.3) * SIDE * s); v.z = THREE.MathUtils.clamp(v.z, z + SIDE * 0.3 * s, z + (ROWS - 0.3) * SIDE * s);
    },
    /** Called just before each picture, with how far off the haze hides everything and how far the camera stands back. True if there is more to build. */
    before(camera, target, far, reach) {
      if (!heights) return false;
      lit.value = sky.on && all.plain && all.slope ? 1 : 0;
      const [cx, cz] = toLocal(camera.position.x, camera.position.z), [tx, tz] = toLocal(target.x, target.z), s = group.scale.x, half = ch * CELL * 0.71, todo = [];
      for (const t of tiles) {
        const d = Math.max(0, Math.hypot(t.x - cx, t.z - cz) - half) * s, seen = d < far;
        if (t.mesh) {
          t.mesh.visible = seen;
          if (seen && t.land) { const away = Math.hypot(d, camera.position.y), k = away < 60000 ? 0 : away < 160000 ? 1 : away < 400000 ? 2 : 3; if (t.mesh.geometry.index !== indexes[k]) t.mesh.geometry.setIndex(indexes[k]); }
        } else if (seen) todo.push([d, t]);
      }
      todo.sort((a, b) => a[0] - b[0]);
      for (const [, t] of todo.slice(0, 3)) build(t); // a few at a time, so the map keeps moving
      const now = performance.now();
      if (now - checked > 300) {
        checked = now;
        if (sky.on) { wholeCountry('plain'); wholeCountry('slope'); }
        const want = reach < 450000 ? cells.filter((c) => c.land).map((c) => [Math.hypot(Math.max(0, Math.abs(c.x - tx) - SIDE / 2), Math.max(0, Math.abs(c.z - tz) - SIDE / 2)) * s, c])
          .filter(([d]) => d < Math.max(50000, reach * 0.8)).sort((a, b) => a[0] - b[0]).slice(0, small ? 6 : 12).map((x) => x[1]) : [];
        for (const c of cells) {
          if (want.includes(c)) {
            const kinds = (sky.on ? ['plain', 'slope'] : [kind]).filter((k) => !c.near[k]);
            if (kinds.length && !c.busy && c.wait < now) fetchNear(c, kinds);
          } else if (!c.busy && Object.keys(c.near).length) drop(c);
        }
      }
      return todo.length > 3;
    },
  };
}
