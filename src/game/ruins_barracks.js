// The old military barracks: where the survivor shelters on his first night, finds the jeep key, the research record book, the map
// and the compass, and which he later burns to keep his word to the temple spirit.
// Local frame: +x points at the gate (toward the temple), z across. Two Site layers: `st` (ground floors, fence, wrecks: always there)
// and `su` (upper floors and roofs: hidden when the barracks is destroyed), plus a hidden `burnt` group shown after the fire.
import * as THREE from 'three';
import { begin, end } from './ruins_common.js';
import { boxG, cylG, scorchGeo } from './kit.js';

export function barracks(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R } = c, K = kit;
  const gU = new THREE.Group(); gU.name = e.id + '_upper'; g.add(gU);
  const gB = new THREE.Group(); gB.name = e.id + '_burnt'; gB.visible = false; g.add(gB);
  const su = K.Site(e.x, e.z, e.yaw, e.y), sb = K.Site(e.x, e.z, e.yaw, e.y);
  // everything solid in the upper layer is remembered, so it can stop being solid when the fire has taken it (story.js applyRazed)
  const suCols = [];
  for (const k of ['colBox', 'colCirc', 'floor', 'ramp']) { const f = su[k]; su[k] = (...a) => { const o = f(...a); if (o) suCols.push([k, o]); return o; }; }
  const gy = (x, z) => st.gy(x, z), G0 = gy(0, 0);
  const slot = (name, lx, lz, y, extra) => { const [x, z] = st.W(lx, lz); out.slots[name] = { x, y, z, yaw: e.yaw, lx, lz, ...(extra || {}) }; };
  // a picture on a wall: n = the wall's inward normal in the local frame (radians, atan2(nz, nx))
  const picture = (tex, lx, lz, y, w, h, n, par = g) => { const [x, z] = st.W(lx + Math.cos(n) * 0.02, lz + Math.sin(n) * 0.02); return K.plane(tex, w, h, x, y, z, Math.PI / 2 - st.phi - n, par); };
  const poster = (lines, lx, lz, y, w, h, n, bg, fg, border, par) => picture(K.signTexture(lines, bg, fg, border), lx, lz, y, w, h, n, par);

  // ---- walls with door / window openings (axis-aligned in the local frame)
  // gaps: [from, to, sill, top]  (sill 0 = a doorway). A wall along x at z, or along z at x.
  function wall(S, axis, a0, a1, at, yb, h, th, mat, gaps = [], col = true) {
    const cut = [...gaps].sort((p, q) => p[0] - q[0]); let p = a0;
    const piece = (b0, b1, y0, y1) => { if (b1 - b0 < 0.02 || y1 - y0 < 0.02) return; const m = (b0 + b1) / 2, L = b1 - b0, hh = y1 - y0;
      if (axis === 'x') { S.put(mat, boxG(L, hh, th, 1.4), m, y0 + hh / 2, at); if (col) S.colBox(m, at, L / 2, th / 2, y1, 0, y0 - 0.2); }
      else { S.put(mat, boxG(th, hh, L, 1.4), at, y0 + hh / 2, m); if (col) S.colBox(at, m, th / 2, L / 2, y1, 0, y0 - 0.2); } };
    // every opening is finished as a builder would have left it: a steel frame, a concrete sill under a window, what is left of the glass
    const pb = (key, la, lh, lt, a, y) => (axis === 'x' ? S.put(key, boxG(la, lh, lt, 1), a, y, at) : S.put(key, boxG(lt, lh, la, 1), at, y, a));
    const trim = (b0, b1, sill, top) => { const L = b1 - b0, hh = top - sill, mid = (b0 + b1) / 2, D = th + 0.09, y0 = yb + sill;
      pb('rust', 0.07, hh, D, b0 + 0.035, y0 + hh / 2); pb('rust', 0.07, hh, D, b1 - 0.035, y0 + hh / 2); pb('rust', L, 0.07, D, mid, yb + top - 0.035);
      if (sill > 0) { pb('rust', L, 0.06, D, mid, y0 + 0.03); pb('rust', 0.045, hh, 0.05, mid, y0 + hh / 2); pb('rust', L, 0.045, 0.05, mid, y0 + hh * 0.62); pb('concreteD', L + 0.26, 0.09, th + 0.28, mid, y0 - 0.045);
        if (R() < 0.6) pb('glass', L * 0.44, hh * 0.3, 0.014, b0 + 0.07 + L * 0.22, y0 + 0.06 + hh * 0.15); if (R() < 0.35) pb('glass', L * 0.3, hh * 0.22, 0.014, b1 - 0.07 - L * 0.15, yb + top - 0.07 - hh * 0.11); } };
    for (const [b0, b1, sill, top] of cut) { piece(p, b0, yb, yb + h); if (sill > 0) piece(b0, b1, yb, yb + sill); piece(b0, b1, yb + top, yb + h); trim(b0, b1, sill, top); p = b1; }
    piece(p, a1, yb, yb + h);
  }
  // a rectangular block: x0..x1, z0..z1. gaps per side: { px: [...], nx: [...], pz: [...], nz: [...] }
  function block(S, x0, x1, z0, z1, yb, h, mat, gaps = {}, th = 0.3) {
    wall(S, 'x', x0, x1, z0, yb, h, th, mat, gaps.nz || []); wall(S, 'x', x0, x1, z1, yb, h, th, mat, gaps.pz || []);
    wall(S, 'z', z0 + th / 2, z1 - th / 2, x0, yb, h, th, mat, gaps.nx || []); wall(S, 'z', z0 + th / 2, z1 - th / 2, x1, yb, h, th, mat, gaps.px || []);
  }
  const slab = (S, x0, x1, z0, z1, y, t = 0.25, mat = 'concrete') => S.put(mat, boxG(x1 - x0, t, z1 - z0, 1.6), (x0 + x1) / 2, y - t / 2, (z0 + z1) / 2);
  const win = (a, w = 1.3) => [a - w / 2, a + w / 2, 1.0, 2.15];
  const door = (a, w = 1.4, top = 2.25) => [a - w / 2, a + w / 2, 0, top];
  function desk(S, lx, lz, w, d, y0, mat = 'woodDark', ry = 0) {
    S.put(mat, boxG(w, 0.06, d, 1), lx, y0 + 0.76, lz, ry);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const ox = sx * (w / 2 - 0.06), oz = sz * (d / 2 - 0.06), c2 = Math.cos(ry), s2 = Math.sin(ry); S.put(mat, boxG(0.06, 0.74, 0.06, 1), lx + ox * c2 + oz * s2, y0 + 0.37, lz - ox * s2 + oz * c2); }
    S.colBox(lx, lz, w / 2, d / 2, y0 + 0.8, ry, y0 - 0.1); return y0 + 0.8;
  }
  function bunk(S, lx, lz, y0, ry = 0) {      // a double-decker: steel frame, two thin mattresses, a ladder
    const c2 = Math.cos(ry), s2 = Math.sin(ry), P = (ox, oz) => [lx + ox * c2 + oz * s2, lz - ox * s2 + oz * c2];
    for (const [ox, oz] of [[-0.95, -0.42], [0.95, -0.42], [-0.95, 0.42], [0.95, 0.42]]) { const [px, pz] = P(ox, oz); S.put('metal', boxG(0.05, 2.0, 0.05, 1), px, y0 + 1.0, pz, ry); }
    for (const y of [0.42, 1.55]) { S.put('metal', boxG(1.95, 0.05, 0.9, 1), lx, y0 + y, lz, ry); S.put(R() < 0.5 ? 'cloth' : 'canvas2', boxG(1.85, 0.12, 0.8, 1), lx, y0 + y + 0.09, lz, ry); }
    S.put('cloth2' in K.mats ? 'cloth2' : 'cloth', boxG(0.45, 0.1, 0.32, 1), ...(() => { const [px, pz] = P(-0.65, 0); return [px, y0 + 0.62, pz]; })(), ry);    // pillow
    S.colBox(lx, lz, 0.98, 0.45, y0 + 2.0, ry, y0 - 0.1);
  }

  // ------------------------------------------------------------------ the fence: steel posts, three strands of barbed wire, a few
  // sections knocked flat, and the gate torn off its hinges
  {
    const X = 26, Z = 22, sp = 3, gate = [-4.6, 4.6];
    const run = (ax, az, bx, bz, skipGate) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / sp), al = Math.atan2(bz - az, bx - ax);
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (skipGate && z > gate[0] + 0.5 && z < gate[1] - 0.5) continue;
        const down = R() < 0.12, lean = down ? 1.2 : (R() - 0.5) * 0.12, gg = gy(x, z);
        st.put('rust', cylG(0.05, 0.06, 2.5, 6, 1), x, gg + 1.2 - (down ? 0.9 : 0), z, al, 0, lean);
        if (!down) st.colCirc(x, z, 0.12, gg + 2.5);
        if (i < n) {
          const t2 = (i + 0.5) / n, mx = ax + (bx - ax) * t2, mz = az + (bz - az) * t2; if (skipGate && mz > gate[0] - 1 && mz < gate[1] + 1) continue;
          const broken = R() < 0.16; const g2 = gy(mx, mz);
          for (const y of [0.6, 1.3, 2.0]) { if (broken && R() < 0.75) continue; st.put('metal', boxG(sp, 0.025, 0.025, 1), mx, g2 + (broken ? y * 0.25 : y), mz, -al, 0, broken ? (R() - 0.5) * 0.4 : 0); }
          if (!broken) st.colBox(mx, mz, sp / 2, 0.08, g2 + 2.2, al);
        }
      }
    };
    run(-X, -Z, X, -Z); run(-X, Z, X, Z); run(-X, -Z, -X, Z); run(X, -Z, X, Z, true);
    // the gate: one leaf flat in the grass, the other hanging off one hinge
    { const gg = gy(X + 2.5, -2); st.put('rust', boxG(4.2, 0.08, 1.9, 1), X + 2.6, gg + 0.06, -2.2, 0.35); for (let k = 0; k < 6; k++) st.put('metal', boxG(0.04, 0.05, 1.9, 1), X + 0.9 + k * 0.7, gg + 0.12, -2.2 + (k - 3) * 0.24, 0.35);
      const g3 = gy(X, gate[1]); st.put('rust', boxG(0.08, 1.9, 3.8, 1), X + 0.6, g3 + 1.0, gate[1] - 1.7, 0.6, 0, 0.12); }
    H.sign(st, g, X + 3, gate[1] + 1.6, [['RESTRICTED AREA', 64], ['MILITARY RESEARCH SITE 7', 38], ['Use of deadly force authorised', 30]], Math.PI, 2.2, 1.0, 1.4, '#2c3324', '#e7e2c8', '#a3a080');
  }

  // ------------------------------------------------------------------ the watchtower by the gate, and the one who never came down
  {
    const tx = 20.5, tz = 13, gg = gy(tx, tz), H0 = 6.4;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { st.put('woodDark', boxG(0.24, H0 + 0.2, 0.24, 1), tx + sx * 1.35, gg + (H0 + 0.2) / 2 - 0.1, tz + sz * 1.35, 0, sz * 0.03, -sx * 0.03); st.colCirc(tx + sx * 1.35, tz + sz * 1.35, 0.2, gg + H0); }
    for (let k = 1; k < 4; k++) for (const sz of [-1, 1]) st.put('woodDark', boxG(2.9, 0.1, 0.1, 1), tx, gg + k * 1.6, tz + sz * 1.35, 0, 0, (k % 2 ? 1 : -1) * 0.5);
    st.put('wood', boxG(3.4, 0.16, 3.4, 1), tx, gg + H0, tz);
    for (const [sx, sz, w, d] of [[0, -1.65, 3.4, 0.08], [0, 1.65, 3.4, 0.08], [-1.65, 0, 0.08, 3.4], [1.65, 0, 0.08, 3.4]]) { st.put('woodDark', boxG(w, 0.9, d, 1), tx + sx, gg + H0 + 0.5, tz + sz); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) st.put('woodDark', boxG(0.12, 1.9, 0.12, 1), tx + sx * 1.6, gg + H0 + 1.05, tz + sz * 1.6);
    st.put('rust', boxG(4.0, 0.08, 4.0, 1), tx, gg + H0 + 2.05, tz, 0, 0.05, 0.04);
    for (let k = 0; k < 9; k++) st.put('woodDark', boxG(0.5, 0.06, 0.1, 1), tx - 1.9, gg + 0.4 + k * 0.7, tz, 0, 0, 0.2);    // the ladder: rungs on the west leg
    // the skeleton: sitting against the rail, skull tipped forward, a rifle across what is left of the lap
    const bx = tx + 0.9, bz = tz - 0.3, by = gg + H0 + 0.1;
    st.put('bone', new THREE.SphereGeometry(0.12, 10, 8), bx - 0.18, by + 0.98, bz, 0, 0.5, 0);
    st.put('dark', boxG(0.05, 0.05, 0.05, 1), bx - 0.27, by + 0.99, bz + 0.04); st.put('dark', boxG(0.05, 0.05, 0.05, 1), bx - 0.27, by + 0.99, bz - 0.04);
    st.put('bone', boxG(0.06, 0.42, 0.06, 1), bx - 0.06, by + 0.62, bz, 0, 0, 0.35);
    for (let k = 0; k < 5; k++) st.put('bone', new THREE.TorusGeometry(0.13 - k * 0.008, 0.012, 4, 10, Math.PI * 1.4), bx - 0.12, by + 0.78 - k * 0.07, bz, Math.PI / 2, 0, 0.35);
    st.put('bone', boxG(0.3, 0.08, 0.2, 1), bx, by + 0.22, bz);
    for (const s of [-1, 1]) { st.put('bone', boxG(0.4, 0.05, 0.05, 1), bx - 0.25, by + 0.14, bz + s * 0.11, 0, 0, 0.05); st.put('bone', boxG(0.05, 0.38, 0.05, 1), bx - 0.47, by - 0.02, bz + s * 0.11, 0, 0, 0.3); st.put('bone', boxG(0.04, 0.32, 0.04, 1), bx - 0.1, by + 0.5, bz + s * 0.18, 0, 0, -0.6); }
    st.put('canvas2', boxG(0.34, 0.3, 0.34, 1), bx - 0.1, by + 0.62, bz, 0, 0, 0.35);     // a rag of uniform
    st.put('dark', boxG(0.9, 0.06, 0.06, 1), bx - 0.25, by + 0.36, bz, 0.4);           // the rifle
    slot('barracks_tower', tx, tz, gg + H0 + 1.2);
  }

  // ------------------------------------------------------------------ outside the gate: two blasted trucks and a burnt-out jeep
  function wreck(lx, lz, ang, big) {
    const gg = gy(lx, lz), c2 = Math.cos(ang), s2 = Math.sin(ang), P = (ox, oz) => [lx + ox * c2 - oz * s2, lz + ox * s2 + oz * c2], L = big ? 6.4 : 3.6, W = big ? 2.4 : 1.8;
    const at = (key, geo, ox, y, oz, rx = 0, rz = 0) => { const [px, pz] = P(ox, oz); st.put(key, geo, px, gg + y, pz, -ang, rx, rz); };
    at('dark', boxG(L, 0.5, W, 1), 0, 0.75, 0, 0, 0.03);                                       // chassis
    at('rust', boxG(big ? 1.9 : 1.3, big ? 1.6 : 0.6, W * 0.96, 1), L / 2 - (big ? 1.0 : 1.2), big ? 1.75 : 1.25, 0);    // cab / bonnet
    if (big) { at('dark', boxG(L - 2.2, 0.08, W, 1), -1.0, 1.05, 0); for (const k of [-2.6, -1.3, 0]) at('rust', new THREE.TorusGeometry(1.1, 0.04, 4, 10, Math.PI), k, 1.1, 0, 0, 0); at('canvas2', boxG(1.6, 0.04, W, 1), -2.2, 2.05, 0, 0, 0.3); }
    else { at('rust', boxG(1.4, 0.5, W * 0.9, 1), -0.6, 1.25, 0); at('metal', boxG(0.06, 0.8, W * 0.9, 1), 0.35, 1.7, 0, 0, -0.3); }
    for (const [ox, oz] of [[L / 2 - 1.0, W / 2], [L / 2 - 1.0, -W / 2], [-L / 2 + 1.0, W / 2], [-L / 2 + 1.0, -W / 2]]) at('dark', cylG(0.5, 0.5, 0.36, 10, 1), ox, 0.48, oz, Math.PI / 2, 0);
    const [cx, cz] = P(0, 0); st.colBox(cx, cz, L / 2, W / 2, gg + (big ? 2.4 : 1.7), ang);
    st.put('ash', new THREE.CircleGeometry(L * 0.55, 14).rotateX(-Math.PI / 2), lx, gg + 0.03, lz);
  }
  wreck(33, -8, 0.35, true); wreck(37, 6.5, -0.6, true); wreck(30.5, 15, 1.25, false);

  // ------------------------------------------------------------------ the four buildings round the parade ground
  const gA = gy(3, -13), gBd = gy(3, 13), gC = gy(-16, -13), gD = gy(-16, 12);
  // the ground floors: cracked concrete, a hand above the earth
  for (const [x0, x1, z0, z1, y] of [[-21, -11, -17, -9, gC], [-21, -11, 8, 16, gD], [-4, 10, 9, 17, gBd], [-4, 10, -17, -9, gA]]) slab(st, x0 + 0.15, x1 - 0.15, z0 + 0.15, z1 - 0.15, y + 0.05, 0.35, 'concreteD');
  // C: the sealed block (single storey, door welded and boarded)
  block(st, -21, -11, -17, -9, gC, 3.2, 'concrete', { pz: [win(-18.5), win(-13.5)], px: [] });
  slab(st, -21.2, -10.8, -17.2, -8.8, gC + 3.45, 0.25);
  for (let k = 0; k < 4; k++) st.put('woodDark', boxG(1.6, 0.18, 0.06, 1), -16, gC + 0.5 + k * 0.5, -8.8, 0, 0, (k % 2 ? 0.2 : -0.15));
  st.put('rust', boxG(1.4, 2.2, 0.06, 1), -16, gC + 1.1, -8.83);
  poster([['NO ENTRY', 70], ['Authorised personnel only', 30]], -16, -8.78, gC + 2.6, 1.3, 0.55, Math.PI / 2, '#5a2018', '#f1e4d0', '#a44');
  // D: the jeep garage (single storey, the whole front open)
  block(st, -21, -11, 8, 16, gD, 3.6, 'concrete', { px: [[8.7, 15.3, 0, 3.2]], nz: [win(-16)] });
  su.put('rust', boxG(10.6, 0.1, 8.6, 1), -16, gD + 3.7, 12, 0, 0, 0.04);
  st.put('dark', new THREE.CircleGeometry(1.4, 14).rotateX(-Math.PI / 2), -16.5, gD + 0.07, 12.3);       // oil stain
  for (const [x, z] of [[-20.2, 9.0], [-20.2, 10.0], [-19.3, 9.0]]) H.barrel(st, x, z, R() < 0.5 ? 'rust' : 'metal');
  for (const [x, z] of [[-20.3, 14.8], [-19.5, 15.2]]) { st.put('canvas2', boxG(0.36, 0.48, 0.18, 1), x, gD + 0.24, z, 0.2); st.colBox(x, z, 0.2, 0.12, gD + 0.5); }
  desk(st, -12.6, 15.1, 2.0, 0.7, gD, 'metal');
  st.put('metal', boxG(0.5, 0.25, 0.25, 1), -12.9, gD + 0.93, 15.1); st.put('rust', boxG(0.6, 0.06, 0.06, 1), -12.2, gD + 0.82, 15.0, 0.4);
  slot('barracks_jeep', -16.3, 12, gD, { h: e.yaw });
  slot('barracks_can', -19.6, 15.0, gD + 0.7);
  slot('barracks_drums', -19.6, 9.6, gD + 1.1);
  // B: storage below, offices above; the stair to it has fallen in, the doors are chained
  block(st, -4, 10, 9, 17, gBd, 3.3, 'concrete', { nz: [door(1.5, 1.6), win(6.5), win(-1.8)] });
  st.put('rust', boxG(1.7, 2.3, 0.06, 1), 1.5, gBd + 1.15, 8.98); st.colBox(1.5, 9, 0.85, 0.08, gBd + 2.3);
  st.put('metal', new THREE.TorusGeometry(0.12, 0.025, 4, 8), 1.5, gBd + 1.2, 8.9);
  block(su, -4, 10, 9, 17, gBd + 3.3, 3.0, 'concrete', { nz: [win(-1.8), win(1.5), win(4.8), win(8.0)], pz: [win(1.5), win(6)] });
  slab(su, -4.2, 10.2, 8.8, 17.2, gBd + 3.3, 0.3); slab(su, -4.3, 10.3, 8.7, 17.3, gBd + 6.55, 0.25);
  for (let k = 0; k < 7; k++) st.put('rust', boxG(0.9, 0.06, 0.4, 1), 9 - k * 0.8, gBd + 0.15 + (k % 3) * 0.12, 7.9 - (k % 2) * 0.4, R(), (R() - 0.5) * 0.6, (R() - 0.5) * 0.4);   // the fallen stair
  // A: sleeping quarters below, the research control room above, an iron stair up the courtyard side
  block(st, -4, 10, -17, -9, gA, 3.3, 'concrete', { px: [door(-13, 1.5)], pz: [win(-1.0), win(3.2), win(7.4)], nx: [win(-13)] });
  block(su, -4, 10, -17, -9, gA + 3.3, 3.0, 'concrete', { pz: [door(-1.8, 1.4, 2.2), win(2.6), win(6.6)], nz: [win(0), win(6)], px: [win(-13)] });
  slab(su, -4.2, 10.2, -17.2, -8.8, gA + 3.3, 0.3); slab(su, -4.3, 10.3, -17.3, -8.7, gA + 6.55, 0.25);
  su.floor(3, -13, 6.9, 3.9, gA + 3.3);
  // the iron stair: a ramp along the courtyard wall from the corner by the door up to a landing at the upper door
  { const yb = gA + 3.32, z = -8.1;
    st.ramp(9.6, 0.4, z, 0.62, gA, yb); st.floor(-1.6, z, 2.0, 0.65, yb);
    for (let k = 0; k <= 16; k++) { const x = 9.6 - k * (9.2 / 16), y = gA + (yb - gA) * (k / 16); st.put('rust', boxG(0.5, 0.05, 1.15, 1), x, y + 0.02, z); }
    for (const sz of [-0.6, 0.6]) { const L = Math.hypot(9.2, yb - gA), ang = Math.atan2(yb - gA, 9.2); st.put('rust', boxG(L, 0.18, 0.06, 1), 5.0, gA + (yb - gA) / 2, z + sz, 0, 0, -ang); }
    { const L = Math.hypot(9.2, yb - gA), ang = Math.atan2(yb - gA, 9.2); st.put('metal', boxG(L, 0.04, 0.04, 1), 5.0, gA + (yb - gA) / 2 + 1.0, z + 0.62, 0, 0, -ang); }
    st.put('rust', boxG(4.0, 0.08, 1.3, 1), -1.6, yb - 0.02, z); st.put('metal', boxG(4.0, 0.04, 0.04, 1), -1.6, yb + 1.0, z + 0.62);
    for (const x of [-3.5, 0.3, 3.5, 6.5]) { const y = Math.min(yb, gA + (yb - gA) * Math.max(0, (9.6 - x) / 9.2)); st.put('rust', boxG(0.08, y - gA, 0.08, 1), x, gA + (y - gA) / 2, z + 0.55); }
    slot('barracks_stairs', 9.9, -8.1, gA + 0.2); }
  // ---- what years of standing empty have done to the outside
  // roofs: a kerb round each flat roof, vent pipes, the mast and dish the control room's radio section used, a water tank on its legs
  { const kerb = (S, x0, x1, z0, z1, y) => { for (const [cx, cz, w, d] of [[(x0 + x1) / 2, z0, x1 - x0, 0.24], [(x0 + x1) / 2, z1, x1 - x0, 0.24], [x0, (z0 + z1) / 2, 0.24, z1 - z0], [x1, (z0 + z1) / 2, 0.24, z1 - z0]]) S.put('concreteD', boxG(w, 0.36, d, 1.4), cx, y + 0.18, cz); };
    kerb(st, -21.1, -10.9, -17.1, -8.9, gC + 3.45); kerb(su, -4.2, 10.2, 8.8, 17.2, gBd + 6.55); kerb(su, -4.2, 10.2, -17.2, -8.8, gA + 6.55);
    const rA = gA + 6.55, rB = gBd + 6.55;
    su.put('rust', cylG(0.05, 0.08, 6.0, 6, 1), 7.6, rA + 3.0, -15.2); su.put('metal', boxG(1.7, 0.04, 0.04, 1), 7.6, rA + 4.9, -15.2); su.put('metal', boxG(1.1, 0.04, 0.04, 1), 7.6, rA + 5.5, -15.2); su.put('metal', boxG(0.04, 0.04, 1.3, 1), 7.6, rA + 5.2, -15.2);
    for (const [ox, oz] of [[2.4, 1.6], [-2.2, 1.4], [0.4, -1.5]]) { const L = Math.hypot(ox, oz, 4.4); su.put('metal', cylG(0.012, 0.012, L, 4, 1), 7.6 + ox / 2, rA + 2.2, -15.2 + oz / 2, Math.atan2(ox, oz), Math.atan2(Math.hypot(ox, oz), 4.4), 0); }      // guy wires
    su.put('metal', new THREE.SphereGeometry(0.62, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.34), 4.6, rA + 1.0, -15.6, 0.6, -1.15, 0); su.put('rust', cylG(0.05, 0.05, 0.9, 6, 1), 4.6, rA + 0.45, -15.6);
    for (const [x, z, S, y] of [[0.5, -11, su, rA], [-2, -14, su, rA], [3, 12, su, rB], [-1.5, 14.5, su, rB], [-14, -15, st, gC + 3.45]]) { S.put('rust', cylG(0.13, 0.13, 0.9, 8, 1), x, y + 0.45, z); S.put('rust', cylG(0.22, 0.22, 0.06, 8, 1), x, y + 0.95, z); }
    su.put('rust', cylG(0.95, 0.95, 1.4, 14, 1), 7.2, rB + 1.5, 13.2); for (const [ox, oz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) su.put('rust', boxG(0.08, 0.8, 0.08, 1), 7.2 + ox, rB + 0.4, 13.2 + oz); su.put('metal', cylG(0.03, 0.03, 0.8, 5, 1), 6.2, rB + 0.4, 13.2);
    // the parade ground: bare, trodden earth between the buildings, laid to the lie of the land
    { const dirt = (lx, lz, Rr, seed, rgb) => { const ge = scorchGeo(Rr, seed), P = ge.attributes.position, C = ge.attributes.color, y0 = gy(lx, lz); for (let i = 0; i < P.count; i++) { P.setY(i, gy(lx + P.getX(i), lz + P.getZ(i)) - y0); const k = 0.85 + 0.3 * R(); C.setXYZ(i, rgb[0] * k, rgb[1] * k, rgb[2] * k); C.setW(i, C.getW(i) * 0.92); } st.put('scorch', ge, lx, y0 + 0.07, lz); };
      dirt(-4, 0, 13, 3, [0.3, 0.24, 0.16]); dirt(15, 0, 9, 5, [0.28, 0.23, 0.16]); dirt(-16, 2, 7, 7, [0.26, 0.22, 0.16]); }
    // what was dropped and never picked up: lumps of fallen concrete, drums, tyres, a stack of rotting crates
    for (let i = 0; i < 12; i++) { const side = R() < 0.5 ? -1 : 1, x = -3 + R() * 12, z = side > 0 ? 8.2 - R() * 1.6 : -(6.9 - R() * 0.9), s2 = 0.25 + R() * 0.45; st.put('concreteD', boxG(s2 * 1.4, s2 * 0.7, s2, 1), x, gy(x, z) + s2 * 0.3, z, R() * 3, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6); }
    for (const [x, z] of [[11.2, 6.2], [11.9, 7.0], [-9.5, -7.6]]) H.barrel(st, x, z, 'rust');
    for (const [x, z, flat] of [[12.4, -6.4, 1], [12.9, -5.6, 0], [-9.8, 6.9, 1]]) st.put('dark', new THREE.TorusGeometry(0.38, 0.14, 6, 14), x, gy(x, z) + (flat ? 0.14 : 0.5), z, R() * 3, flat ? Math.PI / 2 : 0.15, 0);
    for (const [x, z, k] of [[13.4, 7.6, 0], [13.5, 7.7, 1], [14.3, 7.2, 0]]) st.put('crate', boxG(0.9, 0.6, 0.7, 1), x, gy(x, z) + 0.3 + k * 0.6, z, 0.3 + k * 0.4, 0, k ? 0.06 : 0); }

  // inside the quarters: bunks under the back wall, lockers, a table with a candle stub, the things they left
  for (const x of [-2.3, 0.6, 3.5, 6.4]) bunk(st, x, -16.2, gA);
  bunk(st, -3.1, -12.0, gA, Math.PI / 2);
  for (let k = 0; k < 3; k++) { st.put('metal', boxG(0.55, 1.9, 0.5, 1), 9.4, gA + 0.95, -15.8 + k * 0.6); } st.colBox(9.4, -15.2, 0.3, 0.9, gA + 1.9);
  const tY = desk(st, 4.4, -11.6, 1.6, 0.9, gA, 'wood');
  st.put('wood', boxG(0.45, 0.45, 0.45, 1), 3.2, gA + 0.23, -11.0); st.put('wood', boxG(0.45, 0.45, 0.45, 1), 5.6, gA + 0.23, -12.2, 0.4);
  slot('barracks_candle', 4.0, -11.7, tY + 0.15);
  slot('barracks_letters', -2.3, -15.9, gA + 0.75);
  slot('barracks_key', 3.5, -15.9, gA + 1.85);
  slot('barracks_quarters', 11.0, -13, gA + 0.2);
  const tx0 = K.signTexture([['CHRONOS', 80], ['Temporal Field Programme', 34], ['— Site 7 —', 30]], '#1d2633', '#cfe4ff', '#6f8fbf');
  picture(tx0, 1.6, -16.82, gA + 2.6, 1.1, 0.7, Math.PI / 2);
  poster([['TYRANNOSAURUS', 56], ['Late Cretaceous', 30], ['DO NOT APPROACH', 34]], 5.0, -16.82, gA + 2.6, 1.0, 0.7, Math.PI / 2, '#3a2a18', '#f3d9a6', '#c39a5a');
  poster([['Home soon.', 46], ['Love, M & the kids', 30]], -3.82, -14.2, gA + 1.7, 0.5, 0.36, 0, '#e8ddc4', '#4a3a28', '#b9a37a');
  poster([['Dad — come back', 40], ['before my birthday!', 30]], -3.82, -10.6, gA + 1.8, 0.48, 0.34, 0, '#f0e6cf', '#5b2c2c', '#c4a77a');
  poster([['ROSTER', 50], ['Kessler · Moreau · Pike', 26], ['Duarte · Novak · Ibsen', 26]], 9.82, -10.4, gA + 1.7, 0.7, 0.6, Math.PI, '#e3dccb', '#202020', '#888');
  for (const [x, z, n] of [[-3.75, -16.75, 0.8], [9.75, -16.75, 2.3], [-3.75, -9.25, -0.8]]) { const cw = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ color: 0xd8d8d0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); const [wx, wz] = st.W(x, z); cw.position.set(wx, gA + 3.0, wz); cw.rotation.set(0.6, Math.PI / 2 - st.phi - n, 0.3); g.add(cw); }   // cobwebs
  // upstairs: the control room
  const uY = gA + 3.3;
  { const wb = K.signTexture([['E = ħω · Δτ', 54], ['Φ(t) ∮ ∇×T · dS = 0 ?', 40], ['6 crystals → resonance', 40], ['τ(portal) ≈ 66 Myr', 40]], '#f4f4f0', '#1b2a6b', '#9aa'); picture(wb, -3.82, -13, uY + 1.6, 3.4, 1.5, 0, gU); }
  su.put('metal', boxG(0.06, 1.62, 3.55, 1), -3.85, uY + 1.6, -13);
  poster([['TIME GATE', 60], ['schematic rev. 14', 28], ['temple resonance axis', 28]], 1.4, -16.82, uY + 1.7, 1.5, 0.95, Math.PI / 2, '#152238', '#9ad0ff', '#4c7bb0', gU);
  poster([['CRYSTALS', 54], ['water · land · soul', 30], ['fire · dark · unified', 30]], 4.4, -16.82, uY + 1.7, 1.3, 0.9, Math.PI / 2, '#251a33', '#e5c8ff', '#8e6bb8', gU);
  poster([['ISLAND SURVEY', 46], ['temple · village · light', 26], ['graves · caves · volcano', 26]], 8.2, -16.82, uY + 1.7, 1.4, 0.95, Math.PI / 2, '#d9ceaa', '#2a2a1c', '#8a7c52', gU);
  const lb = desk(su, 6.6, -15.9, 3.2, 0.9, uY, 'metal');
  for (let k = 0; k < 7; k++) su.put('glass', cylG(0.04, 0.04, 0.24 + (k % 3) * 0.06, 8, 1), 5.4 + k * 0.4, lb + 0.13, -15.8 + (k % 2) * 0.2);
  su.put('glass', boxG(0.5, 0.06, 0.3, 1), 7.8, lb + 0.03, -15.6); su.put('ash', new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2), 6.0, uY + 0.02, -14.8);
  for (let k = 0; k < 6; k++) su.put('glass', boxG(0.12, 0.02, 0.06, 1), 5.6 + R() * 2.2, uY + 0.02, -14.6 + R() * 0.8, R() * 3);        // broken glass
  const rd = desk(su, 8.9, -11.0, 0.9, 2.4, uY, 'metal');
  su.put('dark', boxG(0.6, 0.45, 0.7, 1), 8.95, rd + 0.22, -11.7); su.put('metal', boxG(0.55, 0.3, 0.6, 1), 8.95, rd + 0.15, -10.6);
  for (let k = 0; k < 4; k++) su.put('glowCyan', boxG(0.02, 0.04, 0.04, 1), 8.62, rd + 0.3, -11.9 + k * 0.12);
  su.put('dark', cylG(0.02, 0.02, 1.6, 4, 1), 9.3, rd + 0.8, -10.0);
  const bk = desk(su, 2.4, -12.6, 2.2, 1.1, uY, 'woodDark');
  su.put('cloth', boxG(0.9, 0.02, 0.6, 1), 2.0, bk + 0.01, -12.6, 0.1);          // the survey map, spread on the desk
  slot('barracks', 2.9, -12.5, bk + 0.18);
  slot('barracks_upper', -1.8, -9.6, uY + 0.2);
  { const L1 = H.lantern(su, gU, 2.4, -12.6, uY + 2.6, { base: 5, dist: 12, color: 0xbfd8ff, day: 0.4, size: 0.05 }); tick.push((t, n) => L1(t, Math.random() < 0.02 ? 0 : 1)); }
  // the courtyard: a flagpole with what is left of a flag, sandbags by the gate
  { const gg = gy(-1, 0); st.put('metal', cylG(0.06, 0.08, 9, 6, 2), -1, gg + 4.5, 0); st.colCirc(-1, 0, 0.15, gg + 9);
    st.put('canvas2', new THREE.PlaneGeometry(1.4, 0.7), -1, gg + 8.3, 0.75, Math.PI / 2, 0, 0.15); }
  for (let k = 0; k < 7; k++) { const z = -9 + k * 0.62 * (k < 4 ? 1 : 1), gg = gy(23.5, z); st.put('canvas', boxG(0.6, 0.3, 0.42, 1), 23.5, gg + 0.15 + (k % 2) * 0.3, z - 0.3, 0.1); } st.colBox(23.5, -7.0, 0.35, 2.1, gy(23.5, -7) + 0.7);
  slot('barracks_gate', 28, 0, gy(28, 0) + 0.2);

  // ------------------------------------------------------------------ what is left after the fire (hidden until then)
  for (let k = 0; k < 26; k++) {
    const onA = k < 14, x = onA ? -3.5 + R() * 13 : -20.5 + R() * 9, z = onA ? -16.5 + R() * 7 : 8.5 + R() * 7, gg = onA ? gA : gD, s = 0.4 + R() * 0.9;
    sb.put(R() < 0.6 ? 'dark' : 'ash', boxG(s * 1.6, s * 0.5, s, 1), x, gg + s * 0.2 + R() * 0.4, z, R() * 3, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6);
  }
  for (let k = 0; k < 6; k++) sb.put('dark', boxG(5 + R() * 3, 0.22, 0.22, 1), -1 + R() * 9, gA + 0.6 + R() * 1.8, -16 + R() * 6, R() * 0.6, 0, (R() - 0.5) * 0.9);   // charred beams
  sb.put('scorch', scorchGeo(10, 1), 3, gA + 0.08, -13); sb.put('scorch', scorchGeo(8, 2), -16, gD + 0.08, 12);
  sb.finish(gB);
  const fires = [];
  for (const [x, z, y, s] of [[1, -12, gA + 0.6, 2.4], [6, -15, gA + 0.6, 2.0], [-2, -15.5, gA + 0.4, 1.6], [8, -10.5, gA + 2.6, 1.7], [-16, 11, gD + 0.4, 2.6], [-19, 9.5, gD + 0.6, 2.0], [-13, 14.5, gD + 0.4, 1.5]]) fires.push(H.flame(gB, st, x, z, y, s));

  su.finish(gU);
  out.barracks = { upper: gU, burnt: gB, cols: suCols, fires, centre: st.W(3, -13), gA, gD };
  end(c, out, null, [['ammoR', 6.5, -10.2, gA + 0.85], ['bandage', -2.6, -11.0], ['med', 8.6, -12.0, uY + 0.9], ['ammoP', -12.6, 14.8, gD + 0.9]]);
  slot('barracks', 2.9, -12.5, bk + 0.18);
}
