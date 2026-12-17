// Extra ruins, camps and artifacts on Verdant Isle. Each builder gets (kit, extra, out) and works in the site's local frame (+x points toward the cabin).
import { makeSeats } from './seat.js';
import { loadPeople, person } from './intro3d.js';
import { buildWreck } from './plane_model.js';
import { bakePose, mergeStatic, fuseLike } from './bake.js';
import * as THREE from 'three';
import { makeOut, begin, end, pillar } from './ruins_common.js';
import { boxG, cylG, TAU, scorchGeo } from './kit.js';
import { SEATS } from './crash.js';
import { buildMainRuins2 } from './ruins_main2.js';
import { barracks } from './ruins_barracks.js';
import { wtower, oldlab } from './ruins_army.js';

// ------------------------------------------------------------------ Camp Alpha: Dr. Voss's expedition camp (story start)
function camp2(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R } = c;
  [[-7, -5, 'canvas'], [-8.5, 4.5, 'canvas2'], [5.5, -9, 'canvas']].forEach(([x, z, m]) => H.tent(st, x, z, 2.7, 2.9, m, R() * 3));
  const ty = H.table(st, 2, 0.5, 3.2, 1.1);
  H.table(st, 2, -0.85, 3.0, 0.35, 'woodDark', 0, 0.42); H.table(st, 2, 1.85, 3.0, 0.35, 'woodDark', 0, 0.42);
  st.put('metal', cylG(0.12, 0.14, 0.2, 8, 1), 2.9, ty + 0.1, 0.2); tick.push(H.lantern(st, g, 2.9, 0.2, ty + 0.32, { base: 9, dist: 22 }));
  for (let i = 0; i < 4; i++) st.put(i % 2 ? 'crate' : 'cloth', boxG(0.42, 0.04, 0.3, 0.4), 1.2 + i * 0.5, ty + 0.02, 0.8 - (i % 2) * 0.5, R());   // maps and papers
  // fire pit with logs to sit on
  { const lx = 0.5, lz = 6, gh = st.gy(lx, lz); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; st.put('dark', boxG(0.34, 0.26, 0.3, 0.4), lx + Math.cos(a) * 0.8, gh + 0.12, lz + Math.sin(a) * 0.8, a); }
    st.put('ash', cylG(0.7, 0.7, 0.05, 14, 1), lx, gh + 0.05, lz); for (const a of [0.6, 2.4, 4.3]) H.drum(st, lx + Math.cos(a) * 2.1, lz + Math.sin(a) * 2.1, 1.6, 0.17, a + Math.PI / 2, 'woodDark'); H.flame(g, st, lx, lz, gh + 0.25, 1.4); tick.push(H.lantern(st, g, lx, lz, gh + 0.8, { base: 10, dist: 24, day: 0.35, size: 0.01 })); }
  // radio crate + mast, flag
  { const gh = st.gy(-4.5, -1.5); H.crate(st, -4.5, -1.5, 0.9, 0.3, 'crate2'); st.put('metal', cylG(0.05, 0.07, 5.5, 6, 2), -4.5, gh + 3.6, -1.5); st.put('metal', boxG(0.5, 0.18, 0.3, 0.5), -4.5, gh + 1.0, -1.5);
    const fx = -1.5, fz = -10, fg = st.gy(fx, fz); st.put('woodDark', cylG(0.05, 0.06, 6, 6, 2), fx, fg + 3, fz); st.put('cloth', new THREE.PlaneGeometry(1.7, 1.0), fx, fg + 5.3, fz + 0.9, Math.PI / 2); }
  H.crate(st, 7.5, 2); H.crate(st, 8.5, 3.1, 0.85, 0.4, 'crate2'); H.crate(st, 7.8, 3.2, 0.7, 0.2); H.barrel(st, -3, 9); H.barrel(st, -2, 9.9, 'metal');
  H.sign(st, g, 7, -3.5, [['CAMP ALPHA', 80], ['Voss Expedition', 48], ['Sun Temple survey', 40]], 0);
  end(c, out, [2, 0.5, ty + 0.25], [['pistol', 3.5, 3], ['ammoP', 4.8, -1], ['med', -2, -2.5], ['bandage', 1, 4.2]]);
}

