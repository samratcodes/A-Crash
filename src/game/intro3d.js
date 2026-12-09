// The opening of the story as real 3D scenes (airport at dawn, the cabin, the cockpit, the dive), rendered with the game's own
// aeroplane model. Each scene has one camera move per spoken line. Used by cutscenes.js; falls back to the drawn panels if WebGL fails.
import * as THREE from 'three';
import { buildPlane } from './plane_model.js';
import { makePost } from './postfx.js';
import { makeSeats } from './seat.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries as mergeG } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

// ---------------------------------------------------------------------------------------------------------------- people
// Two rigged human models (public/models/person_m.glb, person_f.glb; credits in public/models/README.txt), posed here by turning
// their bones: seated, asleep, standing. Clothes are re-coloured per person so a cabin is not forty copies of one man.
export const PEOPLE = ['male_adult_01', 'male_adult_05', 'business_male_02', 'pilot_male_01', 'pilot_male_02', 'female_adult_04', 'female_adult_01'];      // every face in the opening is a soldier's
const ASSETS = {}, LOADS = {};
export function loadPeople(names = PEOPLE) {
  const L = new GLTFLoader();
  return Promise.all(names.map((n) => LOADS[n] || (LOADS[n] = new Promise((res) => L.load('/models/people/' + n + '.glb', (g) => { ASSETS[n] = g; res(); }, undefined, () => res())))));
}
const _pq = new THREE.Quaternion(), _rq = new THREE.Quaternion(), _ax = new THREE.Vector3();
/** turn a bone about a WORLD axis (x right-of-screen for a figure facing +z, y up, z forward) by `ang` radians */
function turn(bone, x, y, z, ang) { if (!bone) return; bone.parent.updateWorldMatrix(true, false); bone.parent.getWorldQuaternion(_pq); _rq.setFromAxisAngle(_ax.set(x, y, z).normalize(), ang); bone.quaternion.premultiply(_pq).premultiply(_rq).premultiply(_pq.invert()); bone.updateMatrixWorld(true); }
const BONE = { Pelvis: 'Hips', Spine: 'Spine', Spine1: 'Spine1', Spine2: 'Spine2', Neck: 'Neck', Head: 'Head', L_UpperArm: 'LeftArm', R_UpperArm: 'RightArm', L_Forearm: 'LeftForeArm', R_Forearm: 'RightForeArm', L_Hand: 'LeftHand', R_Hand: 'RightHand', L_Thigh: 'LeftUpLeg', R_Thigh: 'RightUpLeg', L_Calf: 'LeftLeg', R_Calf: 'RightLeg', L_Foot: 'LeftFoot', R_Foot: 'RightFoot', LEyeBlinkTop: 'LLid', REyeBlinkTop: 'RLid', MJaw: 'Jaw' };
function person(name, o = {}) {
  const src = ASSETS[name]; if (!src) return null;
  const root = skClone(src.scene), B = {};
  root.traverse((n) => {
    if (n.isBone || /^Bip01/.test(n.name)) { const k = BONE[n.name.replace(/^Bip01_?/, '')]; if (k) B[k] = n; }
    if (n.isMesh) { n.frustumCulled = false; if (n.material.normalScale) n.material.normalScale.set(0.6, 0.6);
      if (o.soldier && /_body$/i.test(n.material.name)) { n.material = n.material.clone(); n.material.map = soldierMap((/^f\d/i.test(n.material.name) ? 'f' : '') + o.soldier); n.material.needsUpdate = true; }      // in uniform
      if (o.helmet && /opacity/i.test(n.material.name)) n.visible = false;                                                                                            // hair under the helmet
      if (o.burnt) { n.material = n.material.clone(); n.material.color.setHex(/opacity/i.test(n.material.name) ? 0x0c0a09 : 0x231a14); n.material.roughness = 1; n.material.emissive = new THREE.Color(0x000000); } }
  });
  const g = new THREE.Group(); g.add(root); g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), k = (o.height || (/female/.test(name) ? 1.68 : 1.8)) / Math.max(0.01, box.max.y - box.min.y); root.scale.multiplyScalar(k); root.position.y = -box.min.y * k; root.position.x = -(box.min.x + box.max.x) / 2 * k; root.position.z = -(box.min.z + box.max.z) / 2 * k; g.updateMatrixWorld(true);
  g.userData.B = B; g.userData.arm = o.arm == null ? 0.55 : o.arm;
  if (o.helmet || o.pack) kit(g, o);
  if (o.pose) pose(g, o.pose, o);
  return g;
}
// ---- the soldiers: a camouflage uniform painted over the people models' shared UV layouts (soldier_a/b for the men, soldier_fa/fb for the women), and a helmet, pack and slung rifle hung
// on their bones in the rest pose, so they move with every pose and every step
const SOLDIER = {};
export function soldierMap(k) {
  if (!SOLDIER[k]) { const t = new THREE.TextureLoader().load('/models/people/soldier_' + k + '.jpg'); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; SOLDIER[k] = t; }
  return SOLDIER[k];
}
let KITG = null;
function kitGeo() {
  if (KITG) return KITG;
  const dome = new THREE.SphereGeometry(0.152, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.53); dome.scale(1, 0.84, 1.1);
  const rim = new THREE.TorusGeometry(0.152, 0.011, 5, 26); rim.rotateX(Math.PI / 2); rim.scale(1, 1, 1.1); rim.translate(0, -0.012, 0);
  const strap = new THREE.TorusGeometry(0.11, 0.006, 4, 12, Math.PI); strap.rotateZ(Math.PI); strap.scale(1, 1.5, 1); strap.translate(0, -0.02, 0.01);
  const pack = new THREE.BoxGeometry(0.34, 0.44, 0.2), roll = new THREE.CylinderGeometry(0.07, 0.07, 0.38, 10); roll.rotateZ(Math.PI / 2); roll.translate(0, 0.27, 0);
  const pouch = new THREE.BoxGeometry(0.24, 0.16, 0.08); pouch.translate(0, -0.12, 0.13);
  // a rifle: stock, receiver, magazine, barrel, all in one, long axis along y
  const rf = [new THREE.BoxGeometry(0.045, 0.24, 0.07).translate(0, -0.36, 0), new THREE.BoxGeometry(0.05, 0.36, 0.08).translate(0, -0.06, 0), new THREE.BoxGeometry(0.035, 0.12, 0.05).translate(0, -0.06, 0.07),
    new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6).translate(0, 0.29, 0), new THREE.BoxGeometry(0.04, 0.18, 0.06).translate(0, 0.17, 0)];
  KITG = { helmet: mergeGeo([dome, rim]), strap, pack: mergeGeo([pack, roll, pouch]), rifle: mergeGeo(rf) };
  return KITG;
}
const KITM = { burnt: new THREE.MeshStandardMaterial({ color: 0x1c1a17, roughness: 1 }), helmet: new THREE.MeshStandardMaterial({ color: 0x4b5236, roughness: 0.85, metalness: 0.05 }), strap: new THREE.MeshStandardMaterial({ color: 0x2a2a22, roughness: 0.9 }), pack: new THREE.MeshStandardMaterial({ color: 0x565a3e, roughness: 0.95 }), rifle: new THREE.MeshStandardMaterial({ color: 0x1c1d1e, roughness: 0.5, metalness: 0.6 }) };
/** hang `obj` on `bone` so that, in the pose the figure has now, it sits at the bone's world position + `off` (metres, the figure's own frame) */
function hang(g, bone, obj, off, rx = 0, rz = 0) {
  if (!bone) return; g.updateMatrixWorld(true);
  const bp = new THREE.Vector3(), bq = new THREE.Quaternion(), bs = new THREE.Vector3(); bone.matrixWorld.decompose(bp, bq, bs);
  const gq = g.getWorldQuaternion(new THREE.Quaternion()), want = gq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)));
  const wp = bp.clone().add(off.clone().applyQuaternion(gq));
  bone.add(obj); obj.position.copy(bone.worldToLocal(wp)); obj.quaternion.copy(bq.clone().invert().multiply(want)); obj.scale.set(1 / bs.x, 1 / bs.y, 1 / bs.z);
}
function kit(g, o) {
  const B = g.userData.B, G = kitGeo(), V = THREE.Vector3;
  if (o.helmet) { const h = new THREE.Mesh(G.helmet, o.burnt ? KITM.burnt : KITM.helmet); h.castShadow = true; hang(g, B.Head, h, new V(0, 0.112, -0.004)); hang(g, B.Head, new THREE.Mesh(G.strap, KITM.strap), new V(0, 0.07, 0.01)); }
  if (o.pack) { const p = new THREE.Mesh(G.pack, KITM.pack); p.castShadow = true; hang(g, B.Spine2 || B.Spine1, p, new V(0, -0.1, -0.22));
    const r = new THREE.Mesh(G.rifle, KITM.rifle); hang(g, B.Spine2 || B.Spine1, r, new V(0.02, -0.06, -0.35), 0, 0.72); }
  if (o.rifleHand) { const r = new THREE.Mesh(G.rifle, KITM.rifle); hang(g, B.RightHand, r, new V(-0.02, -0.02, 0.1), Math.PI / 2 - 0.25, 0); }
}
function pose(g, kind, o = {}) {
  const B = g.userData.B, A = g.userData.arm; g.updateMatrixWorld(true);
  // arms down from the T-pose, elbows a little bent
  turn(B.LeftArm, 0, 0, 1, -A); turn(B.RightArm, 0, 0, 1, A);
  if (kind === 'sit' || kind === 'sleep') {
    turn(B.LeftUpLeg, 1, 0, 0, -1.5); turn(B.RightUpLeg, 1, 0, 0, -1.5); turn(B.LeftLeg, 1, 0, 0, 1.45); turn(B.RightLeg, 1, 0, 0, 1.45);
    turn(B.LeftArm, 0, 0, 1, -0.15); turn(B.RightArm, 0, 0, 1, 0.15); turn(B.LeftArm, 1, 0, 0, -0.12); turn(B.RightArm, 1, 0, 0, -0.12); turn(B.LeftForeArm, 1, 0, 0, -0.7); turn(B.RightForeArm, 1, 0, 0, -0.7); turn(B.LeftForeArm, 0, 1, 0, -0.35); turn(B.RightForeArm, 0, 1, 0, 0.35);
    turn(B.Spine, 1, 0, 0, -0.1);
    if (kind === 'sleep') { turn(B.Neck, 1, 0, 0, o.nod == null ? 0.35 : o.nod); turn(B.Head, 0, 0, 1, o.loll == null ? 0.4 : o.loll); turn(B.Head, 1, 0, 0, 0.2); }
    else { turn(B.Head, 0, 1, 0, o.look || 0); }
    g.children[0].position.y -= 0.4; g.children[0].position.z -= 0.06;      // hips down onto the cushion
  } else if (kind === 'serve') { turn(B.LeftForeArm, 1, 0, 0, -1.3); turn(B.RightForeArm, 1, 0, 0, -1.3); turn(B.Head, 1, 0, 0, 0.12); }
  else if (kind === 'walk') { turn(B.LeftUpLeg, 1, 0, 0, -0.45); turn(B.RightUpLeg, 1, 0, 0, 0.35); turn(B.RightLeg, 1, 0, 0, 0.5); turn(B.LeftArm, 1, 0, 0, 0.4); turn(B.RightArm, 1, 0, 0, -0.4); turn(B.LeftForeArm, 1, 0, 0, -0.4); turn(B.RightForeArm, 1, 0, 0, -0.6); }
}
// somebody walking a beat: back and forth between two points, legs and arms swinging in step
function walker(name, x0, z0, x1, z1, speed = 1.3, phase = 0) {
  const g = person(name, {}); if (!g) return null; const B = g.userData.B, A = g.userData.arm; g.updateMatrixWorld(true);
  turn(B.LeftArm, 0, 0, 1, -A); turn(B.RightArm, 0, 0, 1, A);
  const base = {}; for (const k in B) base[k] = B[k].quaternion.clone();
  const len = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / len, uz = (z1 - z0) / len, period = 2 * len / speed;
  g.userData.walk = (t) => {
    const u = ((t + phase) % period + period) % period, fwd = u < period / 2, d = fwd ? u * speed : (period - u) * speed, dir = fwd ? 1 : -1;
    g.position.set(x0 + ux * d, 0, z0 + uz * d); const ry = Math.atan2(ux * dir, uz * dir); g.rotation.y = ry; g.updateMatrixWorld(true);
    for (const k in base) B[k].quaternion.copy(base[k]);
    const ph = (t + phase) * speed * 3.3, s = Math.sin(ph), c = Math.cos(ph), lx = Math.cos(ry), lz = -Math.sin(ry);
    turn(B.LeftUpLeg, lx, 0, lz, -s * 0.5); turn(B.RightUpLeg, lx, 0, lz, s * 0.5); turn(B.LeftLeg, lx, 0, lz, Math.max(0, c) * 0.7); turn(B.RightLeg, lx, 0, lz, Math.max(0, -c) * 0.7);
    turn(B.LeftArm, lx, 0, lz, s * 0.4); turn(B.RightArm, lx, 0, lz, -s * 0.4); turn(B.LeftForeArm, lx, 0, lz, -0.3); turn(B.RightForeArm, lx, 0, lz, -0.3);
    g.children[0].position.y += 0;
  };
  return g;
}
// a line-up for checking the models and poses:  /intro?s=cast
function cast() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 2, 0.1, 100); scene.background = new THREE.Color(0x9fb4c8);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2.6)); const d = new THREE.DirectionalLight(0xffffff, 2.5); d.position.set(1, 2, 3); scene.add(d);
  scene.add(box(12, 0.05, 4, M(0x8a8f96), 0, -0.025, 0));
  const PO = [null, 'stand', 'sit', 'sleep', 'serve', 'walk', 'sit', 'sleep'];
  PEOPLE.forEach((n, i) => { const o = { pose: PO[i] }, p = person(n, o); if (!p) return; const sit = o.pose === 'sit' || o.pose === 'sleep'; p.position.set((i - 3.5) * 1.15, 0, 0); scene.add(p); if (sit) scene.add(makeSeats([{ x: p.position.x, z: 0 }], { worn: i > 5 })); });
  scene.add(makeSeats([{ x: -5.2, z: 0.6, ry: 0.7 }, { x: 5.2, z: 0.6, ry: -2.4 }]));
  return { scene, cam, update(t, line) { const a = line * 0.9; cam.position.set(Math.sin(a) * 9, 1.5, Math.cos(a) * 9); cam.lookAt(0, 0.95, 0); } };
}


