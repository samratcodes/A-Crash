// =====================================================================================================================
//  ELEPHANT  -  everything about this creature lives in this file.
//  A bull / cow elephant that moves in herds and charges when provoked. Has a trunk and ear rig.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - the fur / hide pattern (GLSL snippet, see animal_mat.js for the variables it can use)
//  3. STATS   speed, health, damage, hit volumes, where it spawns
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, tube, blob, Builder, bodyTube, legTube, eyeAt } from '../animal_geo.js';
import { vnoise } from '../noise.js';
const n2 = (x, z, s) => vnoise(x, z, s);

// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = () => {
  const skin = S(122, 111, 103), dust = S(170, 150, 128);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'tusk': return S(232, 222, 196); case 'eye': return S(60, 36, 22); case 'pupil': return [0.002, 0.002, 0.002]; case 'nail': return S(190, 176, 158); case 'brush': return S(40, 34, 30);
      case 'earin': return S(176, 130, 124);
      default: { let c = skin; c = mix(c, dust, sm(1.5, 0.0, y) * 0.55 + 0.12 * n2(x * 2, z * 2 + y, 21)); if (part === 8) c = mix(c, S(160, 122, 116), 0.35); return c; }
    }
  };
  const B = new Builder(color), HP = [1.25, 2.3, 0];
  B.add(bodyTube([[-1.52, 2.48, 1.52, 0.46], [-1.38, 2.68, 1.36, 0.68], [-1.0, 2.8, 1.25, 0.82], [-0.4, 2.74, 1.2, 0.88], [0.2, 2.72, 1.2, 0.88], [0.7, 2.8, 1.27, 0.82], [1.1, 2.74, 1.4, 0.72], [1.4, 2.6, 1.62, 0.55]], { seg: 24, sub: 4, capS: 0.3, capE: 0.2 }), 'body', 0);
  // head
  B.add(tube({ pts: [[1.1, 2.5, 0], [1.45, 2.7, 0], [1.82, 2.52, 0], [2.08, 2.18, 0], [2.2, 1.88, 0]], a: [0.66, 0.74, 0.62, 0.46, 0.32], b: [0.6, 0.68, 0.54, 0.4, 0.28], seg: 22, sub: 4, capS: 0.1 }), 'body', 5, HP, { len: 1.2, bend: 0.5, flow: -0.9 });
  for (const s of [-1, 1]) {
    B.add(blob([1.72, 2.62, s * 0.2], [0.34, 0.26, 0.2], 0, 12, 9), 'body', 5, HP, { len: 1.2, bend: 0.5, flow: -0.9 });   // twin forehead dome
    B.add(blob([1.98, 2.2, s * 0.33], [0.2, 0.3, 0.12], 0, 10, 8), 'body', 5, HP, { len: 1.2, bend: 0.5, flow: -0.9 });    // cheek
    eyeAt(B, [2.0, 2.4, s * 0.425], 0.03, s, 5, HP, 0.2);
    // ear (big floppy fan)
    B.add(tube({ pts: [[1.5, 2.7, s * 0.45], [1.42, 2.56, s * 0.85], [1.28, 2.36, s * 1.2], [1.2, 2.05, s * 1.32]], a: [0.34, 0.6, 0.58, 0.3], b: [0.03, 0.022, 0.018, 0.01], seg: 14, sub: 4, capE: 0.18, up: [0, 1, 0] }), 'body', 8, [1.5, 2.65, s * 0.4], { len: 1.0, flow: Math.PI / 2 });
    // tusk
    B.add(tube({ pts: [[2.1, 1.78, s * 0.2], [2.28, 1.52, s * 0.28], [2.62, 1.26, s * 0.36], [2.98, 1.2, s * 0.4], [3.28, 1.4, s * 0.4]], a: [0.085, 0.075, 0.055, 0.035, 0.012], seg: 10, sub: 4, capE: 0.03, up: [0, 0, 1] }), 'tusk', 5, HP, { len: 1.2, bend: 0.5, flow: -0.9 });
  }
  // trunk (curls from the root, weight grows with distance)
  B.add(tube({ pts: [[2.18, 1.92, 0], [2.34, 1.5, 0], [2.47, 1.06, 0], [2.54, 0.62, 0], [2.5, 0.3, 0], [2.4, 0.15, 0]], a: [0.3, 0.255, 0.205, 0.165, 0.125, 0.095], seg: 18, sub: 4, up: [0, 0, 1], capE: 0.07, rip: [0.055, 70] }), 'body', 6, [2.18, 1.92, 0], { len: 2.0, flow: -Math.PI / 2 });
  B.add(blob([2.4, 0.13, 0], [0.04, 0.03, 0.06], 0, 8, 6), 'nose', 6, [2.18, 1.92, 0], { len: 2.0 });
  // legs: pillars with a toenail row
  const fore = [[0.92, 1.95, 0.4, 0.34], [0.9, 1.45, 0.3, 0.29], [0.9, 0.75, 0.27, 0.26], [0.9, 0.26, 0.3, 0.29], [0.9, 0.12, 0.33, 0.31]];
  const hind = [[-1.0, 2.0, 0.45, 0.38], [-0.94, 1.45, 0.34, 0.31], [-1.0, 0.75, 0.28, 0.27], [-1.0, 0.26, 0.3, 0.29], [-1.0, 0.12, 0.33, 0.31]];
  [[0.52, 1, fore, 1.95], [-0.52, 2, fore, 1.95], [0.54, 3, hind, 2.0], [-0.54, 4, hind, 2.0]].forEach(([z, id, st, top]) => {
    const pv = [st[0][0], top, z], o = { knee: [st[1][0], 0.95], bend: 0.35, flow: -Math.PI / 2 }, px = st[4][0];
    B.add(legTube(st, z, { seg: 14 }), 'body', id, pv, o);
    B.add(blob([px + 0.01, 0.06, z], [0.34, 0.07, 0.32], 0, 14, 8), 'body', id, pv, o);
    for (let c = -2; c <= 2; c++) B.add(blob([px + 0.31, 0.065, z + c * 0.115], [0.04, 0.045, 0.045], 0, 7, 5), 'nail', id, pv, o);
  });
  B.add(tube({ pts: [[-1.55, 2.5, 0], [-1.68, 2.2, 0], [-1.72, 1.7, 0], [-1.72, 1.15, 0]], a: [0.07, 0.05, 0.04, 0.03], seg: 7, sub: 3 }), 'body', 7, [-1.55, 2.5, 0], { len: 1.0, flow: -Math.PI / 2 });
  B.add(blob([-1.72, 1.02, 0], [0.04, 0.16, 0.04], 0, 7, 6), 'brush', 7, [-1.55, 2.5, 0], { len: 1.0, flow: -Math.PI / 2 });
  return { geo: B.build(), len: 4.8, wid: 1.9, radius: 1.5 };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = `
  vec2 wA = worley(P*5.5+3.0);
  float crk = smoothstep(0.0, 0.26, wA.y - wA.x), crk2 = 1.0 - 0.8*smoothstep(0.0,0.5,abs(vn(P*vec3(16.0,16.0,16.0)+1.0)-0.5));
  float limb = step(0.5,vPart)*step(vPart,6.5);
  float rings = vn(vec3(P.x*2.0, P.y*30.0 + vn(P*4.0)*4.0, P.z*2.0));
  float fold = mix(crk, smoothstep(0.25,0.5,rings), limb*0.7);
  gH = (fold - 1.0)*0.85;
  diffuseColor.rgb *= (0.58 + 0.42*fold) * (0.88 + 0.12*crk2) * (0.85 + 0.3*fbm3(P*3.0));
  shade = 1.0;`;