// ------------------------------------------------------------------ Abandoned hamlet
function cottage(c, lx, lz, w, d, h, ang, o = {}) {
  const { st, H } = c, R = c.kit.rng(o.seed || 1), co = Math.cos(ang), si = Math.sin(ang), hw = w / 2, hd = d / 2, P = (x, z) => [lx + x * co - z * si, lz + x * si + z * co];
  [[-hw, -hd, hw, -hd], [hw, -hd, hw, hd], [hw, hd, -hw, hd], [-hw, hd, -hw, -hd]].forEach(([x0, z0, x1, z1], i) => {
    const a = P(x0, z0), b = P(x1, z1); H.wall(st, a[0], a[1], b[0], b[1], h, 0.42, { mat: o.mat || 'stone', minH: o.minH || 0.9, gaps: i === 0 ? [[0.38, 0.62]] : null, sill: i % 2 ? [[0.38, 0.62]] : null, sillH: 0.95, moss: 0.35, rubble: 0.3 });
  });
  H.roof(st, lx, lz, w, d, st.gy(lx, lz) + h, o.rise || 1.7, ang, 'woodDark', o.skip || 0, R);
  const gh = st.gy(lx, lz); st.put('woodDark', boxG(w - 0.5, 0.06, d - 0.5, 1), lx, gh + 0.04, lz, -ang);
  // what a house keeps after its roof has gone: the door's timber frame, the lintels over the windows, the gable ends, the chimney stack
  { const seg = (L) => { let n = Math.max(1, Math.round(L / 1.9)); if (n % 2 === 0) n++; return L / n; }, sw = seg(w), sd = seg(d), put = (key, geo, x, y, z, ry = 0) => { const [px, pz] = P(x, z); st.put(key, geo, px, y, pz, ry - ang); }, minH = o.minH || 0.9, rise = o.rise || 1.7;
    for (const sx of [-1, 1]) put('woodDark', boxG(0.16, 2.1, 0.52, 1), sx * (sw / 2 - 0.08), gh + 1.05, -hd); put('woodDark', boxG(sw + 0.36, 0.18, 0.54, 1), 0, gh + 2.16, -hd);
    for (const sx of [-1, 1]) { put('woodDark', boxG(sd + 0.34, 0.16, 0.5, 1), sx * hw, gh + 1.98, 0, -Math.PI / 2); put('woodDark', boxG(sd + 0.1, 0.07, 0.56, 1), sx * hw, gh + 0.98, 0, -Math.PI / 2); }
    if (minH >= 0.75 && (o.skip || 0) < 0.85) for (const sx of [-1, 1]) { const [px, pz] = P(sx * hw, 0); H.gable(st, px, pz, gh + h, d + 0.42, rise, o.mat === 'wood' ? 0.2 : 0.42, ang + Math.PI / 2, o.mat || 'stone'); }
    if ((o.mat || 'stone') === 'stone' && (o.seed || 1) % 2 === 0) { const ch = h * Math.max(0.75, minH) + rise + 0.5; put('stone', boxG(0.95, ch, 0.95, 1.2), -hw - 0.3, gh + ch / 2 - 0.2, hd * 0.35); put('dark', boxG(1.1, 0.16, 1.1, 1), -hw - 0.3, gh + ch - 0.12, hd * 0.35); const [cx, cz] = P(-hw - 0.3, hd * 0.35); st.colCirc(cx, cz, 0.6, gh + ch); } }
  return gh;
}
function hamlet(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R } = c;
  cottage(c, -11, -9, 7, 5.2, 2.6, 0.25, { mat: 'wood', seed: 1, minH: 1 });
  cottage(c, 10, -10, 6, 5, 2.6, -0.35, { mat: 'stone', seed: 2, skip: 0.5, minH: 0.7 });
  cottage(c, -12, 9, 6.5, 5, 2.5, 2.9, { mat: 'stone', seed: 3, skip: 0.9, minH: 0.35 });
  cottage(c, 12, 8, 7, 5.5, 2.6, 3.4, { mat: 'wood', seed: 4, skip: 0.3, minH: 0.8 });
  // the rest of the village: ten houses in all, most of them roofless now
  cottage(c, -1, -19, 6, 4.8, 2.5, 0.05, { mat: 'stone', seed: 5, skip: 0.6, minH: 0.5 });
  cottage(c, 24, 1.5, 5.5, 4.6, 2.4, 1.55, { mat: 'wood', seed: 6, skip: 0.4, minH: 0.6 });
  cottage(c, -22, -1, 6, 5, 2.5, -1.5, { mat: 'stone', seed: 7, skip: 0.7, minH: 0.4 });
  cottage(c, 2, 19, 6.5, 5, 2.6, 3.1, { mat: 'wood', seed: 8, skip: 0.5, minH: 0.7 });
  cottage(c, -12, -21.5, 5, 4.4, 2.3, 0.1, { mat: 'stone', seed: 9, skip: 1, minH: 0.3 });
  cottage(c, 24, 12, 5.2, 4.4, 2.4, 3.9, { mat: 'wood', seed: 10, skip: 0.8, minH: 0.5 });
  const ty = H.table(st, -11, -9.2, 1.7, 0.9, 'wood', 0.25);
  { const [x, z] = st.W(10.2, -10.3); out.slots.hamlet_land = { x, y: st.gy(10.2, -10.3) + 1.0, z }; }      // the Land Crystal waits in the stone house across the lane
  H.table(st, 12, 8.2, 1.4, 0.8, 'woodDark', 3.4); st.put('cloth2', boxG(1.9, 0.12, 0.9, 1), -13.2, st.gy(-13.2, -8) + 0.4, -8, -0.25); st.put('cloth', boxG(1.9, 0.12, 0.9, 1), 12.4, st.gy(12.4, 10.2) + 0.4, 10.2, -3.4);
  // village well with a little roof
  { const gh = st.gy(0, 0); st.put('stone', cylG(1.2, 1.3, 1.0, 14, 1.2), 0, gh + 0.45, 0); st.put('dark', new THREE.CircleGeometry(0.95, 14).rotateX(-Math.PI / 2), 0, gh + 0.7, 0); st.colCirc(0, 0, 1.35, gh + 1.0);
    for (const sx of [-1, 1]) st.put('woodDark', boxG(0.16, 2.5, 0.16, 1), 0, gh + 1.25, sx * 1.1); st.put('woodDark', boxG(0.14, 0.14, 2.5, 1), 0, gh + 2.45, 0); H.roof(st, 0, 0, 0.1, 2.6, gh + 2.5, 0.6, Math.PI / 2, 'woodDark'); }
  // cart, fences, lamp post
  { const gh = st.gy(-4, 4.5); st.put('wood', boxG(2.4, 0.18, 1.3, 1), -4, gh + 0.78, 4.5, 0.4, 0.05, 0.1); st.put('woodDark', boxG(2.4, 0.5, 0.1, 1), -4, gh + 1.1, 5.1, 0.4); for (const sz of [-1, 1]) st.put('woodDark', new THREE.TorusGeometry(0.62, 0.07, 6, 14), -4 + sz * 0.1, gh + 0.62, 4.5 + sz * 0.8, 0.4); st.colBox(-4, 4.5, 1.2, 0.7, gh + 1, -0.4); }
  for (const [a, b, c2, d2] of [[-20, -16, -7, -17], [6, 18, 18, 17], [-22, 2, -22, 14], [20, -4, 21, -14]]) H.wall(st, a, b, c2, d2, 1.1, 0.12, { mat: 'woodDark', minH: 0.45, seg: 1.6 });
  for (let i = 0; i < 5; i++) st.put('dirt', boxG(2.6, 0.22, 0.8, 1), -17 + i * 0.001, st.gy(-17, -12 + i * 1.5) + 0.1, -12 + i * 1.5, 0.1);   // garden rows
  { const gh = st.gy(0, 7); st.put('metal', boxG(0.12, 3.0, 0.12, 1), 0, gh + 1.5, 7); st.colCirc(0, 7, 0.2, gh + 3); st.put('metal', boxG(0.6, 0.06, 0.06, 1), 0.28, gh + 2.95, 7); tick.push(H.lantern(st, g, 0.5, 7, gh + 2.85, { base: 8, dist: 20, color: 0xffd08a })); }
  H.sign(st, g, 14, -2, [['VERDANT HAMLET', 68], ['Evacuated. Nobody came back.', 40], ['The lights went out at dusk.', 38]], 0, 2.1, 1.0, 1.7);
  end(c, out, [-11, -9.2, ty + 0.2], [['med', -9, 8], ['ammoP', 11, 7.5], ['bandage', 9, -9], ['relic', -13.5, 9.5]]);
}

