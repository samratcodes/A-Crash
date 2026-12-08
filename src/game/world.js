// Procedural island: heightmap, lakes, points of interest, biome control map.
import { mulberry32, smoothstep, lerp, clamp, fbm, fbmErode, ridged, vnoise, hash2 } from './noise.js';
import { planChain, bestCands, segDist } from './layout.js';

export const S = 1920;            // world size (m): two compact islands side by side (Verdant Isle in the west, the dinosaur world in the east)
export const CELL = 2;            // heightmap cell size (m)
export const W = S / CELL + 1;    // samples per side (961)
export const HALF = S / 2;
export const MAIN = { x: -480, z: 0, R: 400 };     // main island centre / radius
export const DINO = { x: 470, z: 0, R: 285 };      // dinosaur island centre / radius
const U = 0.5;                                      // main island scale relative to the original layout
const V = 0.8;                                      // dinosaur island scale
export const SEA = 0;

const yieldUI = () => new Promise((r) => setTimeout(r, 0));

export const world = {
  S, W, CELL, HALF,
  heights: new Float32Array(W * W),
  ctrl: new Uint8Array(W * W * 4),   // R forest, G grass density, B dirt/path, A flowers
  lakes: [],
  pois: {},
  groves: [],                        // {x,z,r,hole}: dense hand-placed forest pockets
  clearZones: [],                    // {x,z,r} where vegetation is cleared
  extras: [],                        // extra ruins / buildings {id,kind,name,dim,x,z,y,yaw,R}
  paths: [],                         // polylines
  roads: [],                         // dirt roads between the story's places: polylines [[x, z], ...] (drawn on the ground and on the map)
  roadMask: null,                    // Uint8Array(W * W): how much of each cell is road (0..255)
  volcanoes: [],                     // {x,z,Rb,Rr,Rl,rimH,b0,lavaY,flows:[[x,z]...]}
  dino: {},                          // dinosaur island landmarks
};

// ------------------------------------------------------------------ raw terrain
function mainHeight(X, Z) {
  const x = (X - MAIN.x) / U, z = (Z - MAIN.z) / U;      // original island coordinates
  const wx = x + (fbm(x * 0.0016 + 3.1, z * 0.0016 + 7.7, 3, 11) - 0.5) * 460;
  const wz = z + (fbm(x * 0.0016 - 9.2, z * 0.0016 + 1.3, 3, 12) - 0.5) * 460;
  const r = Math.hypot(wx, wz) / 1024;
  const coastN = (fbm(x * 0.0048, z * 0.0048, 3, 13) - 0.5) * 0.2;
  const d = r + coastN;
  const I = smoothstep(0.9, 0.34, d);
  const hills = fbmErode(x * 0.0026, z * 0.0026, 6, 21);                  // ~0..0.55
  const mNoise = fbm(x * 0.0012 + 40, z * 0.0012 - 20, 4, 31);
  const mc = Math.exp(-(((x + 260) ** 2) + ((z + 330) ** 2)) / (560 * 560));
  const mc2 = Math.exp(-(((x - 420) ** 2) + ((z + 120) ** 2)) / (330 * 330));
  const mMask = smoothstep(0.32, 0.8, Math.max(mc, mc2 * 0.7) * 1.1 + (mNoise - 0.5) * 0.7);
  const mt = ridged(x * 0.0021, z * 0.0021, 7, 41);
  const rolling = (fbm(X * 0.012, Z * 0.012, 3, 51) - 0.5) * 5;
  const land = 9 + hills * 36 + rolling * 0.8 + mMask * mt * 150;
  let h = -34 + I * (land + 34);
  const f = 0.5 + 0.5 * smoothstep(0, 9, Math.abs(h));     // gentler shores
  if (Math.abs(h) < 9) h *= f;
  return h;
}
// The past: the same island, 66 million years ago. Its land is the main island's own shape, scaled down to fit (DS) and lowered a little
// (DH), so the coast, the hills and the mountains are where you know them; the volcano, the lake and the portal (the temple) are put on
// the same spots further down (generateWorld: 'the dinosaur island').
export const DS = DINO.R / MAIN.R, DH = 0.78;
export const toPast = (x, z) => ({ x: DINO.x + (x - MAIN.x) * DS, z: DINO.z + (z - MAIN.z) * DS });
function dinoHeight(X, Z) {
  return mainHeight(MAIN.x + (X - DINO.x) / DS, MAIN.z + (Z - DINO.z) / DS) * DH;
}
function baseHeight(x, z) {
  if (Math.hypot(x - MAIN.x, z - MAIN.z) < 540) return mainHeight(x, z);
  if (Math.hypot(x - DINO.x, z - DINO.z) < 450) return dinoHeight(x, z);
  return -34;
}

// ---- layout of the hidden cave (local frame: u runs into the hillside, v is lateral; floor y = 0)
export const CAVE_LEN = 44;
export function caveShape(u) {
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const v = 5.5 * sm(8, 26, u) - 1.2 * Math.sin(u * 0.21) * sm(2, 8, u);
  const s = Math.sqrt(Math.max(0, 1 - ((u - 34) / 10) ** 2)), inCh = u > 24 ? s : 0;
  const wCor = (2.1 + 0.35 * Math.sin(u * 0.55) * sm(2, 6, u)) * (1 - sm(30, 36, u)), hCor = (3.5 + 0.35 * Math.sin(u * 0.4 + 1)) * (1 - 0.0 * u);
  const w = Math.max(wCor, 8.9 * inCh), hh = Math.max(hCor * (1 - sm(30, 36, u)), 7.2 * inCh);
  return { v, w, h: hh };
}
function flatten(hm, cx, cz, h0, r1, r2) {
  const i0 = Math.max(0, Math.floor((cx - r2 + HALF) / CELL)), i1 = Math.min(W - 1, Math.ceil((cx + r2 + HALF) / CELL));
  const j0 = Math.max(0, Math.floor((cz - r2 + HALF) / CELL)), j1 = Math.min(W - 1, Math.ceil((cz + r2 + HALF) / CELL));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF;
    const d = Math.hypot(x - cx, z - cz);
    if (d > r2) continue;
    const w = 1 - smoothstep(r1, r2, d);
    hm[j * W + i] = lerp(hm[j * W + i], h0, w);
  }
}

function carveLake(hm, lk) {
  const { x: cx, z: cz, R, L } = lk;
  const depth = 5.5;
  const i0 = Math.max(0, Math.floor((cx - R * 2.1 + HALF) / CELL)), i1 = Math.min(W - 1, Math.ceil((cx + R * 2.1 + HALF) / CELL));
  const j0 = Math.max(0, Math.floor((cz - R * 2.1 + HALF) / CELL)), j1 = Math.min(W - 1, Math.ceil((cz + R * 2.1 + HALF) / CELL));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF;
    const d = Math.hypot(x - cx, z - cz);
    const shapeN = 1 + (fbm(x * 0.012 + cx, z * 0.012 + cz, 3, 61) - 0.5) * 0.5;
    const t = d / (R * shapeN);
    if (t > 2.0) continue;
    const h = hm[j * W + i];
    const bowl = L - depth * (1 - smoothstep(0.05, 1.0, t));
    const dam = L + 3.2 * smoothstep(1.0, 1.7, t);
    const outer = Math.max(h, dam);
    const hn = lerp(bowl, outer, smoothstep(0.75, 1.35, t));
    hm[j * W + i] = lerp(h, hn, 1 - smoothstep(1.55, 2.0, t));
  }
}

// Stratovolcano: a broad cone with an irregular rim, a steep-walled crater and a lava pool at the bottom (lavaY).
// v: {x, z, Rb base radius, Rr rim radius, Rl lava-pool radius, rimH rim height above b0, depth crater depth, b0 ground level}
function addVolcano(hm, v) {
  const R = v.Rb + 8;
  v.lavaY = v.b0 + v.rimH - v.depth;
  v.flowAng = [0.9 + v.x * 0.0013, 3.4 + v.z * 0.0011, 5.3 - v.x * 0.001];
  const i0 = Math.max(0, Math.floor((v.x - R + HALF) / CELL)), i1 = Math.min(W - 1, Math.ceil((v.x + R + HALF) / CELL));
  const j0 = Math.max(0, Math.floor((v.z - R + HALF) / CELL)), j1 = Math.min(W - 1, Math.ceil((v.z + R + HALF) / CELL));
  const angD = (a, b) => { let d = a - b; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d); };
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, dx = x - v.x, dz = z - v.z, d = Math.hypot(dx, dz);
    if (d > R) continue;
    const ang = Math.atan2(dz, dx), ca = Math.cos(ang), sa = Math.sin(ang);
    const rimN = 1 + (fbm(ca * 1.6 + v.x * 0.01, sa * 1.6 + v.z * 0.01, 2, 201) - 0.5) * 0.36;
    const Rr = v.Rr * rimN;
    let notch = 0; for (const fa of v.flowAng) notch = Math.max(notch, Math.exp(-((angD(ang, fa) / 0.2) ** 2)));
    const rimH = v.rimH - 9 * notch;
    let hv;
    if (d >= Rr) {
      const t = clamp((d - Rr) / (v.Rb - Rr), 0, 1);
      const gul = 0.5 + 0.5 * Math.sin(ang * 11 + fbm(ca * 2 + 5, sa * 2 + 9, 2, 202) * 9);
      hv = rimH * Math.pow(1 - t, 1.55) * (1 + 0.1 * (gul - 0.5) * Math.sin(Math.PI * Math.min(1, t * 1.4)));
    } else {
      const s0 = smoothstep(v.Rl * 0.8, Rr, d);
      hv = lerp(v.rimH - v.depth - 3, rimH, s0 * s0 * (3 - 2 * s0));
    }
    const wBase = 1 - smoothstep(v.Rb * 0.3, v.Rb, d);                    // flatten the old terrain under the cone
    const base = lerp(hm[j * W + i], v.b0, wBase);
    const rough = (fbm(x * 0.045, z * 0.045, 3, 203) - 0.5) * 7 * smoothstep(v.Rl, Rr * 1.3, d) * (1 - smoothstep(0.6, 1, (d - Rr) / (v.Rb - Rr)));
    hm[j * W + i] = base + hv + rough;
  }
}

