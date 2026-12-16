// Ruins, wrecks and artifacts in the dinosaur world. Each builder gets (kit, extra, out) and works in the site's local frame.
import * as THREE from 'three';
import { makeOut, begin, end, pillar } from './ruins_common.js';
import { boxG, cylG, TAU } from './kit.js';
import { wtower } from './ruins_army.js';

// ------------------------------------------------------------------ Ancient Shrine: the arena where the Heart Stone rests (story finale site)
function shrine(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0, kit: K } = c, gh = y0, RING = 29;
  // low outer wall with two gates (local +x = main gate, -x = back gate)
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, am = (a0 + a1) / 2, ang = Math.atan2(Math.sin(am), Math.cos(am));
    if (Math.abs(ang) < 0.16 || Math.abs(Math.abs(ang) - Math.PI) < 0.16) continue;
    H.wall(st, Math.cos(a0) * RING, Math.sin(a0) * RING, Math.cos(a1) * RING, Math.sin(a1) * RING, 3.6, 1.1, { seg: 3.4, minH: 0.35, moss: 0.4, rubble: 0.35 });
  }
  // the main gate: two giant fangs meeting overhead, flanked by squat towers
  for (const sz of [-1, 1]) {
    st.put('bone', new THREE.ConeGeometry(1.2, 9, 10), RING + 0.5, gh + 4.4, sz * 4.1, 0, -sz * 0.18, 0); st.colCirc(RING + 0.5, sz * 4.1, 1.1, gh + 8);
    st.put('stone', boxG(3.4, 6.2, 3.4, 1.5), RING, gh + 2.9, sz * 6.9); st.colBox(RING, sz * 6.9, 1.7, 1.7, gh + 6.0);
    st.put('stone', boxG(4.0, 0.7, 4.0, 1.5), RING, gh + 6.2, sz * 6.9);
  }
  st.put('bone', boxG(1.4, 1.0, 13.4, 1.5), RING, gh + 7.1, 0); for (let k = -4; k <= 4; k++) st.put('bone', new THREE.ConeGeometry(0.28, 1.1, 6), RING + 0.8, gh + 6.3, k * 1.25, Math.PI, 0, 0);
  st.put('glowGold', new THREE.SphereGeometry(0.5, 10, 8), RING + 0.4, gh + 7.9, 0);
  // outer ring of pillars with rune bands, and braziers between them
  const rt = K.runeTexture('#ffd070', 9);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + TAU / 16, lx = Math.cos(a) * 20, lz = Math.sin(a) * 20, broken = i % 3 === 1, h = broken ? 3.2 : 8.4; H.column(st, lx, lz, h, 0.75, { broken });
    if (!broken) { const [wx, wz] = st.W(lx - Math.cos(a) * 0.82, lz - Math.sin(a) * 0.82), p = K.plane(rt, 0.9, 2.2, wx, st.gy(lx, lz) + 4, wz, Math.PI / 2 - st.phi - (a + Math.PI), g); p.material.emissive = new THREE.Color(0x6a4a10); p.material.emissiveMap = rt; p.material.emissiveIntensity = 1.0; }
    else H.drum(st, lx + Math.cos(a + 1.5) * 2.2, lz + Math.sin(a + 1.5) * 2.2, 3.6, 0.7, a + 0.4);
    const a2 = a + TAU / 16, bx = Math.cos(a2) * 22, bz = Math.sin(a2) * 22, bg = st.gy(bx, bz); st.put('metal', cylG(0.25, 0.2, 1.1, 8, 1), bx, bg + 0.55, bz); st.put('metal', cylG(0.5, 0.25, 0.3, 8, 1), bx, bg + 1.25, bz); st.colCirc(bx, bz, 0.5, bg + 1.4); H.flame(g, st, bx, bz, bg + 1.4, 1.4);
  }
  // floor: paved disc, glowing ring, stepped dais (each rise <= 0.29 so it can be walked up)
  st.put('stone', cylG(26, 26.4, 0.2, 40, 4), 0, gh + 0.06, 0); st.floor(0, 0, 26, 26, gh + 0.14);
  st.put('glowGold', new THREE.RingGeometry(12.2, 12.6, 48).rotateX(-Math.PI / 2), 0, gh + 0.2, 0); st.put('glowGold', new THREE.RingGeometry(15.5, 15.65, 48).rotateX(-Math.PI / 2), 0, gh + 0.2, 0);
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; st.put('glowGold', boxG(0.25, 0.04, 3.0, 1), Math.cos(a) * 14, gh + 0.21, Math.sin(a) * 14, -(a + Math.PI / 2)); }
  for (const [r, y] of [[10.5, 0.29], [8.8, 0.58], [7.1, 0.87]]) { st.put('stone', cylG(r, r + 0.2, y, 28, 2), 0, gh + y / 2, 0); st.floor(0, 0, r, r, gh + y); }
  const DY = gh + 0.87;
  st.put('stone', cylG(1.5, 1.9, 1.1, 10, 1.5), 0, DY + 0.55, 0); st.put('gold', cylG(1.15, 1.25, 0.2, 10, 1), 0, DY + 1.2, 0); st.colCirc(0, 0, 1.95, DY + 1.3);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; st.put('gold', new THREE.ConeGeometry(0.16, 1.3, 5), Math.cos(a) * 1.05, DY + 1.8, Math.sin(a) * 1.05, 0, 0, -Math.cos(a) * 0.35); }
  const [px, pz] = st.W(0, 0), L = H.lantern(st, g, 0, 0, DY + 2.4, { glow: 'glowGold', color: 0xffc860, base: 20, dist: 36, day: 0.35, size: 0.001 }), bm = pillar(g, 0xffd070, px, DY + 1.3, pz, 0.7, 45, 0.1);
  tick.push((t, n) => { L(t, n); bm.material.opacity = 0.05 + 0.07 * n + 0.015 * Math.sin(t * 1.7); });
  // lore tablet near the gate, rubble and bones
  const tx = 22, tz = -7.5, tg = st.gy(tx, tz); st.put('stone', boxG(0.5, 1.7, 1.8, 1), tx, tg + 0.85, tz); st.put('stone', boxG(0.8, 0.3, 2.2, 1), tx, tg + 1.8, tz); st.colBox(tx, tz, 0.35, 1.0, tg + 2.0);
  { const [qx, qz] = st.W(tx + 0.27, tz); K.plane(K.signTexture([['THE HEART OF THE', 54], ['SUN LIES HERE', 62], ['Guarded by the Elder Rex', 40]], '#2a2d33', '#ffe9b0', '#c9a24a'), 1.7, 0.9, qx, tg + 1.0, qz, Math.PI / 2 - st.phi, g); }
  for (let i = 0; i < 6; i++) { const a = R() * TAU, r = 16 + R() * 8; st.put('bone', new THREE.SphereGeometry(0.4 + R() * 0.2, 8, 6).scale(1, 0.7, 1.4), Math.cos(a) * r, st.gy(Math.cos(a) * r, Math.sin(a) * r) + 0.2, Math.sin(a) * r, R() * 3); }
  H.rubble(st, 8, 16, 8, 3); H.rubble(st, -15, -12, 8, 4);
  const hw = st.W(0, 0); out.slots.heart = { x: hw[0], y: DY + 1.35, z: hw[1], yaw: e.yaw };
  const gw = st.W(-14, 0); out.slots.guardian = { x: gw[0], y: st.gy(-14, 0), z: gw[1], yaw: e.yaw };
  out.shrineArena = { x: e.x, z: e.z, r: 30 };
  end(c, out, [tx + 1.3, tz, tg + 0.3], [['ammoR', 16, 3], ['med', 18, -4], ['armor', -9, 14], ['relic', -20, -8], ['med', 9, -17]]);
}