// ------------------------------------------------------------------ Hollow graveyard (haunted: used by the scare system)
function graves(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R } = c, RAD = 14, N = 24;
  const post = (a) => [Math.cos(a) * RAD, Math.sin(a) * RAD];
  for (let i = 0; i < N; i++) {
    const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, am = (a0 + a1) / 2; if (Math.abs(Math.atan2(Math.sin(am), Math.cos(am))) < 0.2) continue;
    const [x0, z0] = post(a0), [x1, z1] = post(a1), gh = st.gy(x0, z0);
    st.put('metal', boxG(0.16, 1.9, 0.16, 1), x0, gh + 0.9, z0); st.put('metal', new THREE.ConeGeometry(0.13, 0.35, 4), x0, gh + 2.0, z0);
    H.railing(st, x0, z0, x1, z1, 1.45, { R, mat: 'rust', gone: 0.07, sag: R() < 0.22 });
  }
  // the gate: two stone piers, a leaf of railing hanging open on each
  for (const sz of [-1, 1]) { const a = sz * TAU / N, [px, pz] = post(a), gp = st.gy(px, pz); st.put('stone', boxG(0.75, 2.7, 0.75, 1.2), px, gp + 1.3, pz, a); st.put('stone', boxG(0.95, 0.22, 0.95, 1), px, gp + 2.76, pz, a); st.put('dark', new THREE.SphereGeometry(0.22, 10, 8), px, gp + 3.05, pz); st.colCirc(px, pz, 0.5, gp + 2.8);
    H.railing(st, px + 0.2, pz - sz * 0.35, px + 2.3, pz - sz * 1.9, 1.5, { R, mat: 'rust', gone: 0.04 }); }
  for (let i = 0; i < 20; i++) {
    const a = R() * TAU, d = 3 + Math.sqrt(R()) * 9; let lx = Math.cos(a) * d, lz = Math.sin(a) * d; if (lx > -8 && lx < 3 && Math.abs(lz) < 5) { lx += 8; }
    const gh = st.gy(lx, lz), k = R(), tilt = (R() - 0.5) * 0.35, ry = Math.PI / 2 + (R() - 0.5) * 0.3, m = R() < 0.35 ? 'moss' : 'stone';
    if (k < 0.3) { st.put(m, boxG(0.16, 1.5, 0.16, 1), lx, gh + 0.7, lz, ry, 0, tilt); st.put(m, boxG(0.16, 0.16, 0.8, 1), lx, gh + 1.15, lz, ry, 0, tilt); }
    else { st.put(m, boxG(0.8, 1.05, 0.2, 1), lx, gh + 0.5, lz, ry, 0, tilt); st.put(m, cylG(0.4, 0.4, 0.2, 10, 1).rotateX(Math.PI / 2), lx, gh + 1.0, lz, ry, 0, tilt); }
    st.colBox(lx, lz, 0.1, 0.42, gh + 1.0, ry); st.put('dirt', boxG(0.9, 0.2, 1.8, 1), lx + Math.cos(ry) * 0.9, gh + 0.06, lz - Math.sin(ry) * 0.9, ry);
  }
  // mausoleum
  const mx = -3, mw = 6.2, md = 5.0, mh = 3.4, gm = st.gy(mx, 0);
  st.put('stone', boxG(mw + 1.4, 0.4, md + 1.4, 1.5), mx, gm + 0.1, 0); st.put('stone', boxG(mw + 0.8, 0.25, md + 0.8, 1.5), mx, gm + 0.4, 0);
  H.wall(st, mx - mw / 2, -md / 2, mx - mw / 2, md / 2, mh, 0.5, { minH: 1, moss: 0.4, seg: 2.3 }); H.wall(st, mx - mw / 2, -md / 2, mx + mw / 2, -md / 2, mh, 0.5, { minH: 1, seg: 2.3 }); H.wall(st, mx - mw / 2, md / 2, mx + mw / 2, md / 2, mh, 0.5, { minH: 1, seg: 2.3 });
  H.wall(st, mx + mw / 2, -md / 2, mx + mw / 2, md / 2, mh, 0.5, { minH: 1, seg: 1.5, gaps: [[0.3, 0.7]] });
  st.put('stone', boxG(mw + 0.9, 0.35, md + 0.9, 1.5), mx, gm + mh + 0.2, 0); H.roof(st, mx, 0, mw + 0.6, md + 0.6, gm + mh + 0.35, 1.3, 0, 'dark');
  for (const sz of [-1, 1]) H.column(st, mx + mw / 2 + 0.35, sz * 1.5, mh - 0.4, 0.28);
  st.put('dark', boxG(1.5, 0.7, 0.9, 1), mx + 0.7, gm + 0.35, 0); st.put('stone', boxG(1.7, 0.18, 1.05, 1), mx + 0.7, gm + 0.78, 0); st.colBox(mx + 0.7, 0, 0.85, 0.52, gm + 0.9);   // sarcophagus
  const ay = st.gy(mx - 1.9, 0) + 1.0; st.put('stone', boxG(0.9, 1.0, 1.4, 1), mx - 1.9, st.gy(mx - 1.9, 0) + 0.5, 0); st.colBox(mx - 1.9, 0, 0.45, 0.7, ay);
  st.put('glowViolet', new THREE.SphereGeometry(0.09, 8, 6), mx - 1.9, ay + 0.5, 0); tick.push(H.lantern(st, g, mx - 1.9, 0, ay + 0.55, { glow: 'glowViolet', color: 0x9a6cff, base: 10, dist: 16, day: 0.3, size: 0.001 }));
  // dead trees
  for (const [lx, lz, h] of [[-10, -8, 6.5], [9, 9, 5.4], [-9, 9.5, 5.8], [8.5, -9, 6.2]]) {
    const gh = st.gy(lx, lz); st.put('woodDark', cylG(0.09, 0.3, h, 7, 2), lx, gh + h / 2, lz); st.colCirc(lx, lz, 0.4, gh + 4);
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + lx, bl = 1.8 + R() * 1.4; st.put('woodDark', cylG(0.03, 0.08, bl, 5, 2), lx + Math.cos(a) * bl * 0.3, gh + h * (0.55 + k * 0.1), lz + Math.sin(a) * bl * 0.3, -a, 0, 1.0 + R() * 0.5); }
  }
  st.put('dirt', new THREE.CircleGeometry(RAD - 0.4, 28).rotateX(-Math.PI / 2), 0, st.gy(0, 0) + 0.035, 0);
  end(c, out, [mx - 1.9, 0, ay + 0.2], [['relic', mx + 0.7, 0, gm + 1.0], ['armor', 5, 6], ['ammoP', -6, 7]]);
}

