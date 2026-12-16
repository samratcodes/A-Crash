import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { S, HALF, CELL, W, world, groundH, sampleH } from './world.js';
import { U, GLSL_NOISE, addShared, inject, replaceChunk } from './shaderlib.js';

const CS = 64, NC = S / CS;
const LOD_RES = [64, 32, 16, 8, 4];
const BLOCK_LOD = 2;          // this level of detail and coarser are drawn in blocks (they never cast shadows)

export function makeWorldTextures() {
  const ht = new THREE.DataTexture(world.heights, W, W, THREE.RedFormat, THREE.FloatType);
  ht.minFilter = ht.magFilter = THREE.NearestFilter; ht.generateMipmaps = false; ht.needsUpdate = true;
  const ct = new THREE.DataTexture(world.ctrl, W, W, THREE.RGBAFormat, THREE.UnsignedByteType);
  ct.minFilter = ct.magFilter = THREE.LinearFilter; ct.generateMipmaps = false;
  ct.wrapS = ct.wrapT = THREE.ClampToEdgeWrapping; ct.needsUpdate = true;
  U.uHeightTex.value = ht; U.uCtrl.value = ct;
  U.uWorld.value.set(HALF, CELL, W, 0);
  const fz = world.clearZones.filter((c) => c.flat).slice(0, 12);
  fz.forEach((c, i) => U.uFlat.value[i].set(c.x, c.z, c.flat));
  for (let i = fz.length; i < 12; i++) U.uFlat.value[i].set(0, 0, 0.01);
  world.volcanoes.slice(0, 2).forEach((v, i) => U.uVolc.value[i].set(v.x, v.z, v.Rb, v.Rr));
  return { heightTex: ht, ctrlTex: ct };
}

