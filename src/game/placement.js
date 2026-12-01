// Decides where trees / rocks / bushes / ferns / logs live (deterministic), using the biome control map.
import { mulberry32, fbm, smoothstep, clamp } from './noise.js';
import { world, groundH, normalAt, HALF, CELL, W } from './world.js';

const yieldUI = () => new Promise((r) => setTimeout(r, 0));
function ctrlAt(x, z) {
  const i = clamp(Math.round((x + HALF) / CELL), 0, W - 1), j = clamp(Math.round((z + HALF) / CELL), 0, W - 1), o = (j * W + i) * 4, c = world.ctrl;
  return [c[o] / 255, c[o + 1] / 255, c[o + 2] / 255, c[o + 3] / 255];
}
function nearWater(x, z, h) {
  for (const lk of world.lakes) { const d = Math.hypot(x - lk.x, z - lk.z); if (d < lk.R * 1.75 && h < lk.L + 0.7) return true; }
  return h < 0.6;
}
function inClear(x, z, extra = 0) {
  for (const c of world.clearZones) if (Math.hypot(x - c.x, z - c.z) < c.r + extra) return true;
  return false;
}

export async function placeAll(treeMeta, q, progress = () => { }) {
  const rng = mulberry32(777);
  const T = [], R = [], B = [], F = [], L = [], col = [];
  const nrm = [0, 1, 0];
  const dens = q.vegDensity;
  // ---- trees
  const sp = { spruce: [0, 3], pine: [3, 2], birch: [5, 2], oak: [7, 3] };
  const pick = (kind) => sp[kind][0] + ((rng() * sp[kind][1]) | 0);
  let rowCount = 0;
  for (let gz = -HALF + 24; gz < HALF - 24; gz += 5.5) {
    for (let gx = -HALF + 24; gx < HALF - 24; gx += 5.5) {
      const x = gx + (rng() - 0.5) * 3.8, z = gz + (rng() - 0.5) * 3.8;
      const c = ctrlAt(x, z); if (c[2] > 0.45) continue;   // nothing grows or lies on a road
      let p = Math.pow(c[0], 1.1) * 0.95 * dens;
      p = Math.max(p, c[1] * 0.0055);
      let inGrove = false; for (const gv of world.groves) { const gd = Math.hypot(x - gv.x, z - gv.z); if (gd < gv.hole) { p = 0; } else if (gd < gv.r) { inGrove = true; p = Math.max(p, 0.93 * Math.min(1, (gv.r - gd) / (gv.r * 0.4))); } }
      if (rng() > p) continue;
      const h = groundH(x, z);
      if (h < 2.4 || nearWater(x, z, h)) continue;
      normalAt(x, z, 1.5, nrm); if (nrm[1] < 0.8) continue;
      if (inClear(x, z, 3)) continue;
      const sn = fbm(x * 0.0055 + 3, z * 0.0055 - 7, 3, 5), alt = h + (fbm(x * 0.01, z * 0.01, 2, 6) - 0.5) * 40;
      let kind;
      const r = rng();
      if (alt > 70) kind = r < 0.72 ? 'spruce' : 'pine';
      else if (sn > 0.56) kind = r < 0.55 ? 'spruce' : r < 0.85 ? 'pine' : r < 0.93 ? 'birch' : 'oak';
      else if (sn < 0.42) kind = r < 0.45 ? 'oak' : r < 0.88 ? 'birch' : r < 0.95 ? 'spruce' : 'pine';
      else kind = r < 0.28 ? 'spruce' : r < 0.45 ? 'pine' : r < 0.7 ? 'birch' : 'oak';
      const dino = x > 0;        // the lost world: a lusher, broad-leaved jungle of giant trees
      if (dino) { const q = rng(); kind = q < 0.46 ? 'oak' : q < 0.74 ? 'pine' : q < 0.86 ? 'birch' : 'spruce'; }
      if (c[0] < 0.15) kind = rng() < 0.7 ? 'oak' : 'birch'; // lone meadow trees
      const v = pick(kind);
      let s = 0.78 + rng() * 0.5; if (alt > 60) s *= 0.85; if (dino) s *= 1.22 + rng() * 0.18;
      T.push(x, h - 0.12, z, rng() * 6.283, s, v);
      col.push(x, z, treeMeta[v].trunkR * s * 0.95 + 0.1, 99);
    }
    if (++rowCount % 12 === 0) { progress(0.1 * rowCount / 370, 'Planting forests'); await yieldUI(); }
  }
  // ---- rocks
  const addRock = (x, z, h, s) => {
    const v = (rng() * 5) | 0;
    R.push(x, h - 0.05, z, rng() * 6.283, s, v);
    if (s > 0.8) col.push(x, z, s * 0.82, s * 0.8);
  };
  for (let gz = -HALF + 20; gz < HALF - 20; gz += 7) for (let gx = -HALF + 20; gx < HALF - 20; gx += 7) {
    const x = gx + (rng() - 0.5) * 6, z = gz + (rng() - 0.5) * 6;
    const h = groundH(x, z);
    if (h < -0.5 || inClear(x, z, 2)) continue;
    const c = ctrlAt(x, z); if (c[2] > 0.45) continue;   // nothing grows or lies on a road
    let p = 0, s = 0.5 + rng() * 0.9;
    const steep = 1 - normalAt(x, z, 2, nrm)[1];
    // boulders come in loose clusters (rock falls, outcrops) instead of a uniform sprinkle over every slope
    const cl = smoothstep(0.5, 0.68, fbm(x * 0.024 + 5, z * 0.024 - 9, 3, 12));
    if (steep > 0.2) { p = Math.min(0.2, steep * 0.34) * (0.12 + 1.25 * cl); s = 0.8 + rng() * 1.8 + steep * 1.6; }
    else if (h < 2.8) p = 0.03;
    else if (h > 108) { p = 0.09 * (0.2 + cl); s = 0.8 + rng() * 1.6; }
    else p = (0.007 + c[0] * 0.012) * (0.3 + cl);
    if (nearWater(x, z, h) && h > 0.2 && h < 1.5 + 0.0) p *= 0.5;
    if (rng() > p) continue;
    if (rng() < 0.03) s *= 2.0;
    addRock(x, z, h, s);
  }
  progress(0.13, 'Scattering rocks'); await yieldUI();
  // ---- bushes
  for (let gz = -HALF + 20; gz < HALF - 20; gz += 4.5) for (let gx = -HALF + 20; gx < HALF - 20; gx += 4.5) {
    const x = gx + (rng() - 0.5) * 4, z = gz + (rng() - 0.5) * 4;
    const c = ctrlAt(x, z); if (c[2] > 0.45) continue;   // nothing grows or lies on a road
    const p = (c[0] * 0.2 + c[1] * 0.012) * dens;
    if (rng() > p) continue;
    const h = groundH(x, z);
    if (h < 2.6 || nearWater(x, z, h) || inClear(x, z, 2)) continue;
    if (normalAt(x, z, 1.5, nrm)[1] < 0.82) continue;
    B.push(x, h - 0.05, z, rng() * 6.283, 0.8 + rng() * 0.9, (rng() * 3) | 0);
  }
  // ---- ferns
  for (let gz = -HALF + 20; gz < HALF - 20; gz += 2.6) for (let gx = -HALF + 20; gx < HALF - 20; gx += 2.6) {
    const x = gx + (rng() - 0.5) * 2.6, z = gz + (rng() - 0.5) * 2.6;
    const c = ctrlAt(x, z); if (c[2] > 0.45) continue;   // nothing grows or lies on a road
    const dnF = x > 0;
    if (c[0] < (dnF ? 0.12 : 0.25)) continue;
    const clump = fbm(x * 0.07 + 11, z * 0.07 - 3, 2, 8);
    const p = Math.min(0.95, c[0] * smoothstep(dnF ? 0.3 : 0.42, dnF ? 0.5 : 0.62, clump) * (dnF ? 1.5 : 0.75) * dens);
    if (rng() > p) continue;
    const h = groundH(x, z);
    if (h < 2.8 || nearWater(x, z, h) || inClear(x, z, 1)) continue;
    F.push(x, h - 0.03, z, rng() * 6.283, (0.7 + rng() * 0.7) * (dnF ? 1.55 : 1), (rng() * 2) | 0);
  }
  progress(0.16, 'Growing undergrowth'); await yieldUI();
  // ---- logs & stumps
  for (let gz = -HALF + 20; gz < HALF - 20; gz += 17) for (let gx = -HALF + 20; gx < HALF - 20; gx += 17) {
    const x = gx + (rng() - 0.5) * 15, z = gz + (rng() - 0.5) * 15;
    const c = ctrlAt(x, z); if (c[2] > 0.45) continue;   // nothing grows or lies on a road
    if (rng() > c[0] * 0.3) continue;
    const h = groundH(x, z);
    if (h < 3 || nearWater(x, z, h) || inClear(x, z, 3)) continue;
    if (normalAt(x, z, 2, nrm)[1] < 0.88) continue;
    const v = rng() < 0.6 ? (rng() * 3) | 0 : 3 + ((rng() * 2) | 0);
    L.push(x, h - 0.04, z, rng() * 6.283, 0.9 + rng() * 0.4, v);
  }
  return { trees: new Float32Array(T), rocks: new Float32Array(R), bushes: new Float32Array(B), ferns: new Float32Array(F), logs: new Float32Array(L), colliders: new Float32Array(col) };
}
