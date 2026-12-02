// =====================================================================================================================
//  COW  -  everything about this creature lives in this file.
//  A gentle grazing cow. Wanders around the camp, flees when you sprint at it.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - the fur / hide pattern (GLSL snippet, see animal_mat.js for the variables it can use)
//  3. STATS   speed, health, damage, hit volumes, where it spawns
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, scl, tube, blob, Builder, bodyTube, legTube, hoofTube, eyeAt } from '../animal_geo.js';
import { vnoise } from '../noise.js';
const n2 = (x, z, s) => vnoise(x, z, s);

// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = (variant = 0) => {
  const brown = variant === 2, white = S(233, 229, 220), red = S(126, 66, 36), dark = S(26, 23, 22);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'hoof': return S(32, 27, 24); case 'horn': return S(214, 205, 178); case 'eye': return S(52, 30, 18); case 'pupil': return [0.002, 0.002, 0.002];
      case 'nose': return S(206, 150, 146); case 'udder': return S(222, 168, 162); case 'switch': return brown ? S(60, 34, 20) : dark; case 'earin': return S(220, 160, 152);
      default: {
        if (!brown) return scl(white, 0.97 + 0.03 * n2(x * 3, z * 3 + y * 2, 5));
        const belly = sm(-0.15, -0.75, ny), low = sm(0.5, 0.2, y), face = part === 5 && x > 1.3 ? 1 : 0;
        const c = mix(mix(red, scl(red, 0.78), 0.5 * n2(x * 2 + y, z * 2, 33)), white, Math.max(belly * 0.9, low * 0.8, face * 0.92)); return c;
      }
    }
  };
  const B = new Builder(color), PV = [0.85, 1.3, 0], HP = [0.85, 1.28, 0];
  B.add(bodyTube([[-1.02, 1.40, 1.14, 0.16], [-0.92, 1.48, 1.02, 0.28], [-0.66, 1.51, 0.90, 0.34], [-0.3, 1.43, 0.76, 0.36], [0.1, 1.40, 0.68, 0.37], [0.5, 1.46, 0.70, 0.36], [0.82, 1.42, 0.80, 0.31], [1.02, 1.33, 0.95, 0.24], [1.14, 1.27, 1.04, 0.17]]), 'body', 0);
  // neck + head
  const NO = { len: 1.0, flow: Math.PI + 0.7 };
  B.add(tube({ pts: [[0.7, 1.24, 0], [1.0, 1.24, 0], [1.3, 1.18, 0], [1.58, 1.08, 0], [1.88, 0.96, 0]], a: [0.19, 0.2, 0.17, 0.125, 0.1], b: [0.2, 0.19, 0.145, 0.11, 0.115], seg: 14, sub: 4, capS: 0.1, capE: 0.07 }), 'body', 5, HP, { len: 0.75, flow: -0.5 });
  B.add(blob([1.5, 1.13, 0], [0.2, 0.17, 0.14], -0.3, 14, 10), 'body', 5, HP, { len: 0.75, flow: -0.5 });
  B.add(blob([1.74, 0.9, 0], [0.19, 0.06, 0.08], -0.3, 10, 8), 'body', 5, HP, { len: 0.75, flow: -0.5 });
  B.add(blob([1.93, 0.96, 0], [0.05, 0.075, 0.1], -0.2, 10, 8), 'nose', 5, HP, { len: 0.75 });
  for (const s of [-1, 1]) {
    B.add(blob([1.96, 0.97, s * 0.045], [0.02, 0.022, 0.015], 0, 6, 5), 'pupil', 5, HP, { len: 0.75 });
    eyeAt(B, [1.58, 1.15, s * 0.118], 0.03, s, 5, HP);
    B.add(tube({ pts: [[1.4, 1.25, s * 0.1], [1.4, 1.27, s * 0.26], [1.38, 1.28, s * 0.4]], a: [0.02, 0.018, 0.008], b: [0.06, 0.085, 0.05], seg: 8, sub: 3, capE: 0.04, capS: 0.03 }), 'body', 5, HP, { len: 0.75, flow: Math.PI / 2 });
    B.add(tube({ pts: [[1.4, 1.3, s * 0.1], [1.38, 1.38, s * 0.17], [1.36, 1.46, s * 0.2], [1.38, 1.53, s * 0.17]], a: [0.028, 0.022, 0.015, 0.005], seg: 8, sub: 3, capE: 0.02 }), 'horn', 5, HP, { len: 0.75, flow: Math.PI / 2 });
  }
  // legs
  const fore = [[0.74, 1.04, 0.18, 0.13], [0.73, 0.9, 0.125, 0.105], [0.75, 0.64, 0.082, 0.072], [0.76, 0.46, 0.066, 0.063], [0.76, 0.32, 0.052, 0.05], [0.76, 0.17, 0.057, 0.054], [0.76, 0.11, 0.052, 0.05]];
  const hind = [[-0.7, 1.12, 0.22, 0.15], [-0.62, 0.92, 0.16, 0.14], [-0.72, 0.64, 0.09, 0.08], [-0.82, 0.45, 0.074, 0.07], [-0.8, 0.32, 0.055, 0.052], [-0.78, 0.17, 0.058, 0.055], [-0.78, 0.11, 0.052, 0.05]];
  [[0.19, 1, fore, 0.46, 1.1], [-0.19, 2, fore, 0.46, 1.1], [0.2, 3, hind, 0.45, 1.16], [-0.2, 4, hind, 0.45, 1.16]].forEach(([z, id, st, ky, top]) => {
    const px = st[0][0], pv = [px, top, z], knee = [st[3][0], ky], o = { knee, flow: -Math.PI / 2 };
    B.add(legTube(st, z), 'body', id, pv, o);
    for (const hz of [-0.022, 0.022]) B.add(hoofTube(st[6][0], z + hz, 0.12, 0.05, 0.03, { seg: 8 }), 'hoof', id, pv, o);
  });
  // udder, tail
  B.add(blob([-0.52, 0.72, 0], [0.17, 0.11, 0.15], 0, 12, 8), 'udder', 0);
  for (const [dx, dz] of [[0.06, 0.06], [0.06, -0.06], [-0.07, 0.06], [-0.07, -0.06]]) B.add(tube({ pts: [[-0.52 + dx, 0.68, dz], [-0.52 + dx, 0.6, dz]], a: [0.016, 0.012], seg: 6, sub: 1, capE: 0.015 }), 'udder', 0);
  B.add(tube({ pts: [[-1.0, 1.4, 0], [-1.1, 1.25, 0], [-1.14, 0.9, 0], [-1.14, 0.55, 0]], a: [0.04, 0.028, 0.02, 0.016], seg: 7, sub: 3 }), 'body', 7, [-1.0, 1.4, 0], { len: 1.0, flow: -Math.PI / 2 });
  B.add(blob([-1.14, 0.42, 0], [0.04, 0.17, 0.04], 0, 8, 7), 'switch', 7, [-1.0, 1.4, 0], { len: 1.0, flow: -Math.PI / 2 });
  return { geo: B.build(), len: 2.4, wid: 0.9, radius: 0.85 };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = `
  float bl = fbm3(P*vec3(1.35,1.8,1.35)*1.5 + vec3(2.0));
  float thr = uVar<0.5 ? 0.5 : (uVar<1.5 ? 0.62 : 2.0);
  thr -= 0.07*step(4.5,vPart)*step(vPart,5.5);
  float pa = smoothstep(thr, thr+0.03, bl + (h1-0.5)*0.07*fHi);
  if(uVar<1.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.011,0.010,0.010)+0.01*h2, pa);
  else diffuseColor.rgb *= 0.78 + 0.34*bl;
  shade *= 0.94 + 0.12*vn(P*3.0);`;

