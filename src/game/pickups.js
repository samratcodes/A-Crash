// Collectible supplies scattered around both worlds: weapons, ammo, medkits, bandages, body armour and golden relics.
// Every pickup is one small merged mesh plus a faint light pillar so it can be spotted from far away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { world, groundH, waterSurface, MAIN, DINO } from './world.js';
import { mulberry32 } from './noise.js';
import { U } from './shaderlib.js';
import { viewmodels } from './weapons.js';

export const TYPES = {
  pistol: { name: 'Pistol', col: 0x59a8ff, msg: 'Pistol', snd: 'gun', gun: 1 },
  rifle: { name: 'Assault Rifle', col: 0xffa23a, msg: 'Assault Rifle', snd: 'gun', gun: 1 },
  smg: { name: 'SMG', col: 0x59ffd2, msg: 'SMG', snd: 'gun', gun: 1 },
  shotgun: { name: 'Pump Shotgun', col: 0xff8a4a, msg: 'Pump Shotgun', snd: 'gun', gun: 1 },
  sniper: { name: 'Sniper Rifle', col: 0xc8a0ff, msg: 'Sniper Rifle', snd: 'gun', gun: 1 },
  revolver: { name: 'Magnum Revolver', col: 0xff6a6a, msg: 'Magnum Revolver', snd: 'gun', gun: 1 },
  launcher: { name: 'Grenade Launcher', col: 0xff4a2a, msg: 'Grenade Launcher', snd: 'gun', gun: 1 },
  egg: { name: 'Dinosaur egg', col: 0xf2e6b8, msg: 'Dinosaur egg', snd: 'item' },
  ammoP: { name: '9mm ammo', col: 0xffe066, msg: '9mm ammo +24', snd: 'item' },
  ammoR: { name: '5.56 ammo', col: 0xffe066, msg: '5.56 ammo +60', snd: 'item' },
  ammoS: { name: '12 gauge shells', col: 0xff9a7a, msg: '12 gauge shells +8', snd: 'item' },
  ammoM: { name: '.357 rounds', col: 0x8ac8ff, msg: '.357 rounds +12', snd: 'item' },
  ammoX: { name: '7.62 rounds', col: 0xd2b8ff, msg: '7.62 rounds +10', snd: 'item' },
  ammoG: { name: '40mm grenades', col: 0xff7a4a, msg: '40mm grenades +4', snd: 'item' },
  med: { name: 'Medkit', col: 0x4cf08a, msg: 'Medkit added to the bag', snd: 'med' },
  bandage: { name: 'Bandage', col: 0x9af0b8, msg: 'Bandage added to the bag', snd: 'med' },
  armor: { name: 'Body armour', col: 0x68d0ff, msg: 'Body armour', snd: 'item' },
  relic: { name: 'Golden relic', col: 0xffd24a, msg: 'Golden relic found!', snd: 'item' },
};