const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, sat = (x) => Math.max(0, Math.min(1, x)), ease = (t) => { t = sat(t); return t * t * (3 - 2 * t); };
let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
const M = (c, r = 0.9, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); return b; };
const glowTex = () => tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const puffTex = () => tex(128, 128, (g) => { for (let i = 0; i < 14; i++) { const x = 44 + R() * 40, y = 48 + R() * 32, r0 = 14 + R() * 20, r = g.createRadialGradient(x, y, 0, x, y, r0); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); } });
// The light of the island at the hour the game starts: violet-blue overhead, rose in the middle sky, peach on the horizon, a low warm sun.
const SKY = { top: 0x47508a, mid: 0xd9a3a6, bot: 0xf8cfa6, sun: 0xffcf9a, fog: 0xdcb6ae, hemiSky: 0xcfc0de, hemiGround: 0x6d5c4a };
/** ground height around the airfield: dead flat on and near the pavement, rising into hills further out */
function hillY(x, z) { const d = Math.max(0, Math.max(Math.abs(x) - 560, Math.abs(z) - 1900, Math.hypot(x, z) - 1500)); const k = Math.min(1, d / 1400); return k * k * (130 + 90 * Math.sin(x * 0.0021 + 1.3) * Math.cos(z * 0.0017) + 50 * Math.sin(x * 0.006 + z * 0.004)); }
const mergeGeo = (a) => mergeG(a.map((g) => (g.index ? g.toNonIndexed() : g)));
let RND = null; const ENVS = {};
/** reflections of the sky on paint and glass: an environment map made from the same sky dome the scene shows */
function skyEnv(top, mid, bot) { return null; }      // (sky reflections dropped: generating them stalled weaker graphics cards for seconds)
function skyEnvOld(top, mid, bot) { const k = [top, mid, bot].join(); if (!RND) return null; if (!ENVS[k]) { const sc = new THREE.Scene(); sc.add(skyDome(top, mid, bot)); const g = new THREE.Mesh(new THREE.CircleGeometry(5900, 24), new THREE.MeshBasicMaterial({ color: 0x6f716c })); g.rotation.x = -Math.PI / 2; g.position.y = -30; sc.add(g); const pm = new THREE.PMREMGenerator(RND); ENVS[k] = pm.fromScene(sc, 0, 10, 12000).texture; pm.dispose(); } return ENVS[k]; }
const shade = (o, cast = true, recv = true) => { o.traverse((n) => { if (n.isMesh) { n.castShadow = cast; n.receiveShadow = recv; } }); return o; };
const rbox = (w, h, d, r, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(x, y, z); return m; };
function wheel(r, w, x, y, z) { const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), M(0x121212, 0.95)); t.rotation.x = Math.PI / 2; const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w * 1.05, 10), M(0xb9bcc0, 0.4, 0.7)); hub.rotation.x = Math.PI / 2; g.add(t, hub); g.position.set(x, y, z); return g; }
/** a suitcase lying or standing: shell with ribs, handle, wheels */
function suitcase(c, w = 0.5, h = 0.78, d = 0.3) { const g = new THREE.Group(), m = M(c, 0.45, 0.2); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const wh = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M(0x111111, 0.8)); wh.position.set(sx * (w / 2 - 0.05), 0.0, sz * (d / 2 - 0.04)); g.add(wh); } g.add(box(0.016, 0.3, 0.016, M(0xb9bcc0, 0.3, 0.8), -0.09, h + 0.15, -d / 2 + 0.03), box(0.016, 0.3, 0.016, M(0xb9bcc0, 0.3, 0.8), 0.09, h + 0.15, -d / 2 + 0.03), box(0.22, 0.03, 0.035, M(0x1a1a1a, 0.5), 0, h + 0.3, -d / 2 + 0.03)); g.add(rbox(w, h, d, 0.05, m, 0, h / 2, 0)); for (const k of [-0.25, 0, 0.25]) g.add(box(w * 1.01, 0.012, d * 1.02, M(0x111111, 0.6), 0, h / 2 + k * h, 0)); g.add(box(0.2, 0.03, 0.03, M(0x1a1a1a, 0.5), 0, h + 0.03, 0), box(0.02, 0.05, 0.02, M(0x1a1a1a, 0.5), -0.09, h + 0.01, 0), box(0.02, 0.05, 0.02, M(0x1a1a1a, 0.5), 0.09, h + 0.01, 0)); return g; }
const BAGS = [0x7a1f1f, 0x1f2f4f, 0x252525, 0x3f5f3a, 0x6a4a2a, 0x555b66, 0xb08a2a, 0x2a4f5f];
/** an airport baggage cart: bed on four wheels, end rails, canopy, bags stacked on it */
function bagCart() {
  const g = new THREE.Group(), fr = M(0x8f959c, 0.5, 0.5);
  g.add(box(3.0, 0.1, 1.7, fr, 0, 0.55, 0), box(0.06, 0.9, 1.7, fr, -1.48, 1.0, 0), box(0.06, 0.9, 1.7, fr, 1.48, 1.0, 0), box(3.0, 0.05, 0.05, fr, 0, 1.42, -0.83), box(3.0, 0.05, 0.05, fr, 0, 1.0, -0.83), box(0.6, 0.05, 0.05, fr, -1.8, 0.5, 0));
  for (const [x, z] of [[-1.1, -0.8], [-1.1, 0.8], [1.1, -0.8], [1.1, 0.8]]) g.add(wheel(0.22, 0.14, x, 0.22, z));
  let i = 0; for (const z of [-0.5, 0.05, 0.6]) for (let x = -1.15; x <= 1.2; x += 0.58) { const big = R() < 0.6, b = suitcase(BAGS[(i++ * 3 + (R() * 3 | 0)) % BAGS.length], big ? 0.52 : 0.42, big ? 0.82 : 0.62, big ? 0.32 : 0.26); b.position.set(x + (R() - 0.5) * 0.05, 0.6, z); b.rotation.y = Math.PI / 2 + (R() - 0.5) * 0.2; g.add(b); if (R() < 0.3) { const t2 = suitcase(BAGS[i % BAGS.length], 0.42, 0.56, 0.24); t2.rotation.set(Math.PI / 2, 0, R() * 0.4); t2.position.set(x, 0.6 + (big ? 0.84 : 0.64), z + 0.28); g.add(t2); } }
  return g;
}
function tug() {
  const g = new THREE.Group(), y = M(0xf0b81e, 0.5, 0.2);
  g.add(rbox(2.6, 0.7, 1.5, 0.12, y, 0, 0.7, 0), rbox(1.0, 0.75, 1.4, 0.1, y, -0.6, 1.4, 0), box(0.9, 0.5, 1.42, M(0x10161c, 0.1, 0.8), -0.6, 1.45, 0), box(1.1, 0.06, 1.5, M(0x222222, 0.6), -0.6, 1.8, 0), box(0.3, 0.3, 1.2, M(0x222222, 0.8), 1.35, 0.55, 0));
  for (const [x, z] of [[-0.8, -0.75], [-0.8, 0.75], [0.8, -0.75], [0.8, 0.75]]) g.add(wheel(0.32, 0.22, x, 0.32, z));
  g.add(sprite(glowTex(), 0xffa020, 0.7, -0.6, 1.95, 0, 0.9)); return g;
}
function skyDome(top, mid, bot) {
  return new THREE.Mesh(new THREE.SphereGeometry(6000, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(bot) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 a, b, c; varying float h; void main(){ float t = clamp(h, 0.0, 1.0); vec3 col = mix(c, b, smoothstep(0.0, 0.16, t)); col = mix(col, a, smoothstep(0.1, 0.7, t)); gl_FragColor = vec4(col, 1.0);\n#include <colorspace_fragment>\n}' }));
}
const sprite = (map, color, size, x, y, z, opacity = 1, add = true) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !add })); s.scale.set(size, size, 1); s.position.set(x, y, z); return s; };
const clouds = (scene, puff, n, col, yMin, yMax, spread, size, op) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const s = sprite(puff, col, size * (0.6 + R()), (R() - 0.5) * spread, lerp(yMin, yMax, R()), (R() - 0.5) * spread, op * (0.5 + 0.5 * R()), false); s.scale.y *= 0.45; g.add(s); } scene.add(g); return g; };
// landing gear for the parked / rolling aeroplane (the flying model has none)
function addGear(plane) {
  const g = new THREE.Group(), strut = M(0x8d928c, 0.45, 0.6), tyre = M(0x151515, 0.95);
  for (const s2 of [-1, 1]) for (const z of [0.4, -1.9]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.34, 18), tyre); w.rotation.z = Math.PI / 2; w.position.set(s2 * 1.95, -GEAR_Y + 0.58, z); g.add(w); }   // tandem mains in the pods
  { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.9, 8), strut); s.position.set(0, -2.15, 10.4); g.add(s); for (const dx of [-0.2, 0.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.22, 16), tyre); w.rotation.z = Math.PI / 2; w.position.set(dx, -GEAR_Y + 0.4, 10.4); g.add(w); } }
  plane.root.add(g); return g;
}
const GEAR_Y = 2.85;      // model origin above the tarmac when the transport stands on its wheels (cargo floor about a metre up)

// ---- army vehicles and stores for the air base
function armyTruck(col = 0x4a5135) {
  const g = new THREE.Group(), m = M(col, 0.85, 0.15), dark = M(0x1c1e1a, 0.9), canvasM = M(0x5d6046, 1);
  g.add(rbox(2.2, 1.7, 2.35, 0.12, m, 2.9, 1.75, 0), box(0.06, 0.75, 2.1, M(0x18202a, 0.15, 0.7), 4.02, 2.15, 0), box(0.5, 0.9, 2.3, dark, 4.15, 1.0, 0), box(5.2, 0.3, 2.4, dark, -0.4, 0.95, 0));
  g.add(box(4.9, 0.9, 2.45, m, -0.8, 1.55, 0), rbox(4.9, 1.6, 2.5, 0.4, canvasM, -0.8, 2.6, 0));
  for (const [x, z] of [[2.8, -1.12], [2.8, 1.12], [-1.3, -1.12], [-1.3, 1.12], [-2.5, -1.12], [-2.5, 1.12]]) g.add(wheel(0.55, 0.36, x, 0.55, z));
  return shade(g);
}
function armyJeep(col = 0x4f563a) {
  const g = new THREE.Group(), m = M(col, 0.85, 0.15);
  g.add(rbox(3.4, 0.8, 1.7, 0.1, m, 0, 0.95, 0), box(0.06, 0.55, 1.5, M(0x18202a, 0.15, 0.7), 0.35, 1.62, 0), box(0.8, 0.5, 1.5, M(0x2a2c24, 0.9), -0.6, 1.55, 0));
  for (const [x, z] of [[1.15, -0.85], [1.15, 0.85], [-1.15, -0.85], [-1.15, 0.85]]) g.add(wheel(0.4, 0.28, x, 0.4, z));
  return shade(g);
}
function cratePallet(n = 6) {
  const g = new THREE.Group(), cm = [M(0x55603a, 0.9), M(0x4a5233, 0.9), M(0x6b5a3a, 0.9)];
  g.add(box(2.2, 0.16, 1.6, M(0x7a6243, 0.95), 0, 0.08, 0));
  for (let i = 0; i < n; i++) { const w = 0.7 + R() * 0.3, h = 0.45 + R() * 0.25, x = -0.6 + (i % 3) * 0.62, z = -0.38 + ((i / 3) | 0) * 0.76; g.add(box(w * 0.9, h, 0.7, cm[i % 3], x, 0.16 + h / 2 + (i >= 6 ? 0.7 : 0), z)); }
  g.add(box(2.24, 0.03, 0.03, M(0x1a1a14, 0.9), 0, 0.8, 0.82), box(2.24, 0.03, 0.03, M(0x1a1a14, 0.9), 0, 0.8, -0.82));       // the straps
  return shade(g);
}
// a soldier filing aboard: along [x, y, z] points at `speed`, legs and arms in step, gone from view once he is in the dark of the hold.
// d0 = how far along the path he is at t = 0; o.soldier picks the uniform, o.loop restarts him at the start
function boarder(name, path, speed, d0, o = {}) {
  const g = person(name, { soldier: o.soldier || 'a', helmet: true, pack: true }); if (!g) return null; const B = g.userData.B, A = g.userData.arm; g.updateMatrixWorld(true);
  turn(B.LeftArm, 0, 0, 1, -A); turn(B.RightArm, 0, 0, 1, A);
  const base = {}; for (const k in B) base[k] = B[k].quaternion.clone();
  const seg = []; let L = 0; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-3; seg.push({ a, b, l, L0: L }); L += l; }
  const at = (d) => { const s = seg.find((q) => d <= q.L0 + q.l) || seg[seg.length - 1], u = Math.max(0, Math.min(1, (d - s.L0) / s.l)); return { x: s.a[0] + (s.b[0] - s.a[0]) * u, y: s.a[1] + (s.b[1] - s.a[1]) * u, z: s.a[2] + (s.b[2] - s.a[2]) * u, ry: Math.atan2(s.b[0] - s.a[0], s.b[2] - s.a[2]) }; };
  g.userData.len = L; g.userData.at = at;
  g.userData.walk = (t) => { let d = d0 + t * speed; if (o.loop) d = ((d % L) + L) % L; g.userData.walkD(d); };
  g.userData.walkD = (d) => {
    d = Math.max(0, Math.min(L, d)); const p = at(d); g.visible = d < L - 0.2; g.position.set(p.x, p.y, p.z); g.rotation.y = p.ry; g.updateMatrixWorld(true); g.userData.d = d;
    for (const k in base) B[k].quaternion.copy(base[k]);
    const ph = d * 2.3, s = Math.sin(ph), c = Math.cos(ph), lx = Math.cos(p.ry), lz = -Math.sin(p.ry);
    turn(B.LeftUpLeg, lx, 0, lz, -s * 0.5); turn(B.RightUpLeg, lx, 0, lz, s * 0.5); turn(B.LeftLeg, lx, 0, lz, Math.max(0, c) * 0.7); turn(B.RightLeg, lx, 0, lz, Math.max(0, -c) * 0.7);
    turn(B.LeftArm, lx, 0, lz, s * 0.35); turn(B.RightArm, lx, 0, lz, -s * 0.35); turn(B.LeftForeArm, lx, 0, lz, -0.35); turn(B.RightForeArm, lx, 0, lz, -0.35);
  };
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return g;
}