export default {
  id: 'cow',
  build, coat,
  rough: 0.8, bump: 0.0035, sheen: [0.35, 0.34, 0.32],

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'tame': grazes, wanders, flees.  kind 'wild': detects, warns, chases, attacks (detect / aggro / reach in metres, dmg per hit).
  stats: { kind: 'tame', walk: 1.1, run: 2.6, turn: 1.5, r: 0.8, snd: 'moo', homeR: 55, grazeP: -0.75 },
  hp: 90, mass: 1.6, height: 1.5,
  // hit volumes in the body's own frame (x forward, y up): [x, y, radius, isHead]  -  bullets test against these spheres
  hit: [[0.15, 0.95, 0.62], [-0.55, 1.0, 0.5], [1.7, 1.2, 0.3, 1], [0.2, 0.35, 0.35]],
  // where it lives. S.add(kind, count, centre, rMin, rMax, variantFn, homeRadius) / S.wild(kind, count, x, z, rMin, rMax, herd)
  spawn(S) {
    // a few near the camp, the rest loose across the island: find them, rope them, bring them in
    S.add('cow', 3, S.camp, 22, 70, (i) => (i % 3 === 2 ? 2 : i % 2), 60);
    if (S.poi.temple) S.add('cow', 3, S.poi.temple, 45, 120, (i) => i % 3, 60);
    if (S.poi.lighthouse) S.add('cow', 2, S.poi.lighthouse, 40, 110, (i) => (i + 1) % 3, 60);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in cow above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
  model: {
    file: 'cow.glb',
    scale: 1.15,
    anim: { alert: 'Idle', idle: 'Idle' },
  },
};