// ------------------------------------------------------------------ The crashed army transport, Raven-6 (walk in through the broken tail)
function plane(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, AX = gh + 2.0, FL = gh + 0.9;
  // the aircraft itself is the same model as the plane in the crash (plane_model.js): its nose points along the site's +x and the open
  // break behind the wing (x = -11) is the way in. Everything below is what stands inside and around it.
  { const [wx, wz] = st.W(0, 0), w = buildWreck(); w.position.set(wx, AX, wz); w.rotation.y = Math.PI / 2 - st.phi; g.add(w); mergeStatic(w); }
  st.put('metal', boxG(19.4, 0.14, 3.5, 1.5), -1.3, FL - 0.07, 0); st.put('metal', boxG(2.9, 0.14, 2.5, 1.5), 9.8, FL - 0.07, 0);              // the steel cargo deck
  st.floor(-0.5, 0, 10.5, 1.85, FL);
  st.colBox(0, 2.05, 11, 0.2, gh + 5.2); st.colBox(0, -2.05, 11, 0.2, gh + 5.2); st.colBox(12, 0, 1.8, 2.3, gh + 5.2);
  H.slab(st, -16, -10.8, 0, 1.2, gh + 0.05, FL, 'metal', 0.18);
  st.colBox(-17.5, -8.9, 5.6, 2.0, gh + 3.2, 0.45);                                                                                                  // the tail section lying beside the wreck
  st.colBox(-3.5, 13.5, 2.4, 6.0, gh + 0.9, -0.5);                                                                                                   // the wing that broke off
  // light inside, so what is in there can be seen from the break
  tick.push(H.lantern(st, g, -6.5, 0, FL + 2.5, { glow: 'glowOrange', color: 0xffb060, base: 7, dist: 15, day: 0.9, size: 0.07 }));
  tick.push(H.lantern(st, g, 1.5, 0, FL + 2.5, { glow: 'glowOrange', color: 0xffb060, base: 7, dist: 15, day: 0.9, size: 0.07 }));
  // interior
  // the hold, as it was in the air: red webbing seats down both walls on their tube frames, now torn and sagging, and the men of the
  // platoon still in their places, burned where they sat (the same hold as in the opening scenes)
  { const W2 = [];
    for (const lz of [-1.52, 1.52]) {
      const sd = Math.sign(lz);
      for (let lx = -9.6; lx <= 6.6; lx += 2.0) { const sag = R() < 0.3; st.put('webbing', boxG(1.96, 0.04, 0.44, 1), lx + 1.0, FL + (sag ? 0.32 : 0.46), lz - sd * 0.0, 0, sag ? sd * 0.25 : 0, 0); if (R() < 0.85) st.put('webbing', boxG(1.96, 0.8, 0.03, 1), lx + 1.0, FL + 0.95, lz + sd * 0.27, 0, (R() - 0.5) * 0.12, 0); }
      st.put('metal', cylG(0.022, 0.022, 16.6, 6, 1), -1.4, FL + 0.46, lz - sd * 0.22, 0, 0, Math.PI / 2); st.put('metal', cylG(0.022, 0.022, 16.6, 6, 1), -1.4, FL + 1.38, lz + sd * 0.28, 0, 0, Math.PI / 2);
      for (let lx = -9.4; lx <= 6.6; lx += 1.25) st.put('metal', boxG(0.035, 0.46, 0.035, 1), lx, FL + 0.23, lz - sd * 0.22);
      for (let lx = -9.2; lx <= 6.2; lx += 0.78) { if (R() < 0.55) continue; W2.push({ x: lx, z: lz - sd * 0.05, ry: sd > 0 ? Math.PI : 0 }); }
    }
    // ammunition boxes thrown loose: olive steel with a darker lid, latches and a carrying handle at each end
    for (const [lx, lz, ry] of [[-6.2, 0.3, 0.6], [-5.1, -0.2, 1.9], [2.4, 0.4, 0.3]]) { const c2 = Math.cos(ry), s2 = Math.sin(ry), P = (ox, oz) => [lx + ox * c2 + oz * s2, lz - ox * s2 + oz * c2];
      st.put('crate2', boxG(0.9, 0.5, 0.6, 0.8), lx, FL + 0.25, lz, ry); st.put('black', boxG(0.93, 0.07, 0.63, 0.8), lx, FL + 0.535, lz, ry);
      for (const e of [-1, 1]) { const [hx, hz] = P(e * 0.47, 0); st.put('metal', boxG(0.03, 0.05, 0.26, 1), hx, FL + 0.4, hz, ry); const [kx, kz] = P(e * 0.24, 0.31); st.put('metal', boxG(0.07, 0.1, 0.025, 1), kx, FL + 0.47, kz, ry); } }
    const hg = new THREE.Group(), [wx, wz] = st.W(0, 0); hg.position.set(wx, 0, wz); hg.rotation.y = -st.phi; g.add(hg);
    const WHO = ['male_adult_05', 'business_male_02', 'pilot_male_01'], sat = W2.slice(0, 12); sat.push({ x: 8.35, z: 0.7, ry: Math.PI / 2 });      // twelve of the platoon, and the pilot at the controls
    loadPeople(WHO).then(() => { sat.forEach((q, i) => { const b = person(WHO[i % 3], { burnt: true, soldier: 'a', helmet: i % 3 !== 1, pose: 'sleep', nod: 0.4 + (i % 4) * 0.12, loll: (i % 2 ? -1 : 1) * (0.3 + (i % 3) * 0.2) }); if (!b) return; b.position.set(q.x, FL, q.z); b.rotation.y = q.ry; b.traverse((n) => { n.castShadow = false; }); hg.add(b); bakePose(b); }); fuseLike(hg); if (globalThis.__warmObj) globalThis.__warmObj(hg); });      // thirteen figures, a dozen draws
  }
  st.colBox(-1.5, 1.5, 8.6, 0.36, FL + 1.0); st.colBox(-1.5, -1.5, 8.6, 0.36, FL + 1.0);                 // the seats along the walls; the middle of the hold stays clear
  // a pallet crate broken loose, across the deck: planks on battens, on its pallet
  { const lx = -3.2, lz = 0.2, ry = 0.4, c2 = Math.cos(ry), s2 = Math.sin(ry), P = (ox, oz) => [lx + ox * c2 + oz * s2, lz - ox * s2 + oz * c2];
    st.put('crate', boxG(1.1, 0.62, 0.8, 1), lx, FL + 0.43, lz, ry); st.put('woodDark', boxG(1.2, 0.12, 0.9, 1), lx, FL + 0.06, lz, ry);
    for (const e of [-1, 1]) for (const yy of [0.2, 0.62]) { const [bx, bz] = P(0, e * 0.415); st.put('woodDark', boxG(1.14, 0.07, 0.03, 1), bx, FL + yy, bz, ry); }
    for (const e of [-1, 1]) { const [bx, bz] = P(e * 0.565, 0); st.put('woodDark', boxG(0.03, 0.62, 0.1, 1), bx, FL + 0.43, bz, ry); } }
  const ny = FL + 1.05; st.put('black', boxG(0.7, 0.95, 1.6, 1), 10.4, FL + 0.5, 0); st.colBox(10.4, 0, 0.4, 0.9, FL + 1.0);
  st.put('glowGreen', boxG(0.06, 0.3, 0.7, 1), 10.02, FL + 0.8, 0);
  tick.push(H.lantern(st, g, 9.4, 0, FL + 1.5, { glow: 'glowGreen', color: 0x78ff9a, base: 5, dist: 12, day: 0.6, size: 0.06 }));
  st.put('black', boxG(0.5, 0.5, 0.5, 1), 8.25, FL + 0.25, 0.7); st.put('black', boxG(0.1, 0.75, 0.5, 1), 8.02, FL + 0.85, 0.7);            // the pilot's seat (he is still in it: see the bodies above)
  H.rubble(st, -22, 0, 12, 7, { mat: 'metal', s: 0.9 }); H.rubble(st, 5, -9, 6, 3, { mat: 'metal', s: 0.8 });
  st.put('ash', new THREE.CircleGeometry(7, 18).rotateX(-Math.PI / 2), -2, gh + 0.04, 0);
  // what the fires stand on (crash.js lights one at each of these places): a heap of torn, blackened metal on scorched ground
  SEATS.forEach(([lx, lz], i) => { const gg = st.gy(lx, lz); st.put('scorch', scorchGeo(2.5 + (i % 3) * 0.5, 20 + i), lx, gg + 0.075, lz);
    for (let k = 0; k < 5; k++) { const a = R() * TAU, d = R() * 0.9, s2 = 0.35 + R() * 0.55; st.put(k % 2 ? 'dark' : 'black', boxG(s2 * 1.5, s2 * 0.45, s2, 1), lx + Math.cos(a) * d, gg + s2 * 0.2, lz + Math.sin(a) * d, R() * 3, (R() - 0.5) * 0.7, (R() - 0.5) * 0.7); }
    st.put('rustD', boxG(1.1 + R() * 0.6, 0.04, 0.8, 1), lx + 0.3, gg + 0.42, lz - 0.2, R() * 3, 0.5 + R() * 0.5, (R() - 0.5) * 0.6); });
  // the compass is inside: on the first seat by the aisle, a few steps in from the break in the hull
  end(c, out, [-9.1, 0.72, FL + 0.78], [['rifle', -4.5, 0.8, FL + 0.2], ['ammoR', -9.5, 0.9, FL + 0.2], ['med', 5, -1, FL + 0.2], ['armor', 7, 1, FL + 0.2], ['med', -14.5, 2.4], ['ammoP', -13.5, -2.2]]);
}

