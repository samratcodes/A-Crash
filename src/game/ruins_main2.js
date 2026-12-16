// Second half of the main-island ruins: hermit hut, watchtower, ranger station, fallen colossus, old mine, sky obelisk.
import * as THREE from 'three';
import { begin, end, pillar } from './ruins_common.js';
import { boxG, cylG, TAU } from './kit.js';

// ------------------------------------------------------------------ Hermit's hut
function hut(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, w = 5.2, d = 4.2, h = 2.4, hw = w / 2, hd = d / 2;
  [[-hw, -hd, hw, -hd], [hw, -hd, hw, hd], [hw, hd, -hw, hd], [-hw, hd, -hw, -hd]].forEach(([x0, z0, x1, z1], i) => H.wall(st, x0, z0, x1, z1, h, 0.3, { mat: 'wood', seg: 1.3, gaps: i === 1 ? [[0.38, 0.62]] : null, sill: i === 2 ? [[0.4, 0.6]] : null, sillH: 1.0 }));
  H.roof(st, 0, 0, w + 0.4, d + 0.4, gh + h, 1.5, 0, 'woodDark', 0, R); st.put('stone', boxG(0.8, 3.8, 0.8, 1), -1.5, gh + 1.9, -hd - 0.1); st.colCirc(-1.5, -hd - 0.1, 0.6, gh + 3.8);
  st.put('woodDark', boxG(w - 0.3, 0.06, d - 0.3, 1), 0, gh + 0.05, 0);
  const ty = H.table(st, 0.2, 1.0, 1.5, 0.8, 'woodDark'); st.put('cloth2', boxG(2.0, 0.18, 0.9, 1), -1.4, gh + 0.4, -1.3, 0.05); st.put('cloth', boxG(1.8, 0.1, 0.8, 1), -1.4, gh + 0.55, -1.3, 0.05); st.colBox(-1.4, -1.3, 1.0, 0.45, gh + 0.7);   // bed
  st.put('metal', cylG(0.1, 0.1, 0.18, 8, 1), 0.2, ty + 0.1, 1.0); tick.push(H.lantern(st, g, 0.2, 1.0, ty + 0.25, { base: 9, dist: 16, day: 0.35 }));
  // outside: cauldron fire, drying rack, wood pile, herb garden
  { const fx = 4.4, fz = -1.2, fg = st.gy(fx, fz); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; st.put('dark', boxG(0.3, 0.24, 0.28, 0.4), fx + Math.cos(a) * 0.7, fg + 0.11, fz + Math.sin(a) * 0.7, a); } H.flame(g, st, fx, fz, fg + 0.2, 1.1);
    for (const sx of [-0.6, 0.6]) st.put('woodDark', cylG(0.04, 0.04, 1.2, 5, 1), fx + sx, fg + 0.6, fz); st.put('woodDark', cylG(0.03, 0.03, 1.4, 5, 1), fx, fg + 1.15, fz, 0, 0, Math.PI / 2); st.put('black', new THREE.SphereGeometry(0.34, 10, 8, 0, TAU, Math.PI / 2, Math.PI / 2), fx, fg + 0.82, fz); st.colCirc(fx, fz, 0.9, fg + 0.6); tick.push(H.lantern(st, g, fx, fz, fg + 1.0, { base: 9, dist: 22, day: 0.3, size: 0.001 })); }
  { const rx = -3.5, rz = 3.8, rg = st.gy(rx, rz); for (const sx of [-1, 1]) st.put('woodDark', cylG(0.05, 0.05, 1.8, 5, 1), rx + sx * 0.9, rg + 0.9, rz); st.put('woodDark', cylG(0.03, 0.03, 1.9, 5, 1), rx, rg + 1.7, rz, 0, 0, Math.PI / 2); for (let k = 0; k < 5; k++) st.put(k % 2 ? 'cloth' : 'moss', boxG(0.14, 0.5, 0.04, 0.4), rx - 0.7 + k * 0.35, rg + 1.4, rz); st.colBox(rx, rz, 1.0, 0.1, rg + 1.8); }
  for (let k = 0; k < 4; k++) for (let j = 0; j <= 3 - k; j++) st.put('wood', cylG(0.13, 0.13, 1.4, 7, 1), 3.4, gh + 0.14 + k * 0.24, 4.4 + j * 0.28 + k * 0.14, 0, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) st.put('dirt', boxG(1.6, 0.18, 0.7, 1), -6.2, st.gy(-6.2, -3 + i * 0.9) + 0.08, -3 + i * 0.9);
  H.sign(st, g, 5.4, 3.5, [["HERMIT'S HUT", 74], ['Go away. Or come in.', 44], ['Tea is hot.', 40]], 0, 1.8, 0.9, 1.4);
  end(c, out, [0.2, 1.0, ty + 0.2], [['med', 0, -0.5, gh + 0.2], ['bandage', -1.2, 0.8, gh + 0.2], ['ammoP', 6, -3]]);
}

