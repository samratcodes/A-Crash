// Distance-LOD instancing: each variant has N mesh LODs (+ optional camera-facing billboard impostor).
// Instances live in typed arrays; visible instance matrices are rebuilt every few frames around the player.
import * as THREE from 'three';
import { U, GLSL_NOISE, COMMON_V, addShared } from './shaderlib.js';

const CELL = 64;

export class LODField {
  // defs[v] = { lods:[{parts:[{geo,mat,cast}], dist}], billboard:{mat,dist}|null, maxCap?:[c0,c1,...] }
  constructor(scene, defs, name = 'field') {
    this.scene = scene; this.defs = defs; this.name = name;
    this.group = new THREE.Group(); this.group.name = name; scene.add(this.group);
    this.meshes = []; // [variant][lod] = [InstancedMesh per part]; billboard at lods.length
    this.n = 0; this.cells = new Map();
    this.lastX = 1e9; this.lastZ = 1e9; this.shadowDist = 1e9; this.maxD2 = 1e18; this.maxD = 1e9;
  }
  setMaxDist(R) { this.maxD = R >= 1800 ? 1e9 : R * 1.05; this.maxD2 = this.maxD * this.maxD; this.lastX = 1e9; }
  // data: Float32Array stride 6 [x,y,z,rot,scale,variant]
  setInstances(data) {
    this.data = data; this.n = data.length / 6;
    const counts = new Array(this.defs.length).fill(0);
    this.cells.clear();
    for (let i = 0; i < this.n; i++) {
      counts[data[i * 6 + 5]]++;
      const cx = Math.floor(data[i * 6] / CELL), cz = Math.floor(data[i * 6 + 2] / CELL), k = cx * 4096 + cz;
      let a = this.cells.get(k); if (!a) { a = []; this.cells.set(k, a); } a.push(i);
    }
    // dispose old
    for (const vs of this.meshes) for (const ps of vs) for (const m of ps) { this.group.remove(m); m.dispose(); }
    this.meshes = [];
    this.defs.forEach((def, v) => {
      const per = []; const nv = counts[v];
      def.lods.forEach((lod, li) => {
        const cap = Math.max(1, Math.min(nv, def.cap ? def.cap[li] : 800));
        per.push(lod.parts.map((p) => {
          const m = new THREE.InstancedMesh(p.geo, p.mat, cap);
          m.count = 0; m.frustumCulled = false; m.castShadow = !!p.cast; m.receiveShadow = true;
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          m.userData.cap = cap; this.group.add(m); return m;
        }));
      });
      if (def.billboard) {
        const cap = Math.max(1, Math.min(nv, def.cap ? def.cap[def.lods.length] : 6000));
        const m = new THREE.InstancedMesh(def.billboard.geo, def.billboard.mat, cap);
        m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData.cap = cap; this.group.add(m);
        per.push([m]);
      }
      this.meshes.push(per);
    });
    this.lastX = 1e9;
  }
  // does the visible set need rebuilding? (the player walked 5 m, or the camera turned / zoomed enough to expose culled instances)
  needs(px, pz, cam) {
    if (!this.n) return false;
    if (Math.abs(px - this.lastX) + Math.abs(pz - this.lastZ) >= 5) return true;
    if (!cam) return false;
    if (cam.cull !== this.lastCull) return true;
    if (!cam.cull) return false;
    let dy = Math.abs(cam.yaw - this.lastYaw); if (dy > Math.PI) dy = 2 * Math.PI - dy;
    return dy > 0.3 || Math.abs(cam.half - this.lastHalf) > 0.12;
  }
  // cam = { cull, fx, fz, yaw, half }: instances farther than 32 m that lie outside the camera's horizontal cone are skipped
  // (they can't be seen, and everything near enough to cast a shadow into view is always kept).
  update(px, pz, force = false, cam = null) {
    if (!this.n) return;
    this.lastX = px; this.lastZ = pz;
    const cull = !!(cam && cam.cull && !force); this.lastCull = cull; this.lastYaw = cam ? cam.yaw : 0; this.lastHalf = cam ? cam.half : 0;
    const fxn = cull ? cam.fx : 0, fzn = cull ? cam.fz : 0, cosH = cull ? Math.cos(Math.min(cam.half, 3.0)) : -2;
    const D = this.data, nd = this.defs.length;
    const counts = this.defs.map((d) => new Array(d.lods.length + (d.billboard ? 1 : 0)).fill(0));
    const maxD = Math.max(...this.defs.map((d) => d.billboard ? d.billboard.dist : d.lods[d.lods.length - 1].dist));
    const cr = Math.ceil(Math.min(maxD, this.maxD) / CELL) + 1, pcx = Math.floor(px / CELL), pcz = Math.floor(pz / CELL);
    for (let cx = pcx - cr; cx <= pcx + cr; cx++) for (let cz = pcz - cr; cz <= pcz + cr; cz++) {
      const arr = this.cells.get(cx * 4096 + cz); if (!arr) continue;
      for (let q = 0; q < arr.length; q++) {
        const i = arr[q], o = i * 6, v = D[o + 5], def = this.defs[v];
        const dx = D[o] - px, dz = D[o + 2] - pz, d2 = dx * dx + dz * dz;
        if (d2 > this.maxD2) continue;
        if (cull && d2 > 1024 && dx * fxn + dz * fzn < cosH * Math.sqrt(d2)) continue;
        let li = -1;
        for (let k = 0; k < def.lods.length; k++) { const dd = def.lods[k].dist; if (d2 < dd * dd) { li = k; break; } }
        if (li < 0) { if (def.billboard && d2 < def.billboard.dist * def.billboard.dist) li = def.lods.length; else continue; }
        const ms = this.meshes[v][li], cnt = counts[v][li];
        if (cnt >= ms[0].userData.cap) continue;
        counts[v][li] = cnt + 1;
        const rot = D[o + 3], s = D[o + 4], c = Math.cos(rot) * s, sn = Math.sin(rot) * s;
        for (let p = 0; p < ms.length; p++) {
          const a = ms[p].instanceMatrix.array, b = cnt * 16;
          a[b] = c; a[b + 1] = 0; a[b + 2] = -sn; a[b + 3] = 0;
          a[b + 4] = 0; a[b + 5] = s; a[b + 6] = 0; a[b + 7] = 0;
          a[b + 8] = sn; a[b + 9] = 0; a[b + 10] = c; a[b + 11] = 0;
          a[b + 12] = D[o]; a[b + 13] = D[o + 1]; a[b + 14] = D[o + 2]; a[b + 15] = 1;
        }
      }
    }
    for (let v = 0; v < nd; v++) for (let li = 0; li < this.meshes[v].length; li++) for (const m of this.meshes[v][li]) {
      const n = counts[v][li], at = m.instanceMatrix; m.count = n; m.visible = n > 0;      // an empty level of detail is still a draw call: skip it
      if (n > 0) { at.clearUpdateRanges(); at.addUpdateRange(0, n * 16); at.needsUpdate = true; }   // upload only the instances in use
    }
  }
  setShadowDistance() { }
  dispose() { for (const vs of this.meshes) for (const ps of vs) for (const m of ps) m.dispose(); this.scene.remove(this.group); }
}

