// =====================================================================================================================
//  TIGER  -  everything about this creature lives in this file.
//  A territorial tiger that lives in the jungle and defends it.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - the fur / hide pattern (GLSL snippet, see animal_mat.js for the variables it can use)
//  3. STATS   speed, health, damage, hit volumes, where it spawns
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, tube, blob, Builder, bodyTube, legTube, eyeAt } from '../animal_geo.js';


// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = () => {
  const orange = S(206, 98, 22), white = S(238, 230, 214), black = S(18, 14, 10);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'eye': return S(214, 168, 40); case 'pupil': return [0.002, 0.002, 0.002]; case 'nose': return S(210, 130, 124); case 'claw': return S(228, 220, 200); case 'brush': return black;
      default: {
        let c = mix(orange, white, sm(0.0, -0.55, ny));
        if (part >= 1 && part <= 4) c = mix(c, white, sm(0.2, 0.9, -Math.sign(z) * nz) * 0.85 * sm(0.75, 0.45, y));   // pale inner legs
        if (part >= 1 && part <= 4 && y < 0.1) c = mix(c, white, 0.3);
        if (part === 5 && x > 1.25) c = mix(c, white, 0.55 * sm(0.0, -0.4, ny) + 0.85 * sm(0.04, 0.0, Math.abs(z) - 0.1 + ny * 0.1)); // muzzle & cheeks
        if (tag === 'ear') c = mix(black, orange, 0.1);
        return c;
      }
    }
  };
  const B = new Builder(color), HP = [0.8, 0.97, 0];
  B.add(bodyTube([[-0.92, 0.99, 0.66, 0.14], [-0.8, 1.01, 0.6, 0.19], [-0.45, 1.0, 0.55, 0.22], [-0.05, 0.98, 0.5, 0.23], [0.3, 1.03, 0.45, 0.25], [0.66, 1.01, 0.5, 0.23], [0.9, 0.97, 0.62, 0.18], [1.0, 0.95, 0.7, 0.14]], { seg: 18 }), 'body', 0);
  B.add(tube({ pts: [[0.7, 0.96, 0], [0.95, 0.98, 0], [1.16, 0.99, 0], [1.33, 0.96, 0], [1.5, 0.88, 0], [1.64, 0.82, 0]], a: [0.21, 0.22, 0.21, 0.2, 0.12, 0.085], b: [0.19, 0.21, 0.23, 0.22, 0.14, 0.1], seg: 16, sub: 4, capS: 0.12, capE: 0.05 }), 'body', 5, HP, { len: 0.7, flow: -0.45 });
  B.add(blob([1.3, 0.92, 0], [0.16, 0.15, 0.17], 0, 12, 9), 'body', 5, HP, { len: 0.7, flow: -0.45 });
  B.add(blob([1.52, 0.8, 0], [0.12, 0.075, 0.11], -0.25, 10, 8), 'body', 5, HP, { len: 0.7, flow: -0.45 });    // chin
  B.add(blob([1.66, 0.84, 0], [0.04, 0.032, 0.055], -0.2, 8, 6), 'nose', 5, HP, { len: 0.7 });
  for (const s of [-1, 1]) {
    B.add(blob([1.58, 0.84, s * 0.06], [0.07, 0.05, 0.065], 0, 10, 7), 'body', 5, HP, { len: 0.7, flow: -0.45 });  // whisker pads
    eyeAt(B, [1.43, 0.98, s * 0.168], 0.026, s, 5, HP, 0.5);
    B.add(blob([1.1, 1.16, s * 0.15], [0.03, 0.075, 0.07], 0, 10, 8), 'ear', 5, HP, { len: 0.7, flow: Math.PI / 2 });
  }
  const fore = [[0.52, 0.8, 0.17, 0.14], [0.5, 0.6, 0.12, 0.105], [0.52, 0.38, 0.078, 0.074], [0.54, 0.2, 0.068, 0.066], [0.55, 0.09, 0.074, 0.07]];
  const hind = [[-0.55, 0.82, 0.2, 0.16], [-0.44, 0.62, 0.145, 0.115], [-0.58, 0.4, 0.088, 0.074], [-0.6, 0.2, 0.068, 0.064], [-0.58, 0.09, 0.074, 0.07]];
  [[0.18, 1, fore, 0.3, 0.9], [-0.18, 2, fore, 0.3, 0.9], [0.19, 3, hind, 0.34, 0.93], [-0.19, 4, hind, 0.34, 0.93]].forEach(([z, id, st, ky, top], i) => {
    const pv = [st[0][0], top, z], o = { knee: [st[2][0], ky], flow: -Math.PI / 2 }, px = st[4][0];
    B.add(legTube(st, z, { seg: 10 }), 'body', id, pv, o);
    B.add(blob([px + 0.07, 0.045, z], [0.115, 0.048, 0.075], 0, 10, 7), 'body', id, pv, o);
    for (const dz of [-0.04, 0, 0.04]) B.add(tube({ pts: [[px + 0.17, 0.03, z + dz], [px + 0.2, 0.015, z + dz]], a: [0.009, 0.004], seg: 5, sub: 1, capE: 0.01 }), 'claw', id, pv, o);
  });
  const tp = [[-0.9, 0.95, 0], [-1.2, 0.9, 0.02], [-1.55, 0.74, 0.03], [-1.9, 0.56, 0.0], [-2.2, 0.55, -0.03], [-2.4, 0.66, -0.03]];
  B.add(tube({ pts: tp, a: [0.06, 0.055, 0.05, 0.05, 0.048, 0.04], seg: 8, sub: 3, capE: 0.05 }), 'body', 7, [-0.9, 0.95, 0], { len: 1.6, flow: Math.PI + 0.3 });
  return { geo: B.build(), len: 2.3, wid: 0.7, radius: 0.7 };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = `
  float legM = step(0.5,vPart)*step(vPart,4.5);
  float hd = step(4.5,vPart)*step(vPart,5.5)*smoothstep(1.12,1.3,vObj.x);
  float tl = step(6.5,vPart)*step(vPart,7.5);
  float warp = fbm3(P*2.3)*1.5 + fbm3(P*6.0)*0.35;
  float cb = P.x*8.6 + warp*2.5 + P.y*1.6;
  float cl = P.y*12.0 + warp*2.0 + P.x*2.0;
  float ch = P.y*17.0 + P.z*10.0 + warp*1.5;
  float cr = P.x*15.0 + warp*0.4;
  float cc = mix(mix(mix(cb, cl, legM), ch, hd), cr, tl);
  float belly = smoothstep(0.0, -0.5, vObjN.y);
  float w = 0.20 + 0.3*fbm3(P*3.1+4.0) - 0.16*belly - 0.05*legM + 0.05*tl;
  float st = 1.0 - smoothstep(w, w+0.1, abs(sin(cc)));
  float st2 = (1.0 - smoothstep(w*0.6, w*0.6+0.1, abs(sin(cc*2.3 + warp*3.0)))) * smoothstep(0.48, 0.7, fbm3(P*4.0+9.0));
  float stripe = max(st, st2*0.9) * (1.0 - belly*0.9);
  stripe = max(stripe, tl*step(vObj.x,-2.25));
  stripe *= 0.9 + 0.1*h1;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006,0.005,0.004), stripe*0.96);
  shade *= (1.0 - 0.25*stripe);`;

