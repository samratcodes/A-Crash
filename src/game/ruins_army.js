// The army's other marks on the island. Watchtowers: on the island today they are broken (a leg snapped, the cabin slumped, the stair
// fallen away: nobody can climb them); in the past, through the portal, the same towers stand whole, with a steep stair up to a roofed
// lookout and a searchlight. And Field Lab B: an empty research outpost the scientists walked out of and never came back to.
import * as THREE from 'three';
import { begin, end } from './ruins_common.js';
import { boxG, cylG, scorchGeo } from './kit.js';

// The spirit's condition is that every trace of the army goes: each of these can be burnt (story.js). What is solid in the standing
// version is remembered so it can stop being solid, and a burnt version (hidden until then) is built beside it.
function trackCols(st) { const cols = []; for (const k of ['colBox', 'colCirc', 'floor', 'ramp']) { const f = st[k]; st[k] = (...a) => { const o = f(...a); if (o) cols.push([k, o]); return o; }; } return cols; }
function burnable(kit, e, out, c, cols, kind, r, build) {
  const gB = new THREE.Group(); gB.name = e.id + '_burnt'; gB.visible = false; kit.group.add(gB);
  const sb = kit.Site(e.x, e.z, e.yaw, e.y);
  build(sb, (lx, lz, y, s) => kit.H.flame(gB, sb, lx, lz, y, s));
  sb.finish(gB);
  (out.army = out.army || []).push({ id: e.id, kind, name: e.name, x: e.x, z: e.z, y: c.st.gy(0, 0), r, g: c.g, burnt: gB, cols });
}

