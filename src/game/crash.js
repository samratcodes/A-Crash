// The opening cinematic of Story mode, all of it on the real island, as the story tells it: the transport comes in towards the island
// and, with nothing in the sky to see, "something goes terribly wrong": it flies into the barrier the island's spirits raised (the
// player only learns what it was from the temple spirit, much later). The air ripples where it crosses, every engine dies at once,
// the crew calls a mayday, it comes down in the clearing, loses its tail and blows up; then the wreck and the dead in it. Everything is procedural (a modelled aircraft, a CPU particle cloud for fire / smoke / dust / sparks, flying debris, sound),
// the camera is scripted in two shots and the player is frozen. Space / Enter / click skips it.
import * as THREE from 'three';
import { FX } from './fx.js';
import { buildPlane } from './plane_model.js';
import { Settings } from './settings.js';
import { makeFlames } from './flames.js';

// the one thing said in the whole opening: the call for help, once the aircraft has lost everything (recording: public/audio/vo/mayday.mp3)
export const MAYDAY = { who: 'Raven-6 · radio', text: 'Mayday, mayday, mayday! Raven Six, total power failure! All engines out, we are going down!' };

const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rr = (a, b) => a + Math.random() * (b - a);
// where the wreck goes on burning, in its own frame (x along the hull towards the nose, z out to the side): beside it, never in the hold
// the barrier as it shows for an instant: rings of light, strongest at the rim, running out from where it was touched
let RIPPLE = null;
function rippleTex() {
  if (RIPPLE) return RIPPLE; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), id = g.createImageData(512, 512), d = id.data;
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const r = Math.hypot(x - 255.5, y - 255.5) / 256, a = Math.atan2(y - 255.5, x - 255.5), i = (y * 512 + x) * 4;
    const w = r < 1 ? Math.pow(r, 2.2) * (0.5 + 0.5 * Math.sin(r * 78 + Math.sin(a * 5) * 1.3)) * (1 - Math.pow(r, 14)) * (0.75 + 0.25 * Math.sin(a * 23 + r * 9)) : 0; d[i] = d[i + 1] = d[i + 2] = Math.min(255, w * 255); d[i + 3] = 255; }
  g.putImageData(id, 0, 0); RIPPLE = new THREE.CanvasTexture(c); RIPPLE.colorSpace = THREE.SRGBColorSpace; return RIPPLE;
}
// the leading edge of that ripple: one soft band of light, uneven along its length (never a drawn line)
let BAND = null;
function bandTex() {
  if (BAND) return BAND; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), id = g.createImageData(512, 512), d = id.data;
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const r = Math.hypot(x - 255.5, y - 255.5) / 256, a = Math.atan2(y - 255.5, x - 255.5), i = (y * 512 + x) * 4;
    const w = (Math.exp(-(((r - 0.9) / 0.045) ** 2)) + 0.45 * Math.exp(-(((r - 0.74) / 0.05) ** 2))) * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(a * 5 + Math.sin(a * 3) * 2.2))) * (0.75 + 0.25 * Math.sin(a * 31)); d[i] = d[i + 1] = d[i + 2] = Math.min(255, w * 255); d[i + 3] = 255; }
  g.putImageData(id, 0, 0); BAND = new THREE.CanvasTexture(c); BAND.colorSpace = THREE.SRGBColorSpace; return BAND;
}
export const SEATS = [[-6, 6.5], [4, -7], [9, 5.5], [-13, -5.5], [-1, 11], [13, -3.5]];
const SEAT_S = [1.7, 1.25, 1.5, 1.15, 1.6, 1.05];      // how big each of those fires is (a fire of 1 stands about two metres tall)

