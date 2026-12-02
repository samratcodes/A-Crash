// =====================================================================================================================
//  WOLF  -  everything about this creature lives in this file.
//  A grey wolf. Only appears as a story guard pack (see story.js); it has no random spawn.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - the fur / hide pattern (GLSL snippet, see animal_mat.js for the variables it can use)
//  3. STATS   speed, health, damage, hit volumes, where it spawns
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, tube, blob, Builder, bodyTube, legTube, eyeAt } from '../animal_geo.js';


// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = () => {
  const orange = S(122, 112, 100), white = S(222, 216, 204), black = S(24, 22, 20);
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
  B.add(tube({ pts: [[0.7, 0.96, 0], [0.95, 0.98, 0], [1.16, 0.99, 0], [1.33, 0.96, 0], [1.56, 0.9, 0], [1.86, 0.83, 0]], a: [0.2, 0.2, 0.18, 0.16, 0.085, 0.056], b: [0.17, 0.19, 0.19, 0.17, 0.1, 0.07], seg: 16, sub: 4, capS: 0.12, capE: 0.05 }), 'body', 5, HP, { len: 0.7, flow: -0.45 });
  B.add(blob([1.3, 0.92, 0], [0.16, 0.15, 0.17], 0, 12, 9), 'body', 5, HP, { len: 0.7, flow: -0.45 });
  B.add(blob([1.72, 0.79, 0], [0.1, 0.05, 0.07], -0.25, 10, 8), 'body', 5, HP, { len: 0.7, flow: -0.45 });    // chin
  B.add(blob([1.89, 0.85, 0], [0.036, 0.03, 0.045], -0.2, 8, 6), 'nose', 5, HP, { len: 0.7 });
  for (const s of [-1, 1]) {
    B.add(blob([1.74, 0.85, s * 0.045], [0.06, 0.04, 0.045], 0, 10, 7), 'body', 5, HP, { len: 0.7, flow: -0.45 });  // whisker pads
    eyeAt(B, [1.44, 0.99, s * 0.148], 0.022, s, 5, HP, 0.5);
    B.add(blob([1.1, 1.22, s * 0.13], [0.03, 0.12, 0.065], 0.12 * s, 10, 8), 'ear', 5, HP, { len: 0.7, flow: Math.PI / 2 });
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
  B.add(tube({ pts: tp, a: [0.08, 0.1, 0.115, 0.115, 0.095, 0.06], seg: 8, sub: 3, capE: 0.06 }), 'body', 7, [-0.9, 0.95, 0], { len: 1.6, flow: Math.PI + 0.3 });
  return { geo: B.build(), len: 2.3, wid: 0.7, radius: 0.7 };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = `
  float g1 = hairN(P+9.1, flowA, 4.0, 38.0), g2 = hairN(P, flowA, 7.0, 95.0);
  float saddle = smoothstep(0.05, 0.6, vObjN.y) * (1.0 - step(0.5, vPart) * 0.6) * smoothstep(0.3, 0.62, fbm3(P*2.4+2.0));
  diffuseColor.rgb *= 0.68 + 0.7*fbm3(P*6.0) * (0.6+0.4*g1);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.52,0.48,0.44), saddle);
  diffuseColor.rgb += vec3(0.045,0.04,0.03)*smoothstep(0.55,0.9,g2)*fHi;
  shade *= 0.9 + 0.2*g1;`;

export default {
  id: 'wolf',
  build, coat,
  rough: 0.9, bump: 0.005, sheen: [0.5, 0.48, 0.45],

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'tame': grazes, wanders, flees.  kind 'wild': detects, warns, chases, attacks (detect / aggro / reach in metres, dmg per hit).
  stats: { kind: 'wild', walk: 1.7, run: 9.6, turn: 4.6, r: 0.55, detect: 48, aggro: 28, reach: 1.9, dmg: 10, cd: 0.8, lose: 100, stamina: 10, snd: 'howl', warn: 'growl' },
  hp: 75, mass: 0.8, height: 1.0,
  // hit volumes in the body's own frame (x forward, y up): [x, y, radius, isHead]  -  bullets test against these spheres
  hit: [[0.0, 0.75, 0.45], [-0.8, 0.78, 0.38], [1.55, 0.95, 0.26, 1], [-1.8, 0.7, 0.2], [0, 0.3, 0.3]],
  scale: (r) => 0.78 + r() * 0.1,            // random size per animal (r() gives 0..1)
  // where it lives. S.add(kind, count, centre, rMin, rMax, variantFn, homeRadius) / S.wild(kind, count, x, z, rMin, rMax, herd)
  spawn(S) {
    // no random spawn: appears through the story (story.js)
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in wolf above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
  // "Grey Wolf Rebuilt" by kenchoo, from "Grey Wolf" by Xfdfgd (Sketchfab, CC-BY 4.0), via github.com/miskibin/warbell - see public/models/README.txt
  model: {
    file: 'wolf_grey.glb',
    fit: 'height',
    size: 1.3,          // ~0.95 m at the head after the per-wolf size; nose-to-tail then matches the built-in hit spheres
    facing: '+z',
    anim: { idle: 'Idle', walk: 'Walk', run: ['Run', 'Trot'], attack: 'Attack' },
    walkSpeed: 1.7, runSpeed: 9.0,
    brightness: 1.3,     // the scan is very dark; a grey wolf in daylight is a light grey-brown
  },
};