/** A lone watchtower. Local frame: the stair climbs along +x on the -x side. */
export function wtower(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R } = c, past = e.dim === 1, cols = past ? null : trackCols(c.st);
  const gg = st.gy(0, 0), H0 = 7.0, L = 1.45, P = 1.95;                       // platform height, leg half-spread, platform half-size
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]], snap = past ? -1 : 1 + ((R() * 3) | 0);      // never the stair-side front-left leg
  const wd = past ? 'wood' : 'woodDark';
  // legs
  legs.forEach(([sx, sz], i) => {
    const x = sx * L, z = sz * L;
    if (i === snap) {
      st.put(wd, boxG(0.26, 2.3, 0.26, 1), x, gg + 1.15, z, 0, sz * 0.05, -sx * 0.05);
      st.put('dark', boxG(0.3, 0.12, 0.3, 1), x, gg + 2.32, z, 0.4, 0.5, 0.3);                      // the splintered top
      st.put(wd, boxG(0.26, 4.6, 0.26, 1), x + sx * 2.6, gg + 0.22, z + sz * 1.1, sx * 0.4, Math.PI / 2 - 0.06, 0);   // the rest of it, in the grass
      st.colCirc(x, z, 0.22, gg + 2.3); st.colBox(x + sx * 2.6, z + sz * 1.1, 0.25, 2.3, gg + 0.45, -sx * 0.4);
    } else {
      st.put(wd, boxG(0.26, H0 + 0.3, 0.26, 1), x, gg + (H0 + 0.3) / 2 - 0.15, z, 0, sz * 0.025, -sx * 0.025);
      st.colCirc(x, z, 0.22, gg + H0);
    }
  });
  // cross braces on all four faces
  for (let k = 1; k < 4; k++) for (const s of [-1, 1]) {
    if (!past && R() < 0.45) continue;
    const hang = !past && R() < 0.25, a = (k % 2 ? 1 : -1) * 0.52 + (hang ? 0.7 : 0);
    st.put(wd, boxG(2 * L + 0.3, 0.1, 0.1, 1), 0, gg + k * 1.65 - (hang ? 0.5 : 0), s * L, 0, 0, a);
    if (!past && R() < 0.35) continue;
    st.put(wd, boxG(0.1, 0.1, 2 * L + 0.3, 1), s * L, gg + k * 1.65 + 0.4, 0, 0, a, 0);
  }
  if (past) {
    // ---- whole: platform, rails, roof, searchlight, and a steep stair you can climb
    const top = gg + H0 + 0.09;
    st.put('wood', boxG(2 * P, 0.18, 2 * P, 1), 0, gg + H0, 0); st.floor(0, 0, P, P, top);
    st.put(wd, boxG(2 * P, 1.0, 0.08, 1), 0, top + 0.5, P); st.put(wd, boxG(2 * P, 1.0, 0.08, 1), 0, top + 0.5, -P);
    st.put(wd, boxG(0.08, 1.0, 2 * P, 1), P, top + 0.5, 0);
    for (const s of [-1, 1]) st.put(wd, boxG(0.08, 1.0, P - 0.65, 1), -P, top + 0.5, s * (P + 0.65) / 2);
    for (const [sx, sz] of legs) st.put(wd, boxG(0.12, 2.1, 0.12, 1), sx * (P - 0.06), top + 1.05, sz * (P - 0.06));
    st.put('metal', boxG(2 * P + 0.5, 0.08, 2 * P + 0.5, 1), 0, top + 2.15, 0, 0, 0.04, 0);
    // the searchlight on the far rail
    st.put('metal', cylG(0.24, 0.3, 0.55, 12, 1), P - 0.35, top + 1.25, 0, 0, 0, Math.PI / 2); st.put('dark', boxG(0.12, 0.5, 0.12, 1), P - 0.35, top + 0.85, 0);
    st.put('glowGold', new THREE.CircleGeometry(0.21, 16).rotateY(Math.PI / 2), P - 0.07, top + 1.25, 0);
    tick.push(H.lantern(st, g, P + 0.1, 0, top + 1.25, { base: 9, dist: 26, color: 0xfff0c4, glow: 'glowGold', size: 0.05, day: 0.05 }));
    // stair: 28 treads from the grass to the platform edge
    const x0 = -P - 5.6, x1 = -P, n = 28, rise = top - gg, run = x1 - x0, len = Math.hypot(run, rise), ang = Math.atan2(rise, run);
    for (let k = 1; k <= n; k++) { const x = x0 + run * (k / n), y = gg + rise * (k / n); st.put('wood', boxG(0.26, 0.05, 1.05, 1), x - 0.08, y - 0.02, 0); }
    for (const s of [-1, 1]) { st.put(wd, boxG(len, 0.2, 0.07, 1), (x0 + x1) / 2, gg + rise / 2, s * 0.56, 0, 0, ang); st.put(wd, boxG(len, 0.05, 0.05, 1), (x0 + x1) / 2, gg + rise / 2 + 0.95, s * 0.6, 0, 0, ang); }
    for (const f of [0.35, 0.7]) { const x = x0 + run * f, y = rise * f; for (const s of [-1, 1]) st.put(wd, boxG(0.12, y, 0.12, 1), x, gg + y / 2, s * 0.56); }
    st.ramp(x0, x1, 0, 0.5, gg, top);
    // at its foot: sandbags and a crate of flares
    for (let k = 0; k < 5; k++) { const a = 0.6 + k * 0.32; st.put('canvas2', boxG(0.7, 0.28, 0.38, 1), Math.cos(a) * 3.6, gg + 0.14, Math.sin(a) * 3.6, -a); }
    H.crate(st, 2.9, -2.4, 0.7, 0.3, 'crate2');
  } else {
    // ---- broken: the platform sags toward the snapped leg, half the cabin is gone, the roof lies in the grass, the stair has fallen
    const [ssx, ssz] = legs[snap];
    st.put('woodDark', boxG(2 * P, 0.18, 2 * P, 1), 0, gg + H0 - 0.55, 0, 0, ssz * 0.2, -ssx * 0.2);
    const keep = [[0, P, 2 * P, 0.08], [P, 0, 0.08, 2 * P], [0, -P, 2 * P, 0.08], [-P, 0, 0.08, 2 * P]].filter(() => R() < 0.5);
    for (const [x, z, w, d] of keep) { const drop = (x * ssx + z * ssz) > 0 ? 0.9 : 0.1; st.put('woodDark', boxG(w * (0.5 + R() * 0.5), 0.9, d, 1), x, gg + H0 - 0.1 - drop, z, 0, ssz * 0.2, -ssx * 0.2); }
    for (const [sx, sz] of legs) { if ((sx === ssx && sz === ssz) || R() < 0.4) continue; st.put('woodDark', boxG(0.12, 1.9, 0.12, 1), sx * (P - 0.06), gg + H0 + 0.85, sz * (P - 0.06), 0, (R() - 0.5) * 0.3, (R() - 0.5) * 0.3); }
    // the roof sheet, fallen and leaning against the snapped corner
    { const x = ssx * 3.2, z = ssz * 2.2; st.put('rustD', boxG(3.6, 0.08, 3.1, 1), x, gg + 1.0, z, 0.5 * ssx, 0.55 * ssz, -0.5 * ssx); st.colBox(x, z, 1.6, 1.4, gg + 1.6, -0.5 * ssx); }
    // the stair: a stub of six treads at the foot, the rest in a heap
    for (let k = 1; k <= 6; k++) st.put('rust', boxG(0.26, 0.05, 1.0, 1), -P - 5.6 + k * 0.2, gg + k * 0.25, 0, 0, 0, (R() - 0.5) * 0.2);
    for (const s of [-1, 1]) st.put('rust', boxG(1.9, 0.18, 0.07, 1), -P - 5.6 + 0.62, gg + 0.78, s * 0.54, 0, 0, Math.atan2(1.5, 1.2) * 0.98);      // the stringers of the stub, snapped off
    for (let k = 0; k < 6; k++) st.put('rust', boxG(1.6 + R(), 0.12, 0.08, 1), -P - 3.6 + R() * 2.4, gg + 0.1 + R() * 0.25, (R() - 0.5) * 2.2, R() * 3, 0, (R() - 0.5) * 0.4);
    st.colBox(-P - 2.8, 0, 1.4, 1.0, gg + 0.45);
    H.sign(st, g, 3.4, 2.8, [['DANGER', 64], ['Structure unsafe', 36], ['DO NOT CLIMB', 40]], 0.4, 1.4, 0.75, 1.1, '#6a1d15', '#f4e8d2', '#b04a3a');
    // what came down with it, on the side away from the roof: the searchlight on its back, its glass gone; the sandbags of its rail, split;
    // a coil of wire; and the earth trodden bare round the legs
    { const fx = -ssx * 3.0, fz = -ssz * 3.2, fg = st.gy(fx, fz); st.put('metal', cylG(0.3, 0.24, 0.55, 12, 1), fx, fg + 0.3, fz, 0.7, 0.3, Math.PI / 2 - 0.25); st.put('black', new THREE.CircleGeometry(0.25, 14), fx + 0.25, fg + 0.37, fz - 0.17, 0.7 + Math.PI / 2, 0.25, 0);
      st.put('dark', boxG(0.5, 0.1, 0.5, 1), fx - 0.55, fg + 0.05, fz + 0.4, 0.4); st.put('glass', boxG(0.2, 0.012, 0.14, 1), fx + 0.7, fg + 0.02, fz - 0.3, 1.1); st.colCirc(fx, fz, 0.35, fg + 0.6);
      for (let k = 0; k < 4; k++) st.put('canvas2', boxG(0.7, 0.22 - k * 0.02, 0.38, 1), fx - 1.1 + k * 0.72, st.gy(fx - 1.1 + k * 0.72, fz - 1.1) + 0.1, fz - 1.1 + (R() - 0.5) * 0.3, (R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.25);
      const wx = -ssx * 0.6, wz = -ssz * 3.9, wg = st.gy(wx, wz); for (let k = 0; k < 7; k++) st.put('metal', new THREE.TorusGeometry(0.42, 0.014, 4, 22), wx + k * 0.16 - 0.48, wg + 0.4, wz, Math.PI / 2, (R() - 0.5) * 0.3, 0);
      H.dirt(st, 0, 0, 3.3, 5 + (R() * 7 | 0)); }
  }
  if (!past) burnable(kit, e, out, c, cols, 'wtower', 6, (sb, fire) => {
    const g2 = sb.gy(0, 0);
    for (const [sx, sz] of legs) sb.put('dark', boxG(0.26, 0.7 + R() * 1.1, 0.26, 1), sx * L, g2 + 0.5, sz * L, 0, (R() - 0.5) * 0.3, (R() - 0.5) * 0.3);            // four charred stumps
    for (let k = 0; k < 7; k++) { const a = R() * 6.28, d = R() * 3.4; sb.put('dark', boxG(1.4 + R() * 2.2, 0.16, 0.16, 1), Math.cos(a) * d, sb.gy(Math.cos(a) * d, Math.sin(a) * d) + 0.1 + R() * 0.25, Math.sin(a) * d, R() * 3, 0, (R() - 0.5) * 0.5); }
    sb.put('scorch', scorchGeo(5.5, 3 + (R() * 9 | 0)), 0, g2 + 0.08, 0);
    fire(0.4, 0.3, g2 + 0.3, 1.5); fire(-1.1, -0.8, g2 + 0.2, 1.0); fire(1.3, -0.4, g2 + 0.25, 0.9);
  });
  end(c, out, null, R() < 0.6 ? [['ammoR', 2.6, 2.4]] : [['bandage', 2.6, 2.4]]);
}