// ------------------------------------------------------------------ particles
const VS = `attribute float aSize; attribute vec4 aCol; varying vec4 vCol; uniform float uPx;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aSize * uPx / max(0.5, -mv.z), 0.0, 900.0); vCol = aCol; }`;
const FS = `varying vec4 vCol;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; if (d > 1.0) discard; float a = pow(1.0 - d, 1.35);
  gl_FragColor = vec4(vCol.rgb, vCol.a * a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Cloud {
  constructor(scene, n, additive) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3); this.size = new Float32Array(n); this.col = new Float32Array(n * 4);
    this.vel = new Float32Array(n * 3); this.age = new Float32Array(n).fill(1e9); this.life = new Float32Array(n).fill(1);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.a0 = new Float32Array(n); this.drag = new Float32Array(n); this.grav = new Float32Array(n);
    this.c0 = new Float32Array(n * 3); this.c1 = new Float32Array(n * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4));
    g.boundingSphere = new THREE.Sphere(new V3(), 1e5);
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uPx: FX.pxScale } });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 9; scene.add(this.points); this.geo = g;
  }
  emit(x, y, z, vx, vy, vz, o) {
    const i = this.i; this.i = (this.i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.age[i] = 0; this.life[i] = o.life; this.s0[i] = o.s0; this.s1[i] = o.s1; this.a0[i] = o.a; this.drag[i] = o.drag || 0; this.grav[i] = o.grav || 0;
    this.c0[i * 3] = o.c0[0]; this.c0[i * 3 + 1] = o.c0[1]; this.c0[i * 3 + 2] = o.c0[2]; this.c1[i * 3] = (o.c1 || o.c0)[0]; this.c1[i * 3 + 1] = (o.c1 || o.c0)[1]; this.c1[i * 3 + 2] = (o.c1 || o.c0)[2];
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const a = this.age[i]; if (a > 1e8) continue;
      const age = a + dt, L = this.life[i];
      if (age >= L) { this.age[i] = 1e9; this.size[i] = 0; this.col[i * 4 + 3] = 0; continue; }
      this.age[i] = age; const u = age / L, k = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= k; this.vel[i * 3 + 2] *= k; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * k - this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = lerp(this.s0[i], this.s1[i], Math.sqrt(u));
      for (let c = 0; c < 3; c++) this.col[i * 4 + c] = lerp(this.c0[i * 3 + c], this.c1[i * 3 + c], u);
      this.col[i * 4 + 3] = this.a0[i] * Math.min(1, age / 0.1) * Math.pow(1 - u, 1.15);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aSize.needsUpdate = true; this.geo.attributes.aCol.needsUpdate = true;
  }
  dispose(scene) { scene.remove(this.points); this.geo.dispose(); this.points.material.dispose(); }
}

// ------------------------------------------------------------------ the aeroplane: see plane_model.js
export { buildPlane };

// ------------------------------------------------------------------ the cinematic
export function makeCrash(game, { yawFix = 0 } = {}) {
  const { scene, camera, player, audio, sky, pool, groundH } = game;
  const $ = (id) => document.getElementById(id);
  const out = { active: false };
  let S = null;   // per-run state

  function treesAt(x, z) { return game.grid && game.grid.countTrees ? game.grid.countTrees(x, z, 14) : 0; }
  // the fires the wreck is left with: real flames standing on the burning pieces beside the hull (flames.js)
  const standing = (C, D, N) => makeFlames(scene, SEATS.map((q, i) => { const x = C.x + D.x * q[0] + N.x * q[1], z = C.z + D.z * q[0] + N.z * q[1]; return { x, y: groundH(x, z) + 0.12, z, s: SEAT_S[i] }; }), { seed: 11, embers: 12 });

  // the film's two camera spots for a site: where they can see the whole approach and the touchdown. A few thousand ground lookups, so they
  // are worked out while the title is still up (prewarm) and only looked up when the film starts.
  const spotCache = new Map();
  function spotsFor(site, C, D, N, P) {
    const key = site.x.toFixed(1) + ',' + site.z.toFixed(1); if (spotCache.has(key)) { const q = spotCache.get(key); return { camA: q.camA.clone(), camB: q.camB.clone(), sideA: q.sideA }; }
    // camera spots: pick the side with fewer trees
    const pickSide = (a, b, hh) => { const p1 = P(a).addScaledVector(N, hh), p2 = P(a).addScaledVector(N, -hh); return treesAt(p1.x, p1.z) <= treesAt(p2.x, p2.z) ? 1 : -1; };
    const sideA = pickSide(-400, 0, 170), sideB = -sideA;
    const camA = P(-400).addScaledVector(N, 170 * sideA), camB = P(-36).addScaledVector(N, 34 * sideB);
    camA.y = groundH(camA.x, camA.z) + 4.5; camB.y = groundH(camB.x, camB.z) + 1.9;
    // both cameras must actually see the aircraft: on rolling ground the old fixed spots could sit behind a ridge, and the whole
    // touchdown happened out of sight. Walk the sight line over the terrain, and move or raise the camera until it is clear.
    const clear = (c, s, up) => { const q = P(s), ty = groundH(q.x, q.z) + up; for (let i = 1; i < 26; i++) { const u = i / 26, x = c.x + (q.x - c.x) * u, z = c.z + (q.z - c.z) * u; if (groundH(x, z) + 0.7 > c.y + (ty - c.y) * u) return false; } return true; };
    const sees = (c, list) => list.reduce((n, [s, up]) => n + (clear(c, s, up) ? 1 : 0), 0);
    { const want = [[-125, 4], [-80, 3], [-40, 3], [0, 3], [0, 14]]; let best = -1, pick = null;
      search: for (const h of [1.9, 3.5, 6, 9, 13]) for (const al of [-36, -60, -14, 12]) for (const dd of [34, 46, 26, 62]) for (const sd of [sideB, -sideB]) {
        const c = P(al).addScaledVector(N, dd * sd), g = groundH(c.x, c.z); if (g < 0.5) continue; c.y = g + h; const n = sees(c, want);
        if (n > best) { best = n; pick = c; if (n === want.length) break search; }
      }
      if (pick) camB.copy(pick); }
    { const want = [[-700, 150], [-450, 70], [-250, 25], [-140, 8]]; let best = -1, pick = null;
      search2: for (const h of [9, 16, 4.5, 26, 40]) for (const sd of [sideA, -sideA]) for (const dd of [170, 120, 230]) { const c = P(-400).addScaledVector(N, dd * sd), g = groundH(c.x, c.z); c.y = Math.max(g, 0) + h; const n = sees(c, want); if (n > best) { best = n; pick = c; if (n === want.length) break search2; } }
      if (pick) camA.copy(pick); }
    spotCache.set(key, { camA: camA.clone(), camB: camB.clone(), sideA }); return { camA, camB, sideA };
  }
  out.play = ({ site, startLoc, onDone }) => {
    if (out.active) return;
    out.active = true; if (linger) { linger.smoke.dispose(scene); linger.fire.dispose(scene); if (linger.flames) linger.flames.dispose(); linger = null; out.linger = false; }
    const C = new V3(site.x, 0, site.z), yaw = (site.yaw || 0) + yawFix, D = new V3(Math.cos(yaw), 0, Math.sin(yaw)), N = new V3(-D.z, 0, D.x);
    const gC = groundH(C.x, C.z); C.y = gC;
    const gOf = (s) => Math.max(0, groundH(C.x + D.x * s, C.z + D.z * s));
    const P = (s) => new V3(C.x + D.x * s, 0, C.z + D.z * s);
    const V0 = 82, S0 = -900, STD = -130, SL = 130, ACC = V0 * V0 / (2 * SL), T_TD = (STD - S0) / V0, T_SL = V0 / ACC, T_STOP = T_TD + T_SL, T_CUT = 9.0, T_EXP = T_STOP + 0.35, T_C = T_EXP + 3.3, T_FADE = T_C + 5.4, T_END = T_FADE + 1.3, TS = 2.6;
    const { camA, camB, sideA } = spotsFor(site, C, D, N, P);      // (found while the title was up: prewarm())
    const plane = out._plane || buildPlane(); out._plane = null; scene.add(plane.root);      // (the one built while the title was up, if there is one: no build at the start of the film)
    const smoke = new Cloud(scene, 1500, false), fire = new Cloud(scene, 900, true);
    const wreck = (site.id && scene.getObjectByName(site.id)) || scene.getObjectByName('plane'); if (wreck) { wreck.visible = false; wreck.userData.hide = true; }
    const debris = [];
    const dbMats = [new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.55, metalness: 0.4 }), new THREE.MeshStandardMaterial({ color: 0x8f969c, roughness: 0.6, metalness: 0.4 }), new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0xd2501c, roughness: 0.6 })];
    const lightFire = pool.add(0xff8a3c, 110, 1.4, plane.root, 10.4, 1.2, 3), lightBoom = pool.add(0xff9a48, 260, 1.15, null, C.x, gC + 8, C.z);
    lightBoom.obj.position.set(C.x, gC + 8, C.z); lightBoom.dynamic = true;
    const hint = document.createElement('div'); hint.textContent = 'Space  skip';
    hint.style.cssText = 'position:fixed;right:22px;bottom:16px;z-index:36;color:#fff;opacity:.55;font:600 12px system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;pointer-events:none';
    document.body.appendChild(hint);
    document.body.classList.add('cine'); { const b = $('bars'); b && b.classList.add('on'); }
    sky.setHours(8.0); sky.setWeather(0.1); sky.wxT = 240;               // a clear morning, the sun well up: the same light he wakes in
    if (game.animals && game.animals.clearArea) game.animals.clearArea(C.x, C.z, 230);
    player.cine = true; game.cine = true; if (player.keys) player.keys.clear();
    const fade = $('fade'); if (fade) { fade.classList.add('on'); setTimeout(() => fade.classList.remove('on'), 120); }
    S = { t: 0, plane, smoke, fire, debris, tailOff: null, shake: 0, exploded: false, small: false, cut: false, look: new V3(), nextRoar: 0, nextScr: 0, spt: 0, sputT: [TS + 0.9, TS + 2.7, TS + 4.4, TS + 6.1], TS, T_C, struck: false, hint, fading: false, wreck, lightFire, lightBoom, done: false, onDone, dbMats, C, D, N, camA, camB, startLoc, flash: 0, finished: false };
    const skip = (e) => { if (e.type === 'keydown' && e.code !== 'Space' && e.code !== 'Enter') return; if (e.type === 'keydown') e.preventDefault(); finish(); };
    S.skip = skip; window.addEventListener('keydown', skip, true); window.addEventListener('mousedown', skip, true);
    S.look.copy(P(S0)); S.look.y = gC + 190;
    S.gOf = gOf; S.P = P; S.V0 = V0; S.S0 = S0; S.STD = STD; S.ACC = ACC; S.T_TD = T_TD; S.T_SL = T_SL; S.T_STOP = T_STOP; S.T_CUT = T_CUT; S.T_EXP = T_EXP; S.T_FADE = T_FADE; S.T_END = T_END; S.gC = gC;
    buildPath();
    { const step = 2.5, n = Math.floor((0 - STD) / step), pos = [], idx = [], HWd = 3.2;
      for (let i = 0; i <= n; i++) { const q = STD + i * step, c = P(q), wob = Math.sin(i * 0.7) * 0.5; for (const sd of [-1, 1]) { const x = c.x + N.x * (HWd + wob) * sd, z = c.z + N.z * (HWd + wob) * sd; pos.push(x, groundH(x, z) + 0.09, z); } }
      for (let i = 0; i < n; i++) { const a2 = i * 2; idx.push(a2, a2 + 1, a2 + 2, a2 + 1, a2 + 3, a2 + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setDrawRange(0, 0);
      const old = scene.getObjectByName('crashScar'); if (old) scene.remove(old);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3d2c1b, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide })); m.name = 'crashScar'; m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
      S.scar = { mesh: m, n, step }; }
    // the barrier, for the two seconds it can be seen: the air itself rippling outwards from the point where the aircraft goes through it
    { const mk = (geo, map, col) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
      S.barrier = { wall: mk(new THREE.PlaneGeometry(1, 1), rippleTex(), new THREE.Color().setRGB(0.8, 1.0, 1.25)), ring: mk(new THREE.PlaneGeometry(2.2, 2.2), bandTex(), new THREE.Color().setRGB(0.85, 1.05, 1.3)), ring2: mk(new THREE.PlaneGeometry(2.2, 2.2), bandTex(), new THREE.Color().setRGB(0.7, 0.9, 1.2)), on: false }; S.barrier.ring2.geometry.rotateZ(2.1); }
  };

  function planeState(t) {
    const { S0, STD, V0, ACC, T_TD, T_SL } = S;
    let s, v;
    if (t < T_TD) { s = S0 + V0 * t; v = V0; } else { const u = Math.min(t - T_TD, T_SL); s = STD + V0 * u - 0.5 * ACC * u * u; v = Math.max(0, V0 - ACC * u); if (u >= T_SL) s = 0; }
    return { s, v };
  }
  // The flight path is a smoothed curve, not the raw ground profile: the aircraft used to ride every hummock under it, in the air
  // and on its belly, which made the whole descent judder. Built once per run: an upper envelope of the terrain (so it never clips a
  // ridge), blurred wide while it is flying and narrow once it is sliding (a 30 m hull bridges the small bumps).
  function buildPath() {
    const { STD, gC, gOf, S0 } = S, STEP = 3, s0 = S0 - 60, n = Math.ceil((60 - s0) / STEP) + 1, raw = new Float32Array(n), env = new Float32Array(n), out = new Float32Array(n);
    const rawAt = (q) => { if (q >= STD) return gOf(q) + 1.55; const glide = gC + 4 + Math.max(0, -q - 130) * 0.2, clear = 3 + 14 * clamp((STD - q) / 200, 0, 1); return Math.max(glide, gOf(q) + clear); };
    for (let i = 0; i < n; i++) raw[i] = rawAt(s0 + i * STEP);
    for (let i = 0; i < n; i++) { const q = s0 + i * STEP, w = q < STD ? 10 : 0; let m = raw[i]; for (let k = -w; k <= w; k++) { const j = i + k; if (j >= 0 && j < n && s0 + j * STEP < STD + 1) m = Math.max(m, raw[j]); } env[i] = m; }
    for (let i = 0; i < n; i++) {
      const q = s0 + i * STEP, half = lerp(5, 26, clamp((STD - q) / 90, 0, 1)), sg = half / 2; let a = 0, wsum = 0;
      for (let k = -Math.ceil(half); k <= Math.ceil(half); k++) { const j = Math.min(n - 1, Math.max(0, i + k)), wgt = Math.exp(-(k * k) / (2 * sg * sg)); a += env[j] * wgt; wsum += wgt; }
      out[i] = Math.max(a / wsum, gOf(q) + (q >= STD ? 1.15 : 2.4));
    }
    S.path = { s0, STEP, n, h: out };
  }
  function heightAt(s) {
    const p = S.path, f = clamp((s - p.s0) / p.STEP, 0, p.n - 1.001), i = Math.floor(f), u = f - i;
    return p.h[i] + (p.h[i + 1] - p.h[i]) * u;
  }

  const POOF = { life: 6.5, s0: 2.0, s1: 11, a: 0.85, drag: 0.15, grav: -1.6, c0: [0.07, 0.07, 0.075], c1: [0.24, 0.24, 0.26] };
  function burst(cloud, n, x, y, z, speed, o, up = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, el = Math.acos(rr(-0.4, 1)), sp = speed * rr(0.3, 1);
      cloud.emit(x + rr(-1, 1), y + rr(0, 1), z + rr(-1, 1), Math.sin(el) * Math.cos(a) * sp, Math.cos(el) * sp + up, Math.sin(el) * Math.sin(a) * sp, { ...o, life: o.life * rr(0.7, 1.3), s0: o.s0 * rr(0.7, 1.3), s1: o.s1 * rr(0.7, 1.3) });
    }
  }
  function spawnDebris(n, x, y, z, vx, vz, spread, up) {
    for (let i = 0; i < n; i++) {
      const big = Math.random() < 0.3, w = big ? rr(1.2, 3.2) : rr(0.2, 0.9), d = big ? rr(0.8, 2.4) : rr(0.2, 0.8), h = rr(0.03, 0.09);
      const geo = new THREE.PlaneGeometry(w, d, 3, 3); { const pa = geo.attributes.position; for (let q = 0; q < pa.count; q++) pa.setXYZ(q, pa.getX(q) + rr(-0.18, 0.18) * w, pa.getY(q) + rr(-0.18, 0.18) * d, rr(-0.5, 0.5) * h * 8); geo.computeVertexNormals(); }
      const m = new THREE.Mesh(geo, S.dbMats[(Math.random() * 4) | 0]); m.material.side = THREE.DoubleSide;
      m.position.set(x + rr(-2, 2), y + rr(0, 2), z + rr(-2, 2)); m.rotation.set(rr(0, 6), rr(0, 6), rr(0, 6)); m.frustumCulled = false; scene.add(m);
      const a = Math.random() * Math.PI * 2, sp = spread * rr(0.3, 1);
      S.debris.push({ m, v: new V3(vx + Math.cos(a) * sp, rr(0.4, 1) * up, vz + Math.sin(a) * sp), w: new V3(rr(-5, 5), rr(-5, 5), rr(-5, 5)), rest: false });
    }
  }

  // After the film the wreck goes on burning for a while, dying down over about a minute: he wakes beside it, and it is still smoking
  let linger = null;
  function smoulder(dt) {
    const L = linger; L.t += dt; const k = Math.max(0, 1 - L.t / 55), { C, D, N } = L;
    const seat = () => { const q = SEATS[(Math.random() * SEATS.length) | 0]; return [C.x + D.x * q[0] + N.x * q[1] + rr(-0.6, 0.6), C.z + D.z * q[0] + N.z * q[1] + rr(-0.6, 0.6)]; };
    if (L.flames) L.flames.set(k > 0 ? 0.1 + 0.9 * Math.pow(k, 0.8) : 0);            // the flames sink as the fuel goes
    if (k > 0) {
      for (let i = Math.floor(14 * (0.35 + 0.65 * k) * dt + Math.random()); i > 0; i--) { const [fx, fz] = seat(); L.smoke.emit(fx, groundH(fx, fz) + rr(1.6, 3.4), fz, rr(-0.6, 0.6) + 0.8, rr(4, 8), rr(-0.6, 0.6), { life: rr(7, 11), s0: 2.4, s1: 13, a: 0.55, drag: 0.1, grav: -0.2, c0: [0.05, 0.05, 0.055], c1: [0.26, 0.26, 0.28] }); }
    }
    L.smoke.update(dt); L.fire.update(dt);
    if (L.t > 68) { L.smoke.dispose(scene); L.fire.dispose(scene); if (L.flames) L.flames.dispose(); linger = null; out.linger = false; }
  }
  out.update = (dt) => {
    dt = Math.min(dt, 0.05); if (dt <= 0) return;
    if (linger) smoulder(dt);
    if (!out.active || !S || S.finished) return;
    try { step(dt); } catch (e) { console.error(e); finish(); }
  };

  function step(dt) {
    S.t += dt; const t = S.t, { D, N, C, plane, smoke, fire } = S;
    const { s, v } = planeState(t), pos = S.P(s), y = heightAt(s), ahead = planeState(t + 0.18), yA = heightAt(ahead.s), pitchUp = Math.atan2(yA - y, Math.max(1, ahead.s - s));
    const afterTD = t > S.T_TD, uSl = Math.max(0, t - S.T_TD);
    // ---- the aircraft
    // it does not settle politely: it hits, bounces once, comes down harder, drops a wing into the dirt and slews round as it slides
    const bounce = afterTD ? 1.9 * Math.exp(-uSl * 1.25) * Math.abs(Math.sin(uSl * 2.9)) : 0, slew = afterTD ? 0.3 * sstep(0.7, S.T_SL, uSl) * (S.slewDir || (S.slewDir = Math.random() < 0.5 ? -1 : 1)) : 0;
    plane.root.position.set(pos.x, y + bounce, pos.z);
    plane.root.rotation.order = 'YXZ'; plane.root.rotation.y = Math.atan2(D.x, D.z) + slew;
    if (afterTD && bounce < 0.12 && uSl > 0.9 && !S.hit2) { S.hit2 = true; S.shake = Math.max(S.shake, 0.75); audio.thud && audio.thud(1.5); audio.crash && audio.crash(1.3); spawnDebris(14, pos.x, y, pos.z, D.x * v * 0.55, D.z * v * 0.55, 10, 9); }
    const flare = 0.11 * sstep(S.STD - 60, S.STD - 4, s) * (afterTD ? Math.max(0, 1 - uSl * 1.3) : 1);
    plane.root.rotation.x = -(pitchUp * (afterTD ? 0 : 1) + flare) + (afterTD ? 0.015 * Math.sin(uSl * 9) : 0.045 + 0.03 * Math.sin(t * 1.1));
    const hit = t >= S.TS, bankA = lerp(0.02, 0.3, sstep(S.TS, S.TS + 5.5, t)) * (1 - sstep(S.STD - 150, S.STD - 8, s)) + 0.015 * Math.sin(t * 2.3) + (afterTD ? 0.09 * Math.sin(uSl * 6) * Math.max(0, 1 - uSl / S.T_SL) + 0.16 * sstep(0.8, 1.8, uSl) * (S.slewDir || 1) : 0);
    plane.bank.rotation.z = bankA;
    for (const p of plane.props) { p.ph += dt * (hit ? Math.max(2.2, 55 * Math.exp(-(t - S.TS) * 1.5)) : 55) * (afterTD ? Math.max(0.08, 1 - uSl * 0.8) : 1); p.g.rotation.z = p.ph; }      // dead engines: every propeller winds down
    if (s >= 0 && !S.exploded && t > S.T_STOP) plane.root.position.set(C.x, y, C.z);
    // ---- fire and smoke from the engines while it is flying (and until it blows)
    const wp = new V3();
    // ---- the barrier: nothing to see until the nose goes through it, then a ripple running out across the sky and blue fire crawling over the airframe
    if (S.barrier && hit) { const B = S.barrier, tb = t - S.TS, u = tb / 2.3, e = 1 - (1 - Math.min(1, u)) ** 3;
      if (!B.on) { B.on = true; const at = plane.root.position.clone().addScaledVector(D, 14); for (const m of [B.wall, B.ring, B.ring2]) { m.position.copy(at); m.lookAt(at.x + D.x, at.y, at.z + D.z); m.visible = true; } }
      B.wall.scale.setScalar(50 + 620 * e); B.wall.material.opacity = 0.55 * (1 - Math.min(1, u)) ** 2;
      B.ring.scale.setScalar(10 + 330 * e); B.ring.material.opacity = 0.3 * (1 - Math.min(1, u)) ** 1.5;
      B.ring2.scale.setScalar(4 + 200 * (1 - (1 - Math.min(1, Math.max(0, u - 0.12))) ** 3)); B.ring2.material.opacity = 0.2 * (1 - Math.min(1, u)) ** 1.5 * (u > 0.12 ? 1 : 0);
      if (tb < 1.25) { plane.root.updateMatrixWorld(true); const k = 1 - tb / 1.25, nn = Math.floor(260 * k * dt + Math.random());
        for (let i = 0; i < nn; i++) { if (Math.random() < 0.62) wp.set(rr(-19.5, 19.5), 1.25 + rr(-0.3, 0.5), rr(0, 2.4)); else wp.set(rr(-2.1, 2.1), rr(-1.6, 2.2), rr(-17, 15)); wp.applyMatrix4(plane.bank.matrixWorld);
          fire.emit(wp.x, wp.y, wp.z, D.x * v * 0.93 + rr(-5, 5), rr(-4, 5), D.z * v * 0.93 + rr(-5, 5), { life: rr(0.1, 0.3), s0: rr(1.2, 2.4), s1: 0.2, a: 0.75, drag: 1.5, c0: [0.6, 0.82, 1.0], c1: [0.15, 0.32, 1.0] }); } }
      if (u >= 1) { for (const m of [B.wall, B.ring, B.ring2]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } S.barrier = null; } }
    if (hit && !S.struck) {
      S.struck = true; S.flash = 0.2; S.shake = Math.max(S.shake, 0.4);                                 // every system on board dies in the same instant; the overload sets the port engines alight
      plane.eng.forEach((e) => { if (!e.burning && !e.hurt) return; e.g.updateWorldMatrix(true, false); wp.set(0, 0, 1.5).applyMatrix4(e.g.matrixWorld);
        burst(fire, e.burning ? 26 : 8, wp.x, wp.y, wp.z, 11, { life: 0.55, s0: 2.6, s1: 7, a: 0.5, drag: 1.4, c0: [1, 0.72, 0.3], c1: [0.8, 0.14, 0.02] }, 1);
        burst(smoke, e.burning ? 14 : 8, wp.x, wp.y, wp.z, 7, { ...POOF, life: 3.2, s0: 2.4, s1: 10, a: 0.8 }, 1); });
      audio.thunder && audio.thunder(); audio.thud && audio.thud(1.2);
      setTimeout(() => { if (S && !S.finished) audio.alarm && audio.alarm(); }, 350);
      // the call for help, once: over the radio, with its words on the screen
      setTimeout(() => { if (!S || S.finished || S.exploded) return;
        const sub = document.createElement('div'); sub.style.cssText = 'position:fixed;left:0;right:0;bottom:11.5vh;z-index:37;text-align:center;pointer-events:none;padding:0 6vw;text-shadow:0 2px 10px #000,0 0 3px #000,0 0 1px #000';
        sub.innerHTML = '<div style="font:700 11px system-ui,sans-serif;letter-spacing:.3em;text-transform:uppercase;color:#9fd0ff;margin-bottom:7px"></div><div style="font:400 clamp(17px,2.1vw,26px)/1.35 Georgia,serif;color:#f3f0e8"></div>';
        sub.children[0].textContent = MAYDAY.who; sub.children[1].textContent = MAYDAY.text; document.body.appendChild(sub);
        let a = null; const vol = Math.max(0, Math.min(1, Number(Settings.get('vol', 0.55)) / 0.55));
        try { if (vol > 0) { a = new Audio('/audio/vo/mayday.mp3'); a.volume = vol; const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } } catch (e) { a = null; }
        const off = () => { if (a) { try { a.pause(); } catch (e) { /* ignore */ } a = null; } sub.remove(); if (S && S.radio === off) S.radio = null; };
        S.radio = off; setTimeout(off, 6200); if (a) a.addEventListener("ended", () => setTimeout(off, 500));
      }, 650);
    }
    if (!S.exploded && hit) {
      plane.eng.forEach((e) => {
        if (!e.burning && !e.hurt) return;
        e.g.updateWorldMatrix(true, false); wp.set(0, 0, -2.4).applyMatrix4(e.g.matrixWorld);
        const pv = e.prev || (e.prev = wp.clone()), px0 = pv.x, py0 = pv.y, pz0 = pv.z, wx = wp.x, wy = wp.y, wz = wp.z; pv.copy(wp);
        const rate = (e.burning ? 170 : 70) * (afterTD ? 1.6 : 1), nn = Math.floor(rate * dt + Math.random());
        for (let i = 0; i < nn; i++) { const f = Math.random(); wp.set(lerp(px0, wx, f), lerp(py0, wy, f), lerp(pz0, wz, f)); smoke.emit(wp.x + rr(-0.3, 0.3), wp.y + rr(-0.2, 0.3), wp.z + rr(-0.3, 0.3), rr(-0.8, 0.8) - D.x * v * 0.04, rr(0.5, 2.2), rr(-0.8, 0.8) - D.z * v * 0.04,
          e.burning ? { ...POOF, s0: 3.2, s1: 16, life: rr(5, 8.5), a: 0.9 } : { life: 5, s0: 1.8, s1: 9.5, a: 0.5, drag: 0.2, grav: -1.2, c0: [0.16, 0.16, 0.17], c1: [0.3, 0.3, 0.31] }); }
        wp.set(wx, wy, wz);
        if (e.burning) {
          const nf = Math.floor(150 * dt * (afterTD ? 1.8 : 1) + Math.random());
          for (let i = 0; i < nf; i++) { const f = Math.random(); fire.emit(lerp(px0, wx, f) + rr(-0.35, 0.35), lerp(py0, wy, f) + rr(-0.35, 0.35), lerp(pz0, wz, f) + rr(-0.35, 0.35), -D.x * v * 0.5 + rr(-1.2, 1.2), rr(-0.3, 2.2), -D.z * v * 0.5 + rr(-1.2, 1.2), { life: rr(0.35, 0.7), s0: 2.2, s1: 0.4, a: 0.32, drag: 1.4, c0: [1.0, 0.5, 0.12], c1: [0.7, 0.07, 0.0] }); }
        }
      });
      S.lightFire.intensity = (afterTD ? 90 : 60) * (0.75 + 0.25 * Math.sin(t * 31) * Math.sin(t * 13));
    } else S.lightFire.intensity = 0;
    // ---- touching down: dust, sparks, panels flying off, the tail snapping away
    if (afterTD && v > 0.5 && !S.exploded) {
      const nd = Math.floor((260 * (v / S.V0) + 60) * dt + Math.random());
      for (let i = 0; i < nd; i++) {
        const sd = rr(-10, 10), lat = rr(-5, 5), gy = groundH(pos.x + D.x * sd + N.x * lat, pos.z + D.z * sd + N.z * lat);
        const side = Math.sign(lat) || 1;
        smoke.emit(pos.x + D.x * sd + N.x * lat, gy + 0.4, pos.z + D.z * sd + N.z * lat, N.x * side * rr(2, 9) - D.x * v * 0.12, rr(2, 8), N.z * side * rr(2, 9) - D.z * v * 0.12, { life: rr(2.2, 3.8), s0: 2.6, s1: 13, a: 0.36, drag: 0.7, grav: 1.2, c0: [0.15, 0.115, 0.075], c1: [0.2, 0.17, 0.13] });
      }
      // the furrow it ploughs: turned earth laid down behind the belly as it goes
      if (S.scar) { const n = Math.min(S.scar.n, Math.max(0, Math.floor((s - S.STD) / S.scar.step))); S.scar.mesh.geometry.setDrawRange(0, n * 6); }
      const ns = Math.floor(200 * (v / S.V0) * dt + Math.random());
      for (let i = 0; i < ns; i++) { const sd = rr(-8, 11), lat = rr(-3, 3); fire.emit(pos.x + D.x * sd + N.x * lat, y - 1.4, pos.z + D.z * sd + N.z * lat, -D.x * v * 0.2 + rr(-5, 5), rr(2, 9), -D.z * v * 0.2 + rr(-5, 5), { life: rr(0.3, 0.8), s0: 0.4, s1: 0.1, a: 0.9, drag: 0.3, grav: 9, c0: [1, 0.8, 0.4], c1: [1, 0.3, 0.05] }); }
      if (t > S.nextScr) { audio.scrape && audio.scrape(clamp(v / 60, 0.2, 1.3), 0); S.nextScr = t + 0.28; }
      if (!S.hit1) { S.hit1 = true; S.shake = 0.5; audio.thud && audio.thud(1.3); audio.crash && audio.crash(1.2); spawnDebris(10, pos.x, y - 1, pos.z, D.x * v * 0.6, D.z * v * 0.6, 8, 8); }
      if (false && !S.tailOff && uSl > 0.95) {      // the aircraft stays in one piece until the explosion (a tail lying apart showed through the fireball)
        S.tailOff = { v: new V3(D.x * v * 0.85 + rr(-2, 2), 5, D.z * v * 0.85 + rr(-2, 2)), w: new V3(rr(-0.8, 0.8), rr(-1.2, 1.2), rr(-2, 2)) }; scene.attach(plane.tail); S.shake = Math.max(S.shake, 0.55);
        audio.crash && audio.crash(1.4); spawnDebris(8, plane.tail.position.x, plane.tail.position.y, plane.tail.position.z, D.x * v * 0.7, D.z * v * 0.7, 6, 7);
      }
    }
    if (S.tailOff) {
      const tl = plane.tail, o = S.tailOff; tl.position.addScaledVector(o.v, dt); o.v.y -= 9.8 * dt; tl.rotation.x += o.w.x * dt; tl.rotation.y += o.w.y * dt; tl.rotation.z += o.w.z * dt;
      const gy = groundH(tl.position.x, tl.position.z) + 1.4;
      if (tl.position.y < gy) { tl.position.y = gy; o.v.y = Math.abs(o.v.y) * 0.25; o.v.x *= 0.9; o.v.z *= 0.9; o.w.multiplyScalar(0.8); if (Math.hypot(o.v.x, o.v.z) > 6) { for (let i = 0; i < 4; i++) smoke.emit(tl.position.x, gy, tl.position.z, rr(-3, 3), rr(1, 5), rr(-3, 3), { life: 2.6, s0: 2, s1: 9, a: 0.5, drag: 0.8, c0: [0.24, 0.19, 0.13] }); } }
    }
    // ---- the small fire flash as the fuel lines go, then the big explosion once it has stopped
    if (!S.small && afterTD && uSl > 1.8) { S.small = true; burst(fire, 40, pos.x, y + 1, pos.z, 12, { life: 0.9, s0: 4, s1: 9, a: 0.3, drag: 1.6, c0: [1, 0.55, 0.14], c1: [0.7, 0.1, 0.02] }, 2); S.shake = Math.max(S.shake, 0.4); audio.explosion && audio.explosion(0.5, 0); }
    if (!S.exploded && t >= S.T_EXP) {
      S.exploded = true; S.flash = 0.35; S.shake = 1.2; plane.root.visible = false; if (S.tail0) S.tail0 = 0;
      const ex = C.x, ez = C.z, ey = S.gC + 1;
      burst(fire, 110, ex, ey + 1, ez, 15, { life: 1.9, s0: 5, s1: 17, a: 0.16, drag: 1.0, grav: -3, c0: [1, 0.42, 0.08], c1: [0.45, 0.05, 0.0] }, 7);
      burst(smoke, 120, ex, ey + 3, ez, 9, { life: 5, s0: 7, s1: 24, a: 0.85, drag: 0.6, grav: -5, c0: [0.03, 0.025, 0.02], c1: [0.14, 0.13, 0.13] }, 11);
      burst(fire, 70, ex, ey + 1, ez, 34, { life: 0.9, s0: 1.2, s1: 0.3, a: 0.8, drag: 0.5, grav: 8, c0: [1, 0.8, 0.4], c1: [1, 0.3, 0.05] }, 14);
      burst(smoke, 200, ex, ey + 2, ez, 12, { life: 8, s0: 8, s1: 38, a: 0.95, drag: 0.35, grav: -3.5, c0: [0.04, 0.04, 0.045], c1: [0.24, 0.24, 0.25] }, 9);
      for (let i = 0; i < 90; i++) { const a = Math.random() * Math.PI * 2, sp = rr(24, 48); smoke.emit(ex + Math.cos(a) * 3, ey, ez + Math.sin(a) * 3, Math.cos(a) * sp, rr(0, 3), Math.sin(a) * sp, { life: rr(2, 3.6), s0: 5, s1: 24, a: 0.6, drag: 2.0, grav: 0, c0: [0.24, 0.19, 0.13], c1: [0.3, 0.26, 0.2] }); }
      spawnDebris(36, ex, ey, ez, 0, 0, 32, 30);
      audio.explosion && audio.explosion(1.5, 0); audio.thud && audio.thud(1.4); S.nextRoar = 1e9;
      if (S.wreck) { S.wreck.userData.hide = false; S.wreck.visible = true; }
      S.flames = standing(C, D, N); S.flames.set(0.03);
    }
    if (S.exploded) {
      const te = t - S.T_EXP, lvl = Math.max(S.shotC ? 0.42 : 0, 1 - te / 7);
      if (S.flames) S.flames.set(Math.min(1, 0.03 + te / 1.8));                         // they take hold as the fireball clears
      // the wing tanks go one after the other
      for (const [k, at, off] of [[1, 0.7, 9], [2, 1.5, -8]]) if (te > at && !(S.sec & k)) { S.sec |= k; const sx = C.x + N.x * off + D.x * rr(-4, 4), sz = C.z + N.z * off + D.z * rr(-4, 4); burst(fire, 70, sx, S.gC + 2, sz, 13, { life: 1.3, s0: 4, s1: 13, a: 0.34, drag: 1.2, c0: [1, 0.6, 0.18], c1: [0.7, 0.08, 0.0] }, 5); burst(smoke, 60, sx, S.gC + 3, sz, 8, { life: 7, s0: 6, s1: 26, a: 0.9, drag: 0.4, grav: -3, c0: [0.04, 0.04, 0.045], c1: [0.22, 0.22, 0.23] }, 7); spawnDebris(10, sx, S.gC + 1, sz, 0, 0, 20, 18); S.shake = Math.max(S.shake, 0.7); S.flash = Math.max(S.flash || 0, 0.4); audio.explosion && audio.explosion(0.9, off > 0 ? 0.5 : -0.5); }
      S.lightBoom.intensity = (240 * Math.pow(Math.max(0, 1 - te / 3.5), 1.5) + 60 * lvl) * (0.85 + 0.15 * Math.sin(te * 37));
      const seat = () => { const q = SEATS[(Math.random() * SEATS.length) | 0]; return [C.x + D.x * q[0] + N.x * q[1] + rr(-0.9, 0.9), C.z + D.z * q[0] + N.z * q[1] + rr(-0.9, 0.9)]; };
      const nf = Math.floor(((S.shotC ? 170 : 70) * lvl + 10) * dt + Math.random()), ns2 = Math.floor(40 * dt + Math.random());
      if (!S.shotC) for (let i = 0; i < nf; i++) { const fx = C.x + rr(-9, 9), fz = C.z + rr(-9, 9); fire.emit(fx, S.gC + rr(0.4, 2.5), fz, rr(-1, 1), rr(2, 6), rr(-1, 1), { life: rr(0.5, 1.2), s0: rr(2.4, 4.2), s1: 0.8, a: 0.16, drag: 0.4, c0: [1, 0.45, 0.1], c1: [0.6, 0.07, 0.0] }); }
      for (let i = 0; i < ns2; i++) { const [fx, fz] = S.shotC ? seat() : [C.x + rr(-8, 8), C.z + rr(-8, 8)]; smoke.emit(fx, S.gC + rr(2, 4), fz, rr(-0.6, 0.6) + 0.8, rr(5, 9), rr(-0.6, 0.6), { life: rr(7, 11), s0: S.shotC ? 2.6 : 4, s1: S.shotC ? 13 : 20, a: S.shotC ? 0.6 : 0.85, drag: 0.1, grav: -0.2, c0: [0.05, 0.05, 0.055], c1: [0.26, 0.26, 0.28] }); }
    }
    // ---- debris
    for (const d of S.debris) {
      if (d.rest) continue;
      d.m.position.addScaledVector(d.v, dt); d.v.y -= 9.8 * dt; d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
      const gy = groundH(d.m.position.x, d.m.position.z) + 0.15;
      if (d.m.position.y < gy) { d.m.position.y = gy; d.v.y = Math.abs(d.v.y) * 0.3; d.v.x *= 0.7; d.v.z *= 0.7; d.w.multiplyScalar(0.6); if (d.v.length() < 1.5) d.rest = true; }
    }
    smoke.update(dt); fire.update(dt);
    // ---- audio: a thundering engine that coughs; louder the closer it is
    const cam = t < S.T_CUT ? S.camA : S.camB, dist = Math.hypot(cam.x - pos.x, cam.z - pos.z, cam.y - y);
    if (t >= S.nextRoar && !S.exploded) {
      S.nextRoar = t + 0.32; const rel = new V3(pos.x - cam.x, 0, pos.z - cam.z).normalize(), rgt = new V3(Math.cos(S.camYaw || 0), 0, -Math.sin(S.camYaw || 0));
      audio.planeRoar && audio.planeRoar(clamp(1.7 - dist / 520, 0.12, 1.5) * (afterTD ? 0.5 : 1), clamp(rel.dot(rgt), -0.9, 0.9));
    }
    if (S.sputT.length && t > S.sputT[0]) { S.sputT.shift(); audio.sputter && audio.sputter(0); }
    // ---- camera: shot A (a long lens from the ground, following it in), cut, shot B (low, close, it slides past) and the explosion
    S.shake = Math.max(0, S.shake - dt * (S.exploded ? 0.5 : 1.1));
    // the cut is a quick dip to black: the ground around the second camera is streamed in behind it, so the picture never freezes
    if (t >= S.T_CUT - 0.3 && !S.dip) { S.dip = true; const f = $('fade'); if (f) { f.style.transition = 'opacity .22s'; f.classList.add('on'); } }
    if (t >= S.T_CUT && !S.cut) {
      S.cut = true; S.look.copy(S.camB).addScaledVector(D, -60); S.look.y = y;
      game.forceTerrain = 1; for (const f of game.fields) f.update(S.camB.x, S.camB.z, true);
      const f = $('fade'); if (f) setTimeout(() => { f.classList.remove('on'); setTimeout(() => { f.style.transition = ''; }, 400); }, 140);
    }
    const target = new V3(plane.root.position.x, plane.root.position.y + 1.2, plane.root.position.z);
    if (S.exploded) { target.set(C.x, S.gC + 9 + 4 * Math.min(1, (t - S.T_EXP) / 2), C.z); }
    S.look.lerp(target, 1 - Math.exp(-dt * (S.cut ? (S.exploded ? 2.2 : 9) : 5.5)));
    const camPos = S.cut ? S.camB : S.camA;
    if (S.cut && S.exploded) S.camB.y += 0.5 * dt;                // (it used to back away, and backed over a ridge that hid the fire)
    camPos.y = Math.max(camPos.y, groundH(camPos.x, camPos.z) + 1.5);
    const hand = S.shake, sx = (Math.random() - 0.5) * hand * 0.55, sy = (Math.random() - 0.5) * hand * 0.35;
    camera.position.set(camPos.x + sx, camPos.y + sy + (S.cut ? 0 : 0.03 * Math.sin(t * 1.7)), camPos.z + sx);
    camera.lookAt(S.look);
    S.camYaw = Math.atan2(-(S.look.x - camPos.x), -(S.look.z - camPos.z));
    camera.rotateZ((Math.random() - 0.5) * hand * 0.05 + 0.002 * Math.sin(t * 1.3));
    const fov = S.cut ? lerp(40, 62, sstep(S.T_CUT, S.T_TD + 1.4, t)) * (S.exploded ? 0.92 : 1) : lerp(34, 24, sstep(0, S.T_CUT, t));
    if (!S.shotC && Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    // ---- shot C: the wreck, a little later. From behind the break in the hull, moving slowly in on the hold and the men still in their seats
    if (t >= S.T_C - 0.3 && !S.dipC) { S.dipC = true; const f = $('fade'); if (f) { f.style.transition = 'opacity .25s'; f.classList.add('on'); } }
    if (t >= S.T_C && !S.shotC) {
      S.shotC = true; S.shake = 0; const W = (lx, lz, up) => { const q = new V3(C.x + D.x * lx + N.x * lz, 0, C.z + D.z * lx + N.z * lz); q.y = Math.max(S.gC + up, groundH(q.x, q.z) + 1.3); return q; };
      S.c0 = W(-23.5, 3.2, 2.5); S.c1 = W(-15.6, 0.8, 2.25); S.cL = W(3, 0, 2.0); S.lightBoom.obj.position.copy(W(-6, 0, 2.7));
      game.forceTerrain = 1; for (const f of game.fields) f.update(S.c0.x, S.c0.z, true);
      const f = $('fade'); if (f) setTimeout(() => { f.classList.remove('on'); setTimeout(() => { f.style.transition = ''; }, 500); }, 220);
    }
    if (S.shotC) {
      const u = sstep(0, 6.2, t - S.T_C); camera.position.lerpVectors(S.c0, S.c1, u); camera.position.y += 0.012 * Math.sin(t * 1.3); camera.lookAt(S.cL);
      const fc = lerp(42, 37, u); if (Math.abs(camera.fov - fc) > 0.05) { camera.fov = fc; camera.updateProjectionMatrix(); }
      S.lightBoom.intensity = 15 * (0.8 + 0.2 * Math.sin(t * 23) * Math.sin(t * 9.1));          // firelight reaching into the hold, no more
    }
    // the world streams around the camera, not around the (frozen) player
    player.pos.set(camera.position.x, camera.position.y, camera.position.z); player.vel && player.vel.set(0, 0, 0);
    // ---- flash, fade, end
    const fl = $('flash'); if (fl) { S.flash = Math.max(0, S.flash - dt * 2.4); fl.style.opacity = String(S.flash * 0.85); }
    if (t >= S.T_FADE && !S.fading) { S.fading = true; const f = $('fade'); if (f) { f.style.transition = ''; f.classList.add('on'); } }
    if (t >= S.T_END) finish();
  }

  function finish() {
    if (S && S.radio) { S.radio(); S.radio = null; }
    if (!S || S.finished) return; S.finished = true; if (S.scar) S.scar.mesh.geometry.setDrawRange(0, S.scar.n * 6);
    window.removeEventListener('keydown', S.skip, true); window.removeEventListener('mousedown', S.skip, true);
    const f = $('fade'); if (f) f.classList.add('on');
    const fl = $('flash'); if (fl) fl.style.opacity = '0';
    S.hint.remove();
    scene.remove(S.plane.root); if (S.tailOff) scene.remove(S.plane.tail);
    if (S.barrier) { for (const m of [S.barrier.wall, S.barrier.ring, S.barrier.ring2]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } S.barrier = null; }
    linger = { smoke: S.smoke, fire: S.fire, flames: S.flames || standing(S.C, S.D, S.N), t: 0, C: S.C, D: S.D, N: S.N }; out.linger = true;
    for (const d of S.debris) { scene.remove(d.m); d.m.geometry.dispose(); }
    S.dbMats.forEach((m) => m.dispose());
    pool.remove(S.lightFire); pool.remove(S.lightBoom);
    if (S.wreck) { S.wreck.userData.hide = false; S.wreck.visible = true; }
    document.body.classList.remove('cine'); { const b = $('bars'); b && b.classList.remove('on'); }
    player.cine = false; game.cine = false;
    const od = S.onDone; S = null; out.active = false;
    camera.fov = player.baseFov || 72; camera.updateProjectionMatrix();
    sky.setHours(8.15); sky.setWeather(0.12); sky.wxT = 240;
    if (od) od();
    setTimeout(() => { const ff = $('fade'); ff && ff.classList.remove('on'); }, 250);
  }
  /** Draw everything the film will show once, ahead of time (called while the loading screen is up): the aircraft, the wreck with
   *  its seats and bodies, the debris metals, the ground along the approach. The graphics card then has it all when the film runs. */
  out.prewarm = (site) => {
    try {
      if (!game.renderer || !site || out._warmed) return; out._warmed = true; const yaw = (site.yaw || 0) + yawFix, D = new V3(Math.cos(yaw), 0, Math.sin(yaw)), C = new V3(site.x, groundH(site.x, site.z), site.z);
      { const N = new V3(-D.z, 0, D.x), P = (q) => new V3(C.x + D.x * q, 0, C.z + D.z * q); spotsFor(site, new V3(site.x, groundH(site.x, site.z), site.z), D, N, P); }      // the film's camera spots, now rather than at Start
      { const c1 = new Cloud(scene, 4, false), c2 = new Cloud(scene, 4, true); out._warmClouds = [c1, c2]; }      // their shader is built in the views drawn below
      const p0 = camera.position.clone(), q0 = camera.quaternion.clone(), plane = buildPlane(); plane.root.position.set(C.x, C.y + 6, C.z); scene.add(plane.root);
      const mats = [new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.55, metalness: 0.4 }), new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.9 })], boxes = mats.map((m, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); b.position.set(C.x + i * 2, C.y + 3, C.z); scene.add(b); return b; });
      const wreck = (site.id && scene.getObjectByName(site.id)) || scene.getObjectByName('plane'), wv = wreck ? wreck.visible : false; if (wreck) wreck.visible = true;
      const _pb = game.post && game.post.bind();   // warmed for the buffer the game draws into (postfx.js)
      for (const [k, h, up] of [[-400, 170, 5], [-120, 60, 4], [-36, 34, 2], [0, 34, 12], [0, 4, 3]]) { camera.position.set(C.x + D.x * k - D.z * h, groundH(C.x + D.x * k - D.z * h, C.z + D.z * k + D.x * h) + up, C.z + D.z * k + D.x * h); camera.lookAt(C.x, C.y + 3, C.z); camera.updateMatrixWorld(); game.renderer.render(scene, camera); }
      for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2, ex = C.x - D.x * 17, ez = C.z - D.z * 17; camera.position.set(ex, groundH(ex, ez) + 1.7, ez); camera.lookAt(ex + Math.cos(an) * 30, groundH(ex, ez) + 2, ez + Math.sin(an) * 30); camera.updateMatrixWorld(); game.renderer.render(scene, camera); }
      if (_pb) game.post.unbind();
      if (out._warmClouds) { for (const c of out._warmClouds) { scene.remove(c.points); c.geo.dispose(); } out._warmClouds = null; }
      if (wreck) wreck.visible = wv; scene.remove(plane.root); out._plane = plane; for (const b of boxes) { scene.remove(b); b.geometry.dispose(); } camera.position.copy(p0); camera.quaternion.copy(q0); camera.updateMatrixWorld();
      // make the graphics card actually finish that work now (otherwise it lands on the first frame after the Enter button appears)
      try { const gl = game.renderer.getContext(); gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } catch (e2) { /* not essential */ }
    } catch (e) { /* warm-up only */ }
  };
  out.skip = finish; out.time = () => (S ? S.t : -1);
  return out;
}
