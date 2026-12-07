// Imported 3D models for the creatures (.glb / .gltf), with a safe fallback to the built-in procedural animal.
//
//   creature file  ->  model: { file: 'horse.glb', facing: '+z', ... }        (see creatures/README.md for every option)
//   public/models/horse.glb  is fetched in the background when the first horse spawns.
//     - loaded and valid  -> the model replaces the built-in body (the built-in mesh just stops drawing)
//     - missing / corrupt / empty / anything throws -> nothing changes, the built-in animal stays. A warning goes to the console.
//
// Everything that touches the game is in bind() / beginFrame() / ModelBody.update(); makeTemplate() and instantiate() are pure so the
// /lab preview page can use exactly the same fitting code.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** folder (relative to the page) that model files are read from. In the Next.js project that is  public/models/ */
export const MODEL_DIR = 'models/';
/** only used when a model is Draco-compressed. Put the decoder files in public/draco/ and set this to 'draco/' to work offline. */
export const DRACO_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

export const MODEL_DEFAULTS = {
  file: null,              // one file for every variant ...
  files: null,             // ... or one file per variant: ['bay.glb', 'black.glb'] (variant i uses files[i % length]; if one fails the next is tried)
  facing: '+z',            // which way the model looks in its own file: '+x' | '-x' | '+z' | '-z'  (glTF's convention is +z)
  fit: 'length',           // 'length' (nose-to-tail along the facing direction) | 'height' | 'none' (use the file's own metres)
  size: null,              // target metres for `fit`; null = same size as the built-in animal
  scale: 1,                // extra multiplier after fitting
  offset: [0, 0, 0],       // metres after fitting: [forward, up, sideways]
  yaw: 0,                  // extra turn in degrees
  anim: {},                // clip names: { idle, walk, run, graze, alert, attack, death }  (string or [candidates]); anything left out is auto-detected
  walkSpeed: null,         // m/s the walk clip was made for (default: the creature's walk speed). Playback speed follows the real movement speed
  runSpeed: null,          // same for the run clip (default: the creature's run speed)
  gallopSpeed: null,       // m/s the gallop clip was made for, if the file has one (default: 1.7 x the run speed)
  inPlace: true,           // remove forward drift from looping clips so a "root motion" walk cycle does not slide the model away
  fade: 0.25,              // seconds of cross-fade between clips
  shadows: true,
  brightness: 1,           // multiplies the model's colours (dark scans look flat in daylight)
  fur: 0.55,               // soft light on the silhouette, the way fur and short hair catch the sky (0 = off)
  restDist: 18,            // an animal with a `rest` clip (lying down) only uses it while the player is at least this far away
};

const FACING = { '+x': 0, '-x': Math.PI, '+z': Math.PI / 2, '-z': -Math.PI / 2 };

// ---------------------------------------------------------------------------------------------------------------- loading
const files = new Map();     // url -> { state: 'loading' | 'ready' | 'failed', gltf, error, promise }
let plainP = null, dracoP = null;
// GLTFLoader (+ meshopt) is enough for ordinary and meshopt-compressed files. Draco support is only loaded if a file turns out to need it.
async function getLoader() {
  if (!plainP) plainP = (async () => {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
    return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  })();
  return plainP;
}
async function getDracoLoader() {
  if (!dracoP) dracoP = (async () => {
    const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/loaders/DRACOLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
    const d = new DRACOLoader(); d.setDecoderPath(DRACO_PATH); return new GLTFLoader().setDRACOLoader(d).setMeshoptDecoder(MeshoptDecoder);
  })();
  return dracoP;
}
const needsDraco = (e) => /draco/i.test(e && e.message || '');
export function modelUrl(file) {
  if (/^(https?:|blob:|data:|\/)/i.test(file)) return file;
  const base = typeof document !== 'undefined' ? document.baseURI : 'http://localhost/';
  return new URL(MODEL_DIR + file, base).href;
}
function check(gltf) {                          // reject files that load but cannot be shown
  let meshes = 0; gltf.scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.count > 0) meshes++; });
  if (!meshes) throw new Error('the file contains no meshes');
  gltf.scene.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(gltf.scene);
  const s = b.getSize(new THREE.Vector3());
  if (![s.x, s.y, s.z].every(Number.isFinite) || Math.max(s.x, s.y, s.z) <= 0) throw new Error('the model has no size');
}
/** load (once) and cache a model file. Resolves the gltf, rejects with the reason. */
export function loadFile(url) {
  let e = files.get(url); if (e) return e.promise;
  e = { state: 'loading' };
  e.promise = (async () => {
    let gltf; try { gltf = await (await getLoader()).loadAsync(url); } catch (err) { if (!needsDraco(err)) throw err; gltf = await (await getDracoLoader()).loadAsync(url); }
    check(gltf); e.state = 'ready'; e.gltf = gltf; return gltf;
  })()
    .catch((err) => { e.state = 'failed'; e.error = err; throw err; });
  files.set(url, e); return e.promise;
}
/** parse a model that is already in memory (drag & drop in /lab) */
export async function parseBuffer(buf) {
  const parse = (l) => new Promise((res, rej) => l.parse(buf, '', res, rej));
  let gltf; try { gltf = await parse(await getLoader()); } catch (err) { if (!needsDraco(err)) throw err; gltf = await parse(await getDracoLoader()); }
  check(gltf); return gltf;
}