// ---------------------------------------------------------------------------------------------------------------- airport
function airport() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 2, 0.5, 9000), glow = glowTex();
  scene.fog = new THREE.FogExp2(SKY.fog, 0.00028);
  const dome = skyDome(SKY.top, SKY.mid, SKY.bot); scene.add(dome); clouds(scene, puffTex(), 46, 0xffd9c8, 900, 1700, 9000, 1500, 0.7);
  const sunDir = new THREE.Vector3(-0.7, 0.24, -0.66).normalize(); scene.environment = skyEnv(SKY.top, SKY.mid, SKY.bot); scene.environmentIntensity = 0.6;
  const sun = new THREE.DirectionalLight(SKY.sun, 4.8); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); { const c = sun.shadow.camera; c.left = -70; c.right = 70; c.top = 70; c.bottom = -70; c.near = 10; c.far = 600; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; }
  scene.add(new THREE.HemisphereLight(SKY.hemiSky, SKY.hemiGround, 2.1));
  const fill = new THREE.DirectionalLight(0xffd9b8, 1.6); fill.position.set(0.5, 0.5, 0.8); scene.add(fill);      // dawn sky bouncing back onto the near side
  scene.add(sprite(glow, 0xfff0d0, 760, sunDir.x * 5000, sunDir.y * 5000, sunDir.z * 5000, 1), sprite(glow, 0xffc890, 3400, sunDir.x * 5000, sunDir.y * 5000 - 60, sunDir.z * 5000, 0.35));
  // ground, apron, runway
  // meadow like the island's: golden-green, mottled, mown stripes beside the pavement
  const gtx = tex(512, 512, (g, w, h) => { g.fillStyle = '#6a7038'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * h, r = 30 + R() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${R() < 0.5 ? '70,92,40' : '150,136,62'},0.5)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) g.fillRect(x - r + ox, y - r + oy, r * 2, r * 2); } for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '200,184,96' : '40,58,26'},${0.12 + R() * 0.2})`; g.fillRect(R() * w, R() * h, 1, 2 + R() * 4); } }, [70, 70]);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), M(0xffffff, 1, 0, { map: gtx })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.05; grass.receiveShadow = true; scene.add(grass);
  const asph = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#8c8e90'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,250,240' : '30,30,34'},${0.03 + R() * 0.07})`; g.fillRect(i * 128, j * 128, 128, 128); }                    // slabs poured on different days
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + R() * 0.06})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
    g.strokeStyle = 'rgba(20,20,22,.55)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }     // joints, tarred
    g.strokeStyle = 'rgba(15,15,16,.5)'; g.lineWidth = 1.2; for (let i = 0; i < 7; i++) { let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }   // sealed cracks
  }, [16, 12]);
  // large stains and tyre tracks laid over the slabs so the apron never repeats
  const stain = tex(1024, 1024, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, r = 12 + R() * 70, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${R() < 0.7 ? '18,17,16' : '225,222,214'},${0.12 + R() * 0.3})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } g.strokeStyle = 'rgba(12,12,12,.2)'; for (let i = 0; i < 46; i++) { g.lineWidth = 2 + R() * 3; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.bezierCurveTo(x + (R() - 0.5) * 400, y + (R() - 0.5) * 200, x + (R() - 0.5) * 400, y + (R() - 0.5) * 300, x + (R() - 0.5) * 700, y + (R() - 0.5) * 400); g.stroke(); } });
  { const sm = new THREE.Mesh(new THREE.PlaneGeometry(520, 380), new THREE.MeshBasicMaterial({ map: stain, transparent: true, depthWrite: false, opacity: 0.9 })); sm.rotation.x = -Math.PI / 2; sm.position.set(40, 0.02, 0); scene.add(sm); }
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(520, 380), M(0xffffff, 0.86, 0, { map: asph })); apron.rotation.x = -Math.PI / 2; apron.position.set(40, 0, 0); apron.receiveShadow = true; scene.add(apron);
  const rw = tex(256, 2048, (g, w, h) => { g.scale(1, 0.5); h *= 2;
    g.fillStyle = '#34373b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.02 + R() * 0.05})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 2 + R() * 6); }
    for (let y = 0; y < h; y += 96) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y, w, 1.5); }                                   // slab joints
    const rub = (y0, y1) => { for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(8,8,8,${0.05 + R() * 0.1})`; const x = w / 2 + (R() < 0.5 ? -1 : 1) * (18 + R() * 30); g.fillRect(x, y0 + R() * (y1 - y0), 3 + R() * 5, 60 + R() * 220); } }; rub(120, 900); rub(h - 900, h - 120);
    g.fillStyle = '#ecebe4'; g.fillRect(8, 0, 4, h); g.fillRect(w - 12, 0, 4, h);                                                     // edge lines
    for (let y = 330; y < h - 330; y += 170) g.fillRect(w / 2 - 2, y, 4, 100);                                                        // centre line
    for (const y0 of [24, h - 24 - 100]) for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) g.fillRect(w / 2 + sd * (14 + k * 16) - 5, y0, 10, 100);   // threshold bars
    for (const y0 of [420, 640, 860]) for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { g.fillRect(w / 2 + sd * (40 + k * 12) - 4, y0, 8, 70); g.fillRect(w / 2 + sd * (40 + k * 12) - 4, h - y0 - 70, 8, 70); }   // touchdown zone
    g.fillRect(w / 2 - 78, 1100, 22, 150); g.fillRect(w / 2 + 56, 1100, 22, 150); g.fillRect(w / 2 - 78, h - 1250, 22, 150); g.fillRect(w / 2 + 56, h - 1250, 22, 150);   // aiming points
    g.font = '700 110px Arial'; g.textAlign = 'center'; g.fillText('27', w / 2, 290); g.save(); g.translate(w / 2, h - 290); g.rotate(Math.PI); g.fillText('09', 0, 0); g.restore();
  });
  const runway = new THREE.Mesh(new THREE.PlaneGeometry(60, 3000), M(0xffffff, 0.8, 0, { map: rw })); runway.receiveShadow = true; { const sh = new THREE.Mesh(new THREE.PlaneGeometry(84, 3040), M(0x4b4e52, 0.95)); sh.rotation.x = -Math.PI / 2; sh.position.set(-190, 0.01, 0); scene.add(sh); } runway.rotation.x = -Math.PI / 2; runway.position.set(-190, 0.02, 0); scene.add(runway);
  const taxi = new THREE.Mesh(new THREE.PlaneGeometry(26, 700), M(0x2c2e31, 0.9)); taxi.rotation.x = -Math.PI / 2; taxi.rotation.z = Math.PI / 2; taxi.position.set(-190 + 170, 0.015, 150); scene.add(taxi);
  // runway and taxiway lights
  const lamps = []; for (let z = -1500; z <= 1500; z += 60) for (const sx of [-32, 32]) lamps.push([-190 + sx, 0.35, z, 0xfff0c8, 1.6]); for (let x = -150; x < 200; x += 22) for (const sz of [-15, 15]) lamps.push([x, 0.3, 150 + sz, 0x5aa0ff, 1.2]);
  for (const [x, y, z, c, s] of lamps) scene.add(sprite(glow, c, s, x, y, z, 0.95));
  // the base: a long operations block of grey concrete with its windows lit before dawn, the name on the parapet, sandbags and the flag
  // before it, and a line of curved huts beyond (where the terminal of a civil airport would stand)
  const white = M(0xb4b7ae, 0.72, 0.08), steel = M(0x8d928c, 0.5, 0.5), conc = M(0x8f928a, 0.92), olive = M(0x4e5538, 0.85, 0.1);
  const term = new THREE.Group(); term.position.set(150, 0, -10); scene.add(term);
  { const winT = tex(1024, 128, (g, w, h) => { g.fillStyle = '#8b8e86'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + R() * 0.05})`; g.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 6); }
      for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { const lit = R() < 0.4; g.fillStyle = lit ? '#ffd39a' : '#1b2227'; g.fillRect(6 + i * 32, 14 + j * 58, 20, 36); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(6 + i * 32, 50 + j * 58, 20, 3); } }, [4, 1]);
    term.add(box(30, 9, 140, conc, 4, 4.5, 0), box(30.6, 0.8, 140.6, olive, 4, 9.2, 0));
    const facade = new THREE.Mesh(new THREE.PlaneGeometry(140, 9), M(0xffffff, 0.85, 0.05, { map: winT, emissive: 0x302010, emissiveIntensity: 0.25 })); facade.rotation.y = -Math.PI / 2; facade.position.set(-11.05, 4.5, 0); term.add(facade);
    for (const z of [-30, 6, 42]) term.add(box(0.5, 3.2, 4.2, M(0x2a2e2a, 0.8), -11.2, 1.6, z), box(2.4, 0.25, 5.6, olive, -12.4, 3.4, z));        // doors under canopies
    const nameT = tex(1024, 140, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e8e2c8'; g.textAlign = 'center'; g.font = '700 66px Arial'; g.fillText('KESTREL AIR BASE', w / 2, 66); g.font = '600 30px Arial'; g.fillText('7TH AIRBORNE  ·  RAVEN FLIGHT', w / 2, 116); });
    const nm = new THREE.Mesh(new THREE.PlaneGeometry(40, 5.4), new THREE.MeshBasicMaterial({ map: nameT, transparent: true })); nm.rotation.y = -Math.PI / 2; nm.position.set(-11.6, 12.4, 0); term.add(nm, box(0.4, 6.2, 42, olive, -11.3, 12.4, 0));
    // a wall of sandbags along the front, in one instanced mesh
    { const N = 3 * 90, im = new THREE.InstancedMesh(new RoundedBoxGeometry(0.86, 0.3, 0.52, 2, 0.1), M(0x8a7c58, 1), N), d = new THREE.Object3D(); let n = 0;
      for (let k = 0; k < 3; k++) for (let i = 0; i < 90; i++) { d.position.set(-18 - (k % 2) * 0.06, 0.16 + k * 0.29, -40 + i * 0.9 + (k % 2) * 0.45); d.rotation.set(0, (R() - 0.5) * 0.08, (R() - 0.5) * 0.05); d.updateMatrix(); im.setMatrixAt(n++, d.matrix); }
      im.castShadow = true; term.add(im); }
    // the flag on its pole
    { const fl = tex(192, 128, (g, w, h) => { g.fillStyle = '#3f4a2c'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9c2a4'; g.beginPath(); g.arc(w / 2, h / 2, 34, 0, TAU); g.fill(); g.fillStyle = '#3f4a2c'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 12 : 30; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.closePath(); g.fill(); });
      term.add(box(0.2, 16, 0.2, steel, -24, 8, 52)); const f = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.6, 8, 1), M(0xffffff, 0.9, 0, { map: fl, side: THREE.DoubleSide })); f.position.set(-24, 14.4, 54.2); f.rotation.y = Math.PI / 2 + 0.3; term.add(f); term.userData.flag = f; }
    // curved huts down the line
    for (let i = 0; i < 6; i++) { const hut = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 22, 18, 1, false, Math.PI / 2, Math.PI), M(0x6a6f62, 0.8, 0.3)); hut.rotation.x = Math.PI / 2; hut.position.set(10, 0, 92 + i * 30); hut.castShadow = true; term.add(hut, box(0.3, 4.4, 2.6, M(0x23261f, 0.8), -6.05, 2.2, 92 + i * 30)); } }
  // control tower: flared concrete shaft, a ring of slanted glass, roof with aerials
  const tower = new THREE.Group(); tower.position.set(215, 0, -210); scene.add(tower);
  const shaft = new THREE.Mesh(new THREE.LatheGeometry([[5.6, 0], [4.3, 8], [3.6, 30], [3.8, 46], [6.2, 52]].map(([r, y]) => new THREE.Vector2(r, y)), 28), white); tower.add(shaft);
  for (const y of [14, 26, 38]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(3.95, 4.05, 1.1, 28), M(0x4b5236, 0.6, 0.15)); band.position.y = y; tower.add(band); }
  const cabT = tex(512, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fd6ea'); gr.addColorStop(1, '#2f5f7c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#e9edf1'; for (let i = 0; i <= 16; i++) g.fillRect(i * 32 - 2, 0, 4, h); g.fillRect(0, 0, w, 4); g.fillRect(0, h - 5, w, 5); });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 6.4, 2.2, 28), white); deck.position.y = 53; tower.add(deck);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 7.4, 5.6, 28, 1, true), M(0xffffff, 0.1, 0.5, { map: cabT, emissive: 0x24506a, emissiveIntensity: 0.4 })); cab.position.y = 56.9; tower.add(cab);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 10.2, 1.4, 28), white); cap.position.y = 60.4; tower.add(cap, box(0.3, 10, 0.3, steel, 0, 66, 0), box(0.2, 6, 0.2, steel, 3, 64, 2));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10), white); dish.position.set(-3, 62.4, -1); tower.add(dish); const beacon = sprite(glow, 0xff3020, 8, 215, 71.5, -210, 1); scene.add(beacon);
  // stand markings, a second and third aircraft at the other gates, baggage train, tug, ground crew
  const lineM = new THREE.MeshBasicMaterial({ color: 0xe8c41c }), wl = new THREE.MeshBasicMaterial({ color: 0xe9e9e4 });
  for (const z of [-110, 0, 110]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 150), lineM); l.rotation.x = -Math.PI / 2; l.rotation.z = Math.PI / 2 + (z === 0 ? -0.25 : 0); l.position.set(40, 0.03, z); scene.add(l); const b = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.45), wl); b.rotation.x = -Math.PI / 2; b.position.set(98, 0.03, z + 14); scene.add(b); const b2 = b.clone(); b2.position.z = z - 26; scene.add(b2); }
  const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 380), lineM); tl.rotation.x = -Math.PI / 2; tl.position.set(-36, 0.03, 0); scene.add(tl);
  { const o = buildPlane({ healthy: true }); addGear(o); o.root.position.set(74, GEAR_Y, -116); o.root.rotation.y = -Math.PI / 2; scene.add(o.root); const o2 = o.root.clone(); o2.position.z = 104; scene.add(o2); }
  // the trucks that brought the platoon, pallets of stores, a jeep; the platoon itself files aboard (with the aeroplane, below)
  { const t1 = armyTruck(); t1.position.set(126, 0, 32); t1.rotation.y = 2.5; scene.add(t1); const t2 = armyTruck(0x464d32); t2.position.set(131, 0, 21); t2.rotation.y = 2.3; scene.add(t2);
    const jp = armyJeep(); jp.position.set(60, 0, 24); jp.rotation.y = 0.6; scene.add(jp);
    for (const [x, z, ry] of [[64, -12, 0.2], [67.5, -14.5, 0.1], [112, 4, 0.5]]) { const p = cratePallet(R() < 0.5 ? 6 : 9); p.position.set(x, 0, z); p.rotation.y = ry; scene.add(p); } }
  for (let k = 0; k < 6; k++) { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 8), M(0xff6a1a, 0.7)); cone.position.set(58 + (k % 3) * 9, 0.3, k < 3 ? 18 : -19); scene.add(cone); }
  const walkers = [];
  // the same dark conifers as the island, in belts around the field and thick on the hills behind
  { const tg = [], cone = (r, h, y) => { const c = new THREE.ConeGeometry(r, h, 6); c.translate(0, y, 0); return c.toNonIndexed(); };
    const crown = mergeGeo([cone(3.2, 6.5, 6.2), cone(2.4, 5.8, 10), cone(1.4, 5.2, 14)]), trunk = new THREE.CylinderGeometry(0.35, 0.5, 4, 6).translate(0, 2, 0);
    const N = 1100, cm = new THREE.InstancedMesh(crown, M(0x55665a, 1), N), tm = new THREE.InstancedMesh(trunk, M(0x3c2c20, 1), N), d = new THREE.Object3D(), col = new THREE.Color(); let n = 0;
    while (n < N) { const x = (R() - 0.5) * 4400, z = (R() - 0.5) * 5600; if (x > -300 && x < 300 && Math.abs(z) < 1750) continue; if (x >= 300 && x < 520 && Math.abs(z) < 420 && R() < 0.85) continue; const dn = Math.hypot(x, z); if (R() < 0.35 && dn < 1200) continue;
      const sc = 1.6 + R() * 1.8; d.position.set(x, hillY(x, z), z); d.rotation.y = R() * 6; d.scale.set(sc, sc * (0.9 + R() * 0.4), sc); d.updateMatrix(); cm.setMatrixAt(n, d.matrix); tm.setMatrixAt(n, d.matrix); cm.setColorAt(n, col.setHSL(0.37 + R() * 0.05, 0.35 + R() * 0.15, 0.07 + R() * 0.06)); n++; }
    cm.castShadow = tm.castShadow = true; scene.add(cm, tm); }
  // rolling country beyond the fence: real ground rising into wooded hills (the trees above stand on it)
  { const hg = new THREE.PlaneGeometry(9000, 9000, 60, 60); hg.rotateX(-Math.PI / 2); const hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) hp.setY(i, hillY(hp.getX(i), hp.getZ(i)) - 0.3); hg.computeVertexNormals(); const hm = new THREE.Mesh(hg, M(0x748052, 1, 0, { map: gtx })); hm.receiveShadow = true; scene.add(hm); grass.visible = false; }
  // runway furniture: approach lights on their bars, PAPI, windsock, taxiway signs, the perimeter fence
  { const post = M(0x8a8f96, 0.5, 0.6), LN0 = lamps.length;
    for (const end of [-1, 1]) for (let k = 1; k <= 9; k++) { const z = end * (1510 + k * 30); scene.add(box(k % 3 === 0 ? 22 : 5, 0.15, 0.15, post, -190, 1.6, z), box(0.15, 1.6, 0.15, post, -190, 0.8, z)); for (let q = -2; q <= 2; q++) lamps.push([-190 + q * (k % 3 === 0 ? 5 : 1.1), 1.8, z, 0xfff4dc, 1.3]); }
    for (let q = 0; q < 4; q++) { scene.add(box(1.0, 0.5, 0.8, M(0xd8641c, 0.6), -150 - q * 3, 0.5, -1150)); lamps.push([-150 - q * 3, 0.55, -1149.5, q < 2 ? 0xffffff : 0xff2a1a, 1.5]); }
    for (const [x, y, z, c, sz] of lamps.slice(LN0)) scene.add(sprite(glow, c, sz, x, y, z, 0.95));
    const sock = new THREE.Group(); sock.add(box(0.14, 7, 0.14, post, 0, 3.5, 0)); const sk = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.4, 12, 1, true), M(0xff6a1a, 0.8, 0, { side: THREE.DoubleSide })); sk.rotation.z = Math.PI / 2 + 0.25; sk.position.set(1.7, 6.6, 0); sock.add(sk); sock.position.set(-140, 0, -40); scene.add(shade(sock));
    for (const [x, z, t, c] of [[-112, 150, 'A  27 →', '#f4c020'], [-112, -150, '← 09  A', '#f4c020'], [-60, 60, 'B', '#111']]) { const st = tex(256, 96, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = c === '#111' ? '#f4c020' : '#111'; g.font = '700 64px Arial'; g.textAlign = 'center'; g.fillText(t, w / 2, 70); }); const sg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.25), [post, post, post, post, new THREE.MeshBasicMaterial({ map: st }), new THREE.MeshBasicMaterial({ map: st })]); sg.position.set(x, 0.85, z); sg.rotation.y = Math.PI / 2; scene.add(sg, box(0.12, 0.5, 0.12, post, x, 0.25, z - 0.8), box(0.12, 0.5, 0.12, post, x, 0.25, z + 0.8)); }
    const ft = tex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(190,196,202,.9)'; g.lineWidth = 1.2; for (let i = -64; i < 128; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); } }, [900, 1]);
    const fence = new THREE.Mesh(new THREE.PlaneGeometry(3600, 2.6), new THREE.MeshBasicMaterial({ map: ft, transparent: true, side: THREE.DoubleSide })); fence.rotation.y = Math.PI / 2; fence.position.set(-262, 1.3, 0); scene.add(fence, box(0.1, 0.1, 3600, post, -262, 2.6, 0));
    const fp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 2.9, 0.12), post, 360), dd = new THREE.Object3D(); for (let k = 0; k < 360; k++) { dd.position.set(-262, 1.45, -1800 + k * 10); dd.updateMatrix(); fp.setMatrixAt(k, dd.matrix); } scene.add(fp);
    // fuel bowser and ground power by the aircraft
    const bow = new THREE.Group(), tank = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 4.6, 6, 18), M(0x59603f, 0.7, 0.2)); tank.rotation.z = Math.PI / 2; tank.position.set(-0.6, 1.9, 0); bow.add(tank, rbox(2.0, 1.9, 2.3, 0.2, M(0x4a5135, 0.8, 0.15), 3.6, 1.45, 0), box(1.2, 0.8, 2.32, M(0x10161c, 0.1, 0.8), 3.9, 1.95, 0), box(7.6, 0.25, 2.2, M(0x2a2c2f, 0.8), 0.6, 0.72, 0)); for (const [x, z] of [[-2.4, -1], [-2.4, 1], [-1.2, -1], [-1.2, 1], [3.6, -1], [3.6, 1]]) bow.add(wheel(0.45, 0.3, x, 0.45, z)); bow.position.set(84, 0, -19); bow.rotation.y = 0.5; scene.add(shade(bow));
    const gpu = new THREE.Group(); gpu.add(rbox(2.2, 1.2, 1.3, 0.12, M(0xe9c21c, 0.6, 0.2), 0, 0.95, 0)); for (const [x, z] of [[-0.7, -0.65], [-0.7, 0.65], [0.7, -0.65], [0.7, 0.65]]) gpu.add(wheel(0.25, 0.16, x, 0.25, z)); gpu.position.set(66, 0, -9); gpu.rotation.y = 0.3; scene.add(shade(gpu)); }
  // hangars, apron floodlights, service trucks, far hills
  { const skinT = tex(256, 64, (g, ww, hh) => { for (let i = 0; i < ww; i += 4) { g.fillStyle = i % 8 ? '#aab0b6' : '#8d9399'; g.fillRect(i, 0, 4, hh); } for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(110,70,40,${R() * 0.15})`; g.fillRect(R() * ww, 0, 3 + R() * 8, hh); } }, [0.05, 0.08]);
    const doorT = tex(256, 256, (g, ww, hh) => { g.fillStyle = '#7d858e'; g.fillRect(0, 0, ww, hh); for (let y = 0; y < hh; y += 16) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, ww, 2); } g.fillStyle = '#20303f'; for (let x = 20; x < ww; x += 60) g.fillRect(x, 150, 34, 22); g.strokeStyle = 'rgba(255,255,255,.25)'; g.strokeRect(2, 2, ww - 4, hh - 4); });
    [[110, 236, 0], [10, 256, 1]].forEach(([x, z, n]) => {
      const H = new THREE.Group(); H.position.set(x, 0, z); scene.add(H);
      const sh = new THREE.Shape(); sh.moveTo(-26, 0); sh.lineTo(-26, 7); sh.absellipse(0, 7, 26, 13, Math.PI, 0, true); sh.lineTo(26, 0); sh.closePath();
      { const fc = new THREE.Mesh(new THREE.PlaneGeometry(70, 110), M(0xffffff, 0.86, 0, { map: asph })); fc.rotation.x = -Math.PI / 2; fc.position.set(0, 0.03, -52); fc.receiveShadow = true; H.add(fc); const ll = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 104), new THREE.MeshBasicMaterial({ color: 0xe8c41c })); ll.rotation.x = -Math.PI / 2; ll.position.set(0, 0.05, -53); H.add(ll); }
      const vault = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 64, bevelEnabled: false, curveSegments: 20 }), M(0xffffff, 0.5, 0.55, { map: skinT })); vault.castShadow = true; H.add(vault);
      // door wall faces the apron (-z): dark opening, lit inside, two leaves slid half apart
      H.add(box(40, 15, 0.4, M(0x0c0e11, 1), 0, 7.5, -0.25), box(12, 0.3, 40, new THREE.MeshBasicMaterial({ color: 0xfff0d0 }), 0, 15.5, 22), box(48, 0.6, 0.9, M(0x4a4f56, 0.6, 0.5), 0, 15.4, -0.5));
      for (const [dx, wd] of [[-14.5, 11], [15.5, 9]]) { const leaf = new THREE.Mesh(new THREE.BoxGeometry(wd, 15, 0.35), M(0xffffff, 0.6, 0.4, { map: doorT })); leaf.position.set(dx, 7.5, -0.6); leaf.castShadow = true; H.add(leaf); }
      H.add(box(3, 1.6, 58, M(0x8d9399, 0.5, 0.5), 0, 20.6, 32), box(14, 6.5, 40, M(0xd9dcdf, 0.7, 0.1), -33, 3.25, 26), box(14.6, 0.5, 40.6, M(0x5d646c, 0.7), -33, 6.7, 26));          // ridge vent, lean-to offices
      for (let k = 0; k < 7; k++) H.add(box(0.2, 1.6, 3.2, M(0x1c2a3a, 0.1, 0.8), -40.05, 4.1, 10 + k * 5.2));
      const nt = tex(128, 128, (g, ww, hh) => { g.clearRect(0, 0, ww, hh); g.fillStyle = '#16386e'; g.font = '700 100px Arial'; g.textAlign = 'center'; g.fillText('H' + (n + 1), ww / 2, 100); }); const ns = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: nt, transparent: true })); ns.rotation.y = Math.PI; ns.position.set(0, 18.4, -0.2); H.add(ns);
      for (const bx of [-24, 24]) H.add(box(0.4, 1.1, 0.4, M(0xf2c230, 0.6), bx, 0.55, -3));
    }); }
  for (const [x, z] of [[90, -150], [90, 110], [-40, -170], [-40, 175]]) { scene.add(box(0.5, 24, 0.5, M(0x7a7f86, 0.6, 0.5), x, 12, z), box(4, 0.8, 1.2, M(0x333333), x, 24, z)); scene.add(sprite(glow, 0xfff1d0, 26, x, 23.6, z, 0.9)); }
  
  for (let i = 0; i < 9; i++) { const r = 500 + R() * 700, h = 90 + R() * 200, m = new THREE.Mesh(new THREE.ConeGeometry(r * 1.4, h * 1.5, 14), M(0x7c6f8e, 1)); const a = -2.6 + i * 0.36; m.position.set(Math.cos(a) * 3600, h / 2 - 12, Math.sin(a) * 3600); scene.add(m); }
  // the aeroplane
  const plane = buildPlane({ healthy: true }); addGear(plane); scene.add(shade(plane.root));
  const P = plane.root; const park = () => { P.position.set(72, GEAR_Y, 0); P.rotation.set(0, -Math.PI / 2 - 0.25, 0); };
  park(); P.updateMatrixWorld(true); const ramp = plane.ramp && plane.ramp.userData.open; if (ramp) ramp(1);
  // the platoon files across the apron and up the ramp into the hold; Rana is the last man, the one the camera follows
  const L2W = (x, y, z) => { const v = P.localToWorld(new THREE.Vector3(x, y, z)); return [v.x, v.y, v.z]; };
  const file = [[121, 0, 40], [99, 0, 22], L2W(0, -GEAR_Y, -19.5), L2W(0, -GEAR_Y, -11.9), L2W(0, -1.45, -7.0), L2W(0, -1.45, 0.5)];
  const MEN = ['male_adult_05', 'female_adult_04', 'business_male_02', 'pilot_male_01', 'male_adult_01', 'female_adult_01', 'pilot_male_02'], SP = 1.3;
  let footD = 0; for (let i = 0; i < 3; i++) footD += Math.hypot(file[i + 1][0] - file[i][0], file[i + 1][1] - file[i][1], file[i + 1][2] - file[i][2]);
  const aD0 = footD - 1.6 - 3.6 * SP;                                                                       // where Rana is when the film starts: at the foot of the ramp as the second caption comes up
  for (let i = 1; i <= 9; i++) { const w = boarder(MEN[(i + 3) % MEN.length], file, SP, aD0 + i * 2.7 + (R() - 0.5) * 0.4, { soldier: i % 2 ? 'b' : 'a' }); if (w) { scene.add(w); walkers.push(w); } }
  const alex = boarder('male_adult_01', file, SP, aD0, { soldier: 'a' }); if (alex) { scene.add(alex); walkers.push(alex); }
  // the loadmaster at the foot of the ramp, and a sergeant with the manifest
  for (const [n, lx, lz, ry, sd] of [['male_adult_05', 4.3, -12.4, 0.5, 'b'], ['business_male_02', -7.5, -19.5, -0.6, 'a']]) { const q = person(n, { pose: 'stand', soldier: sd, helmet: true }); if (!q) continue; const w = L2W(lx, -GEAR_Y, lz); q.position.set(w[0], 0, w[2]); q.rotation.y = P.rotation.y + Math.PI + ry; q.traverse((m) => { if (m.isMesh) m.castShadow = true; }); scene.add(q); }
  const look = new THREE.Vector3(), fwd = new THREE.Vector3();
  return {
    scene, cam,
    update(t, line, lt, dt) {
      for (const p of plane.props) p.g.rotation.z += p.rate * dt * (line < 2 ? 0.55 : 1);
      if (line < 2) for (const w of walkers) w.userData.walk(t);
      if (term.userData.flag) term.userData.flag.rotation.y = Math.PI / 2 + 0.3 + Math.sin(t * 2.1) * 0.12;
      if (line === 0) { park(); if (ramp) ramp(1); const k = ease(lt / 3.8); cam.fov = 40; cam.position.set(lerp(104.5, 101, k), lerp(2.3, 2.0, k), lerp(23, 19.5, k)); look.set(85, 2.6, 3.5); }        // beside the file of men, the transport with its ramp down beyond them
      else if (line === 1) { park(); if (ramp) ramp(1);                                                                                                         // behind Rana as he walks up into the hold
        if (alex) { alex.userData.walkD(footD - 1.6 + lt * SP); const p = alex.position; fwd.set(Math.sin(alex.rotation.y), 0, Math.cos(alex.rotation.y)); cam.fov = 44; cam.position.set(p.x - fwd.x * 2.6 + fwd.z * 0.55, p.y + 1.95, p.z - fwd.z * 2.6 - fwd.x * 0.55); look.set(p.x + fwd.x * 6, p.y + 1.35, p.z + fwd.z * 6); }
        else { const k = ease(lt / 3.2); cam.fov = 36; cam.position.set(lerp(40, 46, k), lerp(2.2, 3.0, k), lerp(34, 29, k)); look.set(76, 5.4, -4); } }
      else {                                                                                        // the take-off roll and rotation
        if (ramp) ramp(0); for (const w of walkers) w.visible = false;
        const a = 5.2, tt = lt + 5.0, z = -640 + 0.5 * a * tt * tt, v = a * tt, up = Math.max(0, tt - 9.2);
        P.position.set(-190, GEAR_Y + up * up * 3.4, z); P.rotation.set(-Math.min(0.2, Math.max(0, tt - 8.4) * 0.16), 0, 0);
        cam.fov = 32; cam.position.set(-146, 2.2, -395); look.set(-190, P.position.y + 1, z + v * 0.2);
      }
      sun.target.position.copy(P.position); sun.position.copy(P.position).addScaledVector(sunDir, 220);
      cam.updateProjectionMatrix(); cam.lookAt(look); dome.position.copy(cam.position);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------- inside the terminal
// Gate 4, the same morning light as outside: the people who will be in the cabin wait here, the same aircraft stands beyond the glass.
function gate() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 2, 0.1, 6000), glow = glowTex();
  scene.fog = new THREE.FogExp2(0xcfdcea, 0.00034);
  const dome = skyDome(0x2f6fc4, 0x9cc4ea, 0xf4e6cf); scene.add(dome); clouds(scene, puffTex(), 30, 0xffffff, 700, 1500, 7000, 1400, 0.75);
  const sun = new THREE.DirectionalLight(0xfff0d8, 4.6); sun.position.set(-0.5, 0.55, -0.68).multiplyScalar(100); scene.add(sun); scene.add(new THREE.HemisphereLight(0xdfe9f6, 0x8a857c, 2.9));
  const white = M(0xf1f3f5, 0.5, 0.15), steel = M(0xaab0b7, 0.45, 0.6), dark = M(0x2a2e34, 0.7);
  // hall: polished floor, ceiling with light strips, back wall; the long side toward the apron (-x) is all glass
  const fl = tex(256, 256, (g, w, h) => { g.fillStyle = '#cfd2d4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '90,90,90'},${0.04 + R() * 0.06})`; g.fillRect(R() * w, R() * h, 2, 2); } g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.strokeRect(0, 0, w, h); }, [14, 30]);
  scene.add(box(30, 0.2, 90, M(0xffffff, 0.22, 0.1, { map: fl }), 0, -0.1, 0), box(30, 0.3, 90, white, 0, 7.6, 0), box(0.4, 7.6, 90, M(0xe4e1da, 0.8), 15, 3.8, 0));
  for (let z = -40; z <= 40; z += 8) { scene.add(box(18, 0.06, 0.5, new THREE.MeshBasicMaterial({ color: 0xfff6e6 }), 2, 7.42, z)); const l = new THREE.PointLight(0xfff0dc, 10, 16, 1.5); l.position.set(2, 6.6, z); if (Math.abs(z) < 26) scene.add(l); }
  for (let z = -45; z <= 45; z += 6) scene.add(box(0.22, 7.6, 0.22, white, -14.9, 3.8, z)); for (const y of [0.25, 2.9, 5.4, 7.3]) scene.add(box(0.2, 0.16, 90, white, -14.9, y, 0));
  for (let z = -42; z <= 42; z += 12) { const st = box(0.3, 8.4, 0.3, white, -13.4, 3.8, z); st.rotation.x = 0.5; scene.add(st); }
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(90, 7.6), new THREE.MeshStandardMaterial({ color: 0x9fc4e0, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.6 })); gl.rotation.y = Math.PI / 2; gl.position.set(-14.95, 3.8, 0); scene.add(gl);
  // outside: apron, our aircraft at the stand with its jet bridge, another beyond
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), M(0x8b8e93, 0.92)); apron.rotation.x = -Math.PI / 2; apron.position.set(-460, -5.2, 0); scene.add(apron);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), M(0x5f7a45, 1)); grass.rotation.x = -Math.PI / 2; grass.position.y = -5.4; scene.add(grass);
  for (const [x, z, ry] of [[-62, -6, 0.25], [-70, 96, 0], [-70, -112, 0]]) { const o = buildPlane({ healthy: true }); addGear(o); o.root.position.set(x, GEAR_Y - 5.2, z); o.root.rotation.y = Math.PI / 2 + ry; scene.add(o.root); }
  scene.add(box(34, 3.0, 2.8, white, -33, 0.6, 14), box(34.2, 1.1, 2.86, M(0x24303c, 0.2, 0.6), -33, 0.95, 14), box(0.8, 5.4, 0.8, steel, -44, -2.6, 14));
  // the gate: desk, sign, door to the bridge, rows of lounge seats
  const sign = tex(512, 128, (g, w, h) => { g.fillStyle = '#10161f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc93a'; g.font = '700 56px Segoe UI, Arial'; g.fillText('GATE 4', 22, 62); g.fillStyle = '#e9eef4'; g.font = '600 34px Segoe UI, Arial'; g.fillText('MA 209   SAINT MARLOW', 22, 108); g.fillStyle = '#63e08a'; g.font = '600 34px Segoe UI, Arial'; g.fillText('BOARDING', 318, 58); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshBasicMaterial({ map: sign })); sg.position.set(-11.5, 4.4, 14); sg.rotation.y = Math.PI / 2 - 0.5; scene.add(sg, box(0.1, 3.4, 0.1, steel, -11.5, 6.0, 14));
  scene.add(box(1.0, 1.1, 2.6, M(0x16386e, 0.5, 0.2), -10.4, 0.55, 10.4), box(1.1, 0.06, 2.7, white, -10.4, 1.13, 10.4), box(0.3, 2.4, 2.2, dark, -14.6, 1.2, 14));
  for (const z of [8.4, 12.2]) for (let x = -9; x <= -3; x += 2) { scene.add(box(0.07, 1.0, 0.07, steel, x, 0.5, z)); if (x < -3) scene.add(box(2, 0.05, 0.05, M(0x16386e, 0.6), x + 1, 0.92, z)); }
  const benchM = M(0x26303c, 0.55, 0.2), SP = [];
  for (const [bx, face] of [[-9, 1], [-7.6, -1], [-2.5, 1], [-1.1, -1], [4, 1], [5.4, -1]]) for (let z = -22; z <= 2; z += 0.62) { if (Math.round((z + 22) / 0.62) % 6 === 5) continue; scene.add(box(0.5, 0.08, 0.56, benchM, bx, 0.44, z), box(0.08, 0.5, 0.56, benchM, bx - face * 0.24, 0.72, z)); if (R() < 0.42) SP.push([bx, z, face]); }
  for (const bx of [-8.3, -1.8, 4.7]) scene.add(box(1.5, 0.06, 25, steel, bx, 0.36, -10), box(0.08, 0.36, 0.08, steel, bx, 0.18, -21), box(0.08, 0.36, 0.08, steel, bx, 0.18, 1));
  const PAX = ['female_adult_01', 'business_male_02', 'female_adult_04', 'male_adult_05', 'business_female_01'];
  SP.forEach(([x, z, face], i) => { const q = person(PAX[i % PAX.length], { pose: R() < 0.2 ? 'sleep' : 'sit', look: (R() - 0.5) * 0.8 }); if (!q) return; q.position.set(x + face * 0.06, 0.02, z); q.rotation.y = face * Math.PI / 2; scene.add(q); });
  // the queue at the gate (Alex, striped shirt, third in line), the agent at the desk, the crew walking through
  [['business_male_02', -7.6, 10.3, 'stand'], ['female_adult_04', -6.5, 10.25, 'stand'], ['male_adult_01', -5.4, 10.35, 'stand'], ['male_adult_05', -4.3, 10.3, 'stand'], ['female_adult_01', -3.2, 10.2, 'stand']].forEach(([n, x, z, po]) => { const q = person(n, { pose: po }); if (q) { q.position.set(x, 0, z); q.rotation.y = -Math.PI / 2; scene.add(q); } });
  const agent = person('business_female_01', { pose: 'serve' }); if (agent) { agent.position.set(-11.2, 0, 10.4); agent.rotation.y = Math.PI / 2; scene.add(agent); }
  const crew = [['pilot_male_01', 0], ['pilot_male_02', 1.1]].map(([n, d]) => { const q = person(n, { pose: 'walk' }); if (q) { q.rotation.y = 0; scene.add(q); } return { q, d }; });
  for (const [x, z] of [[-6.9, 9.6], [-4.8, 9.7], [-3.7, 9.6]]) scene.add(box(0.36, 0.56, 0.24, M([0x8a3b34, 0x2a2d33, 0x2f5d8a][(x * 3 | 0) % 3 < 0 ? 0 : 1], 0.6), x, 0.3, z), box(0.03, 0.4, 0.03, steel, x, 0.75, z));
  const look = new THREE.Vector3();
  return {
    scene, cam,
    update(t, line, lt) {
      for (const c of crew) if (c.q) { const z = -16 + (t * 1.25 + c.d * 1.2) % 40; c.q.position.set(1.4 + c.d * 0.7, Math.abs(Math.sin(t * 6 + c.d)) * 0.03, z); }
      if (line === 0) { const k = ease(lt / 9); cam.fov = 42; cam.position.set(lerp(9.5, 6.5, k), lerp(2.3, 1.9, k), lerp(-20, -12, k)); look.set(-16, 1.5, 8); }        // the lounge, the glass, the aircraft beyond
      else { const k = ease(lt / 9); cam.fov = 36; cam.position.set(lerp(0.2, -1.2, k), 1.62, lerp(6.2, 7.2, k)); look.set(-8.5, 1.35, 11); }                               // the queue at the desk
      cam.updateProjectionMatrix(); cam.lookAt(look); dome.position.copy(cam.position);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------- inside the transport
// The cargo hold of Raven-6: a ribbed tube lined with quilted insulation, a steel deck with roller tracks, red webbing seats down both walls
// and the platoon in them, helmets on, rifles between their knees; pallets lashed down the middle; red combat lighting and grey daylight at
// the portholes. `wreck` gives the same hold after the crash: dark, torn webbing, the deck tilted, burnt men who do not move.
function holdInterior(scene, { wreck = false, LEN = 16 } = {}) {
  const ribT = tex(256, 256, (g, w, h) => {
    g.fillStyle = wreck ? '#3d3f38' : '#8b947a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { const gr = g.createRadialGradient(x + 16, y + 16, 2, x + 16, y + 16, 22); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.16)'); g.fillStyle = gr; g.fillRect(x, y, 32, 32); }   // quilted blankets
    g.fillStyle = wreck ? '#1a1a18' : '#4c5048'; for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 7);                                                // frames: rings round the tube
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 3, h);                                                             // stringers: along it
    if (wreck) for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + R() * 0.4})`; g.beginPath(); g.arc(R() * w, R() * h, 6 + R() * 30, 0, TAU); g.fill(); }
  }, [7, LEN / 2.4]);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, LEN, 40, 1, true), M(0xffffff, 0.92, 0.05, { map: ribT, side: THREE.BackSide })); shell.rotation.x = Math.PI / 2; shell.position.y = 0.9; scene.add(shell);
  const deckT = tex(128, 128, (g, w, h) => { g.fillStyle = '#3b3e3b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.04 + R() * 0.06})`; g.fillRect(R() * w, R() * h, 2, 2); } g.fillStyle = '#26282a'; g.fillRect(20, 0, 10, h); g.fillRect(w - 30, 0, 10, h); g.fillStyle = '#5a5e5f'; for (let y = 0; y < h; y += 16) { g.fillRect(21, y + 4, 8, 6); g.fillRect(w - 29, y + 4, 8, 6); } }, [2, LEN / 2]);
  scene.add(box(4.0, 0.1, LEN, M(0xffffff, 0.7, 0.4, { map: deckT }), 0, -0.05, 0));
  // webbing seats: aluminium tube frame, red nylon webbing for the seat and the back, down both walls
  const webT = tex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = wreck ? '#3a1612' : '#8f2a20'; for (let i = 0; i < w; i += 8) { g.fillRect(i, 0, 5, h); g.fillRect(0, i, w, 5); } }, [LEN * 2, 3]);
  const webM = M(0xffffff, 0.95, 0, { map: webT, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }), tube = M(0xa7acae, 0.4, 0.8);
  for (const sd of [-1, 1]) {
    const seat = box(0.46, 0.04, LEN - 2.4, webM, sd * 1.5, 0.46, 0), back = box(0.03, 0.85, LEN - 2.4, webM, sd * 1.76, 0.98, 0); if (wreck) { seat.rotation.z = sd * 0.08; back.rotation.z = -sd * 0.12; } scene.add(seat, back);
    for (const [y, x] of [[0.46, 1.27], [1.42, 1.78], [0.5, 1.76]]) { const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, LEN - 2.4, 8), tube); t2.rotation.x = Math.PI / 2; t2.position.set(sd * x, y, 0); scene.add(t2); }
    for (let z = -LEN / 2 + 1.4; z <= LEN / 2 - 1.4; z += 1.25) { const p = box(0.035, 0.46, 0.035, tube, sd * 1.27, 0.23, z); if (wreck && R() < 0.3) p.rotation.x = 0.4; scene.add(p); }
  }
  // portholes, one every few metres: grey daylight
  const glow = glowTex(), win = new THREE.MeshBasicMaterial({ color: wreck ? 0x55606a : 0xc8d6e2 });
  for (let z = -LEN / 2 + 2; z < LEN / 2 - 1; z += 3.1) for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), win); w.position.set(sd * 1.97, 1.62, z); w.rotation.y = -sd * Math.PI / 2; scene.add(w); if (!wreck) scene.add(sprite(glow, 0xdce6f0, 0.8, sd * 1.9, 1.62, z, 0.5)); }
  // pallets lashed down the middle, aft by the ramp
  for (const z of [LEN / 2 - 1.8, LEN / 2 - 3.8]) { const p = cratePallet(9); p.position.set(0, 0, z); p.rotation.y = Math.PI / 2; if (wreck) { p.position.x = (R() - 0.5) * 0.8; p.rotation.y += (R() - 0.5) * 0.8; p.rotation.z = (R() - 0.5) * 0.2; } scene.add(p); }
  // the forward bulkhead with the crew door and a map board; the ramp closes the aft end
  scene.add(box(4.2, 3.4, 0.1, M(wreck ? 0x26271f : 0x5d6352, 0.9), 0, 1.0, -LEN / 2), box(0.8, 1.8, 0.06, M(0x2f332b, 0.8), -1.2, 0.9, -LEN / 2 + 0.06));
  const mapT = tex(256, 160, (g, w, h) => { g.fillStyle = '#d8d0b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fa0b8'; g.fillRect(0, 0, w, h); g.fillStyle = '#9cb07a'; g.beginPath(); g.ellipse(w * 0.5, h * 0.52, 78, 52, 0.3, 0, TAU); g.fill(); g.fillStyle = '#6b5a40'; g.beginPath(); g.arc(w * 0.38, h * 0.46, 12, 0, TAU); g.fill();
    g.strokeStyle = '#b8241c'; g.lineWidth = 3; g.beginPath(); g.arc(w * 0.56, h * 0.55, 9, 0, TAU); g.stroke(); g.fillStyle = '#1a1a14'; g.font = '700 16px Arial'; g.fillText('SITE 7', w * 0.6, h * 0.5); g.fillText('OPERATION RECALL', 10, 22); });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95), M(0xffffff, 0.8, 0, { map: mapT })); board.position.set(0.7, 1.55, -LEN / 2 + 0.07); scene.add(board);
  scene.add(box(3.2, 2.6, 0.1, M(wreck ? 0x1d1e19 : 0x4c5149, 0.9), 0, 1.1, LEN / 2));
  return { LEN, seatX: 1.47 };
}

