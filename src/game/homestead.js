// The homestead: a yard near the cabin where everything is made by hand at its own station.
//   supply locker (ammunition, firearms) · armourer's bench (hides -> armour) · medicine table · cooking fire (meat -> rations)
//   chopping block (wood) · house plot (built in four stages; the finished house has a bed) · cattle shed
// Cows and horses roam the island. Take the rope from the shed, rope an animal (E) and lead it in: each one brought home pays coins.
// A roped horse can be ridden (E to mount and dismount): faster than running, and you can still shoot from the saddle.
import * as THREE from 'three';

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

  // ---- the house: four stages on a 7 x 6 m plot. Door in the wall that faces the yard.
  const HX = -6, HZ = 8, HW = 3.5, HD = 3.0;
  const hg = new THREE.Group(); { const [x, z] = toW(HX, HZ); hg.position.set(x, groundH(x, z), z); hg.rotation.y = -hs.yaw; root.add(hg); }
  const stage = [0, 1, 2, 3, 4].map(() => { const g = new THREE.Group(); hg.add(g); return g; });
  {
    const g0 = stage[0]; for (const [x, z] of [[-HW, -HD], [HW, -HD], [-HW, HD], [HW, HD]]) cy(g0, 0.04, 0.04, 0.9, woodL, x, 0.45, z);
    bx(g0, HW * 2, 0.015, 0.015, rope, 0, 0.75, -HD); bx(g0, HW * 2, 0.015, 0.015, rope, 0, 0.75, HD); bx(g0, 0.015, 0.015, HD * 2, rope, -HW, 0.75, 0); bx(g0, 0.015, 0.015, HD * 2, rope, HW, 0.75, 0);
    const g1 = stage[1]; bx(g1, HW * 2 + 0.3, 0.2, HD * 2 + 0.3, stone, 0, 0.0, 0); for (let i = 0; i < 12; i++) bx(g1, 0.56, 0.04, HD * 2, i % 2 ? wood : woodL, -HW + 0.3 + i * 0.585, 0.12, 0);
    const g2 = stage[2], WH = 2.6, logs = (len, x, z, ry, y0 = 0.14, y1 = WH) => { for (let y = y0 + 0.13; y < y1; y += 0.26) { const o = cy(g2, 0.13, 0.13, len, (Math.round(y * 10) % 2) ? wood : woodD, x, y, z, 1.5708, 0, 8); o.rotation.set(ry ? 0 : 1.5708, 0, ry ? 1.5708 : 0); } };
    logs(HW * 2 + 0.3, 0, -HD, 1.5708); logs(HW * 2 + 0.3, 0, HD, 1.5708); logs(HD * 2 + 0.3, -HW, 0, 0);                    // back and sides
    logs(HD - 0.6, HW, -HD / 2 - 0.3, 0); logs(HD - 0.6, HW, HD / 2 + 0.3, 0); logs(1.3, HW, 0, 0, 2.05);                    // front, with the doorway
    const g3 = stage[3], RL = HW * 2 + 1.0, rise = 1.5, half = HD + 0.5, sl = Math.hypot(half, rise), an = Math.atan2(rise, half);
    for (const s of [-1, 1]) { const r = bx(g3, RL, 0.09, sl, M(0x5a3b28, 0.9), 0, WH + rise / 2, s * half / 2); r.rotation.set(s * an, 0, 0); for (const e of [-1, 1]) { const b = bx(g3, 0.14, 0.14, sl, woodD, e * (HW + 0.1), WH + rise / 2 - 0.08, s * half / 2); b.rotation.set(s * an, 0, 0); } }
    for (const e of [-1, 1]) for (let k = 0; k < 5; k++) { const w = (HD * 2) * (1 - (k + 0.5) / 5.4); bx(g3, 0.2, 0.3, w, k % 2 ? wood : woodD, e * HW, WH + 0.15 + k * 0.29, 0); }
    bx(g3, RL, 0.12, 0.16, woodD, 0, WH + rise + 0.02, 0);
    const g4 = stage[4]; bx(g4, 2.0, 0.3, 1.0, woodD, -HW + 1.3, 0.3, -HD + 0.8); bx(g4, 1.9, 0.14, 0.92, M(0x7c2f2a, 0.95), -HW + 1.3, 0.5, -HD + 0.8); bx(g4, 0.4, 0.12, 0.7, white, -HW + 0.55, 0.62, -HD + 0.8);
    bx(g4, 0.7, 0.8, 0.6, black, -HW + 0.7, 0.54, HD - 0.7); cy(g4, 0.09, 0.09, 3.4, black, -HW + 0.7, 2.6, HD - 0.7); bx(g4, 0.9, 0.06, 0.6, wood, 1.2, 0.8, HD - 0.6); for (const x of [0.85, 1.55]) bx(g4, 0.06, 0.66, 0.5, woodD, x, 0.47, HD - 0.6);
    const d = bx(g4, 0.07, 1.95, 1.0, woodL, HW + 0.3, 1.1, 0.75, 1.1); void d; const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd58a })); lamp.position.set(HW + 0.25, 2.2, -0.8); g4.add(lamp);
  }
  const walls = []; let wallsOn = false;
  {
    const boxAt = (lx, lz, hx, hz) => { const [x, z] = toW(HX + lx, HZ + lz); return { x, z, hx, hz, c: C, s: S, br: Math.hypot(hx, hz) }; };
    walls.push(boxAt(0, -HD, HW + 0.2, 0.2), boxAt(0, HD, HW + 0.2, 0.2), boxAt(-HW, 0, 0.2, HD), boxAt(HW, -HD / 2 - 0.3, 0.2, HD / 2 - 0.3), boxAt(HW, HD / 2 + 0.3, 0.2, HD / 2 - 0.3));
  }
  const showHouse = () => {
    const n = H.house | 0; stage[0].visible = n < 1; for (let i = 1; i <= 4; i++) stage[i].visible = n >= i;
    if (n >= 2 && !wallsOn) { wallsOn = true; structures.colBoxes.push(...walls); } else if (n < 2 && wallsOn) { wallsOn = false; for (const w of walls) { const i = structures.colBoxes.indexOf(w); if (i >= 0) structures.colBoxes.splice(i, 1); } }
  };
  { const [x, z] = toW(HX + HW + 1.6, HZ); const g = new THREE.Group(); g.position.set(x, groundH(x, z), z); g.rotation.y = -hs.yaw + 1.5708; root.add(g); sign(g, 'HOUSE PLOT', 1.9, 0, 1.7); stations.push({ id: 'build', label: 'House plot', verb: 'Build the house', x, z, r: 2.6, g }); }
  const bed = (() => { const [x, z] = toW(HX - HW + 1.5, HZ - HD + 1.2); return { x, z }; })();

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
  const PAY = { cow: 30, horse: 45 };
  let cur = null, lead = null, chopCd = 0, swing = 0, mine = false;
  const say = (m, ms = 2400) => ui.toast(m, ms);
  const penIt = (a) => {
    a.led = false; a.penned = true; a.home = { x: pen.x, z: pen.z, r: 2.4 }; a.state = 'graze'; a.st = 4; if (lead === a) lead = null;
    if (!a.paid) { a.paid = true; if (a.kind === 'cow') H.cows++; else H.horses++; shop.add(PAY[a.kind] || 20, a.kind === 'cow' ? 'cow in the shed' : 'horse stabled'); say(a.kind === 'cow' ? 'The cow is in the shed. Milk and coin: the homestead grows.' : 'The horse is stabled. Mount it here any time.', 3600); weapons.markDirty && weapons.markDirty(); }
  };
  // riding works like the bike, except the horse keeps its own feet: W and S set the pace (Shift to gallop), A and D turn it, it leans
  // into the turn, and it never falls over. The view goes to third person when you mount (V switches) and swings round behind it.
  const R = { h: 0, v: 0, third: false, yawSet: 0, hold: 0 };
  const mount = (a) => {
    if (lead === a) lead = null; a.led = false; a.ridden = true; a.wasPenned = a.penned; a.penned = false; player.mount = a; player.pos.x = a.x; player.pos.z = a.z; player.vel.set(0, 0, 0);
    R.h = a.h; R.v = 0; R.third = !!player.third; player.third = true; R.yawSet = player.yaw; R.hold = 0; player.ride = { dx: Math.cos(R.h), dz: Math.sin(R.h), speed: 0 };
    if (audio.call) audio.call('whinny', 3, 0); say('Riding: W S pace, A D steer, Shift gallop, V view, E get down.', 5200);
  };
  const dismount = () => {
    const a = player.mount; if (!a) return; player.mount = null; player.ride = null; a.ridden = false; a.speed = 0; a.lean = 0; player.third = R.third;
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

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyE' && shop.isOpen) { game.resume && game.resume(); return; }
    if (e.code === 'KeyX' && player.active && !game.dead && !player.seated) { shop.eat(); return; }
    if (e.code !== 'KeyE' || !player.active || game.dead || player.seated || !cur) return;
    const t = cur;
    if (t.kind === 'station') { if (t.s.id === 'chop') { if (chopCd <= 0) { chopCd = 0.85; swing = 1; if (H.wood >= 40) say('You cannot carry more wood. Build with it at the house plot.'); else { shop.gain('wood', 1, true); if (audio.thunk) audio.thunk(0.9); say('Wood ' + H.wood, 900); } } } else game.openShop(t.s.id); }
    else if (t.kind === 'rope') { H.rope = 1; coil.visible = false; if (audio.pickup) audio.pickup(); say('You took the rope. Rope a cow or a horse with E and lead it back to the shed.', 4200); weapons.markDirty && weapons.markDirty(); }
    else if (t.kind === 'bed') { const h = game.health; if (h) h.hp = h.max; if (game.sleep) game.sleep(); say('You slept until morning. Rested.', 3200); }
    else if (t.kind === 'door') return;                 // the door is pushed with Q (main.js shove)
    else if (t.kind === 'dismount') dismount();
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
    { id: 'roof', tier: 1, name: 'A roof of your own', what: 'Chop wood at the block and build the house, all four stages', get: () => H.house, need: 4, coins: 80, kit: ['med'] },
    { id: 'cow1', tier: 1, name: 'First animal home', what: 'Take the rope from the shed gate and lead a cow in', get: () => H.cows, need: 1, coins: 40 },
    { id: 'meal', tier: 1, name: 'A hot meal', what: 'Hunt, then cook two rations at the fire', get: () => H.cooked || 0, need: 2, coins: 30, kit: ['bandage', 'bandage'] },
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
  let mEl = null, mT = 0, mShow = true;
  try { mEl = document.createElement('div'); mEl.id = 'missions'; document.body.appendChild(mEl); } catch (e) { /* no DOM */ }
  addEventListener('keydown', (e) => { if (e.code === 'KeyL' && !e.repeat && player.active) { mShow = !mShow; mT = 0; } });
  const tierNow = () => { for (let t = 1; t <= 3; t++) if (MISSIONS.some((m) => m.tier === t && !H.mdone[m.id])) return t; return 4; };
  const missions = (dt) => {
    mT -= dt; if (mT > 0) return; mT = 0.5; const tier = tierNow();
    for (const m of MISSIONS) {
      if (m.tier !== tier || H.mdone[m.id] || m.get() < m.need) continue;
      H.mdone[m.id] = 1; shop.add(m.coins, m.name); for (const k of m.kit || []) weapons.give(k, true); if (audio.shard) audio.shard(); weapons.markDirty && weapons.markDirty();
      ui.toast('Mission done: ' + m.name + '  +' + m.coins + ' coins', 4200);
      if (tierNow() !== tier) setTimeout(() => ui.toast(tierNow() > 3 ? 'Every mission is done. The island is yours to keep.' : 'New missions: ' + TIER[tierNow()], 5000), 4400);
    }
    if (!mEl) return; const show = mShow && player.active && !game.cine && !game.filmOn && !player.seated; mEl.style.display = show ? '' : 'none'; if (!show) return;
    const t2 = tierNow(), d = Math.round(Math.hypot(hs.x - player.pos.x, hs.z - player.pos.z));
    const rows = t2 > 3 ? '<p class="all">All missions complete</p>' : MISSIONS.filter((m) => m.tier === t2).map((m) => { const v = Math.min(m.need, m.get()), ok = H.mdone[m.id]; return `<div class="${ok ? 'ok' : ''}"><b>${m.name}</b><i>${ok ? 'done' : v + (m.unit || '') + ' / ' + m.need + (m.unit || '')}</i><small>${m.what}</small><u style="width:${Math.round(v / m.need * 100)}%"></u></div>`; }).join('');
    const html = `<h4>Missions · ${t2 > 3 ? 'done' : TIER[t2]}</h4>${rows}<em>Homestead ${d} m · L hides this</em>`; if (mEl.dataset.h !== html) { mEl.dataset.h = html; mEl.innerHTML = html; }
  };
  const out = {
    pos: hs, sync, camps, missions: MISSIONS,
    /** main.js reports every kill so the hunting missions can count them */
    onKill(kind) { H.kills[kind] = (H.kills[kind] || 0) + 1; },
    /** the station the player is standing at, if any */
    near() { let b = null, bd = 1e9; for (const s of stations) { if (s.id === 'chop') continue; const d = Math.hypot(s.x - player.pos.x, s.z - player.pos.z); if (d < s.r + 0.8 && d < bd) { bd = d; b = s.id; } } return b; },
    update(dt, t) {
      missions(dt);
      chopCd -= dt; const px = player.pos.x, pz = player.pos.z, far = Math.hypot(px - hs.x, pz - hs.z) > 260;
      if (fire) { fire.scale.set(1 + 0.12 * Math.sin(t * 17), 1 + 0.22 * Math.sin(t * 11.3 + 1), 1 + 0.12 * Math.sin(t * 13)); fire.rotation.y = t * 3; }
      if (axe) { swing = Math.max(0, swing - dt * 3.2); axe.rotation.z = -0.5 - Math.sin(swing * Math.PI) * 1.3; }
      // riding: the horse goes where you go
      const m = player.mount;
      if (m) {
        if (m.dead || player.mode === 'swim' || game.dead) dismount();
        else {
          const K = player.keys, on = (c) => K && K.has(c), thr = (on('KeyW') || on('ArrowUp') ? 1 : 0) - (on('KeyS') || on('ArrowDown') ? 1 : 0), st = (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0), top = on('ShiftLeft') || on('ShiftRight') ? 13.5 : 7.2;
          if (thr > 0) R.v = R.v < top ? Math.min(top, R.v + (R.v < 0 ? 12 : 5.5) * dt) : Math.max(top, R.v - 4 * dt); else if (thr < 0) R.v = Math.max(-2.4, R.v - (R.v > 0 ? 11 : 3) * dt); else R.v -= Math.sign(R.v) * Math.min(Math.abs(R.v), 2.4 * dt);
          const real = Math.hypot(player.vel.x, player.vel.z); if (real < Math.abs(R.v) - 2.5) R.v = Math.sign(R.v) * (real + 2.5);            // a wall or a cliff stops the horse, not just the rider
          const pace = Math.min(1, Math.abs(R.v) / 13.5), rate = Math.abs(R.v) > 0.4 ? 1.75 - 0.85 * pace : 0.9; R.h += st * rate * dt * (R.v < -0.2 ? -1 : 1);
          player.ride = { dx: Math.cos(R.h), dz: Math.sin(R.h), speed: R.v };
          H.rideM = (H.rideM || 0) + real * dt; m.x = px; m.z = pz; m.circ.x = px; m.circ.z = pz; m.speed = real; m.h = R.h; m.hpT = 0.08; m.lean = -st * pace * 0.24;
          // the view comes round behind the horse unless you are looking about with the mouse
          if (Math.abs(player.yaw - R.yawSet) > 0.004) R.hold = 1.6; R.hold -= dt;
          if (R.hold <= 0 && Math.abs(R.v) > 1) { const want = Math.atan2(-Math.cos(R.h), -Math.sin(R.h)); let dy = want - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); player.yaw += dy * Math.min(1, dt * 2.6); }
          R.yawSet = player.yaw;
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
        else if (m) { cur = { kind: 'dismount', quiet: Math.hypot(player.vel.x, player.vel.z) > 1.5 }; label = inPen(px, pz) ? 'Stable the horse' : 'Get down'; }
        else if (!far) {
          let bd = 1e9;
          for (const s of stations) { const d = Math.hypot(s.x - px, s.z - pz); if (d < s.r && d < bd) { bd = d; cur = { kind: 'station', s }; label = s.id === 'chop' ? 'Chop wood  (' + H.wood + ')' : s.verb; } }
          if (!H.rope) { const d = Math.hypot(post.x - px, post.z - pz); if (d < 2.2 && d < bd) { bd = d; cur = { kind: 'rope' }; label = 'Take the rope'; } }
          if (H.house >= 4) { const d = Math.hypot(bed.x - px, bed.z - pz); if (d < 1.8 && d < bd) { bd = d; cur = { kind: 'bed' }; label = 'Sleep until morning'; } }
        }
        if (!m && !cur) for (const c of camps) { if (H.camps[c.i]) continue; if (Math.hypot(c.x - px, c.z - pz) < 4.2) { cur = { kind: 'camp', c }; label = 'Open the strongbox'; } }
        if (!m) {
          let bd = cur ? 0 : 3.1, ba = null;
          for (const a of animals.list) { if (a.cfg.kind !== 'tame' || a.dead || a.dormant) continue; const d = a.dist != null ? a.dist : Math.hypot(a.x - px, a.z - pz); if (d < bd && (a.kind === 'horse' || !a.penned)) { bd = d; ba = a; } }
          if (ba) { cur = { kind: 'animal', a: ba }; label = ba.kind === 'horse' ? (H.rope ? 'Ride the horse' : 'Horse: you need a rope') : ba.led ? 'Let the cow go' : (H.rope ? 'Rope the cow' : 'Cow: you need a rope'); }
        }
      }
      const pr = $('prompt');
      if (pr) { if (cur && !cur.quiet && !player.underwater) { const h = '<b>' + (cur.key || 'E') + '</b> ' + label; pr.classList.remove('hidden'); if (pr.dataset.hs !== h) { pr.dataset.hs = h; pr.dataset.h = ''; pr.innerHTML = h; } mine = true; } else if (mine) { mine = false; pr.dataset.hs = ''; pr.classList.add('hidden'); } }
    },
  };
  return out;
}
