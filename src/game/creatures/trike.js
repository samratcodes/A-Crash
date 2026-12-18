// =====================================================================================================================
//  TRICERATOPS  -  everything about this creature lives in this file.
//  A triceratops: peaceful until hurt, then charges.
//  1. SHAPE   build()  - the built-in body (one merged mesh, rigged in the vertex shader, see animal_geo.js): a deep barrel body
//                        that peaks over the hips, column legs on broad hoofed feet, a short thick tail, and a big skull with a hooked
//                        beak, a short nose horn, two long brow horns, cheek horns and a solid, dished frill edged with bony points
//  2. SKIN    coat     - pebbly scales over the whole body (see _dino_skin.js)
//  3. STATS   speed, health, damage, where it spawns on the dinosaur island
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import * as THREE from 'three';
import { S, mix, sm, tube, blob, Builder, ringAt, bump } from '../animal_geo.js';
import { n2 } from './_dino_kit.js';
import { bands } from './_dino_skin.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2;

// A thick curved plate (the frill): mid-surface mid(s, t) over the outline out(phi) (s across, t along), front and back faces meeting in a
// rounded rim, half thickness T(rho) along the local surface normal. Built like a squashed sphere so it is closed and its normals are
// smooth. front = a direction the front face roughly looks along; the back face's normals lean toward lift so the thin plate's underside
// catches some sky light instead of going black. Returns the geometry and, per vertex, [s, t, side] for colouring.
function plate(mid, front, out, T, lift, nPhi = 48, nTh = 12) {
  const M = nTh * 2, P = [], st = [], e = 0.01, nm = new V3();
  const normalAt = (s, t) => { const a = mid(s + e, t).sub(mid(s - e, t)), b = mid(s, t + e).sub(mid(s, t - e)); nm.crossVectors(a, b).normalize(); if (nm.dot(front) < 0) nm.negate(); return nm; };
  for (let i = 0; i <= M; i++) {
    const th = Math.PI * i / M, rho = Math.sin(th), side = Math.cos(th), row = [];
    for (let k = 0; k <= nPhi; k++) { const [os, ot] = out(TAU * (k % nPhi) / nPhi), s = rho * os, t = rho * ot; row.push(mid(s, t).addScaledVector(normalAt(s, t), side * T(rho))); st.push([s, t, side]); }
    P.push(row);
  }
  const pos = new Float32Array((M + 1) * (nPhi + 1) * 3), nor = new Float32Array(pos.length), a = new V3(), b = new V3(), n = new V3();
  let sign = 0;
  for (let i = 0; i <= M; i++) for (let k = 0; k <= nPhi; k++) {
    const q = (i * (nPhi + 1) + k) * 3, p = P[i][k]; pos[q] = p.x; pos[q + 1] = p.y; pos[q + 2] = p.z;
    if (i === 0) n.copy(normalAt(0, 0)); else if (i === M) n.copy(normalAt(0, 0)).negate();
    else {
      const kp = k === 0 ? nPhi - 1 : k - 1, kn = k === nPhi ? 1 : k + 1; a.subVectors(P[i][kn], P[i][kp]); b.subVectors(P[i + 1][k], P[i - 1][k]); n.crossVectors(a, b).normalize();
      if (!sign) sign = n.dot(normalAt(0, 0)) < 0 ? -1 : 1;   // the first row is on the front face: its normals must face forward
      n.multiplyScalar(sign);
    }
    if (i > nTh && lift) n.addScaledVector(lift, Math.sin(Math.PI * i / M) < 0.98 ? 1 : 0.5).normalize();
    nor[q] = n.x; nor[q + 1] = n.y; nor[q + 2] = n.z;
  }
  const idx = [];
  for (let i = 0; i < M; i++) for (let k = 0; k < nPhi; k++) { const v = i * (nPhi + 1) + k, w = v + nPhi + 1; idx.push(v, w, v + 1, v + 1, w, w + 1); }
  // winding to match the normals (checked on one front-face triangle)
  const t0 = idx.slice((nPhi * 2 + 3) * 6, (nPhi * 2 + 3) * 6 + 3), g = (j) => new V3(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]);
  a.subVectors(g(t0[1]), g(t0[0])); b.subVectors(g(t0[2]), g(t0[0])); n.crossVectors(a, b);
  const nn = new V3(nor[t0[0] * 3], nor[t0[0] * 3 + 1], nor[t0[0] * 3 + 2]); if (n.dot(nn) < 0) for (let j = 0; j < idx.length; j += 3) { const s = idx[j + 1]; idx[j + 1] = idx[j + 2]; idx[j + 2] = s; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx);
  return { geo, st };
}

// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = (variant = 0) => {
  const hide = variant ? S(104, 86, 66) : S(92, 86, 70), back = variant ? S(70, 56, 44) : S(60, 57, 47), belly = variant ? S(170, 150, 120) : S(160, 150, 124);
  const frC = variant ? S(146, 112, 80) : S(134, 112, 86), frM = variant ? S(124, 70, 50) : S(110, 76, 56), frR = S(50, 38, 31);
  // frill: a flared collar around the neck, opening backward from the back of the skull. Across (s) it wraps from beside one jaw joint,
  // over the top, to beside the other; along (t) it runs from inside the skull (t = -1) out to the scalloped margin (t = 1)
  const FQ = new V3(3.38, 2.24, 0), FD = new V3(-1, 0.1, 0).normalize(), FB = 0.7, FA = 2.0, R0 = 0.5;
  const fDir = (al) => FD.clone().multiplyScalar(Math.cos(FB)).addScaledVector(new V3(0, Math.cos(al), Math.sin(al)), Math.sin(FB)).normalize();
  const fR1 = (al) => 1.2 + 0.85 * Math.pow(Math.cos(Math.min(1, Math.abs(al) / FA) * Math.PI / 2), 1.3);
  const fMid = (s, t) => { const al = s * FA, u = (t + 1) / 2; return FQ.clone().addScaledVector(fDir(al), R0 + u * (fR1(al) - R0)).addScaledVector(fDir(al), 0); };
  const frillCol = (s, t, side) => {
    if (side < -0.05) return mix(hide, back, 0.25 + 0.25 * n2(s * 3, t * 3, 2));
    const u = (t + 1) / 2, ang = s * 7 + n2(s * 4, t * 4, 3) * 2.5;
    let c = mix(frC, frM, sm(0.45, 0.8, u) * (0.75 + 0.25 * Math.sin(ang * 2)));
    c = mix(c, frR, sm(0.86, 0.99, u)); return mix(c, back, sm(0.4, 0.1, u) * 0.7);   // the root blends into the head
  };
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'claw': return mix(S(96, 88, 76), S(58, 52, 46), sm(4.95, 5.3, x)); case 'nail': return S(66, 58, 48); case 'eye': return S(118, 78, 30); case 'pupil': return [0.002, 0.002, 0.002];
      case 'nostril': return S(44, 34, 30);
      default: {
        let c = mix(hide, back, sm(0.25, 0.95, ny) * sm(1.7, 2.6, y) * 0.75);
        if (part === 0 || part === 7) c = mix(c, back, sm(0.5, 0.85, 0.5 + 0.5 * Math.sin(x * 2.4 + n2(x * 0.7, z * 0.7, 5) * 2.5)) * sm(1.75, 2.7, y) * 0.5);   // darker bands over the back
        c = mix(c, belly, sm(0.05, -0.75, ny) * 0.9);
        if (part === 5 && x > 4.4) c = mix(c, S(122, 112, 94), 0.35);   // the snout a little paler, toward the beak
        if (part === 5 && y < 1.72 && x > 3.4 && ny > -0.3 && ny < 0.5) c = mix(c, S(52, 44, 38), sm(1.72, 1.6, y) * 0.55);   // shadowed mouth line
        return c;
      }
    }
  };
  const B = new Builder(color), HP = [2.45, 2.15, 0], NO = { len: 2.2, flow: -0.1 };
  // horns: dark at the base, bone at the tip (the colour follows the distance from each horn's own base)
  // eyes move with the skull (same rig reach as the rest of the head, so they stay in their sockets when it nods)
  const eye = (c, r, side) => { const d = new V3(0.35, 0.05, side * 0.9).normalize(), o = { ...NO, flow: 0 }; B.add(blob(c, [r, r, r], 0, 10, 8), 'eye', 5, HP, o); B.add(blob([c[0] + d.x * r * 0.82, c[1] + d.y * r * 0.82, c[2] + d.z * r * 0.82], [r * 0.42, r * 0.42, r * 0.42], 0, 8, 6), 'pupil', 5, HP, o); };
  const horn = (geo, base, len) => { const keep = B.colorFn; B.colorFn = (tag, x, y, z) => mix(S(84, 74, 62), S(206, 196, 170), sm(0.12, 0.95, Math.hypot(x - base[0], y - base[1], z - base[2]) / len)); B.add(geo, 'horn', 5, HP, NO); B.colorFn = keep; };

  // body: deep barrel, highest over the hips, falling toward the shoulders; muscle over the thighs and shoulder blades, a soft belly
  const st = [[-2.75, 2.7, 1.88, 0.5, 2.2], [-2.2, 2.98, 1.62, 0.82, 2.3], [-1.35, 3.14, 1.42, 1.0, 2.4], [-0.4, 3.04, 1.2, 1.12, 2.4], [0.6, 2.9, 1.16, 1.14, 2.4], [1.5, 2.72, 1.28, 1.04, 2.3], [2.2, 2.56, 1.45, 0.86, 2.2], [2.85, 2.5, 1.62, 0.62, 2.1]];
  const bodyBumps = bump([[1.4, 2.4, 0.95, 0.5, 0.45, 0.25, 0.06], [-1.3, 2.2, 0.95, 0.62, 0.55, 0.3, 0.08], [0.3, 1.25, 0, 1.2, 0.25, 0.9, 0.04, 0], [-0.6, 3.12, 0, 1.6, 0.1, 0.1, 0.03, 0], [2.4, 1.95, 0.82, 0.1, 0.45, 0.2, 0.025], [2.62, 1.95, 0.72, 0.1, 0.45, 0.2, 0.02]]);
  B.add(tube({ pts: st.map((s) => [s[0], (s[1] + s[2]) / 2, 0]), a: st.map((s) => (s[1] - s[2]) / 2), b: st.map((s) => s[3]), e: st.map((s) => s[4]), seg: 24, sub: 4, capS: 0.2, capE: 0.2, disp: bodyBumps }), 'body', 0);
  // tail: short, thick at the root, carried clear of the ground
  B.add(tube({ pts: [[-2.4, 2.38, 0], [-3.2, 2.18, 0], [-4.1, 1.85, 0], [-4.95, 1.45, 0], [-5.6, 1.12, 0]], a: [0.52, 0.4, 0.28, 0.16, 0.06], b: [0.48, 0.36, 0.24, 0.13, 0.05], seg: 14, sub: 3, capS: 0.1, capE: 0.06 }), 'body', 7, [-2.45, 2.3, 0], { len: 3.2, flow: Math.PI });
  // neck, hidden under the frill
  B.add(tube({ pts: [[2.3, 2.08, 0], [2.75, 2.12, 0], [3.15, 2.18, 0]], a: [0.62, 0.58, 0.5], b: [0.62, 0.58, 0.5], seg: 16, sub: 2, capS: 0.1, capE: 0.1 }), 'body', 5, HP, NO);
  // skull: wide at the cheeks, a deep narrow snout; brow ridges, flared cheekbones, sunken eye sockets, a ridge down the nose
  const skullBumps = bump([[3.92, 2.52, 0.3, 0.2, 0.14, 0.14, 0.07], [3.5, 1.88, 0.56, 0.22, 0.22, 0.12, 0.08], [3.86, 2.31, 0.45, 0.1, 0.08, 0.08, -0.035], [4.45, 2.2, 0, 0.35, 0.06, 0.06, 0.03, 0]]);
  B.add(tube({ pts: [[2.95, 2.18, 0], [3.35, 2.2, 0], [3.8, 2.12, 0], [4.25, 1.98, 0], [4.7, 1.8, 0], [5.0, 1.62, 0]], a: [0.48, 0.55, 0.5, 0.44, 0.38, 0.3], b: [0.5, 0.58, 0.45, 0.3, 0.24, 0.19], e: [2.3, 2.4, 2.6, 2.8, 2.8, 2.6], seg: 20, sub: 3, capS: 0.15, capE: 0.06, disp: skullBumps }), 'body', 5, HP, NO);
  // lower jaw, set a little under the skull so the mouth line shows
  B.add(tube({ pts: [[3.45, 1.74, 0], [4.1, 1.6, 0], [4.6, 1.48, 0], [4.9, 1.42, 0]], a: [0.2, 0.18, 0.14, 0.1], b: [0.42, 0.3, 0.2, 0.13], e: 2.4, seg: 16, sub: 3, capS: 0.1, capE: 0.05 }), 'body', 5, HP, NO);
  // the hooked beak and the lower beak
  B.add(tube({ pts: [[4.93, 1.72, 0], [5.17, 1.6, 0], [5.3, 1.43, 0], [5.29, 1.28, 0]], a: [0.22, 0.17, 0.1, 0.03], b: [0.15, 0.11, 0.07, 0.025], e: 2.4, seg: 12, sub: 3, capS: 0.05, capE: 0.02 }), 'claw', 5, HP, NO);
  B.add(tube({ pts: [[4.84, 1.44, 0], [5.02, 1.4, 0], [5.16, 1.37, 0]], a: [0.09, 0.07, 0.025], b: [0.12, 0.09, 0.03], seg: 10, sub: 2, capS: 0.04, capE: 0.02 }), 'claw', 5, HP, NO);
  // nose horn (short) and the two long brow horns, sweeping up and forward
  horn(tube({ pts: [[4.62, 2.1, 0], [4.7, 2.34, 0], [4.8, 2.55, 0]], a: [0.13, 0.085, 0.02], b: [0.1, 0.065, 0.018], seg: 9, sub: 3, capS: 0.04, capE: 0.02 }), [4.62, 2.1, 0], 0.48);
  for (const s of [-1, 1]) {
    horn(tube({ pts: [[3.92, 2.5, s * 0.3], [4.2, 2.85, s * 0.36], [4.6, 3.12, s * 0.42], [5.05, 3.25, s * 0.45], [5.4, 3.22, s * 0.44]], a: [0.16, 0.13, 0.095, 0.06, 0.015], seg: 10, sub: 4, capS: 0.06, capE: 0.02 }), [3.92, 2.5, s * 0.3], 1.65);
    horn(tube({ pts: [[3.48, 1.86, s * 0.55], [3.44, 1.7, s * 0.64], [3.4, 1.6, s * 0.67]], a: [0.1, 0.07, 0.02], seg: 8, sub: 2, capS: 0.04, capE: 0.02 }), [3.48, 1.86, s * 0.55], 0.6);
    eye([3.87, 2.3, s * 0.44], 0.062, s);
    B.add(ringAt([3.87, 2.3, s * 0.445], [0.35, 0.05, s * 0.93], 0.068, 0.02, 6, 14), 'body', 5, HP, NO);
    B.add(blob([4.82, 1.87, s * 0.205], [0.1, 0.06, 0.022], -0.35, 10, 7), 'nostril', 5, HP, NO);
  }
  // the frill: a solid shield, dished to the front, with a scalloped rim of bony points
  const out = (ph) => { const c = Math.cos(ph), sn = Math.sin(ph); return [Math.sign(c) * Math.pow(Math.abs(c), 0.55), Math.sign(sn) * Math.pow(Math.abs(sn), 0.55)]; };
  { const { geo, st: fst } = plate(fMid, new V3(1, 0.3, 0), out, (rho) => 0.045 + 0.07 * (1 - rho * rho), new V3(-0.2, 0.9, 0));
    const keep = B.colorFn; let j = 0; B.colorFn = () => frillCol(...fst[j++]); B.add(geo, 'frill', 5, HP, NO); B.colorFn = keep; }
  for (let i = 0; i < 23; i++) {
    const ph = -0.24 + i * (Math.PI + 0.48) / 22, [os, ot] = out(ph), p = fMid(os, ot), inner = fMid(os * 0.93, ot * 0.93 - 0.04), outward = p.clone().sub(inner).normalize();
    const nrm = fMid(os + 0.01, ot).sub(fMid(os - 0.01, ot)).cross(fMid(os, ot + 0.01).sub(fMid(os, ot - 0.01))).normalize(), L = 0.13 + 0.03 * Math.sin(i * 2.3);
    const q0 = p.clone().addScaledVector(outward, -0.05), q1 = p.clone().addScaledVector(outward, L);
    horn(tube({ pts: [q0.toArray(), q1.toArray()], a: [0.045, 0.012], b: [0.09, 0.014], up: nrm.toArray(), seg: 6, sub: 1, capS: 0.02 }), q0.toArray(), L + 0.05);
  }
  // legs: column limbs, the hind pair longer; elbows a little out; broad feet with blunt hoofed toes
  const legs = [[1.72, 1, 1, true], [1.72, -1, 2, true], [-1.25, 1, 3, false], [-1.25, -1, 4, false]];
  for (const [x0, s, id, front] of legs) {
    const pts = front ? [[1.72, 2.1, 0.8], [1.66, 1.62, 0.88], [1.56, 1.16, 0.95], [1.64, 0.72, 0.98], [1.72, 0.34, 0.98], [1.74, 0.14, 0.98]]
      : [[-1.25, 2.25, 0.78], [-1.15, 1.7, 0.84], [-1.02, 1.18, 0.86], [-1.1, 0.72, 0.86], [-1.18, 0.34, 0.86], [-1.15, 0.14, 0.87]];
    const ra = front ? [0.55, 0.46, 0.33, 0.26, 0.23, 0.27] : [0.68, 0.58, 0.4, 0.3, 0.27, 0.32], rb = front ? [0.42, 0.38, 0.32, 0.25, 0.23, 0.28] : [0.48, 0.44, 0.36, 0.28, 0.27, 0.33];
    const pv = [x0, front ? 2.0 : 2.1, s * pts[0][2]], o = { knee: [pts[2][0], 1.15], flow: -Math.PI / 2, bend: 0.5 }, fx = pts[5][0], fz = s * pts[5][2];
    B.add(tube({ pts: pts.map((p) => [p[0], p[1], s * p[2]]), a: ra, b: rb, up: [1, 0, 0], seg: 12, sub: 3, capS: 0.4 }), 'body', id, pv, o);
    B.add(blob([fx + 0.06, 0.12, fz], [front ? 0.31 : 0.37, 0.13, front ? 0.29 : 0.34], 0, 12, 7), 'body', id, pv, o);
    const n = front ? 3 : 4;
    for (let k = 0; k < n; k++) { const dz = (k - (n - 1) / 2) * (front ? 0.16 : 0.15); B.add(blob([fx + (front ? 0.32 : 0.38) - Math.abs(dz) * 0.5, 0.075, fz + dz * 1.15], [0.1, 0.075, 0.075], 0, 7, 5), 'nail', id, pv, o); }
  }
  return { geo: B.build(), len: 5.3, wid: 2.2, radius: 2.0, height: 3.0, hit: [[0.2, 2.05, 1.35], [4.05, 2.05, 0.75, 1], [-1.55, 2.2, 0.95], [2.65, 3.0, 1.0], [1.68, 0.9, 0.5], [-1.12, 0.9, 0.5]] };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