function cabin() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 2, 0.05, 200), glow = glowTex();
  scene.background = new THREE.Color(0x0b0c0e); scene.fog = new THREE.Fog(0x1c1517, 7, 24);
  scene.add(new THREE.HemisphereLight(0xd2ccc6, 0x3c3430, 1.55)); { const day = new THREE.DirectionalLight(0xc6d4e2, 0.9); day.position.set(-1, 0.6, 0.2); scene.add(day); const d2 = new THREE.DirectionalLight(0xc6d4e2, 0.5); d2.position.set(1, 0.5, -0.3); scene.add(d2); }
  const LEN = holdInterior(scene, { LEN: 16 }).LEN;
  const reds = []; for (let z = -LEN / 2 + 1.6; z < LEN / 2; z += 3.0) { const l = new THREE.PointLight(0xff3a28, 3.2, 6, 1.7); l.position.set(0, 2.75, z); scene.add(l); reds.push(l); scene.add(sprite(glow, 0xff4030, 0.4, 0, 3.0, z, 0.8)); }
  // the platoon down both walls, facing in, helmets on, a rifle standing between every pair of knees; Rana on the port side, mid-hold
  const MEN = ['male_adult_05', 'business_male_02', 'female_adult_04', 'pilot_male_01', 'pilot_male_02', 'female_adult_01', 'male_adult_01'], AZ = -0.6; let alex = null, mi = 0;
  for (const sd of [-1, 1]) for (let z = -LEN / 2 + 1.9; z <= LEN / 2 - 5.2; z += 0.78) {
    const me = sd < 0 && Math.abs(z - AZ) < 0.39; if (!me && R() < 0.1) continue;
    const asleep = !me && R() < 0.22, p = person(me ? 'male_adult_01' : MEN[mi++ % MEN.length], { pose: asleep ? 'sleep' : 'sit', soldier: mi % 2 ? 'a' : 'b', helmet: true, look: me ? 0.15 : (R() - 0.5) * 0.7, nod: 0.3 + R() * 0.25, loll: (R() - 0.5) * 0.6 });
    if (!p) continue; p.position.set(sd * 1.47, 0.02, z); p.rotation.y = -sd * Math.PI / 2; scene.add(p); if (me) alex = p;
    const rf = new THREE.Mesh(kitGeo().rifle, KITM.rifle); rf.position.set(sd * 1.02, 0.47, z + 0.06); rf.rotation.set(0, 0, sd * 0.14); scene.add(rf);
  }
  // Major Hale at the map board on the forward bulkhead: the briefing
  const hale = person('business_male_02', { pose: 'stand', soldier: 'b' }); if (hale) { hale.position.set(-0.1, 0, -LEN / 2 + 0.9); hale.rotation.y = 0.15; scene.add(hale); }
  const look = new THREE.Vector3();
  return {
    scene, cam,
    update(t, line, lt) {
      const sway = Math.sin(t * 0.9) * 0.012 + (line > 0 ? Math.sin(t * 7.3) * 0.006 : 0), bob = Math.sin(t * 1.3) * 0.008;
      for (const l of reds) l.intensity = 3.2 * (line === 2 && Math.sin(t * 31) > 0.85 ? 0.4 : 1);
      if (line === 0) { const k = ease(lt / 4.8); cam.fov = 50; cam.position.set(0.25 + sway, 1.72 + bob, lerp(-LEN / 2 + 2.2, -LEN / 2 + 3.8, k)); look.set(0, 1.0, LEN / 2); }                   // down the hold, past the rows of men
      else if (line === 1) { const k = ease(lt / 4.2); cam.fov = 40; cam.position.set(1.05 + sway, 1.42 + bob, lerp(-1.4, -2.0, k)); look.set(0.1, 1.55, -LEN / 2); }                           // over their helmets, to Hale and the map
      else { const k = ease(lt / 3.8); cam.fov = lerp(36, 30, k); cam.position.set(-0.25 + sway, 1.18 + bob, AZ + 0.55); look.set(-1.47, 1.12, AZ - 0.05); }                                     // Rana
      cam.updateProjectionMatrix(); cam.lookAt(look);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------- after the crash
// The same hold, minutes later: dark, smoke, a fire forward, grey daylight where the tail used to be. The webbing hangs torn, the pallets
// have broken their straps, and the men are still in their places. The last shot finds Rana's: empty.
function after() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(44, 2, 0.05, 120), glow = glowTex(), puff = puffTex();
  scene.background = new THREE.Color(0x060504); scene.fog = new THREE.Fog(0x14100c, 2.5, 17);
  scene.add(new THREE.HemisphereLight(0x8c97a8, 0x2a1c12, 0.55));
  const LEN = holdInterior(scene, { LEN: 16, wreck: true }).LEN;
  // the break: the tube ends in torn metal and grey daylight
  const day = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), new THREE.MeshBasicMaterial({ color: 0xb9c2c6, fog: false })); day.position.set(0, 1, LEN / 2 - 0.2); day.rotation.y = Math.PI; scene.add(day);
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, tt = new THREE.Mesh(new THREE.ConeGeometry(0.3 + R() * 0.3, 0.8 + R() * 1.3, 3), M(0x2c2a28, 0.8, 0.4)); tt.position.set(Math.cos(a) * 2.1, 0.9 + Math.sin(a) * 2.1, LEN / 2 - 0.5); tt.rotation.set(0, 0, a - Math.PI / 2 + (R() - 0.5) * 0.6); scene.add(tt); }
  const sun = new THREE.SpotLight(0xcfd8e2, 60, 22, 0.5, 0.8, 1.2); sun.position.set(0.5, 2.2, LEN / 2 + 1.5); sun.target.position.set(-0.3, 0.6, 0); scene.add(sun, sun.target);
  const fire = new THREE.PointLight(0xff7a2a, 14, 11, 1.6); fire.position.set(1.2, 0.7, -LEN / 2 + 1.2); scene.add(fire); const fire2 = new THREE.PointLight(0xff5a1a, 6, 7, 1.6); fire2.position.set(-1.4, 0.4, 3.0); scene.add(fire2);
  const fg = sprite(glow, 0xff6a1a, 1.6, -1.4, 0.35, 3.0, 0.8); scene.add(fg);
  // the men, where they sat; Rana's place empty, its webbing torn
  const MEN = ['male_adult_05', 'business_male_02', 'female_adult_04', 'pilot_male_01', 'pilot_male_02', 'female_adult_01'], AZ = -0.6; let mi = 0;
  for (const sd of [-1, 1]) for (let z = -LEN / 2 + 1.9; z <= LEN / 2 - 5.2; z += 0.78) {
    if (sd < 0 && Math.abs(z - AZ) < 0.39) continue; if (R() < 0.3) continue;
    const p = person(MEN[mi++ % MEN.length], { burnt: true, pose: 'sleep', soldier: 'a', helmet: R() < 0.7, nod: 0.45 + R() * 0.35, loll: (R() < 0.5 ? -1 : 1) * (0.3 + R() * 0.5) }); if (!p) continue;
    p.position.set(sd * 1.47, 0.02, z); p.rotation.y = -sd * Math.PI / 2; p.rotation.z = (R() - 0.5) * 0.2; scene.add(p);
  }
  { const torn = M(0x3a1612, 1, 0, { side: THREE.DoubleSide }); for (let k = 0; k < 7; k++) { const st = box(0.05, 0.5 + R() * 0.4, 0.04, torn, -1.6 + (R() - 0.5) * 0.3, 0.75, AZ + (R() - 0.5) * 0.7); st.rotation.set((R() - 0.5) * 0.6, 0, (R() - 0.5) * 0.6); scene.add(st); } }
  const helmet = new THREE.Mesh(kitGeo().helmet, KITM.helmet); helmet.position.set(-0.9, 0.08, AZ + 0.5); helmet.rotation.set(0.3, 0.6, 2.6); scene.add(helmet);     // his helmet, on the deck
  // webbing straps hanging, smoke drifting
  const straps = new THREE.Group(); for (let z = -LEN / 2 + 2; z <= LEN / 2 - 2; z += 0.9) for (const x of [-1.6, 1.6]) { if (R() < 0.4) continue; const len = 0.35 + R() * 0.5, m = new THREE.Group(); m.add(box(0.04, len, 0.01, M(0x3a1612, 1), 0, -len / 2, 0)); m.position.set(x, 1.45, z); m.userData.ph = R() * 6; straps.add(m); } scene.add(straps);
  const smoke = []; for (let k = 0; k < 16; k++) { const sp = sprite(puff, 0x8a8782, 2.5 + R() * 2.5, (R() - 0.5) * 3, 1.2 + R() * 1.1, -8 + R() * 16, 0.16 + R() * 0.12, false); sp.userData.v = 0.12 + R() * 0.2; scene.add(sp); smoke.push(sp); }
  const look = new THREE.Vector3();
  return {
    scene, cam,
    update(t, line, lt) {
      fire.intensity = 12 + Math.sin(t * 9) * 3 + Math.sin(t * 23) * 2; fire2.intensity = 5 + Math.sin(t * 11 + 1) * 2; fg.material.opacity = 0.6 + Math.sin(t * 13) * 0.2;
      for (const m of straps.children) m.rotation.z = Math.sin(t * 1.3 + m.userData.ph) * 0.12;
      for (const sp of smoke) { sp.position.z += sp.userData.v * 0.016; if (sp.position.z > LEN / 2) sp.position.z = -LEN / 2; }
      if (line === 0) { const k = ease(lt / 12); cam.fov = 46; cam.position.set(0.05, 1.35, lerp(-LEN / 2 + 1.0, -LEN / 2 + 4.0, k)); look.set(0, 1.0, LEN / 2); }          // down the hold toward the light
      else if (line === 1) { const k = ease(lt / 10); cam.fov = 38; cam.position.set(0.2, 1.25, lerp(2.6, 0.4, k)); look.set(lerp(1.4, -1.2, k), 0.95, lerp(1.0, -1.0, k)); }   // across the faces
      else { const k = ease(lt / 7); cam.fov = lerp(40, 30, k); cam.position.set(0.25, 1.2, lerp(AZ + 1.6, AZ + 1.1, k)); look.set(-1.4, 0.75, AZ); }                         // his place in the webbing: empty
      cam.updateProjectionMatrix(); cam.lookAt(look);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------- outside world shared by the cockpit and the dive
function waterNormals() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), W = [];
  for (let k = 0; k < 28; k++) W.push([((R() * 40) | 0) - 20, ((R() * 40) | 0) - 20, R() * TAU, 0.5 + R()]);
  const hgt = (x, y) => { let v = 0; for (const [a, b, ph, am] of W) v += am * Math.sin((a * x + b * y) / N * TAU + ph) / (1.5 + Math.hypot(a, b)); return v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (hgt(x + 1, y) - hgt(x - 1, y)) * 9, dy = (hgt(x, y + 1) - hgt(x, y - 1)) * 9, l = Math.hypot(dx, dy, 1), o = (y * N + x) * 4; im.data[o] = (-dx / l * 0.5 + 0.5) * 255; im.data[o + 1] = (-dy / l * 0.5 + 0.5) * 255; im.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function ocean(scene, glow, puff, stormy) {
  const dome = skyDome(stormy ? 0x1b2536 : SKY.top, stormy ? 0x5d6b7c : SKY.mid, stormy ? 0x8b97a2 : SKY.bot); scene.add(dome);
  // open sea: deep blue, glossy, two layers of ripples sliding over each other, the sky and the sun reflected in it
  const wn = waterNormals(), wn2 = wn.clone(); wn.repeat.set(110, 110); wn2.repeat.set(23, 23); wn2.needsUpdate = true;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000, 1, 1), new THREE.MeshStandardMaterial({ color: stormy ? 0x16303c : 0x1a3a5c, roughness: 0.22, metalness: 0.2, normalMap: wn, normalScale: new THREE.Vector2(0.1, 0.1), envMapIntensity: 1.2 })); sea.rotation.x = -Math.PI / 2; scene.add(sea);
  sea.onBeforeRender = (r, sc, cam) => { const tt = performance.now() / 1000, T = 40000 / 110; sea.position.x = cam.position.x; sea.position.z = cam.position.z; wn.offset.set(cam.position.x / T + tt * 0.02, -cam.position.z / T + tt * 0.013); };
  const isl = new THREE.Group(), rock = M(0x4a5148, 1), jungle = M(0x24512c, 1), sand = M(0xcbb98a, 1);
  const beach = new THREE.Mesh(new THREE.CylinderGeometry(1500, 1650, 14, 40), sand); beach.position.y = 2; isl.add(beach);
  for (let k = 0; k < 26; k++) { const a = R() * TAU, r = R() * 1150, hgt = 120 + R() * 360 * (1 - r / 1500), m = new THREE.Mesh(new THREE.ConeGeometry(240 + R() * 380, hgt, 9), jungle); m.position.set(Math.cos(a) * r, hgt / 2, Math.sin(a) * r); m.rotation.y = R() * 3; isl.add(m); }
  const peak = new THREE.Mesh(new THREE.ConeGeometry(620, 980, 12), rock); peak.position.set(120, 470, -200); isl.add(peak);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(150, 240, 12), M(0x2a2624, 1)); cap.position.set(120, 850, -200); isl.add(cap);
  isl.add(sprite(puff, 0x3a3836, 900, 180, 1250, -200, 0.75, false), sprite(puff, 0x4a4846, 1300, 420, 1650, -200, 0.55, false), sprite(glow, 0xff6a20, 260, 120, 990, -200, 0.9));
  scene.add(isl);
  return { dome, sea, isl };
}