const mk = (geo, color, pos, rot) => {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); const m = new THREE.Matrix4().compose(new THREE.Vector3(...(pos || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m); g.deleteAttribute('uv'); const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r, h, s = 10) => new THREE.CylinderGeometry(r, r, h, s);

const hiddenOrHand = (o) => { for (let q = o; q; q = q.parent) { if (q.visible === false || q.userData.isHand) return true; } return false; };
export function buildModels() {
  const M = {}, vms = viewmodels();
  const gunModel = (kind, sc) => {
    const parts = []; const grp = vms[kind]; grp.updateMatrixWorld(true);
    grp.traverse((o) => {
      if (!o.isMesh || hiddenOrHand(o)) return; o.updateWorldMatrix(true, false); const g = o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().makeScale(sc, sc, sc).multiply(o.matrixWorld));
      const c = new THREE.Color(o.material.userData && o.material.userData.pc != null ? o.material.userData.pc : o.material.color), n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g.index ? g.toNonIndexed() : g);
    });
    const gm = mergeGeometries(parts); gm.computeBoundingBox(); const bb = gm.boundingBox; gm.translate(-(bb.min.x + bb.max.x) / 2, 0.2 - bb.min.y, -(bb.min.z + bb.max.z) / 2);
    return mergeGeometries([gm, mk(cyl(0.5, 0.05, 22), 0x2d3a2a, [0, 0.025, 0])]);
  };
  const SC = { pistol: 2.6, revolver: 2.3, smg: 1.9, rifle: 1.3, shotgun: 1.2, sniper: 0.95, launcher: 1.3 };
  for (const k in SC) M[k] = gunModel(k, SC[k]);
  const crate = (c1, c2) => [mk(box(0.62, 0.4, 0.42), c1, [0, 0.2, 0]), mk(box(0.66, 0.06, 0.46), c2, [0, 0.4, 0]), mk(box(0.66, 0.06, 0.46), c2, [0, 0.03, 0])];
  M.ammoS = mergeGeometries([...crate(0x7a2a22, 0x3a1612), ...[-0.18, -0.06, 0.06, 0.18].map((x) => mk(cyl(0.04, 0.2, 8), 0xb3261e, [x, 0.52, 0.0])), ...[-0.18, -0.06, 0.06, 0.18].map((x) => mk(cyl(0.041, 0.05, 8), 0xc9a24a, [x, 0.42, 0.0]))]);
  M.ammoM = mergeGeometries([mk(box(0.4, 0.22, 0.28), 0x2c4a68, [0, 0.11, 0]), mk(box(0.43, 0.04, 0.3), 0x1c2e42, [0, 0.22, 0]), ...[-0.12, 0, 0.12].map((x) => mk(cyl(0.028, 0.12, 8), 0xc9a24a, [x, 0.3, 0]))]);
  M.ammoX = mergeGeometries([mk(box(0.8, 0.26, 0.3), 0x4a4d3a, [0, 0.13, 0]), mk(box(0.82, 0.05, 0.32), 0x2c2f22, [0, 0.26, 0]), mk(box(0.5, 0.04, 0.12), 0xe0d9a0, [0, 0.29, 0]), ...[-0.2, -0.07, 0.07, 0.2].map((x) => mk(cyl(0.03, 0.2, 8), 0xc9a24a, [x, 0.4, 0.0], [Math.PI / 2, 0, 0.0]))]);
  M.ammoG = mergeGeometries([mk(box(0.7, 0.3, 0.4), 0x55603a, [0, 0.15, 0]), mk(box(0.72, 0.05, 0.42), 0x2f3a20, [0, 0.3, 0]), ...[-0.2, 0, 0.2].map((x) => mk(cyl(0.07, 0.3, 10), 0x4f5a34, [x, 0.5, 0])), ...[-0.2, 0, 0.2].map((x) => mk(cyl(0.072, 0.04, 10), 0xc9a24a, [x, 0.38, 0]))]);
  M.ammoP = mergeGeometries([...crate(0x4a5a34, 0x2f3a20), ...[-0.15, 0, 0.15].map((x) => mk(cyl(0.035, 0.18, 8), 0xc99a3a, [x, 0.5, 0]))]);
  M.ammoR = mergeGeometries([...crate(0x55603a, 0x2f3a20), mk(box(0.5, 0.05, 0.3), 0xd9d36a, [0, 0.44, 0]), ...[-0.18, -0.06, 0.06, 0.18].map((x) => mk(cyl(0.03, 0.26, 8), 0xc99a3a, [x, 0.6, 0.06], [0.2, 0, 0]))]);
  M.med = mergeGeometries([mk(box(0.56, 0.36, 0.22), 0xf2f2ee, [0, 0.2, 0]), mk(box(0.34, 0.08, 0.235), 0xd8281f, [0, 0.2, 0]), mk(box(0.08, 0.3, 0.235), 0xd8281f, [0, 0.2, 0]), mk(box(0.26, 0.05, 0.05), 0x888888, [0, 0.42, 0])]);
  { const eg = (x, z, r) => { const g = new THREE.SphereGeometry(0.15, 10, 8); g.scale(1, 1.32, 1); return mk(g, 0xe9dcc0, [x, 0.3, z], [r, 0, r * 0.6]); }; M.egg = mergeGeometries([...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => mk(box(0.34, 0.09, 0.1), i % 2 ? 0x5a4630 : 0x6e5638, [Math.cos(i * 0.785) * 0.36, 0.1, Math.sin(i * 0.785) * 0.36], [0, -i * 0.785 + 1.57, 0.2])), eg(-0.12, 0.06, 0.2), eg(0.14, 0.02, -0.25), eg(0, -0.14, 0.1)]); }
  M.bandage = mergeGeometries([mk(cyl(0.13, 0.2, 14), 0xf0ede4, [0, 0.14, 0], [Math.PI / 2, 0, 0]), mk(cyl(0.135, 0.07, 14), 0xd8281f, [0, 0.14, 0], [Math.PI / 2, 0, 0]), mk(box(0.1, 0.02, 0.5), 0xf5f2ea, [0.2, 0.02, 0])]);
  M.armor = mergeGeometries([mk(box(0.5, 0.58, 0.14), 0x2c4a63, [0, 0.4, 0]), mk(box(0.13, 0.16, 0.16), 0x2c4a63, [-0.17, 0.72, 0]), mk(box(0.13, 0.16, 0.16), 0x2c4a63, [0.17, 0.72, 0]), mk(box(0.34, 0.2, 0.05), 0x1b2e40, [0, 0.45, 0.095]), mk(box(0.5, 0.06, 0.16), 0x161c22, [0, 0.14, 0])]);
  M.relic = mergeGeometries([mk(new THREE.OctahedronGeometry(0.22, 0), 0xffc83a, [0, 0.45, 0]).applyMatrix4(new THREE.Matrix4().makeScale(0.8, 1.5, 0.8)), mk(new THREE.TorusGeometry(0.34, 0.025, 5, 20), 0xffe9a0, [0, 0.45, 0], [Math.PI / 2, 0, 0]), mk(box(0.3, 0.1, 0.3), 0x6b5a3a, [0, 0.05, 0])]);
  return M;
}

