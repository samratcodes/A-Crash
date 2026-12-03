// =====================================================================================================================
//  HORSE  -  everything about this creature lives in this file.
//  A tame horse. Four colour variants.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - the fur / hide pattern (GLSL snippet, see animal_mat.js for the variables it can use)
//  3. STATS   speed, health, damage, hit volumes, where it spawns
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, scl, pathAt, tube, blob, Builder, bodyTube, legTube, hoofTube, strand, eyeAt } from '../animal_geo.js';
import { mulberry32 } from '../noise.js';


// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = (variant = 0) => {
  const coats = [S(118, 62, 32), S(36, 32, 30), S(184, 180, 172), S(74, 42, 26)], manes = [S(24, 17, 13), S(14, 12, 11), S(128, 124, 118), S(18, 13, 10)], v = variant % 4;
  const base = coats[v], mn = manes[v];
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'hoof': return S(44, 38, 34); case 'eye': return S(48, 28, 16); case 'pupil': return [0.002, 0.002, 0.002]; case 'nose': return S(40, 30, 28); case 'mane': return mn;
      default: {
        let c = base; const belly = sm(-0.1, -0.8, ny); c = mix(c, scl(base, 1.18), belly * 0.5);
        if (v === 0 || v === 3) { const dk = sm(0.62, 0.22, y); c = mix(c, mn, dk * (part >= 1 && part <= 4 ? 0.95 : 0)); }  // black points on the legs
        if (part === 5 && x > 1.7 && y < 1.8) c = mix(c, S(52, 44, 40), 0.6);   // dark muzzle
        if (v === 0 && part === 5 && x > 1.5 && Math.abs(z) < 0.045 && ny > 0.1) c = S(232, 228, 220);  // blaze
        if (v === 0 && part >= 1 && part <= 4 && y < 0.2) c = S(228, 224, 216); // socks
        return c;
      }
    }
  };
  const B = new Builder(color), HP = [0.85, 1.38, 0], NK = { len: 0.9 };
  B.add(bodyTube([[-1.0, 1.44, 1.1, 0.19], [-0.9, 1.53, 1.0, 0.27], [-0.6, 1.52, 0.91, 0.3], [-0.2, 1.44, 0.85, 0.27], [0.2, 1.46, 0.75, 0.27], [0.55, 1.56, 0.75, 0.27], [0.85, 1.52, 0.88, 0.22], [1.02, 1.46, 0.99, 0.17], [1.1, 1.4, 1.1, 0.12]]), 'body', 0);
  // neck and head
  const neckC = [[0.8, 1.34, 0, 0.27], [1.02, 1.58, 0, 0.22], [1.22, 1.85, 0, 0.18], [1.37, 2.08, 0, 0.15]];
  B.add(tube({ pts: [[0.8, 1.34, 0], [1.02, 1.58, 0], [1.22, 1.85, 0], [1.37, 2.08, 0], [1.52, 2.0, 0], [1.7, 1.82, 0], [1.9, 1.66, 0]], a: [0.27, 0.22, 0.18, 0.15, 0.15, 0.105, 0.082], b: [0.2, 0.16, 0.13, 0.115, 0.115, 0.085, 0.075], seg: 16, sub: 4, capS: 0.12, capE: 0.05 }), 'body', 5, HP, { len: 1.0, flow: Math.PI + 0.65 });
  B.add(blob([1.5, 1.93, 0], [0.15, 0.15, 0.115], -0.7, 12, 9), 'body', 5, HP, { len: 1.0, flow: -0.7 });
  B.add(blob([1.86, 1.64, 0], [0.095, 0.08, 0.085], -0.7, 10, 8), 'nose', 5, HP, { len: 1.0, flow: -0.7 });
  B.add(blob([1.62, 1.8, 0], [0.17, 0.095, 0.085], -0.75, 12, 8), 'body', 5, HP, { len: 1.0, flow: -0.7 });   // jaw
  for (const s of [-1, 1]) {
    B.add(blob([1.93, 1.68, s * 0.045], [0.02, 0.016, 0.014], -0.7, 6, 5), 'pupil', 5, HP, { len: 1.0 });
    eyeAt(B, [1.5, 1.98, s * 0.108], 0.03, s, 5, HP);
    B.add(tube({ pts: [[1.36, 2.1, s * 0.07], [1.35, 2.18, s * 0.09], [1.36, 2.26, s * 0.1], [1.39, 2.31, s * 0.1]], a: [0.042, 0.05, 0.034, 0.006], b: [0.026, 0.032, 0.022, 0.006], seg: 8, sub: 3, capE: 0.02, up: [1, 0, 0] }), 'body', 5, HP, { len: 1.0, flow: Math.PI / 2 });
  }
  // shoulder and haunch muscle masses
  for (const s of [-1, 1]) {
    B.add(blob([0.6, 1.12, s * 0.185], [0.31, 0.3, 0.095], -0.2, 14, 10), 'body', 0);
    B.add(blob([-0.62, 1.12, s * 0.19], [0.32, 0.28, 0.09], 0.2, 12, 9), 'body', 0);
  }
  // mane: strands along the crest of the neck, falling to one side
  const rm = mulberry32(31 + v), dn = pathAt(neckC, 10);
  for (let i = 0; i < 44; i++) {
    const f = (i >> 1) / 21, row = i & 1, k = Math.round(2 + (dn.length - 5) * f), p = dn[k], tx = dn[k + 1][0] - dn[k - 1][0], ty = dn[k + 1][1] - dn[k - 1][1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
    const bx = p[0] + nx * p[3] * 0.9, by = p[1] + ny * p[3] * 0.9, drop = 0.15 + rm() * 0.1 + 0.05 * f, zz = 0.012 + row * 0.03 + rm() * 0.02;
    B.add(strand([[bx, by, 0], [bx + nx * 0.025, by + ny * 0.025, zz * 0.6], [bx + nx * 0.015 - 0.02, by - 0.01, zz + 0.03], [bx - 0.04, by - drop * 0.55, zz + 0.07], [bx - 0.06 + rm() * 0.02, by - drop, zz + 0.09 + rm() * 0.02]], 0.022, 0.007, 4), 'mane', 5, HP, { len: 1.0, flow: -Math.PI / 2 });
  }
  for (let i = 0; i < 3; i++) B.add(strand([[1.5, 2.08, 0], [1.55, 2.1, 0.01 * i], [1.62, 2.0, 0.01 * i], [1.66, 1.9, 0.012 * i]], 0.03, 0.01), 'mane', 5, HP, { len: 1.0, flow: -Math.PI / 2 });  // forelock
  // legs
  const fore = [[0.62, 1.08, 0.16, 0.11], [0.62, 0.9, 0.125, 0.1], [0.63, 0.74, 0.082, 0.075], [0.64, 0.52, 0.068, 0.065], [0.64, 0.38, 0.046, 0.046], [0.64, 0.21, 0.057, 0.052], [0.65, 0.14, 0.046, 0.044]];
  const hind = [[-0.62, 1.1, 0.21, 0.14], [-0.5, 0.88, 0.15, 0.12], [-0.66, 0.7, 0.085, 0.075], [-0.82, 0.52, 0.072, 0.07], [-0.78, 0.38, 0.047, 0.046], [-0.76, 0.21, 0.057, 0.052], [-0.76, 0.14, 0.046, 0.044]];
  [[0.15, 1, fore, 0.55, 1.1], [-0.15, 2, fore, 0.55, 1.1], [0.16, 3, hind, 0.53, 1.12], [-0.16, 4, hind, 0.53, 1.12]].forEach(([z, id, st, ky, top]) => {
    const pv = [st[0][0], top, z], o = { knee: [st[3][0], ky], flow: -Math.PI / 2 };
    B.add(legTube(st, z), 'body', id, pv, o); B.add(hoofTube(st[6][0], z, 0.145, 0.05, 0.046, { fwd: 0.018 }), 'hoof', id, pv, o);
  });
  // tail brush
  for (let i = 0; i < 12; i++) {
    const jz = (rm() - 0.5) * 0.08, jx = (rm() - 0.5) * 0.04;
    B.add(strand([[-1.0, 1.43, jz * 0.3], [-1.1 + jx, 1.33, jz], [-1.18 + jx, 1.05, jz * 1.4], [-1.2 + jx, 0.72 - rm() * 0.1, jz * 1.6], [-1.19 + jx, 0.45 - rm() * 0.12, jz * 1.7]], 0.032, 0.008), 'brush', 7, [-1.0, 1.43, 0], { len: 1.0, flow: -Math.PI / 2 });
  }
  return { geo: B.build(), len: 2.5, wid: 0.8, radius: 0.8 };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = `
  float dap = vn(P*9.0), dl = vn(P*2.5);
  float dp = smoothstep(0.58, 0.78, dap) * (uVar>1.5 && uVar<2.5 ? 0.3 : 0.07);
  diffuseColor.rgb *= 1.0 - dp + 0.06*(dl-0.5);
  shade *= 0.97 + 0.06*h2;`;

export default {
  id: 'horse',
  build, coat,
  rough: 0.62, bump: 0.0022, sheen: [0.5, 0.46, 0.42],

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'tame': grazes, wanders, flees.  kind 'wild': detects, warns, chases, attacks (detect / aggro / reach in metres, dmg per hit).
  stats: { kind: 'tame', walk: 1.5, run: 5.5, turn: 2.0, r: 0.75, snd: 'whinny', homeR: 70 },
  hp: 100, mass: 1.8, height: 2.2,
  // hit volumes in the body's own frame (x forward, y up): [x, y, radius, isHead]  -  bullets test against these spheres
  hit: [[0.1, 1.35, 0.6], [-0.7, 1.3, 0.5], [1.55, 1.95, 0.3, 1], [0.2, 0.6, 0.35]],
  // where it lives. S.add(kind, count, centre, rMin, rMax, variantFn, homeRadius) / S.wild(kind, count, x, z, rMin, rMax, herd)
  spawn(S) {
    S.add('horse', 2, S.camp, 30, 80, (i) => i, 75);
    if (S.poi.temple) S.add('horse', 2, S.poi.temple, 60, 140, (i) => i + 2, 75);
    if (S.poi.lighthouse) S.add('horse', 2, S.poi.lighthouse, 50, 130, (i) => i + 1, 75);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in horse above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
  model: {
    file: 'horse.glb',
    fit: 'height',
    scale: 1.25,
    anim: { alert: 'Idle', run: 'Trot', gallop: 'Gallop' },
    walkSpeed: 1.6, runSpeed: 5.5, gallopSpeed: 12,
  },
};
