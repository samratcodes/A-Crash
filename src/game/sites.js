// Explorable sites: ancient temple and hidden cave.
import { weather } from './skin.js';
import { makePortal } from './portal.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { world, groundH, caveShape, CAVE_LEN } from './world.js';
import { mulberry32, vnoise, clamp } from './noise.js';
import { boxG, cylG, Parts, texClone } from './structures.js';
import { makeFlames } from './flames.js';
import { mergeStatic } from './bake.js';
import { brickTexture, roofTexture, hipRoof, strut, gajur, pataka, pendant, lion, lionPaint, nandi, lattice } from './temple_pagoda.js';
const makeTorch = (parent, x, y, z, s = 1) => makeFlames(parent, [{ x, y, z, s: 0.34 * s }], { embers: s >= 2 ? 8 : 5, seed: 5 + Math.abs((x * 7 + z * 3) | 0) % 50 }).group;      // torches and braziers burn with real flames

const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- textures
function glyphTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c = cv.getContext('2d');
  c.clearRect(0, 0, 512, 128); c.strokeStyle = '#f2c46a'; c.fillStyle = '#f2c46a'; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
  const R = mulberry32(5);
  for (let i = 0; i < 8; i++) {
    const x = 32 + i * 62, y = 64; c.save(); c.translate(x, y);
    const k = (R() * 6) | 0;
    c.beginPath();
    if (k === 0) { c.arc(0, 0, 18, 0, TAU); c.moveTo(0, -18); c.lineTo(0, 18); }
    else if (k === 1) { c.moveTo(-18, 18); c.lineTo(0, -20); c.lineTo(18, 18); c.closePath(); c.moveTo(0, -4); c.lineTo(0, 18); }
    else if (k === 2) { for (let a = 0; a < 7; a += 0.2) c.lineTo(Math.cos(a) * (3 + a * 3), Math.sin(a) * (3 + a * 3)); }
    else if (k === 3) { c.rect(-16, -16, 32, 32); c.moveTo(-16, 0); c.lineTo(16, 0); c.moveTo(0, -16); c.lineTo(0, 16); }
    else if (k === 4) { c.moveTo(-18, -14); c.lineTo(18, -14); c.moveTo(-18, 0); c.lineTo(18, 0); c.moveTo(-18, 14); c.lineTo(18, 14); c.moveTo(0, -20); c.lineTo(0, 20); }
    else { c.arc(-8, 0, 12, 0, TAU); c.moveTo(20, 0); c.arc(8, 0, 12, 0, TAU); }
    c.stroke(); c.restore();
  }
  c.lineWidth = 3; c.strokeRect(6, 18, 500, 92);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function signTexture(text, w = 1024, h = 256) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d');
  c.fillStyle = '#3a2a1c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9b87a'; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20);
  for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${40 + Math.random() * 50},${30 + Math.random() * 30},20,.25)`; c.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 60, 2); }
  c.fillStyle = '#f3e3b8'; c.font = 'bold 120px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 6);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}


// ---------------------------------------------------------------- baked stone textures (cut sandstone blocks + rough cave rock)
function bakeStone(mode, seed) {
  const N = mode === 'blocks' ? 512 : 256, hgt = new Float32Array(N * N), cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'), img = c.createImageData(N, N), d = img.data;
  const n1 = (x, y, f, sd) => vnoise(x * f, y * f, sd);
  const tn = (u, v, f, sd) => (1 - u) * (1 - v) * n1(u, v, f, sd) + u * (1 - v) * n1(u - 1, v, f, sd) + (1 - u) * v * n1(u, v - 1, f, sd) + u * v * n1(u - 1, v - 1, f, sd);
  const fb = (u, v, f, sd) => tn(u, v, f, sd) * 0.55 + tn(u, v, f * 2, sd + 1) * 0.3 + tn(u, v, f * 4, sd + 2) * 0.15;
  const hs3 = (a, b, sd) => { const t = Math.sin(a * 127.1 + b * 311.7 + sd * 74.7) * 43758.5453; return t - Math.floor(t); };
  const vor = (u, v, cells, sd) => {
    const x = u * cells, y = v * cells, ix = Math.floor(x), iy = Math.floor(y); let f1 = 9, f2 = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx, cy = iy + dy, wx = ((cx % cells) + cells) % cells, wy = ((cy % cells) + cells) % cells;
      const d = Math.hypot(cx + hs3(wx, wy, sd) - x, cy + hs3(wx, wy, sd + 1) - y);
      if (d < f1) { f2 = f1; f1 = d; id = hs3(wx, wy, sd + 2); } else if (d < f2) f2 = d;
    }
    return [f1, f2, id];
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = y * N + x, g = fb(u, v, 5, seed), g2 = fb(u, v, 11, seed + 7);
    let h, r, gg, b;
    if (mode === 'blocks') {
      // weathered limestone ashlar: rows of uneven blocks, chipped edges, rain streaks running down from the joints, lichen, fine grain
      const rows = 4, row = Math.floor(v * rows), fv = v * rows - row;
      const rh = (k) => Math.abs(Math.sin(row * 12.9898 + k * 78.233 + seed) * 43758.5453) % 1;
      const nb = 2 + Math.floor(rh(0.5) * 2), off = rh(1.7);                       // two or three blocks per row, shifted
      const uu = (u + off) * nb, col = Math.floor(uu), fu = uu - col;
      const wob = (fb(u, v, 22, seed + 3) - 0.5) * 0.06;                           // chipped, irregular joints
      const du = Math.min(fu, 1 - fu) / nb * rows * 0.9 + wob, dv = Math.min(fv, 1 - fv) * 0.45 + wob * 0.6, e = Math.min(du, dv), m = sm(0.006, 0.03, e);
      const hs = Math.abs(Math.sin(row * 12.9898 + (((col % nb) + nb) % nb) * 78.233 + seed) * 43758.5453) % 1;
      const grain = tn(u, v, 64, seed + 9) * 0.6 + tn(u, v, 128, seed + 10) * 0.4;
      const k = (0.84 + 0.22 * hs) * (0.8 + 0.32 * g) * (0.88 + 0.24 * grain);
      r = 176 * k; gg = 168 * k; b = 150 * k;
      // a warm or a grey cast per block
      const tint = (hs - 0.5) * 0.12; r *= 1 + tint; b *= 1 - tint;
      // rain streaks: dark vertical runs, strongest just under each joint
      const streak = sm(0.55, 0.9, tn(u * 3, v * 0.25, 9, seed + 30)) * (0.35 + 0.65 * sm(0.0, 0.6, fv)) * 0.32;
      r *= 1 - streak; gg *= 1 - streak; b *= 1 - streak * 0.9;
      // lichen and moss, mostly on the upper edge of each block
      const lich = sm(0.62, 0.82, fb(u, v, 7, seed + 20)) * (0.25 + 0.75 * sm(0.4, 0.0, fv)) * 0.8;
      r += (96 - r) * lich; gg += (112 - gg) * lich; b += (70 - b) * lich;
      const mortar = 1 - m; r = r * (1 - mortar * 0.38); gg = gg * (1 - mortar * 0.38); b = b * (1 - mortar * 0.34);
      h = m * 0.7 + 0.18 * g2 + 0.12 * grain + 0.05 * hs - 0.2 * (1 - sm(0.0, 0.06, e));
    } else {
      const vo = vor(u, v, 6, seed), edge = vo[1] - vo[0], cr = 1 - sm(0.0, 0.09, edge), plate = 0.8 + 0.35 * vo[2], strata = 0.5 + 0.5 * Math.sin(v * 38 + g * 6);
      const k = (0.62 + 0.55 * g) * plate * (0.92 + 0.14 * strata) * (1 - cr * 0.42);
      r = 172 * k; gg = 160 * k; b = 142 * k; h = sm(0.0, 0.5, edge) * 0.55 + g * 0.35 + 0.1 * g2;
    }
    hgt[i] = h; d[i * 4] = clamp(r, 0, 255); d[i * 4 + 1] = clamp(gg, 0, 255); d[i * 4 + 2] = clamp(b, 0, 255); d[i * 4 + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  const albedo = new THREE.CanvasTexture(cv); albedo.colorSpace = THREE.SRGBColorSpace; albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping; albedo.anisotropy = 4;
  const nc = document.createElement('canvas'); nc.width = nc.height = N; const nx = nc.getContext('2d'), ni = nx.createImageData(N, N), nd = ni.data, S = mode === 'blocks' ? 5 : 4;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hx = hgt[y * N + ((x + 1) % N)] - hgt[y * N + ((x + N - 1) % N)], hy = hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x];
    const ax = -hx * S, ay = hy * S, l = Math.hypot(ax, ay, 1), i = (y * N + x) * 4;
    nd[i] = (ax / l * 0.5 + 0.5) * 255; nd[i + 1] = (ay / l * 0.5 + 0.5) * 255; nd[i + 2] = (1 / l * 0.5 + 0.5) * 255; nd[i + 3] = 255;
  }
  nx.putImageData(ni, 0, 0);
  const normal = new THREE.CanvasTexture(nc); normal.wrapS = normal.wrapT = THREE.RepeatWrapping; normal.anisotropy = 4;
  return { albedo, normal };
}

// ---------------------------------------------------------------- loft helper (grid of rings -> indexed geometry)
function loftGeo(rings, closeU = false) {
  const nu = rings.length, nk = rings[0].length, pos = new Float32Array(nu * nk * 3), uv = new Float32Array(nu * nk * 2), idx = [];
  let acc = 0;
  for (let i = 0; i < nu; i++) {
    let arc = 0;
    for (let k = 0; k < nk; k++) {
      const p = rings[i][k]; pos.set(p, (i * nk + k) * 3);
      if (k > 0) { const q = rings[i][k - 1]; arc += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
      uv[(i * nk + k) * 2] = arc / 3.2; uv[(i * nk + k) * 2 + 1] = i * 0.42;
    }
  }
  for (let i = 0; i < nu - 1; i++) for (let k = 0; k < nk - 1; k++) {
    const a = i * nk + k, b = a + 1, c = a + nk, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function buildSites(scene, ctx) {
  const { bt, pool, S } = ctx;
  const out = { items: [], portals: [], update() { }, caveAmount: () => 0 };
  const blocks = bakeStone('blocks', 11), rockT = bakeStone('rock', 23);
  const TPB = brickTexture(), TPR = roofTexture();
  const stoneBase = blocks.albedo, stoneN = blocks.normal;
  const mats = {
    stone: weather(new THREE.MeshStandardMaterial({ map: blocks.albedo, normalMap: blocks.normal, roughness: 0.95 }), { k: 0.85 }),      // old stone: stained and green with damp (skin.js)
    dark: weather(new THREE.MeshStandardMaterial({ map: blocks.albedo, normalMap: blocks.normal, color: 0x9a948a, roughness: 0.96 }), { k: 0.85 }),
    moss: new THREE.MeshStandardMaterial({ color: 0x4f6b33, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc89a30, emissive: 0xd8a030, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.8 }),
    // the Nepali temple (temple_pagoda.js): thin red brick, dark carved timber, gilded copper roofs, silver doors, a golden bull
    brick: weather(new THREE.MeshStandardMaterial({ map: TPB.albedo, normalMap: TPB.normal, roughness: 0.9 }), { k: 0.55 }),
    carved: new THREE.MeshStandardMaterial({ map: bt.planks.albedo, normalMap: bt.planks.normal, color: 0x86644a, roughness: 0.8, emissive: 0x1a120c, emissiveIntensity: 0.5 }),
    soffit: new THREE.MeshStandardMaterial({ map: bt.planks.albedo, color: 0x9a7656, roughness: 0.95, emissive: 0x24180e, emissiveIntensity: 0.6 }),
    roof: new THREE.MeshStandardMaterial({ map: TPR.albedo, normalMap: TPR.normal, color: 0xffffff, metalness: 0.25, roughness: 0.4, emissiveMap: TPR.albedo, emissive: 0x8a6a3a, emissiveIntensity: 0.4 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xd6a63c, emissive: 0x6a4810, emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.45 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xcfcbc0, roughness: 0.3, metalness: 0.4, emissive: 0x1c1b18, emissiveIntensity: 0.3 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc89c42, roughness: 0.34, metalness: 0.42, emissive: 0x3a280a, emissiveIntensity: 0.35 }),
    lion: weather(new THREE.MeshStandardMaterial({ map: blocks.albedo, normalMap: blocks.normal, color: 0xa8a294, roughness: 0.92 }), { k: 0.9 }),
    paint: new THREE.MeshStandardMaterial({ color: 0x6a1a12, roughness: 0.6 }),
    wood: new THREE.MeshStandardMaterial({ map: bt.planks.albedo, normalMap: bt.planks.normal, color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide }),
    woodDark: new THREE.MeshStandardMaterial({ map: bt.planks.albedo, normalMap: bt.planks.normal, color: 0xb8a690, roughness: 1, side: THREE.DoubleSide }),
    rock: new THREE.MeshStandardMaterial({ map: rockT.albedo, normalMap: rockT.normal, roughness: 1, vertexColors: true, side: THREE.DoubleSide }),
    rockIn: new THREE.MeshStandardMaterial({ map: rockT.albedo, normalMap: rockT.normal, color: 0xd0c8bc, roughness: 0.92, vertexColors: true, side: THREE.DoubleSide }),
    black: new THREE.MeshStandardMaterial({ color: 0x2a2a2d, roughness: 0.9 }),
    boulder: new THREE.MeshStandardMaterial({ map: rockT.albedo, normalMap: rockT.normal, color: 0xc4bcae, roughness: 1 }),
  };
  const glyphMat = new THREE.MeshStandardMaterial({ map: glyphTexture(), emissiveMap: null, color: 0x201810, emissive: 0xf2c46a, emissiveIntensity: 0.4, transparent: true, alphaTest: 0.3, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 });      // carved panels sit a hair off the wall: without the offset the two surfaces fight for the same depth and shimmer from a distance
  glyphMat.emissiveMap = glyphMat.map;
  const tickers = [];

  const cast = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
  const addMerged = (parent, P, key, mat, cs = true) => { const m = P.mesh(key, mat, cs); if (m) parent.add(m); return m; };

  // =============================================================== ANCIENT TEMPLE
  {
    const tp = world.pois.temple, h0 = tp.y, phi = tp.yaw, c = Math.cos(phi), s = Math.sin(phi);
    const Wd = (lx, lz) => [tp.x + lx * c - lz * s, tp.z + lx * s + lz * c];
    const g = new THREE.Group(); g.position.set(tp.x, h0, tp.z); g.rotation.y = -phi; scene.add(g);
    const P = new Parts(), R = mulberry32(31);
    const box = (key, x, y0, z, w, h, d, ry = 0, tile = 1.6) => P.add(key, boxG(w, h, d, tile), x, y0 + h / 2, z, 0, ry, 0);
    const col = (lx, lz, hx, hz, top) => { const [x, z] = Wd(lx, lz); S.colBoxes.push({ x, z, hx, hz, c, s, br: Math.hypot(hx, hz), top: h0 + top }); };
    const circ = (lx, lz, r, top) => { const [x, z] = Wd(lx, lz); S.colCircles.push({ x, z, r, top: h0 + top }); };
    const floor = (lx, lz, hx, hz, y) => { const [x, z] = Wd(lx, lz); S.floors.push({ x, z, hx, hz, c, s, y: h0 + y, br: Math.hypot(hx, hz) }); };
    // pyramid tiers
    const tiers = [[30, 1.6], [22, 5.2], [14, 8.8]];
    tiers.forEach(([w, top], i) => {
      box('stone', 0, -0.9, 0, w, top + 0.9, w, 0, 1.8);
      box('dark', 0, top - 0.42, 0, w + 0.9, 0.42, w + 0.9, 0, 1.2);   // cornice
      col(0, 0, w / 2, w / 2, top); floor(0, 0, w / 2, w / 2, top);
      // moss on the tops
      for (let k = 0; k < 7; k++) { const mw = 1 + R() * 2.4, mx = (R() - 0.5) * (w - 2), mz = (R() - 0.5) * (w - 2); box('moss', mx, top + 0.01, mz, mw, 0.05, mw * (0.5 + R() * 0.8), R() * 3); }
    });
    // what a mason would have left on it: a moulding round each tier between its courses (kept clear of the glyph panels), quoins
    // laid long and short up every corner, and blocks fallen from the upper tiers lying round the foot
    tiers.forEach(([w, top], i) => {
      const y0 = i ? tiers[i - 1][1] : -0.9, h = top - y0, o = w / 2 + 0.07;
      if (i) { const yb = y0 + h * 0.3; for (const sd of [-1, 1]) { box('dark', 0, yb, sd * o, w + 0.26, 0.22, 0.14, 0, 1.0); box('dark', sd * o, yb, 0, 0.14, 0.22, w + 0.26, 0, 1.0); } }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0, y = y0; y < top - 0.5; k++, y += 0.6) { const long = (k + (sx * sz > 0 ? 0 : 1)) % 2 === 0;
        box(k % 3 === 1 ? 'dark' : 'stone', sx * (w / 2 - (long ? 0.42 : 0.22)), y, sz * (w / 2 - (long ? 0.22 : 0.42)), long ? 0.98 : 0.58, 0.56, long ? 0.58 : 0.98, 0, 1.0); }
    });
    for (let k = 0; k < 16; k++) { const a = R() * Math.PI * 2, d = 15.6 + R() * 3.2, x = Math.cos(a) * d, z = Math.sin(a) * d; if (x > 12 && Math.abs(z) < 7) continue;      // never on the approach to the stair
      const sw = 0.45 + R() * 0.75; box(R() < 0.4 ? 'dark' : 'stone', x, -0.25, z, sw * 1.3, sw * 0.8, sw, R() * 3, 1.0); if (sw > 0.75) circ(x, z, sw * 0.6, sw * 0.6); }
    // main stairway (a wedge of steps climbing all three tiers)
    // main stairway (a wedge of steps climbing all three tiers)
    const N = 40, runTot = 17, riseTot = 8.8, run = runTot / N, rise = riseTot / N;
    for (let i = 0; i < N; i++) {
      const x = 24 - (i + 0.5) * run, top = (i + 1) * rise - 0.02;
      box('stone', x, -0.9, 0, run + 0.002, top + 0.9, 6.2 + (i % 2) * 0.004, 0, 1.6);
      box('dark', x, 0, 3.55, run + 0.002, top + 0.75, 0.55 + (i % 2) * 0.004, 0, 1.2); box('dark', x, 0, -3.55, run + 0.002, top + 0.75, 0.55 + (i % 2) * 0.004, 0, 1.2);
    }
    { const [x, z] = Wd(15.5, 0); S.ramps.push({ x, z, hx: 8.5, hz: 3.0, c: Math.cos(phi + Math.PI), s: Math.sin(phi + Math.PI), y0: h0 + 0.11, y1: h0 + 8.8, br: Math.hypot(8.5, 3.0) }); }
    // the temple on the summit, in the style of Pashupatinath (temple_pagoda.js): a square shrine of thin red brick with carved timber,
    // its real door on the stair side and blind silver doors on the other three, a two-tiered roof of gilded copper on carved struts,
    // the golden finial and its banner. The walls, the door opening and every collider are where the old shrine had them.
    const T = 8.8, wallH = 4.4;
    box('brick', -4.05, T, 0, 0.9, wallH, 9, 0, 1.2); box('brick', 0, T, 4.05, 9, wallH, 0.9, 0, 1.2); box('brick', 0, T, -4.05, 9, wallH, 0.9, 0, 1.2);
    box('brick', 4.05, T, 2.9, 0.9, wallH, 3.2, 0, 1.2); box('brick', 4.05, T, -2.9, 0.9, wallH, 3.2, 0, 1.2); box('brick', 4.05, T + 3.3, 0, 0.9, 1.1, 3.0, 0, 1.2);
    box('carved', 0, T + wallH, 0, 9.8, 0.5, 9.8, 0, 1.2);                                   // timber band crowning the walls (the shrine's ceiling)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box('carved', sx * 4.5, T, sz * 4.5, 0.7, wallH, 0.7, 0, 1.0); circ(sx * 4.5, sz * 4.5, 0.62, T + wallH); }   // corner posts
    for (const sd of [-1, 1]) { box('carved', 0, T + wallH - 0.95, sd * 4.56, 9.0, 0.26, 0.14, 0, 1.0); box('carved', sd * 4.56, T + wallH - 0.95, 0, 0.14, 0.26, 9.0, 0, 1.0); box('stone', 0, T, sd * 4.62, 8.0, 0.38, 0.3, 0, 1.0); }
    box('stone', -4.62, T, 0, 0.3, 0.38, 8.0, 0, 1.0);
    col(-4.05, 0, 0.45, 4.5, T + wallH); col(0, 4.05, 4.5, 0.45, T + wallH); col(0, -4.05, 4.5, 0.45, T + wallH); col(4.05, 2.9, 0.45, 1.6, T + wallH); col(4.05, -2.9, 0.45, 1.6, T + wallH);
    // the real door's frame: carved posts, a long lintel, a gilt torana above; slim carved pillars either side (the old posts' places)
    { for (const sz of [-1, 1]) { P.add('carved', boxG(0.24, 3.55, 0.28, 1.0), 4.6, T + 1.775, sz * 1.44); box('carved', 4.9, T, sz * 1.65, 0.36, 4.1, 0.36, 0, 1.0); box('carved', 4.9, T + 4.0, sz * 1.65, 0.56, 0.24, 0.56, 0, 1.0); circ(4.9, sz * 1.65, 0.3, T + 4.2); }
      P.add('carved', boxG(0.3, 0.26, 4.4, 1.0), 4.62, T + 3.43, 0);
      const tor = new THREE.CylinderGeometry(0.78, 0.78, 0.08, 20, 1, false, 0, Math.PI); tor.rotateZ(Math.PI / 2); P.add('trim', tor, 4.66, T + 3.56, 0);
      const rim = new THREE.TorusGeometry(0.8, 0.05, 6, 20, Math.PI); rim.rotateY(Math.PI / 2); P.add('trim', rim, 4.7, T + 3.56, 0); }
    // three blind doors, silver behind carved frames, each under its own torana (Pashupatinath has a door on every side)
    for (const [nx, nz] of [[-1, 0], [0, 1], [0, -1]]) {
      const ry = Math.atan2(-nz, nx), at = (d, y, t) => [nx * d - nz * t, y, nz * d + nx * t];   // d = out from the wall centre line, t = along the wall
      const add = (key, g, d, y, t) => { g.rotateY(ry); const [x, yy, z] = at(d, y, t); P.add(key, g, x, yy, z); };
      add('silver', boxG(0.08, 3.0, 2.3, 1.0), 4.55, T + 1.55, 0);
      for (const yb of [0.5, 1.55, 2.6]) add('trim', boxG(0.1, 0.1, 2.2, 1.0), 4.6, T + yb, 0);
      for (const t of [-1.3, 1.3]) add('carved', boxG(0.24, 3.3, 0.26, 1.0), 4.62, T + 1.65, t);
      add('carved', boxG(0.28, 0.24, 3.8, 1.0), 4.64, T + 3.36, 0);
      const tor = new THREE.CylinderGeometry(0.66, 0.66, 0.08, 18, 1, false, 0, Math.PI); tor.rotateZ(Math.PI / 2); add('trim', tor, 4.68, T + 3.48, 0);
    }
    // upper storey: smaller, its latticed windows looking out between the second roof's struts
    const U = 3.2, uy0 = T + wallH + 0.5, uy1 = T + 8.0;
    for (const sd of [-1, 1]) { box('brick', sd * (U - 0.2), uy0, 0, 0.4, uy1 - uy0, U * 2, 0, 1.2); box('brick', 0, uy0, sd * (U - 0.2), U * 2 - 0.8, uy1 - uy0, 0.4, 0, 1.2); }
    box('carved', 0, uy1 - 0.3, 0, U * 2 + 0.3, 0.3, U * 2 + 0.3, 0, 1.0);
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const g2 of lattice(nx * (U + 0.02), T + 7.15, nz * (U + 0.02), 1.4, 0.9, Math.atan2(-nz, nx))) P.add('carved', g2);
    // the two gilded roofs, timber undersides, fascia boards, gilt hips; the carved struts under them; bells along the eaves
    const R1 = hipRoof(6.6, T + 4.75, 3.15, T + 6.45), R2 = hipRoof(4.9, T + 8.3, 0.9, T + 10.3, { lift: 0.18 });
    for (const Rf of [R1, R2]) { Rf.top.forEach((q) => P.add('roof', q)); Rf.under.forEach((q) => P.add('soffit', q)); Rf.fascia.forEach((q) => P.add('carved', q)); Rf.hips.forEach((q) => P.add('trim', q)); }
    const strutsOn = (wallHalf, yLow, eaveHalf, Rf, us, skipDoor) => {
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const u of us) {
        if (skipDoor && nx === 1 && Math.abs(u) < 1.9) continue;
        const tx = -nz, tz = nx, e = eaveHalf - 0.3, top = Rf.yAt(e) - 0.2, a = [nx * (wallHalf + 0.1) + tx * u, yLow, nz * (wallHalf + 0.1) + tz * u], b = [nx * e + tx * u * e / wallHalf, top, nz * e + tz * u * e / wallHalf];
        strut(a, b).forEach((q) => P.add('carved', q));
      }
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const e = eaveHalf - 0.45; strut([sx * (wallHalf + 0.05), yLow + 0.15, sz * (wallHalf + 0.05)], [sx * e, Rf.yAt(e) - 0.22, sz * e]).forEach((q) => P.add('carved', q)); }   // the corner struts
    };
    strutsOn(4.5, T + 2.75, 6.6, R1, [-3.5, -2.2, -0.9, 0.9, 2.2, 3.5], true);
    strutsOn(U, T + 6.75, 4.9, R2, [-2.3, -1.0, 1.0, 2.3], false);
    for (const [E, y] of [[6.6, T + 4.75 - 0.16 - 0.3], [4.9, T + 8.3 - 0.16 - 0.3]]) for (let k = 0; k < 4; k++) {
      const nx = Math.round(Math.cos(k * Math.PI / 2)), nz = Math.round(Math.sin(k * Math.PI / 2)), n = Math.round(E * 2 / 0.6);
      for (let i = 0; i <= n; i++) { const u = -E + i * (2 * E / n), x = nx * (E - 0.04) - nz * u, z = nz * (E - 0.04) + nx * u, lift = (E === 6.6 ? 0.22 : 0.18) * Math.pow(Math.abs(u / E), 3); pendant(x, y + lift, z).forEach((q) => P.add('trim', q)); }
    }
    // the finial on its gilt cap, and the banner of gilt plates down the front of both roofs
    P.add('trim', boxG(2.0, 0.26, 2.0, 1.0), 0, T + 10.38, 0); P.add('trim', gajur(T + 10.5));
    pataka([[1.0, T + 10.62, 0], [1.05, R2.yAt(1.05) + 0.05, 0], [4.95, T + 8.3 + 0.05, 0], [4.97, R1.yAt(4.97) + 0.05, 0], [6.65, T + 4.75 + 0.05, 0], [6.7, T + 3.7, 0]]).forEach((q) => P.add('trim', q));
    box('dark', -2.6, T, -3.0, 1.0, 1.0, 1.0, 0, 1.0); circ(-2.6, -3.0, 0.7, T + 1.0);   // small plinth (an item rests on it)
    box('dark', -3.0, T, 0, 3.6, 0.2, 4.2, 0, 1.2);                                         // dais under the portal
    col(-3.3, 1.95, 0.35, 0.3, T + 4.2); col(-3.3, -1.95, 0.35, 0.3, T + 4.2);             // portal ring posts
    // glyph panels
    const glyphGeo = (w, h) => new THREE.PlaneGeometry(w, h);
    const glyphs = new THREE.Group(); g.add(glyphs);
    const gp = (x, y, z, ry, w = 4.4, h = 1.1) => { const m = new THREE.Mesh(glyphGeo(w, h), glyphMat); m.position.set(x, y, z); m.rotation.y = ry; glyphs.add(m); return m; };
    gp(-3.52, T + 2.2, 0, Math.PI / 2, 6.4, 1.6);
    for (const sz of [-1, 1]) { gp(11.06, 4.0, sz * 6.7, Math.PI / 2); gp(7.06, 7.5, sz * 4.4, Math.PI / 2, 3.0, 0.8); gp(15.06, 0.9, sz * 9, Math.PI / 2, 5, 0.9); }
    // guardian statues beside the stair foot, braziers
    for (const sz of [-1, 1]) {
      const x = 21.5, z = sz * 8;
      // a stone lion on a tall plinth either side of the stair foot, as at the Nepali temples; smaller ones climb the stair walls
      box('dark', x, -0.5, z, 2.6, 1.9, 2.6, 0, 1.2); box('stone', x, 1.25, z, 2.3, 0.15, 2.3, 0, 1.0);
      lion(1.25, x, 1.4, z, 0).forEach((q) => P.add('lion', q)); lionPaint(1.25, x, 1.4, z, 0).forEach((q) => P.add('paint', q));
      circ(x, z, 1.5, 5.2);
      for (const sx of [19, 13.5, 9]) { const i = Math.floor((24 - sx) / run), wy = (i + 1) * rise - 0.02 + 0.75; lion(0.42, sx, wy, sz * 3.55, 0).forEach((q) => P.add('lion', q)); lionPaint(0.42, sx, wy, sz * 3.55, 0).forEach((q) => P.add('paint', q)); }
      // brazier
      const bz = sz * 3.9, bx = 26.4;
      box('dark', bx, -0.3, bz, 0.9, 1.3, 0.9, 0, 1.0); const bowl = new THREE.CylinderGeometry(0.7, 0.4, 0.4, 10); P.add('black', bowl, bx, 1.2, bz); circ(bx, bz, 0.6, 1.6);
      makeTorch(g, bx, 1.35, bz, 2.1);
      const L = pool.add(0xff9040, 18, 1.6, g, bx, 2.2, bz); L.intensity = 6; tickers.push((t) => { L.intensity = (5 + 2.5 * ctxNight.v) * (0.88 + 0.12 * Math.sin(t * 13 + sz) * Math.sin(t * 5.1)); });
    }
    // Nandi, the golden bull, lying on his plinth on the causeway and looking up the stair at the temple door
    { const nxl = 31.5, [wx, wz] = Wd(nxl, 0), gy = groundH(wx, wz) - h0;
      box('dark', nxl, gy - 0.3, 0, 3.4, 0.95, 2.0, 0, 1.2); box('stone', nxl, gy + 0.6, 0, 3.6, 0.12, 2.2, 0, 1.0);
      nandi(1.05, nxl, gy + 0.72, 0, Math.PI).forEach((q) => P.add('brass', q)); col(nxl, 0, 1.75, 1.05, gy + 2.4); }   // solid as its plinth, room to walk round either side
    // causeway with pillars
    for (let i = 0; i < 9; i++) {
      const x0 = 28 + i * 4.4, [wx, wz] = Wd(x0 + 2.2, 0), gy = groundH(wx, wz) - h0;
      box('stone', x0 + 2.2, gy - 0.55, 0, 4.5, 0.62, 5.6, 0, 1.4);
    }
    for (let i = 0; i < 8; i++) for (const sz of [-1, 1]) {
      const x = 29.5 + i * 4.6, z = sz * 4.6, [wx, wz] = Wd(x, z), gy = groundH(wx, wz) - h0, broken = (i * 3 + (sz > 0 ? 1 : 0)) % 5 === 2;
      const h = broken ? 1.8 + R() * 1.0 : 5.2;
      const cyl = new THREE.CylinderGeometry(0.52, 0.62, h + 0.8, 10); { const uv = cyl.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * 4, uv.getY(q) * h / 1.8); }
      P.add('stone', cyl, x, gy - 0.8 + (h + 0.8) / 2, z);
      box('dark', x, gy - 0.8, z, 1.5, 0.5, 1.5, 0, 1.0);
      if (!broken) box('dark', x, gy + h - 0.3, z, 1.4, 0.55, 1.4, 0, 1.0); else { const drum = new THREE.CylinderGeometry(0.5, 0.55, 1.4, 9); P.add('stone', drum, x + 1.2, gy + 0.5, z + sz * 0.9, 0, 0, Math.PI / 2 + 0.2); }
      circ(x, z, 0.7, broken ? 3 : 6);
    }
    // stelae + fallen blocks on the plaza
    for (const [lx, lz] of [[-21, 10], [-21, -10], [4, 24], [4, -24], [-8, 21]]) {
      const ry = Math.atan2(-lx, -lz), [wx, wz] = Wd(lx, lz), gy = groundH(wx, wz) - h0;
      box('dark', lx, gy - 0.4, lz, 1.5, 3.9, 0.55, ry, 1.4); circ(lx, lz, 0.9, 4);
      const m = new THREE.Mesh(glyphGeo(1.1, 1.1), glyphMat); m.position.set(lx + Math.sin(ry) * 0.33, gy + 2.2, lz + Math.cos(ry) * 0.33); m.rotation.y = ry; glyphs.add(m);
    }
    for (let k = 0; k < 16; k++) { const a = R() * TAU, r = 18 + R() * 20, lx = Math.cos(a) * r, lz = Math.sin(a) * r, [wx, wz] = Wd(lx, lz), gy = groundH(wx, wz) - h0, sz = 0.6 + R() * 1.3; box(R() < 0.5 ? 'stone' : 'dark', lx, gy - 0.2, lz, sz * 1.4, sz * 0.8, sz, R() * 3, 1.2); circ(lx, lz, sz * 0.6, 1.0); }
    addMerged(g, P, 'stone', mats.stone); addMerged(g, P, 'dark', mats.dark); addMerged(g, P, 'moss', mats.moss, false); addMerged(g, P, 'black', mats.black);
    for (const k of ['brick', 'carved', 'roof', 'soffit', 'trim', 'silver', 'brass', 'lion', 'paint']) addMerged(g, P, k, mats[k], k !== 'paint');
    // interior: relic + torches + light
    // the gateway to the dinosaur world: a standing ring against the back wall of the shrine, facing the stairs
    {
      const pt = makePortal({ radius: 1.65, stone: mats.dark }); pt.group.position.set(-3.25, T + 2.2, 0); pt.group.rotation.y = Math.PI / 2; g.add(pt.group);
      const [px, pz] = Wd(-3.25, 0), pl = pool.add(0x8a64ff, 20, 1.4, g, -2.2, T + 2.2, 0); pl.intensity = 14;
      out.portals.push({ id: 'temple', x: px, y: h0 + T + 2.2, z: pz, nx: c, nz: s, r: 1.65, dest: 'dino' });
      const gate = { fx: pt, lit: true, x: px, y: h0 + T + 2.2, z: pz, r: 1.65 };       // story: the portal sleeps until the altar is complete
      // sealed: a stone slab fills the ring, chained across, with six empty sockets around a red sigil. Each crystal set on the altar
      // lights one socket; when the sixth is home the slab is gone and the gateway opens.
      const seal = new THREE.Group(); seal.position.z = 0.12; pt.group.add(seal);
      { const slab = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.66, 0.22, 40), mats.dark); slab.rotation.x = Math.PI / 2; seal.add(slab);
        const chainM = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.6, metalness: 0.7 });
        for (const a of [0.62, -0.62]) { const ch = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.12, 0.1), chainM); ch.rotation.z = a; ch.position.z = 0.16; seal.add(ch); }
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.2), chainM); lock.position.z = 0.2; seal.add(lock);
        const sig = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.16, 20), new THREE.MeshBasicMaterial({ color: 0xff3a22 })); sig.position.z = 0.31; seal.add(sig); seal.userData.sig = sig; sig.userData.keep = true;
        seal.userData.sock = [0, 1, 2, 3, 4, 5].map((i) => { const a = Math.PI / 2 + i / 6 * Math.PI * 2, m = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), new THREE.MeshBasicMaterial({ color: 0x241c1a })); m.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0.16); seal.add(m); return m; }); }
      mergeStatic(seal);      // the two chains and the lock: one mesh
      const SOCK = [0x58c8ff, 0x8fe05a, 0xe8e8ff, 0xff6a2a, 0x9a6aff, 0xfff2b0];      // water, land, soul, fire, dark, unified
      tickers.push((t) => { seal.visible = !gate.lit; if (seal.visible) { seal.userData.sig.material.color.setScalar(1).multiply(new THREE.Color(0xff3a22)).multiplyScalar(0.6 + 0.4 * Math.sin(t * 2.2)); seal.userData.sock.forEach((m, i) => m.material.color.setHex(i < (gate.n || 0) ? SOCK[i] : 0x241c1a)); } });
      tickers.push((t) => { pt.disc.visible = pt.sparks.visible = gate.lit; pt.update(t, ctxNight.v); pl.intensity = gate.lit ? 12 + 4 * Math.sin(t * 3.1) * Math.sin(t * 1.3) + 6 * ctxNight.v : 0.8; });
      // the shrine's own door, at the top of the stairs: two stone leaves banded in gold. Shut until it has been pushed and has
      // answered (story.js); then the leaves swing inward and stay open.
      const door = (() => {
        const leaves = [-1, 1].map((sz) => { const pv = new THREE.Group(); pv.position.set(4.05, T, sz * 1.3); const m = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.3, 1.3), mats.silver); m.position.set(0, 1.65, -sz * 0.65); m.castShadow = m.receiveShadow = true; pv.add(m);
          for (const y of [0.5, 1.65, 2.8]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 1.22), mats.gold); b.position.set(0, y, -sz * 0.65); pv.add(b); }
          const sun = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.44, 24, 1, false, sz > 0 ? Math.PI : 0, Math.PI), mats.gold); sun.rotation.z = Math.PI / 2; sun.position.set(0, 1.65, -sz * 1.3); pv.add(sun); g.add(pv); mergeStatic(pv); return pv; });      // (each leaf: two meshes, turning together)
        const [dx, dz] = Wd(4.05, 0), box0 = { x: dx, z: dz, hx: 0.32, hz: 1.3, c, s, br: 1.4, top: h0 + T + 3.3 }; let open = 1, want = 1, has = false;
        tickers.push(() => { open += (want - open) * 0.025; leaves.forEach((pv, i) => { pv.rotation.y = (i ? 1 : -1) * open * 1.5; }); });
        return { x: dx, z: dz, y: h0 + T, nx: c, nz: s, isOpen: () => want > 0.5,
          set(o, instant) { want = o ? 1 : 0; if (instant) open = want; if (!o && !has) { S.colBoxes.push(box0); has = true; } else if (o && has) { const i = S.colBoxes.indexOf(box0); if (i >= 0) S.colBoxes.splice(i, 1); has = false; } } };
      })();
      out.temple = { gate, door, at: (lx, ly, lz) => { const [x, z] = Wd(lx, lz); return { x, y: h0 + T + ly, z }; }, top: h0 + T, stairFoot: () => { const [x, z] = Wd(27, 0); return { x, z, y: groundH(x, z) }; } };
    }
    for (const sz of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.18), mats.dark); b.position.set(-3.55, T + 2.1, sz * 2.7); g.add(b); makeTorch(g, -3.5, T + 2.28, sz * 2.7, 1.0); }
    const sL = pool.add(0xffb060, 16, 1.6, g, -1.6, T + 2.8, 0); sL.intensity = 9;
    tickers.push((t) => { sL.intensity = (7 + 3 * ctxNight.v) * (0.92 + 0.08 * Math.sin(t * 9.3)); });
    tickers.push((t) => { glyphMat.emissiveIntensity = 0.35 + 1.1 * ctxNight.v + 0.1 * Math.sin(t * 0.8); });
    mergeStatic(glyphs);      // the seven glyph panels: one mesh
    out.items.push({ id: 'temple', name: 'Ancient Temple', x: tp.x, z: tp.z, r: 38 });
  }

  // =============================================================== HIDDEN CAVE
  {
    const cv = world.pois.cave, h0 = cv.y, phi = cv.yaw, c = Math.cos(phi), s = Math.sin(phi);
    const toW = (u, v) => [cv.x + u * c - v * s, cv.z + u * s + v * c];
    const g = new THREE.Group(); g.position.set(cv.x, h0, cv.z); g.rotation.y = -phi; scene.add(g);
    const R = mulberry32(77), K = 18;
    const hullColor = (geo, moss) => {
      const n = geo.attributes.normal, p = geo.attributes.position, col = new Float32Array(n.count * 3);
      for (let i = 0; i < n.count; i++) {
        const up = clamp(n.getY(i), 0, 1), nz = vnoise(p.getX(i) * 0.5 + 3, p.getZ(i) * 0.5, 91), m = moss ? clamp(sm(0.2, 0.7, up) * (0.8 + 0.6 * nz), 0, 1) : 0, b = 0.82 + 0.3 * vnoise(p.getX(i) * 0.8, p.getY(i) * 0.8 + p.getZ(i) * 0.3, 92);
        col[i * 3] = (0.95 * (1 - m) + 0.3 * m) * b; col[i * 3 + 1] = (0.92 * (1 - m) + 0.55 * m) * b; col[i * 3 + 2] = (0.86 * (1 - m) + 0.24 * m) * b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    };
    // outer hill hull
    const outerShape = (u) => {
      const sh = caveShape(Math.min(u, CAVE_LEN)); let Wo = sh.w + 5.6, Ho = sh.h + 3.6 + 0.8 * Math.sin(u * 0.23);
      if (u > CAVE_LEN) { const q = Math.sqrt(Math.max(0, 1 - ((u - CAVE_LEN) / 8) ** 2)); Wo = 5.6 * q; Ho = (sh.h + 3.6) * q; }
      return { v: sh.v, Wo, Ho };
    };
    const ringOuter = (u) => {
      const o = outerShape(u), pts = [];
      pts.push([u, -0.8, o.v - o.Wo * 0.98]);
      for (let k = 0; k <= K; k++) {
        const a = Math.PI * k / K, lat = o.v - o.Wo * Math.cos(a), y = o.Ho * Math.pow(Math.sin(a), 0.82);
        const amp = 0.9 * sm(0.0, 0.25, y), nx = vnoise(u * 0.23 + lat * 0.3, y * 0.3 + 5, 31) - 0.5, ny = vnoise(u * 0.19 + 8, lat * 0.27 + y * 0.3, 32) - 0.5;
        pts.push([u + nx * amp * 1.2, y + ny * amp * 1.4, lat + (vnoise(lat * 0.4, u * 0.3, 33) - 0.5) * amp * 1.4]);
      }
      pts.push([u, -0.8, o.v + o.Wo * 0.98]); return pts;
    };
    const ringInner = (u) => {
      const sh = caveShape(u), pts = [];
      for (let k = 0; k <= K; k++) {
        const a = Math.PI * k / K, lat = sh.v - sh.w * Math.cos(a), y = sh.h * Math.pow(Math.sin(a), 0.6) * (u < 0.01 ? 1 : 1);
        const amp = 0.28 * sm(0.0, 0.4, y) * sm(0, 2, u), nz = vnoise(u * 0.5 + lat * 0.4, y * 0.5, 41) - 0.5;
        pts.push([u, y + nz * amp * 1.3, lat + (vnoise(lat * 0.6 + 4, u * 0.5, 42) - 0.5) * amp * 1.5]);
      }
      return pts;
    };
    const outerRings = [], innerRings = [];
    for (let u = 0; u < 52.01; u += 1.3) outerRings.push(ringOuter(Math.min(u, 52)));
    for (let u = 0; u < CAVE_LEN + 0.01; u += 1.1) innerRings.push(ringInner(Math.min(u, CAVE_LEN)));
    const outerGeo = loftGeo(outerRings); hullColor(outerGeo, true);
    const innerGeo = loftGeo(innerRings); hullColor(innerGeo, false);
    g.add(cast(new THREE.Mesh(outerGeo, mats.rock), true, true)); g.add(cast(new THREE.Mesh(innerGeo, mats.rockIn), false, true));
    // portal face joining outer and inner arches at u = 0 (arch ring of outer minus inner)
    {
      const o = ringOuter(0).slice(1, -1), inn = ringInner(0), pos = [], idx = [];
      for (let k = 0; k <= K; k++) { pos.push(...o[k]); pos.push(...inn[k]); }
      for (let k = 0; k < K; k++) { const a = k * 2, b = a + 1, cc = a + 2, d = a + 3; idx.push(a, b, cc, cc, b, d); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const uv = []; for (let k = 0; k <= K; k++) { uv.push(k * 0.5, 0, k * 0.5, 1.2); } geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); hullColor(geo, false);
      g.add(cast(new THREE.Mesh(geo, mats.rock), true, true));
    }
    // floor strip
    {
      const rows = [], N = Math.ceil(CAVE_LEN / 1.1), pos = [], uv = [], idx = [];
      for (let i = 0; i <= N; i++) { const u = Math.min(i * 1.1, CAVE_LEN), sh = caveShape(u), w = sh.w + 0.2; for (let j = 0; j <= 4; j++) { const t = j / 4 * 2 - 1; pos.push(u, 0.04, sh.v + t * w); uv.push(u / 3, j * 0.5); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const fm = new THREE.MeshStandardMaterial({ map: rockT.albedo, normalMap: rockT.normal, color: 0x9a8a78, roughness: 1, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, fm); m.receiveShadow = true; g.add(m);
    }
    // colliders: solid rock slabs on either side of the passage
    {
      let prev = caveShape(0), pu = 0;
      for (let u = 2; u <= CAVE_LEN + 0.01; u += 2) {
        const cur = caveShape(u), a0 = Math.atan2(cur.v - prev.v, 2), len = Math.hypot(cur.v - prev.v, 2) + 0.8, um = (u + pu) / 2, vm = (cur.v + prev.v) / 2, wm = (cur.w + prev.w) / 2;
        for (const sg of [-1, 1]) {
          const off = wm + 2.6, [x, z] = toW(um - sg * off * Math.sin(a0), vm + sg * off * Math.cos(a0));
          S.colBoxes.push({ x, z, hx: len / 2, hz: 2.6, c: Math.cos(phi + a0), s: Math.sin(phi + a0), br: Math.hypot(len / 2, 2.6) });
        }
        prev = cur; pu = u;
      }
      const e = caveShape(CAVE_LEN - 4), [ex, ez] = toW(CAVE_LEN + 3, e.v); S.colBoxes.push({ x: ex, z: ez, hx: 4.5, hz: 10, c, s, br: 11 });
    }
    // entrance dressing: carved jambs + lintel, boulders
    {
      const P = new Parts(); const sh0 = caveShape(0), jx = -0.5;
      P.add('stone', boxG(1.0, 4.6, 1.3, 1.4), jx, 2.3, sh0.v - sh0.w - 0.55); P.add('stone', boxG(1.0, 4.6, 1.3, 1.4), jx, 2.3, sh0.v + sh0.w + 0.55);
      P.add('stone', boxG(1.5, 0.9, sh0.w * 2 + 3.6, 1.4), jx, 4.95, sh0.v);
      for (let i = 0; i < 9; i++) {
        const lu = -2.5 - R() * 3.5, side = i % 2 ? 1 : -1, lv = sh0.v + side * (sh0.w + 2.2 + R() * 7), r = 0.8 + R() * 1.3;
        const ico = new THREE.IcosahedronGeometry(r, 1); const p = ico.attributes.position; for (let k = 0; k < p.count; k++) { const f = 0.8 + 0.4 * vnoise(p.getX(k) * 2 + i, p.getZ(k) * 2, 51); p.setXYZ(k, p.getX(k) * f * 1.15, p.getY(k) * f * 0.8, p.getZ(k) * f); }
        ico.computeVertexNormals(); const [wx, wz] = toW(lu, lv), gy = groundH(wx, wz) - h0; P.add('dark', ico, lu, gy + r * 0.2, lv, R(), R() * 3, 0);
        S.colCircles.push({ x: wx, z: wz, r: r * 0.85 });
      }
      addMerged(g, P, 'stone', mats.stone); addMerged(g, P, 'dark', mats.boulder);
    }
    // stalactites / stalagmites
    {
      const geos = [];
      const ceil = (sh, lat) => { const q = clamp((lat - sh.v) / sh.w, -0.98, 0.98); return sh.h * Math.pow(Math.sqrt(1 - q * q), 0.6); };
      for (let i = 0; i < 90; i++) {
        const u = 3 + R() * (CAVE_LEN - 5), sh = caveShape(u); if (sh.w < 0.5) continue;
        const lat = sh.v + (R() * 2 - 1) * sh.w * 0.92, up = i % 3 === 0, len = 0.35 + R() * (sh.h > 5 ? 2.2 : 1.1), r = 0.1 + R() * 0.28;
        const cone = new THREE.ConeGeometry(r, len, 6, 1); const m = new THREE.Matrix4();
        if (up) { if (Math.abs((lat - sh.v) / sh.w) < 0.55) continue; m.makeTranslation(u, len / 2, lat); }
        else { m.makeRotationX(Math.PI); m.setPosition(u, ceil(sh, lat) - len / 2 + 0.05, lat); }
        cone.applyMatrix4(m); geos.push(cone);
      }
      const mm = new THREE.Mesh(mergeGeometries(geos.map((q) => (q.index ? q.toNonIndexed() : q))), new THREE.MeshStandardMaterial({ map: rockT.albedo, normalMap: rockT.normal, color: 0xd8d0c4, roughness: 0.9 })); mm.castShadow = false; g.add(mm);
    }
    // glowing crystals
    const crystalMat = [0x38d8ff, 0x9a70ff].map((e) => new THREE.MeshStandardMaterial({ color: 0x244a5c, emissive: e, emissiveIntensity: 1.3, roughness: 0.25, metalness: 0.2, flatShading: true }));
    const cry = [[], []];
    for (let i = 0; i < 16; i++) {
      const u = 6 + R() * (CAVE_LEN - 10), sh = caveShape(u); if (sh.w < 1) continue;
      const side = R() < 0.5 ? -1 : 1, lat = sh.v + side * sh.w * (0.78 + R() * 0.15), n = 3 + (R() * 4 | 0), kind = i % 2;
      for (let q = 0; q < n; q++) {
        const h = 0.4 + R() * 1.1, geo = new THREE.OctahedronGeometry(0.16 + R() * 0.1, 0); geo.scale(1, h / 0.2, 1);
        const m = new THREE.Matrix4().compose(new THREE.Vector3(u + (R() - 0.5) * 0.7, h * 0.35, lat + (R() - 0.5) * 0.7), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 0.8, R() * 3, (R() - 0.5) * 0.8)), new THREE.Vector3(1, 1, 1));
        geo.applyMatrix4(m); cry[kind].push(geo);
      }
    }
    cry.forEach((a, i) => { if (a.length) g.add(new THREE.Mesh(mergeGeometries(a.map((q) => (q.index ? q.toNonIndexed() : q))), crystalMat[i])); });
    // light sources inside
    const vCh = caveShape(32).v;
    const l1 = pool.add(0x58d0ff, 22, 1.5, g, 31, 3.2, vCh - 2); l1.intensity = 11;
    const l2 = pool.add(0xa88aff, 16, 1.5, g, 16, 2.4, caveShape(16).v); l2.intensity = 8;
    const l3 = pool.add(0xffa050, 14, 1.6, g, 2.5, 2.4, caveShape(2.5).v + 1.2); l3.intensity = 7;   // torch at the entrance
    makeTorch(g, 2.5, 1.55, caveShape(2.5).v + 1.2, 1.2);
    { const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6), mats.woodDark); sb.position.set(2.5, 0.75, caveShape(2.5).v + 1.2); g.add(sb); S.colCircles.push({ x: toW(2.5, caveShape(2.5).v + 1.2)[0], z: toW(2.5, caveShape(2.5).v + 1.2)[1], r: 0.2 }); }
    // altar + treasure
    {
      const u = 38, sh = caveShape(u), P = new Parts();
      P.add('dark', boxG(2.6, 0.9, 2.6, 1.2), u, 0.45, sh.v); P.add('stone', boxG(1.7, 0.35, 1.7, 1.2), u, 1.08, sh.v);
      addMerged(g, P, 'dark', mats.dark); addMerged(g, P, 'stone', mats.stone);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mats.gold); crystal.scale.set(0.8, 1.5, 0.8); crystal.position.set(u, 2.2, sh.v); g.add(crystal);
      const chest = new THREE.Group(); chest.position.set(u - 2.8, 0, sh.v + 2.2); chest.rotation.y = 0.6; g.add(chest);
      const cb = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 0.8), mats.wood); cb.position.y = 0.3; const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.3, 10, 1, false, 0, Math.PI), mats.wood); lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.set(0, 0.6, 0); lid.rotation.set(0, 0, Math.PI / 2);
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.12, 0.84), mats.gold); band.position.y = 0.55; chest.add(cb, lid, band);
      const [wx, wz] = toW(u, sh.v); S.colCircles.push({ x: wx, z: wz, r: 1.5 }); const [cx2, cz2] = toW(u - 2.8, sh.v + 2.2); S.colCircles.push({ x: cx2, z: cz2, r: 0.8 });
      const l4 = pool.add(0xffc060, 12, 1.5, g, u, 2.4, sh.v); l4.intensity = 4;
      tickers.push((t) => { crystal.rotation.y = t * 0.9; crystal.position.y = 2.2 + Math.sin(t * 1.3) * 0.12; l4.intensity = 4 + 0.6 * Math.sin(t * 2.1); });
    }
    tickers.push((t) => { crystalMat[0].emissiveIntensity = 1.15 + 0.25 * Math.sin(t * 1.7); crystalMat[1].emissiveIntensity = 1.15 + 0.25 * Math.sin(t * 1.3 + 2); });
    out.cave = { at: (u, off = 0) => { const sh = caveShape(u), [x, z] = toW(u, sh.v + off); return { x, z, y: h0 + 0.05 }; } };
    // how deep inside the player is (0 outside .. 1 deep) — drives the lighting dim
    out.caveAmount = (x, y, z) => {
      const dx = x - cv.x, dz = z - cv.z, u = dx * c + dz * s, v = -dx * s + dz * c;
      if (u < -2 || u > CAVE_LEN) return 0;
      const sh = caveShape(clamp(u, 0, CAVE_LEN)); if (Math.abs(v - sh.v) > sh.w + 0.6 || y > h0 + sh.h + 0.5) return 0;
      return sm(0.3, 7, u);
    };
    out.items.push({ id: 'cave', name: 'Hidden Cave', x: cv.x + c * 6, z: cv.z + s * 6, r: 14 });
  }


  out.mats = mats; out.glyphMat = glyphMat;
  const ctxNight = { v: 0 };
  out.update = (t, st) => { ctxNight.v = st.night; for (const f of tickers) if (f) f(t); };
  return out;
}
