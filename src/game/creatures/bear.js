// =====================================================================================================================
//  BEAR  -  everything about this creature lives in this file.
//  A brown bear that rears up to strike.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - the fur / hide pattern (GLSL snippet, see animal_mat.js for the variables it can use)
//  3. STATS   speed, health, damage, hit volumes, where it spawns
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, tube, blob, Builder, bodyTube, legTube, eyeAt } from '../animal_geo.js';


// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = () => {
  const fur = S(126, 84, 50), snout = S(176, 138, 96);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'eye': return S(92, 58, 22); case 'pupil': return [0.002, 0.002, 0.002]; case 'nose': return S(14, 12, 12); case 'claw': return S(120, 104, 84); case 'paw': return S(44, 28, 18);
      default: {
        let c = fur; const hump = sm(1.25, 1.5, y) * (part === 0 ? 1 : 0.5); c = mix(c, S(150, 106, 66), hump * 0.55);
        if (part === 5) {                                   // the face: a pale muzzle, lighter brows over the eyes, dark ear tips
          c = mix(c, snout, sm(1.4, 1.56, x) * 0.9);
          c = mix(c, S(158, 116, 74), sm(0.09, 0.0, Math.hypot(x - 1.48, y - 1.3, Math.abs(z) - 0.17)) * 0.7);
          if (y > 1.47 && x < 1.3) c = mix(c, S(48, 30, 20), 0.75);
        }
        c = mix(c, S(110, 72, 44), sm(1.0, 0.55, y) * (part === 0 ? 0.55 : 0));     // belly and flanks a shade darker than the back
        if (part >= 1 && part <= 4) c = mix(c, S(86, 56, 34), sm(0.5, 0.1, y));
        return c;
      }
    }
  };
  const B = new Builder(color), HP = [0.85, 1.22, 0];
  B.add(bodyTube([[-0.94, 1.1, 0.74, 0.24], [-0.8, 1.15, 0.67, 0.33], [-0.4, 1.17, 0.6, 0.38], [0.0, 1.25, 0.58, 0.4], [0.4, 1.47, 0.6, 0.4], [0.75, 1.4, 0.74, 0.34], [1.0, 1.3, 0.9, 0.26]], { seg: 20 }), 'body', 0);
  B.add(tube({ pts: [[0.75, 1.26, 0], [1.0, 1.29, 0], [1.2, 1.28, 0], [1.38, 1.23, 0], [1.58, 1.13, 0], [1.74, 1.06, 0]], a: [0.3, 0.3, 0.28, 0.26, 0.14, 0.1], b: [0.29, 0.3, 0.29, 0.26, 0.15, 0.1], seg: 16, sub: 4, capS: 0.12, capE: 0.05 }), 'body', 5, HP, { len: 0.8, flow: -0.4 });
  B.add(blob([1.3, 1.22, 0], [0.16, 0.19, 0.19], 0, 14, 10), 'body', 5, HP, { len: 0.8, flow: -0.4 });
  B.add(blob([1.66, 1.0, 0], [0.18, 0.06, 0.08], -0.15, 10, 7), 'body', 5, HP, { len: 0.8, flow: -0.4 });   // chin
  B.add(blob([1.78, 1.07, 0], [0.045, 0.04, 0.06], -0.2, 8, 6), 'nose', 5, HP, { len: 0.8 });
  for (const s of [-1, 1]) {
    eyeAt(B, [1.5, 1.25, s * 0.185], 0.031, s, 5, HP, 0.5);
    B.add(blob([1.17, 1.48, s * 0.19], [0.045, 0.085, 0.085], 0, 10, 8), 'body', 5, HP, { len: 0.8, flow: Math.PI / 2 });
  }
  const fore = [[0.55, 0.9, 0.24, 0.17], [0.55, 0.7, 0.19, 0.15], [0.6, 0.44, 0.145, 0.125], [0.62, 0.2, 0.125, 0.115], [0.63, 0.09, 0.125, 0.115]];
  const hind = [[-0.55, 0.9, 0.27, 0.19], [-0.44, 0.7, 0.21, 0.16], [-0.58, 0.44, 0.155, 0.135], [-0.6, 0.2, 0.125, 0.115], [-0.6, 0.09, 0.125, 0.115]];
  [[0.24, 1, fore, 0.5, 1.0], [-0.24, 2, fore, 0.5, 1.0], [0.25, 3, hind, 0.5, 1.0], [-0.25, 4, hind, 0.5, 1.0]].forEach(([z, id, st, ky, top]) => {
    const pv = [st[0][0], top, z], o = { knee: [st[2][0], ky], flow: -Math.PI / 2 }, px = st[4][0], hindLeg = id >= 3;
    B.add(legTube(st, z, { seg: 11 }), 'body', id, pv, o);
    B.add(blob([px + (hindLeg ? 0.06 : 0.07), 0.055, z], hindLeg ? [0.24, 0.065, 0.125] : [0.17, 0.065, 0.125], 0, 12, 8), 'paw', id, pv, o);
    const fx = px + (hindLeg ? 0.3 : 0.23);
    for (let c = -2; c <= 2; c++) B.add(tube({ pts: [[fx, 0.05, z + c * 0.05], [fx + 0.04, 0.035, z + c * 0.055], [fx + 0.065, 0.012, z + c * 0.058]], a: [0.014, 0.01, 0.004], seg: 5, sub: 1, capE: 0.012 }), 'claw', id, pv, o);
  });
  B.add(blob([-1.0, 1.15, 0], [0.09, 0.08, 0.07], 0, 8, 6), 'body', 7, [-0.95, 1.15, 0], { len: 0.2 });
  return { geo: B.build(), len: 2.3, wid: 1.0, radius: 0.9 };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = `
  float g1 = hairN(P+9.1, flowA, 4.0, 38.0), g2 = hairN(P, flowA, 7.0, 95.0);
  diffuseColor.rgb *= 0.74 + 0.6*fbm3(P*5.0) * (0.6+0.4*g1);
  diffuseColor.rgb += vec3(0.05,0.03,0.015)*smoothstep(0.55,0.9,g2)*fHi*(0.5+0.5*h2);
  shade *= 0.9 + 0.2*g1;`;

