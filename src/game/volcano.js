// Volcanoes: glowing lava pool in the crater, lava rivers running down the flanks, smoke plume, embers and a flickering glow.
// Falling into the crater pool is instantly fatal; touching a lava river burns.
import * as THREE from 'three';
import { world, groundH } from './world.js';
import { U, GLSL_NOISE } from './shaderlib.js';
import { mkPoints } from './fx.js';

const VS = /* glsl */`
varying vec2 vP; varying vec2 vUv; varying float vH;
void main(){
  vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xz; vH = wp.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FS = /* glsl */`
uniform float uTime; uniform float uFlow; uniform float uGlow;
varying vec2 vP; varying vec2 vUv; varying float vH;
${GLSL_NOISE}
void main(){
  // rivers: noise stretched along the flow and sliding downhill, a hot channel in the middle and cooled crust plates near the banks
  float side = abs(vUv.x - 0.5) * 2.0;
  vec2 q = uFlow > 0.5 ? vec2(vUv.x * 2.2, vUv.y * 26.0 - uTime * 0.22) : vP * 0.16;
  float n = fbm3(q), m = fbm3(q * vec2(2.1, uFlow > 0.5 ? 1.2 : 2.1) + n * 2.4 - vec2(uTime * 0.03, uFlow * uTime * 0.05));
  float cr = abs(m - 0.5);
  float crust = smoothstep(0.035, 0.16, cr);                      // 0 in the glowing cracks, 1 on cooled crust
  if (uFlow > 0.5) { float ch = 0.16 + 0.1 * sin(vUv.y * 40.0 + n * 5.0); crust = max(smoothstep(0.02, 0.09, cr) * smoothstep(0.0, 0.25, side - ch * 0.4), smoothstep(ch, ch + 0.25, side)); }   // a narrow, wandering open channel; crust plates float in it and cover the rest
  vec3 hot = mix(vec3(1.5, 0.3, 0.04), vec3(2.6, 0.95, 0.16), smoothstep(0.0, 0.02, 0.04 - cr) + 0.25 * n);
  vec3 dark = vec3(0.045, 0.03, 0.026) * (0.5 + 1.1 * n);         // basalt crust: near-black with a little warmth
  vec3 col = mix(hot, dark, crust * (0.6 + 0.4 * uFlow * smoothstep(0.55, 1.0, vUv.y)));
  col += vec3(0.9, 0.22, 0.03) * (1.0 - crust) * 0.0 + vec3(0.35, 0.08, 0.01) * smoothstep(0.2, 0.0, cr) * crust;   // glow bleeding through thin crust
  col *= uGlow * (0.8 + 0.2 * sin(uTime * 1.3 + n * 9.0));
  float a = 1.0;
  if (uFlow > 0.5) a = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y)) * smoothstep(0.0, 0.12, 0.5 - abs(vUv.x - 0.5));
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function lavaMaterial(flow) {
  return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uTime: U.uTime, uFlow: { value: flow }, uGlow: { value: 1 } }, transparent: !!flow, depthWrite: !flow, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