// ------------------------------------------------------------------ Crashed expedition helicopter
function pod(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0;
  st.put('metal', boxG(5.8, 0.06, 0.45, 1), -4, gh + 0.15, -6.5, 0.7, 0.1, 0.12); st.put('metal', boxG(3.2, 0.06, 0.45, 1), 7, gh + 0.2, 4.5, -0.4, 0.2, 0.1);
  // the landing pad it was parked on: a concrete square, a yellow ring, the H, lamps at the corners and a windsock
  { const px = -2, pz = 0, py = st.gy(px, pz); st.put('concreteD', boxG(12, 0.3, 12, 1.6), px, py - 0.11, pz, -0.4);
    st.put('hazard', new THREE.RingGeometry(4.2, 4.55, 40).rotateX(-Math.PI / 2), px, py + 0.05, pz);
    const c2 = Math.cos(0.4), s2 = Math.sin(0.4), P = (ox, oz) => [px + ox * c2 - oz * s2, pz + ox * s2 + oz * c2];      // lined up with the helicopter (heli.js: yaw + 0.4)
    for (const [ox, oz, w, d] of [[-1.1, 0, 0.45, 3.2], [1.1, 0, 0.45, 3.2], [0, 0, 1.8, 0.45]]) { const [x, z] = P(ox, oz); st.put('bone', boxG(w, 0.02, d, 1), x, py + 0.05, z, -0.4); }
    st.put('dark', new THREE.CircleGeometry(2.2, 14).rotateX(-Math.PI / 2), px + 0.6, py + 0.055, pz - 0.4);
    for (const [ox, oz] of [[-5.8, -5.8], [5.8, -5.8], [-5.8, 5.8], [5.8, 5.8]]) { const [x, z] = P(ox, oz); st.put('metal', cylG(0.08, 0.1, 0.3, 8, 1), x, py + 0.15, z); st.put(R() < 0.5 ? 'glowRed' : 'glowGold', new THREE.SphereGeometry(0.09, 8, 6), x, py + 0.34, z); }
    { const [x, z] = P(7.4, -6.8), gg = st.gy(x, z); st.put('metal', cylG(0.05, 0.06, 4.2, 6, 1), x, gg + 2.1, z); st.put('paintRed', new THREE.ConeGeometry(0.32, 1.6, 10, 1, true).rotateZ(Math.PI / 2), x + 0.8, gg + 4.0, z, 0.9); st.colCirc(x, z, 0.12, gg + 4.2); } }
  H.tent(st, 6, -9, 2.8, 2.9, 'canvas', 0.5); H.tent(st, 9.5, -5.5, 2.4, 2.6, 'canvas2', 1.2);
  const ty = H.table(st, 8, 5.5, 2.0, 0.9); tick.push(H.lantern(st, g, 8.3, 5.5, ty + 0.2, { base: 8, dist: 20 })); H.crate(st, 10.5, 4.5, 0.9, 0.2, 'crate2'); H.crate(st, 10.9, 5.8, 0.7, 0.5); H.barrel(st, 5, 8.5, 'metal');
  { const fx = 3, fz = 9, fg = st.gy(fx, fz); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; st.put('dark', boxG(0.3, 0.24, 0.28, 0.4), fx + Math.cos(a) * 0.7, fg + 0.11, fz + Math.sin(a) * 0.7, a); } H.flame(g, st, fx, fz, fg + 0.2, 1.2); tick.push(H.lantern(st, g, fx, fz, fg + 0.9, { base: 9, dist: 22, day: 0.3, size: 0.001 })); }
  H.rubble(st, -12, -3, 8, 5, { mat: 'metal', s: 0.9 });
  { const [hx, hz] = st.W(-2, 0), hy = st.gy(-2, 0), box = st.colBox(-2, 0, 2.9, 1.3, hy + 2.8, 0.4); out.heliSite = { x: hx, y: hy, z: hz, yaw: e.yaw, ry: 0.4, box }; }
  H.sign(st, g, 12, 0, [['LANDING ZONE 2', 66], ['Chronos field flight', 40], ['Aircraft grounded 03:12', 36]], 0, 2.0, 1.0, 1.6);
  end(c, out, [8, 5.5, ty + 0.25], [['rifle', 2.2, 2.5], ['ammoR', 4, -3], ['med', 7.5, 2], ['armor', 11.2, 2.7], ['med', -2, -4]]);
}