// ---------------------------------------------------------------------------------------------------------------- cockpit
const oh0 = () => tex(128, 128, (g, w, h) => { g.fillStyle = '#1a1e25'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = '#0c0f13'; g.fillRect(i * 16 + 3, j * 16 + 3, 10, 10); g.fillStyle = R() < 0.2 ? '#ffb347' : '#3a3f47'; g.fillRect(i * 16 + 6, j * 16 + 6, 4, 4); } });
function cockpit() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 2, 0.05, 30000), glow = glowTex(), puff = puffTex();
  scene.fog = new THREE.FogExp2(0xb9d2e6, 0.00006);
  const W = ocean(scene, glow, puff, false); clouds(scene, puff, 60, 0xffffff, 1500, 2600, 26000, 2600, 0.8);
  const sun = new THREE.DirectionalLight(0xfff4e0, 4.0); sun.position.set(-0.5, 0.8, 0.45); scene.add(sun); scene.add(new THREE.HemisphereLight(0xdcecff, 0x5a6470, 2.6));
  const ALT = 760, C = new THREE.Group(); C.position.y = ALT; scene.add(C);
  const dark = M(0x3a4049, 0.8), grey = M(0x6b7380, 0.8), trim = M(0x7b838f, 0.6, 0.3);
  // shell: floor, side walls, ceiling, the frame of the windscreen
  C.add(box(2.6, 0.1, 4, dark, 0, 0, 0.2), box(0.1, 1.2, 4, grey, -1.3, 0.55, 0.2), box(0.1, 1.2, 4, grey, 1.3, 0.55, 0.2), box(2.7, 0.12, 2.6, grey, 0, 2.02, -0.6));
  // closed in: liner above the side windows, posts, the solid wall behind each pilot, the rear bulkhead with its door
  const liner = M(0xb9bcc0, 0.9), dk = M(0x2b3038, 0.85);
  for (const sd of [-1, 1]) {
    C.add(box(0.12, 0.4, 4.2, liner, sd * 1.3, 1.86, 0.2), box(0.16, 0.1, 3.0, dk, sd * 1.28, 1.2, 0.5), box(0.12, 0.56, 0.1, dk, sd * 1.3, 1.44, 0.15), box(0.12, 0.56, 0.1, dk, sd * 1.3, 1.44, 0.9), box(0.12, 0.6, 1.5, liner, sd * 1.3, 1.42, -1.25));
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.42), new THREE.MeshBasicMaterial({ map: oh0() })); pl.position.set(sd * 1.235, 1.45, -1.2); pl.rotation.y = -sd * Math.PI / 2; C.add(pl);
    C.add(box(0.34, 0.16, 0.9, dk, sd * 1.1, 1.02, 0.35));                                                   // side console
  }
  C.add(box(2.7, 2.2, 0.1, liner, 0, 1.0, -1.98), box(0.78, 1.8, 0.04, M(0x8f949b, 0.7), 0, 0.95, -1.92), box(0.05, 0.14, 0.03, M(0x30343a, 0.5, 0.6), 0.3, 0.95, -1.88));
  C.add(box(2.7, 0.12, 1.2, liner, 0, 2.02, 0.75));
  const pillar = (x, lean) => { const p = box(0.09, 1.25, 0.09, dark, x, 1.55, 1.42); p.rotation.x = -0.5; p.rotation.z = lean; return p; };
  C.add(pillar(0, 0), pillar(-0.72, 0.1), pillar(0.72, -0.1), pillar(-1.28, 0.16), pillar(1.28, -0.16));
  const top = box(2.75, 0.14, 0.5, dark, 0, 2.02, 0.95); top.rotation.x = -0.35; C.add(top);
  // overhead panel
  const oh = tex(256, 256, (g, w, h) => { g.fillStyle = '#1a1e25'; g.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { g.fillStyle = '#0c0f13'; g.fillRect(i * 25 + 5, j * 25 + 5, 16, 16); g.fillStyle = R() < 0.3 ? '#ffb347' : R() < 0.5 ? '#7fe0a8' : '#d8dde4'; g.fillRect(i * 25 + 10, j * 25 + 9, 6, 8); } });
  const ohp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3), new THREE.MeshBasicMaterial({ map: oh })); ohp.rotation.x = Math.PI / 2; ohp.position.set(0, 1.95, 0.1); C.add(ohp);
  // main instrument panel with its displays, glare shield, pedestal
  const scr = tex(1024, 256, (g, w, h) => {
    g.fillStyle = '#0d1014'; g.fillRect(0, 0, w, h);
    const pfd = (x) => { g.save(); g.beginPath(); g.rect(x, 26, 150, 200); g.clip(); g.fillStyle = '#2a7fd0'; g.fillRect(x, 26, 150, 200); g.save(); g.translate(x + 75, 132); g.rotate(-0.16); g.fillStyle = '#8a5a2a'; g.fillRect(-150, 0, 300, 200); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-150, 0); g.lineTo(150, 0); for (let k = -3; k <= 3; k++) if (k) { g.moveTo(-18, k * 22); g.lineTo(18, k * 22); } g.stroke(); g.restore(); g.fillStyle = '#ffd400'; g.fillRect(x + 45, 130, 22, 4); g.fillRect(x + 83, 130, 22, 4); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, 26, 24, 200); g.fillRect(x + 126, 26, 24, 200); g.fillStyle = '#7fffa0'; g.font = '11px monospace'; for (let k = 0; k < 6; k++) { g.fillText(String(240 - k * 10), x + 2, 56 + k * 32); g.fillText(String(80 - k * 5) + '0', x + 127, 56 + k * 32); } g.restore(); };
    const nd = (x) => { g.fillStyle = '#05080b'; g.fillRect(x, 26, 150, 200); g.strokeStyle = '#3fd27a'; g.lineWidth = 1.5; for (const r of [36, 68, 96]) { g.beginPath(); g.arc(x + 75, 200, r, Math.PI, TAU); g.stroke(); } g.strokeStyle = '#e04ad0'; g.beginPath(); g.moveTo(x + 75, 200); g.lineTo(x + 75, 60); g.stroke(); g.fillStyle = '#c33'; g.beginPath(); g.ellipse(x + 78, 96, 26, 14, 0.2, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = '10px monospace'; g.fillText('TERR', x + 6, 42); };
    const eng = (x) => { g.fillStyle = '#05080b'; g.fillRect(x, 26, 190, 200); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const cx = x + 28 + i * 45, cy = 74 + j * 86; g.strokeStyle = '#cfd6dd'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 17, 0.75 * Math.PI, 2.25 * Math.PI); g.stroke(); g.strokeStyle = i === 3 ? '#ff5a3a' : '#7fffa0'; g.beginPath(); g.moveTo(cx, cy); const a = 0.9 * Math.PI + (i === 3 ? 0.25 : 1.0 + R() * 0.3); g.lineTo(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15); g.stroke(); } };
    pfd(40); nd(205); eng(417); nd(669); pfd(834);
  });
  const panelM = new THREE.MeshBasicMaterial({ map: scr });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), panelM); panel.position.set(0, 0.95, 1.14); panel.rotation.y = Math.PI; panel.rotation.x = 0.22; C.add(panel);
  C.add(box(2.55, 0.62, 0.1, dark, 0, 0.92, 1.24)); const shield = box(2.6, 0.06, 0.5, dark, 0, 1.27, 1.12); shield.rotation.x = 0.06; C.add(shield);
  C.add(box(0.5, 0.62, 1.35, trim, 0, 0.36, 0.42)); for (const x of [-0.12, -0.04, 0.04, 0.12]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), M(0xd8dde4, 0.3, 0.8)); l.position.set(x, 0.76, 0.55); l.rotation.x = -0.5; C.add(l); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M(0x111111, 0.4)); kn.position.set(x, 0.86, 0.5); C.add(kn); }
  const master = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.06), new THREE.MeshBasicMaterial({ color: 0x401010 })); master.position.set(-0.38, 1.21, 1.1); master.rotation.y = Math.PI; C.add(master);
  const warn = new THREE.PointLight(0xff2a1a, 0, 4, 1.5); warn.position.set(0, 1.3, 0.6); C.add(warn); const inst = new THREE.PointLight(0xcfe4ff, 5, 4, 1.4); inst.position.set(0, 1.75, -0.2); C.add(inst);
  // the two pilots, asleep in their seats (uniformed, four stripes on the left, three on the right)
  const heads = [];
  for (const [x, who, tilt, nod] of [[-0.6, 'pilot_male_01', 0.5, 0.3], [0.6, 'pilot_male_02', -0.35, 0.5]]) {
    C.add(makeSeats([{ x, z: -0.2 }]));
    const p = person(who, { pose: 'sleep', loll: tilt, nod }); if (p) { p.position.set(x, 0, -0.18); C.add(p); }
    heads.push({ h: new THREE.Object3D(), nod, tilt });
  }

  const look = new THREE.Vector3();
  return {
    scene, cam,
    update(t, line, lt) {
      // the island grows in the windscreen; from the alarm on, the nose is down and it fills the view
      const D = line < 2 ? lerp(16000, 12000, sat(t / 22)) : line === 2 ? lerp(9000, 6500, sat(lt / 5)) : lerp(5600, 3000, sat(lt / 6));
      W.isl.position.set(120, 0, D); W.dome.position.set(0, ALT, 0);
      const alarm = line >= 2, flash = alarm && (t * 2.6) % 1 < 0.5; warn.intensity = flash ? 5 : 0; master.material.color.setHex(flash ? 0xff3a2a : 0x401010);
      C.rotation.x = alarm ? lerp(0, 0.1, ease(line === 2 ? lt / 6 : 1)) + (line === 3 ? Math.sin(t * 17) * 0.004 : 0) : 0; C.rotation.z = alarm ? Math.sin(t * 0.8) * 0.03 : Math.sin(t * 0.4) * 0.008;
      heads[0].h.rotation.x = heads[0].nod + Math.sin(t * 0.9) * 0.02; heads[1].h.rotation.x = line === 3 ? lerp(heads[1].nod, -0.1, ease(lt / 0.6)) : heads[1].nod + Math.sin(t * 0.8 + 1) * 0.02;
      const p = new THREE.Vector3(), q = new THREE.Vector3();
      if (line === 0) { const k = ease(lt / 9); p.set(0, 1.62, lerp(-1.7, -1.35, k)); q.set(0, 1.1, 2); cam.fov = 60; }
      else if (line === 1) { const k = ease(lt / 9); p.set(lerp(0.15, -0.05, k), 1.5, lerp(-1.0, -0.82, k)); q.set(-0.55, 1.42, -0.2); cam.fov = 40; }
      else if (line === 2) { p.set(0, 1.6, -1.3); q.set(-0.1, 1.1, 2); cam.fov = 58; }
      else { const k = ease(lt / 5); p.set(lerp(-0.1, 0.05, k), 1.6, -1.2); q.set(0.5, 1.3, 1.2); cam.fov = 54; }
      C.updateMatrixWorld(); cam.position.copy(C.localToWorld(p)); look.copy(C.localToWorld(q)); cam.up.set(0, 1, 0).applyQuaternion(C.quaternion); cam.updateProjectionMatrix(); cam.lookAt(look);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------- the dive
function dive() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 2, 0.5, 40000), glow = glowTex(), puff = puffTex();
  scene.fog = new THREE.FogExp2(SKY.fog, 0.00011); scene.environment = skyEnv(SKY.top, SKY.mid, SKY.bot); scene.environmentIntensity = 0.6;
  const W = ocean(scene, glow, puff, false); W.isl.visible = false; clouds(scene, puff, 80, 0xffd9c8, 700, 2300, 20000, 2400, 0.75);
  const sun = new THREE.DirectionalLight(SKY.sun, 4.4); sun.position.set(-0.7, 0.3, -0.5); scene.add(sun); scene.add(new THREE.HemisphereLight(SKY.hemiSky, 0x5f5a68, 2.2));
  const plane = buildPlane({ healthy: true }); scene.add(plane.root); const P = plane.root;
  const fire = sprite(glow, 0xff5a10, 9, 0, 0, 0, 0), fire2 = sprite(glow, 0xffc040, 4, 0, 0, 0, 0), flash = sprite(glow, 0xfff2c0, 60, 0, 0, 0, 0); scene.add(fire, fire2, flash);
  const trail = []; for (let i = 0; i < 60; i++) { const s = sprite(puff, 0x1c1b1a, 6, 0, -999, 0, 0, false); scene.add(s); trail.push({ s, age: 99 }); }
  // a skein of geese crossing the flight path: body, neck, two wings that beat, flying their own course at their own speed
  const TH = 3.0, VB = new THREE.Vector3(0.9, 0.04, 0.34).normalize().multiplyScalar(19), EH = new THREE.Vector3(Math.sin(0.3 * TH) * 6 + 10.4, 1901.0, 400 + TH * 105 + 8.2);      // (the transport's outer port engine, high on the wing)
  const birds = []; { const bm = M(0x4a4038, 0.9), wm = M(0x2c2622, 0.9, 0, { side: THREE.DoubleSide }), white = M(0xd8d4cc, 0.9);
    const bodyG = new THREE.SphereGeometry(0.16, 10, 8).scale(1, 0.9, 2.6), neckG = new THREE.CylinderGeometry(0.035, 0.05, 0.42, 6).rotateX(Math.PI / 2 - 0.25).translate(0, 0.06, 0.55), headG = new THREE.SphereGeometry(0.06, 8, 6).scale(1, 1, 1.5).translate(0, 0.12, 0.78), tailG = new THREE.ConeGeometry(0.1, 0.3, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
    const wingG = new THREE.BufferGeometry(); wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.22, 0.75, 0, 0.12, 0.7, 0, -0.14, 0, 0, 0.22, 0.7, 0, -0.14, 0, 0, -0.2, 0.75, 0, 0.12, 1.5, 0, -0.1, 0.7, 0, -0.14], 3)); wingG.computeVertexNormals();
    const fwd = VB.clone().normalize(), side = new THREE.Vector3(fwd.z, 0, -fwd.x);
    for (let k = 0; k < 11; k++) { const g = new THREE.Group(); g.add(new THREE.Mesh(bodyG, bm), new THREE.Mesh(neckG, bm), new THREE.Mesh(headG, M(0x1c1a18, 0.8)), new THREE.Mesh(tailG, white)); const wl = new THREE.Mesh(wingG, wm), wr = new THREE.Mesh(wingG, wm); wr.scale.x = -1; g.add(wl, wr);
      const row = Math.ceil(k / 2), sd = k % 2 ? 1 : -1, off = fwd.clone().multiplyScalar(-row * 2.4).addScaledVector(side, sd * row * 1.9); off.y = (k % 3 - 1) * 0.5 - (k ? 0.2 : 0);
      g.rotation.y = Math.atan2(fwd.x, fwd.z); g.scale.setScalar(1.25); scene.add(g); birds.push({ g, wl, wr, off, ph: R() * 6, eaten: k < 3 }); } }
  const deb = []; for (let k = 0; k < 10; k++) { const d = box(0.3 + R() * 0.5, 0.05, 0.2 + R() * 0.4, M(0x8a8f96, 0.5, 0.6)); d.visible = false; scene.add(d); deb.push({ d, v: new THREE.Vector3() }); }
  let ti = 0, acc = 0, y = 1900, hit = false, fan = 1; const look = new THREE.Vector3(), e = new THREE.Vector3(), off = new THREE.Vector3(), q0 = new THREE.Vector3();
  return {
    scene, cam,
    update(t, line, lt, dt) {
      if (t < 0.1) { y = 1900; hit = false; fan = 1; for (const q of trail) q.age = 99; for (const q of deb) q.d.visible = false; }
      const td = Math.max(0, t - TH), v = 105, pitch = td <= 0 ? 0 : lerp(0.02, 0.42, ease(sat(td / 7))), roll = td <= 0 ? Math.sin(t * 0.5) * 0.02 : lerp(0, 0.34, ease(sat(td / 5))) + Math.sin(t * 1.1) * 0.06;
      y = Math.max(160, y - v * Math.sin(pitch) * dt); const z = 400 + t * v;
      if (hit) fan = Math.max(0, fan - dt * 2.4);                                                              // the fan of the struck engine winds down and stops
      plane.props.forEach((p, i) => { p.g.rotation.z += p.rate * dt * (i === 3 ? fan : 1); });
      P.position.set(Math.sin(t * 0.3) * 6, y, z); P.rotation.set(pitch, hit ? Math.sin(t * 0.7) * 0.05 : 0, roll + (hit ? Math.sin(t * 19) * 0.006 : 0), 'YXZ'); P.updateMatrixWorld();
      e.set(10.4, 1.0, 3.4).applyMatrix4(P.matrixWorld);                                                       // the outer port engine
      for (const b of birds) { b.g.visible = !(b.eaten && t >= TH); b.g.position.copy(EH).addScaledVector(VB, t - TH).add(b.off); const f = Math.sin(t * 15 + b.ph) * 0.75; b.wl.rotation.z = f; b.wr.rotation.z = -f; b.g.position.y += Math.sin(t * 15 + b.ph + 1.5) * 0.05; }
      if (t >= TH && !hit) { hit = true; plane.eng[3].g.traverse((n) => { if (n.isMesh && n.material.color) { n.material = n.material.clone(); n.material.color.multiplyScalar(0.16); n.material.roughness = 1; n.material.metalness = 0; n.material.envMapIntensity = 0; } }); for (const q of deb) { q.d.visible = true; q.d.position.copy(e); q.v.set((R() - 0.5) * 30, R() * 14, v * 0.7 - R() * 50); } }
      const fl = 0.8 + 0.4 * Math.sin(t * 31) * Math.sin(t * 17), burn = hit ? Math.min(1, td / 0.2) : 0;
      fire.position.copy(e); fire2.position.copy(e); flash.position.copy(e); fire.material.opacity = burn; fire2.material.opacity = burn; fire.scale.setScalar((6 + Math.min(5, td * 2)) * fl); fire2.scale.setScalar(3.4 * fl); flash.material.opacity = hit ? Math.max(0, 1 - td / 0.5) : 0; flash.scale.setScalar(60 + td * 120);
      if (hit) { acc += dt; if (acc > 0.03) { acc = 0; const q = trail[ti++ % trail.length]; q.age = 0; q.s.position.copy(e); } }
      for (const q of trail) { q.age += dt; const k = q.age / 2.4; q.s.material.opacity = k < 1 ? 0.8 * (1 - k) : 0; q.s.scale.setScalar(5 + q.age * 18); q.s.position.y += dt * 3; }
      for (const q of deb) if (q.d.visible) { q.v.y -= 9.8 * dt; q.d.position.addScaledVector(q.v, dt); q.d.rotation.x += dt * 7; q.d.rotation.z += dt * 5; }
      const sh = hit ? Math.sin(t * 23) * 0.16 * Math.max(0.35, 1 - td / 2) + (td < 0.5 ? Math.sin(t * 90) * 0.5 * (1 - td / 0.5) : 0) : 0;
      if (t < TH + 0.55) { off.set(7.5 - t * 0.4, 4.4, -10.5 + t * 0.6); cam.fov = 48; look.copy(P.position).add(q0.set(9.5, 1.2, 60)); }               // over the wing, behind the engine, looking where it is going: the geese come out of the haze
      else { const u = t - TH - 0.55; off.set(17 + u * 1.6, -2.5 + u * 0.5, 26 - u * 3.2); cam.fov = 40; look.copy(e); }           // outside: the engine burning, the aircraft rolling away
      cam.position.copy(P.position).add(off); cam.position.y += sh; cam.updateProjectionMatrix(); cam.lookAt(look); W.dome.position.copy(cam.position);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------- the temple film
// Played when the survivor first tries the temple door. Seven shots, one per line of CUTS.temple: the sealed temple, the empty
// village (nobody lives here), the seal, the five shards, the altar, the seal breaking, and the lost world beyond the gateway.
function temple() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 2, 0.1, 14000), glow = glowTex(), puff = puffTex();
  scene.fog = new THREE.Fog(SKY.fog, 60, 900); scene.add(skyDome(SKY.top, SKY.mid, SKY.bot));
  scene.add(new THREE.HemisphereLight(SKY.hemiSky, SKY.hemiGround, 0.95));
  const sun = new THREE.DirectionalLight(SKY.sun, 2.4); sun.position.set(-60, 55, 80); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.far = 260; scene.add(sun); scene.add(sun.target);
  const stoneT = tex(256, 256, (g) => { g.fillStyle = '#8b867c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 100 + R() * 70 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 12},${0.25 + R() * 0.3})`; g.fillRect(R() * 256, R() * 256, 1 + R() * 3, 1 + R() * 3); } g.strokeStyle = 'rgba(40,36,30,0.55)'; g.lineWidth = 2; for (let y = 0; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); for (let x = (y / 32 % 2) * 32; x < 256; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } } for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,84,44,${0.1 + R() * 0.25})`; g.beginPath(); g.ellipse(R() * 256, R() * 256, 6 + R() * 18, 4 + R() * 10, R() * 3, 0, 7); g.fill(); } }, [3, 1]);
  const stone = M(0xffffff, 0.95, 0, { map: stoneT }), stoneD = M(0x57534c, 1), moss = M(0x4d6a37, 1), grass = M(0x5f7a3c, 1), dark = M(0x0c0d0e, 1), chainM = M(0x2a2622, 0.6, 0.7), wood = M(0x5b4028, 0.95);
  const SOCK = [0xffa53a, 0x5ad0ff, 0x9a86ff, 0x6dff8e, 0xff6ad0];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), grass); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const tree = (x, z, h, c = 0x24391f) => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, h * 0.45, 6), M(0x3a2a1c, 1)); tr.position.y = h * 0.22; g.add(tr); for (let i = 0; i < 3; i++) { const cn = new THREE.Mesh(new THREE.ConeGeometry(h * (0.3 - i * 0.07), h * 0.42, 7), M(c, 1)); cn.position.y = h * (0.45 + i * 0.2); g.add(cn); } g.position.set(x, 0, z); scene.add(g); return g; };
  // ---- A: the temple (at the origin, stairs and door facing +z)
  const T = new THREE.Group(); scene.add(T);
  for (let i = 0; i < 5; i++) { const w = 30 - i * 4.6; const b = box(w, 1.6, w, stone, 0, 0.8 + i * 1.6, -w / 2 + 15 - i * 0.2); T.add(b); if (i % 2 === 0) T.add(box(w + 0.3, 0.14, w + 0.3, moss, 0, 1.62 + i * 1.6, -w / 2 + 15 - i * 0.2)); }
  for (let i = 0; i < 20; i++) T.add(box(5, 0.4, 0.62, stoneD, 0, 0.2 + i * 0.4, 21.5 - i * 0.62));
  const TOP = 8;
  for (const sx of [-1, 1]) { T.add(box(1.1, 6.4, 1.1, stone, sx * 3.0, TOP + 3.2, 8)); T.add(box(0.7, 2.6, 0.7, stoneD, sx * 5.4, TOP + 1.3, 11)); const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.35, 0.4, 10), chainM); bowl.position.set(sx * 5.4, TOP + 2.8, 11); T.add(bowl); }
  T.add(box(8.6, 1.2, 1.4, stone, 0, TOP + 7.0, 8)); T.add(box(6.4, 5.6, 0.5, stoneD, 0, TOP + 3.2, 7.5));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.24, 10, 40), stone); ring.position.set(0, TOP + 3.1, 7.9); T.add(ring);
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 1.82, 0.2, 40), M(0x35322d, 1)); slab.rotation.x = Math.PI / 2; slab.position.set(0, TOP + 3.1, 7.95); T.add(slab);
  const chains = [0.62, -0.62].map((a) => { const c = box(4.2, 0.14, 0.1, chainM, 0, TOP + 3.1, 8.12); c.rotation.z = a; T.add(c); return c; });
  const lock = box(0.5, 0.56, 0.2, chainM, 0, TOP + 3.1, 8.2); T.add(lock);
  const sig = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.2, 24), new THREE.MeshBasicMaterial({ color: 0xff3a22 })); sig.position.set(0, TOP + 3.1, 8.32); T.add(sig);
  const sigGlow = sprite(glow, 0xff3a22, 3.2, 0, TOP + 3.1, 8.4, 0.7); T.add(sigGlow);
  const socks = [0, 1, 2, 3, 4].map((i) => { const a = Math.PI / 2 + i / 5 * Math.PI * 2, m = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: 0x1c1614 })); m.position.set(Math.cos(a) * 1.3, TOP + 3.1 + Math.sin(a) * 1.3, 8.1); T.add(m); return m; });
  const portal = new THREE.Mesh(new THREE.CircleGeometry(1.8, 40), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0 })); portal.position.set(0, TOP + 3.1, 7.98); T.add(portal);
  const portalGlow = sprite(glow, 0xffd27a, 12, 0, TOP + 3.1, 8.6, 0); T.add(portalGlow);
  const portalLight = new THREE.PointLight(0xffd08a, 0, 40, 1.6); portalLight.position.set(0, TOP + 3.1, 10); T.add(portalLight);
  // the altar before the door, five sockets in its top
  T.add(box(3.4, 1.0, 1.5, stone, 0, TOP + 0.5, 12)); T.add(box(3.7, 0.14, 1.8, stoneD, 0, TOP + 1.05, 12));
  const altarGems = [0, 1, 2, 3, 4].map((i) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: SOCK[i] })); m.scale.y = 1.5; m.position.set(-1.3 + i * 0.65, TOP + 4, 12); m.visible = false; T.add(m); const gl = sprite(glow, SOCK[i], 1.6, 0, 0, 0, 0.8); m.add(gl); return m; });
  shade(T);
  for (let i = 0; i < 46; i++) { const a = R() * 6.283, r = 34 + R() * 150; if (Math.abs(Math.cos(a) * r) < 9 && Math.sin(a) > 0) continue; tree(Math.cos(a) * r, Math.sin(a) * r, 9 + R() * 9); }
  const vol = new THREE.Mesh(new THREE.ConeGeometry(260, 300, 18, 1, true), M(0x4b4350, 1)); vol.position.set(-520, 150, -900); scene.add(vol); scene.add(sprite(glow, 0xff7a3a, 160, -520, 305, -900, 0.55)); for (let i = 0; i < 6; i++) scene.add(sprite(puff, 0x4a4648, 110 + i * 26, -520 + i * 34, 330 + i * 50, -900, 0.45, false));
  // ---- B: the empty village (x = 400): roofless stone huts, a cold hearth, a fallen cart, nobody
  const V = new THREE.Group(); V.position.x = 400; scene.add(V);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.3, r = 13 + (i % 3) * 5, x = Math.cos(a) * r, z = Math.sin(a) * r, h = new THREE.Group(), w = 4 + R() * 2, d = 3.4 + R() * 1.5; for (const [bw, bd, bx, bz, hh] of [[w, 0.4, 0, -d / 2, 2.2 + R()], [w, 0.4, 0, d / 2, 1.2 + R() * 1.4], [0.4, d, -w / 2, 0, 2 + R()], [0.4, d, w / 2, 0, 0.8 + R() * 1.6]]) h.add(box(bw, hh, bd, stone, bx, hh / 2, bz)); h.add(box(0.9, 0.5, 0.7, stoneD, w * 0.2, 0.25, d * 0.9)); { const beam = box(w * 0.7, 0.12, 0.2, wood, 0, 1.2, 0); beam.rotation.set(0.2, 0.5, 0.35); h.add(beam); } h.position.set(x, 0, z); h.rotation.y = -a + 1.57; V.add(h); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; V.add(box(0.5, 0.3, 0.4, stoneD, Math.cos(a) * 1.1, 0.15, Math.sin(a) * 1.1)); } V.add(box(1.4, 0.12, 0.2, dark, 0, 0.1, 0)); V.add(box(0.2, 0.12, 1.2, dark, 0.1, 0.12, 0));
  { const cart = new THREE.Group(); cart.add(box(2.4, 0.16, 1.3, wood, 0, 0.7, 0)); cart.add(box(2.4, 0.5, 0.1, wood, 0, 1.0, 0.6)); const wh = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 6, 16), wood); wh.position.set(0.6, 0.55, -0.72); cart.add(wh); cart.rotation.z = 0.38; cart.position.set(5, 0.2, 3); V.add(cart); }
  for (let i = 0; i < 10; i++) V.add(box(0.4 + R(), 0.3 + R() * 0.4, 0.4 + R(), moss, (R() - 0.5) * 40, 0.2, (R() - 0.5) * 40));
  // what the years left: a dry well, fallen columns, broken jars, grass grown through the doorways, crows on the walls
  { const well = new THREE.Group(); const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 14, 1, true), stone); rim.position.y = 0.45; well.add(rim); for (const sx of [-1, 1]) well.add(box(0.14, 2.2, 0.14, wood, sx * 1.0, 1.1, 0)); const bm = box(2.4, 0.14, 0.14, wood, 0, 2.2, 0); bm.rotation.z = 0.12; well.add(bm); well.position.set(-4, 0, 5); V.add(well); }
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 4 + R() * 3, 10), stone); c.rotation.set(0, R() * 3, Math.PI / 2 - 0.08); c.position.set(-10 + i * 6 + R() * 3, 0.45, -3 + R() * 10); V.add(c); }
  for (let i = 0; i < 9; i++) { const j = new THREE.Mesh(new THREE.SphereGeometry(0.3 + R() * 0.2, 10, 8, 0, 6.283, 0.6, 2.2), M(0x9a5a34, 0.9, 0, { side: THREE.DoubleSide })); j.position.set((R() - 0.5) * 26, 0.25, (R() - 0.5) * 22); j.rotation.set(R() * 1.5, R() * 3, R() * 1.5); V.add(j); }
  { const tg = [], tm = M(0x74813f, 1); for (let i = 0; i < 700; i++) { const g = new THREE.ConeGeometry(0.035, 0.3 + R() * 0.45, 3); g.translate((R() - 0.5) * 60, 0.2, (R() - 0.5) * 50); tg.push(g); } V.add(new THREE.Mesh(mergeGeo(tg), tm)); }
  const crows = []; for (let i = 0; i < 4; i++) { const c = new THREE.Group(); c.add(box(0.34, 0.16, 0.14, dark, 0, 0.1, 0)); c.add(box(0.12, 0.12, 0.1, dark, 0.2, 0.22, 0)); const a = i / 7 * 6.283 + 0.3 + i * 1.8, r = 13 + ((i * 2) % 3) * 5; c.position.set(Math.cos(a) * r, 2.6 + (i % 2) * 0.6, Math.sin(a) * r); V.add(c); crows.push(c); }
  const vSun = sprite(glow, 0xffe2b0, 90, 400 + 60, 16, -170, 0.95); scene.add(vSun);
  shade(V); for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = 30 + R() * 90; tree(400 + Math.cos(a) * r, Math.sin(a) * r, 9 + R() * 8); }
  const dust = []; for (let i = 0; i < 10; i++) { const sp = sprite(puff, 0xd8c6b4, 7 + R() * 6, 400 + (R() - 0.5) * 50, 0.8 + R() * 2, (R() - 0.5) * 40, 0.12, false); scene.add(sp); dust.push(sp); }
  // ---- C: the five shards (x = 800), shown against the dark
  const C = new THREE.Group(); C.position.set(800, 40, 0); scene.add(C); C.add(box(60, 40, 0.5, dark, 0, 0, -6));
  const shards = [0, 1, 2, 3, 4].map((i) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.25, metalness: 0.1, emissive: SOCK[i], emissiveIntensity: 0 })); m.scale.y = 1.7; m.position.set((i - 2) * 1.9, Math.sin(i * 1.3) * 0.25, 0); C.add(m); const gl = sprite(glow, SOCK[i], 3.4, 0, 0, 0.2, 0); m.add(gl); m.userData.gl = gl; return m; });
  // ---- D: the lost world (x = 1200): giant ferns, mist, something very large walking through the light
  const Dz = new THREE.Group(); Dz.position.x = 1200; scene.add(Dz);
  const sil = new THREE.MeshBasicMaterial({ color: 0x1a1f1a }), silFar = new THREE.MeshBasicMaterial({ color: 0x4a5340 });
  for (let i = 0; i < 40; i++) { const z = -20 - R() * 120, x = (R() - 0.5) * 220, h = 14 + R() * 22, g = new THREE.Group(), mt = z < -70 ? silFar : sil; const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, h, 6), mt); tr.position.y = h / 2; g.add(tr); for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(1.2, 9, 4), mt); f.position.y = h; f.rotation.set(0, 0, 1.15 + R() * 0.3); const pv = new THREE.Group(); pv.rotation.y = k / 7 * 6.283; pv.position.y = 0; f.position.x = -4; pv.add(f); g.add(pv); } g.position.set(x, 0, z); Dz.add(g); }
  const dino = new THREE.Group(); { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), sil); b.scale.set(7, 3.4, 3); b.position.y = 8; dino.add(b); for (let i = 0; i < 9; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), sil); const u = i / 8; n.scale.setScalar(1.7 - u * 0.9); n.position.set(6 + u * 7, 9 + u * u * 11, 0); dino.add(n); } const hd = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), sil); hd.scale.set(1.6, 0.8, 0.8); hd.position.set(14.2, 20.2, 0); dino.add(hd); for (let i = 0; i < 9; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), sil); const u = i / 8; n.scale.setScalar(1.6 - u * 1.4); n.position.set(-6 - u * 9, 8 - u * 3.5, 0); dino.add(n); } dino.userData.legs = [[4, 1.3], [4, -1.3], [-4, 1.3], [-4, -1.3]].map(([x, z]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 7, 8), sil); l.geometry.translate(0, -3.5, 0); l.position.set(x, 7, z); dino.add(l); return l; }); }
  dino.position.set(-70, 0, -46); Dz.add(dino);
  const backGlow = sprite(glow, 0xffe6b0, 420, 1200, 46, -190, 1); scene.add(backGlow);
  const mist = []; for (let i = 0; i < 14; i++) { const sp = sprite(puff, 0xe6dcc0, 40 + R() * 40, 1200 + (R() - 0.5) * 200, 3 + R() * 9, -20 - R() * 90, 0.22, false); scene.add(sp); mist.push(sp); }
  const birds = []; for (let i = 0; i < 5; i++) { const b = new THREE.Group(); for (const s of [-1, 1]) { const w = box(2.4, 0.06, 0.8, sil, s * 1.2, 0, 0); b.add(w); } b.position.set(1200 - 40 + i * 9, 34 + (i % 2) * 4, -70 - i * 5); scene.add(b); birds.push(b); }
  // ---- grandeur for the temple: a colonnade up the stairs, standing guardians, fires in the bowls, the sun behind the lintel with
  // shafts of light, mountains all round and mist at its foot
  const gold = M(0xb89548, 0.45, 0.7);
  for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 7 + i * 0.2, 12), stone); col.position.set(sx * 5.2, 3.5 + i * 1.28, 23 - i * 2.5); T.add(col); const cap = box(1.7, 0.4, 1.7, stoneD, sx * 5.2, 7.2 + i * 1.4, 23 - i * 2.5); T.add(cap); const orb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), gold); orb.position.set(sx * 5.2, 7.75 + i * 1.4, 23 - i * 2.5); T.add(orb); }
  for (const sx of [-1, 1]) { const st = new THREE.Group(); st.add(box(2.6, 1.2, 2.6, stoneD, 0, 0.6, 0)); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, 9, 10), stone); body.position.y = 5.7; st.add(body); const sh = box(3.6, 1.0, 1.5, stone, 0, 9.6, 0); st.add(sh); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), stone); hd.position.y = 11.2; st.add(hd); const halo = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.09, 8, 30), gold); halo.position.set(0, 11.3, -0.3); st.add(halo); st.position.set(sx * 13.5, 0, 27); T.add(st); }
  T.add(box(9.4, 0.5, 2.0, gold, 0, TOP + 7.85, 8)); for (let i = 0; i < 5; i++) T.add(box(0.5, 0.9 + (i === 2 ? 0.9 : 0), 0.5, gold, (i - 2) * 1.9, TOP + 8.5 + (i === 2 ? 0.45 : 0), 8));
  shade(T);
  const fires = []; for (const sx of [-1, 1]) { const f = sprite(glow, 0xff9a3a, 3.2, sx * 5.4, TOP + 3.5, 11, 0.95); T.add(f); fires.push(f); const fl = new THREE.PointLight(0xff9a48, 30, 22, 1.8); fl.position.set(sx * 5.4, TOP + 3.6, 11.3); T.add(fl); fires.push(fl); }
  const sunDisc = sprite(glow, 0xfff0c8, 150, 0, 34, -160, 1); scene.add(sunDisc);
  const shafts = []; for (let i = 0; i < 9; i++) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(3 + R() * 5, 150), new THREE.MeshBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); sh.position.set(0, 34, -60); sh.rotation.z = (i - 4) * 0.2; sh.userData.r = sh.rotation.z; scene.add(sh); shafts.push(sh); }
  const Mts = new THREE.Group(); scene.add(Mts);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + 0.2, r = 620 + R() * 240, h = 150 + R() * 210; if (Math.abs(a - 4.25) < 0.35) continue; const mt = new THREE.Mesh(new THREE.ConeGeometry(h * 1.15, h, 7), M(i % 2 ? 0x5a5266 : 0x6b6072, 1)); mt.position.set(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r); mt.rotation.y = R() * 3; Mts.add(mt); }
  const tMist = []; for (let i = 0; i < 16; i++) { const sp = sprite(puff, 0xf2e3d2, 26 + R() * 26, (R() - 0.5) * 120, 1 + R() * 4, 6 + (R() - 0.5) * 70, 0.16, false); scene.add(sp); tMist.push(sp); }
  const flock = []; for (let i = 0; i < 9; i++) { const b = new THREE.Group(); for (const sgn of [-1, 1]) b.add(box(0.9, 0.03, 0.3, dark, sgn * 0.45, 0, 0)); b.position.set(-40 + i * 4 + R() * 3, 26 + R() * 8, -10 - R() * 20); scene.add(b); flock.push(b); }
  // shock ring and sky beam for the moment the seal breaks
  const ringFx = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 48), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); ringFx.position.set(0, TOP + 3.1, 8.5); T.add(ringFx);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 400, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.set(0, TOP + 200, 6); T.add(beam);
  // starfield behind the shards
  { const n = 500, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (R() - 0.5) * 60; pos[i * 3 + 1] = (R() - 0.5) * 30; pos[i * 3 + 2] = -5.5 + R() * 1.5; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); C.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 0.07, transparent: true, opacity: 0.8, fog: false }))); }
  // ---- E: the one in the light (x = -1200, high in white-gold nothing). A tall robed shape with no face: only its outline against the
  // glare, a ring of light behind where a head would be, rays turning slowly round it. Seen from below.
  const E = new THREE.Group(); E.position.set(-1200, 300, 0); scene.add(E);
  const shadowM = new THREE.MeshBasicMaterial({ color: 0x0b0906, fog: false });
  const fig = new THREE.Group(); E.add(fig);
  { const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.75, 4.6, 24), shadowM); robe.position.y = 2.3; fig.add(robe);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.78, 16, 12), shadowM); chest.scale.set(1.25, 1, 0.8); chest.position.y = 4.55; fig.add(chest);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), shadowM); hood.scale.set(1, 1.18, 1); hood.position.y = 5.55; fig.add(hood);
    const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.1, 16), shadowM); cowl.position.y = 5.75; fig.add(cowl);
    fig.userData.arms = [-1, 1].map((sx) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.62, 2.7, 12), shadowM); a.geometry.translate(0, -1.3, 0); a.position.set(sx * 0.9, 4.75, 0); a.rotation.z = sx * 0.35; fig.add(a); return a; });
    for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.2), shadowM); f.position.set((i - 3) * 0.36, 1.2, 0.1); f.rotation.z = (i - 3) * 0.05; f.material = shadowM; fig.add(f); } }
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.4, 64), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false, side: THREE.DoubleSide })); halo.position.set(0, 5.6, -0.8); E.add(halo);
  const haloGlow = sprite(glow, 0xfff1c4, 15, 0, 5.2, -1.5, 0.7); haloGlow.material.fog = false; E.add(haloGlow);
  const bigGlow = sprite(glow, 0xfff0c0, 30, 0, 6, -6, 0.55); bigGlow.material.fog = false; E.add(bigGlow);
  { const bt = tex(256, 256, (g) => { const r = g.createRadialGradient(128, 118, 4, 128, 128, 128); r.addColorStop(0, '#ffe7a0'); r.addColorStop(0.2, '#eebc58'); r.addColorStop(0.48, '#c4852c'); r.addColorStop(0.8, '#6e4318'); r.addColorStop(1, '#2c1a0a'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(260, 150), new THREE.MeshBasicMaterial({ map: bt, fog: false })); back.position.set(0, 10, -40); E.add(back); }
  const rays = []; for (let i = 0; i < 18; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + R() * 1.6, 90), new THREE.MeshBasicMaterial({ color: 0xfff3cf, transparent: true, opacity: 0.07 + R() * 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); const pv = new THREE.Group(); pv.position.set(0, 5.4, -2.5); r.position.y = 45; pv.rotation.z = i / 18 * 6.283; pv.add(r); E.add(pv); rays.push(pv); }
  const motes = []; for (let i = 0; i < 60; i++) { const m = sprite(glow, 0xfff2c8, 0.14 + R() * 0.3, (R() - 0.5) * 30, R() * 14, (R() - 0.5) * 12 + 2, 0.8); m.material.fog = false; m.userData.v = 0.2 + R() * 0.5; E.add(m); motes.push(m); }
  const floorE = new THREE.Mesh(new THREE.CircleGeometry(60, 40), new THREE.MeshBasicMaterial({ color: 0x9a6a26, fog: false })); floorE.rotation.x = -Math.PI / 2; floorE.position.y = -0.02; E.add(floorE);
  const figShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 30), new THREE.MeshBasicMaterial({ color: 0x3a2c14, transparent: true, opacity: 0.55, fog: false })); figShadow.rotation.x = -Math.PI / 2; figShadow.position.set(0, 0.01, 15); E.add(figShadow);
  const look = new THREE.Vector3(), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;
  const GY = TOP + 3.1;
  return {
    scene, cam,
    update(t, ln, lt) {
      // script lines -> shots:  0,1,2 the one in the light (he asks, it answers) · 3 the empty village · 4 the seal · 5 the five shards ·
      // 6 the altar · 7 the seal breaks · 8 the lost world · 9 the one in the light again, and it lets him go
      const inLight = ln <= 2 || ln >= 9, line = inLight ? -1 : ln - 2;      // line: 1 village, 2 seal, 3 shards, 4 altar, 5 breaks, 6 lost world
      const pulse = 0.6 + 0.4 * Math.sin(t * 2.4); sig.material.color.setRGB(1 * pulse, 0.23 * pulse, 0.13 * pulse); sigGlow.material.opacity = 0.35 + 0.35 * pulse;
      for (const d of dust) { d.position.x += 0.02; d.material.opacity = 0.1 + 0.05 * Math.sin(t * 0.7 + d.position.z); }
      for (const m of mist) m.position.x += 0.012; for (const m of tMist) { m.position.x += 0.01; if (m.position.x > 70) m.position.x = -70; }
      fires.forEach((f, i) => { if (f.isSprite) { f.material.opacity = 0.75 + 0.2 * Math.sin(t * 13 + i); f.scale.setScalar(3 + 0.5 * Math.sin(t * 9 + i * 2)); } else f.intensity = 26 + 8 * Math.sin(t * 11 + i); });
      shafts.forEach((sh, i) => { sh.rotation.z = sh.userData.r + Math.sin(t * 0.15 + i) * 0.04; sh.material.opacity = 0.05 + 0.03 * Math.sin(t * 0.4 + i * 1.7); });
      flock.forEach((b, i) => { b.position.x += 0.05; if (b.position.x > 60) b.position.x = -60; b.children.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * Math.sin(t * 6 + i) * 0.6; }); });
      E.visible = inLight; T.visible = !inLight; sunDisc.visible = !inLight && line !== 3 && line !== 6; for (const sh of shafts) sh.visible = sunDisc.visible; for (const m of tMist) m.visible = !inLight && line !== 3 && line !== 6 && line !== 1;
      backGlow.visible = line >= 6; Dz.visible = line >= 6; V.visible = line === 1; C.visible = line === 3; Mts.visible = !inLight && line !== 1 && line !== 6; vSun.visible = line === 1;
      crows.forEach((c, i) => { c.rotation.y = Math.sin(t * 0.7 + i * 2) * 0.6; c.position.y += Math.sin(t * 6 + i) * 0.0008; });
      let fogN = 60, fogF = 900, fogC = SKY.fog; sun.target.position.set(0, 0, 0); sun.position.set(-60, 55, 80);
      const opened = line >= 5 ? ease((line > 5 ? 9 : lt - 0.6) / 2.6) : 0;
      slab.visible = opened < 1; slab.scale.set(1 - opened * 0.999, 1, 1 - opened * 0.999); sig.visible = sigGlow.visible = lock.visible = opened < 0.15;
      chains.forEach((c, i) => { c.visible = opened < 0.9; c.position.y = GY - opened * opened * 7; c.rotation.z = (i ? -0.62 : 0.62) + opened * (i ? -0.9 : 0.9); });
      portal.material.opacity = opened; portalGlow.material.opacity = opened * 0.9; portalLight.intensity = opened * 420;
      { const u = line === 5 ? clamp((lt - 0.9) / 2.4, 0, 1) : 0; ringFx.scale.setScalar(1 + u * 26); ringFx.material.opacity = u > 0 ? (1 - u) * 0.9 : 0; beam.material.opacity = line === 5 ? ease((lt - 1.2) / 1.6) * 0.5 : 0; beam.rotation.y = t * 0.6; }
      const placed = line === 4 ? clamp(Math.floor((lt - 0.8) / 0.7) + 1, 0, 5) : line > 4 ? 5 : 0;
      socks.forEach((m, i) => m.material.color.setHex(i < placed ? SOCK[i] : 0x1c1614));
      altarGems.forEach((m, i) => { m.visible = line === 4 || line === 5; const u = ease((lt - 0.2 - i * 0.7) / 0.9); m.position.y = line === 4 ? lerp(TOP + 3.6, TOP + 1.28, u) : TOP + 1.28; m.rotation.y = t * 1.4 + i; });
      if (inLight) {
        // out of the glare a shape resolves: first only light, then the outline, then it is simply there, vast and still
        const first = ln === 0, last = ln >= 9, k = ease(lt / (first ? 5 : 10));
        rays.forEach((r, i) => { r.rotation.z += 0.0012 * (i % 2 ? 1 : -1); }); halo.rotation.z = t * 0.1; haloGlow.material.opacity = 0.6 + 0.12 * Math.sin(t * 1.3);
        for (const m of motes) { m.position.y += m.userData.v * 0.012; if (m.position.y > 14) m.position.y = 0; m.material.opacity = 0.4 + 0.4 * Math.sin(t * 2 + m.position.x); }
        fig.position.y = 0.5 + Math.sin(t * 0.6) * 0.12; fig.userData.arms.forEach((a, i) => { const open = ln === 2 || last ? ease(lt / 3) : 0; a.rotation.z = (i ? 1 : -1) * (0.35 + open * 0.75 + Math.sin(t * 0.5) * 0.03); });
        const veil = first ? 1 - ease((lt - 0.6) / 3.4) : last ? ease((lt - 4.6) / 3.2) : 0;      // lost in the light at the start, and again at the end
        bigGlow.material.opacity = 0.55 + veil * 0.45; bigGlow.scale.setScalar(30 + veil * 900); fig.scale.setScalar(1 - veil * 0.25); fig.visible = veil < 0.97; figShadow.material.opacity = 0.5 * (1 - veil);
        cam.fov = lerp(first ? 30 : 38, first ? 38 : 34, k);
        if (ln === 1) { cam.position.set(-1200 + lerp(3.2, 2.2, k), 300 + 1.5, lerp(15, 13.5, k)); look.set(-1200, 300 + 4.4, 0); }             // from behind his shoulder, looking up at it
        else { cam.position.set(-1200 + lerp(-1.4, 0.6, k), 300 + lerp(1.0, 1.5, k), lerp(first ? 20 : 12.5, first ? 15 : 10.5, k)); look.set(-1200, 300 + lerp(4.2, 4.9, k), 0); }
        fogN = 200; fogF = 2000; fogC = 0xfbe8b8;
      }
      else if (line === 1) { const k = ease(lt / 11); cam.fov = 46; cam.position.set(400 + lerp(-22, -8, k), lerp(2.3, 1.7, k), lerp(22, 12, k)); look.set(400 + lerp(4, 10, k), 1.8, lerp(-6, -10, k)); fogN = 25; fogF = 260; fogC = 0xe3bfa6; sun.target.position.set(400, 0, 0); sun.position.set(340, 55, 80); }   // nobody home
      else if (line === 2) { const k = ease(lt / 9); cam.fov = lerp(40, 28, k); cam.position.set(lerp(-14, 0.6, k), lerp(4, GY + 0.1, k), lerp(52, 15.5, k)); look.set(0, lerp(9, GY, k), 8); }                    // up the colonnade to the seal
      else if (line === 3) {                                                                                                                                                                                  // five shards, named one by one
        const k = ease(lt / 12); cam.fov = 34; cam.position.set(800 + lerp(-2.2, 2.2, k), 40.2, lerp(11, 9.4, k)); look.set(800 + lerp(-0.8, 0.8, k), 40, 0); fogN = 30; fogF = 80; fogC = 0x08090a;
        shards.forEach((m, i) => { const on = ease((lt - 1.3 - i * 1.7) / 0.8); m.material.emissiveIntensity = on * 2.2; m.userData.gl.material.opacity = on * 0.85; m.rotation.y = t * 0.9 + i; m.position.y = Math.sin(t * 1.1 + i * 1.3) * 0.22; });
      }
      else if (line === 4) { const k = ease(lt / 8); cam.fov = 36; cam.position.set(lerp(-3.4, -1.6, k), TOP + lerp(3.6, 2.9, k), lerp(17.5, 16, k)); look.set(0, TOP + lerp(1.6, 2.2, k), 11); }                    // set them in the altar
      else if (line === 5) { const k = ease(lt / 8); cam.fov = lerp(36, 50, k); cam.position.set(lerp(0.8, -6, k), lerp(GY - 0.6, 5, k), lerp(16.5, 48, k)); look.set(0, lerp(GY, GY + 6, k), 8); }                 // the seal breaks: pull back as the light goes up
      else {                                                                                                                                                                                                  // the lost world
        const k = ease(lt / 12); cam.fov = 44; cam.position.set(1200 + lerp(-6, 6, k), lerp(2.2, 3.4, k), lerp(46, 36, k)); look.set(1200 + lerp(-10, 4, k), lerp(12, 15, k), -50); fogN = 30; fogF = 260; fogC = 0xf0dfae;
        dino.position.x = -70 + lt * 3.4; dino.userData.legs.forEach((l, i) => { l.rotation.z = Math.sin(lt * 1.5 + (i % 2 ? 0 : Math.PI) + (i > 1 ? 1.2 : 0)) * 0.3; }); dino.position.y = Math.sin(lt * 3) * 0.12;
        birds.forEach((b, i) => { b.position.x += 0.09; b.position.y += Math.sin(t * 1.3 + i) * 0.01; b.children.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * Math.sin(t * 5 + i) * 0.5; }); });
      }
      scene.fog.near = fogN; scene.fog.far = fogF; scene.fog.color.setHex(fogC);
      cam.updateProjectionMatrix(); cam.lookAt(look);
    },
  };
}