const BEAM_VS = 'varying float vT; void main(){ vT = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const BEAM_FS = 'uniform vec3 uC; uniform float uT; varying float vT; void main(){ float a = pow(1.0 - vT, 1.6) * 0.2 * (0.8 + 0.2 * sin(uT * 2.0)); gl_FragColor = vec4(uC * a * 2.0, a);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n}';

let armed = false, arm0 = null;
/** ctx: {weapons, audio, toast, structures, sites} ; returns {items, update(t, dt, player)} */
export function makePickups(scene, ctx) {
  const { weapons, audio, toast, structures, sites, ruins } = ctx;
  const M = buildModels(), mats = { v: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 }), relic: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.8, emissive: 0x6a4a00, emissiveIntensity: 0.9 }) };
  const beamGeo = new THREE.CylinderGeometry(0.2, 0.2, 9, 10, 1, true); beamGeo.translate(0, 4.5, 0);
  const beamMats = {}; const beamMat = (c) => beamMats[c] || (beamMats[c] = new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(c) }, uT: U.uTime } }));
  const items = [], rng = mulberry32(5150), P = world.pois;
  const rock = (x, z) => groundH(x, z) > 2.2 && !(waterSurface(x, z) > groundH(x, z) - 0.2);
  function add(kind, x, y, z, o = {}) {
    if (x === undefined || isNaN(x)) return null;
    const T = TYPES[kind], g = new THREE.Group(); g.position.set(x, y, z);
    const mesh = new THREE.Mesh(M[kind], kind === 'relic' ? mats.relic : mats.v); mesh.castShadow = false; mesh.position.y = 0.55; mesh.scale.setScalar(T.gun ? 1 : 1.25); g.add(mesh);
    const beam = new THREE.Mesh(beamGeo, beamMat(T.col)); beam.position.y = 0.1; beam.frustumCulled = false; g.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 24), new THREE.MeshBasicMaterial({ color: T.col, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    g.visible = false; scene.add(g);
    const it = { kind, x, y, z, g, mesh, beam, ring, taken: false, ph: rng() * 6, dim: o.dim || 0, lock: !!o.lock, dropped: !!o.dropped, indoor: !!o.indoor }; items.push(it); if (kind === 'relic' && !o.dropped) weapons.S.relicsTotal++; return it;
  }
  const ground = (x, z, up = 0.1) => groundH(x, z) + up;
  const near = (x, z, kind, dx = 0, dz = 0) => add(kind, x + dx, ground(x + dx, z + dz), z + dz);

  // ---- hand placed: every site gets its reward
  {
    const cab = P.cabin, cf = P.campfire;
    near(cf.x, cf.z, 'pistol', 3.2, 2.0); near(cf.x, cf.z, 'ammoP', 4.6, 0.8); near(cf.x, cf.z, 'med', -3.4, 3.0); near(cf.x, cf.z, 'bandage', -2.0, -3.4);
    const lh = structures.lighthouse;
    if (lh) {
      const top = lh.at(1.9, lh.tEnd + 0.9, 0.12); add('sniper', top.x, top.y + 0.1, top.z);
      const g2 = lh.at(3.35, lh.tEnd + 2.6, 0.12); add('relic', g2.x, g2.y, g2.z); const g3 = lh.at(1.2, lh.tEnd + 0.9, 0.12); add('ammoX', g3.x, g3.y + 0.1, g3.z);
      const ins = lh.inside(); add('med', ins.x, ins.y + 0.15, ins.z);
      const mid = lh.at(1.85, 0.6 + 40 * 0.274, -43 * 0.28 + 0.12); add('ammoR', mid.x, mid.y + 0.1, mid.z);
    }
    if (sites.temple) {
      const t = sites.temple, a = t.at(-2.6, 1.05, -3.0); add('relic', a.x, a.y, a.z);
      const b = t.at(2.5, 0.1, 2.5); add('revolver', b.x, b.y + 0.1, b.z); const b2 = t.at(3.4, 0.1, 1.2); add('ammoM', b2.x, b2.y + 0.1, b2.z); const c = t.at(-1.5, 0.1, 3.0); add('armor', c.x, c.y + 0.1, c.z);
      const f = t.at(27.5, 0, 6.5); add('med', f.x, ground(f.x, f.z), f.z);      // beside the stair foot, clear of the braziers, the lions and Nandi
    }
    if (sites.cave) {
      const a = sites.cave.at(38, -3.4), b = sites.cave.at(22, 1.4), c = sites.cave.at(30, -1.2);
      add('shotgun', a.x, a.y + 0.1, a.z); add('armor', b.x, b.y + 0.1, b.z); add('ammoR', c.x, c.y + 0.1, c.z); const e2 = sites.cave.at(33, -2.2); add('ammoS', e2.x, e2.y + 0.1, e2.z);
      const d = sites.cave.at(36, 2.8); add('relic', d.x, d.y + 0.1, d.z);
    }
    near(P.lighthouse.x, P.lighthouse.z, 'ammoP', -7, 8); near(P.lighthouse.x, P.lighthouse.z, 'med', 8, 7);
    near(P.cabin.x, P.cabin.z, 'med', 6, 9); near(P.cabin.x, P.cabin.z, 'ammoP', -6, 9);
    near(P.jungle.x, P.jungle.z, 'relic', 12, 4); near(P.jungle.x, P.jungle.z, 'med', -14, 6);
    for (const v of world.volcanoes) {
      const main = v.tag === 'main', a0 = v.flowAng[0] + 1.3, rx = v.x + Math.cos(a0) * v.Rr * 1.15, rz = v.z + Math.sin(a0) * v.Rr * 1.15;
      add('relic', rx, ground(rx, rz), rz);
      const fx = v.x + Math.cos(a0 + 2.8) * v.Rb * 0.92, fz = v.z + Math.sin(a0 + 2.8) * v.Rb * 0.92; if (rock(fx, fz)) near(fx, fz, 'med');
      if (main) { const ex = v.x + Math.cos(a0 + 2.0) * v.Rb * 0.55, ez = v.z + Math.sin(a0 + 2.0) * v.Rb * 0.55; near(ex, ez, 'ammoR'); }
    }
    const dn = world.dino;
    if (dn.nests) for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4, r = 7 + (i % 3) * 6; near(dn.nests.x, dn.nests.z, 'egg', Math.cos(a) * r, Math.sin(a) * r); }      // the nesting ground: eggs are worth a lot, and taking one is heard
    if (dn.portal) {
      near(dn.portal.x, dn.portal.z, 'med', Math.cos(dn.portal.yaw + 1.2) * 6, Math.sin(dn.portal.yaw + 1.2) * 6); near(dn.portal.x, dn.portal.z, 'ammoP', Math.cos(dn.portal.yaw - 1.2) * 7, Math.sin(dn.portal.yaw - 1.2) * 7);
      const c = dn.camp; const o = (k, dx, dz) => near(c.x, c.z, k, dx, dz);
      o('rifle', 2.5, 2); o('smg', -3, -1.5); o('ammoR', 4, -2); o('ammoP', -1, 4); o('med', 1, -4); o('med', -4, 3); o('armor', 5, 3); o('launcher', -5, -3); o('ammoG', -6.5, -1.5); o('ammoG', -4, -5); o('bandage', 3, 5); o('ammoS', 6, 0.5); o('ammoX', 1, 6.5);
      const n = dn.nests; near(n.x, n.z, 'relic', 5, 3); near(n.x, n.z, 'ammoR', -6, 2); near(n.x, n.z, 'revolver', 2, -5); near(n.x, n.z, 'ammoM', 4, -6); near(n.x, n.z, 'med', 0, 8);
      near(dn.bones.x, dn.bones.z, 'relic', 4, 3); near(dn.bones.x, dn.bones.z, 'med', -5, 4);
      const l = dn.lake, la = 0.4; near(l.x + Math.cos(la) * (l.R + 6), l.z + Math.sin(la) * (l.R + 6), 'med'); near(l.x + Math.cos(la + 2.5) * (l.R + 8), l.z + Math.sin(la + 2.5) * (l.R + 8), 'armor');
    }
  }
  for (const l of (ruins && ruins.loot) || []) add(l.kind, l.x, l.y == null ? ground(l.x, l.z) : l.y, l.z, { indoor: l.y != null });      // (set on a floor: inside a building)
  // ---- scattered supply drops
  const W = [['ammoP', 3], ['ammoR', 3], ['ammoS', 1.6], ['ammoM', 1.2], ['ammoX', 1], ['ammoG', 0.5], ['med', 3], ['bandage', 3], ['armor', 1], ['pistol', 0.6], ['rifle', 0.5], ['smg', 0.45], ['shotgun', 0.4], ['revolver', 0.4], ['sniper', 0.22], ['launcher', 0.14]], WT = W.reduce((s, w) => s + w[1], 0);
  const pick = () => { let r = rng() * WT; for (const [k, w] of W) { r -= w; if (r <= 0) return k; } return 'med'; };
  const scatter = (cx, cz, rMin, rMax, n, avoid) => {
    let placed = 0;
    for (let t = 0; t < 900 && placed < n; t++) {
      const a = rng() * 6.283, r = rMin + rng() * (rMax - rMin), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = groundH(x, z);
      if (h < 3 || !rock(x, z)) continue;
      const sl = Math.hypot(groundH(x + 3, z) - groundH(x - 3, z), groundH(x, z + 3) - groundH(x, z - 3)) / 6; if (sl > 0.45) continue;
      if (world.volcanoes.some((v) => { const d = Math.hypot(x - v.x, z - v.z); return d < v.Rr * 1.4 && d > 0; })) continue;
      if (items.some((o) => Math.hypot(o.x - x, o.z - z) < 38)) continue;
      add(pick(), x, h + 0.1, z); placed++;
    }
  };
  scatter(MAIN.x, MAIN.z, 30, MAIN.R * 1.05, 16); scatter(DINO.x, DINO.z, 40, DINO.R * 1.05, 10);
  let tNow = 0, fullT = -9;
  function take(it) {
    it.taken = true; it.g.visible = false; if (it.kind !== 'egg') weapons.give(it.kind); const T = TYPES[it.kind]; audio.pickup(T.snd);
    if (!T.gun) toast(T.msg);
    if (it.kind === 'relic') { const S = weapons.S; if (S.relics >= S.relicsTotal) toast('All golden relics collected! You are a true explorer.'); else toast(`Golden relic ${S.relics}/${S.relicsTotal}`); }
    if (ctx.onTake) ctx.onTake(it);
  }
  return {
    items, add, TYPES, take, models: M,
    /** throw an item from the bag onto the ground in front of the player; it can't be re-collected until the player walks away */
    drop(kind, x, y, z, dim = 0) { const a = rng() * 6.283, r = 0.9 + rng() * 0.5, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; return add(kind, px, Math.max(groundH(px, pz) + 0.1, y), pz, { lock: true, dim, dropped: true }); },
    nearby(x, z, y, r = 4) { return items.filter((it) => !it.taken && Math.hypot(it.x - x, it.z - z) < r && Math.abs(it.y - y) < 4); },
    update(t, dt, pl) {
      tNow = t;
      // nothing is picked up until you have actually moved: the story parks you at the camp for an instant before the film, and that
      // used to put the camp's pistol in your hand before the plane had even crashed
      if (!armed) { if (!arm0) arm0 = [pl.x, pl.z, t]; if (Math.hypot(pl.x - arm0[0], pl.z - arm0[1]) < 1.2 && t - arm0[2] < 600) return; armed = true; }
      for (const it of items) {
        if (it.taken) continue;
        const dx = it.x - pl.x, dz = it.z - pl.z, d2 = dx * dx + dz * dz, vis = d2 < 320 * 320 && !pl.cine;              // (nothing floats or glows in a film)
        if (it.g.visible !== vis) it.g.visible = vis;
        if (!vis) continue;
        it.mesh.rotation.y = t * 1.4 + it.ph; it.mesh.position.y = 0.6 + Math.sin(t * 2 + it.ph) * 0.08; it.beam.visible = d2 > (it.indoor ? 14 * 14 : 3.5 * 3.5) && d2 < 110 * 110;      // indoors the pillar of light would stand through the roof: up close, only the ring
        if (it.lock) { if (d2 > 3.4 * 3.4) it.lock = false; continue; }
        const rr = weapons.usesAmmo && weapons.usesAmmo(it.kind) ? 5.2 : 1.7;
        if (d2 < rr * rr && Math.abs(pl.y - it.y) < 3.2 && pl.alive) {
          if (!weapons.canTake(it.kind)) { if (t - fullT > 4) { fullT = t; toast(weapons.whyNot(it.kind) === 'pouch' ? 'Your pouch for that ammunition is full' : 'Your bag is too heavy (' + weapons.weight().toFixed(0) + ' / ' + weapons.capacity() + ' kg). Press Tab to drop something, or sew a bigger pack from hides at the homestead.'); } continue; }
          take(it);
        }
      }
    },
  };
}