// ------------------------------------------------------------------ Sunken colonnade
function colonnade(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0;
  st.put('stone', boxG(30, 0.5, 18, 2), 0, gh + 0.2, 0); st.floor(0, 0, 15, 9, gh + 0.45);
  st.put('stone', boxG(32, 0.5, 20, 2), 0, gh - 0.05, 0); st.floor(0, 0, 16, 10, gh + 0.2); st.put('moss', boxG(8, 0.04, 6, 2), -5, gh + 0.46, 2, 0.3);
  for (const sz of [-1, 1]) for (let i = 0; i < 7; i++) {
    const lx = -9 + i * 3, lz = sz * 5.5, h = 6.4, r = R();
    if (r < 0.35) { H.column(st, lx, lz, 1.4 + R() * 2.6, 0.45, { broken: true }); if (R() < 0.7) H.drum(st, lx + (R() - 0.5) * 3, lz + sz * (1.5 + R() * 1.5), 1.6 + R(), 0.4, R() * 3); }
    else H.column(st, lx, lz, h, 0.45);
    if (r >= 0.35 && i < 6) { const nx = -9 + (i + 1) * 3; if (R() < 0.7) st.put('stone', boxG(3.6, 0.55, 1.1, 1.5), (lx + nx) / 2, gh + 0.3 + h + 0.5, lz, 0, 0, (R() - 0.5) * 0.04); }
  }
  // gateway arch at the far end and a sun disc on a stand
  for (const sz of [-1, 1]) H.column(st, 12.5, sz * 2.4, 5.6, 0.6); st.put('stone', boxG(1.6, 0.7, 6.8, 1.5), 12.5, gh + 6.65, 0); st.put('gold', cylG(1.0, 1.0, 0.12, 20, 1).rotateZ(Math.PI / 2), 12.5, gh + 7.9, 0); st.put('glowGold', cylG(0.7, 0.7, 0.14, 20, 1).rotateZ(Math.PI / 2), 12.5, gh + 7.9, 0);
  // statue plinth with a headless statue
  st.put('stone', boxG(2.4, 1.2, 2.4, 1.5), -1, gh + 1.0, 0); st.colBox(-1, 0, 1.2, 1.2, gh + 1.6); st.put('stone', cylG(0.55, 0.75, 2.4, 10, 2), -1, gh + 2.8, 0); st.put('stone', new THREE.SphereGeometry(0.6, 10, 8).scale(1.1, 0.9, 0.8), -1, gh + 4.2, 0);
  st.put('stone', new THREE.SphereGeometry(0.4, 8, 6), -2.9, gh + 0.8, 1.2); st.put('stone', boxG(1.4, 0.9, 1.0, 1), -4, gh + 0.9, -1.2, 0.5, 0.2, 0.3);    // the fallen head and rubble
  for (const sz of [-1, 1]) { const gx = 9, gz = sz * 2.2, gy = st.gy(gx, gz); st.put('metal', cylG(0.25, 0.18, 1.2, 8, 1), gx, gy + 1.1, gz); st.put('metal', cylG(0.4, 0.2, 0.3, 8, 1), gx, gy + 1.85, gz); st.colCirc(gx, gz, 0.4, gy + 1.9); H.flame(g, st, gx, gz, gy + 2.0, 1.3); tick.push(H.lantern(st, g, gx, gz, gy + 2.2, { base: 9, dist: 20, size: 0.001 })); }
  H.rubble(st, 2, -8, 9, 3.2); H.rubble(st, -12, 7, 8, 4); 
  const ty = gh + 0.5; st.put('stone', boxG(0.9, 0.6, 0.6, 1), 3.2, gh + 0.8, 0); st.colBox(3.2, 0, 0.45, 0.3, gh + 1.1);
  end(c, out, [3.2, 0, gh + 1.35], [['relic', -1, 2.6], ['ammoR', 9, -4], ['med', -9, -3.5]]);
}