const BUILD = { gate, airport, cabin, cockpit, dive, after, cast, temple };

export function makeIntro3D() {
  let renderer = null, canvas = null, host = null, cur = null, key = null, line = 0, t0 = 0, l0 = 0, last = 0, raf = 0, failed = false; const cache = {};
  // the opening is drawn with the same film look as the game (postfx.js)
  let ipost = null; const draw = (sc, cam, tm) => { if (!ipost || ipost.r !== renderer) { ipost = makePost(renderer, { on: !/[?&]nopost/.test(location.search) }); ipost.r = renderer; ipost.toward('film', 1); } ipost.render(sc, cam, null, tm || 0); };
  let frozen = null, camOv = null;
  const size = () => { if (!renderer || !host) return; const w = host.clientWidth || 1280, h = host.clientHeight || 560; renderer.setSize(w, h, false); if (cur) { cur.cam.aspect = w / h; cur.cam.updateProjectionMatrix(); } };
  const tick = (now) => {
    raf = requestAnimationFrame(tick); if (!cur) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const TT = performance.now(); if (!cur._t1) { cur._t1 = 1; setTimeout(() => { (window.__marks = window.__marks || []).push(['firstTick ' + key, Math.round(TT), Math.round(performance.now() - TT)]); }, 0); }
    if (frozen != null) cur.update(frozen, line, frozen, 0.016); else cur.update((now - t0) / 1000, line, (now - l0) / 1000, dt); if (camOv) { cur.cam.position.set(camOv[0], camOv[1], camOv[2]); cur.cam.lookAt(camOv[3], camOv[4], camOv[5]); } draw(cur.scene, cur.cam, now / 1000);
  };
  return {
    has: (k) => !failed && !!BUILD[k],
    /** show scene `k` inside `el`, on spoken line `ln` */
    show(k, ln, el) {
      try {
        if (!renderer) { canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100%;height:100%;display:block'; renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(1); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.outputColorSpace = THREE.SRGBColorSpace; window.addEventListener('resize', size); }
        const now = performance.now();
        RND = renderer; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
        if (k !== key) { seed = 7 + k.length * 131; cur = cache[k] || (cache[k] = BUILD[k]()); key = k; t0 = now; }
        if (host !== el || canvas.parentNode !== el) { host = el; el.replaceChildren(canvas); }
        line = ln; l0 = now; size(); if (!raf) { last = now; raf = requestAnimationFrame(tick); }
        return true;
      } catch (e) { console.warn('intro3d', e); failed = true; return false; }
    },
    /** build the scenes, compile their shaders and draw each once off screen, so nothing hitches when the film runs */
    prepare(keys) {
      return new Promise((res) => {
        try {
          if (failed) return res();
          if (!renderer) { canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100%;height:100%;display:block'; renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(1); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.outputColorSpace = THREE.SRGBColorSpace; window.addEventListener('resize', size); renderer.setSize(640, 280, false); }
          RND = renderer; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
          const todo = keys.filter((k) => BUILD[k] && !cache[k]); let i = 0;
          const step = () => { if (i >= todo.length) return res(); const k = todo[i++]; try { const T0 = performance.now(); seed = 7 + k.length * 131; const sc = cache[k] = BUILD[k](); const T1 = performance.now(); setTimeout(() => { try { const T2 = performance.now(); renderer.getContext().finish(); (window.__introPrep = window.__introPrep || []).push([k, Math.round(T1 - T0), Math.round(T2 - T1), Math.round(performance.now() - T2)]); } catch (e) { /* timing only */ } }, 0); for (const l of [2, 1, 0]) { sc.update(l === 0 ? 0 : 4, l, l === 0 ? 0 : 4, 0.016); if (!cur) draw(sc.scene, sc.cam, 0); } sc.update(0, 0, 0, 0.016); } catch (e) { console.warn('intro3d prepare', k, e); } setTimeout(step, 80); };
          step();
        } catch (e) { res(); }
      });
    },
    hide() { if (raf) cancelAnimationFrame(raf); raf = 0; cur = null; key = null; if (canvas && canvas.parentNode) canvas.remove(); host = null; },
    dispose() { this.hide(); window.removeEventListener('resize', size); if (renderer) { renderer.dispose(); renderer = null; } },
    _state: () => ({ key, line }),
    _freeze(t) { frozen = t; },
    _cam(a) { camOv = a; },
  };
}

export { person, turn };