// ------------------------------------------------------------------ Ruined watchtower with an outside ramp to the top
function tower(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, T = 8, hw = 3.5;
  H.wall(st, -hw, -hw, hw, -hw, T, 0.8, { seg: 1.75, minH: 0.95 }); H.wall(st, hw, -hw, hw, hw, T, 0.8, { seg: 1.75, minH: 0.9, gaps: [[0.4, 0.6]] }); H.wall(st, hw, hw, -hw, hw, T, 0.8, { seg: 1.75, minH: 0.95 });
  H.wall(st, -hw, hw, -hw, -hw, 1.2, 0.8, { seg: 1.75, minH: 0.5 });
  st.put('stone', boxG(8.2, 0.55, 8.2, 2), 0, gh + T - 0.27, 0); st.floor(0, 0, 4.0, 4.0, gh + T);
  H.wall(st, -hw - 0.2, -hw - 0.2, hw + 0.2, -hw - 0.2, 1.3, 0.5, { base: gh + T, seg: 1.4, minH: 0.35 }); H.wall(st, hw + 0.2, -hw - 0.2, hw + 0.2, hw + 0.2, 1.3, 0.5, { base: gh + T, seg: 1.4, minH: 0.35 });
  H.wall(st, hw + 0.2, hw + 0.2, -hw - 0.2, hw + 0.2, 1.3, 0.5, { base: gh + T, seg: 1.4, minH: 0.35 }); H.wall(st, -hw - 0.2, hw + 0.2, -hw - 0.2, -hw - 0.2, 1.3, 0.5, { base: gh + T, seg: 1.4, minH: 0.5, gaps: [[0.3, 0.7]] });
  // ramp up the west side, on stone piers
  const run = 15.2; H.slab(st, -hw - 0.3 - run, -hw - 0.3, 0, 1.0, gh + 0.05, gh + T, 'stone', 0.5);
  for (let k = 1; k < 5; k++) { const lx = -hw - 0.3 - run * (1 - k / 5), ph = T * k / 5 - 0.3; st.put('stone', boxG(1.4, ph, 2.4, 1.5), lx - 1, gh + ph / 2 - 0.3, 0); }
  for (const sz of [-1, 1]) H.wall(st, -hw - 0.3 - run, sz * 1.1, -hw - 0.3, sz * 1.1, 0.5, 0.18, { base: gh, seg: 2, minH: 1, mat: 'stone' });
  H.rubble(st, -9, 5, 7, 3); H.rubble(st, 5, -6, 6, 3);
  const ty = gh + T; st.put('stone', boxG(1.2, 1.0, 0.7, 1), 1.6, ty + 0.5, 0); st.colBox(1.6, 0, 0.6, 0.35, ty + 1.0, 0, ty - 0.6); st.put('metal', cylG(0.3, 0.2, 0.3, 8, 1), -2, ty + 0.15, 1.6); st.colCirc(-2, 1.6, 0.35, ty + 0.4, ty - 0.6); H.flame(g, st, -2, 1.6, ty + 0.35, 1.3); tick.push(H.lantern(st, g, -2, 1.6, ty + 0.8, { base: 9, dist: 22, size: 0.001 }));
  st.put('woodDark', cylG(0.06, 0.06, 5, 6, 2), 2.8, ty + 2.5, 3.0); st.put('cloth', new THREE.PlaneGeometry(1.5, 0.9), 2.8, ty + 4.4, 3.8, Math.PI / 2);
  end(c, out, [1.6, 0, ty + 1.15], [['ammoR', 0, -2, ty + 0.2], ['med', 2.4, -2.4, ty + 0.2], ['relic', -hw + 1.2, -0.6, gh + 0.5], ['rifle', 1, 1.5, ty + 0.2]]);
}

