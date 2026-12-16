// A standing-stone portal ring with a swirling energy disc and orbiting sparks. Used for the temple gateway and the way home.
import * as THREE from 'three';
import { U } from './shaderlib.js';
import { mergeStatic } from './bake.js';

const DISC_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const DISC_FS = /* glsl */`
uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uBoost;
varying vec2 vUv;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float a = atan(p.y, p.x);
  float tw = a + 2.8 / (r + 0.18) - uTime * 0.9;
  float arm = 0.5 + 0.5 * sin(tw * 2.0 + vn(p * 3.0 + uTime * 0.15) * 2.0);
  float rings = 0.5 + 0.5 * sin(r * 18.0 - uTime * 3.0);
  float swirl = vn(vec2(tw * 0.8, r * 5.0 - uTime * 0.7));
  float core = exp(-r * 3.5);
  vec3 col = mix(uA, uB, clamp(arm * 0.7 + swirl * 0.5, 0.0, 1.0));
  col *= 0.55 + 0.9 * arm * (0.4 + 0.6 * r) + 0.25 * rings * (1.0 - r);
  col += vec3(0.85, 0.8, 1.0) * core * 1.2;
  float rim = smoothstep(0.78, 0.98, r) * (1.0 - smoothstep(0.98, 1.0, r));
  col += uB * rim * 1.4;
  gl_FragColor = vec4(col * uBoost, smoothstep(1.0, 0.88, r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SP_VS = /* glsl */`
attribute vec3 aSeed; uniform float uTime; uniform float uR; uniform float uPx;
varying float vA;
void main(){
  float a = aSeed.x * 6.2831 + uTime * (0.35 + aSeed.y * 0.5) * (aSeed.z > 0.5 ? 1.0 : -1.0);
  float rr = uR * (0.55 + 0.6 * aSeed.y + 0.1 * sin(uTime * 2.0 + aSeed.x * 20.0));
  vec3 p = vec3(cos(a) * rr, sin(a) * rr, (aSeed.z - 0.5) * 0.5 + sin(uTime + aSeed.x * 9.0) * 0.12);
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(0.1 * uPx / max(0.3, -mv.z), 1.5, 26.0) * (0.5 + aSeed.y);
  vA = 0.5 + 0.5 * sin(uTime * 3.0 + aSeed.x * 40.0);
}`;
const SP_FS = /* glsl */`
uniform vec3 uB; varying float vA;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; if (d > 1.0) discard; float a = smoothstep(1.0, 0.0, d) * (0.4 + 0.6 * vA); gl_FragColor = vec4(mix(uB, vec3(1.0), 0.5) * a * 2.2, a); }`;

/** o: {radius, stone: material, colA, colB} -> {group, update(t, night), disc} ; the disc faces +z of the group */
export function makePortal(o = {}) {
  const R = o.radius || 1.65, g = new THREE.Group();
  const A = new THREE.Color(o.colA ?? 0x5b2fe0), B = new THREE.Color(o.colB ?? 0x58e0ff);
  const stone = o.stone || new THREE.MeshStandardMaterial({ color: 0x6d675e, roughness: 0.95 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.2, 0.26, 10, 40), stone); ring.castShadow = ring.receiveShadow = true; g.add(ring);
  // squared stone lintel blocks around the ring for a hand-built look, and a base slab
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, b = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.62), stone);
    b.position.set(Math.cos(a) * (R + 0.2), Math.sin(a) * (R + 0.2), 0); b.rotation.z = a; b.castShadow = true; g.add(b);
  }
  const runeMat = new THREE.MeshBasicMaterial({ color: B.clone().multiplyScalar(1.6) });
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2, r = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.05), runeMat); r.position.set(Math.cos(a) * (R + 0.2), Math.sin(a) * (R + 0.2), 0.33); r.rotation.z = a + Math.PI / 2 + (i % 2 ? 0.4 : -0.4); g.add(r); const r2 = r.clone(); r2.position.z = -0.33; g.add(r2); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(R * 2 + 1.6, 0.3, 1.5), stone); base.position.y = -R - 0.35; base.castShadow = base.receiveShadow = true; g.add(base);
  const discMat = new THREE.ShaderMaterial({ vertexShader: DISC_VS, fragmentShader: DISC_FS, side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uA: { value: A }, uB: { value: B }, uBoost: { value: 1.2 } } });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 48), discMat); disc.renderOrder = 6; g.add(disc);
  const n = 46, seeds = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) seeds[i] = Math.random();
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); sg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3)); sg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 2);
  const sp = new THREE.Points(sg, new THREE.ShaderMaterial({ vertexShader: SP_VS, fragmentShader: SP_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uR: { value: R * 1.05 }, uPx: { value: 800 }, uB: { value: B } } }));
  sp.frustumCulled = false; sp.renderOrder = 7; g.add(sp);
  mergeStatic(g);      // ring, base, the twelve blocks and the twenty-four runes: three meshes instead of thirty-eight (the disc and sparks are apart)
  return { group: g, disc, sparks: sp, radius: R, update(t, night = 0, px = 800) { sp.material.uniforms.uPx.value = px; discMat.uniforms.uBoost.value = 1.0 + 0.6 * night + 0.12 * Math.sin(t * 2.3); } };
}