// ------------------------------------------------------------------ Fossil dig site
function dig(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0;
  // excavation pits: dark floors with raised spoil heaps
  for (const [lx, lz, w, d] of [[-4, -3, 9, 6], [8, 2, 6, 5], [-7, 7, 5, 4]]) {
    st.put('dirt', boxG(w, 0.08, d, 2), lx, st.gy(lx, lz) + 0.05, lz); for (const [a, b, ww, dd] of [[0, -d / 2, w + 1, 0.9], [0, d / 2, w + 1, 0.9], [-w / 2, 0, 0.9, d], [w / 2, 0, 0.9, d]]) st.put('dirt', boxG(ww, 0.45, dd, 1.2), lx + a, st.gy(lx + a, lz + b) + 0.2, lz + b);
  }
  // an exposed skeleton in the main pit
  for (let k = 0; k < 7; k++) { const lx = -7.4 + k * 1.25; st.put('boneD', new THREE.TorusGeometry(1.4 - Math.abs(k - 3) * 0.14, 0.12, 6, 14, Math.PI).rotateY(Math.PI / 2), lx, st.gy(lx, -3) + 0.04, -3, 0, 0, 0); }
  st.put('bone', cylG(0.2, 0.28, 9.5, 8, 1).rotateZ(Math.PI / 2), -3.2, st.gy(-3, -3) + 0.35, -3); st.put('bone', new THREE.SphereGeometry(1, 10, 8).scale(1.7, 0.8, 0.9), 2.8, st.gy(2.8, -3) + 0.55, -3);
  for (let k = 0; k < 6; k++) st.put('bone', new THREE.ConeGeometry(0.1, 0.45, 5), 3.8 + k * 0.001, st.gy(3.8, -3) + 0.7, -3.6 + k * 0.28, 0, 0, Math.PI);
  // string grid on stakes
  for (let i = 0; i < 12; i++) { const lx = -10 + (i % 4) * 6.6, lz = -8 + Math.floor(i / 4) * 6.2, gg = st.gy(lx, lz); st.put('woodDark', boxG(0.08, 0.9, 0.08, 1), lx, gg + 0.4, lz); }
  for (let i = 0; i < 4; i++) st.put('cloth', boxG(0.02, 0.02, 12.4, 1), -10 + i * 6.6, st.gy(-10 + i * 6.6, -2) + 0.8, -2);
  // scaffold with a tarp + tents
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const gx = 9 + sx * 1.6, gz = -8 + sz * 1.6, gg = st.gy(gx, gz); st.put('woodDark', boxG(0.16, 3.4, 0.16, 1), gx, gg + 1.6, gz); st.colCirc(gx, gz, 0.2, gg + 3.4); }
  st.put('canvas', boxG(4.4, 0.06, 4.4, 1), 9, st.gy(9, -8) + 3.4, -8, 0, 0.0, 0.1);
  H.tent(st, -12, 4, 2.6, 2.8, 'canvas', 0.4); H.tent(st, 3, 10, 2.5, 2.7, 'canvas2', 1.4);
  const ty = H.table(st, 7, 8, 2.2, 1.0); tick.push(H.lantern(st, g, 7.4, 8, ty + 0.2, { base: 8, dist: 20 })); H.crate(st, 9.6, 7, 0.8, 0.1, 'crate2'); H.crate(st, 10.5, 8.2, 0.8, 0.5);
  { const gg = st.gy(-1, 7); st.put('metal', boxG(0.7, 0.3, 1.1, 1), -1, gg + 0.45, 7); st.put('metal', cylG(0.2, 0.2, 0.1, 10, 1).rotateZ(Math.PI / 2), -1, gg + 0.2, 7.5); st.colBox(-1, 7, 0.4, 0.6, gg + 0.7); }
  H.sign(st, g, 13, 3, [['FOSSIL DIG 4', 74], ['Do NOT touch the skeleton.', 40], ['It is still warm.', 40]], 0, 2.0, 1.0, 1.6);
  end(c, out, [7, 8, ty + 0.25], [['ammoR', 4, 7], ['med', 9, 6], ['relic', 2.8, -4.6], ['bandage', -10, 2]]);
}