// ------------------------------------------------------------------ Ranger station with a radio mast
function radio(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0, kit: K } = c, gh = y0, w = 6, d = 4.4, h = 2.5, hw = w / 2, hd = d / 2;
  [[-hw, -hd, hw, -hd], [hw, -hd, hw, hd], [hw, hd, -hw, hd], [-hw, hd, -hw, -hd]].forEach(([x0, z0, x1, z1], i) => H.wall(st, x0, z0, x1, z1, h, 0.32, { mat: 'wood', seg: 1.5, gaps: i === 1 ? [[0.4, 0.6]] : null, sill: i === 0 || i === 2 ? [[0.4, 0.62]] : null, sillH: 1.0 }));
  st.put('woodDark', boxG(w + 0.6, 0.25, d + 0.6, 2), 0, gh + h + 0.1, 0); st.put('woodDark', boxG(w - 0.4, 0.06, d - 0.4, 1), 0, gh + 0.05, 0);
  // a pitched roof of rusted sheet over it, boarded gables, a stovepipe; the windows and the door in timber frames, a plank door standing open
  { const ry = gh + h + 0.22; H.roof(st, 0, 0, w + 0.5, d + 0.9, ry, 1.05, 0, 'rustD', 0, R); for (const sx of [-1, 1]) H.gable(st, sx * (hw + 0.06), 0, ry, d + 0.5, 1.03, 0.1, Math.PI / 2, 'wood');
    st.put('rust', boxG(w + 1.25, 0.07, 0.26, 1), 0, ry + 1.14, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) st.put('woodDark', boxG(0.07, 0.16, Math.hypot(d / 2 + 0.45, 1.05) + 0.3, 1), sx * (hw + 0.56), ry + 0.55, sz * (d / 4 + 0.22), 0, sz * Math.atan2(1.05, d / 2 + 0.45), 0);
    st.put('metal', cylG(0.09, 0.09, 1.5, 8, 1), -1.9, ry + 1.0, -0.9); st.put('metal', new THREE.ConeGeometry(0.2, 0.16, 10), -1.9, ry + 1.86, -0.9); st.put('rust', cylG(0.14, 0.14, 0.06, 8, 1), -1.9, ry + 0.62, -0.9);
    for (const sz of [-1, 1]) { H.frame(st, 'x', sz * hd, -0.6, 0.6, gh, 1.0, 2.0, 0.32, { mat: 'woodDark', sillMat: 'woodDark', R }); st.put('wood', boxG(1.25, h - 2.0, 0.3, 1), 0, gh + 2.0 + (h - 2.0) / 2, sz * hd); }
    st.put('wood', boxG(0.58, 0.98, 0.04, 1), -0.93, gh + 1.5, -hd - 0.19); st.put('wood', boxG(0.58, 0.98, 0.04, 1), 0.98, gh + 1.38, -hd - 0.2, 0, 0, -0.32);                         // shutters: one folded back, one hanging by a hinge
    H.frame(st, 'z', hw, -0.74, 0.74, gh, 0, 2.05, 0.32, { mat: 'woodDark' }); st.put('wood', boxG(0.3, h - 2.05, 1.5, 1), hw, gh + 2.05 + (h - 2.05) / 2, 0); H.doorLeaf(st, hw + 0.17, -0.7, gh + 0.06, 1.36, 1.96, Math.PI / 2, -2.45, 'wood'); }
  // the porch: a board deck on the ground, a lean-to of sheet on two posts, a bench; firewood and a rain butt round the side
  { const px = hw + 1.05; for (let k = 0; k < 8; k++) st.put('wood', boxG(1.85, 0.05, 0.36, 1), px, gh + 0.06, -1.32 + k * 0.377, 0, 0, (R() - 0.5) * 0.02);
    for (const sz of [-1, 1]) { st.put('woodDark', boxG(0.12, 2.3, 0.12, 1), hw + 1.85, gh + 1.15, sz * 1.45); st.colCirc(hw + 1.85, sz * 1.45, 0.12, gh + 2.3); } st.put('woodDark', boxG(0.1, 0.12, 3.2, 1), hw + 1.85, gh + 2.32, 0);
    st.put('rustD', boxG(2.2, 0.05, 3.5, 1), hw + 1.0, gh + 2.48, 0, 0, 0, -0.14); st.put('wood', boxG(0.34, 0.05, 1.3, 1), hw + 0.42, gh + 0.48, 1.55); for (const k of [-0.5, 0.5]) st.put('woodDark', boxG(0.3, 0.44, 0.06, 1), hw + 0.42, gh + 0.25, 1.55 + k);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 5 - k; j++) st.put('wood', cylG(0.1, 0.1, 0.9, 7, 1), -1.6, gh + 0.11 + k * 0.18, hd + 0.3 + j * 0.21 + k * 0.105, Math.PI / 2, 0, Math.PI / 2);
    H.barrel(st, -hw - 0.5, hd - 0.55, 'rust'); H.downpipe(st, -hw - 0.22, hd - 0.2, gh + 1.0, gh + h + 0.25, 'metal'); H.dirt(st, hw + 3.2, 0.2, 2.8, 8); }
  const ty = H.table(st, -1.2, -1.2, 2.0, 0.9, 'metal'); st.put('black', boxG(0.7, 0.3, 0.4, 1), -1.4, ty + 0.15, -1.2); st.put('glowGreen', boxG(0.5, 0.1, 0.02, 1), -1.4, ty + 0.22, -0.98); st.put('metal', cylG(0.02, 0.02, 0.6, 5, 1), -1.0, ty + 0.55, -1.3);
  tick.push(H.lantern(st, g, 1.5, 0.8, gh + 2.0, { base: 8, dist: 15, day: 0.3, color: 0xffe0a0 })); H.crate(st, 1.8, -1.5, 0.8, 0.2, 'crate2'); H.barrel(st, 2.2, 1.2, 'metal');
  // lattice mast
  const mx = -6.5, mz = 0, MH = 14; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) st.put('metal', boxG(0.13, MH, 0.13, 1), mx + sx * 0.8, gh + MH / 2, mz + sz * 0.8);
  for (let k = 1; k <= 7; k++) { const yy = gh + k * 2; for (const [a, b, ww, dd] of [[0, -0.8, 1.7, 0.08], [0, 0.8, 1.7, 0.08], [-0.8, 0, 0.08, 1.7], [0.8, 0, 0.08, 1.7]]) st.put('metal', boxG(ww, 0.07, dd, 1), mx + a, yy, mz + b); }
  for (let k = 0; k < 7; k++) { const yy = gh + k * 2 + 1, a = (k % 2 ? 1 : -1) * Math.atan2(2, 1.6), L = Math.hypot(2, 1.6); for (const s2 of [-1, 1]) { st.put('metal', boxG(L, 0.05, 0.05, 1), mx, yy, mz + s2 * 0.8, 0, 0, a * s2); st.put('metal', boxG(L, 0.05, 0.05, 1), mx + s2 * 0.8, yy, mz, Math.PI / 2, 0, a * s2); } }      // the lattice
  for (const [yy, L, ry2] of [[MH - 0.5, 2.6, 0], [MH - 1.5, 2.0, Math.PI / 2], [MH - 2.6, 1.4, 0.6]]) st.put('metal', boxG(L, 0.045, 0.045, 1), mx, gh + yy, mz, ry2); for (const [sx, sz] of [[-1, -1], [1, 1]]) st.put('metal', cylG(0.014, 0.014, 1.6, 4, 1), mx + sx * 0.8, gh + MH + 0.8, mz + sz * 0.8);
  st.put('paintD', new THREE.SphereGeometry(0.32, 12, 5, 0, TAU, 0, Math.PI * 0.4), mx + 0.95, gh + MH - 3.4, mz, 0, 0, -1.2); st.put('black', boxG(3.0, 0.04, 0.04, 1), (mx + 0.8 - hw) / 2, gh + 0.03, 0.3, 0.1);
  st.colCirc(mx, mz, 1.2, gh + MH); st.put('rust', cylG(0.5, 0.6, 0.5, 8, 1), mx, gh + 0.25, mz);
  const [bx, bz] = st.W(mx, mz), beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); beacon.position.set(bx, gh + MH + 0.3, bz); g.add(beacon);
  tick.push((t) => { const k = 0.5 + 0.5 * Math.sin(t * 3.0); beacon.material.color.setRGB(1.2 * (0.2 + 0.8 * (k > 0.7 ? 1 : 0)), 0.15, 0.1); });
  // solar panels + dish + generator
  for (let i = 0; i < 3; i++) st.put('cloth2', boxG(1.6, 0.06, 1.0, 1), 0 + i * 1.8 - 1.8, gh + 0.9, 5.2, 0, -0.5, 0), st.put('metal', boxG(0.08, 0.9, 0.08, 1), i * 1.8 - 1.8, gh + 0.45, 5.4); st.colBox(0, 5.2, 3.0, 0.5, gh + 1.2);
  { const dg = new THREE.LatheGeometry([0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88].map((r) => new THREE.Vector2(r, 0.34 * (r / 0.88) ** 2)), 22); const feed = cylG(0.015, 0.015, 0.62, 5, 1); feed.translate(0, 0.31, 0); const horn = cylG(0.05, 0.035, 0.1, 8, 1); horn.translate(0, 0.62, 0);
    for (const ge of [dg, feed, horn]) st.put(ge === dg ? 'paintD' : 'metal', ge, 4.5, gh + 1.95, -4.2, 0.7, -0.95, 0);
    st.put('metal', boxG(0.3, 0.3, 0.2, 1), 4.5, gh + 1.82, -4.02, 0.7); st.put('metal', cylG(0.05, 0.07, 1.8, 6, 1), 4.5, gh + 0.9, -4.2); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; st.put('metal', boxG(0.7, 0.04, 0.04, 1), 4.5 + Math.cos(a) * 0.3, gh + 0.2, -4.2 + Math.sin(a) * 0.3, -a, 0, -0.5); } st.colCirc(4.5, -4.2, 0.4, gh + 2.4); }
  st.put('paintRed', boxG(1.0, 0.7, 0.6, 1), 3.8, gh + 0.47, 3.6); st.colBox(3.8, 3.6, 0.5, 0.3, gh + 0.85);
  for (const sz of [-0.24, 0.24]) st.put('metal', boxG(1.2, 0.08, 0.08, 1), 3.8, gh + 0.08, 3.6 + sz); st.put('rust', cylG(0.035, 0.035, 0.5, 6, 1), 4.15, gh + 1.05, 3.45); st.put('rust', cylG(0.05, 0.05, 0.16, 6, 1), 4.15, gh + 1.3, 3.45, 0, 0, 0.6); st.put('metal', cylG(0.06, 0.06, 0.05, 8, 1), 3.5, gh + 0.85, 3.6);
  st.put('black', boxG(0.4, 0.3, 0.02, 1), 3.65, gh + 0.5, 3.29); st.put('glowRed', boxG(0.04, 0.04, 0.02, 1), 3.78, gh + 0.58, 3.275); st.put('metal', boxG(0.9, 0.03, 0.03, 1), 3.8, gh + 0.9, 3.9); for (const k of [-0.42, 0.42]) st.put('metal', boxG(0.03, 0.1, 0.03, 1), 3.8 + k, gh + 0.86, 3.9);
  st.put('canvas2', boxG(0.34, 0.46, 0.17, 1), 4.7, gh + 0.23, 3.3, 0.4); st.put('black', cylG(0.03, 0.03, 0.06, 6, 1), 4.62, gh + 0.49, 3.33);
  H.sign(st, g, 7, -2.8, [['RANGER STATION 7', 66], ['Report all sightings.', 42], ['Do not feed the wildlife.', 38]], 0);
  end(c, out, [-1.2, -1.2, ty + 0.25], [['ammoR', 1.5, -1.6, gh + 0.2], ['med', 0, 1.2, gh + 0.2], ['armor', 2.2, -0.5, gh + 0.2]]);
}