export default {
  id: 'bear',
  build, coat,
  rough: 0.92, bump: 0.0065, sheen: [0.55, 0.42, 0.3],

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'tame': grazes, wanders, flees.  kind 'wild': detects, warns, chases, attacks (detect / aggro / reach in metres, dmg per hit).
  stats: { kind: 'wild', walk: 1.3, run: 7.8, turn: 3.2, r: 0.9, detect: 38, aggro: 20, reach: 2.9, dmg: 44, cd: 1.3, lose: 80, stamina: 9, snd: 'bear', warn: 'bear' },
  hp: 400, mass: 2.6, height: 1.6,
  // hit volumes in the body's own frame (x forward, y up): [x, y, radius, isHead]  -  bullets test against these spheres
  hit: [[0.0, 1.0, 0.6], [-0.6, 0.95, 0.5], [1.45, 1.2, 0.32, 1], [0.1, 0.4, 0.35]],
  // where it lives. S.add(kind, count, centre, rMin, rMax, variantFn, homeRadius) / S.wild(kind, count, x, z, rMin, rMax, herd)
  spawn(S) {
    const P = S.poi;
    S.wild('bear', 1, P.cave.x, P.cave.z, 60, 140);
    S.wild('bear', 1, P.jungle.x, P.jungle.z, 40, 150);
    S.wild('bear', 2, S.anywhere[0], S.anywhere[1], 150, 480);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in bear above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
  model: {
    file: 'bear.glb',
    size: 3.4,
    brightness: 1.5, fill: 4.5,        // the Kodiak's coat texture is very dark: lift it, and let the sky light its shaded side
    anim: { attack: 'Roar', alert: 'Roar' },
  },
};