// ---------------------------------------------------------------------------------------------------------------- clips
const HJ = { fu: -1.0, fl: -0.7, fc: 3.0, hu: 0.9, hl: 0, hc: 1.0, h1u: 0.6, h1l: 0.5, h1c: 0.6, htu: -0.6, htl: 0, htc: 0, neck: -0.14 };      // forearm up and forward with the cannon folded back under it; hind legs straight out behind
const LIMP = { FrontUpper: -0.26, FrontLower: 0.65, FrontCannon: -0.42, HindUpper: 0.22, HindLower: -0.5, HindCannon: 0.36, Neck: -0.1, Head: -0.15, Jaw: 0.25 };
export const ROLES = ['idle', 'rest', 'walk', 'run', 'gallop', 'graze', 'alert', 'attack', 'rear', 'death'];
const AUTO = {      // tested in this order; a clip is only given to one role
  death: /death|dying|\bdie\b|dead|collaps|knock/i,
  rear: /^rear$|rearing|rear[_ ]?up/i,
  attack: /attack|bite|strike|slash|claw|swipe|kick|stomp|gore|\bram\b|smash|lunge|pounce/i,
  gallop: /gallop/i,
  run: /run|sprint|canter|trot|charge|gallop/i,
  walk: /walk|stroll|march/i,
  graze: /graz|eat|feed|drink|forag|head.?down|munch/i,
  alert: /alert|scan|sniff|look|roar|howl|bellow|trumpet|growl|threat|call|taunt|scream|snort|whinny/i,
  idle: /idle|stand|breath|rest|wait|neutral|\bt.?pose\b|default/i,
};
const LOOPING = new Set(['idle', 'rest', 'walk', 'run', 'gallop', 'graze', 'alert']);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
function findClip(clips, want) {
  const w = norm(want); return clips.find((c) => norm(c.name) === w) || clips.find((c) => norm(c.name).includes(w)) || null;
}
/** map game roles to clips of the file: explicit `anim` names first, then name patterns, then (as a last resort) the order of the clips */
export function mapClips(clips, anim = {}) {
  const roles = {}, used = new Set(), notes = [];
  for (const r of ROLES) if (anim[r]) {
    const c = [].concat(anim[r]).map((n) => findClip(clips, n)).find(Boolean);
    if (c) { roles[r] = c; used.add(c); } else notes.push(`anim.${r} = ${JSON.stringify(anim[r])}: no clip with that name`);
  }
  for (const r of Object.keys(AUTO)) if (!roles[r] && !(r in anim)) { const c = clips.find((c) => !used.has(c) && AUTO[r].test(c.name)); if (c) { roles[r] = c; used.add(c); } }
  if (roles.gallop && !roles.run) { roles.run = roles.gallop; delete roles.gallop; }      // a file with only a gallop uses it as its run
  if (!Object.keys(roles).length && clips.length && !Object.keys(anim).length) {     // nothing recognisable: assume idle, walk, run in file order
    ['idle', 'walk', 'run'].forEach((r, i) => { if (clips[i]) roles[r] = clips[i]; });
    notes.push('clip names were not recognised, using file order as idle / walk / run - name them in model.anim to be sure');
  }
  return { roles, notes };
}
function stripDrift(clip, boneName) {           // looping clips with "root motion": subtract the straight-line drift of the root bone so the cycle stays in place
  const c = clip.clone(); const tr = c.tracks.find((t) => t.name === boneName + '.position'); if (!tr || tr.times.length < 3) return c;
  const n = tr.times.length, t0 = tr.times[0], t1 = tr.times[n - 1], v = tr.values;
  for (let k = 0; k < 3; k++) { const d = v[(n - 1) * 3 + k] - v[k]; for (let i = 0; i < n; i++) v[i * 3 + k] -= d * (tr.times[i] - t0) / (t1 - t0 || 1); }
  return c;
}

