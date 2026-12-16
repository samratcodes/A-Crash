// Fire that reads as fire. Each flame is a sheet that always turns to face the lens; its shape is drawn per pixel from noise rising
// through it: a broad bright foot tearing into tongues that lean, lick upward and break away. Under it a soft glow; out of it, embers.
// One fire group (any number of fires) is two draw calls. Used for the wreck, for what the survivor burns, and for torches and braziers.
import * as THREE from 'three';
import { U } from './shaderlib.js';
import { FX } from './fx.js';

const VS = /* glsl */`
attribute vec3 aBase; attribute vec4 aFlame;        // aFlame: width, height (for a glow: its lift), seed, kind (0 flame sheet, 1 glow)
uniform float uK; uniform vec3 uWind;
varying vec2 vUv; varying float vSeed; varying float vKind;
void main() {
  vUv = uv; vSeed = aFlame.z; vKind = aFlame.w;
  vec4 wp = modelMatrix * vec4(aBase, 1.0);
  vec3 cr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), cu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float k = clamp(uK, 0.0, 1.0);
  if (aFlame.w < 0.5) {
    vec3 right = normalize(vec3(cr.x, 0.0, cr.z) + vec3(1e-5, 0.0, 0.0));
    float w = aFlame.x * (0.42 + 0.58 * k), h = aFlame.y * (0.3 + 0.7 * k);
    wp.xyz += right * ((uv.x - 0.5) * w) + vec3(0.0, uv.y * h, 0.0);
    wp.xz += uWind.xy * (uv.y * uv.y * h * 0.16);                      // it leans with the wind, most at the tip
  } else {
    float s = aFlame.x * (0.55 + 0.45 * k);
    wp.xyz += vec3(0.0, aFlame.y * (0.3 + 0.7 * k), 0.0) + (cr * (uv.x - 0.5) + cu * (uv.y - 0.5)) * s;
  }
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FS = /* glsl */`
uniform float uTime, uK, uGain;
varying vec2 vUv; varying float vSeed; varying float vKind;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.02 + vec2(17.3, 9.1); a *= 0.5; } return s / 0.9375; }
void main() {
  float k = clamp(uK, 0.0, 1.0);
  if (vKind > 0.5) {                                                   // the glow at its foot: light and nothing else
    float d = length(vUv - 0.5) * 2.0, fl = 0.82 + 0.18 * sin(uTime * 11.0 + vSeed * 40.0) * sin(uTime * 4.3 + vSeed * 9.0);
    float a = pow(max(0.0, 1.0 - d), 2.4) * fl;
    gl_FragColor = vec4(vec3(1.0, 0.4, 0.09) * a * 0.3 * uGain * (0.25 + 0.75 * k), 0.0);
  } else {
    float t = uTime * (1.1 + 0.35 * fract(vSeed * 7.31)) + vSeed * 37.0;
    float x = vUv.x - 0.5, y = vUv.y;
    float n1 = fbm(vec2(x * 2.6 + vSeed * 13.0, y * 2.0 - t * 1.6));
    float n2 = fbm(vec2(x * 7.0 - vSeed * 7.0, y * 5.0 - t * 3.2));
    float n3 = vnoise(vec2(x * 15.0 + vSeed * 3.0, y * 9.5 - t * 5.2));
    x += (n1 - 0.5) * 0.56 * (0.06 + y * 1.1);                         // the whole flame wanders, more the higher it goes
    float foot = smoothstep(0.0, 0.17, y);
    float w = 0.42 * (1.0 - y) * mix(0.62, 1.0, foot);                  // its outline: gathered at the foot, broad above it, a point at the top
    float body = 1.0 - abs(x) / max(w, 0.001);
    float d = body - (0.1 + 1.55 * y) * (0.68 * n2 + 0.3 * n3 + 0.16 * n1) + 0.3 * (1.0 - smoothstep(0.0, 0.35, y)) - 0.7 * smoothstep(0.72, 1.0, y);
    if (d <= 0.012) discard;
    float heat = clamp(d * 1.15, 0.0, 1.0) * (1.0 - 0.5 * y);
    vec3 col = mix(vec3(0.72, 0.06, 0.0), vec3(1.0, 0.29, 0.02), smoothstep(0.0, 0.3, heat));
    col = mix(col, vec3(1.0, 0.47, 0.06), smoothstep(0.25, 0.62, heat));
    col = mix(col, vec3(1.0, 0.68, 0.2), smoothstep(0.62, 1.0, heat));
    float a = smoothstep(0.012, 0.2, d) * smoothstep(0.0, 0.1, y);    // its foot melts into whatever it is burning
    gl_FragColor = vec4(col * uGain * a, a * 0.72);                    // it adds its light and half hides what is behind it
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const EVS = /* glsl */`
attribute vec3 aBase; attribute vec4 aSeed; attribute vec2 aDim;       // aDim: how high they climb, how wide they start
uniform float uTime, uK, uPx; uniform vec3 uWind;
varying float vLife;
void main() {
  float life = fract(uTime * (0.2 + 0.28 * aSeed.x) + aSeed.y), ang = aSeed.z * 6.2831, r = aDim.y * aSeed.w * (0.35 + life);
  vec3 p = aBase + vec3(cos(ang) * r, life * aDim.x * (0.45 + aSeed.x), sin(ang) * r);
  p.x += sin(uTime * 2.1 + aSeed.y * 31.0 + life * 7.0) * 0.07 * life * aDim.x;
  p.z += cos(uTime * 1.7 + aSeed.z * 27.0 + life * 6.0) * 0.07 * life * aDim.x;
  p.xz += uWind.xy * (life * life * aDim.x * 0.4);
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float show = step(aSeed.w, 0.15 + 0.85 * clamp(uK, 0.0, 1.0));       // a dying fire throws fewer
  gl_PointSize = clamp((0.04 + 0.05 * aSeed.x) * (1.0 - 0.55 * life) * uPx / max(0.2, -mv.z), 1.0, 26.0) * show;
  vLife = life;
}`;
const EFS = /* glsl */`
varying float vLife;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
  float a = (1.0 - d) * (1.0 - vLife) * smoothstep(0.0, 0.05, vLife);
  gl_FragColor = vec4(mix(vec3(4.2, 2.0, 0.5), vec3(2.0, 0.35, 0.04), vLife) * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// the sheets of one fire of size s, in its own frame: [dx, dz, width, height] (a tall one in the middle, lower ones round it)
const SHEETS = [[0, 0, 1.15, 1.95], [0.4, 0.14, 0.82, 1.4], [-0.35, -0.16, 0.74, 1.15], [0.06, -0.42, 0.6, 0.9], [-0.1, 0.4, 0.56, 0.8]];

/** Fires at `spots` ([{ x, y, z, s }]: where its foot is, in `parent`'s frame, and how big it is in metres: a fire of s = 1 stands
 *  about two metres tall). opts: embers (per fire, default 10), glow (default true), gain (brightness), sheets (per fire, default by size).
 *  Returns { group, set(k) }: k = 1 is the full fire, towards 0 it sinks and dims (0 hides it). */
export function makeFlames(parent, spots, opts = {}) {
  const pos = [], uv = [], base = [], par = [], idx = []; let v = 0, sd = opts.seed || 1;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd & 0xffff) / 0xffff; };
  const quad = (x, y, z, a, b, seed, kind) => { for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x, y, z); uv.push(u, w); base.push(x, y, z); par.push(a, b, seed, kind); } idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
  if (opts.glow !== false) for (const f of spots) quad(f.x, f.y, f.z, 3.0 * f.s, 0.9 * f.s, rnd(), 1);
  for (const f of spots) { const n = opts.sheets || (f.s < 0.6 ? 2 : f.s < 1.2 ? 4 : 5), rot = rnd() * 6.283, c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i < n; i++) { const [dx, dz, w, h] = SHEETS[i], j = 0.85 + 0.3 * rnd(); quad(f.x + (dx * c - dz * s) * f.s, f.y, f.z + (dx * s + dz * c) * f.s, w * f.s * j, h * f.s * (0.9 + 0.25 * rnd()), rnd(), 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 3)); g.setAttribute('aFlame', new THREE.Float32BufferAttribute(par, 4)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const uK = { value: 1 }, uGain = { value: opts.gain || 1.6 };
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uTime: U.uTime, uWind: U.uWind, uK, uGain }, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.castShadow = false;
  const group = new THREE.Group(); group.add(mesh);
  let pts = null; const ne = opts.embers == null ? 10 : opts.embers;
  if (ne > 0) { const eb = [], es = [], ed = [], ep = [];
    for (const f of spots) for (let i = 0; i < ne; i++) { eb.push(f.x, f.y + 0.3 * f.s, f.z); ep.push(f.x, f.y, f.z); es.push(rnd(), rnd(), rnd(), rnd()); ed.push((2.2 + 1.6 * rnd()) * Math.max(0.7, f.s), 0.45 * f.s); }
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); eg.setAttribute('aBase', new THREE.Float32BufferAttribute(eb, 3)); eg.setAttribute('aSeed', new THREE.Float32BufferAttribute(es, 4)); eg.setAttribute('aDim', new THREE.Float32BufferAttribute(ed, 2)); eg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    pts = new THREE.Points(eg, new THREE.ShaderMaterial({ vertexShader: EVS, fragmentShader: EFS, uniforms: { uTime: U.uTime, uWind: U.uWind, uK, uPx: FX.pxScale }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    pts.frustumCulled = false; pts.renderOrder = 9; group.add(pts); }
  if (parent) parent.add(group);
  return { group, mesh, k: 1,
    set(k) { this.k = k; uK.value = k; group.visible = k > 0.02; },
    dispose() { if (group.parent) group.parent.remove(group); g.dispose(); mat.dispose(); if (pts) { pts.geometry.dispose(); pts.material.dispose(); } } };
}