/** Field Lab B: one storey of concrete, door toward the temple (+x), stripped and silent inside. */
export function oldlab(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R } = c, K = kit, cols = trackCols(c.st);
  const g0 = st.gy(0, 0), hW = 3.4, th = 0.3;
  // a wall along an axis with openings [from, to, sill, top]
  const wall = (axis, a0, a1, at, gaps = []) => {
    const segs = []; let cur = a0; for (const [f, t, s, tp] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (f > cur) segs.push([cur, f, 0, hW]); if (s > 0) segs.push([f, t, 0, s]); if (tp < hW) segs.push([f, t, tp, hW]); cur = t; } if (cur < a1) segs.push([cur, a1, 0, hW]);
    for (const [p0, p1, y0, y1] of segs) { const m = (p0 + p1) / 2, Lw = p1 - p0, hh = y1 - y0; if (Lw < 0.02 || hh < 0.02) continue;
      if (axis === 'x') { st.put('concrete', boxG(Lw, hh, th, 1.4), m, g0 + y0 + hh / 2, at); st.colBox(m, at, Lw / 2, th / 2, g0 + y1, 0, g0 + y0 - 0.2); }
      else { st.put('concrete', boxG(th, hh, Lw, 1.4), at, g0 + y0 + hh / 2, m); st.colBox(at, m, th / 2, Lw / 2, g0 + y1, 0, g0 + y0 - 0.2); } }
  };
  const win = (m) => [m - 0.7, m + 0.7, 1.0, 2.3];
  wall('x', -7, 7, -4.5, [win(-4), win(0), win(4)]); wall('x', -7, 7, 4.5, [win(-4), win(0.2), win(4)]);
  wall('z', -4.35, 4.35, -7, [win(0)]); wall('z', -4.35, 4.35, 7, [[-0.85, 0.85, 0, 2.3]]);
  st.put('concreteD', boxG(13.7, 0.35, 8.7, 1.6), 0, g0 - 0.12, 0);                                       // floor
  // every opening framed in steel; two windows boarded up from outside, one barred
  { const F = (axis, at, [b0, b1, sl, tp], o = {}) => H.frame(st, axis, at, b0, b1, g0, sl, tp, th, { R, ...o });
    F('x', -4.5, win(-4), { boards: 1, out: -1, glass: 0 }); F('x', -4.5, win(0)); F('x', -4.5, win(4), { bars: 1, out: -1 });
    F('x', 4.5, win(-4)); F('x', 4.5, win(0.2), { boards: 1, out: 1, glass: 0 }); F('x', 4.5, win(4)); F('z', -7, win(0)); F('z', 7, [-0.85, 0.85, 0, 2.3]); }
  // the footing it stands on, a hand proud of the walls all round
  for (const [x, z, w, d] of [[0, -4.5, 14.5, 0.46], [0, 4.5, 14.5, 0.46], [-7, 0, 0.46, 9.2], [7, -2.75, 0.46, 3.7], [7, 2.75, 0.46, 3.7]]) st.put('concreteD', boxG(w, 0.24, d, 1.4), x, g0 + 0.04, z);
  // the door: a steel leaf hanging open, a worn step, a dead lamp over it, the fuse cabinet beside it
  H.doorLeaf(st, 7.16, -0.82, g0 + 0.05, 1.6, 2.2, Math.PI / 2, -2.5, 'rust');      // (wide open, back against the wall: nothing stands across the doorway)
  st.put('concreteD', boxG(1.1, 0.12, 2.2, 1.2), 7.75, g0 + 0.0, 0); H.wallLamp(st, 7.16, 0, g0 + 2.75, 0);
  st.put('paint', boxG(0.16, 0.7, 0.5, 1), 7.24, g0 + 1.45, 1.7); st.put('metal', boxG(0.02, 0.5, 0.34, 1), 7.33, g0 + 1.45, 1.7); st.put('black', cylG(0.02, 0.02, 1.2, 5, 1), 7.2, g0 + 2.4, 1.7);
  st.put('black', boxG(0.035, 0.035, 5.9, 1), 7.2, g0 + 3.0, -1.2);                                           // conduit along the wall head, to the generator's corner
  { const gg = st.gy(8.6, -4.0); for (const [x, z, a2, L] of [[7.6, -4.25, 0.5, 1.1], [8.45, -4.45, 0.05, 1.0], [9.2, -4.3, -0.4, 0.9]]) st.put('black', boxG(L, 0.045, 0.045, 1), x, gg + 0.04, z, a2); }      // and its cable, in the grass
  // rain pipes at two corners
  H.downpipe(st, -6.78, 4.72, g0 + 0.1, g0 + hW + 0.2); H.downpipe(st, 6.78, -4.72, g0 + 0.1, g0 + hW + 0.2);
  // the roof: one bay has fallen in
  st.put('concrete', boxG(8.6, 0.25, 9.4, 1.6), -2.7, g0 + hW + 0.12, 0); st.put('concrete', boxG(3.4, 0.25, 9.4, 1.6), 5.6, g0 + hW + 0.12, 0);
  st.put('concreteD', boxG(2.2, 0.22, 3.4, 1.4), 2.8, g0 + 0.7, -1.4, 0.3, 0.5, 0.2); st.colBox(2.8, -1.4, 1.0, 1.5, g0 + 1.2, -0.3);
  st.put('concreteD', boxG(1.6, 0.2, 2.2, 1.4), 2.6, g0 + 0.3, 2.0, -0.5, -0.2, 0.15);
  // on the roof: a kerb round the edges that still stand, two vents, the condenser, the stump the mast snapped off
  { const ry = g0 + hW + 0.245; H.kerb(st, -6.98, 1.5, -4.58, 4.58, ry, ['nx', 'nz', 'pz']); H.kerb(st, 4.0, 7.18, -4.58, 4.58, ry, ['px', 'nz', 'pz']);
    H.vent(st, -5.2, 2.4, ry); H.vent(st, -1.2, -2.8, ry, 0.7); H.unit(st, -3.6, -1.6, ry, 1.3, 0.75, 0.8, 0.3);
    st.put('rust', cylG(0.07, 0.08, 0.7, 6, 1), 5.6, ry + 0.35, 2.6, 0, 0.12, 0); st.put('metal', boxG(0.5, 0.04, 0.5, 1), 5.6, ry + 0.02, 2.6, 0.3); st.put('metal', new THREE.SphereGeometry(0.5, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.34), 5.2, ry + 0.2, -2.4, 0.4, 2.4, 0.5);
    for (let k = 0; k < 5; k++) { const x = -6.2 + R() * 7, z = -3.6 + R() * 7.2, s2 = 0.18 + R() * 0.25; st.put('concreteD', boxG(s2 * 1.5, s2 * 0.5, s2, 1), x, ry + s2 * 0.2, z, R() * 3, (R() - 0.5) * 0.5, 0); } }
  // benches down both long walls, glass everywhere
  const bench = (x, z, w, ry) => { st.put('paint', boxG(w, 0.06, 0.8, 1), x, g0 + 0.92, z, ry); for (const ox of [-w / 2 + 0.1, w / 2 - 0.1]) for (const oz of [-0.32, 0.32]) st.put('metal', boxG(0.06, 0.9, 0.06, 1), x + ox, g0 + 0.45, z + oz, ry); st.colBox(x, z, w / 2, 0.4, g0 + 0.98, ry); return g0 + 0.95; };
  const bY = bench(-3.5, -3.8, 5.0, 0); bench(-3.5, 3.8, 5.0, 0); bench(4.2, -3.8, 3.4, 0);
  for (let k = 0; k < 26; k++) { const x = -6.4 + R() * 12.5, z = -4 + R() * 8, onB = Math.abs(z) > 3.4 && x < 0; st.put('glass', boxG(0.06 + R() * 0.14, 0.01, 0.05 + R() * 0.1, 1), x, (onB ? bY : g0 + 0.07) + 0.005, z, R() * 3); }
  for (const [x, z] of [[-5.8, -3.7], [-4.4, -3.9], [-2.6, -3.6], [-1.4, 3.7]]) st.put('glass', cylG(0.07, 0.07, 0.3, 8, 1), x, bY + 0.15, z);
  st.put('glass', cylG(0.07, 0.07, 0.3, 8, 1), -3.0, bY + 0.07, 3.8, 0, 0, Math.PI / 2);
  // the first window: a ring on a stand, dead cables to a dead console
  { const x = -0.8, z = 0; st.put('metal', boxG(1.6, 0.3, 0.9, 1), x, g0 + 0.15, z); st.put('rust', new THREE.TorusGeometry(1.1, 0.09, 8, 30), x, g0 + 1.45, z, Math.PI / 2); st.colBox(x, z, 0.8, 0.45, g0 + 2.6);
    for (let k = 0; k < 4; k++) st.put('black', boxG(4.4 + k * 0.2, 0.05, 0.05, 1), x + 2.6, g0 + 0.09, z + 0.5 + (k - 1.5) * 0.12, -0.12 + (k - 1.5) * 0.05);
    st.put('metal', boxG(0.7, 1.1, 1.3, 1), 4.6, g0 + 0.55, 1.4, 0.2); st.put('black', boxG(0.02, 0.45, 0.9, 1), 4.25, g0 + 0.85, 1.4 - 0.07, 0.2); st.colBox(4.6, 1.4, 0.4, 0.7, g0 + 1.1, -0.2); }
  // a filing cabinet on its back, files across the floor
  st.put('metal', boxG(1.3, 0.5, 0.55, 1), -5.6, g0 + 0.25, 1.6, 0.4); st.colBox(-5.6, 1.6, 0.65, 0.3, g0 + 0.5, -0.4);
  for (let k = 0; k < 14; k++) st.put('canvas', boxG(0.3, 0.008, 0.22, 1), -6.2 + R() * 5, g0 + 0.075, -0.5 + R() * 3.4, R() * 3);
  // the blackboard nobody wiped
  { const tex = K.signTexture([['FIELD LAB B', 46], ['window 41: held 9.2 s', 30], ['far side: RAIN. 18 C.', 30], ['ring Ø 2.2 m -> 9 m?', 30]], '#1d2b22', '#e9efe2', '#5b4a32');
    const [x, z] = st.W(-6.82, 0); K.plane(tex, 2.6, 1.3, x, g0 + 1.7, z, Math.PI / 2 - st.phi - 0, g); }
  const lt = H.lantern(st, g, 0.4, -2.2, g0 + 3.0, { base: 3, dist: 10, color: 0xbfd8ff, day: 0.1, size: 0.04 }); tick.push((t, n) => lt(t, Math.random() < 0.08 ? 0 : n * 0.6));
  // outside: a dead generator, the radio mast lying where it fell, the sign by the door
  st.put('rust', boxG(1.8, 1.1, 1.0, 1), 9.5, st.gy(9.5, -4.5) + 0.55, -4.5, 0.3); st.put('metal', cylG(0.3, 0.3, 1.2, 10, 1), 9.5, st.gy(9.5, -4.5) + 1.25, -4.5, 0.3, 0, Math.PI / 2); st.colBox(9.5, -4.5, 0.95, 0.55, st.gy(9.5, -4.5) + 1.6, -0.3);
  { const mx = -12, mz = 6, gh = st.gy(mx, mz), dx = Math.cos(0.7), dz = -Math.sin(0.7); st.put('metal', boxG(11, 0.12, 0.12, 1), mx, gh + 0.12, mz, 0.7); for (let k = 0; k < 6; k++) { const t = -3.5 + k * 1.4; st.put('metal', boxG(0.06, 0.06, 0.9, 1), mx + dx * t, gh + 0.14, mz + dz * t, 0.7); } }
  // the ground it stands in: earth trodden bare at the door, what has fallen off the walls lying under them, drums and a pallet by the back
  H.dirt(st, 9.6, 0.4, 3.6, 4); H.dirt(st, -1, -6.4, 2.6, 6);
  for (let k = 0; k < 14; k++) { const side = k % 2 ? -1 : 1, x = -6.5 + R() * 13, z = side * (4.95 + R() * 0.9), s2 = 0.2 + R() * 0.4; st.put('concreteD', boxG(s2 * 1.4, s2 * 0.6, s2, 1), x, st.gy(x, z) + s2 * 0.25, z, R() * 3, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6); }
  for (const [x, z] of [[-8.3, -2.2], [-8.9, -1.5]]) H.barrel(st, x, z, 'rust'); st.put('rust', cylG(0.38, 0.38, 0.95, 12, 1), -8.4, st.gy(-8.4, 0.2) + 0.38, 0.2, 0.4, 0, Math.PI / 2);
  { const gg = st.gy(-8.6, 3); for (let k = 0; k < 5; k++) st.put('woodDark', boxG(1.2, 0.03, 0.12, 1), -8.6, gg + 0.14, 2.5 + k * 0.25); for (const k of [-0.5, 0, 0.5]) st.put('woodDark', boxG(0.1, 0.1, 1.15, 1), -8.6 + k, gg + 0.07, 3); st.put('crate', boxG(0.8, 0.5, 0.7, 1), -8.6, gg + 0.41, 3, 0.2); }
  H.sign(st, g, 8.6, 2.6, [['SITE 7 · FIELD LAB B', 52], ['Temporal Studies Group', 34], ['AUTHORISED ENTRY ONLY', 32]], 0, 2.1, 1.0, 1.3, '#2c3324', '#e7e2c8', '#a3a080');
  for (const [x, z] of [[8.2, -2.6], [8.6, -3.4]]) H.barrel(st, x, z, 'rust');
  burnable(kit, e, out, c, cols, 'oldlab', 11, (sb, fire) => {
    const g2 = sb.gy(0, 0);
    // what is left: the wall footings, blackened and cracked, the roof slab in pieces inside them
    for (let k = 0; k < 14; k++) { const along = k < 10, t = along ? -6.4 + (k % 5) * 3.2 : -2.2 + (k - 10) % 2 * 4.4, sd = along ? (k < 5 ? -1 : 1) * hW : (k < 12 ? -7 : 7), h = 0.35 + R() * 1.1, len = 1.6 + R() * 1.4;
      sb.put('concreteD', boxG(along ? len : th, h, along ? th : len, 1), along ? t : sd, g2 + h / 2, along ? sd : t, 0, (R() - 0.5) * 0.08, (R() - 0.5) * 0.08); }
    for (let k = 0; k < 6; k++) sb.put('concreteD', boxG(1.6 + R() * 1.8, 0.2, 1.2 + R() * 1.4, 1), -5 + R() * 10, g2 + 0.2 + R() * 0.5, -2.2 + R() * 4.4, R() * 3, (R() - 0.5) * 0.7, (R() - 0.5) * 0.7);
    for (let k = 0; k < 6; k++) sb.put('dark', boxG(2 + R() * 3, 0.14, 0.14, 1), -5 + R() * 10, g2 + 0.3 + R() * 0.6, -2.5 + R() * 5, R() * 3, 0, (R() - 0.5) * 0.6);
    sb.put('scorch', scorchGeo(11, 5), 0, g2 + 0.09, 0);
    fire(-3, 0.6, g2 + 0.4, 2.0); fire(2.4, -1, g2 + 0.3, 1.6); fire(5.2, 1.2, g2 + 0.3, 1.1); fire(-5.6, -1.4, g2 + 0.25, 1.0);
  });
  end(c, out, [-3.0, -3.7, bY + 0.05], [['med', 5.0, 3.0], ['ammoR', -5.8, -2.0]]);
}