// ---------------------------------------------------------------------------------------------------------------- fitting
/**
 * Work out how to place a loaded model so it matches the built-in creature: facing +x, feet on y = 0, centred, nose-to-tail length = `target.length`.
 * Pure (no game state): the lab preview uses it too.
 *   gltf   the loaded file      cfg   the creature's `model` block      target   { length, height } in metres of the built-in body
 */
export function makeTemplate(gltf, cfgIn, target) {
  const cfg = { ...MODEL_DEFAULTS, ...cfgIn };
  if (!(cfg.facing in FACING)) throw new Error(`facing must be one of ${Object.keys(FACING).join(' ')} (got ${cfg.facing})`);
  const rotY = FACING[cfg.facing] + THREE.MathUtils.degToRad(cfg.yaw || 0);
  const holder = new THREE.Group(), yawG = new THREE.Group(); yawG.rotation.y = rotY; holder.add(yawG); yawG.add(gltf.scene);
  holder.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.update(); });
  const box = new THREE.Box3().setFromObject(holder, true), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  yawG.remove(gltf.scene);
  let s = 1;
  if (cfg.fit === 'length') s = (cfg.size || target.length) / Math.max(size.x, 1e-6);
  else if (cfg.fit === 'height') s = (cfg.size || target.height) / Math.max(size.y, 1e-6);
  else if (cfg.fit !== 'none') throw new Error(`fit must be 'length', 'height' or 'none' (got ${cfg.fit})`);
  s *= cfg.scale || 1;
  const off = new THREE.Vector3(-ctr.x * s + (cfg.offset?.[0] || 0), -box.min.y * s + (cfg.offset?.[1] || 0), -ctr.z * s + (cfg.offset?.[2] || 0));
  let rootBone = null; gltf.scene.traverse((o) => { if (!rootBone && o.isSkinnedMesh && o.skeleton.bones.length) rootBone = o.skeleton.bones[0].name; });
  const { roles, notes } = mapClips(gltf.animations || [], cfg.anim || {});
  const clips = {}; for (const r of Object.keys(roles)) clips[r] = cfg.inPlace && rootBone && LOOPING.has(r) ? stripDrift(roles[r], rootBone) : roles[r];
  return { cfg, gltf, rotY, scale: s, off, size: size.clone().multiplyScalar(s), clips, clipNames: (gltf.animations || []).map((c) => c.name), roleNames: Object.fromEntries(Object.entries(roles).map(([r, c]) => [r, c.name])), notes, rootBone };
}