export default {
  id: 'elephant',
  build, coat,
  rough: 0.98, bump: 0.02, sheen: null,

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'tame': grazes, wanders, flees.  kind 'wild': detects, warns, chases, attacks (detect / aggro / reach in metres, dmg per hit).
  stats: { kind: 'wild', walk: 1.6, run: 6.0, turn: 1.7, r: 1.5, detect: 34, aggro: 15, reach: 3.7, dmg: 38, cd: 2.2, lose: 70, stamina: 8, snd: 'trumpet', warn: 'trumpet', homeR: 55 },
  hp: 700, mass: 7, height: 3.4,
  // hit volumes in the body's own frame (x forward, y up): [x, y, radius, isHead]  -  bullets test against these spheres
  hit: [[0, 2.0, 1.1], [-1.0, 2.0, 0.9], [2.2, 2.3, 0.7, 1], [0.2, 0.8, 0.7], [1.3, 2.2, 0.7]],
  scale: (r) => 0.95 + r() * 0.15,            // random size per animal (r() gives 0..1)
  // where it lives. S.add(kind, count, centre, rMin, rMax, variantFn, homeRadius) / S.wild(kind, count, x, z, rMin, rMax, herd)
  spawn(S) {
    const P = S.poi;
    S.wild('elephant', 3, P.temple.x, P.temple.z, 150, 330, true);
    S.wild('elephant', 3, S.anywhere[0], S.anywhere[1], 150, 480, true);
    S.wild('elephant', 2, P.cave.x, P.cave.z, 180, 380, true);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in elephant above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
  model: {
    file: 'elephant.glb',
    scale: 1.5,
  },
};