// ------------------------------------------------------------------ Glyph circle
function obelisks(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0, kit: K } = c, gh = y0, rt = K.runeTexture('#b48cff', 21); rt.wrapS = THREE.RepeatWrapping; rt.repeat.set(4, 1);
  const mat = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.8, emissive: 0x2a1a55, emissiveMap: rt, emissiveIntensity: 1.0 }), obs = [];
  st.put('stone', cylG(4.2, 4.6, 0.3, 14, 1.5), 0, gh + 0.1, 0); st.put('stone', cylG(2.8, 3.1, 0.3, 14, 1.5), 0, gh + 0.4, 0); st.floor(0, 0, 4.3, 4.3, gh + 0.25); st.floor(0, 0, 2.9, 2.9, gh + 0.55);
  st.put('glowViolet', new THREE.RingGeometry(1.4, 1.6, 28).rotateX(-Math.PI / 2), 0, gh + 0.58, 0);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU, lx = Math.cos(a) * 11, lz = Math.sin(a) * 11, h = 5.2 + (i % 3) * 1.5, gg = st.gy(lx, lz), [wx, wz] = st.W(lx, lz);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.75, h, 4, 1), mat); m.position.set(wx, gg + h / 2 - 0.2, wz); m.rotation.set((R() - 0.5) * 0.12, Math.PI / 4 - a - st.phi, (R() - 0.5) * 0.12); m.castShadow = true; g.add(m); obs.push(m);
    st.colCirc(lx, lz, 0.85, gg + h); st.put('stone', cylG(1.1, 1.25, 0.3, 6, 1), lx, gg + 0.1, lz);
  }
  const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0).scale(0.8, 1.5, 0.8), K.mats.glowViolet), [cx, cz] = st.W(0, 0); cry.position.set(cx, gh + 3.0, cz); g.add(cry);
  const L = H.lantern(st, g, 0, 0, gh + 3.0, { glow: 'glowViolet', color: 0xa07cff, base: 14, dist: 34, day: 0.25, size: 0.001 }), bm = pillar(g, 0xb48cff, cx, gh + 3, cz, 0.35, 40, 0.1);
  tick.push((t, n) => { cry.rotation.y = t * 0.9; cry.position.y = gh + 3.0 + Math.sin(t * 1.2) * 0.2; L(t, n); bm.material.opacity = 0.05 + 0.08 * n; });
  st.put('stone', boxG(0.9, 0.8, 0.9, 1), 3.2, gh + 0.9, 0); st.colBox(3.2, 0, 0.45, 0.45, gh + 1.3);
  H.rubble(st, 0, 15, 5, 3); H.rubble(st, 0, -15, 5, 3);
  end(c, out, [3.2, 0, gh + 1.5], [['relic', -1.4, 1.2, gh + 0.7], ['ammoR', 7, 7], ['med', -7, -7]]);
}

// ------------------------------------------------------------------ Tar pits (no-go pools with a boardwalk and sunken bones)
function tarpit(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, pools = [[-3, -2, 7.5], [8, 5, 5.5], [-8, 9, 4.2]], bubbles = [];
  for (const [lx, lz, r] of pools) {
    const gg = st.gy(lx, lz); st.put('tar', new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), lx, gg + 0.06, lz); st.colCirc(lx, lz, r - 0.2, gg + 0.5);
    for (let k = 0; k < 14; k++) { const a = k / 14 * TAU + R(), rr = r + 0.2 + R() * 0.5; st.put(R() < 0.4 ? 'dark' : 'stone', boxG(0.7 + R() * 0.8, 0.4 + R() * 0.3, 0.7 + R() * 0.5, 0.8), lx + Math.cos(a) * rr, gg + 0.15, lz + Math.sin(a) * rr, R() * 3, 0, (R() - 0.5) * 0.4); }
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), kit.mats.tar); const a = R() * TAU, rr = Math.sqrt(R()) * r * 0.7, [bx, bz] = st.W(lx + Math.cos(a) * rr, lz + Math.sin(a) * rr); b.position.set(bx, gg + 0.06, bz); b.scale.setScalar(0.01); g.add(b); bubbles.push({ b, ph: R() * 9, sp: 0.5 + R() * 0.6 }); }
  }
  // bones sticking out of the tar
  for (let k = 0; k < 7; k++) { const a = -0.4 + k * 0.27, lx = -3 + Math.cos(a) * 2.2, lz = -2 + Math.sin(a * 2) * 1.5; st.put('boneD', new THREE.TorusGeometry(1.1, 0.14, 6, 12, Math.PI).rotateY(0.3), lx, st.gy(-3, -2) + 0.06, lz + k * 0.0, 0, 0, 0); }
  st.put('bone', new THREE.ConeGeometry(0.35, 5, 8), -6, st.gy(-6, -4) + 2.2, -4, 0, 0, 0.7); st.put('bone', new THREE.ConeGeometry(0.3, 4.2, 8), -4.2, st.gy(-4, -5) + 1.8, -5.4, 0, 0, -0.55);
  // a plank jetty out to the middle of the first pool (walk on it; the pool rim blocks anyone on the ground)
  { const y = gh + 0.3; for (let i = 0; i < 24; i++) st.put('wood', boxG(0.5, 0.1, 1.5, 1), 9.4 - i * 0.5, y - 0.05, -2, 0, 0, 0); st.put('wood', boxG(1.6, 0.1, 1.8, 1), -3.4, y - 0.05, -2); st.floor(3.0, -2, 6.5, 0.75, y); st.floor(-3.4, -2, 0.9, 0.9, y); st.floor(9.9, -2, 0.7, 0.9, gh + 0.15);
    st.put('wood', boxG(1.4, 0.1, 1.8, 1), 9.9, gh + 0.1, -2); for (let i = 0; i < 9; i++) for (const sz of [-1, 1]) st.put('woodDark', boxG(0.1, 0.8, 0.1, 1), 8.8 - i * 1.0, y + 0.35, -2 + sz * 0.8); }
  for (let i = 0; i < 6; i++) { const a = 3.7 + i * 0.35, lx = Math.cos(a) * 15, lz = Math.sin(a) * 15; st.put('woodDark', boxG(0.14, 1.5, 0.14, 1), lx, st.gy(lx, lz) + 0.7, lz); st.colCirc(lx, lz, 0.2, st.gy(lx, lz) + 1.4); }
  const gs = st.gy(13, 3); H.sign(st, g, 13, 3, [['TAR PITS', 90], ['DEADLY. Keep out.', 46], ['Nothing leaves.', 40]], 0, 2.0, 1.0, 1.6);
  const ty = H.table(st, 12, -5, 1.4, 0.8, 'woodDark'); tick.push(H.lantern(st, g, 12, -5, ty + 0.2, { base: 8, dist: 18 }));
  tick.push((t) => { for (const b of bubbles) { const k = ((t * b.sp + b.ph) % 4) / 4; b.b.scale.setScalar(k < 0.6 ? Math.sin(k / 0.6 * Math.PI) : 0.01); } });
  { const [cx, cz] = st.W(-3.4, -2); out.slots.tarpitCell = { x: cx, y: gh + 0.3, z: cz, yaw: e.yaw }; }   // the power cell rests at the end of the jetty
  void gs; end(c, out, [12, -5, ty + 0.25], [['relic', 11.4, -3.4], ['med', 11, 2], ['ammoP', 13, -7]]);
}