// Hide and fur: no metal, no gloss, sharper texture at glancing angles, and a soft rim of light where the coat turns away from the eye.
function furLook(m, cfg) {
  if (!m || m.userData.furLook) return; m.userData.furLook = true;
  if (m.color && cfg.brightness && cfg.brightness !== 1) m.color.multiplyScalar(cfg.brightness);
  if ('metalness' in m) m.metalness = 0; if ('roughness' in m) m.roughness = Math.max(m.roughness, 0.82);
  if (m.map) { m.map.anisotropy = 8; m.map.needsUpdate = true; }
  // sky light on the coat: dark fur textures went solid black on the side away from the sun, so the scene's ambient light counts for
  // more on animals (cfg.fill, default 2.6). It scales with the sky, so nothing glows at night.
  const k = cfg.fur > 0 ? cfg.fur : 0, fill = cfg.fill > 0 ? cfg.fill : 2.6; if (!m.isMeshStandardMaterial) return;
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= ${fill.toFixed(2)};`);
    if (k > 0) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ float fz = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.4); outgoingLight += outgoingLight * fz * ${k.toFixed(3)}; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fur' + k.toFixed(3) + '_' + fill.toFixed(2); m.needsUpdate = true;
}

// which part of the animal a bone belongs to (by its name), and how thick that part is as a share of the animal's height
const B_SKIP = /pole|^ik|tgt|^ff|root|nub$|nub_|_end/i, B_TRUNK = /proboscis|trunk/i, B_HEAD = /head|jaw|skull|snout|muzzle|ponytail/i, B_EAR = /ear/i, B_TAIL = /tail/i, B_NECK = /neck/i;
const B_LEGTOP = /clavicle|shoulder|thigh|upperarm|backleg|hind_upper|front_upper/i, B_LEG = /leg|arm|hand|finger|calf|horselink|foot|toe|paw|pastern|lower|upper|hind|front|knee|elbow/i;
function classify(bone, headBone) {
  const n = bone.name; if (B_SKIP.test(n)) return null;
  if (B_TRUNK.test(n)) return [0.09, 1]; if (B_EAR.test(n)) return [0.08, 1]; if (B_HEAD.test(n)) return [0.17, 1];
  if (headBone) for (let p = bone.parent; p; p = p.parent) if (p === headBone) return [0.09, 1];      // whiskers, lips ... anything hanging off the head
  if (B_TAIL.test(n)) return [0.1, 0]; if (B_NECK.test(n)) return [0.2, 0]; if (B_LEGTOP.test(n)) return [0.15, 0]; if (B_LEG.test(n)) return [0.1, 0];
  return [0.29, 0];                                                                                       // spine, chest, hips
}

/** a fresh, independently animated copy of a template. root is what you add to the scene (origin = between the feet, facing +x). */
export function instantiate(tpl) {
  const scene = cloneSkinned(tpl.gltf.scene), yawG = new THREE.Group(), fit = new THREE.Group(), root = new THREE.Group();
  yawG.rotation.y = tpl.rotY; yawG.add(scene); fit.scale.setScalar(tpl.scale); fit.position.copy(tpl.off); fit.add(yawG); root.add(fit);
  const meshes = [];
  scene.traverse((o) => { if (o.isMesh) { meshes.push(o); o.receiveShadow = true; o.castShadow = tpl.cfg.shadows !== false; if (o.isSkinnedMesh) o.frustumCulled = false; for (const m of [].concat(o.material)) furLook(m, tpl.cfg); } });
  return new ModelBody(root, scene, meshes, tpl);
}

// ---------------------------------------------------------------------------------------------------------------- playing
const tmpS = new THREE.Sphere(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4();
export class ModelBody {
  constructor(root, scene, meshes, tpl) {
    this.root = root; this.meshes = meshes; this.tpl = tpl; this.cfg = tpl.cfg; this.shadow = null; this.acc = 0; this.tick = 0;
    this.mixer = Object.keys(tpl.clips).length ? new THREE.AnimationMixer(scene) : null; this.actions = {}; this.cur = null; this.curAct = null;
    for (const r of Object.keys(tpl.clips)) { const act = this.mixer.clipAction(tpl.clips[r]); if (!LOOPING.has(r)) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; } this.actions[r] = act; }
    this.animated = !!this.mixer;
    this.radius = Math.max(tpl.size.x, tpl.size.y, tpl.size.z) * 0.75 + 1;
    this.play(this.actions.idle ? 'idle' : this.actions.walk ? 'walk' : null, true);
    // the skeleton doubles as the hit volume: a shot that strikes a leg, the tail or an ear counts, in whatever pose the animal is in
    this.parts = []; const seen = new Set();
    for (const m of meshes) if (m.isSkinnedMesh) {
      const head = m.skeleton.bones.find((b) => /head/i.test(b.name) && !/nub/i.test(b.name)) || null;
      for (const b of m.skeleton.bones) { if (seen.has(b)) continue; seen.add(b); const c = classify(b, head); if (c) this.parts.push({ b, r: c[0], head: c[1], par: null }); }
    }
    const byBone = new Map(this.parts.map((p) => [p.b, p])); for (const p of this.parts) p.par = byBone.get(p.b.parent) || null;
    this.core = this.parts.filter((p) => p.r > 0.25);        // spine, chest, hips
  }
  /** world-space hit spheres [x, y, z, r, isHead] from the posed skeleton; false if this model has no skeleton */
  hitSpheres(out, a) {
    if (!this.parts.length) return false;
    const H = this.H || this.tpl.size.y * (a.scale || 1), minY = a.y - 0.1;
    for (const p of this.parts) {
      const e = p.b.matrixWorld.elements, x = e[12], y = e[13], z = e[14], r = p.r * H;
      out.push([x, Math.max(y, minY + r * 0.5), z, r, p.head]);
      if (p.par) {                                                // long bones: fill the gap to the parent joint
        const q = p.par.b.matrixWorld.elements, dx = q[12] - x, dy = q[13] - y, dz = q[14] - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), rr = (p.r + p.par.r) * 0.5 * H;
        const n = Math.min(4, Math.floor(d / (rr * 1.2)));
        for (let i = 1; i <= n; i++) { const t = i / (n + 1); out.push([x + dx * t, Math.max(y + dy * t, minY + rr * 0.5), z + dz * t, rr, p.head && p.par.head ? 1 : 0]); }
      }
    }
    return true;
  }
  setShadow(v) { if (v === this.shadow) return; this.shadow = v; for (const m of this.meshes) m.castShadow = v && this.cfg.shadows !== false; }
  play(role, instant) {
    if (role === this.cur) return;
    const next = role && this.actions[role], prev = this.curAct, fade = instant ? 0 : (this.cur === 'rest' || role === 'rest' ? 0.7 : this.cfg.fade);
    const GAIT = { walk: 1, run: 1, gallop: 1 }, sync = next && prev && prev !== next && GAIT[role] && GAIT[this.cur] ? prev.time / (prev.getClip().duration || 1) : -1;
    if (next) { next.enabled = true; next.reset(); if (sync >= 0) next.time = sync * next.getClip().duration; next.setEffectiveWeight(1); if (!next.timeScale) next.timeScale = 1; if (fade > 0) next.fadeIn(fade); next.play(); }      // walk to trot to gallop: the new stride picks up where the old one was, no stutter
    if (prev && prev !== next) { if (fade > 0) prev.fadeOut(fade); else prev.stop(); }
    this.cur = role; this.curAct = next || null;
  }
  /** choose a clip for what the creature is doing, set its playback speed from the real movement speed, advance the mixer */
  update(a, dt) {
    const st = a.cfg, sp = a.speed || 0, A = this.actions;
    tmpS.center.set(a.x, a.y + this.tpl.size.y * 0.5 * (a.scale || 1), a.z); tmpS.radius = this.radius * (a.scale || 1);
    this.root.visible = a.dist < 330 && frustum.intersectsSphere(tmpS);
    this.setShadow(!!a.mesh.castShadow);
    if (!this.mixer || !this.root.visible) return;
    // bones turned by hand last frame go back to where the animation left them first: the mixer only rewrites a bone when its value
    // changes, so without this a hand-posed bone on a still frame would keep turning, round and round
    if (this.posed && this.posed.length) { for (const b of this.posed) b.quaternion.copy(b.userData.q0); this.posed.length = 0; }
    const walkV = this.cfg.walkSpeed || st.walk || 1.5, runV = this.cfg.runSpeed || st.run || 6, split = (walkV + runV) / 2;
    let role, rate = 1;
    if (a.dead && !A.death) {                                   // no death clip: the legs give way, it goes over on its side and lies slack
      if (this.curAct) this.curAct.timeScale = 0; this.mixer.update(0);
      if (this.limp === undefined) { this.limp = []; this.root.traverse((n) => { const m = n.isBone && /^(Front|Hind)_(Upper|Lower|Cannon)_[LR]$|^Neck\d$|^Head$|^Jaw$/.exec(n.name); if (m) this.limp.push([n, m[1] ? m[1] + m[2] : n.name.replace(/\d/, '')]); }); }
      const k = Math.min(1, (a.deadT || 0) / 0.9), e = k * k * (3 - 2 * k), D = (typeof window !== 'undefined' && window.__limp) || LIMP;
      // it goes down, kicks weakly for a few seconds, and is still
      const dT = a.deadT || 0, thr = dT > 0.8 && dT < 5.5 ? Math.min(1, (dT - 0.8) * 2) * Math.max(0, 1 - (dT - 0.8) / 4.7) : 0;
      let li = 0;
      for (const [b, key] of this.limp) { const v = D[key]; if (!v) continue; li++; const kick = thr && /Lower|Cannon/.test(key) ? Math.sin(dT * (5.5 + (li % 3)) + li * 1.7) * 0.22 * thr : thr && key === 'Neck' ? Math.sin(dT * 2.3) * 0.05 * thr : 0; this.turn(b, v * e * (a.limpK == null ? 1 : a.limpK) + kick); }
      return; }
    if (a.dead) role = 'death';
    else if (a.state === 'attack' && a.leap && A.run && (a.windup || 0) < 0.92) { role = 'run'; rate = (a.windup || 0) < (a.kind === 'tiger' ? 0.42 : 0.22) ? 0.15 : 0.7; }                 // the spring itself is a stretched gallop stride; the bite comes on landing
    else if (a.rearing > 0 && A.rear) { role = 'rear'; }
    else if ((a.state === 'attack' || (a.state === 'maul' && (a.maulT || 0) > 0.45)) && A.attack) role = 'attack';
    else if (a.dispT > 0 && A.alert) role = 'alert';                                   // the threat display: up on its hind legs, roaring
    else if (a.state === 'feed' && (A.graze || A.attack)) { role = A.graze ? 'graze' : 'attack'; rate = 0.6; }
    else if (a.kind === 'horse' && a.airborne && (A.idle || A.alert)) { role = A.idle ? 'idle' : 'alert'; rate = 0.1; }      // in the air the legs stop running: they hold the jump (horseJump), nothing else
    else if (sp > 0.3) {
      const galV = this.cfg.gallopSpeed || runV * 1.7, c = this.cur, gT = (runV + galV) / 2 * (c === 'gallop' ? 0.9 : 1.08), rT = split * (c === 'run' || c === 'gallop' ? 0.88 : 1.1);      // a gait is kept until the pace has clearly changed, so it does not flicker between two at the boundary
      if (A.gallop && A.run && sp > gT) { role = 'gallop'; rate = sp / galV; }
      else if (sp > rT && A.run) { role = 'run'; rate = sp / runV; }
      else if (A.walk) { role = 'walk'; rate = sp / walkV; }
      else if (A.run) { role = 'run'; rate = sp / runV; }
      else role = A.idle ? 'idle' : null;
    } else if (a.state === 'graze' && A.graze) role = 'graze';
    else if ((a.state === 'alert' || a.state === 'warn') && A.alert) role = 'alert';
    else if (A.rest && (a.state === 'idle' || a.state === 'rest') && a.dist > (this.cur === 'rest' ? this.cfg.restDist : this.cfg.restDist + 8) && !(a.hurtT > 0)) role = 'rest';   // lies down only while nobody is near
    else role = A.idle ? 'idle' : A.walk ? 'walk' : null;
    if (role !== this.cur) { this.play(role); }
    const act = this.curAct;
    if (act) {
      let want = role === 'walk' && !A.idle && sp <= 0.3 ? 0 : Math.min(2.6, Math.max(0.35, rate));
      if (role === 'attack') want = a.state === 'feed' ? 0.5 : Math.min(1.9, Math.max(0.8, act.getClip().duration / 1.3));      // the strike lands when the game says it does
      act.timeScale += (want - act.timeScale) * Math.min(1, dt * 8);
    }
    // far creatures animate at a lower rate
    this.acc += dt; const step = a.dist < 70 ? 1 : a.dist < 160 ? 2 : 4;
    if (a.kind === 'bear' && !this.bb) { this.bb = {}; this.root.traverse((n) => { if (n.isBone) this.bb[n.name] = n; }); }
    const stand = a.kind === 'bear' && (a.rear || 0) > 0.02 && !a.dead;
    const air = a.kind === 'horse' && a.airborne && !a.dead;      // a real jump (or a real drop), not the daylight under its hooves at a downhill gallop
    if (stand || air || ++this.tick % step === 0) { this.mixer.update(this.acc); this.acc = 0; } if (stand) this.bearStand(a); if (air) this.horseJump(a);
    if (this.core.length && a.dist < 90 && dt > 0) this.recentre(a, dt);
    if (this.tick % 24 === 3 && this.parts.length && a.dist < 90) this.measure(a);
  }
  /** keep the body over the spot the game says the animal is: some clips (a gallop, a pounce) are authored a metre or more ahead of the origin */
  recentre(a, dt) {
    const o = a.mesh.matrixWorld.elements, c = Math.cos(a.h), s = Math.sin(a.h), k = a.scale || 1; let al = 0, sd = 0;
    for (const p of this.core) { const e = p.b.matrixWorld.elements, dx = e[12] - o[12], dz = e[14] - o[14]; al += dx * c + dz * s; sd += -dx * s + dz * c; }
    al /= this.core.length; sd /= this.core.length; if (!(Math.abs(al) < 6 && Math.abs(sd) < 6)) return;
    const g = Math.min(1, dt * 5); this.root.position.x -= al / k * g; this.root.position.z -= sd / k * g;
  }
  /** a bear up on its hind legs: the body is tipped up by animals.js; here the hind legs stay planted under it, the forelegs come up with the paws
   *  spread to strike, and the head looks down at what it is about to hit */
  /** turn a bone about its own X on top of the animation, remembering where it was so the next frame starts clean */
  turn(b, x, z) { if (!this.posed) this.posed = []; if (!b.userData.q0) b.userData.q0 = b.quaternion.clone(); if (this.posed.indexOf(b) < 0) { b.userData.q0.copy(b.quaternion); this.posed.push(b); } if (x) b.rotateX(x); if (z) b.rotateZ(z); }
  /** a horse in the air: forelegs folded under the chest, hind legs trailing, the neck stretched out */
  horseJump(a) {
    if (!this.hb) { this.hb = {}; this.root.traverse((n) => { if (n.isBone) this.hb[n.name] = n; }); }
    // u: +1 driving up off the ground, 0 over the top, -1 coming down. Up: knees snatched up tight under the chest, hind legs driving out
    // straight behind. Over the top: everything tucked. Down: forelegs reach for the ground, hind legs folded up and out of the way.
    const B = this.hb, P = globalThis.__HJ || HJ, k = Math.min(1, (a.lift || 0) / 0.45), e = k * k * (3 - 2 * k), u = Math.max(-1, Math.min(1, (a.jv || 0) / 5));
    // forelegs stay snatched up tight from take-off right over the top, and only unfold to reach for the ground on the way down;
    // hind legs drive out straight behind off the ground, trail over the top, and fold up clear on the way down
    const fold = u > -0.2 ? 1 : Math.max(0.15, 1 + (u + 0.2) * 1.06), back = Math.max(0, Math.min(1, 1 + u * 1.3)), w = Math.max(0, u), tuck = Math.max(0, Math.min(1, -u)) * 0.8;
    for (const sd of ['L', 'R']) {
      const ff = fold * (sd === 'L' ? 1 : 0.9);      // one knee a touch higher than the other, as they are in life
      if (B['Front_Upper_' + sd]) this.turn(B['Front_Upper_' + sd], P.fu * ff * e); if (B['Front_Lower_' + sd]) this.turn(B['Front_Lower_' + sd], P.fl * ff * e); if (B['Front_Cannon_' + sd]) this.turn(B['Front_Cannon_' + sd], P.fc * ff * e);
      if (B['Hind_Upper_' + sd]) this.turn(B['Hind_Upper_' + sd], ((P.hu + (P.h1u - P.hu) * w) * back + P.htu * tuck) * e); if (B['Hind_Lower_' + sd]) this.turn(B['Hind_Lower_' + sd], ((P.hl + (P.h1l - P.hl) * w) * back + P.htl * tuck) * e); if (B['Hind_Cannon_' + sd]) this.turn(B['Hind_Cannon_' + sd], ((P.hc + (P.h1c - P.hc) * w) * back + P.htc * tuck) * e);
    }
    for (const n of ['Neck1', 'Neck2', 'Neck3']) if (B[n]) this.turn(B[n], P.neck * e * (0.6 + 0.4 * u));
  }
  bearStand(a) {
    if (!this.bb) { this.bb = {}; this.root.traverse((n) => { if (n.isBone) this.bb[n.name] = n; }); }
    const B = this.bb, P = { hind: 0.1, front: -0.9, fore: 0.35, neck: 0.4 }, k = Math.min(1, a.rear), e = k * k * (3 - 2 * k), t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    for (const sd of ['L', 'R']) { const sg = sd === 'L' ? 1 : -1;
      if (B['Hind_Upper_' + sd]) this.turn(B['Hind_Upper_' + sd], (P.hind == null ? 0.95 : P.hind) * e);
      if (B['Front_Upper_' + sd]) this.turn(B['Front_Upper_' + sd], (P.front == null ? -0.9 : P.front) * e + sg * 0.12 * Math.sin(t * 7) * e, sg * 0.25 * e);
      if (B['Front_Lower_' + sd]) this.turn(B['Front_Lower_' + sd], (P.fore == null ? 0.5 : P.fore) * e); }
    if (B.Neck1) this.turn(B.Neck1, (P.neck == null ? 0.35 : P.neck) * e); if (B.Head) this.turn(B.Head, (P.neck == null ? 0.35 : P.neck) * 0.8 * e); if (B.Jaw) this.turn(B.Jaw, 0.3 * e);
  }
  /** the real size of the posed animal, from its skeleton (the file's rest pose is often turned or folded differently) */
  measure(a) {
    const c = Math.cos(a.h), s = Math.sin(a.h), k = a.scale || 1, o = a.mesh.matrixWorld.elements, ox = o[12], oy = o[13], oz = o[14]; let fr = -1e9, bk = 1e9, top = 0, wid = 0;   // measured from where the animal was drawn
    for (const p of this.parts) { const e = p.b.matrixWorld.elements, dx = e[12] - ox, dz = e[14] - oz, al = dx * c + dz * s, sd = Math.abs(-dx * s + dz * c); if (al > fr) fr = al; if (al < bk && !B_TAIL.test(p.b.name)) bk = al; if (e[13] - oy > top) top = e[13] - oy; if (sd > wid) wid = sd; }
    if (!(fr > bk) || !(top > 0.05) || top > this.tpl.size.y * k * 2.4 || fr - bk > 12 * top) return;       // a frame that makes no sense (just spawned or moved)
    if (!(a.fall > 0.2) && this.cur !== 'rest') this.H = Math.max(this.H || 0, top * 1.1);                 // standing height (kept while it lies down)
    const H = this.H || top * 1.1, pad = 0.14 * H;
    a.ext = { fr: (fr + pad) / k, bk: (bk - pad) / k, wid: (wid * 2 + pad) / k, h: H / k };
    if (a.bound) a.bound = { y: H * 0.5, r: Math.max(fr - bk, H) * 0.9 + 1.0 };
  }
}
/** call once per frame before updating creatures (for the view-frustum test) */
export function beginFrame(camera) { if (!camera) return; camera.updateMatrixWorld(); pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv); }

// ---------------------------------------------------------------------------------------------------------------- game glue
export const STATUS = {};            // creature id -> { state: 'loading' | 'using' | 'fallback', file, reason, clips, roles, notes }
const templates = new Map(), warned = new Set();
function setStatus(id, s) { STATUS[id] = { ...(STATUS[id] || {}), ...s }; }
/**
 * Called when a creature spawns. If its file has a `model` block: load the file (once) and swap it in; if anything fails, leave the built-in body.
 *   a    the creature instance (needs a.mesh, a.mat, a.kind, a.sp)    def  the creature definition (creatures/<id>.js)
 */
export function bind(a, def, variant = 0) {
  const m = def.model; if (!m || (!m.file && !(m.files && m.files.length))) return;
  const list = m.files && m.files.length ? [...m.files.slice(variant % m.files.length), ...m.files.slice(0, variant % m.files.length)] : [m.file];
  if (!STATUS[def.id]) setStatus(def.id, { state: 'loading', file: list[0] });
  const attach = (gltf, file) => {
    const key = def.id + '|' + file; let tpl = templates.get(key);
    if (!tpl) { tpl = makeTemplate(gltf, m, { length: a.sp.len, height: def.height || a.sp.height || a.sp.len * 0.7 }); templates.set(key, tpl); }
    const body = instantiate(tpl);
    a.mesh.add(body.root); a.mat.visible = false; a.model = body; if (!tpl.warmed && globalThis.__warmObj) { tpl.warmed = true; const v = body.root.visible; body.root.visible = true; globalThis.__warmObj(body.root); body.root.visible = v; }
    a.ext = { fr: tpl.size.x * 0.5, bk: -tpl.size.x * 0.5, wid: tpl.size.z, h: tpl.size.y };                 // the real size of what is on screen (creature units, before a.scale)
    if (body.parts.length && a.bound) { const k = a.scale || 1; a.bound = { y: tpl.size.y * 0.5 * k, r: Math.max(tpl.size.x, tpl.size.y) * 0.8 * k }; }
    setStatus(def.id, { state: 'using', file, clips: tpl.clipNames, roles: tpl.roleNames, notes: tpl.notes, sizeMetres: tpl.size.toArray().map((v) => +v.toFixed(2)) });
    if (!tpl.reported) { tpl.reported = true; console.info(`[creatures] ${def.id}: using ${file}  (animations: ${tpl.clipNames.join(', ') || 'none'}${tpl.notes.length ? ' | ' + tpl.notes.join(' | ') : ''})`); }
  };
  const next = (i) => {
    if (i >= list.length) { setStatus(def.id, { state: 'fallback' }); return; }
    const file = list[i], url = modelUrl(file);
    loadFile(url).then((gltf) => attach(gltf, file)).catch((err) => {
      if (a.model) { a.mesh.remove(a.model.root); a.model = null; a.mat.visible = true; }
      const why = (err && err.message ? err.message : String(err)).slice(0, 160);
      if (!warned.has(def.id + '|' + file)) { warned.add(def.id + '|' + file); console.warn(`[creatures] ${def.id}: could not use ${file} (${why}) - keeping the built-in ${def.id}.`); }
      setStatus(def.id, { state: 'fallback', reason: why });
      next(i + 1);
    });
  };
  next(0);
}
if (typeof window !== 'undefined') window.__creatures = { status: STATUS };