export function makeVolcanoes(scene, { pool }) {
  const group = new THREE.Group(); scene.add(group);
  const list = [];
  const basalt = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  for (const v of world.volcanoes) {
    const g = new THREE.Group(); g.position.set(v.x, 0, v.z); group.add(g);
    // lava pool: a disc a little wider than the pool so it tucks under the crater walls
    const pm = lavaMaterial(0), disc = new THREE.Mesh(new THREE.CircleGeometry(v.Rl + 9, 40), pm);
    disc.rotation.x = -Math.PI / 2; disc.position.y = v.lavaY; disc.renderOrder = 2; g.add(disc);
    // lava rivers following the flow angles down the flank
    const rivers = [];
    const rm = lavaMaterial(1);
    for (const fa of v.flowAng) {
      const pts = [], dEnd = v.Rb * 0.74;
      for (let d = v.Rr * 0.8; d <= dEnd; d += 4) {
        const w = 0.06 * Math.sin(d * 0.045 + fa * 3) + 0.04 * Math.sin(d * 0.11 + fa);
        const x = v.x + Math.cos(fa + w) * d, z = v.z + Math.sin(fa + w) * d, t = (d - v.Rr * 0.8) / (dEnd - v.Rr * 0.8);
        pts.push({ x, z, hw: 2.6 + 5.0 * Math.sin(Math.PI * Math.min(1, t * 1.2)) * (1 - 0.3 * t) + 0.8, t });
      }
      const pos = [], uv = [], idx = [];
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
        for (const s of [-1, 0, 1]) { const x = p.x + nx * p.hw * s, z = p.z + nz * p.hw * s; pos.push(x - v.x, groundH(x, z) + (s === 0 ? 0.34 : 0.2), z - v.z); uv.push(0.5 + s * 0.5, p.t); }
        if (i) { const k = i * 3, q = k - 3; idx.push(q, k, q + 1, q + 1, k, k + 1, q + 1, k + 1, q + 2, q + 2, k + 1, k + 2); }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      geo.computeBoundingSphere(); const mesh = new THREE.Mesh(geo, rm); mesh.renderOrder = 3; g.add(mesh);
      rivers.push(pts);
      // the old flow around it: a wide skirt of black, cooled basalt, so the river sits in a lava field instead of looking painted on
      {
        const bp = [], bc = [], bi = [], cols = [-1, -0.55, 0, 0.55, 1], al = [0, 0.9, 1, 0.9, 0];
        pts.forEach((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
          const W = p.hw * 2.4 + 5 + 3 * Math.sin(i * 0.7 + fa * 5), fade = Math.min(1, i / 3) * Math.min(1, (pts.length - 1 - i) / 4 + 0.15);
          cols.forEach((c, j) => { const x = p.x + nx * W * c, z = p.z + nz * W * c, sh = 0.5 + 0.5 * Math.sin(x * 0.37 + z * 0.29); bp.push(x - v.x, groundH(x, z) + 0.12, z - v.z); bc.push(0.06 + 0.03 * sh, 0.052 + 0.025 * sh, 0.05 + 0.02 * sh, al[j] * fade); });
          if (i) { const k = i * 5, q = k - 5; for (let j = 0; j < 4; j++) bi.push(q + j, k + j, q + j + 1, q + j + 1, k + j, k + j + 1); }
        });
        const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 4)); bg.setIndex(bi); bg.computeVertexNormals();
        const bm = new THREE.Mesh(bg, basalt); bm.renderOrder = 2; bm.receiveShadow = true; g.add(bm);
      }
    }
    // smoke plume + embers
    const smoke = mkPoints(150, 'smoke', { speed: 0.04, height: 260, radius: v.Rl * 0.75, size: v.Rl * 1.35, seed: 21 + (v.tag === 'dino' ? 4 : 0) });
    smoke.position.set(0, v.lavaY + 4, 0); smoke.material.uniforms.uAmb.value.set(0.07, 0.065, 0.065); smoke.material.uniforms.uOpacity.value = 2.0; g.add(smoke);
    const ash = mkPoints(90, 'smoke', { speed: 0.03, height: 200, radius: v.Rl * 0.5, size: v.Rl * 1.6, seed: 57 }); ash.position.set(v.Rl * 0.6, v.lavaY + 60, v.Rl * 0.3); ash.rotation.z = -0.35; ash.material.uniforms.uAmb.value.set(0.11, 0.1, 0.1); ash.material.uniforms.uOpacity.value = 1.1; g.add(ash);
    const embers = mkPoints(46, 'spark', { speed: 0.2, height: 55, radius: v.Rl * 0.8, size: 0.55, seed: 31 });
    embers.position.set(0, v.lavaY + 1, 0); g.add(embers);
    const glow = pool.add(0xff5a1a, 150, 1.3, g, 0, v.lavaY + 8, 0); glow.intensity = 22;
    list.push({ v, g, rivers, glow, disc, smoke, ash });
  }
  const api = {
    group, list,
    // is the point (feet at y) inside a crater lava pool? -> the volcano
    inLava(x, z, y) {
      for (const L of list) {
        const v = L.v, dx = x - v.x, dz = z - v.z; if (dx > v.Rr * 1.6 || dx < -v.Rr * 1.6 || dz > v.Rr * 1.6 || dz < -v.Rr * 1.6) continue;
        const d = Math.hypot(dx, dz); if (d > v.Rr * 1.5) continue;
        if (y < v.lavaY + 0.9 && groundH(x, z) < v.lavaY + 0.4) return v;
      }
      return null;
    },
    // standing in a lava river?
    onRiver(x, z, y) {
      for (const L of list) {
        const v = L.v, d0 = Math.hypot(x - v.x, z - v.z); if (d0 > v.Rb) continue;
        for (const pts of L.rivers) for (let i = 0; i < pts.length; i++) {
          const p = pts[i], hw = p.hw + 0.5; if (Math.abs(x - p.x) > hw + 4 || Math.abs(z - p.z) > hw + 4) continue;
          if (Math.hypot(x - p.x, z - p.z) < hw && y < groundH(x, z) + 1.4) return v;
        }
      }
      return null;
    },
    // 0..1 closeness to a volcano's crater (for audio / shaking)
    nearness(x, z) { let m = 0; for (const L of list) m = Math.max(m, 1 - Math.min(1, Math.hypot(x - L.v.x, z - L.v.z) / (L.v.Rb * 1.5))); return m; },
    update(t, night, amb) {
      for (const L of list) {
        L.glow.intensity = (18 + 30 * night) * (0.88 + 0.12 * Math.sin(t * 2.3) * Math.sin(t * 0.7 + 1));
        L.smoke.material.uniforms.uAmb.value.set(0.05 + amb[0] * 0.1, 0.05 + amb[1] * 0.1, 0.05 + amb[2] * 0.1);
        L.ash.material.uniforms.uAmb.value.set(0.06 + amb[0] * 0.12, 0.058 + amb[1] * 0.12, 0.058 + amb[2] * 0.12);
      }
    },
  };
  return api;
}