// ------------------------------------------------------------------ Fallen colossus of the Sun King (climb the ramp to the chest)
function colossus(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, TOP = gh + 4.4;
  st.put('stone', boxG(9, 4.6, 7, 2.5), 0, gh + 2.1, 0); st.colBox(0, 0, 4.5, 3.5, TOP);
  st.put('moss', boxG(9.2, 0.3, 7.2, 2.5), 0, TOP - 0.05, 0); st.floor(0, 0, 4.5, 3.7, TOP);
  st.put('stone', boxG(3.2, 3.6, 6.0, 2.5), -6.2, gh + 1.6, 0); st.colBox(-6.2, 0, 1.6, 3.0, gh + 3.4);
  for (const sz of [-1, 1]) { st.put('stone', boxG(10, 2.6, 2.8, 2.5), -12.6, gh + 1.2, sz * 1.9, 0.0, 0.0, sz * 0.03); st.colBox(-12.6, sz * 1.9, 5, 1.4, gh + 2.5); }
  st.put('stone', boxG(1.6, 1.4, 3.2, 1.5), -18.2, gh + 0.5, 1.5, 0.3);   // broken foot
  st.put('stone', new THREE.SphereGeometry(2.7, 14, 10).scale(1.1, 1, 0.95), 8.3, gh + 2.4, 0); st.colCirc(8.3, 0, 2.7, gh + 4.9); st.put('stone', boxG(0.8, 0.8, 0.7, 1), 10.9, gh + 2.2, 0, 0, 0, 0.3);
  for (const sz of [-0.9, 0.9]) st.put('black', boxG(0.4, 0.5, 0.55, 1), 10.2, gh + 3.0, sz);
  for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.3; st.put('gold', new THREE.ConeGeometry(0.28, 1.3, 5), 8.0 - Math.sin(a) * 0.4, gh + 4.9 + Math.cos(a) * 0.45, Math.sin(a) * 2.3, 0, 0, -a * 0.6); }
  st.put('stone', boxG(7, 1.8, 1.8, 2.2), 0.5, gh + 0.9, -5.4, 0.2); st.colBox(0.5, -5.4, 3.5, 0.9, gh + 1.8, -0.2);                            // arm lying on the ground
  st.put('stone', cylG(0.9, 1.1, 4.5, 9, 2), 4.8, gh + 2.2, -6.6, 0, 0.15, 0.5); st.put('stone', boxG(1.8, 1.8, 1.8, 1), 3.6, gh + 0.9, -7.8, 0.4);    // upraised broken forearm + fist
  st.put('gold', cylG(1.3, 1.3, 0.14, 20, 1), 1.5, TOP + 0.05, 0); st.put('glowGold', cylG(0.55, 0.55, 0.16, 20, 1), 1.5, TOP + 0.08, 0);
  const rs = H.slab; rs(st, -8, 0, 4.6, 1.0, gh + 0.05, TOP, 'stone', 0.5);
  for (let k = 0; k < 3; k++) st.put('stone', boxG(1.6, 1.2 + k * 1.4, 2.2, 1.5), -7 + k * 2.6, gh + (1.2 + k * 1.4) / 2 - 0.4, 4.6);
  tick.push(H.lantern(st, g, 1.5, 0, TOP + 0.6, { glow: 'glowGold', color: 0xffc860, base: 10, dist: 22, day: 0.3, size: 0.001 }));
  H.rubble(st, 12, 6, 8, 4, { s: 1.4 }); H.rubble(st, -4, -9, 7, 4, { s: 1.2 });
  H.sign(st, g, -8, 8.5, [['THE SUN KING', 74], ['"Raise the light, and the', 36], ['dark will bow."', 36]], Math.PI / 2 * 0, 2.0, 1.0, 1.6);
  end(c, out, [-0.5, 0, TOP + 0.9], [['relic', 3, 1.5, TOP + 0.2], ['med', -2.5, -1.8, TOP + 0.2], ['ammoR', 12, -3]]);
}