// ------------------------------------------------------------------ sampling API
export function sampleH(x, z) {
  let fx = (x + HALF) / CELL, fz = (z + HALF) / CELL;
  fx = clamp(fx, 0, W - 1.001); fz = clamp(fz, 0, W - 1.001);
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz;
  const h = world.heights, i = iz * W + ix;
  const a = h[i], b = h[i + 1], c = h[i + W], d = h[i + W + 1];
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

function poiFlatness(x, z) {   // 0 near plateaus and on roads (suppress micro detail), 1 elsewhere
  let m = 1;
  if (world.roadMask) { const i = clamp(Math.round((x + HALF) / CELL), 0, W - 1), j = clamp(Math.round((z + HALF) / CELL), 0, W - 1); m = 1 - world.roadMask[j * W + i] / 255; if (m <= 0) return 0; }
  for (const c of world.clearZones) {
    if (!c.flat) continue;
    const d = Math.hypot(x - c.x, z - c.z);
    m = Math.min(m, smoothstep(c.flat, c.flat + 8, d));
  }
  return m;
}

export function groundH(x, z) {
  const h = sampleH(x, z);
  const amp = smoothstep(-0.5, 2.5, h);
  if (amp <= 0) return h;
  const det = (vnoise(x * 0.65, z * 0.65, 71) - 0.5) * 0.2 + (vnoise(x * 0.17, z * 0.17, 72) - 0.5) * 0.55;
  return h + det * amp * poiFlatness(x, z);
}

export function normalAt(x, z, s = 1.2, out = [0, 1, 0]) {
  const hl = groundH(x - s, z), hr = groundH(x + s, z), hd = groundH(x, z - s), hu = groundH(x, z + s);
  let nx = hl - hr, ny = 2 * s, nz = hd - hu;
  const l = Math.hypot(nx, ny, nz);
  out[0] = nx / l; out[1] = ny / l; out[2] = nz / l;
  return out;
}

/** true if (x,z) is inside the lake's own basin (see buildLakeMasks) */
export function inLakeBasin(lk, x, z) {
  const m = lk.mask; if (!m) return true;
  const i = Math.round((x + HALF) / CELL) - m.i0, j = Math.round((z + HALF) / CELL) - m.j0;
  return i >= 0 && j >= 0 && i < m.nx && j < m.nz && m.data[j * m.nx + i] === 1;
}

// returns water surface height at x,z or -Infinity if dry
export function waterSurface(x, z) {
  const g = groundH(x, z);
  for (const lk of world.lakes) {
    const d = Math.hypot(x - lk.x, z - lk.z);
    if (d < lk.R * 1.7 && g < lk.L && inLakeBasin(lk, x, z)) return lk.L;
  }
  return g < SEA ? SEA : -Infinity;
}

/**
 * Which cells really hold a lake's water: the ground below the lake level that is connected to the middle of the lake.
 * Pits that only dip below the level (the flattened yard of the crashed plane, the tar pits ...) are not part of the lake and stay dry,
 * instead of showing a patch of water that nothing feeds. Used by waterSurface(), the water shader and the map.
 */
function buildLakeMasks(hm) {
  for (const lk of world.lakes) {
    const Rw = lk.R * 1.7, rc = Math.ceil(Rw / CELL) + 2, ci = Math.round((lk.x + HALF) / CELL), cj = Math.round((lk.z + HALF) / CELL);
    const i0 = Math.max(0, ci - rc), j0 = Math.max(0, cj - rc), i1 = Math.min(W - 1, ci + rc), j1 = Math.min(W - 1, cj + rc), nx = i1 - i0 + 1, nz = j1 - j0 + 1;
    const below = (i, j) => i >= i0 && j >= j0 && i <= i1 && j <= j1 && hm[j * W + i] < lk.L && Math.hypot(i * CELL - HALF - lk.x, j * CELL - HALF - lk.z) < Rw;
    const wet = new Uint8Array(nx * nz), stack = [];
    let si = ci, sj = cj;                                           // start at the middle of the lake (or the nearest wet cell to it)
    if (!below(si, sj)) { let bd = 1e9; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (below(i, j)) { const d = (i - ci) * (i - ci) + (j - cj) * (j - cj); if (d < bd) { bd = d; si = i; sj = j; } } }
    if (below(si, sj)) { wet[(sj - j0) * nx + (si - i0)] = 1; stack.push(si, sj); }
    while (stack.length) {
      const j = stack.pop(), i = stack.pop();
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj, k = (b - j0) * nx + (a - i0); if ((di || dj) && below(a, b) && !wet[k]) { wet[k] = 1; stack.push(a, b); } }
    }
    const data = new Uint8Array(nx * nz);                           // one cell of margin so the shoreline between two cells is never cut off
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (wet[j * nx + i]) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < nx && b < nz) data[b * nx + a] = 1; }
    lk.mask = { i0, j0, nx, nz, data };
  }
}

