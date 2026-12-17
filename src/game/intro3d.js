// The opening of the story as real 3D scenes (airport at dawn, the cabin, the cockpit, the dive), rendered with the game's own
// aeroplane model. Each scene has one camera move per spoken line. Used by cutscenes.js; falls back to the drawn panels if WebGL fails.
import * as THREE from 'three';
import { buildPlane } from './plane_model.js';
import { grit, glassy } from './skin.js';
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
      if (o.burnt) { n.material = n.material.clone(); n.material.color.setHex(/opacity/i.test(n.material.name) ? 0x16120f : 0x3a3029); n.material.roughness = 1; n.material.emissive = new THREE.Color(0x000000); } }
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
const KITM = { burnt: new THREE.MeshStandardMaterial({ color: 0x2e2a25, roughness: 1 }), helmet: new THREE.MeshStandardMaterial({ color: 0x4b5236, roughness: 0.85, metalness: 0.05 }), strap: new THREE.MeshStandardMaterial({ color: 0x2a2a22, roughness: 0.9 }), pack: new THREE.MeshStandardMaterial({ color: 0x565a3e, roughness: 0.95 }), rifle: new THREE.MeshStandardMaterial({ color: 0x1c1d1e, roughness: 0.5, metalness: 0.6 }) };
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
// The base, an hour after sunrise on a clear morning: blue overhead paling to the horizon, a warm band low under the sun, sunlight the
// colour of straw and blue shade (the light a camera would really record at that hour)
const DAWN = { zen: 0x2a5cab, hor: 0xbcd4ee, glow: 0xffc788, sun: 0xffdcae, fog: 0xc7d5e4, hemiSky: 0x9fbdea, hemiGround: 0x7b6f5a };
/** the morning sky: a gradient from horizon to zenith, warmed towards the sun, with the sun's disc and aureole in it */
function dawnSky(sunDir) {
  return new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 18), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zen: { value: new THREE.Color(DAWN.zen) }, hor: { value: new THREE.Color(DAWN.hor) }, glow: { value: new THREE.Color(DAWN.glow) }, sunD: { value: sunDir.clone().normalize() } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 zen, hor, glow, sunD; varying vec3 d;
      void main(){ vec3 n = normalize(d); float h = clamp(n.y, 0.0, 1.0), s = max(dot(n, sunD), 0.0), low = 1.0 - smoothstep(0.0, 0.5, h);
        vec3 col = mix(hor, zen, pow(h, 0.45));
        col = mix(col, glow, clamp((pow(s, 3.0) * 0.5 + pow(s, 22.0) * 0.4) * low, 0.0, 1.0));       // the warm band along the horizon, strongest under the sun
        col += vec3(1.0, 0.85, 0.62) * (pow(s, 1400.0) * 9.0 + pow(s, 90.0) * 0.45);                  // the sun and the glare round it
        if (n.y < 0.0) col = mix(col, hor * 0.82, smoothstep(0.0, -0.08, n.y));
        gl_FragColor = vec4(col, 1.0);
#include <colorspace_fragment>
      }` }));
}
// (the temple film keeps its own, older light)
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
function wheel(r, w, x, y, z, rim = 0x3f4530) {                 // a tyre with rounded shoulders on a painted steel rim, dished, with its hub cap
  const g = new THREE.Group(), tyre = new THREE.Mesh(new THREE.LatheGeometry([[r * 0.56, -w / 2], [r * 0.9, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.9, w / 2], [r * 0.56, w / 2]].map(([a, b]) => new THREE.Vector2(a, b)), 22), M(0x131313, 0.96));
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w * 0.72, 18), M(rim, 0.7, 0.3)), cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.24, w * 0.86, 10), M(0x24261f, 0.6, 0.5));
  for (const m of [tyre, disc, cap]) { m.rotation.x = Math.PI / 2; g.add(m); } g.position.set(x, y, z); return g; }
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
let STAR = null;
const starTex = () => STAR || (STAR = tex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#d9d4bd'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 22 : 56; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.closePath(); g.fill(); }));
/** a three-axle army lorry: bonnet and grille, a cab with real glazing, a dropside bed under a ribbed canvas tilt, tank, lamps, star on the door */
function armyTruck(col = 0x4a5135) {
  const g = new THREE.Group(), m = M(col, 0.85, 0.15), dark = M(0x1c1e1a, 0.9), canvasM = M(0x5d6046, 1), rib = M(0x4f523b, 1), glass = glassy(M(0x16202a, 0.12, 0.5), 0.8), lamp = M(0xe9e6d8, 0.3, 0.2, { emissive: 0x554f3a }), red = M(0x8a1c14, 0.6);
  g.add(box(7.7, 0.24, 0.95, dark, 0.55, 0.98, 0), box(0.2, 0.3, 2.36, dark, 4.5, 0.86, 0));                                                   // chassis, front bumper
  g.add(rbox(1.5, 0.95, 2.0, 0.14, m, 3.72, 1.58, 0), box(0.06, 0.66, 1.4, dark, 4.49, 1.56, 0));                                             // bonnet, grille
  for (let k = 0; k < 6; k++) g.add(box(0.03, 0.05, 1.34, m, 4.53, 1.3 + k * 0.1, 0));                                                        // grille slats
  for (const sz of [-1, 1]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12), lamp); h.rotation.z = Math.PI / 2; h.position.set(4.5, 1.5, sz * 0.84); g.add(h, box(1.35, 0.1, 0.52, m, 3.55, 1.2, sz * 1.0), box(0.9, 0.62, 0.04, glass, 2.36, 2.46, sz * 1.19));
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: starTex(), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); st.position.set(2.36, 1.72, sz * 1.19); if (sz < 0) st.rotation.y = Math.PI; g.add(st);
    g.add(box(0.06, 0.16, 0.2, red, -3.48, 1.2, sz * 1.0)); }                                                                                  // headlamps, mudguards, side glass, door stars, tail lamps
  g.add(rbox(1.75, 1.78, 2.36, 0.16, m, 2.25, 2.02, 0)); { const ws = box(0.05, 0.74, 1.96, glass, 3.13, 2.44, 0); ws.rotation.z = -0.1; g.add(ws); }   // cab and windscreen
  g.add(box(4.9, 0.14, 2.46, m, -1.0, 1.36, 0), box(4.9, 0.72, 0.08, m, -1.0, 1.78, 1.19), box(4.9, 0.72, 0.08, m, -1.0, 1.78, -1.19), box(0.08, 0.72, 2.46, m, -3.44, 1.78, 0), box(0.08, 1.0, 2.46, m, 1.44, 1.9, 0));   // bed, dropsides, tailgate, headboard
  for (const z of [-1.2, 1.2]) for (let k = 0; k < 5; k++) g.add(box(0.07, 0.72, 0.03, dark, -3.2 + k * 1.1, 1.78, z * 1.028));               // dropside stakes
  g.add(rbox(4.86, 1.5, 2.44, 0.5, canvasM, -1.0, 2.7, 0)); for (let k = 0; k < 6; k++) g.add(rbox(0.07, 1.54, 2.5, 0.5, rib, -3.3 + k * 0.92, 2.7, 0));   // the canvas tilt over its hoops
  { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 1.15, 14), dark); t.rotation.z = Math.PI / 2; t.position.set(0.75, 0.9, -1.0); g.add(t); }   // fuel tank
  for (const [x, z] of [[3.35, -1.08], [3.35, 1.08], [-1.5, -1.08], [-1.5, 1.08], [-2.75, -1.08], [-2.75, 1.08]]) g.add(wheel(0.55, 0.36, x, 0.55, z));
  return shade(g);
}
/** an open army field car: tub, bonnet, folding windscreen, two seats, a roll bar and the spare on the back */
function armyJeep(col = 0x4f563a) {
  const g = new THREE.Group(), m = M(col, 0.85, 0.15), dark = M(0x1c1e1a, 0.9), glass = glassy(M(0x16202a, 0.12, 0.5), 0.8), lamp = M(0xe9e6d8, 0.3, 0.2, { emissive: 0x554f3a });
  g.add(rbox(3.4, 0.72, 1.66, 0.1, m, 0, 0.92, 0), rbox(1.15, 0.36, 1.5, 0.08, m, 1.1, 1.36, 0), box(0.14, 0.26, 1.7, dark, 1.78, 0.72, 0), box(0.05, 0.5, 1.2, dark, 1.71, 1.1, 0));     // tub, bonnet, bumper, grille
  for (const sz of [-1, 1]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 12), lamp); h.rotation.z = Math.PI / 2; h.position.set(1.73, 1.12, sz * 0.62); g.add(h, box(0.5, 0.62, 0.5, dark, -0.25, 1.45, sz * 0.42), box(0.06, 0.95, 0.06, dark, -0.95, 1.75, sz * 0.78)); }
  { const fr = box(0.06, 0.62, 1.54, m, 0.5, 1.78, 0), gl = box(0.03, 0.5, 1.4, glass, 0.5, 1.78, 0); fr.rotation.z = gl.rotation.z = -0.16; fr.scale.set(1, 1, 1); g.add(gl, box(0.06, 0.06, 1.54, dark, 0.45, 2.1, 0), box(0.06, 0.66, 0.06, dark, 0.5, 1.78, 0.75), box(0.06, 0.66, 0.06, dark, 0.5, 1.78, -0.75)); }
  g.add(box(0.06, 0.06, 1.62, dark, -0.95, 2.22, 0)); { const sp = wheel(0.4, 0.26, -1.82, 1.1, 0); sp.rotation.y = Math.PI / 2; g.add(sp); }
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
  scene.fog = new THREE.FogExp2(DAWN.fog, 0.00021);
  // the sun is low and a little behind the camera's left shoulder: the front of the base and the men's faces are in it, the shadows run long
  const sunDir = new THREE.Vector3(-0.82, 0.3, 0.34).normalize();
  const dome = dawnSky(sunDir); scene.add(dome);
  { const puff = puffTex(), g = new THREE.Group();                       // a few thin bars of cloud low on the horizon, lit from underneath; none overhead
    for (let i = 0; i < 14; i++) { const a = R() * TAU, r = 3800 + R() * 1400, w = 1500 + R() * 1900, s = sprite(puff, 0xfff3e6, w, Math.cos(a) * r, 300 + R() * 520, Math.sin(a) * r, 0.12 + R() * 0.14, false); s.scale.y = w * (0.045 + R() * 0.04); s.material.fog = false; g.add(s); }
    scene.add(g); }
  const sun = new THREE.DirectionalLight(DAWN.sun, 6.2); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); { const c = sun.shadow.camera; c.left = -78; c.right = 78; c.top = 78; c.bottom = -78; c.near = 10; c.far = 620; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; }
  scene.add(new THREE.HemisphereLight(DAWN.hemiSky, DAWN.hemiGround, 1.1));                        // the open sky fills the shade with blue; the ground throws a little warmth back up
  // ground, apron, runway
  // meadow like the island's: golden-green, mottled, mown stripes beside the pavement
  const gtx = tex(512, 512, (g, w, h) => { g.fillStyle = '#6a7038'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * h, r = 30 + R() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${R() < 0.5 ? '70,92,40' : '150,136,62'},0.5)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) g.fillRect(x - r + ox, y - r + oy, r * 2, r * 2); } for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '200,184,96' : '40,58,26'},${0.12 + R() * 0.2})`; g.fillRect(R() * w, R() * h, 1, 2 + R() * 4); } }, [70, 70]);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), M(0xffffff, 1, 0, { map: gtx })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.05; grass.receiveShadow = true; scene.add(grass);
  const asph = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#b3b2aa'; g.fillRect(0, 0, w, h);                                                  // pale concrete
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,250,240' : '30,30,34'},${0.03 + R() * 0.07})`; g.fillRect(i * 128, j * 128, 128, 128); }                    // slabs poured on different days
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + R() * 0.06})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
    g.strokeStyle = 'rgba(20,20,22,.55)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }     // joints, tarred
    g.strokeStyle = 'rgba(15,15,16,.5)'; g.lineWidth = 1.2; for (let i = 0; i < 7; i++) { let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }   // sealed cracks
  }, [16, 12]);
  // large stains and tyre tracks laid over the slabs so the apron never repeats
  const stain = tex(1024, 1024, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, r = 12 + R() * 70, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${R() < 0.7 ? '18,17,16' : '225,222,214'},${0.12 + R() * 0.3})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } g.strokeStyle = 'rgba(12,12,12,.2)'; for (let i = 0; i < 46; i++) { g.lineWidth = 2 + R() * 3; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.bezierCurveTo(x + (R() - 0.5) * 400, y + (R() - 0.5) * 200, x + (R() - 0.5) * 400, y + (R() - 0.5) * 300, x + (R() - 0.5) * 700, y + (R() - 0.5) * 400); g.stroke(); } });
  { const sm = new THREE.Mesh(new THREE.PlaneGeometry(520, 380), new THREE.MeshBasicMaterial({ map: stain, transparent: true, depthWrite: false, opacity: 0.9 })); sm.rotation.x = -Math.PI / 2; sm.position.set(40, 0.02, 0); scene.add(sm); }
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(520, 380), grit(M(0xffffff, 0.86, 0, { map: asph }), { k: 0.3 })); apron.rotation.x = -Math.PI / 2; apron.position.set(40, 0, 0); apron.receiveShadow = true; scene.add(apron);
  const rw = tex(256, 2048, (g, w, h) => { g.scale(1, 0.5); h *= 2;
    g.fillStyle = '#34373b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.02 + R() * 0.05})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 2 + R() * 6); }
    for (let y = 0; y < h; y += 96) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y, w, 1.5); }                                   // slab joints
    const rub = (y0, y1) => { for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(8,8,8,${0.05 + R() * 0.1})`; const x = w / 2 + (R() < 0.5 ? -1 : 1) * (18 + R() * 30); g.fillRect(x, y0 + R() * (y1 - y0), 3 + R() * 5, 60 + R() * 220); } }; rub(120, 900); rub(h - 900, h - 120);
    g.fillStyle = '#ecebe4';                                                                                                           // (edge and centre lines are laid as geometry below: sharp from two metres up)
    for (const y0 of [24, h - 24 - 100]) for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) g.fillRect(w / 2 + sd * (14 + k * 16) - 5, y0, 10, 100);   // threshold bars
    for (const y0 of [420, 640, 860]) for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { g.fillRect(w / 2 + sd * (40 + k * 12) - 4, y0, 8, 70); g.fillRect(w / 2 + sd * (40 + k * 12) - 4, h - y0 - 70, 8, 70); }   // touchdown zone
    g.fillRect(w / 2 - 78, 1100, 22, 150); g.fillRect(w / 2 + 56, 1100, 22, 150); g.fillRect(w / 2 - 78, h - 1250, 22, 150); g.fillRect(w / 2 + 56, h - 1250, 22, 150);   // aiming points
    g.font = '700 110px Arial'; g.textAlign = 'center'; g.fillText('27', w / 2, 290); g.save(); g.translate(w / 2, h - 290); g.rotate(Math.PI); g.fillText('09', 0, 0); g.restore();
  });
  const runway = new THREE.Mesh(new THREE.PlaneGeometry(60, 3000), grit(M(0xffffff, 0.8, 0, { map: rw }), { fine: 1.0, k: 0.5 })); runway.receiveShadow = true; { const sh = new THREE.Mesh(new THREE.PlaneGeometry(84, 3040), grit(M(0x4b4e52, 0.95), { fine: 1.0, k: 0.46 })); sh.receiveShadow = true; sh.rotation.x = -Math.PI / 2; sh.position.set(-190, 0.01, 0); scene.add(sh); } runway.rotation.x = -Math.PI / 2; runway.position.set(-190, 0.02, 0); scene.add(runway);
  { const paint = grit(M(0xe9e7de, 0.7), { fine: 0.8, coarse: 4, k: 0.36 }), ln = (w, l, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), paint); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); m.receiveShadow = true; scene.add(m); };
    ln(0.9, 2990, -190 - 28.6, 0); ln(0.9, 2990, -190 + 28.6, 0); for (let z = -1260; z <= 1260; z += 60) ln(0.9, 30, -190, z); }
  const taxi = new THREE.Mesh(new THREE.PlaneGeometry(26, 700), grit(M(0x2c2e31, 0.9), { fine: 1.0, k: 0.46 })); taxi.rotation.x = -Math.PI / 2; taxi.rotation.z = Math.PI / 2; taxi.position.set(-190 + 170, 0.015, 150); scene.add(taxi);
  // runway and taxiway lights
  const lamps = []; for (let z = -1500; z <= 1500; z += 60) for (const sx of [-32, 32]) lamps.push([-190 + sx, 0.35, z, 0xfff0c8, 0.45]); for (let x = -150; x < 200; x += 22) for (const sz of [-15, 15]) lamps.push([x, 0.3, 150 + sz, 0x5aa0ff, 0.6]);      // (daylight: points, not balls of light)
  for (const [x, y, z, c, s] of lamps) scene.add(sprite(glow, c, s, x, y, z, 0.7));
  // the base: a long operations block of grey concrete with its windows lit before dawn, the name on the parapet, sandbags and the flag
  // before it, and a line of curved huts beyond (where the terminal of a civil airport would stand)
  const white = M(0xb4b7ae, 0.72, 0.08), steel = M(0x8d928c, 0.5, 0.5), conc = M(0x8f928a, 0.92), olive = M(0x4e5538, 0.85, 0.1);
  const term = new THREE.Group(); term.position.set(150, 0, -10); scene.add(term);
  { const winT = tex(2048, 512, (g, w, h) => {                                                       // one quarter of the front: precast panels, two floors of steel-framed windows
      g.fillStyle = '#8f9189'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.02 + R() * 0.05})`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); }
      for (let i = 0; i <= 16; i++) { g.fillStyle = 'rgba(30,32,30,.5)'; g.fillRect(i * 128 - 1, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(i * 128 + 1, 0, 1, h); }      // panel joints
      g.fillStyle = 'rgba(30,32,30,.4)'; g.fillRect(0, 250, w, 2); g.fillStyle = 'rgba(60,62,58,.55)'; g.fillRect(0, h - 26, w, 26);                                                    // floor line, plinth
      for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { const x = 12 + i * 64, y = 44 + j * 236, W = 40, H = 132, lit = R() < 0.14;
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - 3, y - 3, W + 6, H + 9);                                                                                                        // the reveal the window sits back in
        const gl = g.createLinearGradient(0, y, 0, y + H); if (lit) { gl.addColorStop(0, '#ffe2b0'); gl.addColorStop(1, '#e9b673'); } else { gl.addColorStop(0, '#6f8aa2'); gl.addColorStop(0.5, '#34424e'); gl.addColorStop(1, '#1c242b'); }
        g.fillStyle = gl; g.fillRect(x, y, W, H);
        g.fillStyle = '#2b2f2c'; g.fillRect(x + W / 2 - 1.5, y, 3, H); g.fillRect(x, y + H * 0.36, W, 3); g.strokeStyle = '#2b2f2c'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, W - 3, H - 3);   // frame, mullion, transom
        g.fillStyle = '#b9bab2'; g.fillRect(x - 5, y + H + 4, W + 10, 5); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 5, y + H + 9, W + 10, 3);                                     // sill and its shadow
        if (R() < 0.6) { const st = g.createLinearGradient(0, y + H + 12, 0, y + H + 70); st.addColorStop(0, 'rgba(40,38,34,.22)'); st.addColorStop(1, 'rgba(40,38,34,0)'); g.fillStyle = st; g.fillRect(x + R() * 20, y + H + 12, 5 + R() * 12, 58); } }   // rain streaks under the sills
    }, [4, 1]);
    term.add(box(30, 9, 140, conc, 4, 4.5, 0), box(30.6, 0.8, 140.6, olive, 4, 9.2, 0));
    const facade = new THREE.Mesh(new THREE.PlaneGeometry(140, 9), M(0xffffff, 0.85, 0.05, { map: winT, emissive: 0x302010, emissiveIntensity: 0.25 })); facade.rotation.y = -Math.PI / 2; facade.position.set(-11.05, 4.5, 0); term.add(facade);
    for (const z of [-30, 6, 42]) term.add(box(0.5, 3.2, 4.2, M(0x2a2e2a, 0.8), -11.2, 1.6, z), box(2.4, 0.25, 5.6, olive, -12.4, 3.4, z));        // doors under canopies
    const nameT = tex(2048, 280, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e8e2c8'; g.textAlign = 'center'; g.font = '700 132px Arial'; g.fillText('KESTREL ARMY BASE', w / 2, 132); g.font = '600 60px Arial'; g.fillText('7TH AIRBORNE  ·  2ND PLATOON', w / 2, 232); });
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
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10), white); dish.position.set(-3, 62.4, -1); tower.add(dish); const beacon = sprite(glow, 0xff3020, 3.4, 215, 71.5, -210, 0.9); scene.add(beacon);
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
  { const hg = new THREE.PlaneGeometry(9000, 9000, 60, 60); hg.rotateX(-Math.PI / 2); const hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) hp.setY(i, hillY(hp.getX(i), hp.getZ(i)) - 0.3); hg.computeVertexNormals(); const hm = new THREE.Mesh(hg, grit(M(0x9aa56c, 1, 0, { map: gtx }), { fine: 1.6, coarse: 9, k: 0.5 })); hm.receiveShadow = true; scene.add(hm); grass.visible = false; }
  // runway furniture: approach lights on their bars, PAPI, windsock, taxiway signs, the perimeter fence
  { const post = M(0x8a8f96, 0.5, 0.6), LN0 = lamps.length;
    for (const end of [-1, 1]) for (let k = 1; k <= 9; k++) { const z = end * (1510 + k * 30); scene.add(box(k % 3 === 0 ? 22 : 5, 0.15, 0.15, post, -190, 1.6, z), box(0.15, 1.6, 0.15, post, -190, 0.8, z)); for (let q = -2; q <= 2; q++) lamps.push([-190 + q * (k % 3 === 0 ? 5 : 1.1), 1.8, z, 0xfff4dc, 0.6]); }
    for (let q = 0; q < 4; q++) { scene.add(box(1.0, 0.5, 0.8, M(0xd8641c, 0.6), -150 - q * 3, 0.5, -1150)); lamps.push([-150 - q * 3, 0.55, -1149.5, q < 2 ? 0xffffff : 0xff2a1a, 0.7]); }
    for (const [x, y, z, c, sz] of lamps.slice(LN0)) scene.add(sprite(glow, c, sz, x, y, z, 0.7));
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
  for (const [x, z] of [[90, -150], [90, 110], [-40, -170], [-40, 175]]) { scene.add(box(0.5, 24, 0.5, M(0x7a7f86, 0.6, 0.5), x, 12, z), box(4, 0.8, 1.2, M(0x333333), x, 24, z)); scene.add(sprite(glow, 0xfff1d0, 3.2, x, 23.6, z, 0.6)); }
  
  for (let i = 0; i < 9; i++) { const r = 500 + R() * 700, h = 90 + R() * 200, m = new THREE.Mesh(new THREE.ConeGeometry(r * 1.4, h * 1.5, 14), M(0x61758c, 1)); const a = -2.6 + i * 0.36; m.position.set(Math.cos(a) * 3600, h / 2 - 12, Math.sin(a) * 3600); scene.add(m); }
  // the aeroplane
  const plane = buildPlane({ healthy: true }); addGear(plane); scene.add(shade(plane.root));
  const P = plane.root; const park = () => { P.position.set(72, GEAR_Y, 0); P.rotation.set(0, -Math.PI / 2 - 0.25, 0); };
  park(); P.updateMatrixWorld(true); const ramp = plane.ramp && plane.ramp.userData.open; if (ramp) ramp(1);
  // the platoon: thirteen, in single file from the trucks across the apron and up the ramp into the hold. Seen from a distance only.
  const L2W = (x, y, z) => { const v = P.localToWorld(new THREE.Vector3(x, y, z)); return [v.x, v.y, v.z]; };
  const file = [[141, 0, 54], [121, 0, 40], [99, 0, 22], L2W(0, -GEAR_Y, -19.5), L2W(0, -GEAR_Y, -11.9), L2W(0, -1.45, -7.0), L2W(0, -1.45, 0.5)];
  const MEN = ['male_adult_05', 'female_adult_04', 'business_male_02', 'pilot_male_01', 'male_adult_01', 'female_adult_01', 'pilot_male_02'], SP = 1.35;
  { let foot = 0; for (let i = 0; i < 3; i++) foot += Math.hypot(file[i + 1][0] - file[i][0], file[i + 1][2] - file[i][2]);
    for (let i = 0; i < 13; i++) { const w = boarder(MEN[i % MEN.length], file, SP, foot + 3.5 - i * 2.7 + (R() - 0.5) * 0.5, { soldier: i % 2 ? 'b' : 'a' }); if (w) { scene.add(w); walkers.push(w); } } }
  // the take-off roll kicks up what lies on the runway: a train of dust behind the aircraft until the wheels leave the ground
  const dustT = puffTex(), dust = []; for (let i = 0; i < 34; i++) { const d = sprite(dustT, 0xcbbfa6, 1, -190, -50, 0, 0, false); d.visible = false; scene.add(d); dust.push(d); }
  const look = new THREE.Vector3(), fwd = new THREE.Vector3();
  return {
    scene, cam,
    update(t, line, lt, dt) {
      for (const p of plane.props) p.g.rotation.z += p.rate * dt * (line < 1 ? 0.55 : 1);
      if (line < 1) for (const w of walkers) { w.visible = true; w.userData.walk(t); }
      if (term.userData.flag) term.userData.flag.rotation.y = Math.PI / 2 + 0.3 + Math.sin(t * 2.1) * 0.12;
      if (line === 0) {                                                                             // the army base at first light, from across the apron: the trucks, the platoon in single file, the transport with its ramp down
        park(); if (ramp) ramp(1); for (const d of dust) d.visible = false; const k = ease(sat(lt / 5.2)); cam.fov = 29; cam.position.set(lerp(47, 52, k), lerp(2.3, 2.6, k), lerp(75, 69, k)); look.set(lerp(96, 94, k), 4.2, 15);
      } else {                                                                                      // the take-off roll and rotation
        if (ramp) ramp(0); for (const w of walkers) w.visible = false;
        const a = 5.2, tt = lt + 5.6, z = -640 + 0.5 * a * tt * tt, v = a * tt, up = Math.max(0, tt - 9.2);
        P.position.set(-190, GEAR_Y + up * up * 3.4, z); P.rotation.set(-Math.min(0.2, Math.max(0, tt - 8.4) * 0.16), 0, 0);
        cam.fov = 30; cam.position.set(-236, 2.1, -398); look.set(-190, P.position.y + 1, z + v * 0.2);
        dust.forEach((d, i) => { const b = i * 0.17 + 5.6, age = tt - b - (i % 3) * 0.05, on = age > 0 && age < 2.6 && b < 9.3; d.visible = on; if (!on) return; const zb = -640 + 0.5 * a * b * b - 15, k = age / 2.6;
          d.position.set(-190 + Math.sin(i * 12.9) * 5 * (0.4 + k), 1.2 + age * 2.4, zb - age * 6); d.scale.setScalar(7 + age * 10); d.material.opacity = 0.3 * Math.min(1, age * 5) * (1 - k) ** 1.4; });            // from the far side of the runway, the sun behind the camera and the base beyond the aircraft
      }
      if (line === 0) sun.target.position.set(100, 0, 16); else sun.target.position.copy(P.position);                 // the shadow map covers the column and the aircraft, then follows the take-off
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 220);
      cam.updateProjectionMatrix(); cam.lookAt(look); dome.position.copy(cam.position);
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

const BUILD = { airport, cast, temple };

export function makeIntro3D() {
  let renderer = null, canvas = null, host = null, cur = null, key = null, line = 0, t0 = 0, l0 = 0, last = 0, raf = 0, failed = false; const cache = {};
  // the opening is drawn with the same film look as the game (postfx.js)
  let ipost = null; const draw = (sc, cam, tm) => { if (!ipost || ipost.r !== renderer) { ipost = makePost(renderer, { on: !/[?&]nopost/.test(location.search) }); ipost.r = renderer; ipost.toward('film', 1); } ipost.render(sc, cam, null, tm || 0); };
  let frozen = null, camOv = null;
  // the film keeps its frame rate on a slower machine: it watches how long its frames take and draws fewer pixels until they fit
  // (never under 0.7 of the screen's own resolution), and more again if there is room
  let prCap = 1, prCur = 1, fT = 0, fN = 0, fStart = 0, lastRaw = 0;
  const mkRenderer = () => { canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100%;height:100%;display:block'; renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); prCap = prCur = Math.min(window.devicePixelRatio || 1, 1.5); renderer.setPixelRatio(prCur);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.outputColorSpace = THREE.SRGBColorSpace; window.addEventListener('resize', size); };
  const adapt = (now) => { const raw = now - (lastRaw || now); lastRaw = now; if (now - fStart < 1500 || frozen != null) return; fT += raw; fN++; if (fT < 1000) return; const avg = fT / fN; fT = 0; fN = 0;
    let want = prCur; if (avg > 25 && prCur > 0.7) want = Math.max(0.7, prCur * 0.82); else if (avg < 14 && prCur < prCap) want = Math.min(prCap, prCur * 1.12);
    if (Math.abs(want - prCur) > 0.01) { prCur = want; renderer.setPixelRatio(prCur); size(); (window.__marks = window.__marks || []).push(['introPR ' + prCur.toFixed(2), Math.round(now), Math.round(avg)]); } };
  const size = () => { if (!renderer || !host) return; const w = host.clientWidth || 1280, h = host.clientHeight || 560; renderer.setSize(w, h, false); if (cur) { cur.cam.aspect = w / h; cur.cam.updateProjectionMatrix(); } };
  const tick = (now) => {
    raf = requestAnimationFrame(tick); if (!cur) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; adapt(now);
    const TT = performance.now(); if (!cur._t1) { cur._t1 = 1; setTimeout(() => { (window.__marks = window.__marks || []).push(['firstTick ' + key, Math.round(TT), Math.round(performance.now() - TT)]); }, 0); }
    if (frozen != null) cur.update(frozen, line, frozen, 0.016); else cur.update((now - t0) / 1000, line, (now - l0) / 1000, dt); if (camOv) { cur.cam.position.set(camOv[0], camOv[1], camOv[2]); cur.cam.lookAt(camOv[3], camOv[4], camOv[5]); } draw(cur.scene, cur.cam, now / 1000);
  };
  return {
    has: (k) => !failed && !!BUILD[k],
    /** show scene `k` inside `el`, on spoken line `ln` */
    show(k, ln, el) {
      try {
        if (!renderer) mkRenderer();        // the screen's own pixels: nothing is stretched (down to 0.7 of them on a slow machine)
        const now = performance.now();
        RND = renderer; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
        if (k !== key) { seed = 7 + k.length * 131; cur = cache[k] || (cache[k] = BUILD[k]()); key = k; t0 = now; }
        if (host !== el || canvas.parentNode !== el) { host = el; el.replaceChildren(canvas); }
        line = ln; l0 = now; size(); if (!raf) { last = now; raf = requestAnimationFrame(tick); } if (now - fStart > 4000) { fStart = now; fT = 0; fN = 0; lastRaw = 0; }
        return true;
      } catch (e) { console.warn('intro3d', e); failed = true; return false; }
    },
    /** build the scenes, compile their shaders and draw each once off screen, so nothing hitches when the film runs */
    prepare(keys) {
      return new Promise((res) => {
        try {
          if (failed) return res();
          if (!renderer) { mkRenderer(); renderer.setSize(640, 280, false); }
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