export default {
  id: 'tiger',
  build, coat,
  rough: 0.8, bump: 0.004, sheen: [0.6, 0.45, 0.28],

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'tame': grazes, wanders, flees.  kind 'wild': detects, warns, chases, attacks (detect / aggro / reach in metres, dmg per hit).
  stats: { kind: 'wild', walk: 1.5, run: 10.2, turn: 4.4, r: 0.7, detect: 46, aggro: 25, reach: 2.5, dmg: 30, cd: 0.9, lose: 85, stamina: 7, snd: 'roar', warn: 'growl' },
  hp: 260, mass: 1.6, height: 1.2,
  // hit volumes in the body's own frame (x forward, y up): [x, y, radius, isHead]  -  bullets test against these spheres
  hit: [[0.0, 0.75, 0.45], [-0.8, 0.78, 0.38], [1.4, 0.95, 0.28, 1], [-1.8, 0.7, 0.2], [0, 0.3, 0.3]],
  // where it lives. S.add(kind, count, centre, rMin, rMax, variantFn, homeRadius) / S.wild(kind, count, x, z, rMin, rMax, herd)
  spawn(S) {
    const P = S.poi;
    S.wild('tiger', 1, P.temple.x, P.temple.z, 65, 150);
    S.wild('tiger', 1, P.cave.x, P.cave.z, 70, 160);
    S.wild('tiger', 2, S.anywhere[0], S.anywhere[1], 150, 480);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in tiger above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
  model: {
    file: 'tiger.glb',
    fit: 'height',
    size: 0.86,           // the file's rest pose is crouched: this gives a back about 1 m high and 2.2 m nose to rump, a big male
    yaw: 90,
    // it only lies down while you are far away; near you it stands (the walk pose, held still) instead of popping up from the ground
    anim: { idle: null, rest: 'Idle_Lie Prone', walk: 'Walk', run: 'Run', attack: 'Attack', graze: 'Eat' },
    walkSpeed: 1.5, runSpeed: 9.5,
    brightness: 1.15,
  },
};