// ------------------------------------------------------------------ impostor billboards
const BVS = /* glsl */`
#include <fog_pars_vertex>
varying vec2 vUv;
uniform vec2 uSize; uniform float uTime;
void main(){
  vUv = uv;
  vec3 center = instanceMatrix[3].xyz;
  float sc = length(instanceMatrix[0].xyz);
  vec3 toCam = cameraPosition - center; toCam.y = 0.0;
  vec3 f = normalize(toCam + vec3(1e-4));
  vec3 right = vec3(f.z, 0.0, -f.x);
  vec3 wp = center + right * position.x * uSize.x * sc + vec3(0.0, position.y * uSize.y * sc, 0.0);
  // gentle sway
  wp.xz += vec2(sin(uTime * 1.2 + center.x * 0.1), cos(uTime * 1.0 + center.z * 0.1)) * 0.06 * position.y * sc;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const BFS = /* glsl */`
#include <fog_pars_fragment>
varying vec2 vUv;
uniform sampler2D uMap; uniform float uShade;
uniform vec3 uLightDir, uLightCol, uAmbient;
void main(){
  vec4 t = texture2D(uMap, vUv);
  float a = smoothstep(0.32, 0.62, t.a);
  if (a < 0.02) discard;
  vec3 light = (uAmbient * 0.5 + uLightCol * max(uLightDir.y, 0.0) * 0.5) * 0.52 * uShade;
  gl_FragColor = vec4(t.rgb * light, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function makeBillboardMaterial(map, w, h) {
  const m = new THREE.ShaderMaterial({
    vertexShader: BVS, fragmentShader: BFS, fog: true, side: THREE.DoubleSide, alphaToCoverage: true,
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uMap: { value: map }, uSize: { value: new THREE.Vector2(w, h) }, uShade: { value: 1 } }),
  });
  Object.assign(m.uniforms, { uTime: U.uTime, uSunDir: U.uSunDir, uGlowCol: U.uGlowCol, uLightDir: U.uLightDir, uLightCol: U.uLightCol, uAmbient: U.uAmbient });
  return m;
}
export function billboardGeometry() {
  const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); return g;
}

// Bake a camera-facing impostor of `meshes` (array of THREE.Mesh) into an sRGB render target.
export function bakeImpostor(renderer, meshes, width, height, px = 384) {
  const h = px, w = Math.max(32, Math.round(px * width / height));
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true });
  rt.texture.anisotropy = 4;
  const sc = new THREE.Scene();
  for (const m of meshes) sc.add(m);
  const cam = new THREE.OrthographicCamera(-width / 2, width / 2, height, 0, 0.1, 200);
  cam.position.set(0, 0, 80); cam.lookAt(0, 0, 0);
  const prevClear = new THREE.Color(); renderer.getClearColor(prevClear); const prevA = renderer.getClearAlpha();
  const prevTarget = renderer.getRenderTarget();
  renderer.setClearColor(0x3a5a2a, 0);
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam);
  renderer.setRenderTarget(prevTarget); renderer.setClearColor(prevClear, prevA);
  for (const m of meshes) sc.remove(m);
  return rt.texture;
}