// ------------------------------------------------------------------ generation
export async function generateWorld(progress = () => { }) {
  const hm = world.heights;
  const rng = mulberry32(20240611);

  // 1) base heights
  for (let j = 0; j < W; j++) {
    const z = j * CELL - HALF;
    for (let i = 0; i < W; i++) hm[j * W + i] = baseHeight(i * CELL - HALF, z);
    if (j % 48 === 0) { progress(0.45 * j / W, 'Shaping the land'); await yieldUI(); }
  }

  // 2) volcanoes (before the lakes so that those keep their distance)
  const slopeAt = (x, z) => { const a = sampleH(x - 8, z), b = sampleH(x + 8, z), c = sampleH(x, z - 8), d = sampleH(x, z + 8); return Math.hypot(b - a, d - c) / 16; };
  const MT1 = { x: MAIN.x - 260 * U, z: MAIN.z - 330 * U };
  {
    const vol = { Rb: 120, Rr: 30, Rl: 18, rimH: 58, depth: 34 };
    let bestV = null;
    for (let k = 0; k < 48; k++) {
      const a = k / 48 * 6.283, rr = MAIN.R * (0.42 + 0.14 * ((k * 7) % 5) / 4), x = MAIN.x + Math.cos(a) * rr, z = MAIN.z + Math.sin(a) * rr;
      let sum = 0, mx = -1e9, mn = 1e9;
      for (let q = 0; q < 12; q++) { const aa = q / 12 * 6.283, hh = sampleH(x + Math.cos(aa) * vol.Rb * 0.8, z + Math.sin(aa) * vol.Rb * 0.8); sum += hh; mx = Math.max(mx, hh); mn = Math.min(mn, hh); }
      const h0 = sampleH(x, z), mean = sum / 12;
      if (h0 < 6 || mx > 120) continue;
      const sc = -mean - Math.max(0, mx - 60) * 1.5 + Math.min(mn, 4) * 4 + Math.hypot(x - MT1.x, z - MT1.z) * 0.05;
      if (!bestV || sc > bestV.sc) bestV = { x, z, a, sc, h0 };
    }
    if (!bestV) bestV = { x: MAIN.x + 150, z: MAIN.z + 230, a: 1, h0: sampleH(MAIN.x + 150, MAIN.z + 230) };
    Object.assign(vol, { x: bestV.x, z: bestV.z, b0: Math.max(bestV.h0, 6), tag: 'main' });
    addVolcano(hm, vol); world.volcanoes.push(vol);
  }

  // 3) the story layout. The landmarks are planned as a chain on a short loop (layout.js) before anything is carved.
  const forestAt = (x, z) => fbm(x * 0.0034 + 5, z * 0.0034 - 8, 5, 91);
  const areaSlope = (x, z, r) => { let m = 0; const h0 = sampleH(x, z); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; m = Math.max(m, Math.abs(sampleH(x + Math.cos(a) * r, z + Math.sin(a) * r) - h0) / r); } return m; };
  const inland = (x, z, r) => { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; if (sampleH(x + Math.cos(a) * r, z + Math.sin(a) * r) < 3) return false; } return true; };
  const rs = mulberry32(777001);
  const LAKE_R = 44;
  const lakeLevel = (x, z, R) => { const h = sampleH(x, z); let lo = 1e9; for (let k = 0; k < 16; k++) { const aa = k / 16 * 6.283; lo = Math.min(lo, sampleH(x + Math.cos(aa) * R, z + Math.sin(aa) * R)); } return Math.min(h, lo + 2.5) - 0.6; };
  let plan = null, cabinPick = null;
  {
    const notVolc = (x, z, m = 25) => world.volcanoes.every((v) => Math.hypot(x - v.x, z - v.z) > v.Rb * 0.8 + m);
    const C = [MAIN.x, MAIN.z, MAIN.R + 20, 12], ctx = { sampleH };
    const fo = (x, z) => forestAt(x, z), asl = areaSlope, lowFo = (x, z, m) => Math.max(0, m - forestAt(x, z));
    const cm = {
      temple: bestCands(ctx, ...C, (x, z, h) => h > 14 && h < 75 && notVolc(x, z, 40) && inland(x, z, 55), (x, z, h) => asl(x, z, 26) * 3 + lowFo(x, z, 0.4) * 2 + Math.abs(h - 35) * 0.004, 150),
      plane: bestCands(ctx, ...C, (x, z, h) => h > 8 && h < 85 && notVolc(x, z, 30) && inland(x, z, 30), (x, z) => asl(x, z, 20) * 3 + lowFo(x, z, 0.4), 200),
      lake: bestCands(ctx, ...C, (x, z, h) => h > 9 && h < 40 && notVolc(x, z, 70) && inland(x, z, 85), (x, z) => asl(x, z, 44) * 3, 60),
      cave: bestCands(ctx, ...C, (x, z, h) => { if (h < 30 || h > 120 || !notVolc(x, z, 40) || !inland(x, z, 30)) return false; const sl = asl(x, z, 18); return sl > 0.07 && sl < 0.3; }, (x, z) => Math.abs(asl(x, z, 18) - 0.15) * 3 + lowFo(x, z, 0.3), 160),
      graves: bestCands(ctx, ...C, (x, z, h) => h > 8 && h < 100 && notVolc(x, z, 30) && inland(x, z, 26), (x, z) => asl(x, z, 16) * 3 + lowFo(x, z, 0.4) * 2, 160),
      colossus: bestCands(ctx, ...C, (x, z, h) => h > 20 && h < 125 && notVolc(x, z, 30) && inland(x, z, 26), (x, z) => asl(x, z, 19) * 2, 160),
      colonnade: bestCands(ctx, ...C, (x, z, h) => h > 12 && h < 90 && notVolc(x, z, 35) && inland(x, z, 40), (x, z) => asl(x, z, 25) * 3, 160),
      jungle: bestCands(ctx, ...C, (x, z, h) => h > 8 && h < 85 && notVolc(x, z, 30) && inland(x, z, 30), (x, z) => (0.8 - fo(x, z)) * 2 + asl(x, z, 20) * 0.5, 200),
      mine: bestCands(ctx, ...C, (x, z, h) => { if (h < 30 || h > 140 || !notVolc(x, z, 30) || !inland(x, z, 24)) return false; const sl = asl(x, z, 14); return sl > 0.08 && sl < 0.32; }, (x, z) => Math.abs(asl(x, z, 14) - 0.18) * 3, 160),
      radio: bestCands(ctx, ...C, (x, z, h) => h > 30 && h < 140 && notVolc(x, z, 30) && inland(x, z, 24), (x, z, h) => asl(x, z, 11) * 3 - h * 0.004, 160),
      coast: [],
    };
    for (let k = 0; k < 144; k++) {   // lighthouse spots: the first firm ground met when walking in from the sea
      const a = k / 144 * 6.283;
      for (let r = MAIN.R + 180; r > 120; r -= 3) {
        const x = MAIN.x + Math.cos(a) * r, z = MAIN.z + Math.sin(a) * r;
        if (sampleH(x, z) > 7.5) { if (slopeAt(x, z) <= 0.42 && notVolc(x, z, 40)) cm.coast.push({ x, z, h: sampleH(x, z), a }); break; }
      }
    }
    const cabinRing = (placed) => {
      const lk = placed.lake, out = [], L = lakeLevel(lk.x, lk.z, LAKE_R);
      for (let k = 0; k < 36; k++) for (const f of [1.5, 1.62, 1.75]) {
        const a = k / 36 * 6.283, x = lk.x + Math.cos(a) * LAKE_R * f, z = lk.z + Math.sin(a) * LAKE_R * f, h = sampleH(x, z);
        if (h < L + 1 || h > L + 9 || !notVolc(x, z, 30) || slopeAt(x, z) > 0.12) continue;
        out.push({ x, z, h, a });
      }
      return out;
    };
    const spec = {
      sep: 30, cone: 24, coneLegs: ['temple>plane', 'temple>cabin', 'cabin>light'],
      avoid: world.volcanoes.map((v) => ({ x: v.x, z: v.z, r: v.Rb * 0.85 })),
      legs: [['jungle', 'temple'], ['radio', 'temple']],
      sites: [
        { id: 'lake', cls: 'lake', R: LAKE_R * 0.9, corr: LAKE_R * 0.55, noLeg: true },
        { id: 'temple', cls: 'temple', R: 34, parent: 'lake', win: [130, 250], noLeg: true },
        { id: 'plane', cls: 'plane', R: 34, parent: 'temple', win: [95, 150] },
        { id: 'cabin', cls: cabinRing, R: 18, parent: 'temple', win: [80, 210], free: ['lake'] },
        { id: 'light', cls: 'coast', R: 14, parent: 'cabin', win: [130, 300] },
        { id: 'cave', cls: 'cave', R: 36, parent: 'light', win: [130, 300] },
        { id: 'graves', cls: 'graves', R: 30, parent: 'cave', win: [90, 220] },
        { id: 'colossus', cls: 'colossus', R: 34, parent: 'graves', win: [90, 200] },
        { id: 'colonnade', cls: 'colonnade', R: 46, parent: 'colossus', win: [95, 200] },
        { id: 'jungle', cls: 'jungle', R: 40, parent: 'colonnade', win: [90, 220], near: [['temple', [60, 250]]] },
        { id: 'mine', cls: 'mine', R: 26, parent: 'temple', win: [110, 240] },
        { id: 'radio', cls: 'radio', R: 20, parent: 'mine', win: [90, 200], near: [['temple', [60, 260]]] },
      ],
    };
    plan = planChain(ctx, cm, spec, mulberry32(515151), 2500);
    world.planInfo = { main: plan ? { score: Math.round(plan.score), pass: plan.pass, ...plan.stats } : null, dbg: planChain.last, counts: Object.fromEntries(Object.entries(cm).map(([k, v]) => [k, v.length])) };
  }
  if (!plan) throw new Error('story layout failed: ' + JSON.stringify(world.planInfo));
  const PL = plan.placed;
  world.plan = PL;
  {
    const lp = PL.lake, L = lakeLevel(lp.x, lp.z, LAKE_R);
    world.lakes.push({ x: lp.x, z: lp.z, R: LAKE_R, L });
    for (const lk of world.lakes) carveLake(hm, lk);
  }
  progress(0.5, 'Filling the lakes'); await yieldUI();

  // 4) landmarks on the planned spots
  const lk0 = world.lakes[0], P = PL;
  const cabinH = sampleH(P.cabin.x, P.cabin.z);
  const toLake = Math.atan2(lk0.z - P.cabin.z, lk0.x - P.cabin.x);  // direction facing lake
  const cabin = { x: P.cabin.x, z: P.cabin.z, y: cabinH, yaw: toLake };
  flatten(hm, cabin.x, cabin.z, cabinH, 11, 24);
  const cf = { x: cabin.x + Math.cos(toLake) * 11.5 + Math.sin(toLake) * 3, z: cabin.z + Math.sin(toLake) * 11.5 - Math.cos(toLake) * 3 };   // campfire in front of the door
  cf.y = cabinH;
  flatten(hm, cf.x, cf.z, cabinH - 0.1, 5, 10);
  // the homestead: a levelled yard near the cabin for the work stations, the house plot and the cattle shed (see homestead.js)
  let hs = null;
  {
    let best = 1e9;
    for (let r = 40; r <= 64; r += 8) for (let k = 0; k < 20; k++) {
      const an = k / 20 * Math.PI * 2, x = cabin.x + Math.cos(an) * r, z = cabin.z + Math.sin(an) * r, h = sampleH(x, z);
      if (h < lk0.L + 2.2 || Math.hypot(x - lk0.x, z - lk0.z) < lk0.R * 1.6 + 26) continue;
      let mn = 1e9, mx = -1e9; for (let q = 0; q < 12; q++) { const hh = sampleH(x + Math.cos(q * 0.524) * 20, z + Math.sin(q * 0.524) * 20); mn = Math.min(mn, hh); mx = Math.max(mx, hh); }
      const cost = (mx - mn) + Math.abs(h - cabinH) * 0.4 + (mn < lk0.L + 1 ? 50 : 0); if (cost < best) { best = cost; hs = { x, z, y: h, yaw: Math.atan2(cabin.z - z, cabin.x - x) }; }
    }
    if (!hs) hs = { x: cabin.x - Math.cos(toLake) * 46, z: cabin.z - Math.sin(toLake) * 46, y: cabinH, yaw: toLake };
    flatten(hm, hs.x, hs.z, hs.y, 21, 36); world.homestead = hs;
  }
  // pier: starts at the lake bank, points to the centre
  let pier = null;
  for (const sgn of [1, -1]) {
    const a = P.cabin.a + 0.9 * sgn;
    for (let r = lk0.R * 1.6; r > lk0.R * 0.5; r -= 1.0) {
      const x = lk0.x + Math.cos(a) * r, z = lk0.z + Math.sin(a) * r;
      if (sampleH(x, z) < lk0.L + 0.55) { pier = { x, z, yaw: Math.atan2(lk0.z - z, lk0.x - x), y: lk0.L + 0.5, len: 15 }; break; }
    }
    if (pier) break;
  }
  if (!pier) pier = { x: lk0.x + lk0.R * 0.9, z: lk0.z, yaw: Math.PI, y: lk0.L + 0.5, len: 15 };
  // lighthouse on the coast
  const lh = { x: P.light.x, z: P.light.z, y: Math.max(sampleH(P.light.x, P.light.z), 5), yaw: P.light.a + Math.PI };
  flatten(hm, lh.x, lh.z, lh.y, 9, 22);
  // temple on its plateau, stairs facing the camp
  const tp = { x: P.temple.x, z: P.temple.z, y: Math.max(sampleH(P.temple.x, P.temple.z), 4) };
  tp.yaw = Math.atan2(cabin.z - tp.z, cabin.x - tp.x) + (rs() - 0.5) * 0.4;
  flatten(hm, tp.x, tp.z, tp.y, 30, 46);
  // hidden cave: entrance faces downhill, the passage runs uphill into the hill
  const cv = { x: P.cave.x, z: P.cave.z, y: sampleH(P.cave.x, P.cave.z) };
  {
    const gx = sampleH(cv.x + 7, cv.z) - sampleH(cv.x - 7, cv.z), gz = sampleH(cv.x, cv.z + 7) - sampleH(cv.x, cv.z - 7);
    cv.yaw = Math.atan2(gz, gx);                        // +u axis points uphill, into the hill
    cv.y = sampleH(cv.x - Math.cos(cv.yaw) * 2, cv.z - Math.sin(cv.yaw) * 2) - 0.1;
    cv.zones = [];
    for (let u = -8; u <= CAVE_LEN + 12; u += 6) {
      const sh = caveShape(Math.min(u, CAVE_LEN)), wo = (u > CAVE_LEN ? 6 : sh.w + 6), ca = Math.cos(cv.yaw), sa = Math.sin(cv.yaw);
      const x = cv.x + ca * u - sa * sh.v, z = cv.z + sa * u + ca * sh.v;
      flatten(hm, x, z, cv.y, wo + 1.5, wo + 11); cv.zones.push({ x, z, r: wo + 2 });
    }
    // bury the passage in a real hill: the ground climbs on both flanks and behind the end chamber, so only the rocky spine of the hull
    // shows above the turf and the doorway is a face in the hillside (it used to lie on the meadow like a stone tube)
    {
      const ca = Math.cos(cv.yaw), sa = Math.sin(cv.yaw), SM = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      const R = CAVE_LEN + 70, i0 = Math.max(0, Math.floor((cv.x - R + HALF) / CELL)), i1 = Math.min(W - 1, Math.ceil((cv.x + R + HALF) / CELL)), j0 = Math.max(0, Math.floor((cv.z - R + HALF) / CELL)), j1 = Math.min(W - 1, Math.ceil((cv.z + R + HALF) / CELL));
      const endV = caveShape(CAVE_LEN).v;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = i * CELL - HALF - cv.x, dz = j * CELL - HALF - cv.z, u = dx * ca + dz * sa, v = -dx * sa + dz * ca; if (u < 0 || u > CAVE_LEN + 60) continue;
        let d, inner, H;
        if (u <= CAVE_LEN) { const sh = caveShape(u); d = Math.abs(v - sh.v); inner = sh.w + 3.4; H = (Math.max(sh.h, u > 28 ? 6.5 : 0) + 3.2) * 0.92; }
        else { d = Math.hypot(u - CAVE_LEN, v - endV); inner = 3.4; H = (6.5 + 3.2) * 0.92; }
        const t = SM(inner, inner + 6, d) * (1 - SM(inner + 10, inner + 44, d)) * SM(0.5, 10, u); if (t <= 0) continue;
        const k = j * W + i, tgt = cv.y + H * t * (0.9 + 0.2 * vnoise(dx * 0.07, dz * 0.07, 71)); if (tgt > hm[k]) hm[k] = tgt;
      }
    }
    cv.mid = { x: cv.x + Math.cos(cv.yaw) * 24, z: cv.z + Math.sin(cv.yaw) * 24 };
  }
  world.pois = { cabin, campfire: cf, pier, lighthouse: lh, temple: tp, cave: cv, volcano: world.volcanoes[0], jungle: { x: P.jungle.x, z: P.jungle.z, r: 62 } };

  // ---- the dinosaur island (reached through the temple portal)
  {
    const rd = mulberry32(424242), dn = world.dino;
    const notVolcD = (x, z, m = 25) => world.volcanoes.every((v) => Math.hypot(x - v.x, z - v.z) > v.Rb * 0.8 + m);
    // the volcano stands where it stands today (scaled with the island), only younger
    {
      const mv = world.volcanoes[0], at = toPast(mv.x, mv.z);
      const vol = { Rb: Math.round(mv.Rb * DS * 1.05), Rr: Math.round(mv.Rr * DS), Rl: Math.round(mv.Rl * DS), rimH: Math.round(mv.rimH * DH), depth: Math.round(mv.depth * DH), tag: 'dino' };
      Object.assign(vol, { x: at.x, z: at.z, b0: Math.max(sampleH(at.x, at.z), 6) });
      addVolcano(hm, vol); world.volcanoes.push(vol); dn.volcano = vol;
    }
    const ctx = { sampleH }, C = [DINO.x, DINO.z, DINO.R + 15, 12], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const asl = areaSlope, cd = {
      portal: bestCands(ctx, ...C, (x, z, h) => h > 6 && h < 30 && x < DINO.x - 70 && Math.hypot(x - DINO.x, z - DINO.z) > 110 && notVolcD(x, z, 40) && inland(x, z, 34), (x, z) => asl(x, z, 20) * 3, 120),
      lab: bestCands(ctx, ...C, (x, z, h) => h > 8 && h < 60 && notVolcD(x, z, 40) && inland(x, z, 36), (x, z) => asl(x, z, 22) * 3, 160),
      pod: bestCands(ctx, ...C, (x, z, h) => h > 10 && h < 75 && notVolcD(x, z, 40) && inland(x, z, 34), (x, z) => asl(x, z, 20) * 3, 160),
      tarpit: bestCands(ctx, ...C, (x, z, h) => h > 6 && h < 45 && notVolcD(x, z, 40) && inland(x, z, 34), (x, z) => asl(x, z, 22) * 3, 160),
      nests: bestCands(ctx, ...C, (x, z, h) => h > 10 && h < 60 && notVolcD(x, z, 40) && inland(x, z, 40), (x, z) => asl(x, z, 24) * 3, 160),
      bones: bestCands(ctx, ...C, (x, z, h) => h > 20 && h < 100 && notVolcD(x, z, 30) && inland(x, z, 28), (x, z, h) => Math.abs(asl(x, z, 16) - 0.1) - h * 0.003, 120),
      lake: bestCands(ctx, ...C, (x, z, h) => h > 8 && h < 40 && notVolcD(x, z, 60) && inland(x, z, 64), (x, z) => asl(x, z, 40) * 3, 80),
    };
    const specD = {
      sep: 26, cone: 20, coneLegs: ['portal>lab', 'lab>pod'],
      avoid: [{ x: dn.volcano.x, z: dn.volcano.z, r: dn.volcano.Rb * 0.85 }],
      legs: [['nests', 'portal']],
      sites: [
        { id: 'portal', cls: 'portal', R: 30 },
        { id: 'lab', cls: 'lab', R: 40, parent: 'portal', win: [100, 170] },
        { id: 'pod', cls: 'pod', R: 34, parent: 'lab', win: [120, 210] },
        { id: 'tarpit', cls: 'tarpit', R: 34, parent: 'pod', win: [90, 190] },
        { id: 'nests', cls: 'nests', R: 36, parent: 'tarpit', win: [80, 160], near: [['portal', [105, 190]]] },
        { id: 'bones', cls: 'bones', R: 24, noLeg: true },
        { id: 'lake', cls: 'lake', R: 48, corr: 36, noLeg: true },
      ],
    };
    // the portal opens on the temple's own spot and the lake lies where the lake lies: the rest of the dinosaur sites are planned around them.
    // (If the island will not take that layout, fall back to a free plan.)
    const pastOf = (p) => { const q = toPast(p.x, p.z); return [{ x: q.x, z: q.z, h: sampleH(q.x, q.z), c: 0 }]; };
    let pd = planChain(ctx, { ...cd, portal: pastOf(PL.temple), lake: pastOf(PL.lake) }, specD, rd, 5000);
    if (!pd) pd = planChain(ctx, cd, specD, rd, 5000);
    world.planInfo.dino = pd ? { score: Math.round(pd.score), pass: pd.pass, ...pd.stats } : null; world.planInfo.dcounts = Object.fromEntries(Object.entries(cd).map(([k, v]) => [k, v.length]));
    if (!pd) throw new Error('dino layout failed: ' + JSON.stringify(world.planInfo));
    const D = pd.placed; world.planD = D;
    dn.portal = { x: D.portal.x, z: D.portal.z, y: Math.max(D.portal.h, 5) };
    dn.portal.yaw = Math.atan2(DINO.z - dn.portal.z, DINO.x - dn.portal.x);
    flatten(hm, dn.portal.x, dn.portal.z, dn.portal.y, 24, 42);
    { const R = 36, L = { x: D.lake.x, z: D.lake.z, R, L: lakeLevel(D.lake.x, D.lake.z, R), dino: true }; world.lakes.push(L); carveLake(hm, L); dn.lake = L; }
    // the research camp sits right beside the lab, off the route
    {
      const lb = D.lab, legs = [['portal', 'lab'], ['lab', 'pod'], ['pod', 'tarpit'], ['tarpit', 'nests'], ['nests', 'portal']];
      let cb = null;
      for (let k = 0; k < 36; k++) for (const rr of [58, 66, 76]) {
        const a = k / 36 * 6.283, x = lb.x + Math.cos(a) * rr, z = lb.z + Math.sin(a) * rr, h = sampleH(x, z);
        if (h < 8 || h > 45 || !inland(x, z, 34) || !notVolcD(x, z, 40) || dist({ x, z }, dn.lake) < dn.lake.R + 30) continue;
        let ok = true; for (const [p, q] of legs) if (segDist({ x, z }, D[p], D[q]) < 34) ok = false;
        for (const id in D) if (id !== 'lab' && dist({ x, z }, D[id]) < D[id].R + 24) ok = false;
        if (!ok) continue;
        const sc = -areaSlope(x, z, 22) * 100 - rr * 0.05; if (!cb || sc > cb.sc) cb = { x, z, y: h, sc };
      }
      dn.camp = cb || { x: lb.x + 62, z: lb.z, y: sampleH(lb.x + 62, lb.z) };
      dn.camp.yaw = Math.atan2(dn.portal.z - dn.camp.z, dn.portal.x - dn.camp.x);
      flatten(hm, dn.camp.x, dn.camp.z, dn.camp.y, 20, 36);
    }
    dn.nests = { x: D.nests.x, z: D.nests.z, y: D.nests.h }; flatten(hm, dn.nests.x, dn.nests.z, dn.nests.y, 26, 46);
    dn.bones = { x: D.bones.x, z: D.bones.z, y: D.bones.h, yaw: rd() * 6.283 }; flatten(hm, dn.bones.x, dn.bones.z, dn.bones.y, 14, 28);
    dn.spawn = { x: dn.portal.x + Math.cos(dn.portal.yaw) * 9, z: dn.portal.z + Math.sin(dn.portal.yaw) * 9, yaw: dn.portal.yaw };
    dn.centre = { x: DINO.x, z: DINO.z };
    // two more nesting grounds, where the stores for the helicopter ended up: raptors brood over the crate with the toolkit in it and a
    // pair of triceratops over the fuel drums. To them it is all eggs, and they guard it like eggs.
    {
      const taken = [dn.portal, dn.camp, dn.nests, dn.bones, dn.lake, D.lab, D.pod, D.tarpit].filter(Boolean);
      // the strict rules first; on a crowded island they are eased step by step, so both grounds always exist (the story needs them)
      // ...and off the trails between the story's places, and well away from the portal, so nobody walks into a nest on the way to the lab
      // [lowest, highest ground, from the coast, from the volcano, from other places, from the other ground, from a trail, from the portal]
      // ...and out of the old tyrannosaur's range by the bones (creatures/trex.js) and away from the helicopter pad, where the Elder Rex
      // fights you, so the fuel and the toolkit are guarded by the animals that brood them (dinos.js moves the other rex off them)
      const REX = [{ x: dn.bones.x, z: dn.bones.z, m: [150, 125, 100, 80] }, ...(D.pod ? [{ x: D.pod.x, z: D.pod.z, m: [120, 100, 80, 60] }] : [])];
      const RULES = [[6, 85, 30, 40, 44, 110, 40, 110], [4, 100, 20, 30, 26, 80, 30, 90], [3, 130, 12, 22, 12, 55, 22, 70], [2, 160, 6, 14, 0, 35, 12, 50]];
      const legs = [['portal', 'lab'], ['lab', 'pod'], ['pod', 'tarpit'], ['tarpit', 'nests'], ['nests', 'portal']].filter(([p, q]) => D[p] && D[q]);
      const pick = (avoid) => { for (let ri = 0; ri < RULES.length; ri++) { const [h0, h1, inl, vol, gap, apart, trail, fromPortal] = RULES[ri]; let best = null;
        for (let k = 0; k < 900; k++) {
          const a = k * 2.39996, r = DINO.R * (0.12 + 0.72 * ((k * 0.618034) % 1)), x = DINO.x + Math.cos(a) * r, z = DINO.z + Math.sin(a) * r, h = sampleH(x, z);
          if (h < h0 || h > h1 || !inland(x, z, inl) || !notVolcD(x, z, vol)) continue;
          if (Math.hypot(x - dn.portal.x, z - dn.portal.z) < fromPortal || legs.some(([p, q]) => segDist({ x, z }, D[p], D[q]) < trail) || REX.some((q) => Math.hypot(x - q.x, z - q.z) < q.m[ri])) continue;
          if (taken.some((q) => Math.hypot(x - q.x, z - q.z) < (q.R || 30) + gap) || avoid.some((q) => Math.hypot(x - q.x, z - q.z) < apart)) continue;
          const sc = areaSlope(x, z, 16) + Math.abs(h - 25) * 0.002; if (!best || sc < best.sc) best = { x, z, y: h, sc, R: 24 };
        }
        if (best) return best; }
        return null; };
      dn.hatch = pick([]); if (dn.hatch) flatten(hm, dn.hatch.x, dn.hatch.z, dn.hatch.y, 16, 30);
      dn.horn = pick(dn.hatch ? [dn.hatch] : []); if (dn.horn) flatten(hm, dn.horn.x, dn.horn.z, dn.horn.y, 18, 32);
    }
  }

  // ---- ruins and buildings on the planned spots (modelled in ruins_main.js / ruins_dino.js). Only places the story uses.
  world.extras = [];
  {
    const re = mulberry32(777001);
    // k: kind, n: map name, R: cleared radius, flat: flattened radius
    const MAIN_X = [
      { k: 'plane', n: 'Raven-6 Wreck', R: 36, flat: 22 },
      { k: 'graves', n: 'Hollow Graveyard', R: 30, flat: 20 },
      { k: 'colossus', n: 'Fallen Colossus', R: 34, flat: 14 },
      { k: 'colonnade', n: 'Sunken Colonnade', R: 46, flat: 32 },
      { k: 'radio', n: 'Ranger Station', R: 20, flat: 12 },
      { k: 'mine', n: 'Old Mine', R: 26, flat: 8, hill: true },
    ];
    const DINO_X = [
      { k: 'lab', n: 'Research Lab', R: 40, flat: 30 },
      { k: 'pod', n: 'Helicopter Pad', R: 34, flat: 26 },
      { k: 'tarpit', n: 'Tar Pits', R: 34, flat: 24 },
    ];
    const put = (cfg, p, dim, face) => {
      let yaw = re() * 6.283;
      if (cfg.hill) { const gx = sampleH(p.x + 7, p.z) - sampleH(p.x - 7, p.z), gz = sampleH(p.x, p.z + 7) - sampleH(p.x, p.z - 7); yaw = Math.atan2(gz, gx); }   // +x points uphill
      else if (face) yaw = Math.atan2(face.z - p.z, face.x - p.x) + (re() - 0.5) * 0.9;
      if (cfg.flat) flatten(hm, p.x, p.z, sampleH(p.x, p.z), cfg.flat, cfg.flat + 14);
      const e = { id: cfg.id || ((dim ? 'd' : 'x') + cfg.k), kind: cfg.k, name: cfg.n, dim, x: p.x, z: p.z, y: sampleH(p.x, p.z), yaw, R: cfg.R };
      world.extras.push(e);
      // the aircraft's last two hundred metres: a graded strip running in to the wreck along its heading, so it comes down across open
      // ground instead of over hummocks and through trees (the crash film follows exactly this line)
      if (cfg.k === 'plane') {
        const cx = Math.cos(yaw), cz = Math.sin(yaw), n = 66; let hs = []; for (let i = 0; i <= n; i++) { const u = -198 + i * 3; hs.push(Math.max(1.6, sampleH(p.x + cx * u, p.z + cz * u))); }
        hs[n] = e.y; for (let it = 0; it < 10; it++) { const o = hs.slice(); for (let i = 1; i < n; i++) hs[i] = (o[Math.max(0, i - 2)] + o[i - 1] + o[i] + o[i + 1] + o[Math.min(n, i + 2)]) / 5; }
        world.crashStrip = [];
        for (let i = 0; i <= n; i++) { const u = -198 + i * 3, x = p.x + cx * u, z = p.z + cz * u; if (sampleH(x, z) < 0.9) continue; flatten(hm, x, z, hs[i], 10, 24); if (i % 4 === 0) world.crashStrip.push({ x, z, r: 16, flat: 10 }); }
        e.y = sampleH(p.x, p.z);
      }
    };
    for (const cfg of MAIN_X) put(cfg, PL[cfg.k], 0, tp);
    // Two places the military story needs that the route planner does not: the old barracks (a short walk from the wreck, where he
    // shelters on the first night) and the ruined village by the lake. Each gets the flattest open spot in its ring that keeps clear of
    // everything already placed.
    const taken = () => [...world.extras.map((q) => ({ x: q.x, z: q.z, r: q.R })), { x: tp.x, z: tp.z, r: 40 }, { x: cabin.x, z: cabin.z, r: 22 }, { x: lh.x, z: lh.z, r: 20 }, { x: cv.mid.x, z: cv.mid.z, r: 40 }, { x: hs.x, z: hs.z, r: 30 }, { x: cf.x, z: cf.z, r: 12 }, { x: PL.lake.x, z: PL.lake.z, r: LAKE_R * 1.35 }];
      const spot = (cx, cz, r0, r1, R, hMin, hMax, avoidFar) => {
        let best = null, bs = 1e9; const T = taken();
        for (let r = r0; r <= r1; r += 6) for (let k = 0; k < 48; k++) {
          const a = k / 48 * 6.283 + r * 0.13, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = sampleH(x, z);
          if (h < hMin || h > hMax || !inland(x, z, R + 10) || world.volcanoes.some((v) => Math.hypot(x - v.x, z - v.z) < v.Rb * 0.85 + R)) continue;
          if (T.some((q) => Math.hypot(x - q.x, z - q.z) < q.r + R + 8)) continue;
          if (avoidFar && avoidFar.some((q) => Math.hypot(x - q.x, z - q.z) < q.r)) continue;
          const sc = areaSlope(x, z, R) * 6 + areaSlope(x, z, R * 0.6) * 4 + Math.abs(r - (r0 + r1) / 2) * 0.004;
          if (sc < bs) { bs = sc; best = { x, z }; }
        }
        return best;
      };
      const pl0 = world.extras.find((q) => q.kind === 'plane');
      if (pl0) { const b = spot(pl0.x, pl0.z, 105, 220, 30, 4, 95); if (b) put({ k: 'barracks', n: 'Old Barracks', R: 34, flat: 30 }, b, 0, tp); }
      { const b = spot(PL.lake.x, PL.lake.z, LAKE_R * 1.55, LAKE_R * 3.2, 26, lakeLevel(PL.lake.x, PL.lake.z, LAKE_R) + 0.8, 80); if (b) put({ k: 'hamlet', n: 'Ruined Village', R: 30, flat: 26 }, b, 0, PL.lake); }
    for (const cfg of DINO_X) put(cfg, world.planD[cfg.k], 1, world.dino.portal);
    // (placed after the dinosaur sites so their layout does not change) Three broken watchtowers spread over the island, and Field Lab B,
    // an empty research outpost a walk from the temple.
    {
      const TW = [];
      for (let i = 0; i < 3; i++) {
        const a0 = i / 3 * 6.283 + 0.5, cx = MAIN.x + Math.cos(a0) * MAIN.R * 0.42, cz = MAIN.z + Math.sin(a0) * MAIN.R * 0.42;
        const b = spot(cx, cz, 0, MAIN.R * 0.32, 9, 4, 140, TW.map((q) => ({ x: q.x, z: q.z, r: 150 })));
        if (b) { TW.push(b); put({ k: 'wtower', id: 'xwtower' + i, n: 'Broken Watchtower', R: 9, flat: 7 }, b, 0, tp); }
      }
      const lb = spot(tp.x, tp.z, 110, 240, 16, 4, 110); if (lb) put({ k: 'oldlab', n: 'Field Lab B', R: 18, flat: 16 }, lb, 0, tp);
    }
    // In the past the same towers stand whole, on the same spots (searched for close by when the old spot is taken)
    {
      const dn = world.dino, DT = [], D0 = world.extras.filter((q) => q.dim === 1), keep = [dn.portal, dn.camp, dn.nests, dn.bones, dn.lake, dn.hatch, dn.horn].filter(Boolean);
      const TODAY = world.extras.filter((q) => q.kind === 'wtower' && q.dim === 0).map((q) => toPast(q.x, q.z));
      for (let i = 0; i < 3; i++) for (const near of [TODAY[i], null]) {
        if (DT.length > i) break;
        let best = null, bs = 1e9;
        for (let k = 0; k < 220; k++) {
          const a = k * 2.39996 + i * 2.1, r = near ? 4 + (k < 110 ? 46 : 200) * ((k * 0.618034) % 1) : DINO.R * (0.22 + 0.5 * ((k * 0.618034) % 1)), cx = near ? near.x : DINO.x, cz = near ? near.z : DINO.z, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = sampleH(x, z);
          if (h < 4 || h > 110 || !inland(x, z, 20) || !world.volcanoes.every((v) => Math.hypot(x - v.x, z - v.z) > v.Rb * 0.8 + 24)) continue;
          if (D0.some((q) => Math.hypot(x - q.x, z - q.z) < q.R + 40) || keep.some((q) => Math.hypot(x - q.x, z - q.z) < (q.R || 30) + 34)) continue;
          if (DT.some((q) => Math.hypot(x - q.x, z - q.z) < 90)) continue;
          const sc = areaSlope(x, z, 10) + (near ? Math.hypot(x - near.x, z - near.z) * 0.004 : 0); if (sc < bs) { bs = sc; best = { x, z }; }
        }
        if (best) { DT.push(best); put({ k: 'wtower', id: 'dwtower' + i, n: 'Watchtower', R: 9, flat: 7 }, best, 1, dn.portal); }
      }
    }
    world.extraZones = world.extras.map((e) => ({ x: e.x, z: e.z, r: e.R, flat: e.R * 0.7 }));
  }
  buildLakeMasks(hm);

  world.clearZones = world.clearZones.concat(world.crashStrip || []).concat([
    { x: cabin.x, z: cabin.z, r: 15, flat: 12 },
    { x: cf.x, z: cf.z, r: 8, flat: 6 },
    { x: hs.x, z: hs.z, r: 24, flat: 20 },
    { x: lh.x, z: lh.z, r: 14, flat: 10 },
    { x: tp.x, z: tp.z, r: 36, flat: 30 },
    { x: cv.mid.x, z: cv.mid.z, r: 34, flat: 30 },
    ...cv.zones.map((z) => ({ ...z, hard: true })),
    ...world.volcanoes.map((v) => ({ x: v.x, z: v.z, r: v.Rb * 0.78, volc: true })),
    { x: world.dino.portal.x, z: world.dino.portal.z, r: 34, flat: 28 },
    { x: world.dino.camp.x, z: world.dino.camp.z, r: 30, flat: 22 },
    { x: world.dino.nests.x, z: world.dino.nests.z, r: 30, flat: 28 },
    { x: world.dino.bones.x, z: world.dino.bones.z, r: 22, flat: 16 },
    ...[world.dino.hatch, world.dino.horn].filter(Boolean).map((q) => ({ x: q.x, z: q.z, r: 24, flat: 18 })),
    ...world.extraZones,
  ]);
  // The last (Shadow) shard is hidden deep in the forest, not in the glade of its site: pick a flat pocket 52-96 m away from the glade and
  // grow a thick grove of trees around it (see the forest control map below and placement.js).
  {
    const J = world.pois.jungle; let best = null, bs = -1e9;
    for (let r = 52; r <= 96; r += 4) for (let k = 0; k < 36; k++) {
      const a = (k / 36) * 6.283 + r * 0.37, x = J.x + Math.cos(a) * r, z = J.z + Math.sin(a) * r, h = sampleH(x, z);
      if (h < 9 || h > 85 || Math.hypot(x - MAIN.x, z - MAIN.z) > MAIN.R - 50) continue;
      if (world.clearZones.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 46)) continue;
      if (world.lakes.some((lk) => Math.hypot(x - lk.x, z - lk.z) < lk.R * 1.9 + 30)) continue;
      let sl = 0; for (const [dx, dz] of [[8, 0], [0, 8], [-8, 0], [0, -8], [6, 6], [-6, -6]]) sl = Math.max(sl, Math.abs(sampleH(x + dx, z + dz) - h));
      if (sl > 2.6) continue;
      const sc = forestAt(x, z) * 4 - sl * 0.6 - r * 0.004;
      if (sc > bs) { bs = sc; best = { x, z }; }
    }
    if (!best) best = { x: J.x + 56, z: J.z, };
    world.pois.jungleDeep = best; world.groves = [{ x: best.x, z: best.z, r: 46, hole: 2.4 }];
  }
  // ---- roads: a dirt track from each place the story sends you to the next, so the vehicles have somewhere to drive.
  // Each leg is routed over the heightmap (cheapest climb, never through water, a lake or a volcano, and happy to share a track that is
  // already there), then smoothed, cut gently into the ground and painted into the control map.
  buildRoads(hm, [
    [PL.plane, tp], [tp, cabin], [cabin, lh], [lh, cv], [cv, PL.graves], [PL.graves, PL.colossus], [PL.colossus, PL.colonnade], [PL.colonnade, PL.jungle], [PL.jungle, tp], [tp, PL.mine], [PL.mine, PL.radio], [PL.radio, cabin], [cabin, hs],
    [world.dino.portal, world.planD.lab], [world.planD.lab, world.planD.pod], [world.planD.pod, world.planD.tarpit], [world.planD.tarpit, world.dino.nests], [world.dino.nests, world.dino.portal],
  ].filter((l) => l[0] && l[1]), PL.plane);
  progress(0.53, 'Cutting roads'); await yieldUI();

  // paths (cabin door -> campfire -> pier)
  const doorX = cabin.x + Math.cos(toLake) * 6, doorZ = cabin.z + Math.sin(toLake) * 6;
  world.paths = [
    [[doorX, doorZ], [cf.x, cf.z]],
    [[cf.x, cf.z], [lerpv(cf.x, pier.x, 0.5) + 3, lerpv(cf.z, pier.z, 0.5) - 3], [pier.x - Math.cos(pier.yaw) * 1, pier.z - Math.sin(pier.yaw) * 1]],
  ];
  // spawn: between cabin and lake looking over the water
  world.pois.spawn = { x: cf.x + Math.cos(toLake) * 4, z: cf.z + Math.sin(toLake) * 4, yaw: toLake };
  progress(0.55, 'Placing landmarks'); await yieldUI();

  // 4) control map
  const ctrl = world.ctrl;
  const lhPoi = world.clearZones;
  for (let j = 0; j < W; j++) {
    const z = j * CELL - HALF;
    for (let i = 0; i < W; i++) {
      const x = i * CELL - HALF;
      const idx = j * W + i;
      const h = hm[idx];
      if (h < -3) continue;
      const hl = hm[j * W + Math.max(i - 1, 0)], hr = hm[j * W + Math.min(i + 1, W - 1)];
      const hd = hm[Math.max(j - 1, 0) * W + i], hu = hm[Math.min(j + 1, W - 1) * W + i];
      const g = Math.hypot(hr - hl, hu - hd) / (2 * CELL);
      let nearLake = 0;
      for (const lk of world.lakes) { const d = Math.hypot(x - lk.x, z - lk.z); nearLake = Math.max(nearLake, 1 - smoothstep(lk.R * 1.0, lk.R * 1.25, d)); }
      const treeline = 112 + (fbm(x * 0.01, z * 0.01, 3, 81) - 0.5) * 50;
      const fn = fbm(x * 0.0034 + 5, z * 0.0034 - 8, 5, 91);
      const past = x > 20 && Math.hypot(x - DINO.x, z - DINO.z) < 450;                       // the past is the same island, but deep in forest
      let F = smoothstep(past ? 0.31 : 0.40, past ? 0.5 : 0.58, fn) * (1 - smoothstep(0.38, 0.75, g)) * smoothstep(2.2, 6, h) * (1 - smoothstep(treeline - 25, treeline, h));
      let clear = 0, clearG = 0, hardC = 0;
      for (const c of lhPoi) { const kk = 1 - smoothstep(c.r, c.r + 10, Math.hypot(x - c.x, z - c.z)); if (kk > clear) clear = kk; if (!c.keepGrass && kk > clearG) clearG = kk; if (c.hard && kk > hardC) hardC = kk; }
      F *= 1 - clear;
      F *= 1 - 0.6 * nearLake;
      for (const gv of world.groves) { const gd = Math.hypot(x - gv.x, z - gv.z); if (gd < gv.r) F = Math.max(F, 0.97 * (1 - smoothstep(gv.r * 0.55, gv.r, gd)) * smoothstep(2.2, 6, h) * (1 - smoothstep(0.5, 0.85, g))); }
      let G = smoothstep(0.7, 2.4, h) * (1 - smoothstep(0.5, 0.95, g)) * (1 - smoothstep(treeline - 5, treeline + 35, h));
      G *= 1 - 0.55 * F;
      G *= 1 - 0.9 * clearG * (clearG > 0.5 ? 1 : 0.4); G *= 1 - sm01(hardC);
      const fl = fbm(x * 0.013 + 9, z * 0.013 + 3, 3, 95);
      let A = smoothstep(0.55, 0.72, fl) * G * (1 - F);
      let bed = 0;
      for (const lk of world.lakes) if (h < lk.L + 0.35 && Math.hypot(x - lk.x, z - lk.z) < lk.R * 1.7 && inLakeBasin(lk, x, z)) { F = 0; G = 0; A = 0; bed = Math.max(bed, clamp((lk.L + 0.35 - h) / 0.9, 0, 1)); }
      ctrl[idx * 4] = F * 255; ctrl[idx * 4 + 1] = G * 255; ctrl[idx * 4 + 2] = bed * 230; ctrl[idx * 4 + 3] = A * 255;
    }
    if (j % 64 === 0) { progress(0.55 + 0.2 * j / W, 'Painting biomes'); await yieldUI(); }
  }
  // dirt paths
  for (const poly of world.paths) {
    for (let s = 0; s < poly.length - 1; s++) {
      const [ax, az] = poly[s], [bx, bz] = poly[s + 1];
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 0.8);
      for (let k = 0; k <= n; k++) {
        const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n);
        for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
          const i = Math.round((x + HALF) / CELL) + di, j = Math.round((z + HALF) / CELL) + dj;
          if (i < 0 || j < 0 || i >= W || j >= W) continue;
          const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z);
          const v = (1 - smoothstep(1.1, 3.4, d)) * 255;
          const id = (j * W + i) * 4;
          if (v > ctrl[id + 2]) ctrl[id + 2] = v;
          ctrl[id + 1] *= 1 - v / 255 * 0.9; ctrl[id + 3] *= 1 - v / 255;
        }
      }
    }
  }
  // roads: bare earth down the middle, no grass, flowers or forest on them, and the trees kept back from the verge
  if (world.roadMask) for (let k = 0; k < W * W; k++) {
    const m = world.roadMask[k]; if (!m) continue;
    const v = m / 255, id = k * 4, core = smoothstep(0.62, 0.96, v);
    if (core * 255 > ctrl[id + 2]) ctrl[id + 2] = core * 255;
    ctrl[id] *= 1 - smoothstep(0.12, 0.5, v); ctrl[id + 1] *= 1 - core * 0.97; ctrl[id + 3] *= 1 - core;
  }
  world.dirtyCtrl = true;
  progress(0.75, 'World ready');
  return world;
}
const sm01 = (t) => clamp((t - 0.25) / 0.5, 0, 1);

