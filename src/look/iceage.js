// The Ice Age on the 3D map: ice that stands on the ground, snow lower down and tussock where there is bush now.
import * as THREE from 'three';

const DAWN = 'vec3(0.807, 0.407, -0.429)'; // where the light in the painted ground comes from

/** The ice on one tile of a grid of heights, `cell` metres apart: how thick it is and which way its top leans. Null where there is none. */
export function iceOf(ice, { data, w, h }, cell, r0, c0, ch, lift) {
  let any = false;
  for (let r = 0; r <= ch && !any; r++) for (let c = 0; c <= ch; c++) if (ice[(r0 + r) * w + c0 + c]) { any = true; break; }
  if (!any) return null;
  const row = ch + 1, out = new Int16Array((row * row + 4 * row) * 4), top = (y, x) => (data[y * w + x] + ice[y * w + x]) * lift;
  const put = (k, r, c) => {
    const y = r0 + r, x = c0 + c, a = Math.max(0, x - 1), b = Math.min(w - 1, x + 1), t = Math.max(0, y - 1), u = Math.min(h - 1, y + 1);
    const e = -(top(y, b) - top(y, a)) / ((b - a) * cell), s = -(top(u, x) - top(t, x)) / ((u - t) * cell), l = Math.hypot(e, s, 1);
    out[k * 4] = ice[y * w + x] * 10; out[k * 4 + 1] = e / l * 32000; out[k * 4 + 2] = s / l * 32000;
  };
  for (let r = 0; r < row; r++) for (let c = 0; c < row; c++) put(r * row + c, r, c);
  for (let i = 0, b = row * row; i < row; i++) { put(b + i, 0, i); put(b + row + i, ch, i); put(b + 2 * row + i, i, 0); put(b + 3 * row + i, i, ch); }
  return new THREE.BufferAttribute(out, 4);
}

/** What the ground's shader needs, and the words to put into it. A tile without an `ice` attribute reads as none. */
export function createIceAge(lift) {
  const u = { iceUp: { value: 0 }, snowFrom: { value: 1200 }, tussock: { value: 1 } };
  return {
    u,
    patch(s) {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ice; uniform float iceUp; varying vec3 vIce;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvIce = vec3(ice.x * 0.1 * iceUp, ice.yz / 32000.0); transformed.y += vIce.x * ${lift.toFixed(2)};`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float iceUp, snowFrom, tussock; varying vec3 vIce;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        if (iceUp > 0.0) {
          float up = vAt.y / ${lift.toFixed(2)}, lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          vec2 q = mod(vAt.xz, 81920.0);
          float rough = grain(q / 900.0) * 0.5 + grain(q / 330.0) * 0.3 + grain(q / 120.0) * 0.2 - 0.5;
          if (inked < 0.5) {
            float green = smoothstep(0.0, 0.05, diffuseColor.g - max(diffuseColor.r, diffuseColor.b) + 0.012) * step(1.0, up);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.34, 0.16) * (0.35 + lum * 3.4), green * tussock * iceUp * 0.8);
            float snow = smoothstep(snowFrom - 260.0, snowFrom + 120.0, up + rough * 420.0) * iceUp;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 1.0) * clamp(0.16 + lum * 3.1, 0.0, 1.0), snow * 0.88);
          }
          float on = smoothstep(3.0, 16.0, vIce.x);
          if (on > 0.0) {
            vec3 n = vec3(vIce.y, sqrt(max(0.05, 1.0 - dot(vIce.yz, vIce.yz))), vIce.z);
            // Bands across the way it flows, stronger where it is steep and breaks up.
            float steep = length(vIce.yz), detail = 1.0 - smoothstep(9000.0, 40000.0, vFar);
            float cracks = (abs(grain(q / vec2(210.0, 330.0)) - 0.5) + abs(grain(q / 90.0 + 40.0) - 0.5)) * smoothstep(0.22, 0.6, steep) * detail;
            vec3 body = mix(vec3(0.90, 0.95, 1.0), vec3(0.50, 0.72, 0.88), clamp(smoothstep(0.10, 0.75, steep) * 0.36 + smoothstep(snowFrom, snowFrom - 900.0, up) * 0.24, 0.0, 1.0));
            body *= 1.0 - cracks * 0.22;
            vec3 c;
            if (skyOn > 0.5) c = pow(clamp(body * (skyLight * n.y * (1.0 + flash * 1.6) + sunLight * max(dot(n, sunDir), 0.0) * 0.8), 0.0, 1.0), vec3(2.2));
            else c = pow(clamp(body * (vec3(0.57, 0.64, 0.73) + vec3(0.60, 0.50, 0.36) * max(dot(n, ${DAWN}), 0.0)), 0.0, 1.0), vec3(mix(2.2, 1.5, sunny)));
            if (inked > 0.5) c = mix(diffuseColor.rgb, vec3(0.62, 0.76, 0.76), 0.62) * (0.75 + 0.35 * max(dot(n, ${DAWN}), 0.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, c, on);
          }
        }`);
    },
  };
}
