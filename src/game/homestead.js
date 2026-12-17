// The homestead: a yard near the cabin where everything is made by hand at its own station.
//   supply locker (ammunition, firearms) · armourer's bench (hides -> armour) · medicine table · cooking fire (meat -> rations)
//   chopping block (wood) · house plot (built in four stages; the finished house has a bed) · cattle shed
// Cows and horses roam the island. Take the rope from the shed, rope an animal (E) and lead it in: each one brought home pays coins.
// A roped horse can be ridden (E to mount and dismount): faster than running, and you can still shoot from the saddle.
import * as THREE from 'three';
import { waterSurface } from './world.js';
import { mergeStatic } from './bake.js';

const M = (color, rough = 0.9, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

function signTex(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#6b4a2b'; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${40 + Math.random() * 40 | 0},${24 + Math.random() * 20 | 0},10,${0.12 + Math.random() * 0.2})`; g.fillRect(0, Math.random() * 128, 512, 1 + Math.random() * 3); }
  g.strokeStyle = '#2c1c0e'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 120);
  g.fillStyle = '#f1e3c0'; g.font = '700 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function makeHomestead(scene, { world, groundH, player, animals, weapons, shop, ui, audio, structures, game, $ }) {
  const hs = world.homestead; if (!hs) return { update() { }, near: () => null, sync() { } };
  const H = shop.home, C = Math.cos(hs.yaw), S = Math.sin(hs.yaw);
  const toW = (lx, lz) => [hs.x + lx * C - lz * S, hs.z + lx * S + lz * C];
  const toL = (x, z) => { const dx = x - hs.x, dz = z - hs.z; return [dx * C + dz * S, -dx * S + dz * C]; };
  const root = new THREE.Group(); scene.add(root);
  const wood = M(0x7b5a3a), woodD = M(0x4c3521), woodL = M(0xa98558), steel = M(0x59626b, 0.55, 0.6), steelD = M(0x2e3338, 0.6, 0.5), canvas = M(0xb8a67a, 0.95), stone = M(0x7d7b76, 0.95), red = M(0x9a2a22, 0.7), white = M(0xe6e2d6, 0.8), hide = M(0x9b6b3c, 0.95), hay = M(0xc9a646, 1), black = M(0x161616, 0.9), rope = M(0xb39a6a, 1);
  const flame = new THREE.MeshBasicMaterial({ color: 0xffa23a }), ember = new THREE.MeshBasicMaterial({ color: 0xff5a1e });
  const bx = (g, w, h, d, m, x, y, z, ry = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const cy = (g, r0, r1, h, m, x, y, z, rx = 0, rz = 0, seg = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  // a station's group sits on the ground at a local position, turned to face the middle of the yard
  const stations = [];
  const place = (lx, lz) => { const [x, z] = toW(lx, lz), g = new THREE.Group(); g.position.set(x, groundH(x, z), z); g.rotation.y = -hs.yaw + Math.atan2(-lx, -lz); root.add(g); return g; };
  const sign = (g, text, x = 0, z = 1.1, h = 2.1, flip = false) => { cy(g, 0.05, 0.06, h, woodD, x, h / 2, z); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.38), new THREE.MeshStandardMaterial({ map: signTex(text), roughness: 0.9, })); p.position.set(x, h - 0.1, z + (flip ? -0.06 : 0.06)); if (flip) p.rotation.y = Math.PI; g.add(p); const q = p.clone(); q.rotation.y += Math.PI; q.position.z += flip ? 0.12 : -0.12; g.add(q); };
  const station = (id, label, verb, lx, lz, r, build) => { const g = place(lx, lz); build(g); const [x, z] = toW(lx, lz); stations.push({ id, label, verb, x, z, r: 2.7, g }); if (r) structures.colCircles.push({ x, z, r }); return g; };

  // ---- supply locker: steel cabinet, stacked ammunition crates, a whip aerial
  station('locker', 'Supply locker', 'Open the supply locker', 11, -9, 0.9, (g) => {
    bx(g, 1.3, 2.0, 0.7, steel, 0, 1.0, 0); bx(g, 0.03, 1.8, 0.02, steelD, 0, 1.0, 0.36); for (const s of [-1, 1]) { bx(g, 0.56, 1.7, 0.03, steelD, s * 0.31, 1.0, 0.36); bx(g, 0.05, 0.22, 0.05, M(0xc9b25a, 0.4, 0.8), s * 0.09, 1.05, 0.39); }
    bx(g, 0.9, 0.42, 0.55, M(0x4d5a35, 0.9), 1.25, 0.21, 0.1, 0.2); bx(g, 0.86, 0.4, 0.52, M(0x55623a, 0.9), 1.3, 0.62, 0.05, -0.15); bx(g, 0.6, 0.3, 0.4, woodL, -1.15, 0.15, 0.2, 0.4);
    cy(g, 0.012, 0.02, 2.4, steelD, 0.5, 3.2, -0.2); sign(g, 'SUPPLIES', -1.2, 0.8);
  });
  // ---- armourer's bench: heavy table, anvil, a vest on a stand, a hide stretched to dry
  station('armour', 'Armourer’s bench', 'Work at the armourer’s bench', 4, -13, 1.2, (g) => {
    bx(g, 2.2, 0.1, 0.9, wood, 0, 0.88, 0); for (const [x, z] of [[-1, -0.35], [1, -0.35], [-1, 0.35], [1, 0.35]]) bx(g, 0.1, 0.84, 0.1, woodD, x, 0.42, z);
    bx(g, 0.5, 0.14, 0.2, steelD, -0.55, 1.14, 0); bx(g, 0.26, 0.14, 0.16, steelD, -0.55, 1.0, 0); bx(g, 0.05, 0.05, 0.42, woodL, 0.35, 0.96, 0.05, 0.5); bx(g, 0.16, 0.1, 0.1, steel, 0.47, 0.97, 0.24, 0.5);
    cy(g, 0.05, 0.07, 1.5, woodD, 1.7, 0.75, 0.2); bx(g, 0.5, 0.62, 0.26, M(0x3d4a3a, 0.85), 1.7, 1.42, 0.2); bx(g, 0.56, 0.1, 0.3, M(0x333d31, 0.85), 1.7, 1.76, 0.2);
    for (const s of [-1, 1]) cy(g, 0.04, 0.05, 2.0, woodD, -1.9, 1.0, s * 0.6); bx(g, 0.04, 0.05, 1.3, woodD, -1.9, 1.95, 0); bx(g, 0.03, 1.2, 1.0, hide, -1.9, 1.25, 0);
    sign(g, 'ARMOURER', 0, 1.0);
  });
  // ---- cooking fire: stone ring, logs, tripod and pot; the flame flickers
  let fire = null;
  station('cook', 'Cooking fire', 'Cook at the fire', -3, -12, 0.85, (g) => {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; bx(g, 0.28, 0.2, 0.2, stone, Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62, -a + 1.57); }
    for (let i = 0; i < 3; i++) cy(g, 0.06, 0.07, 0.8, black, 0, 0.1, 0, 1.57, i * 2.1, 6).rotation.y = i * 2.1;
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, p = cy(g, 0.025, 0.03, 2.0, steelD, Math.cos(a) * 0.42, 0.92, Math.sin(a) * 0.42); p.rotation.set(Math.sin(a) * -0.42, 0, Math.cos(a) * 0.42); }
    cy(g, 0.24, 0.19, 0.3, black, 0, 0.85, 0, 0, 0, 14); cy(g, 0.008, 0.008, 0.8, steelD, 0, 1.4, 0);
    fire = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 7), flame); fire.position.set(0, 0.4, 0); g.add(fire); const e = new THREE.Mesh(new THREE.CircleGeometry(0.42, 10), ember); e.rotation.x = -1.5708; e.position.y = 0.06; g.add(e);
    bx(g, 0.9, 0.34, 0.34, woodD, 1.5, 0.17, 0.2, 0.3); bx(g, 0.4, 0.05, 0.3, woodL, 1.5, 0.37, 0.2, 0.3); sign(g, 'KITCHEN', -1.4, 0.7);
  });
  // ---- medicine table under a canvas awning
  station('medic', 'Medicine table', 'Use the medicine table', -10, -9, 1.0, (g) => {
    bx(g, 1.6, 0.08, 0.8, woodL, 0, 0.84, 0); for (const [x, z] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) bx(g, 0.08, 0.8, 0.08, wood, x, 0.4, z);
    bx(g, 0.5, 0.3, 0.34, white, -0.35, 1.03, 0); bx(g, 0.22, 0.07, 0.02, red, -0.35, 1.04, 0.18); bx(g, 0.07, 0.22, 0.02, red, -0.35, 1.04, 0.18);
    for (let i = 0; i < 4; i++) cy(g, 0.045, 0.045, 0.2, M([0x7a4b22, 0x2f5c3c, 0x8a8f96, 0x5a2a5c][i], 0.3, 0.1), 0.2 + i * 0.16, 0.98, 0.1 - (i % 2) * 0.2, 0, 0, 8);
    for (const [x, z] of [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]]) cy(g, 0.045, 0.05, 2.3, woodD, x, 1.15, z); bx(g, 2.7, 0.04, 1.9, canvas, 0, 2.32, 0, 0, 0.06);
    sign(g, 'MEDICINE', 1.5, 1.0);
  });
  // ---- chopping block: a stump with the axe in it, and the log pile
  let axe = null;
  station('chop', 'Chopping block', 'Chop wood', -14, -1, 0.7, (g) => {
    cy(g, 0.36, 0.42, 0.6, wood, 0, 0.3, 0, 0, 0, 12); cy(g, 0.33, 0.33, 0.02, woodL, 0, 0.61, 0, 0, 0, 12);
    axe = new THREE.Group(); axe.position.set(0.05, 0.62, 0); axe.rotation.z = -0.5; g.add(axe); cy(axe, 0.02, 0.025, 0.85, woodL, 0, 0.42, 0); bx(axe, 0.22, 0.14, 0.03, steel, 0.06, 0.06, 0);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) cy(g, 0.11, 0.11, 1.1, r % 2 ? wood : woodD, 1.3 + r * 0.02, 0.11 + r * 0.2, -0.36 + i * 0.24 + r * 0.12, 1.5708, 0, 8);
    sign(g, 'FIREWOOD', -1.0, 0.6);
  });

  // ---- the house: four stages on a 10 x 8 m plot. A log cabin with a porch, two windows a side, a stone chimney, and inside a bed,
  // a table, a stove that glows and a lamp, so it is a place you can actually stand in. Door in the wall that faces the yard.
  const HX = -7, HZ = 9, HW = 5, HD = 4, WH = 2.8;
  const hg = new THREE.Group(); { const [x, z] = toW(HX, HZ); hg.position.set(x, groundH(x, z), z); hg.rotation.y = -hs.yaw; root.add(hg); }
  const stage = [0, 1, 2, 3, 4].map(() => { const g = new THREE.Group(); hg.add(g); return g; });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fb7c4, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.35, emissive: 0xffc878, emissiveIntensity: 0 });
  const stoveGlow = new THREE.MeshBasicMaterial({ color: 0xff7a2a }), lampM = new THREE.MeshBasicMaterial({ color: 0xffd58a });
  let houseLight = null, stoveLight = null, smokeP = [];
  {
    const g0 = stage[0]; for (const [x, z] of [[-HW, -HD], [HW, -HD], [-HW, HD], [HW, HD]]) cy(g0, 0.04, 0.04, 0.9, woodL, x, 0.45, z);
    bx(g0, HW * 2, 0.015, 0.015, rope, 0, 0.75, -HD); bx(g0, HW * 2, 0.015, 0.015, rope, 0, 0.75, HD); bx(g0, 0.015, 0.015, HD * 2, rope, -HW, 0.75, 0); bx(g0, 0.015, 0.015, HD * 2, rope, HW, 0.75, 0);
    for (let i = 0; i < 5; i++) cy(g0, 0.12, 0.12, 3.2, i % 2 ? wood : woodD, 2 + (i % 3) * 0.26, 0.12 + Math.floor(i / 3) * 0.22, HD + 1.2, 1.5708, 0, 8).rotation.z = 1.5708;
    // 1: stone footing and a plank floor
    const g1 = stage[1]; bx(g1, HW * 2 + 0.5, 0.22, HD * 2 + 0.5, stone, 0, 0.0, 0); for (let i = 0; i < 17; i++) bx(g1, 0.57, 0.05, HD * 2 - 0.1, i % 2 ? wood : woodL, -HW + 0.34 + i * 0.585, 0.13, 0);
    bx(g1, 2.6, 0.2, 1.7, stone, HW + 1.1, -0.01, 0); for (let i = 0; i < 4; i++) bx(g1, 0.6, 0.05, 1.6, i % 2 ? woodL : wood, HW + 0.36 + i * 0.62, 0.12, 0);         // the porch
    // 2: log walls. Each window is a real opening with a frame and glass.
    const g2 = stage[2];
    const logs = (len, x, z, alongX, y0, y1) => { for (let y = y0 + 0.13; y < y1 + 0.001; y += 0.26) { const o = cy(g2, 0.13, 0.13, len, (Math.round(y * 100 / 26) % 2) ? wood : woodD, x, y, z, 0, 0, 8); o.rotation.set(alongX ? 0 : 1.5708, 0, alongX ? 1.5708 : 0); } };
    const WY0 = 1.18, WY1 = 2.22;                                     // window sill and head
    for (const z of [-HD, HD]) {                                      // long walls: two windows each
      logs(HW * 2 + 0.3, 0, z, true, 0.14, WY0); logs(HW * 2 + 0.3, 0, z, true, WY1, WH);
      for (const [xa, xb] of [[-HW - 0.15, -3.3], [-1.9, 1.9], [3.3, HW + 0.15]]) logs(xb - xa, (xa + xb) / 2, z, true, WY0, WY1);
      for (const wx of [-2.6, 2.6]) { const sgn = Math.sign(z); bx(g2, 1.5, 0.08, 0.34, woodL, wx, WY0, z); bx(g2, 1.5, 0.08, 0.34, woodL, wx, WY1, z); for (const e of [-0.72, 0.72]) bx(g2, 0.08, WY1 - WY0, 0.34, woodL, wx + e, (WY0 + WY1) / 2, z); bx(g2, 0.05, WY1 - WY0, 0.1, woodL, wx, (WY0 + WY1) / 2, z); bx(g2, 1.4, WY1 - WY0, 0.03, glass, wx, (WY0 + WY1) / 2, z); bx(g2, 0.22, WY1 - WY0 + 0.1, 0.06, M(0x3f5a3a, 0.9), wx - 0.86, (WY0 + WY1) / 2, z + sgn * 0.17); bx(g2, 0.22, WY1 - WY0 + 0.1, 0.06, M(0x3f5a3a, 0.9), wx + 0.86, (WY0 + WY1) / 2, z + sgn * 0.17); }
    }
    logs(HD * 2 + 0.3, -HW, 0, false, 0.14, WH);                      // back wall
    logs(HD - 0.75, HW, -HD / 2 - 0.375, false, 0.14, WH); logs(HD - 0.75, HW, HD / 2 + 0.375, false, 0.14, WH); logs(1.5, HW, 0, false, 2.2, WH);    // front, with the doorway
    for (const e of [-0.78, 0.78]) bx(g2, 0.3, 2.2, 0.1, woodL, HW, 1.1 + 0.14, e); bx(g2, 0.3, 0.1, 1.66, woodL, HW, 2.25, 0);
    // 3: the roof, gable ends, porch roof and a stone chimney
    const g3 = stage[3], RL = HW * 2 + 1.2, rise = 2.0, half = HD + 0.6, sl = Math.hypot(half, rise), an = Math.atan2(rise, half), roofM = M(0x4a3122, 0.95), shingle = M(0x5c3d2a, 0.95);
    for (const sg of [-1, 1]) { const r = bx(g3, RL, 0.1, sl, roofM, 0, WH + rise / 2, sg * half / 2); r.rotation.set(sg * an, 0, 0); for (let k = 0; k < 7; k++) { const st = bx(g3, RL + 0.04, 0.035, 0.06, shingle, 0, WH + rise - 0.06 - (k + 0.5) * rise / 7, sg * (k + 0.5) * half / 7); st.rotation.set(sg * an, 0, 0); } for (const e of [-1, 1]) { const b = bx(g3, 0.16, 0.16, sl, woodD, e * (HW + 0.25), WH + rise / 2 - 0.09, sg * half / 2); b.rotation.set(sg * an, 0, 0); } }
    for (const e of [-1, 1]) for (let k = 0; k < 7; k++) { const w = (HD * 2) * (1 - (k + 0.5) / 7.3); bx(g3, 0.22, 0.3, w, k % 2 ? wood : woodD, e * HW, WH + 0.15 + k * 0.285, 0); }
    bx(g3, RL, 0.14, 0.2, woodD, 0, WH + rise + 0.03, 0);
    { const pr = bx(g3, 2.4, 0.08, 3.4, roofM, HW + 1.3, 2.5, 0); pr.rotation.z = -0.22; for (const z of [-1.5, 1.5]) cy(g3, 0.07, 0.08, 2.3, woodD, HW + 2.2, 1.15, z); }
    bx(g3, 1.1, WH + rise + 1.3, 1.1, stone, -HW + 0.2, (WH + rise + 1.3) / 2, HD - 1.4); bx(g3, 1.3, 0.2, 1.3, stoneD(), -HW + 0.2, WH + rise + 1.35, HD - 1.4);
    for (let i = 0; i < 5; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x8d8f92, transparent: true, opacity: 0, depthWrite: false })); sp.position.set(-HW + 0.2, WH + rise + 1.6 + i * 0.9, HD - 1.4); sp.scale.setScalar(0.8 + i * 0.35); sp.userData.i = i; g3.add(sp); smokeP.push(sp); }
    // 4: furnished. Bed, table and stools, the stove at the chimney, a shelf, a rug, a chest, the door, a lamp from the ridge.
    const g4 = stage[4], bedX = -HW + 1.5, bedZ = -HD + 1.0;
    bx(g4, 2.2, 0.34, 1.15, woodD, bedX, 0.33, bedZ); bx(g4, 0.12, 0.9, 1.15, woodD, bedX - 1.1, 0.6, bedZ); bx(g4, 2.1, 0.16, 1.05, M(0x7c2f2a, 0.95), bedX, 0.56, bedZ); bx(g4, 1.2, 0.07, 1.07, M(0x394a6b, 0.95), bedX + 0.4, 0.66, bedZ); bx(g4, 0.5, 0.13, 0.75, white, bedX - 0.72, 0.68, bedZ);
    bx(g4, 1.5, 0.08, 0.9, wood, 1.2, 0.86, -HD + 1.1); for (const [x, z] of [[0.55, -HD + 0.75], [1.85, -HD + 0.75], [0.55, -HD + 1.45], [1.85, -HD + 1.45]]) bx(g4, 0.08, 0.82, 0.08, woodD, x, 0.43, z); for (const x of [0.5, 1.9]) { cy(g4, 0.2, 0.2, 0.06, woodL, x, 0.52, -HD + 2.1, 0, 0, 10); cy(g4, 0.04, 0.05, 0.5, woodD, x, 0.27, -HD + 2.1); }
    cy(g4, 0.07, 0.07, 0.12, M(0xb9b2a4, 0.6), 1.0, 0.96, -HD + 1.0, 0, 0, 10); cy(g4, 0.13, 0.1, 0.05, M(0xb9b2a4, 0.6), 1.45, 0.93, -HD + 1.2, 0, 0, 12);
    bx(g4, 0.9, 0.95, 0.7, black, -HW + 0.95, 0.6, HD - 1.4); bx(g4, 0.5, 0.3, 0.03, stoveGlow, -HW + 1.42, 0.52, HD - 1.4).rotation.y = 1.5708; cy(g4, 0.1, 0.1, 1.9, black, -HW + 0.95, 2.0, HD - 1.4); bx(g4, 0.5, 0.5, 0.5, woodD, -HW + 1.0, 0.37, HD - 0.5);
    bx(g4, 2.2, 0.06, 0.34, wood, -1.5, 1.7, HD - 0.3); for (let i = 0; i < 5; i++) cy(g4, 0.07, 0.07, 0.24, M([0x7a4b22, 0x2f5c3c, 0x8a8f96, 0x5a2a5c, 0xb89548][i], 0.4), -2.3 + i * 0.4, 1.86, HD - 0.3, 0, 0, 8);
    bx(g4, 2.6, 0.02, 1.7, M(0x7a3b2e, 1), 0.2, 0.17, 0.6); bx(g4, 2.2, 0.021, 1.3, M(0xb08a4a, 1), 0.2, 0.172, 0.6);
    bx(g4, 1.0, 0.55, 0.6, woodD, 3.6, 0.43, HD - 0.6); bx(g4, 1.04, 0.1, 0.64, wood, 3.6, 0.74, HD - 0.6); bx(g4, 0.1, 0.12, 0.03, M(0xc9b25a, 0.4, 0.8), 3.6, 0.6, HD - 0.92);
    const dr = new THREE.Group(); dr.position.set(HW + 0.05, 0.14, 0.72); dr.rotation.y = 1.9; g4.add(dr); bx(dr, 0.07, 2.06, 1.42, woodL, 0, 1.03, -0.71); for (const y of [0.4, 1.03, 1.66]) bx(dr, 0.09, 0.1, 1.38, woodD, 0, y, -0.71); bx(dr, 0.12, 0.05, 0.05, M(0xc9b25a, 0.4, 0.8), 0.06, 1.0, -1.3);
    cy(g4, 0.012, 0.012, 1.1, black, 0, WH + 0.9, 0); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), lampM); lamp.position.set(0, WH + 0.3, 0); g4.add(lamp); const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a2622, wireframe: true })); cage.position.copy(lamp.position); g4.add(cage);
    const plamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), lampM); plamp.position.set(HW + 0.35, 2.2, -1.1); g4.add(plamp);
    if (game.pool) { houseLight = game.pool.add(0xffc98a, 16, 1.5, hg, 0, WH + 0.2, 0); stoveLight = game.pool.add(0xff8a3c, 9, 1.7, hg, -HW + 1.6, 0.7, HD - 1.4); }
  }
  function stoneD() { return M(0x57534c, 1); }
  const walls = []; let wallsOn = false;
  {
    const boxAt = (lx, lz, hx, hz) => { const [x, z] = toW(HX + lx, HZ + lz); return { x, z, hx, hz, c: C, s: S, br: Math.hypot(hx, hz) }; };
    walls.push(boxAt(0, -HD, HW + 0.2, 0.2), boxAt(0, HD, HW + 0.2, 0.2), boxAt(-HW, 0, 0.2, HD), boxAt(HW, -HD / 2 - 0.375, 0.2, HD / 2 - 0.375), boxAt(HW, HD / 2 + 0.375, 0.2, HD / 2 - 0.375));
    walls.push(boxAt(-HW + 1.5, -HD + 1.0, 1.15, 0.6), boxAt(1.2, -HD + 1.1, 0.8, 0.5), boxAt(-HW + 0.9, HD - 1.3, 0.6, 0.7));      // bed, table, stove
  }
  const showHouse = () => {
    const n = H.house | 0; stage[0].visible = n < 1; for (let i = 1; i <= 4; i++) stage[i].visible = n >= i;
    if (n >= 2 && !wallsOn) { wallsOn = true; structures.colBoxes.push(...walls.slice(0, 5)); } else if (n < 2 && wallsOn) { wallsOn = false; for (const w of walls) { const i = structures.colBoxes.indexOf(w); if (i >= 0) structures.colBoxes.splice(i, 1); } }
    if (n >= 4 && !showHouse.furn) { showHouse.furn = true; structures.colBoxes.push(...walls.slice(5)); }
    if (plotSign) plotSign.visible = n < 4;
  };
  let plotSign = null;
  { const [x, z] = toW(HX + HW + 3.4, HZ + 2.6); const g = new THREE.Group(); g.position.set(x, groundH(x, z), z); g.rotation.y = -hs.yaw + 1.5708; root.add(g); sign(g, 'HOUSE PLOT', 0, 0, 1.7); plotSign = g; const [sx, sz] = toW(HX + HW + 1.9, HZ); stations.push({ id: 'build', label: 'House plot', verb: 'Build the house', x: sx, z: sz, r: 2.6, g, off: () => H.house >= 4 }); }
  const bed = (() => { const [x, z] = toW(HX - HW + 1.9, HZ - HD + 1.9); return { x, z }; })();
  const inHouse = (x, z) => { const [lx, lz] = toL(x, z); return Math.abs(lx - HX) < HW && Math.abs(lz - HZ) < HD; };

  // ---- cattle shed: a railed pen with a roofed shelter at the back, a trough and hay; the rope hangs on the gate post
  const PX = 9, PZ = 8, PW = 5.5, PD = 4.5, pen = (() => { const [x, z] = toW(PX, PZ); return { x, z }; })();
  const pg = new THREE.Group(); pg.position.set(pen.x, groundH(pen.x, pen.z), pen.z); pg.rotation.y = -hs.yaw; root.add(pg);
  let coil = null;
  {
    const rail = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0); for (const y of [0.55, 1.0]) bx(pg, len, 0.08, 0.05, wood, (x0 + x1) / 2, y, (z0 + z1) / 2, ry); for (let t = 0; t <= len + 0.01; t += len / Math.max(1, Math.round(len / 2.2))) cy(pg, 0.06, 0.07, 1.25, woodD, x0 + (x1 - x0) * t / len, 0.62, z0 + (z1 - z0) * t / len, 0, 0, 7); };
    rail(-PW, -PD, -1.4, -PD); rail(1.4, -PD, PW, -PD); rail(-PW, PD, PW, PD); rail(-PW, -PD, -PW, PD); rail(PW, -PD, PW, PD);
    for (const x of [-PW + 0.3, 0, PW - 0.3]) for (const z of [PD - 0.2, PD - 3.0]) cy(pg, 0.08, 0.09, z > PD - 1 ? 2.2 : 2.8, woodD, x, (z > PD - 1 ? 2.2 : 2.8) / 2, z);
    const rf = bx(pg, PW * 2 + 0.4, 0.08, 3.5, M(0x6a4a34, 0.95), 0, 2.56, PD - 1.6); rf.rotation.x = -0.21;
    bx(pg, 2.2, 0.36, 0.5, woodD, -2.6, 0.3, PD - 0.7); bx(pg, 2.0, 0.06, 0.34, M(0x3f6f8a, 0.3), -2.6, 0.45, PD - 0.7);
    cy(pg, 0.55, 0.55, 1.0, hay, 3.2, 0.55, PD - 1.0, 1.5708, 0, 14); cy(pg, 0.55, 0.55, 1.0, hay, 2.0, 0.55, PD - 0.9, 1.5708, 0, 14);
    cy(pg, 0.07, 0.08, 1.9, woodD, 1.4, 0.95, -PD); coil = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 6, 14), rope); coil.position.set(1.4, 1.5, -PD - 0.12); pg.add(coil);
    sign(pg, 'CATTLE SHED', -1.4, -PD, 2.3, true);
  }
  const post = (() => { const [x, z] = toW(PX + 1.4, PZ - PD - 0.6); return { x, z }; })();
  const inPen = (x, z) => { const [lx, lz] = toL(x, z); return Math.abs(lx - PX) < PW - 0.4 && Math.abs(lz - PZ) < PD - 0.4; };

  // ---- the rope between your hand and the animal you lead
  // (two crossed ribbons, so it has thickness from every side: a 1-pixel line could not be seen)
  const RN = 12, ropeGeo = new THREE.BufferGeometry(); ropeGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(RN * 4 * 3), 3));
  { const ix = []; for (let r = 0; r < 2; r++) for (let i = 0; i < RN - 1; i++) { const a = r * RN * 2 + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } ropeGeo.setIndex(ix); }
  // ---- the jumping field: six show-jump fences in a ring on the meadow beside the homestead. Ride at one and press Space: clear it for coins,
  // clear the next for more (the run counts up), clip a rail and the run is over. Something to do with a fast horse besides getting somewhere.
  const jumps = []; let jumpField = null;
  { // find it a home: the flattest open ground within a short ride, clear of the buildings, the lake and the landmarks
    let cx = hs.x + 46, cz = hs.z - 44, bestS = 1e9;
    const keep = [[hs.x, hs.z, 48]]; for (const k in world.pois || {}) { const q = world.pois[k]; if (q && q.x != null) keep.push([q.x, q.z, 55]); } for (const e of world.extras || []) keep.push([e.x, e.z, 40]);
    for (let ring = 60; ring <= 130; ring += 14) for (let a2 = 0; a2 < 6.28; a2 += 0.35) {
      const x0 = hs.x + Math.cos(a2) * ring, z0 = hs.z + Math.sin(a2) * ring; let lo = 1e9, hi = -1e9, ok = true;
      for (const [kx, kz, kr] of keep) if (Math.hypot(x0 - kx, z0 - kz) < kr + 22) { ok = false; break; }
      if (!ok) continue;
      for (let i = 0; i < 12; i++) { const an = i / 12 * 6.283, y = groundH(x0 + Math.cos(an) * 23, z0 + Math.sin(an) * 23); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      const yc = groundH(x0, z0); lo = Math.min(lo, yc); hi = Math.max(hi, yc);
      if (lo < 2.5) continue; const sc = (hi - lo) + ring * 0.02; if (sc < bestS) { bestS = sc; cx = x0; cz = z0; }
    }
    jumpField = { x: cx, z: cz };
    { const g = new THREE.Group(); g.position.set(cx, groundH(cx, cz), cz); root.add(g); sign(g, 'JUMPING FIELD', 0, 0, 2.3); }
    const white = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.7 }), blue = new THREE.MeshStandardMaterial({ color: 0x2f6fb5, roughness: 0.6 }), red = new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.6 });
    for (let i = 0; i < 6; i++) {
      const an = i / 6 * Math.PI * 2 + 0.3, x = cx + Math.cos(an) * 21, z = cz + Math.sin(an) * 21, gy = groundH(x, z); if (gy < 1.2) continue;
      const hgt = 1.0 + (i % 3) * 0.25, half = 2.3, g = new THREE.Group(); g.position.set(x, gy, z); g.rotation.y = -an; root.add(g);            // the rails lie along the radius, so the ring is ridden round and round
      for (const sd of [-1, 1]) { for (const dz of [-0.28, 0.28]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, hgt + 0.55, 0.14), white); p.position.set(sd * half, (hgt + 0.55) / 2, dz); p.castShadow = true; g.add(p); } const ft = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 1.3), i % 2 ? blue : red); ft.position.set(sd * half, 0.06, 0); g.add(ft); }
      const rails = []; for (let k = 0; k < 3; k++) { const y = hgt - k * 0.33; if (y < 0.3) break; const r = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, half * 2, 8).rotateZ(Math.PI / 2), k === 0 ? (i % 2 ? blue : red) : white); r.position.set(0, y, 0); r.castShadow = true; g.add(r); rails.push(r); }
      jumps.push({ x, z, nx: -Math.sin(an), nz: Math.cos(an), rx: Math.cos(an), rz: Math.sin(an), half, h: hgt, rails, side: 0, cd: 0, down: 0 });
    } }
  let jumpRun = 0, jumpRunT = 0;
  function jumpCourse(px, pz, lift, R, dt) {
    if (jumpRunT > 0 && (jumpRunT -= dt) <= 0 && jumpRun) { jumpRun = 0; }
    for (const J of jumps) {
      if (J.down > 0 && (J.down -= dt) <= 0) { J.rails[0].position.y = J.h; J.rails[0].rotation.x = 0; }
      const dx = px - J.x, dz = pz - J.z, along = dx * J.nx + dz * J.nz, across = dx * J.rx + dz * J.rz;
      const sd = along > 0 ? 1 : -1; J.cd -= dt;
      if (J.side && sd !== J.side && Math.abs(across) < J.half && Math.abs(along) < 3 && J.cd <= 0) {
        J.cd = 2.5;
        if (lift > J.h * 0.78) { jumpRun += 1; jumpRunT = 14; const c = 4 * Math.min(6, jumpRun); shop.add(c, jumpRun > 1 ? 'clean jump ×' + jumpRun : 'clean jump'); if (audio.pickup) audio.pickup(); say(jumpRun > 1 ? 'Clean jump!  ' + jumpRun + ' in a row' : 'Clean jump!', 1500); H.jumps = (H.jumps || 0) + 1; }
        else if (J.down <= 0) { jumpRun = 0; J.down = 6; J.rails[0].position.y = 0.08; J.rails[0].rotation.x = 0.5; R.v *= 0.55; if (audio.thunk) audio.thunk(1.1); game.shakeT = Math.max(game.shakeT || 0, 0.16); say(lift > 0.3 ? 'Clipped the rail. Jump later, or come in faster.' : 'Press Space to jump the fence.', 2200); }
      }
      J.side = sd;
    }
  }
  const ropeLine = new THREE.Mesh(ropeGeo, new THREE.MeshBasicMaterial({ color: 0x8f7748, side: THREE.DoubleSide })); ropeLine.frustumCulled = false; ropeLine.visible = false; scene.add(ropeLine);

  // ---- abandoned camps out in the wild country: a tent, a cold fire, a flag you can see from far off, and a strongbox worth opening
  const camps = []; if (!H.camps) H.camps = [];
  {
    const C0 = game.mainIsland || { x: hs.x, z: hs.z, R: 300 }, far = (x, z) => { for (const k in world.pois) { const q = world.pois[k]; if (Math.hypot(q.x - x, q.z - z) < 90) return false; } for (const c of camps) if (Math.hypot(c.x - x, c.z - z) < 150) return false; return Math.hypot(hs.x - x, hs.z - z) > 150; };
    for (let k = 0; k < 400 && camps.length < 5; k++) {
      const an = k * 2.399963, r = C0.R * (0.3 + 0.6 * ((k * 0.618) % 1)), x = C0.x + Math.cos(an) * r, z = C0.z + Math.sin(an) * r, h = groundH(x, z);
      if (h < 5 || h > 70 || !far(x, z)) continue; let rough = 0; for (let q = 0; q < 6; q++) rough = Math.max(rough, Math.abs(groundH(x + Math.cos(q) * 5, z + Math.sin(q) * 5) - h)); if (rough > 1.9) continue;
      const g = new THREE.Group(); g.position.set(x, h, z); g.rotation.y = an; root.add(g);
      for (const s of [-1, 1]) { const t = bx(g, 2.6, 0.04, 1.9, canvas, 0, 0.78, s * 0.62); t.rotation.x = s * 0.92; } cy(g, 0.03, 0.03, 2.7, woodD, 0, 1.2, 0, 0, 1.5708); for (const e of [-1.3, 1.3]) cy(g, 0.03, 0.04, 1.3, woodD, e, 0.62, 0);
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; bx(g, 0.24, 0.16, 0.18, stone, 2.6 + Math.cos(a) * 0.5, 0.08, Math.sin(a) * 0.5, -a); } cy(g, 0.05, 0.06, 0.7, black, 2.6, 0.08, 0, 1.5708, 0.6, 6);
      cy(g, 0.04, 0.05, 6.5, woodD, -2.2, 3.25, 1.2); bx(g, 0.9, 0.55, 0.02, red, -1.74, 6.1, 1.2);
      const box = bx(g, 0.8, 0.5, 0.55, steelD, 0.9, 0.25, -1.9, 0.3), lid = bx(g, 0.84, 0.08, 0.59, steel, 0.9, 0.54, -1.9, 0.3); void box;
      const i = camps.length;
      camps.push({ x, z, g, lid, i }); if (H.camps[i]) lid.rotation.z = -1.1;
    }
  }
  // every station, stage, pen, fence and camp was built from loose parts: each now becomes a handful of meshes, one per material (three
  // hundred draws near the homestead become a few dozen). Kept apart: what moves or is shown and hidden on its own (the cooking flame,
  // the axe, the top rail of each fence, the strongbox lids, the rope coil); the house is merged stage by stage, so it still rises as built.
  let cullT = 0, jf = null;
  { if (fire) fire.userData.keep = true; if (axe) axe.userData.keep = true; if (coil) coil.userData.keep = true; for (const J of jumps) if (J.rails[0]) J.rails[0].userData.keep = true; for (const c of camps) c.lid.userData.keep = true;
    // the yard (every station and the pen within 45 m) merges as one, a draw per material; the camps and fences far out merge each on its
    // own; the house stages and the plot sign merge within themselves, since they are shown and hidden as the house goes up
    // the six fences of the jumping field (and its sign) become one more set: only their top rails, which fall when clipped, stay apart
    if (jumpField) { jf = new THREE.Group(); root.add(jf); const fs = []; const campG = new Set(camps.map((q) => q.g)); for (const c of root.children) if (c.isGroup && c !== jf && !campG.has(c) && Math.hypot(c.position.x - jumpField.x, c.position.z - jumpField.z) < 30) fs.push(c); for (const c of fs) jf.attach(c); }
    const apart = []; for (const c of root.children) if (c.isGroup && (c === hg || c === plotSign || c === jf || Math.hypot(c.position.x - hs.x, c.position.z - hs.z) > 45)) apart.push(c);
    for (const c of apart) c.userData.keep = true; for (const st of stage) mergeStatic(st); mergeStatic(root);
    for (const c of apart) { c.userData.keep = false; if (c !== hg) mergeStatic(c); } }
  const PAY = { cow: 30, horse: 45 };
  let cur = null, lead = null, chopCd = 0, swing = 0, mine = false;
  const say = (m, ms = 2400) => ui.toast(m, ms);
  const penIt = (a) => {
    a.led = false; a.penned = true; a.home = { x: pen.x, z: pen.z, r: 2.4 }; a.state = 'graze'; a.st = 4; if (lead === a) lead = null;
    if (!a.paid) { a.paid = true; if (a.kind === 'cow') H.cows++; else H.horses++; shop.add(PAY[a.kind] || 20, a.kind === 'cow' ? 'cow in the shed' : 'horse stabled'); say(a.kind === 'cow' ? 'The cow is in the shed. Milk and coin: the homestead grows.' : 'The horse is stabled. Mount it here any time.', 3600); weapons.markDirty && weapons.markDirty(); }
  };
  // riding works like the bike, except the horse keeps its own feet: W and S set the pace (Shift to gallop), A and D turn it, it leans
  // into the turn, and it never falls over. The view goes to third person when you mount (V switches) and swings round behind it.
  const R = { h: 0, v: 0, third: false, yawSet: 0, hold: 0, st: 1, blown: false, hoof: 0, dust: 0, last: null, air: false };
  try { const f = document.createElement('div'); f.id = 'gallopFx'; document.body.appendChild(f); } catch (e) { /* no DOM */ }
  let hbar = null; try { hbar = document.createElement('div'); hbar.id = 'horsebar'; hbar.innerHTML = '<span>HORSE</span><i><u></u></i>'; hbar.style.display = 'none'; document.body.appendChild(hbar); } catch (e) { /* no DOM */ }
  const mount = (a) => {
    if (lead === a) lead = null; a.led = false; a.ridden = true; a.wasPenned = a.penned; a.penned = false; player.mount = a; player.pos.x = a.x; player.pos.z = a.z; player.vel.set(0, 0, 0);
    R.h = a.h; R.v = 0; R.jumping = false; R.gather = 0; R.air = false; R.rearT = 0; R.jcd = 0; R.jbuf = 0; R.off = false; R.spHeld = true; R.last = a; R.mT = performance.now(); a.whistle = false; R.third = !!player.third; player.third = true; player.yaw = Math.atan2(-Math.cos(R.h), -Math.sin(R.h)); player.pitch = -0.12; R.yawSet = player.yaw; R.hold = 0; player.ride = { dx: Math.cos(R.h), dz: Math.sin(R.h), speed: 0 };
    if (audio.call) audio.call('whinny', 3, 0); say('Riding: W S pace, A D or the mouse to steer, Shift gallop, Space jump (higher the faster you go), C rear up, V view, Enter get down. Z whistles it back to you.', 6400);
    if (jumpField) setTimeout(() => { if (!player.mount) return; const dx = jumpField.x - player.pos.x, dz = jumpField.z - player.pos.z, d = Math.hypot(dx, dz), dir = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((Math.atan2(dx, -dz) + 6.2832) % 6.2832) / 0.7854) % 8]; say('There is a jumping field ' + Math.round(d / 10) * 10 + ' m to the ' + dir + ': six fences, coins for every clean jump.', 5200); }, 7000);
  };
  const dismount = () => {
    { const fx2 = document.getElementById('gallopFx'); if (fx2) { fx2.style.opacity = '0'; fx2.dataset.o = 0; } } R.gal = false;
    const a = player.mount; if (!a) return; player.mount = null; player.ride = null; a.ridden = false; a.speed = 0; a.lean = 0; a.lift = 0; a.squat = 0; player.rideDip = 0; R.sq = 0; R.sqV = 0; R.stS = 0; R.lookS = 0; a.jp = 0; a.jv = 0; a.rearing = 0; a.airborne = false; player.jumpCam = false; player.third = R.third; if (hbar) hbar.style.display = 'none';
    const sx = -Math.sin(a.h), sz = Math.cos(a.h); player.pos.x = a.x + sx * 1.5; player.pos.z = a.z + sz * 1.5; player.vel.set(0, 0, 0);
    if (inPen(a.x, a.z)) penIt(a); else { a.home = { x: a.x, z: a.z, r: 10 }; a.state = 'idle'; a.st = 6; }
  };
  animals.onRopeLost = (a) => { if (lead === a) lead = null; say('The rope pulled out of your hand.', 2200); };

  // after a load: the house stands as far as it was built, and the animals that were brought in are back in the shed
  const sync = () => {
    showHouse(); if (coil) coil.visible = !H.rope; for (const c of camps) c.lid.rotation.z = H.camps && H.camps[c.i] ? -1.1 : 0;
    for (const kind of ['cow', 'horse']) {
      const want = kind === 'cow' ? H.cows : H.horses; let have = animals.list.filter((a) => a.kind === kind && a.paid).length;
      for (const a of animals.list) { if (have >= want) break; if (a.kind !== kind || a.paid || a.dead) continue; const an = have * 2.3, r = 1.2 + (have % 3); a.x = pen.x + Math.cos(an) * r; a.z = pen.z + Math.sin(an) * r; a.circ.x = a.x; a.circ.z = a.z; a.y = groundH(a.x, a.z); a.paid = true; a.penned = true; a.led = false; a.home = { x: pen.x, z: pen.z, r: 2.4 }; a.state = 'graze'; have++; }
    }
  };
  shop.onBuild = (n) => { showHouse(); if (audio.thunk) audio.thunk(1); say(['', 'Foundation laid.', 'The walls are up.', 'The roof is on.', 'The house is finished. Sleep in the bed to rest until morning.'][n] || '', 3600); };
  weapons.onHome = sync; sync();

  let chopHold = false;
  const chop = () => { if (chopCd > 0) return; chopCd = 0.55; swing = 1; if (shop.gain('wood', 2, true)) { if (audio.thunk) audio.thunk(0.9); say('Wood ' + H.wood + (H.house < 4 ? '  ·  ' + Math.max(0, 6 - H.wood) + ' more for the next stage' : ''), 900); } };
  addEventListener('keyup', (e) => { if (e.code === 'KeyE') chopHold = false; });
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyE' && shop.isOpen) { game.resume && game.resume(); return; }
    if (e.code === 'KeyX' && player.active && !game.dead && !player.seated) { shop.eat(); return; }
    if (e.code === 'KeyZ' && player.active && !game.dead && !player.seated && !player.mount) {
      const h = R.last && !R.last.dead ? R.last : animals.list.find((q) => q.kind === 'horse' && q.paid && !q.dead);
      if (!h) { say('No horse knows you yet. Rope one and ride it first.', 2600); return; }
      const d = Math.hypot(h.x - player.pos.x, h.z - player.pos.z); if (d > 260) { say('Your horse is too far away to hear.', 2200); return; }
      h.penned = false; h.led = true; h.whistle = true; h.stuck = 0; if (audio._tone && audio.ready) { audio._tone(1700, 2700, 0.22, 0.16, 0, 'sine'); audio._tone(2700, 2000, 0.3, 0.16, 0, 'sine', 0.26); } say(d < 12 ? 'Your horse is right here.' : 'You whistle. Your horse is coming.', 2400); return;
    }
    const key = (e.code === 'Enter' || e.code === 'NumpadEnter') ? 'Enter' : e.code === 'KeyE' ? 'E' : '';
    if (!key || !player.active || game.dead || player.seated || !cur) return;
    const t = cur, need = cur.key || 'E';
    if (key !== need) { if (need === 'Enter' && key === 'E') say(t.kind === 'dismount' ? 'Press Enter to get down' : 'Press Enter to ride', 1600); return; }
    if (key === 'Enter') e.preventDefault();
    if (t.kind === 'station') { if (t.s.id === 'chop') { chopHold = true; chop(); }
      else if (t.s.id === 'build') { if (H.wood >= 6) { H.wood -= 6; H.house += 1; weapons.markDirty && weapons.markDirty(); if (shop.onBuild) shop.onBuild(H.house); } else say('You need 6 wood for this stage and have ' + H.wood + '. Hold E at the chopping block.', 3200); }
      else game.openShop(t.s.id); }
    else if (t.kind === 'rope') { H.rope = 1; coil.visible = false; if (audio.pickup) audio.pickup(); say('You took the rope. Rope a cow or a horse with E and lead it back to the shed.', 4200); weapons.markDirty && weapons.markDirty(); }
    else if (t.kind === 'bed') { const h = game.health; if (h) h.hp = h.max; if (game.sleep) game.sleep(); say('You slept until morning. Rested.', 3200); }
    else if (t.kind === 'door') return;                 // the door is pushed with Q (main.js shove)
    else if (t.kind === 'story') { if (game.story && game.story.use) game.story.use(); }
    else if (t.kind === 'dismount') { if (Math.abs(R.v) > 3 || R.jumping || !player.grounded) { if (!R.off) say('Whoa. Pulling up.', 1300); R.off = true; } else dismount(); }
    else if (t.kind === 'camp') { const c = t.c; H.camps[c.i] = 1; c.lid.rotation.z = -1.1; shop.add(40 + c.i * 10, 'strongbox'); shop.gain('wood', 4, true); shop.gain('food', 2, true); if (audio.pickup) audio.pickup(); say('An old strongbox: coins, firewood and two tins of food.', 3600); weapons.markDirty && weapons.markDirty(); }
    else if (t.kind === 'animal') {
      const a = t.a;
      if (!H.rope) { say('You need a rope. There is one on the gate post of the cattle shed.', 3200); return; }
      if (a.kind === 'horse') mount(a);
      else if (a.led) { a.led = false; lead = null; a.home = { x: a.x, z: a.z, r: 12 }; say('You let the cow go.', 1600); }
      else if (!a.penned) { if (lead) lead.led = false; a.led = true; lead = a; if (audio.call) audio.call('moo', 3, 0); say('Roped. Lead it to the cattle shed.', 2600); }
    }
    e.stopImmediatePropagation();
  }, true);

  // ---- missions: three tiers of work that turn a survivor into the keeper of the place. Each tier opens when the one before is done.
  // Progress is read from what you have actually built, brought home, cooked and killed; rewards are paid in coin and kit.
  if (!H.kills) H.kills = {}; if (!H.mdone) H.mdone = {};
  const nCamps = () => (H.camps || []).filter(Boolean).length, K = (k) => H.kills[k] || 0;
  const MISSIONS = [
    { id: 'roof', tier: 1, name: 'A roof of your own', what: 'Hold E at the chopping block, then press E at the house plot: four stages, six wood each', get: () => H.house, need: 4, coins: 80, kit: ['med'] },
    { id: 'cow1', tier: 1, name: 'First animal home', what: 'Take the rope from the shed gate and lead a cow in', get: () => H.cows, need: 1, coins: 40 },
    { id: 'meal', tier: 1, name: 'A hot meal', what: 'Hunt, then cook two rations at the fire (food keeps your stamina up)', get: () => H.cooked || 0, need: 2, coins: 30, kit: ['bandage', 'bandage'] },
    { id: 'herd', tier: 2, name: 'A herd', what: 'Three cows in the cattle shed', get: () => H.cows, need: 3, coins: 120 },
    { id: 'ride', tier: 2, name: 'Saddle up', what: 'Ride a horse for a kilometre and a half', get: () => Math.floor(H.rideM || 0), need: 1500, unit: ' m', coins: 100 },
    { id: 'vest', tier: 2, name: 'Hide and thread', what: 'Stitch a hide vest at the armourer’s bench', get: () => H.vests || 0, need: 1, coins: 60 },
    { id: 'boxes', tier: 2, name: 'What the others left', what: 'Find the abandoned camps (red flags) and open three strongboxes', get: nCamps, need: Math.min(3, Math.max(1, camps.length)), coins: 100, kit: ['ammoP', 'ammoR'] },
    { id: 'wolves', tier: 3, name: 'Wolf cull', what: 'Kill six wolves', get: () => K('wolf'), need: 6, coins: 150 },
    { id: 'big', tier: 3, name: 'Big game', what: 'Bring down a tiger and a bear', get: () => Math.min(1, K('tiger')) + Math.min(1, K('bear')), need: 2, coins: 250, kit: ['armor'] },
    { id: 'stable', tier: 3, name: 'Full stable', what: 'Four cows and three horses at the homestead', get: () => Math.min(4, H.cows) + Math.min(3, H.horses), need: 7, coins: 200 },
    { id: 'larder', tier: 3, name: 'A full larder', what: 'Hold ten rations at once', get: () => H.food, need: 10, coins: 80, kit: ['med', 'med'] },
  ];
  const TIER = ['', 'Settle in', 'Make it a homestead', 'Keeper of the island'];
  // the homestead's missions: always listed in open play; in the story (a soldier's survival, not a farm) only near the homestead, unless L says otherwise
  let mEl = null, mT = 0, mShow = true, mPicked = false;
  try { mEl = document.createElement('div'); mEl.id = 'missions'; document.body.appendChild(mEl); } catch (e) { /* no DOM */ }
  addEventListener('keydown', (e) => { if (e.code === 'KeyL' && !e.repeat && player.active) { mShow = mPicked ? !mShow : !(mEl && mEl.style.display !== 'none'); mPicked = true; mT = 0; } });
  const tierNow = () => { for (let t = 1; t <= 3; t++) if (MISSIONS.some((m) => m.tier === t && !H.mdone[m.id])) return t; return 4; };
  const missions = (dt) => {
    mT -= dt; if (mT > 0) return; mT = 0.5; const tier = tierNow();
    for (const m of MISSIONS) {
      if (m.tier !== tier || H.mdone[m.id] || m.get() < m.need) continue;
      H.mdone[m.id] = 1; shop.add(m.coins, m.name); for (const k of m.kit || []) weapons.give(k, true); if (audio.shard) audio.shard(); weapons.markDirty && weapons.markDirty();
      ui.toast('Mission done: ' + m.name + '  +' + m.coins + ' coins', 4200);
      if (tierNow() !== tier) setTimeout(() => ui.toast(tierNow() > 3 ? 'Every mission is done. The island is yours to keep.' : 'New missions: ' + TIER[tierNow()], 5000), 4400);
    }
    if (!mEl) return; const d = Math.round(Math.hypot(hs.x - player.pos.x, hs.z - player.pos.z));
    const want = mPicked ? mShow : (game.mode !== 'story' || d < 100);
    const show = want && player.active && !game.cine && !game.filmOn && !player.seated && !game.dimension; mEl.style.display = show ? '' : 'none'; if (!show) return;
    const t2 = tierNow();
    const rows = t2 > 3 ? '<p class="all">All missions complete</p>' : MISSIONS.filter((m) => m.tier === t2).map((m) => { const v = Math.min(m.need, m.get()), ok = H.mdone[m.id]; return `<div class="${ok ? 'ok' : ''}"><b>${m.name}</b><i>${ok ? 'done' : v + (m.unit || '') + ' / ' + m.need + (m.unit || '')}</i><small>${m.what}</small><u style="width:${Math.round(v / m.need * 100)}%"></u></div>`; }).join('');
    const html = `<h4>Missions · ${t2 > 3 ? 'done' : TIER[t2]}</h4>${rows}<em>Homestead ${d} m · L hides this</em>`; if (mEl.dataset.h !== html) { mEl.dataset.h = html; mEl.innerHTML = html; }
  };
  const out = {
    pos: hs, sync, camps, jumps, jumpField, missions: MISSIONS,
    /** under the finished roof: no rain in here */
    indoors: () => H.house >= 3 && inHouse(player.pos.x, player.pos.z),
    /** main.js reports every kill so the hunting missions can count them */
    onKill(kind) { H.kills[kind] = (H.kills[kind] || 0) + 1; },
    /** the station the player is standing at, if any */
    near() { let b = null, bd = 1e9; for (const s of stations) { if (s.id === 'chop') continue; const d = Math.hypot(s.x - player.pos.x, s.z - player.pos.z); if (d < s.r + 0.8 && d < bd) { bd = d; b = s.id; } } return b; },
    update(dt, t) {
      missions(dt);
      // the camps and the jumping fences out in the wild are a few pixels beyond 320 m: they are not drawn from further off
      if ((cullT -= dt) <= 0) { cullT = 0.5; const px = player.pos.x, pz = player.pos.z;
        for (const c of camps) c.g.visible = Math.hypot(c.x - px, c.z - pz) < 320;
        if (jf) jf.visible = Math.hypot(jumpField.x - px, jumpField.z - pz) < 340; }
      chopCd -= dt; if (chopHold) { if (cur && cur.kind === 'station' && cur.s.id === 'chop' && player.active) chop(); else chopHold = false; } const px = player.pos.x, pz = player.pos.z, far = Math.hypot(px - hs.x, pz - hs.z) > 260;
      if (fire) { fire.scale.set(1 + 0.12 * Math.sin(t * 17), 1 + 0.22 * Math.sin(t * 11.3 + 1), 1 + 0.12 * Math.sin(t * 13)); fire.rotation.y = t * 3; }
      { const lit = H.house >= 4, nt = player.night ? 1 : 0.35, inside = lit && inHouse(px, pz);
        if (houseLight) houseLight.intensity = lit ? (inside ? 16 : 9 * nt) * (0.94 + 0.06 * Math.sin(t * 9)) : 0; if (stoveLight) stoveLight.intensity = lit ? (7 + 2.5 * Math.sin(t * 12) * Math.sin(t * 5.3)) * (inside ? 1 : nt) : 0;
        glass.emissiveIntensity = lit ? 0.25 + 0.9 * (player.night ? 1 : 0) : 0; stoveGlow.color.setRGB(1, 0.42 + 0.1 * Math.sin(t * 10), 0.14);
        for (const sp of smokeP) { const u = ((t * 0.22 + sp.userData.i / smokeP.length) % 1); sp.visible = lit; sp.position.y = WH + 3.4 + u * 5; sp.position.x = -HW + 0.2 + u * u * 1.6; sp.material.opacity = 0.32 * (1 - u); sp.scale.setScalar(0.7 + u * 2.4); } }
      if (axe) { swing = Math.max(0, swing - dt * 3.2); axe.rotation.z = -0.5 - Math.sin(swing * Math.PI) * 1.3; }
      // riding: the horse goes where you go
      const m = player.mount;
      if (m) {
        if (m.dead || player.mode === 'swim' || game.dead || (R.off && Math.abs(R.v) < 1.2 && player.grounded && !R.jumping)) { R.off = false; dismount(); }
        else {
          const K = player.keys, on = (c) => K && K.has(c), thr0 = (on('KeyW') || on('ArrowUp') ? 1 : 0) - (on('KeyS') || on('ArrowDown') ? 1 : 0), thr = R.off && thr0 <= 0 ? (R.v > 0.5 ? -1 : 0) : thr0, st = (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0), wantGallop = on('ShiftLeft') || on('ShiftRight');
          // wind: a gallop spends it, anything slower gives it back; a blown horse will not gallop again until it has some breath
          if (wantGallop && !R.blown && R.v > 8) R.st = Math.max(0, R.st - dt / 26); else R.st = Math.min(1, R.st + dt / (Math.abs(R.v) < 3 ? 9 : 16));
          if (R.st <= 0 && !R.blown) { R.blown = true; say('Your horse is blown. Let it walk a while.', 2600); if (audio.call) audio.call('whinny', 6, 0); } else if (R.blown && R.st > 0.35) R.blown = false;
          if (R.off && thr0 > 0) R.off = false;
          const gr0 = groundH(px, pz), grade = Math.abs(gr0 - groundH(px + Math.cos(R.h) * 3, pz + Math.sin(R.h) * 3)) / 3, steep = player.grounded ? (R.steepL = Math.max(0, Math.min(1, (grade - 0.42) / 0.5))) : (R.steepL || 0);
          const galOn = wantGallop && !R.blown && thr > 0, top = (galOn ? 16.5 : 7.2) * (1 - 0.6 * steep);
          if (galOn && !R.gal) { R.gal = true; if (audio.call) audio.call(Math.random() < 0.5 ? 'whinny' : 'snort', 2, 0); } else if (!galOn && R.gal && R.v < 9) R.gal = false;   // the kick: it rears into a gallop
          if (hbar) { hbar.style.display = ''; hbar.firstChild.nextSibling.firstChild.style.width = Math.round(R.st * 100) + '%'; hbar.classList.toggle('low', R.blown); }
          if (!player.grounded && thr >= 0) { /* in the air it keeps the speed it left the ground with */ }
          else if (thr > 0) R.v = R.v < top ? Math.min(top, R.v + (R.v < 0 ? 12 : galOn ? (R.v < 9 ? 7.5 : 4.2) : 5.5) * dt) : Math.max(top, R.v - (4 + 10 * steep) * dt); else if (thr < 0) R.v = Math.max(-2.4, R.v - (R.v > 0 ? 11 : 3) * dt); else R.v -= Math.sign(R.v) * Math.min(Math.abs(R.v), 2.4 * dt);
          // a horse will wade, but it will not swim: at the edge of deep water it balks and stops dead
          { const dir = R.v >= 0 ? 1 : -1, look = 1.6 + Math.abs(R.v) * 0.3, ax = px + Math.cos(R.h) * look * dir, az = pz + Math.sin(R.h) * look * dir, wl = waterSurface(ax, az);
            if (wl > -1e8 && wl - groundH(ax, az) > 1.0 && Math.abs(R.v) > 0.05) { const hard = Math.abs(R.v) > 6; R.v -= Math.sign(R.v) * Math.min(Math.abs(R.v), 42 * dt); if (hard && !R.balkS) game.shakeT = Math.max(game.shakeT || 0, 0.12); R.balkS = hard; const t = performance.now(); if (!R.balk || t - R.balk > 3500) { R.balk = t; if (audio.call) audio.call('whinny', hard ? 5 : 3, 0); say('Your horse will not go into deep water.', 2200); } } }
          const real = Math.hypot(player.vel.x, player.vel.z); if (real < Math.abs(R.v) - 2.5) R.v = Math.sign(R.v) * (real + 2.5);            // a wall or a cliff stops the horse, not just the rider
          const pace = Math.min(1, Math.abs(R.v) / 13.5), rate = Math.abs(R.v) > 0.4 ? 2.3 - 1.0 * pace : 1.5;
          // steering three ways: A and D rein it round (the view swings with it), and with the reins loose it follows where you look (mouse or arrow keys)
          R.stS = (R.stS || 0) + (st - (R.stS || 0)) * Math.min(1, dt * (st ? 4.2 : 5.5));      // the rein comes on and off over a moment, so a tap of A or D is a curve, not a jerk
          if (st || Math.abs(R.stS) > 0.02) { R.lookS = 0; const dh = R.stS * rate * dt * (R.v < -0.2 ? -1 : 1); R.h += dh; player.yaw -= dh; R.yawSet = player.yaw; }
          else if (R.v > 0.6) { let dl = Math.atan2(-Math.cos(player.yaw), -Math.sin(player.yaw)) - R.h; dl = Math.atan2(Math.sin(dl), Math.cos(dl)); const want = Math.max(-1, Math.min(1, dl * 2.2)); R.lookS = (R.lookS || 0) + (want - (R.lookS || 0)) * Math.min(1, dt * 5); R.h += R.lookS * rate * dt; R.steerK = R.lookS; }
          player.ride = { dx: Math.cos(R.h), dz: Math.sin(R.h), speed: R.v };
          H.rideM = (H.rideM || 0) + real * dt; m.x = px; m.z = pz; m.circ.x = px; m.circ.z = pz; m.speed = real; m.h = R.h; m.hpT = 0.08; { const lt = -(Math.abs(R.stS) > 0.02 ? R.stS : R.v > 0.6 ? R.steerK || 0 : 0) * pace * 0.24; m.lean = (m.lean || 0) + (lt - (m.lean || 0)) * Math.min(1, dt * 5); }
          // jumping: the horse leaves the ground with you, and lands with a thump
          // Space: it gathers itself for an instant, then leaps. The faster it is going the higher and longer it flies, and while it is in the air
          // gravity eases off so the arc is long and smooth, like a show-jumper over a fence
          R.jcd = (R.jcd || 0) - dt; const onGround = player.pos.y - player.eye - groundH(px, pz) < 0.3;
          const sp0 = on('Space'); if (sp0 && !R.spHeld) R.jbuf = 0.3; R.spHeld = sp0; R.jbuf = Math.max(0, (R.jbuf || 0) - dt);
          if ((sp0 || R.jbuf > 0) && R.jcd <= 0 && onGround && !R.jumping && !R.gather && !R.off) { R.jbuf = 0; R.jcd = 1.1; R.gather = 0.13; }
          if (R.gather > 0) { R.gather -= dt; m.jp = (m.jp || 0) + (-0.07 - (m.jp || 0)) * Math.min(1, dt * 10); if (R.gather <= 0) { R.gather = 0; player.vel.y = 6.2 + Math.min(16.5, Math.abs(R.v)) * 0.2; R.jy0 = player.pos.y; { const g0 = groundH(px, pz), ch = Math.cos(R.h), sh = Math.sin(R.h); R.jcam = g0 - groundH(px + ch * 9, pz + sh * 9) < 1.6 && g0 - groundH(px + ch * 20, pz + sh * 20) < 2.4; } R.jtop = 0; player.grounded = false; R.jumping = true; R.jt = 0; R.peak = 0; if (audio.call) audio.call('snort', 2, 0); if (weapons.impact) weapons.impact(px - Math.cos(R.h) * 1.2, groundH(px, pz) + 0.1, pz - Math.sin(R.h) * 1.2, 1.4); } }
          player.jumpCam = !!R.jumping && !!R.jcam && R.jt > 0.02 && Math.abs(R.v) > 2;
          if (R.jumping) { R.jt = (R.jt || 0) + dt; R.jtop = Math.max(R.jtop || 0, player.pos.y - (R.jy0 || player.pos.y)); if (!onGround || R.jt < 0.25) { if (player.pos.y > (R.jy0 || 0) - 0.6) player.vel.y += 8.2 * dt; R.peak = Math.max(R.peak, player.pos.y - player.eye - groundH(px, pz)); } else { R.jumping = false; if (R.peak > 1.6) { R.v = Math.min(16.5, R.v + 1.2); } const top = R.jtop || 0; if (top > 2.2) { const rec = top > (H.bestJump || 0) + 0.05; if (rec) { H.bestJump = +top.toFixed(2); weapons.markDirty && weapons.markDirty(); } say((rec ? 'New record!  ' : 'Big air  ') + top.toFixed(1) + ' m' + (rec || !H.bestJump ? '' : '   (best ' + H.bestJump.toFixed(1) + ' m)'), 1900); if (weapons.impact) for (let i = 0; i < 3; i++) weapons.impact(px + (Math.random() - 0.5) * 1.6, groundH(px, pz) + 0.1, pz + (Math.random() - 0.5) * 1.6, 1.6); } } }
          const lift = Math.max(0, player.pos.y - player.eye - groundH(px, pz)); m.lift = lift > 0.08 ? lift : 0; if (R.jumping && lift > 7) R.jcam = false; m.airborne = !!R.jumping || lift > 1.0;
          // C: at a stand or a walk it rears up on its hind legs and screams. No use at all, and the best thing about owning a horse
          if (on('KeyC') && !R.rearT && Math.abs(R.v) < 3 && lift < 0.1) { R.rearT = 1.5; R.v = 0; if (audio.call) audio.call('whinny', 2, 0); }
          if (R.rearT > 0) { R.rearT = Math.max(0, R.rearT - dt); R.v *= Math.pow(0.02, dt); m.rearing = R.rearT; } else m.rearing = 0;
          jumpCourse(px, pz, lift, R, dt);
          m.jv = m.lift ? player.vel.y : 0; if (!R.gather) m.jp = (m.jp || 0) + ((m.airborne ? Math.max(-0.3, Math.min(0.5, player.vel.y * 0.075)) : 0) - (m.jp || 0)) * Math.min(1, dt * 4.5);      // nose up as it takes off, level over the top, nose down coming in to land
          if (lift > 0.35) { R.air = true; R.vy = player.vel.y; } else if (R.air) { R.air = false;
            // the landing. The harder it comes down, the deeper horse and rider sink and the slower they come back up, the louder the ground
            // answers and the wider the dust: off a height the view slams down and nods, the hooves clatter, the horse grunts and loses its stride
            const hit = Math.max(0, -(R.vy || 0)), k2 = Math.max(0.25, Math.min(1, hit / 13)), w = Math.max(0, Math.min(1, (hit - 4) / 12)), gy = groundH(px, pz);
            R.sqV = -2.6 * k2 - 4.4 * w; R.sqMax = 0.4 + 0.4 * w; R.sqK = 70 - 34 * w;
            if (audio.thud) { audio.thud(0.6 + 0.6 * k2 + 0.3 * w); if (w > 0.3) setTimeout(() => audio.thud(0.45 + 0.8 * w), 75); }
            game.shakeT = Math.max(game.shakeT || 0, 0.04 + 0.05 * k2 + 0.34 * w * w);
            if (weapons.impact) { weapons.impact(px, gy + 0.1, pz, 1.6 + 1.3 * w); const n = Math.round(2 + 10 * w); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, r = 1.0 + 1.6 * w * (0.4 + 0.6 * Math.random()), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r; weapons.impact(x, groundH(x, z) + 0.1, z, 1.1 + 1.5 * w); } }
            if (w > 0.2) { if (audio.step) for (let i = 0; i < 4; i++) setTimeout(() => audio.step('dirt', 0.7 + 0.7 * w, false), 55 + i * 60); if (audio.call && hit <= 15) audio.call('snort', 3, 0); R.v *= 1 - 0.34 * w; }
            if (hit > 15) { const hard = hit > 21; R.v *= hard ? 0.3 : 0.62; game.shakeT = Math.max(game.shakeT || 0, hard ? 0.3 : 0.16); if (audio.call) audio.call('whinny', hard ? 5 : 3, 0); if (hard && game.hurt) game.hurt(Math.min(30, (hit - 21) * 2.5 + 6), px, pz, 'fall'); say(hard ? 'A hard landing. Your horse stumbles.' : 'A heavy landing.', 1800); } }
          R.sqK = Math.min(70, (R.sqK || 70) + dt * 40);
          R.sqV = (R.sqV || 0) + (-(R.sq || 0) * R.sqK - (R.sqV || 0) * 13) * dt; R.sq = Math.max(-(R.sqMax || 0.4), Math.min(0.1, (R.sq || 0) + R.sqV * dt)); m.squat = -R.sq; player.rideDip = -R.sq;
          // hoofbeats in time with the pace, and dust kicked up at a gallop
          // hoofbeats in time with the stride: a two-beat trot, and at a gallop the rolling three-beat drum of a racehorse
          R.hoof -= dt * (0.9 + real * (real > 9 ? 0.2 : 0.42)); if (R.hoof <= 0 && real > 0.8 && !R.air) { R.hoof = 1; if (audio.step) { const k2 = 0.6 + pace * 0.8; audio.step('grass', k2, false); if (real > 9) { setTimeout(() => audio.step('grass', k2 * 0.85, false), 75); setTimeout(() => audio.step('grass', k2 * 1.1, false), 150); } } }
          R.dust -= dt; if (real > 9 && R.dust <= 0 && !R.air && weapons.impact) { R.dust = 0.11; const bx = px - Math.cos(R.h) * 1.4, bz = pz - Math.sin(R.h) * 1.4, sx = -Math.sin(R.h) * 0.4, sz = Math.cos(R.h) * 0.4; weapons.impact(bx + sx, groundH(bx, bz) + 0.1, bz + sz, 1.1); weapons.impact(bx - sx, groundH(bx, bz) + 0.1, bz - sz, 1.1); }
          // speed: streaks at the edges of the view while it runs flat out
          { const fx2 = document.getElementById('gallopFx'); if (fx2) { const o = Math.max(0, Math.min(1, (real - 10) / 5)) * 0.55; if (Math.abs((+fx2.dataset.o || 0) - o) > 0.02) { fx2.dataset.o = o; fx2.style.opacity = o.toFixed(2); } } }
          // the view comes round behind the horse unless you are looking about with the mouse
          if (R.v < -0.2) { const want = Math.atan2(-Math.cos(R.h), -Math.sin(R.h)); let dy = want - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); player.yaw += dy * Math.min(1, dt * 2.6); }
        }
      }
      // leading: pen the animal once it is inside the rails; draw the rope
      if (lead && (lead.dead || !lead.led)) lead = null;
      if (lead && inPen(lead.x, lead.z)) penIt(lead);
      ropeLine.visible = !!lead && !player.mount;
      if (ropeLine.visible) {
        const a = lead, p = ropeGeo.attributes.position, sx = Math.cos(player.yaw), sz = -Math.sin(player.yaw), x0 = px + sx * 0.28, y0 = player.pos.y - 0.62, z0 = pz + sz * 0.28, k = a.scale || 1, x1 = a.x + Math.cos(a.h) * 0.85 * k, y1 = a.y + (a.kind === 'cow' ? 1.15 : 1.5) * k, z1 = a.z + Math.sin(a.h) * 0.85 * k, len = Math.hypot(x1 - x0, z1 - z0), sag = Math.max(0.05, 0.9 - len * 0.12);
        const ox = -(z1 - z0) / (len || 1) * 0.022, oz = (x1 - x0) / (len || 1) * 0.022;
        for (let i = 0; i < RN; i++) { const u = i / (RN - 1), x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, y = Math.max(groundH(x, z) + 0.05, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * sag); p.setXYZ(i * 2, x, y - 0.022, z); p.setXYZ(i * 2 + 1, x, y + 0.022, z); p.setXYZ(RN * 2 + i * 2, x - ox, y, z - oz); p.setXYZ(RN * 2 + i * 2 + 1, x + ox, y, z + oz); } p.needsUpdate = true;
      }
      // what E would do right now
      cur = null; let label = '';
      if (player.active && !game.dead && !player.seated && !game.cine) {
        const sto = game.story; if (!m && game.mode === 'story' && sto && sto.doorNear && sto.doorNear()) { cur = { kind: 'door', key: 'Q' }; label = 'Push the door'; }
        else if (!m && game.mode === 'story' && sto && sto.useNear && sto.useNear()) { cur = { kind: 'story' }; label = sto.useNear(); }
        else if (m) { cur = { kind: 'dismount', key: 'Enter', quiet: Math.hypot(player.vel.x, player.vel.z) > 1.5 || (performance.now() - (R.mT || 0) > 7000 && !inPen(px, pz)) }; label = inPen(px, pz) ? 'Stable the horse' : 'Get down'; }
        else if (!far) {
          let bd = 1e9;
          for (const s of stations) { if (s.off && s.off()) continue; const d = Math.hypot(s.x - px, s.z - pz); if (d < s.r && d < bd) { bd = d; cur = { kind: 'station', s }; label = s.id === 'chop' ? 'Hold to chop wood  (' + H.wood + ')' : s.id === 'build' ? ['Lay the foundation', 'Raise the walls', 'Put the roof on', 'Furnish the house'][H.house] + '  (wood ' + Math.min(H.wood, 6) + '/6)' : s.verb; } }
          if (!H.rope) { const d = Math.hypot(post.x - px, post.z - pz); if (d < 2.2 && d < bd) { bd = d; cur = { kind: 'rope' }; label = 'Take the rope'; } }
          if (H.house >= 4) { const d = Math.hypot(bed.x - px, bed.z - pz); if (d < 2.3 && d < bd) { bd = d; cur = { kind: 'bed' }; label = 'Sleep until morning'; } }
        }
        if (!m && !cur) for (const c of camps) { if (H.camps[c.i]) continue; if (Math.hypot(c.x - px, c.z - pz) < 4.2) { cur = { kind: 'camp', c }; label = 'Open the strongbox'; } }
        if (!m) {
          let bd = cur ? 0 : 3.1, ba = null;
          for (const a of animals.list) { if (a.cfg.kind !== 'tame' || a.dead || a.dormant) continue; const d = a.dist != null ? a.dist : Math.hypot(a.x - px, a.z - pz); if (d < bd && (a.kind === 'horse' || !a.penned)) { bd = d; ba = a; } }
          if (ba) { cur = { kind: 'animal', a: ba, key: ba.kind === 'horse' && H.rope ? 'Enter' : 'E' }; label = ba.kind === 'horse' ? (H.rope ? 'Ride the horse' : 'Horse: you need a rope') : ba.led ? 'Let the cow go' : (H.rope ? 'Rope the cow' : 'Cow: you need a rope'); }
        }
      }
      const pr = $('prompt');
      if (pr) { if (cur && !cur.quiet && !player.underwater) { const h = '<b>' + (cur.key || 'E') + '</b> ' + label; pr.classList.remove('hidden'); if (pr.dataset.hs !== h) { pr.dataset.hs = h; pr.dataset.h = ''; pr.innerHTML = h; } mine = true; } else if (mine) { mine = false; pr.dataset.hs = ''; pr.classList.add('hidden'); } }
    },
  };
  return out;
}