// small pebbly scales (about 8 cm) with bigger round tubercles scattered through them, mottled, with faint bands across the back
const coat = `
  vec2 wA = worley(P*12.0+vec3(1.7));
  float cell = smoothstep(0.0, 0.2, wA.y - wA.x);
  vec2 wB = worley(P*3.4+vec3(5.3));
  float tub = smoothstep(0.36, 0.05, wB.x);
  gH = (cell - 1.0)*0.5*fHi + tub*0.4*fHi + (vn(P*5.0)-0.5)*0.22*fMid;
  float mott = fbm3(P*1.2+3.0);
  diffuseColor.rgb *= (0.84 + 0.18*mix(1.0, cell, fHi)) * (0.8 + 0.4*mott) * (1.0 - 0.06*tub*fHi);
  ${bands(2.4, 0.16)}
  shade = 1.0;`;

export default {
  id: 'trike',
  build, coat,
  rough: 0.82, bump: 0.011, sheen: null,

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'friendly' (peaceful), 'defender' (peaceful until hurt), 'violent' (hunts you). stride = metres per walk cycle, ampK = how wide the legs swing.
  stats: { kind: 'defender', hp: 520, walk: 1.5, run: 8.0, turn: 1.6, r: 2.0, reach: 4.6, dmg: 32, cd: 1.5, stamina: 11, stride: 4.2, ampK: 0.8, snd: 'trike', name: 'Triceratops' },
  mass: 8,
  // where it lives on the dinosaur island. S.herd(kind, count, x, z, rMin, rMax, spread, homeRadius, minDistFromPortal);  S.spot(...) finds free ground; S.spawn(kind, x, z, variant, home)
  spawn(S) {
    const { dn, L, C, P, N, B } = S;
    S.herd('trike', 3, C.x, C.z, 10, 120, 26, 100, 90);
    S.herd('trike', 2, dn.camp.x, dn.camp.z, 90, 160, 20, 90, 70);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // To use a .glb instead of the body above: put it in  public/models/  and add  model: { file: 'name.glb', ... }  here (only a model
  // you are allowed to use). Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a
  // file at  /lab.
};