// ------------------------------------------------------------------ Old mine on a hillside (the entrance is sealed by a rockfall)
function mine(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R } = c, gh = st.gy(0, 0);
  for (const sz of [-1, 1]) { st.put('woodDark', boxG(0.5, 3.4, 0.5, 1), 0, gh + 1.6, sz * 1.9, 0, 0, sz * 0.04); st.colCirc(0, sz * 1.9, 0.35, gh + 3.4); }
  st.put('woodDark', boxG(0.55, 0.5, 4.8, 1), 0, gh + 3.45, 0); st.put('black', boxG(0.4, 3.2, 3.5, 1), 0.7, gh + 1.6, 0); st.colBox(1.2, 0, 0.6, 2.6, gh + 6);
  for (let i = 0; i < 9; i++) st.put(i % 3 ? 'stone' : 'dark', boxG(1.0 + R() * 0.9, 0.9 + R() * 0.7, 1.0, 0.8), -0.6 + R() * 0.5, gh + 0.4 + R() * 1.0, (R() - 0.5) * 3, R() * 3, (R() - 0.5) * 0.5);
  for (let i = 0; i < 16; i++) { const lx = -1 - i * 0.9, gg = st.gy(lx, 0); st.put('woodDark', boxG(0.18, 0.1, 2.0, 1), lx, gg + 0.03, 0); if (i % 4 === 0) st.put('metal', boxG(3.6, 0.09, 0.1, 1), lx - 1.3, gg + 0.15, 0.65); }
  for (const sz of [-1, 1]) for (let i = 0; i < 4; i++) { const lx = -2 - i * 3.6, gg = st.gy(lx, sz * 0.65); st.put('metal', boxG(3.6, 0.09, 0.1, 1), lx, gg + 0.13, sz * 0.65); }
  { const cx = -5, gg = st.gy(cx, 0); st.put('rust', boxG(1.8, 0.8, 1.1, 1), cx, gg + 0.7, 0, 0, 0, 0.06); for (const [a, b] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) st.put('metal', cylG(0.18, 0.18, 0.1, 10, 1), cx + a, gg + 0.2, b, 0, 0, Math.PI / 2); st.colBox(cx, 0, 0.9, 0.55, gg + 1.1);
    for (let k = 0; k < 6; k++) st.put('gold', new THREE.OctahedronGeometry(0.14, 0), cx - 0.5 + R() * 1.0, gg + 1.12 + R() * 0.12, (R() - 0.5) * 0.7); }
  st.put('woodDark', boxG(2.6, 0.15, 0.15, 1), -3.5, gh + 3.6, 3.3, 0, 0, 0); for (const sx of [-1, 1]) st.put('woodDark', boxG(0.14, 3.6, 0.14, 1), -3.5 + sx * 1.2, gh + 1.8, 3.3);
  tick.push(H.lantern(st, g, -1.3, -1.9, gh + 2.2, { base: 8, dist: 18 }));
  H.crate(st, -2.6, 2.6, 0.8, 0.2); H.barrel(st, -2.4, -3.1);
  H.sign(st, g, -9, -3.6, [['DANGER', 90], ['ROCKFALL — MINE CLOSED', 42], ['Keep out.', 42]], 0, 2.1, 1.0, 1.6);
  // the hill it was driven into: a rough face of rock either side of the mouth and over its header
  for (const [lz, w, h, d, ry] of [[-3.4, 2.4, 3.9, 2.2, 0.2], [-5.4, 2.0, 2.6, 2.0, -0.3], [3.4, 2.5, 4.3, 2.3, -0.15], [5.6, 2.2, 2.8, 2.0, 0.35]]) { const lx = 1.6 + (R() - 0.5) * 0.5, gg = st.gy(lx, lz); st.put(R() < 0.5 ? 'stone' : 'dark', boxG(d, h, w, 1.2), lx, gg + h / 2 - 0.3, lz, ry, (R() - 0.5) * 0.2, (R() - 0.5) * 0.2); st.colBox(lx, lz, d / 2, w / 2, gg + h - 0.3, ry); }
  for (let k = 0; k < 4; k++) st.put(k % 2 ? 'dark' : 'stone', boxG(1.6 + R(), 1.0 + R() * 0.6, 1.4 + R() * 0.8, 1.2), 1.2 + R() * 0.8, gh + 3.9 + R() * 0.6, -2.2 + k * 1.5, R() * 3, (R() - 0.5) * 0.4, (R() - 0.5) * 0.4);
  // its mouth boarded over in front of the fall, and a second warning nailed to the boards
  for (const [y, a] of [[1.0, 0.08], [1.75, -0.12], [2.55, 0.05]]) st.put('wood', boxG(0.06, 0.24, 4.2, 1), -0.32, gh + y, 0, 0, a, 0);
  st.put('paintRed', boxG(0.04, 0.5, 0.8, 1), -0.38, gh + 2.1, 0.4, 0, 0.06, 0);
  // the spoil heap, the pit props, a pick left against the cart
  { const sx = -9.5, sz = 5.6, sg = st.gy(sx, sz), sp = new THREE.ConeGeometry(2.8, 1.25, 16, 4).toNonIndexed(); const P2 = sp.attributes.position, key = (x, y, z) => `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`, jit = new Map(); for (let i = 0; i < P2.count; i++) { const x = P2.getX(i), y = P2.getY(i), z = P2.getZ(i), k = key(x, y, z); if (!jit.has(k)) jit.set(k, [0.8 + 0.35 * R(), y > 0.6 ? 0 : (R() - 0.5) * 0.22]); const [f, dy] = jit.get(k); P2.setXYZ(i, x * f, y + dy, z * f); } sp.computeVertexNormals(); st.put('dark', sp, sx, sg + 0.5, sz); st.colCirc(sx, sz, 2.0, sg + 1.0);      // a rough heap of broken rock
    for (let k = 0; k < 8; k++) { const a = R() * 6.28, d = 2.4 + R() * 1.2, s2 = 0.18 + R() * 0.3; st.put('stone', boxG(s2 * 1.4, s2, s2 * 1.1, 1), sx + Math.cos(a) * d, st.gy(sx + Math.cos(a) * d, sz + Math.sin(a) * d) + s2 * 0.35, sz + Math.sin(a) * d, R() * 3, R(), R()); } }
  { const px = -8.2, pz = -6.4, pg = st.gy(px, pz); for (let k = 0; k < 3; k++) for (let j = 0; j < 4 - k; j++) st.put('woodDark', cylG(0.13, 0.13, 2.6, 7, 1), px, pg + 0.13 + k * 0.23, pz + (j - (3 - k) / 2) * 0.27, 0, 0, Math.PI / 2); st.colBox(px, pz, 1.3, 0.6, pg + 0.8); }
  st.put('woodDark', cylG(0.025, 0.025, 0.9, 5, 1), -5.95, st.gy(-5.95, 0.6) + 0.45, 0.62, 0, 0, 0.35); st.put('metal', boxG(0.06, 0.05, 0.55, 1), -6.1, st.gy(-5.95, 0.6) + 0.86, 0.62, 0, 0, 0.35);
  H.dirt(st, -5.5, 0, 4.2, 21); H.dirt(st, -1.6, 0, 2.4, 22);
  const ty = H.table(st, -3.5, 4.8, 1.2, 0.7, 'woodDark');
  end(c, out, [-3.5, 4.8, ty + 0.2], [['ammoR', -5, -1.5, st.gy(-5, 0) + 1.3], ['med', -2.4, 3.3], ['relic', -6, -4]]);
}