// ------------------------------------------------------------------ Giant rib arch
function ribs(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0;
  for (let k = 0; k < 8; k++) { const lx = -9 + k * 2.4, r = 7.2 - Math.abs(k - 3.5) * 0.35; st.put('boneD', new THREE.TorusGeometry(r, 0.38, 8, 18, Math.PI).rotateY(Math.PI / 2), lx, st.gy(lx, 0) - 0.15, 0, 0, 0, 0); for (const sz of [-1, 1]) st.colCirc(lx, sz * r, 0.5, gh + 5); }
  st.put('bone', cylG(0.5, 0.5, 20, 10, 1.5).rotateZ(Math.PI / 2), 0, gh + 7.2, 0); for (let k = 0; k < 10; k++) st.put('bone', new THREE.SphereGeometry(0.62, 8, 6), -9 + k * 2.1, gh + 7.1, 0);
  st.put('bone', new THREE.SphereGeometry(1, 12, 9).scale(3.4, 1.7, 2.2), 13.5, gh + 1.9, 0); st.colBox(13.5, 0, 3.2, 2.0, gh + 3.4);
  for (let k = 0; k < 9; k++) for (const sz of [-0.9, 0.9]) st.put('bone', new THREE.ConeGeometry(0.2, 0.9, 6), 15.3 + k * 0.001, gh + (sz > 0 ? 0.55 : 0.5), sz * 1.4 + (k - 4) * 0.0 + 0.0, 0, 0, -Math.PI / 2);
  for (const sz of [-1, 1]) st.put('black', new THREE.SphereGeometry(0.55, 8, 6), 15.2, gh + 2.5, sz * 1.1);
  st.put('stone', boxG(1.3, 0.7, 1.3, 1), -2, gh + 0.35, 0); st.colBox(-2, 0, 0.65, 0.65, gh + 0.7);
  H.rubble(st, -13, 4, 6, 3); H.rubble(st, 4, -10, 6, 3);
  end(c, out, [-2, 0, gh + 0.95], [['relic', 8, 0], ['med', -4, 3], ['ammoR', 12, -5]]);
}

// ------------------------------------------------------------------ Totem grounds
function totems(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, cols = ['cloth', 'cloth2', 'bone', 'gold'];
  for (let i = 0; i < 7; i++) {
    const a = -1.2 + i * 0.4, lx = Math.cos(a) * 11 - 3, lz = Math.sin(a) * 11, gg = st.gy(lx, lz), ry = -(a + Math.PI / 2);
    st.put('woodDark', cylG(0.55, 0.65, 7.4, 8, 1.5), lx, gg + 3.7, lz); st.colCirc(lx, lz, 0.7, gg + 7.4);
    for (let k = 0; k < 3; k++) { const y = gg + 1.5 + k * 2.1, [fx, fz] = [lx - Math.cos(a) * 0.6, lz - Math.sin(a) * 0.6]; st.put(cols[(i + k) % 4], boxG(0.9, 0.9, 0.5, 1), fx, y, fz, ry); for (const s of [-0.22, 0.22]) st.put('black', boxG(0.16, 0.14, 0.12, 1), fx - Math.cos(a) * 0.28 - Math.sin(a) * s, y + 0.12, fz - Math.sin(a) * 0.28 + Math.cos(a) * s, ry); st.put('cloth', new THREE.ConeGeometry(0.16, 0.5, 5), fx - Math.cos(a) * 0.45, y - 0.15, fz - Math.sin(a) * 0.45, 0, 0, Math.PI / 2); }
    st.put(cols[i % 4], boxG(3.0, 0.25, 0.14, 1), lx, gg + 6.7, lz, -(a + Math.PI / 2));
  }
  st.put('stone', cylG(2.2, 2.5, 0.4, 12, 1.5), 0, gh + 0.15, 0); st.floor(0, 0, 2.3, 2.3, gh + 0.35); st.put('stone', boxG(2.2, 0.9, 1.2, 1), 0, gh + 0.85, 0); st.colBox(0, 0, 1.1, 0.6, gh + 1.3); st.put('bone', new THREE.SphereGeometry(0.4, 8, 6).scale(1, 0.9, 1.3), 0, gh + 1.5, 0); st.put('glowOrange', new THREE.SphereGeometry(0.07, 6, 5), 0.3, gh + 1.6, -0.22); st.put('glowOrange', new THREE.SphereGeometry(0.07, 6, 5), 0.3, gh + 1.6, 0.22);
  for (const [lx, lz] of [[-9, 8], [4, 9], [9, -4], [-9, -9]]) { const gg = st.gy(lx, lz); st.put('metal', cylG(0.3, 0.22, 0.9, 8, 1), lx, gg + 0.45, lz); st.put('metal', cylG(0.55, 0.3, 0.3, 8, 1), lx, gg + 1.0, lz); st.colCirc(lx, lz, 0.5, gg + 1.2); H.flame(g, st, lx, lz, gg + 1.2, 1.3); tick.push(H.lantern(st, g, lx, lz, gg + 1.5, { base: 8, dist: 22, day: 0.3, size: 0.001 })); }
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, lx = Math.cos(a) * 15 - 3, lz = Math.sin(a) * 15, gg = st.gy(lx, lz); if (Math.abs(a - 0) < 0.5 || Math.abs(a - TAU) < 0.5) continue; st.put('bone', cylG(0.1, 0.12, 1.5, 6, 1), lx, gg + 0.7, lz); st.put('bone', new THREE.SphereGeometry(0.2, 8, 6), lx, gg + 1.55, lz); st.colCirc(lx, lz, 0.18, gg + 1.6); }
  H.sign(st, g, 14, 0, [['THE TOTEM GROUNDS', 58], ['Those who came before', 40], ['still watch the valley.', 40]], 0, 2.1, 1.0, 1.6);
  end(c, out, [0, 0, gh + 1.9], [['relic', 3.5, 2.5], ['ammoR', -6, 0], ['med', 6, -5], ['bandage', -3, 12]]);
}