// ------------------------------------------------------------------ Moonwell: a ring of runed stones around a glowing well
function well(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0, kit: K } = c, gh = y0, rt = K.runeTexture('#9fe8ff', 5);
  st.put('stone', cylG(2.6, 2.9, 0.3, 24, 1.5), 0, gh + 0.1, 0); st.put('stone', cylG(1.55, 1.7, 1.1, 18, 1.4), 0, gh + 0.7, 0); st.colCirc(0, 0, 1.75, gh + 1.25);
  st.put('glowCyan', new THREE.CircleGeometry(1.25, 18).rotateX(-Math.PI / 2), 0, gh + 1.16, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, lx = Math.cos(a) * 7.5, lz = Math.sin(a) * 7.5, h = 3.2 + R() * 1.6, gg = st.gy(lx, lz), ry = -a + Math.PI / 2;
    st.put(i % 3 ? 'stone' : 'moss', boxG(1.1, h, 0.6, 1.5), lx, gg + h / 2 - 0.1, lz, ry, (R() - 0.5) * 0.08, (R() - 0.5) * 0.1); st.colCirc(lx, lz, 0.75, gg + h);
    const [wx, wz] = st.W(lx - Math.cos(a) * 0.34, lz - Math.sin(a) * 0.34), p = K.plane(rt, 0.8, 1.6, wx, gg + h * 0.55, wz, Math.PI / 2 - st.phi - (a + Math.PI), g); p.material.emissive = new THREE.Color(0x335566); p.material.emissiveMap = rt; p.material.emissiveIntensity = 0.9;
  }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.1, r = 4.7 + (i % 2) * 0.6; st.put('stone', cylG(0.5, 0.5, 0.12, 6, 1), Math.cos(a) * r, st.gy(Math.cos(a) * r, Math.sin(a) * r) + 0.04, Math.sin(a) * r, R()); }
  const [wx0, wz0] = st.W(0, 0), bm = pillar(g, 0x7fe8ff, wx0, gh + 1.2, wz0, 0.9, 36, 0.12);
  const L = H.lantern(st, g, 0, 0, gh + 1.6, { glow: 'glowCyan', color: 0x66d8ff, base: 14, dist: 34, day: 0.25, size: 0.001 }); tick.push((t, n) => { L(t, n); bm.material.opacity = 0.07 + 0.09 * n + 0.02 * Math.sin(t * 2); });
  end(c, out, [1.9, 0, gh + 1.4], [['relic', 0, -3.4], ['med', 4, 4], ['ammoP', -4, 4.5]]);
}

export function buildMainRuins(kit, extras) {
  const out = makeOut(), B = { camp2, hamlet, graves, plane, colonnade, well, barracks, wtower, oldlab };
  for (const e of extras) { const f = B[e.kind]; if (f) f(kit, e, out); }
  buildMainRuins2(kit, extras, out);
  return out;
}