// ------------------------------------------------------------------ Sky obelisk: a runed spire with a floating crystal
function obelisk(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0, kit: K } = c, gh = y0, OH = 14;
  st.put('stone', cylG(6.6, 7.0, 0.3, 8, 1.5), 0, gh + 0.1, 0); st.put('stone', cylG(5.0, 5.4, 0.3, 8, 1.5), 0, gh + 0.4, 0); st.put('stone', cylG(3.4, 3.8, 0.3, 8, 1.5), 0, gh + 0.7, 0);
  st.floor(0, 0, 4.9, 4.9, gh + 0.25); st.floor(0, 0, 3.6, 3.6, gh + 0.55); st.floor(0, 0, 2.5, 2.5, gh + 0.85);
  const rt = K.runeTexture('#7fe8ff', 12); rt.wrapS = THREE.RepeatWrapping; rt.repeat.set(4, 1);
  const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.15, OH, 4, 1), new THREE.MeshStandardMaterial({ map: rt, roughness: 0.8, emissive: 0x112a33, emissiveMap: rt, emissiveIntensity: 1.0 }));
  const [wx, wz] = st.W(0, 0); ob.position.set(wx, gh + 0.85 + OH / 2, wz); ob.rotation.y = Math.PI / 4 - st.phi; ob.castShadow = true; g.add(ob);
  st.put('gold', new THREE.ConeGeometry(0.62, 1.1, 4).rotateY(Math.PI / 4), 0, gh + 0.85 + OH + 0.55, 0); st.colCirc(0, 0, 1.25, gh + 0.85 + OH);
  const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0).scale(0.8, 1.5, 0.8), K.mats.glowCyan); cry.position.set(wx, gh + OH + 3.4, wz); g.add(cry);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.05, 6, 28), K.mats.glowCyan); ring.position.copy(cry.position); g.add(ring);
  const bm = pillar(g, 0x7fe8ff, wx, gh + OH + 4, wz, 0.5, 60, 0.1); const L = H.lantern(st, g, 0, 0, OH + 3.4 + gh, { glow: 'glowCyan', color: 0x7fe8ff, base: 16, dist: 46, day: 0.3, size: 0.001 });
  tick.push((t, n) => { cry.rotation.y = t * 0.8; cry.position.y = gh + OH + 3.4 + Math.sin(t * 1.3) * 0.25; ring.position.y = cry.position.y; ring.rotation.x = t * 0.6; ring.rotation.z = t * 0.4; L(t, n); bm.material.opacity = 0.06 + 0.08 * n; });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, lx = Math.cos(a) * 9, lz = Math.sin(a) * 9, hh = 1.4 + R() * 1.6, gg = st.gy(lx, lz); st.put('stone', boxG(0.8, hh, 0.5, 1.2), lx, gg + hh / 2 - 0.1, lz, -a, 0, (R() - 0.5) * 0.2); st.colCirc(lx, lz, 0.55, gg + hh); }
  H.rubble(st, 0, 7.5, 6, 3);
  st.put('stone', boxG(0.9, 0.9, 0.9, 1), 2.4, gh + 1.3, 0.0); st.colBox(2.4, 0, 0.45, 0.45, gh + 1.75);
  end(c, out, [2.4, 0, gh + 1.95], [['relic', -2.2, 1.6, gh + 0.9], ['ammoR', 7, 2], ['med', -6, -3]]);
}

export function buildMainRuins2(kit, extras, out) {
  const B = { hut, tower, radio, colossus, mine, obelisk };
  for (const e of extras) { const f = B[e.kind]; if (f) f(kit, e, out); }
}