function buildRoads(hm, legs, avoid) {
  const G = 8, N = Math.floor(S / G), at = (i) => i * G - HALF + G / 2, hAt = new Float32Array(N * N), ok = new Uint8Array(N * N), used = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = at(i), z = at(j), h = sampleH(x, z), k = j * N + i; hAt[k] = h; let good = h > 1.8;
    if (good) for (const lk of world.lakes) if (Math.hypot(x - lk.x, z - lk.z) < lk.R * 1.6 && h < lk.L + 0.9) { good = false; break; }
    if (good) for (const v of world.volcanoes) if (Math.hypot(x - v.x, z - v.z) < v.Rb * 0.84) { good = false; break; }
    ok[k] = good ? 1 : 0;
  }
  const cell = (p) => { const i = clamp(Math.floor((p.x + HALF) / G), 1, N - 2), j = clamp(Math.floor((p.z + HALF) / G), 1, N - 2); return j * N + i; };
  const nearestOk = (k0) => { if (ok[k0]) return k0; const i0 = k0 % N, j0 = (k0 / N) | 0; for (let r = 1; r < 9; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const i = i0 + di, j = j0 + dj; if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue; if (ok[j * N + i]) return j * N + i; } return -1; };
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
  const gCost = new Float32Array(N * N), from = new Int32Array(N * N), closed = new Uint8Array(N * N);
  function route(a, b) {
    gCost.fill(Infinity); closed.fill(0); from.fill(-1);
    const heap = [], bi = b % N, bj = (b / N) | 0, hx = (k) => { const dx = Math.abs(k % N - bi), dz = Math.abs(((k / N) | 0) - bj); return (Math.max(dx, dz) + 0.4142 * Math.min(dx, dz)) * G * 0.4; };
    const push = (k, f) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    gCost[a] = 0; push(a, hx(a));
    while (heap.length) {
      const [, k] = pop(); if (closed[k]) continue; closed[k] = 1; if (k === b) break;
      const i = k % N, j = (k / N) | 0;
      for (const [di, dj, w] of DIRS) {
        const ni = i + di, nj = j + dj; if (ni < 1 || nj < 1 || ni >= N - 1 || nj >= N - 1) continue;
        const n = nj * N + ni; if (closed[n] || !ok[n]) continue;
        const d = w * G, sl = Math.abs(hAt[n] - hAt[k]) / d; if (sl > 0.7) continue;
        const c = gCost[k] + d * (1 + 12 * sl + 240 * sl * sl) * (used[n] ? 0.4 : 1);
        if (c < gCost[n]) { gCost[n] = c; from[n] = k; push(n, c + hx(n)); }
      }
    }
    if (from[b] < 0 && a !== b) return null;
    const out = []; for (let k = b; k >= 0; k = from[k]) { out.push(k); if (k === a) break; } return out.reverse();
  }
  const rw = new Float32Array(W * W), rh = new Float32Array(W * W);
  const plateau = (x, z) => { for (const c of world.clearZones) if (c.flat && Math.hypot(x - c.x, z - c.z) < c.flat + 6) return true; return false; };
  world.roads = [];
  for (const [A, B] of legs) {
    const a = nearestOk(cell(A)), b = nearestOk(cell(B)); if (a < 0 || b < 0 || a === b) continue;
    const ks = route(a, b); if (!ks || ks.length < 2) continue;
    for (const k of ks) used[k] = 1;
    let pts = [[A.x, A.z], ...ks.slice(1, -1).map((k) => [at(k % N), at((k / N) | 0)]), [B.x, B.z]];
    for (let it = 0; it < 3; it++) { const o = pts.map((q) => q.slice()); for (let i = 1; i < pts.length - 1; i++) { pts[i][0] = (o[i - 1][0] + o[i][0] * 2 + o[i + 1][0]) / 4; pts[i][1] = (o[i - 1][1] + o[i][1] * 2 + o[i + 1][1]) / 4; } }   // iron the grid's zigzags out of the line
    for (let it = 0; it < 3; it++) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i], p1 = pts[i + 1]; q.push([p0[0] * 0.75 + p1[0] * 0.25, p0[1] * 0.75 + p1[1] * 0.25], [p0[0] * 0.25 + p1[0] * 0.75, p0[1] * 0.25 + p1[1] * 0.75]); } q.push(pts[pts.length - 1]); pts = q; }
    // resample every 2 m, smooth the height along the track, then press it into the ground
    const sm = [[pts[0][0], pts[0][1]]];
    for (let i = 1; i < pts.length; i++) { let [px, pz] = sm[sm.length - 1]; const [qx, qz] = pts[i]; let d = Math.hypot(qx - px, qz - pz); while (d >= 2) { px += (qx - px) / d * 2; pz += (qz - pz) / d * 2; sm.push([px, pz]); d = Math.hypot(qx - px, qz - pz); } }
    let hs = sm.map(([x, z]) => sampleH(x, z));
    const pin = sm.map(([x, z], i) => i === 0 || i === sm.length - 1 || plateau(x, z));   // the track meets each site at the site's own level
    // where this leg joins or shares a track that is already cut, it takes that track's level: no step at a junction
    for (let i = 0; i < sm.length; i++) { const id = Math.round((sm[i][1] + HALF) / CELL) * W + Math.round((sm[i][0] + HALF) / CELL); if (rw[id] > 0.55) { hs[i] = rh[id]; pin[i] = true; } }
    for (let it = 0; it < 10; it++) { const o = hs.slice(); for (let i = 0; i < hs.length; i++) { let t = 0, n = 0; for (let d = -12; d <= 12; d++) { const q = i + d; if (q >= 0 && q < hs.length) { t += o[q]; n++; } } if (!pin[i]) hs[i] = t / n; } }
    // no stretch steeper than about one in six: from each pinned end the level is walked out both ways and clamped, so a site's
    // forecourt meets the hill road through a cutting or a low embankment instead of a ramp no car can climb
    { const G = 0.34; for (let it = 0; it < 4; it++) { for (let i = 1; i < hs.length; i++) if (!pin[i]) hs[i] = Math.min(hs[i - 1] + G, Math.max(hs[i - 1] - G, hs[i])); for (let i = hs.length - 2; i >= 0; i--) if (!pin[i]) hs[i] = Math.min(hs[i + 1] + G, Math.max(hs[i + 1] - G, hs[i])); } }
    for (let i = 0; i < sm.length; i++) {
      const [x, z] = sm[i], flat = plateau(x, z), ci = Math.round((x + HALF) / CELL), cj = Math.round((z + HALF) / CELL);
      const kf = avoid ? smoothstep(58, 92, Math.hypot(x - avoid.x, z - avoid.z)) : 1; if (kf <= 0) continue;      // the track gives out before the crash site: nothing is cut or worn through the wreck
      for (let dj = -9; dj <= 9; dj++) for (let di = -9; di <= 9; di++) {
        const ii = ci + di, jj = cj + dj; if (ii < 0 || jj < 0 || ii >= W || jj >= W) continue;
        const d = Math.hypot(ii * CELL - HALF - x, jj * CELL - HALF - z), w = (1 - smoothstep(5.6, 17, d)) * kf, id = jj * W + ii;      // a level bench wider than the paving, so no bank leans over the road
        if (w > rw[id]) { rw[id] = w; rh[id] = flat ? hm[id] : hs[i]; }
      }
    }
    world.roads.push(sm.filter((q, i) => (i % 3 === 0 || i === sm.length - 1) && !(avoid && Math.hypot(q[0] - avoid.x, q[1] - avoid.z) < 76)));
  }
  world.roadMask = new Uint8Array(W * W);
  for (let k = 0; k < W * W; k++) if (rw[k] > 0) { if (hm[k] > 0.8) hm[k] += (rh[k] - hm[k]) * rw[k]; world.roadMask[k] = rw[k] * 255; }
  // a track that ends by dropping down a bank (the jungle sits in a hollow under a cliff) stops at the top: the end is walked back
  // to the first stretch a car could drive, and the worn earth below it is grown back over
  const H = (x, z) => hm[clamp(Math.round((z + HALF) / CELL), 0, W - 1) * W + clamp(Math.round((x + HALF) / CELL), 0, W - 1)];
  const unpaint = (x, z) => { const ci = Math.round((x + HALF) / CELL), cj = Math.round((z + HALF) / CELL); for (let dj = -6; dj <= 6; dj++) for (let di = -6; di <= 6; di++) { const ii = ci + di, jj = cj + dj; if (ii < 0 || jj < 0 || ii >= W || jj >= W || Math.hypot(di, dj) > 6) continue; world.roadMask[jj * W + ii] = 0; } };
  world.roads = world.roads.map((r) => {
    const st = (i) => Math.abs(H(r[i + 1][0], r[i + 1][1]) - H(r[i][0], r[i][1])) / (Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]) || 1) > 0.42;
    let b = r.length - 1; for (let i = r.length - 2; i >= Math.max(0, r.length - 8); i--) if (st(i)) b = i;
    let a = 0; for (let i = 0; i < Math.min(r.length - 1, 8); i++) if (st(i)) a = i + 1;
    if ((a === 0 && b === r.length - 1) || b - a < 4) return r;
    for (let i = b + 1; i < r.length; i++) unpaint(r[i][0], r[i][1]); for (let i = 0; i < a; i++) unpaint(r[i][0], r[i][1]);
    return r.slice(a, b + 1);
  });
}
function lerpv(a, b, t) { return a + (b - a) * t; }