// ------------------------------------------------------------------ Broken pillars
function pillars(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0;
  st.put('stone', cylG(9.5, 9.9, 0.3, 22, 2), 0, gh + 0.1, 0); st.floor(0, 0, 9.5, 9.5, gh + 0.25);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU, lx = Math.cos(a) * 8, lz = Math.sin(a) * 8, h = [8.5, 3.4, 6.5, 2.4, 9.2, 4.5, 3.0, 7.2, 5.4][i]; H.column(st, lx, lz, h, 0.62, { broken: h < 8 });
    if (h < 6) H.drum(st, Math.cos(a) * 12.5, Math.sin(a) * 12.5, 2.4 + R() * 2, 0.55, a + 1.2 + R() * 0.6);
  }
  H.drum(st, 12, -9.5, 5.2, 0.5, 0.5);
  st.put('stone', boxG(1.6, 1.1, 1.6, 1), 0, gh + 0.85, 0); st.put('gold', boxG(1.9, 0.2, 1.9, 1), 0, gh + 1.5, 0); st.colBox(0, 0, 0.95, 0.95, gh + 1.6);
  st.put('gold', boxG(1.1, 0.7, 0.8, 1), 0, gh + 1.95, 0); st.put('gold', boxG(1.18, 0.22, 0.86, 1), 0, gh + 2.35, 0);
  const L = H.lantern(st, g, 0, 0, gh + 2.9, { glow: 'glowGold', color: 0xffc860, base: 9, dist: 22, day: 0.3, size: 0.12 }); tick.push(L);
  H.rubble(st, 14, 4, 8, 4, { s: 1.2 }); H.rubble(st, -12, -9, 7, 3);
  end(c, out, [0, 2.2, gh + 0.3], [['relic', 0, -2.8, gh + 0.3], ['ammoR', 11, -3], ['med', -10, 6]]);
}