export function makeTerrainMaterial({ albedo, normal, macro }) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    addShared(shader, { uAlb: { value: albedo }, uNrm: { value: normal }, uMacro: { value: macro }, uSnow: { value: 128 } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normal;');
    let fs = shader.fragmentShader;
    fs = replaceChunk(fs, 'common', `#include <common>
varying vec3 vWPos; varying vec3 vWN;
uniform highp sampler2DArray uAlb; uniform highp sampler2DArray uNrm; uniform sampler2D uMacro; uniform sampler2D uCtrl;
uniform vec4 uWorld; uniform float uSnow; uniform float uWet; uniform vec4 uVolc[2]; uniform float uTime;
vec3 vEmit;
vec2 gDx, gDy; vec3 gPx, gPy;
${GLSL_NOISE}
vec3 tAlb(float layer, vec2 p){
  vec3 a = textureGrad(uAlb, vec3(p / 3.7, layer), gDx / 3.7, gDy / 3.7).rgb;
  vec3 b = textureGrad(uAlb, vec3(p / 17.3 + 0.37, layer), gDx / 17.3, gDy / 17.3).rgb;
  float l = dot(b, vec3(0.3, 0.59, 0.11));
  return a * (0.55 + 0.9 * l);
}
`);
    fs = replaceChunk(fs, 'map_fragment', `
  vec3 tN;
  float tRough;
  {
    vec2 xz = vWPos.xz;
    vec3 Nw = normalize(vWN);
    vec2 cuv = ((xz + uWorld.x) / uWorld.y + 0.5) / uWorld.z;
    vec4 ctrl = texture2D(uCtrl, cuv);
    vec4 mac = texture2D(uMacro, xz * 0.0017);
    vec4 mac2 = texture2D(uMacro, xz * 0.009 + 0.37);
    float h = vWPos.y;
    float slope = 1.0 - Nw.y;
    float rockW = smoothstep(0.15, 0.27, slope + (mac.g - 0.5) * 0.10 + (mac2.b - 0.5) * 0.05);
    float snowW = smoothstep(uSnow, uSnow + 30.0, h + (mac.r - 0.5) * 60.0 - slope * 150.0);
    float sandW = 1.0 - smoothstep(0.7, 3.0, h + (mac2.r - 0.5) * 1.8);
    float forestW = ctrl.r;
    float dirtW = ctrl.b;
    // texture reads inside branches use explicit gradients, so skipping layers a pixel doesn't show is safe and cheap
    gDx = dFdx(xz); gDy = dFdy(xz); gPx = dFdx(vWPos) / 4.2; gPy = dFdy(vWPos) / 4.2;
    vec3 grassA = tAlb(0.0, xz);
    // macro hue variation for grass (dry patches / lush patches)
    grassA *= mix(vec3(0.85, 0.9, 0.8), vec3(1.15, 1.1, 1.0), mac.b);
    vec3 forestA = vec3(0.0), dirtA = vec3(0.0), sandA = vec3(0.0), snowA = vec3(0.0), rockA = vec3(0.0);
    if (forestW > 0.004) forestA = tAlb(1.0, xz);
    if (dirtW > 0.004) dirtA = tAlb(5.0, xz);
    if (sandW > 0.004) sandA = textureGrad(uAlb, vec3(xz / 3.1, 3.0), gDx / 3.1, gDy / 3.1).rgb;
    if (snowW > 0.004) snowA = textureGrad(uAlb, vec3(xz / 4.3, 4.0), gDx / 4.3, gDy / 4.3).rgb;
    vec3 bw = pow(abs(Nw), vec3(5.0)); bw /= (bw.x + bw.y + bw.z);
    vec3 p = vWPos / 4.2;
    if (rockW > 0.004) {
      rockA = textureGrad(uAlb, vec3(p.zy, 2.0), gPx.zy, gPy.zy).rgb * bw.x + textureGrad(uAlb, vec3(p.xz, 2.0), gPx.xz, gPy.xz).rgb * bw.y + textureGrad(uAlb, vec3(p.xy, 2.0), gPx.xy, gPy.xy).rgb * bw.z;
      rockA *= 0.8 + 0.4 * mac2.g;
    }
    vec3 col = grassA;
    col = mix(col, forestA, forestW);
    col = mix(col, mix(dirtA * 1.45, vec3(0.34, 0.265, 0.18) * (0.75 + 0.5 * dot(dirtA, vec3(1.6))), 0.62), dirtW * 0.92);
    col = mix(col, sandA, sandW);
    col = mix(col, rockA, rockW);
    col = mix(col, snowA, snowW);
    col *= 1.0 - 0.34 * forestW * (1.0 - sandW);
    col *= mix(0.62, 1.0, smoothstep(-0.1, 0.9, h));        // wet sand at the waterline
    col *= 1.0 - 0.32 * uWet;
    // volcanic ground: black ash, basalt and oxidised scoria, with glowing cracks near the crater
    vEmit = vec3(0.0);
    for (int vi = 0; vi < 2; vi++) {
      vec4 V = uVolc[vi];
      float dv = length(xz - V.xy);
      float wv = 1.0 - smoothstep(V.z * 0.5, V.z * 0.95, dv + (mac.g - 0.5) * V.z * 0.3);
      if (wv > 0.001) {
        float n1 = fbm3(xz * 0.05), n2 = vn(xz * 0.4);
        vec3 ash = mix(vec3(0.030, 0.028, 0.027), vec3(0.085, 0.072, 0.064), n1);
        ash = mix(ash, vec3(0.20, 0.075, 0.04) * (0.5 + n2), smoothstep(0.62, 0.8, n1) * 0.65);
        ash *= 0.8 + 0.4 * n2;
        ash = mix(ash, rockA * 0.3, rockW * 0.6);
        col = mix(col, ash, wv);
        float cr = abs(vn(xz * 0.11 + 7.0) - 0.5) + 0.35 * abs(vn(xz * 0.31) - 0.5);
        // thin, broken fissures, only close to the crater rim (long glowing stripes down the cone looked painted on)
        float brk = smoothstep(0.45, 0.7, vn(xz * 0.07 + 31.0));
        float vein = (1.0 - smoothstep(0.006, 0.026, cr)) * (1.0 - smoothstep(V.w * 1.05, V.w * 1.9, dv)) * wv * brk;
        float pulse = 0.65 + 0.35 * sin(uTime * 0.9 + n1 * 6.0);
        vEmit += vec3(1.6, 0.42, 0.07) * vein * pulse * 1.1;
      }
    }
    diffuseColor.rgb = col;
    // detail normals
    float nf = 1.0 - smoothstep(40.0, 200.0, length(vViewPosition));
    tN = Nw;
    if (nf > 0.003) {     // detail normals only where they can be seen
      vec3 nG = textureGrad(uNrm, vec3(xz / 3.7, 0.0), gDx / 3.7, gDy / 3.7).xyz * 2.0 - 1.0;
      vec3 nSoft = nG;
      if (forestW > 0.004) nSoft = mix(nG, textureGrad(uNrm, vec3(xz / 3.7 + 0.13, 1.0), gDx / 3.7, gDy / 3.7).xyz * 2.0 - 1.0, forestW);
      if (sandW > 0.004) nSoft = mix(nSoft, textureGrad(uNrm, vec3(xz / 3.1, 3.0), gDx / 3.1, gDy / 3.1).xyz * 2.0 - 1.0, sandW);
      vec3 pert = vec3(0.0);
      if (rockW > 0.004) {
        vec3 tX = textureGrad(uNrm, vec3(p.zy, 2.0), gPx.zy, gPy.zy).xyz * 2.0 - 1.0;
        vec3 tY = textureGrad(uNrm, vec3(p.xz, 2.0), gPx.xz, gPy.xz).xyz * 2.0 - 1.0;
        vec3 tZ = textureGrad(uNrm, vec3(p.xy, 2.0), gPx.xy, gPy.xy).xyz * 2.0 - 1.0;
        pert = vec3(0.0, tX.y, tX.x) * bw.x + vec3(tY.x, 0.0, tY.y) * bw.y + vec3(tZ.x, tZ.y, 0.0) * bw.z;
      }
      vec3 soft = vec3(nSoft.x, 0.0, nSoft.y) * 0.9;
      tN = normalize(Nw + (soft * (1.0 - rockW) + pert * 0.85 * rockW) * nf);
    }
    tRough = mix(0.96, 0.55, snowW) * mix(1.0, 0.55, uWet) * mix(1.0, 0.8, sandW * 0.0);
  }
`);
    fs = fs.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = tRough;');
    fs = fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEmit;');
    fs = replaceChunk(fs, 'normal_fragment_maps', 'normal = normalize((viewMatrix * vec4(tN, 0.0)).xyz);');
    shader.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => 'terrain-v3';
  return mat;
}

export class Terrain {
  constructor(scene, material, quality) {
    this.scene = scene; this.material = material;
    this.lodBase = [110, 260, 560, 1250].map((d) => d * quality.terrainDist); this.lodDist = this.lodBase.slice(); this.far = 1e9;
    this.chunks = [];
    this.indexCache = {};
    this.group = new THREE.Group(); scene.add(this.group);
    for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
      const x0 = -HALF + cx * CS, z0 = -HALF + cz * CS;
      let mn = 1e9, mx = -1e9;
      for (let k = 0; k < 25; k++) { const h = sampleH(x0 + (k % 5) * CS / 4, z0 + Math.floor(k / 5) * CS / 4); mn = Math.min(mn, h); mx = Math.max(mx, h); }
      this.chunks.push({ cx, cz, x0, z0, midx: x0 + CS / 2, midz: z0 + CS / 2, mn, mx, lod: -1, mesh: null, skip: mx < -42 });
    }
    this.lastX = 1e9; this.lastZ = 1e9; this.range = [-1e9, 1e9];
    // chunks from the third level of detail outwards are drawn together, sixteen to a block (4 x 4 chunks): a long view across the island
    // is a few dozen draws instead of a few hundred. Each block is rebuilt when one of its chunks changes detail or is hidden.
    this.blocks = new Map(); this.dirty = new Set();
  }
  inBlock(ch) { return ch.lod >= BLOCK_LOD; }
  shown(ch) { return !ch.farHid && ch.x0 + CS > this.range[0] && ch.x0 < this.range[1]; }
  blockOf(ch) { const k = (ch.cx >> 2) + ',' + (ch.cz >> 2); let b = this.blocks.get(k); if (!b) this.blocks.set(k, (b = { k, members: new Set(), mesh: null })); return b; }
  rebuildBlocks() {
    for (const b of this.dirty) {
      if (b.mesh) { this.group.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; }
      const geos = []; for (const ch of b.members) if (ch.mesh && this.shown(ch)) geos.push(ch.mesh.geometry);
      if (!geos.length) continue;
      const g = geos.length === 1 ? geos[0].clone() : mergeGeometries(geos, false); if (!g) continue; g.computeBoundingSphere(); g.computeBoundingBox();
      const m = new THREE.Mesh(g, this.material); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; b.mesh = m; this.group.add(m);
    }
    this.dirty.clear();
  }
  // only chunks whose x-range lies inside [lo, hi] are built / shown (each dimension owns one island)
  setRange(lo, hi) {
    this.range = [lo, hi];
    for (const ch of this.chunks) { const vis = ch.x0 + CS > lo && ch.x0 < hi; if (ch.mesh) ch.mesh.visible = vis; if (this.inBlock(ch)) this.dirty.add(this.blockOf(ch)); }
    this.rebuildBlocks(); this.lastX = 1e9;
  }
  /** render distance in metres (>= 1800 means unlimited): far chunks are hidden and the rest drop to cheaper detail sooner */
  setFar(R) {
    this.far = R >= 1800 ? 1e9 : R * 1.05; const k = R >= 1800 ? 1 : Math.max(0.35, R / 1800);
    this.lodDist = this.lodBase.map((d) => d * k); this.lastX = 1e9;
  }
  lodFor(d) { const t = this.lodDist; return d < t[0] ? 0 : d < t[1] ? 1 : d < t[2] ? 2 : d < t[3] ? 3 : 4; }
  indices(res) {
    if (this.indexCache[res]) return this.indexCache[res];
    const n = res, vw = n + 1, base = vw * vw, idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * vw + i, b = (j + 1) * vw + i, c = j * vw + i + 1, d = (j + 1) * vw + i + 1;
      idx.push(a, b, c, c, b, d);
    }
    // skirts: N, S, W, E
    const sk = (edgeTop, edgeBot) => { for (let k = 0; k < n; k++) { const t0 = edgeTop(k), t1 = edgeTop(k + 1), b0 = edgeBot(k), b1 = edgeBot(k + 1); idx.push(t0, b0, t1, t1, b0, b1); } };
    sk((k) => k, (k) => base + k);
    sk((k) => n * vw + k, (k) => base + vw + k);
    sk((k) => k * vw, (k) => base + 2 * vw + k);
    sk((k) => k * vw + n, (k) => base + 3 * vw + k);
    const arr = new Uint16Array(idx);
    return (this.indexCache[res] = new THREE.BufferAttribute(arr, 1));
  }
  build(ch, lod) {
    const n = LOD_RES[lod], cell = CS / n, vw = n + 1, total = vw * vw + 4 * vw;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
    const nv = [0, 1, 0], skirt = Math.max(1.2, cell * 0.9);
    let minY = 1e9, maxY = -1e9;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = ch.x0 + i * cell, z = ch.z0 + j * cell, y = groundH(x, z);
      const o = (j * vw + i) * 3; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      worldNormal(x, z, Math.max(cell, 1.0), nv);
      nor[o] = nv[0]; nor[o + 1] = nv[1]; nor[o + 2] = nv[2];
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    const base = vw * vw;
    const copy = (src, dst) => { pos.copyWithin(dst * 3, src * 3, src * 3 + 3); pos[dst * 3 + 1] -= skirt; nor.copyWithin(dst * 3, src * 3, src * 3 + 3); };
    for (let k = 0; k <= n; k++) {
      copy(k, base + k); copy(n * vw + k, base + vw + k); copy(k * vw, base + 2 * vw + k); copy(k * vw + n, base + 3 * vw + k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(this.indices(n));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(ch.midx, (minY + maxY) / 2, ch.midz), Math.hypot(CS * 0.72, (maxY - minY) / 2 + skirt));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(ch.x0, minY - skirt, ch.z0), new THREE.Vector3(ch.x0 + CS, maxY, ch.z0 + CS));
    const m = new THREE.Mesh(g, this.material);
    m.receiveShadow = true; m.castShadow = lod <= 1;
    m.matrixAutoUpdate = false;
    return m;
  }
  set(ch, lod) {
    if (ch.mesh) { if (this.inBlock(ch)) { const b = this.blockOf(ch); b.members.delete(ch); this.dirty.add(b); } else this.group.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh = null; }
    ch.lod = lod; ch.mesh = this.build(ch, lod); ch.mesh.visible = ch.x0 + CS > this.range[0] && ch.x0 < this.range[1];
    if (this.inBlock(ch)) { const b = this.blockOf(ch); b.members.add(ch); this.dirty.add(b); } else this.group.add(ch.mesh);
  }
  update(cam, budget = 2, force = false) {
    const px = cam.x, pz = cam.z;
    if (!force && Math.hypot(px - this.lastX, pz - this.lastZ) < 3 && !this.pending) {
      return;
    }
    this.lastX = px; this.lastZ = pz;
    const todo = [];
    for (const ch of this.chunks) {
      if (ch.skip || ch.x0 + CS <= this.range[0] || ch.x0 >= this.range[1]) continue;
      const dx = Math.max(ch.x0 - px, 0, px - (ch.x0 + CS)), dz = Math.max(ch.z0 - pz, 0, pz - (ch.z0 + CS));
      const d = Math.hypot(dx, dz);
      if (d > this.far) { if (ch.mesh && ch.mesh.visible) ch.mesh.visible = false; if (!ch.farHid && this.inBlock(ch)) this.dirty.add(this.blockOf(ch)); ch.farHid = true; continue; }
      if (ch.farHid) { ch.farHid = false; if (ch.mesh) ch.mesh.visible = ch.x0 + CS > this.range[0] && ch.x0 < this.range[1]; if (this.inBlock(ch)) this.dirty.add(this.blockOf(ch)); }
      let want = this.lodFor(d);
      if (ch.lod >= 0 && Math.abs(want - ch.lod) === 1) { // hysteresis
        if (this.lodFor(d * 0.92) === ch.lod || this.lodFor(d * 1.08) === ch.lod) want = ch.lod;
      }
      if (want !== ch.lod) todo.push({ ch, want, d });
    }
    todo.sort((a, b) => a.d - b.d);
    // spread the work: roughly one full-detail chunk's worth of vertices per frame
    let n = 0, spent = 0;
    if (force) n = todo.length; else while (n < todo.length && (n === 0 || spent < 3000)) { spent += LOD_RES[todo[n].want] ** 2; n++; }
    for (let i = 0; i < n; i++) this.set(todo[i].ch, todo[i].want);
    if (this.dirty.size) this.rebuildBlocks();
    this.pending = todo.length > n;
  }
}

function worldNormal(x, z, s, out) {
  const hl = groundH(x - s, z), hr = groundH(x + s, z), hd = groundH(x, z - s), hu = groundH(x, z + s);
  const nx = hl - hr, ny = 2 * s, nz = hd - hu, l = Math.hypot(nx, ny, nz);
  out[0] = nx / l; out[1] = ny / l; out[2] = nz / l;
}