// ------------------------------------------------------------------ Project Gateway research lab: the scientists' ruined base (story: first stop in the lost world)
function lab(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, WH = 3.5;
  const wallO = { mat: 'concrete', th: 0.5, seg: 2.2, moss: 0 };
  const w = (ax, az, bx, bz, h, o = {}) => H.wall(st, ax, az, bx, bz, h, 0.5, { mat: 'concrete', seg: 2.2, ...o });
  st.put('concreteD', boxG(25, 0.6, 15, 3), 0, gh - 0.26, 0);                                              // floor slab (top just above the ground)
  st.put('concreteD', boxG(31, 0.5, 21, 3), 0, gh - 0.45, 0);                                              // wider foundation apron
  w(-11, 6, 11, 6, WH, { minH: 0.62, gaps: [[0.43, 0.57]], sill: [[0.15, 0.3], [0.7, 0.85]], sillH: 1.0, rubble: 0.25 });           // front: main door + windows
  w(-11, -6, 11, -6, WH, { minH: 0.3, rubble: 0.4 });                                                       // back: half collapsed
  w(-11, -6, -11, 6, WH, { minH: 0.55, sill: [[0.3, 0.7]], sillH: 1.1, rubble: 0.3 });                      // west
  w(11, -6, 11, 6, WH, { minH: 0.6, gaps: [[0.4, 0.6]], rubble: 0.3 });                                     // east door
  w(2, -6, 2, 6, WH, { minH: 0.5, gaps: [[0.4, 0.6]], rubble: 0.2 });                                       // divider: lab hall | control room
  // collapsed roof: a slab over the control room, a sagging one over the lab hall, a gaping hole between them
  st.put('concreteD', boxG(8.2, 0.4, 12.6, 3), 6.9, gh + WH + 0.25, 0); st.put('concreteD', boxG(7.6, 0.4, 5.6, 3), -7.2, gh + WH + 0.2, -3.5, 0, 0, 0.04); st.put('concreteD', boxG(6, 0.4, 2.6, 3), -6.0, gh + WH - 0.35, 4.2, 0, 0.0, -0.2);
  for (const bx of [-2.5, 3.2]) st.put('metal', boxG(0.25, 0.3, 12.4, 1), bx, gh + WH - 0.1, 0);                  // exposed girders
  // what a working building had, and a ruin keeps: steel door frames with a leaf still hanging in each, plant on the roof that stands,
  // pipes along the front, floodlight masts at two corners
  { H.frame(st, 'x', 6, -1.0, 1.0, gh, 0, 2.45, 0.5); st.put('concrete', boxG(2.0, WH - 2.45, 0.5, 1.4), 0, gh + 2.45 + (WH - 2.45) / 2, 6); H.doorLeaf(st, -0.97, 6.28, gh + 0.05, 0.96, 2.3, 0, 2.7, 'rust'); st.put('rust', boxG(0.96, 0.05, 2.3, 1), 1.9, gh + 0.06, 8.1, 0.5);
    H.frame(st, 'z', 11, -1.2, 1.2, gh, 0, 2.45, 0.5); st.put('concrete', boxG(0.5, WH - 2.45, 2.4, 1.4), 11, gh + 2.45 + (WH - 2.45) / 2, 0); H.doorLeaf(st, 11.28, -1.17, gh + 0.05, 1.15, 2.3, Math.PI / 2, -2.6, 'rust');
    const ry = gh + WH + 0.45; H.kerb(st, 2.9, 10.9, -6.2, 6.2, ry, ['px', 'nz', 'pz']); H.unit(st, 8.6, 2.6, ry, 1.4, 0.8, 0.9, 0.2); H.unit(st, 8.4, -3.4, ry, 1.1, 0.7, 0.8, 1.9); for (const [x, z] of [[5.2, 4.2], [6.2, -1.0], [9.8, -5.0]]) H.vent(st, x, z, ry, 0.7 + R() * 0.4);
    H.mast(st, 4.6, -4.6, ry, 5.5, { guys: [[2.4, 1.2], [-1.2, 1.8], [0.6, -1.5]] }); st.put('paintD', new THREE.SphereGeometry(0.7, 14, 6, 0, TAU, 0, Math.PI * 0.36), 6.4, ry + 0.95, 3.9, 0.8, -1.1, 0); st.put('metal', cylG(0.05, 0.06, 0.8, 6, 1), 6.4, ry + 0.4, 3.9);
    for (const y of [2.75, 2.95]) st.put('rust', cylG(0.045, 0.045, 8.6, 6, 1), 6.2, gh + y, 6.32, 0, 0, Math.PI / 2); for (const x of [2.4, 5.2, 8.0, 10.2]) st.put('metal', boxG(0.06, 0.34, 0.12, 1), x, gh + 2.85, 6.3);
    for (const [x, z, lean] of [[-13.2, 8.4, 0.0], [13.2, -8.2, 0.16]]) { const gg = st.gy(x, z); st.put('metal', cylG(0.07, 0.1, 6.5, 8, 1), x, gg + 3.2, z, 0, lean, 0); st.put('black', boxG(0.7, 0.3, 0.28, 1), x, gg + 6.4, z - lean * 3.2, 0.6, 0.5 + lean, 0); st.put('metal', boxG(0.5, 0.5, 0.5, 1), x, gg + 0.25, z); st.colCirc(x, z, 0.3, gg + 3); }
    H.dirt(st, 0, 9.6, 3.4, 11); H.dirt(st, 13.6, 0.3, 2.8, 12); }
  // ---- control room (x > 2): consoles with screens, server racks, the portal-control terminal
  const lit = (lx, lz, y, col = 0x7dffb0, base = 4.5) => tick.push(H.lantern(st, g, lx, lz, y, { glow: 'glowGreen', color: col, base, dist: 13, day: 0.7, size: 0.001 }));
  for (const [lx, lz, al] of [[7.2, 3.6, 0], [10.2, 0.5, Math.PI / 2], [10.2, -3.2, Math.PI / 2]]) {
    const ty = H.table(st, lx, lz, 2.6, 0.9, 'metal', al, 0.82); const f = al === 0 ? [0, -1] : [-1, 0];
    st.put('black', boxG(0.9, 0.55, 0.07, 1), lx + f[0] * 0.3, ty + 0.34, lz + f[1] * 0.3, al === 0 ? 0 : Math.PI / 2); st.put('glowGreen', boxG(0.8, 0.46, 0.02, 1), lx + f[0] * 0.27, ty + 0.35, lz + f[1] * 0.27, al === 0 ? 0 : Math.PI / 2);
    lit(lx + f[0] * 0.8, lz + f[1] * 0.8, ty + 0.4);
  }
  // main terminal (story): a taller console with a bright amber screen
  const tx = 6.3, tz = -4.6, ty = H.table(st, tx, tz, 3.2, 1.0, 'metal', 0, 0.9);
  st.put('black', boxG(1.3, 0.8, 0.09, 1), tx, ty + 0.5, tz - 0.3); st.put('glowOrange', boxG(1.15, 0.66, 0.02, 1), tx, ty + 0.51, tz - 0.25); lit(tx, tz + 0.8, ty + 0.9, 0xffb060, 7);
  for (const k of [-1, 0, 1]) st.put('glowRed', boxG(0.12, 0.04, 0.12, 1), tx + k * 0.5, ty + 0.05, tz + 0.25);
  for (let k = 0; k < 4; k++) {                                                                             // server racks along the back wall
    const rx = 4.2 + k * 1.1, rg = st.gy(rx, -5.3); st.put('black', boxG(0.95, 2.2, 0.8, 1), rx, rg + 1.1, -5.3); st.colBox(rx, -5.3, 0.48, 0.4, rg + 2.2);
    for (let j = 0; j < 7; j++) st.put(R() < 0.7 ? 'glowGreen' : 'glowRed', boxG(0.06, 0.04, 0.02, 1), rx - 0.3 + R() * 0.6, rg + 0.35 + j * 0.28, -4.88);
  }
  H.crate(st, 10.2, 4.8, 0.8, 0.3, 'crate2'); H.barrel(st, 10.4, 5.4, 'rust'); H.barrel(st, 9.6, 5.5, 'metal');
  // ---- lab hall (x < 2): benches with glassware, a shattered stasis tank leaking violet energy, a generator
  for (const [lx, lz] of [[-3.8, 1.8], [-3.8, -1.5], [-8.6, -4.4]]) {
    const ty2 = H.table(st, lx, lz, 3.4, 1.0, 'concreteD', 0, 0.92);
    for (let k = 0; k < 4; k++) { const fx = lx - 1.2 + k * 0.8 + (R() - 0.5) * 0.2; st.put('glass', cylG(0.09, 0.09, 0.28, 8, 1), fx, ty2 + 0.14, lz + (R() - 0.5) * 0.4); }
    st.put('glowGreen', cylG(0.07, 0.07, 0.12, 8, 1), lx + 0.9, ty2 + 0.06, lz); st.put('black', boxG(0.5, 0.3, 0.35, 1), lx - 1.3, ty2 + 0.15, lz + 0.1);
  }
  { const tkx = -7.4, tkz = 2.2, tg = st.gy(tkx, tkz);
    st.put('metal', cylG(1.3, 1.3, 0.35, 16, 1), tkx, tg + 0.17, tkz); st.put('metal', cylG(1.3, 1.3, 0.3, 16, 1), tkx, tg + 3.5, tkz);
    st.put('tank', cylG(1.1, 1.1, 3.2, 20, 1), tkx, tg + 1.95, tkz); st.put('glowViolet', new THREE.OctahedronGeometry(0.55).scale(0.7, 1.7, 0.7), tkx, tg + 1.9, tkz);
    st.put('glowViolet', new THREE.TorusGeometry(0.95, 0.03, 6, 24).rotateX(Math.PI / 2), tkx, tg + 1.0, tkz); st.put('glowViolet', new THREE.TorusGeometry(0.8, 0.03, 6, 24).rotateX(Math.PI / 2), tkx, tg + 2.8, tkz);
    st.colCirc(tkx, tkz, 1.35, tg + 3.8); { const [lwx, lwz] = st.W(tkx, tkz), L = kit.pool.add(0xa66bff, 20, 1.5, g, lwx, tg + 2.0, lwz); L.intensity = 0; tick.push((t, night) => { L.intensity = 9 * (0.55 + 0.45 * night) * (0.75 + 0.25 * Math.sin(t * 2.3)); }); }
    for (let k = 0; k < 10; k++) { const a = R() * TAU, r = 1.2 + R() * 1.8; st.put('tank', boxG(0.5 + R() * 0.5, 0.02, 0.3 + R() * 0.3, 1), tkx + Math.cos(a) * r, tg + 0.03, tkz + Math.sin(a) * r, R() * 3); }   // glass on the floor
  }
  { const gx = -9.5, gz = 4.6, gg = st.gy(gx, gz); st.put('rust', boxG(2.0, 1.4, 1.2, 1), gx, gg + 0.7, gz); st.colBox(gx, gz, 1.0, 0.6, gg + 1.4); st.put('metal', cylG(0.12, 0.12, 2.5, 8, 1), gx + 0.6, gg + 2.2, gz, 0, 0, 0.1); st.put('glowRed', boxG(0.1, 0.1, 0.02, 1), gx - 0.6, gg + 1.2, gz - 0.62); }
  // overturned shelves, papers, chairs
  for (let k = 0; k < 4; k++) { const lx = -9 + R() * 8, lz = -5 + R() * 9, gg = st.gy(lx, lz); st.put('metal', boxG(1.8, 0.1, 0.5, 1), lx, gg + 0.3 + R() * 0.3, lz, R() * 3, R() * 0.5, R() * 0.4); }
  for (let k = 0; k < 26; k++) { const lx = -10 + R() * 20, lz = -5.5 + R() * 11, gg = st.gy(lx, lz); st.put('paint', boxG(0.3, 0.008, 0.22, 1), lx, gg + 0.04, lz, R() * 6); }
  H.rubble(st, -2, 1, 6, 4, { mat: 'concreteD', s: 0.9 }); H.rubble(st, 6.8, -1.2, 5, 3, { mat: 'concrete', s: 1.1 });
  // vines reclaiming the ruin
  for (let k = 0; k < 7; k++) { const lx = -11 + R() * 22, lz = R() < 0.5 ? 6.1 : -6.1, gg = st.gy(lx, lz); st.put('leaf', boxG(0.06, 1.2 + R() * 1.6, 0.7, 1), lx, gg + 1.2 + R(), lz + Math.sign(lz) * 0.3, R() * 0.5, 0, (R() - 0.5) * 0.3); }
  // outside: hazard bollards, a wrecked jeep frame, the project sign
  for (const lx of [-14, -12.3, 12.3, 14]) { const gg = st.gy(lx, 9.2); st.put('hazard', cylG(0.14, 0.14, 1.0, 8, 1), lx, gg + 0.5, 9.2); st.colCirc(lx, 9.2, 0.18, gg + 1.0); }
  H.crate(st, 13.5, -3, 1.0, 0.4, 'crate2'); H.crate(st, 14.8, -2.6, 0.8, 1.1); H.barrel(st, 13.2, -5, 'rust');
  H.sign(st, g, 15.5, 6.5, [['PROJECT GATEWAY', 56], ['Authorised personnel only', 34], ['Portal Research Lab 7', 34]], Math.PI / 2, 2.4, 1.1, 1.7, '#1f2b25', '#d6f0d0', '#d2ac1c');
  { const [gx, gz] = st.W(0, 8.5); const L = kit.pool.add(0x7dffb0, 20, 1.5, g, gx, st.gy(0, 8.5) + 3.2, gz); L.intensity = 0; tick.push((t, night) => { L.intensity = 4 * night * (0.9 + 0.1 * Math.sin(t * 5)); }); }
  end(c, out, [tx, tz + 1.4, ty], [['med', 8.5, 3.6], ['ammoR', 9.8, 1.2], ['ammoP', -4, 1.8], ['med', -8.4, -4.4], ['armor', 10.2, -3.2]]);
}

export function buildDinoRuins(kit, extras) {
  const out = makeOut(), B = { lab, shrine, pod, dig, obelisks, tarpit, ribs, totems, pillars, wtower };
  for (const e of extras) { const f = B[e.kind]; if (f) f(kit, e, out); }
  return out;
}
