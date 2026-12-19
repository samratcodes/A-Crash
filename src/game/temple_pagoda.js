// The summit temple in the style of the Nepali pagoda temples, after Pashupatinath in Kathmandu: a square shrine of thin red brick with
// carved timber, four doors (the real one on the stair side, three blind ones), a two-tiered roof of gilded copper on carved struts,
// a golden finial (gajur) with its banner (pataka) running down the front, stone lions on the stair and a golden Nandi bull facing the
// door. Everything here only makes geometry and textures; sites.js places it, merges it per material and adds the colliders.
import * as THREE from 'three';

const V = THREE.Vector3;

// ---------------------------------------------------------------- textures
function heightToNormal(h, W, H, k) {
  const d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const hx = (h[y * W + ((x + 1) % W)] - h[y * W + ((x - 1 + W) % W)]) * k, hy = (h[((y + 1) % H) * W + x] - h[((y - 1 + H) % H) * W + x]) * k, l = Math.hypot(hx, hy, 1), i = (y * W + x) * 4;
    d[i] = (-hx / l * 0.5 + 0.5) * 255; d[i + 1] = (hy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}
const hash = (a, b) => { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t); };
const canvasTex = (cv) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

/** thin Newar bricks laid with fine joints, running bond, some darker glazed ones. The texture covers 1.2 m square. */
export function brickTexture() {
  const N = 512, rows = 16, per = 4, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'), img = c.createImageData(N, N), d = img.data, h = new Float32Array(N * N), rh = N / rows, bw = N / per;
  for (let y = 0; y < N; y++) {
    const r = Math.floor(y / rh), yr = y - r * rh, off = (r % 2) * bw * 0.5;
    for (let x = 0; x < N; x++) {
      const xx = (x + off) % N, b = Math.floor(xx / bw), xb = xx - b * bw, id = hash(b + 17, r * 3 + 1), mortar = yr < 2.2 || xb < 2.2;
      const grain = hash(x * 0.37 + r, y * 0.41) * 0.5 + hash(Math.floor(x / 3) + b, Math.floor(y / 3)) * 0.5;
      let R, G, B;
      if (mortar) { R = 96; G = 84; B = 74; } else if (id < 0.05) { R = 108; G = 62; B = 46; } else { const t = id; R = 140 + t * 34; G = 70 + t * 22; B = 52 + t * 16; }
      const k = mortar ? 0.9 + grain * 0.2 : 0.82 + grain * 0.3, i = (y * N + x) * 4;
      d[i] = Math.min(255, R * k); d[i + 1] = Math.min(255, G * k); d[i + 2] = Math.min(255, B * k); d[i + 3] = 255;
      h[y * N + x] = mortar ? 0 : 1 - 0.25 * Math.pow(Math.max(0, 1 - Math.min(yr, rh - yr, xb, bw - xb) / 3), 2) + grain * 0.06;
    }
  }
  c.putImageData(img, 0, 0);
  return { albedo: canvasTex(cv), normal: heightToNormal(h, N, N, 2.2) };
}

/** gilded copper roof sheets: standing seams down the slope, the courses overlapping across it, the gilt worn in places */
export function roofTexture() {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'), img = c.createImageData(N, N), d = img.data, h = new Float32Array(N * N), seam = N / 6, course = N / 4;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const sx = x % seam, sy = y % course, ridge = Math.max(0, 1 - Math.abs(sx - seam / 2) / 2.2), lap = sy < 3 ? 1 - sy / 3 : 0;
    const wear = hash(Math.floor(x / 9), Math.floor(y / 9)) * 0.6 + hash(x * 0.21, y * 0.17) * 0.4, dull = wear > 0.86 ? 0.55 : 1;
    const i = (y * N + x) * 4, g = (0.86 + wear * 0.2) * dull;
    d[i] = 214 * g + ridge * 25; d[i + 1] = 164 * g + ridge * 18; d[i + 2] = 72 * g * (dull < 1 ? 1.25 : 1); d[i + 3] = 255;
    h[y * N + x] = ridge * 0.9 + lap * 0.5;
  }
  c.putImageData(img, 0, 0);
  return { albedo: canvasTex(cv), normal: heightToNormal(h, N, N, 1.6) };
}

const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** value noise on a G x G lattice that wraps, so whatever is made from it tiles */
function tileNoise(G, seed) {
  const R = rng(seed), L = new Float32Array(G * G); for (let i = 0; i < L.length; i++) L[i] = R();
  return (u, v) => { const x = u * G, y = v * G, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, x0 = ((ix % G) + G) % G, y0 = ((iy % G) + G) % G, x1 = (x0 + 1) % G, y1 = (y0 + 1) % G;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = L[y0 * G + x0], b = L[y0 * G + x1], c = L[y1 * G + x0], d = L[y1 * G + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
}
const smt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** stone flags as the courts of the Nepali temples are paved: courses of slabs of uneven length in warm grey and buff, the edges worn
 *  round and darker, dark joints with a little moss in them, a few slabs cracked or stained. Seamless; covers `size` metres square. */
export function pavingTexture({ seed = 5, N = 1024, size = 6.4 } = {}) {
  const R = rng(seed);
  const fill = (lo, hi) => { const a = []; let t = 0; while (t < size - (lo + hi) / 2) { const l = lo + R() * (hi - lo); a.push(l); t += l; } return a.map((l) => l / t); };
  const cE = [0]; fill(0.46, 0.84).forEach((f) => cE.push(cE[cE.length - 1] + f)); cE[cE.length - 1] = 1;
  const rows = []; for (let k = 0; k < cE.length - 1; k++) { const e = [0]; fill(0.55, 1.45).forEach((f) => e.push(e[e.length - 1] + f)); e[e.length - 1] = 1; rows.push({ e, off: R() }); }
  const PAL = [[170, 156, 134], [180, 163, 136], [158, 147, 130], [164, 146, 120], [146, 136, 120], [174, 160, 141], [154, 140, 118]];      // warm grey and buff
  const nA = tileNoise(6, seed + 1), nB = tileNoise(40, seed + 2), nC = tileNoise(160, seed + 3), nS = tileNoise(12, seed + 4), nM = tileNoise(14, seed + 5), nJ = tileNoise(90, seed + 6);
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'), img = c.createImageData(N, N), d = img.data, h = new Float32Array(N * N);
  const slab = new Map(), slabOf = (k, j) => { const key = k * 64 + j; let q = slab.get(key); if (!q) { const r = rng(seed * 977 + key * 131 + 7); q = { col: PAL[Math.floor(r() * PAL.length)], b: 0.9 + 0.2 * r(), tu: (r() - 0.5) * 0.5, tv: (r() - 0.5) * 0.5, crack: r() < 0.14, cu: 0.3 + 0.4 * r(), cv: 0.3 + 0.4 * r(), ca: r() * Math.PI, stain: r() }; slab.set(key, q); } return q; };
  let k = 0;
  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / N; while (v > cE[k + 1]) k++;
    const row = rows[k], e = row.e, lv = (v - cE[k]) * size, Lv = (cE[k + 1] - cE[k]) * size, dv = Math.min(lv, Lv - lv);
    let j = -1, uPrev = 9, q = null;
    for (let x = 0; x < N; x++) {
      const u0 = (x + 0.5) / N, u = (u0 + row.off) % 1;
      if (u < uPrev || u >= e[j + 1]) { j = 0; while (u >= e[j + 1]) j++; q = slabOf(k, j); }
      uPrev = u;
      const lu = (u - e[j]) * size, Lu = (e[j + 1] - e[j]) * size, du = Math.min(lu, Lu - lu), ed = Math.min(du, dv);
      const jw = 0.0055 + 0.004 * (nJ(u0, v) - 0.5), i = y * N + x, a = nA(u0, v), bb = nB(u0, v), cc = nC(u0, v), sp = (hash(x, y) - 0.5) * 0.07;
      let r, g, b, hh;
      if (ed < jw) {                                                                       // a joint: earth, here and there moss
        const m = smt(0.55, 0.75, nM(u0, v)) * 0.85, t = 0.8 + 0.4 * cc; r = (72 + (70 - 72) * m) * t; g = (66 + (86 - 66) * m) * t; b = (57 + (46 - 57) * m) * t; hh = 0.04 + 0.1 * cc;
      } else {
        const t = smt(jw, jw + 0.026, ed), f = q.b * (0.92 + 0.13 * (bb - 0.5) + 0.1 * (cc - 0.5) + 0.07 * (a - 0.5)) * (0.84 + 0.16 * t) + sp;
        r = q.col[0] * f; g = q.col[1] * f; b = q.col[2] * f;
        const st = smt(0.64, 0.88, nS(u0, v)) * (0.4 + q.stain); r *= 1 - 0.13 * st; g *= 1 - 0.15 * st; b *= 1 - 0.19 * st;       // old oil and water stains
        const m = smt(0.6, 0.8, nM(u0, v)) * (1 - t) * 0.6; r += (78 - r) * m; g += (88 - g) * m; b += (56 - b) * m;             // moss creeping in from the joint
        hh = 0.3 + 0.7 * Math.sqrt(t) + q.tu * (lu / Lu - 0.5) * 0.3 + q.tv * (lv / Lv - 0.5) * 0.3 + 0.06 * (bb - 0.5) + 0.04 * (cc - 0.5);
        if (q.crack) { const cr = Math.abs((lu - q.cu * Lu) * Math.sin(q.ca) - (lv - q.cv * Lv) * Math.cos(q.ca)) + 0.012 * (nJ(u0 * 1.7, v * 1.7) - 0.5), cm = 1 - smt(0.0015, 0.0045, cr);
          r *= 1 - 0.55 * cm; g *= 1 - 0.55 * cm; b *= 1 - 0.5 * cm; hh -= 0.35 * cm; }
      }
      const o = i * 4; d[o] = Math.min(255, Math.max(0, r)); d[o + 1] = Math.min(255, Math.max(0, g)); d[o + 2] = Math.min(255, Math.max(0, b)); d[o + 3] = 255; h[i] = hh;
    }
  }
  c.putImageData(img, 0, 0);
  const albedo = canvasTex(cv); albedo.anisotropy = 8; const normal = heightToNormal(h, N, N, 2.2); normal.anisotropy = 8;
  return { albedo, normal, size };
}

// ---------------------------------------------------------------- geometry helpers
// every geometry here has position, normal and uv, and no index, so sites.js can merge it with the rest of its material
function finish(g) { const n = g.index ? g.toNonIndexed() : g; if (!n.attributes.normal) n.computeVertexNormals(); return n; }   // smooth shapes keep their own normals

/** a box from point a to point b (w across, h up), uv in metres / tile */
export function beam(a, b, w, h, tile = 1.2) {
  const A = new V(...a), Bv = new V(...b), len = A.distanceTo(Bv), g = new THREE.BoxGeometry(w, h, len), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(w, h) / tile, uv.getY(i) * len / tile);
  const up = Math.abs(Bv.y - A.y) / Math.max(1e-6, len) > 0.95 ? new V(1, 0, 0) : new V(0, 1, 0);
  const m = new THREE.Matrix4().lookAt(A, Bv, up); m.setPosition(A.clone().add(Bv).multiplyScalar(0.5)); g.applyMatrix4(m);
  return finish(g);
}

/** a box from (x0, y0, z0) to (x1, y1, z1) with uv in metres / tile taken from where each face lies, so the courses and joints of
 *  neighbouring boxes run on into each other. tread: its top face's v runs along x from ox (stair treads one course deep). */
export function pbox(x0, x1, y0, y1, z0, z1, tile = 1.2, tread = null) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ay > 0.5) { if (tread) uv.setXY(i, Z / tile, (X - tread.ox) / tread.tile); else uv.setXY(i, X / tile, -Z / tile); }
    else if (ax > 0.5) uv.setXY(i, Z / tile, Y / tile); else uv.setXY(i, X / tile, Y / tile);
  }
  return finish(g);
}

/** The stepped plinth under the temple, as the Nepali temples stand on theirs: every tier a wall of thin red brick on a stone base
 *  course, with a stone string course, two corbelled brick courses and a stone coping round its top, and its terrace paved with stone
 *  flags; on the summit the flags run round the shrine, a stone threshold sits in its door and a darker polished floor lies inside.
 *  A stone stair climbs the front between stepped brick side walls capped in stone. Tablets of stone carry the inscriptions.
 *  tiers: [[width, top]] from the bottom; stair: { n, x0 (foot), x1 (head), width, wallZ, wallW }; shrine: { half, wall, door };
 *  tablets: [{ x, y, z, w, h }] on the faces looking down the stair (+x). Keys: pbrick coping pave paveIn. */
export function plinthParts({ tiers, stair, shrine, tablets = [], pave = 6.4 }) {
  const out = [], put = (k, g) => out.push([k, g]);
  tiers.forEach(([w, top], i) => {
    const hw = w / 2, y0 = i ? tiers[i - 1][1] : -0.9, o = hw + 0.3, n = hw - 0.7;
    put('pbrick', pbox(-hw, hw, -0.9, top - 0.3, -hw, hw, 1.2));                                                     // the brick body
    put('coping', pbox(-hw - 0.12, hw + 0.12, y0, (i ? y0 : 0) + 0.36, -hw - 0.12, hw + 0.12, 1.6));                   // base course
    if (i) { const yb = y0 + (top - y0) * 0.3; put('coping', pbox(-hw - 0.07, hw + 0.07, yb, yb + 0.2, -hw - 0.07, hw + 0.07, 1.6)); }   // string course
    put('pbrick', pbox(-hw - 0.06, hw + 0.06, top - 0.62, top - 0.46, -hw - 0.06, hw + 0.06, 1.2));                     // corbelled brick
    put('pbrick', pbox(-hw - 0.13, hw + 0.13, top - 0.46, top - 0.3, -hw - 0.13, hw + 0.13, 1.2));
    put('coping', pbox(-o, o, top - 0.3, top, n, o, 1.6)); put('coping', pbox(-o, o, top - 0.3, top, -o, -n, 1.6));      // the coping
    put('coping', pbox(n, o, top - 0.3, top, -n, n, 1.6)); put('coping', pbox(-o, -n, top - 0.3, top, -n, n, 1.6));
    const y = top - 0.3;
    if (shrine && i === tiers.length - 1) {
      const a = shrine.half - shrine.wall, b = shrine.half, dz = shrine.door;                                          // a: inner face, b: outer face
      put('pave', pbox(b, n, y, top, -n, n, pave)); put('pave', pbox(-n, -a, y, top, -n, n, pave));
      put('pave', pbox(-a, b, y, top, a, n, pave)); put('pave', pbox(-a, b, y, top, -n, -a, pave));
      put('coping', pbox(a, b, y, top, -dz, dz, 1.6));                                                                    // the threshold
      put('paveIn', pbox(-a, a, y, top, -a, a, pave));
    } else put('pave', pbox(-n, n, y, top, -n, n, pave));
  });
  if (stair) {
    const { n, x0, x1, rise, width, wallZ, wallW } = stair, run = (x0 - x1) / n;
    for (let i = 0; i < n; i++) {
      const xa = x0 - (i + 1) * run - 0.001, xb = x0 - i * run + 0.001, top = (i + 1) * rise - 0.02;
      put('coping', pbox(xa, xb, -0.9, top, -width / 2, width / 2, 1.6, { ox: x0, tile: run * 4 }));
      for (const s of [-1, 1]) {
        put('pbrick', pbox(xa, xb, 0, top + 0.63, s * wallZ - wallW / 2, s * wallZ + wallW / 2, 1.2));
        put('coping', pbox(xa - 0.004, xb + 0.004, top + 0.63, top + 0.77, s * wallZ - wallW / 2 - 0.05, s * wallZ + wallW / 2 + 0.05, 1.6));
      }
    }
  }
  for (const t of tablets) put('coping', pbox(t.x - 0.02, t.x + 0.1, t.y - t.h / 2 - 0.07, t.y + t.h / 2 + 0.07, t.z - t.w / 2 - 0.08, t.z + t.w / 2 + 0.08, 1.6));
  return out;
}

/** a hipped pagoda roof: eave square of half-size E at height ye (its corners lifted a little), top square of half-size Tq at yt.
 *  Returns the gilded top, the timber underside and the eave fascia. */
export function hipRoof(E, ye, Tq, yt, { thick = 0.16, lift = 0.22, fascia = 0.3, NU = 14, NV = 6 } = {}) {
  const top = [], under = [], fas = [], L = Math.hypot(E - Tq, yt - ye);
  for (let k = 0; k < 4; k++) {
    const nx = Math.round(Math.cos(k * Math.PI / 2)), nz = Math.round(Math.sin(k * Math.PI / 2)), tx = -nz, tz = nx;
    const P = (u, v, dy = 0) => { const e = E + (Tq - E) * v, y = ye + lift * Math.pow(Math.abs(u), 3) + (yt - ye - lift * Math.pow(Math.abs(u), 3)) * v; return [nx * e + tx * u * e, y + dy, nz * e + tz * u * e]; };
    const grid = (dy, flip) => {
      const pos = [], uv = [];
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
        const u0 = -1 + 2 * i / NU, u1 = -1 + 2 * (i + 1) / NU, v0 = j / NV, v1 = (j + 1) / NV, q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        const tri = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
        for (const t of tri) { const [u, v] = q[t]; pos.push(...P(u, v, dy)); uv.push(u * (E + (Tq - E) * v), v * L); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return g;
    };
    // the winding must face out (up) on the top: check one triangle against the side's outward-up direction
    const gt = grid(0, false), p = gt.attributes.position, a = new V().fromBufferAttribute(p, 0), b = new V().fromBufferAttribute(p, 1), c = new V().fromBufferAttribute(p, 2), n = new V().crossVectors(b.sub(a), c.sub(a));
    const flip = n.y < 0;
    top.push(finish(flip ? grid(0, true) : gt)); under.push(finish(grid(-thick, !flip)));
    // fascia board along the eave: from the top surface's edge down past the underside
    { const pos = [], uv = [];
      for (let i = 0; i < NU; i++) { const u0 = -1 + 2 * i / NU, u1 = -1 + 2 * (i + 1) / NU, a0 = P(u0, 0), a1 = P(u1, 0), b0 = P(u0, 0, -thick - fascia), b1 = P(u1, 0, -thick - fascia);
        const q = [a0, a1, b1, b0], ord = flip ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        const quv = [[u0 * E, 0], [u1 * E, 0], [u1 * E, fascia], [u0 * E, fascia]];
        for (const t of ord) { pos.push(...q[t]); uv.push(...quv[t]); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      // face it outward
      const pp = g.attributes.position, a2 = new V().fromBufferAttribute(pp, 0), b2 = new V().fromBufferAttribute(pp, 1), c2 = new V().fromBufferAttribute(pp, 2), n2 = new V().crossVectors(b2.sub(a2), c2.sub(a2));
      if (n2.x * nx + n2.z * nz < 0) { for (let i = 0; i < pp.count; i += 3) { const ax = pp.getX(i + 1), ay = pp.getY(i + 1), az = pp.getZ(i + 1); pp.setXYZ(i + 1, pp.getX(i + 2), pp.getY(i + 2), pp.getZ(i + 2)); pp.setXYZ(i + 2, ax, ay, az); const ua = g.attributes.uv; const ux = ua.getX(i + 1), uy = ua.getY(i + 1); ua.setXY(i + 1, ua.getX(i + 2), ua.getY(i + 2)); ua.setXY(i + 2, ux, uy); } }
      fas.push(finish(g)); }
  }
  // hips: a rounded gilt ridge down each corner, from the top square to the lifted eave corner
  const hips = [];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) hips.push(beam([sx * Tq, yt + 0.05, sz * Tq], [sx * E, ye + lift + 0.05, sz * E], 0.16, 0.14, 0.6));
  // where the roof is at a given half-size (for the struts and the banner)
  const yAt = (e) => ye + (yt - ye) * (E - e) / (E - Tq);
  // a point on side k's surface: u across (-1..1, at the eave), v up the slope (0 = eave, 1 = top), lifted by dy
  const pt = (k, u, v, dy = 0) => { const nx = Math.round(Math.cos(k * Math.PI / 2)), nz = Math.round(Math.sin(k * Math.PI / 2)), tx = -nz, tz = nx, e = E + (Tq - E) * v, l = lift * Math.pow(Math.abs(u), 3), y = ye + l + (yt - ye - l) * v; return [nx * e + tx * u * e, y + dy, nz * e + tz * u * e]; };
  return { top, under, fascia: fas, hips, yAt, pt, E, Tq, ye, yt };
}

/** a carved roof strut (tundal): a slanting post from the wall out to the eave, wider in the middle where the figure is carved,
 *  with a block at each end */
export function strut(a, b) {
  const A = new V(...a), Bv = new V(...b), m1 = A.clone().lerp(Bv, 0.3), m2 = A.clone().lerp(Bv, 0.72);
  return [beam(a, b, 0.2, 0.22, 0.8), beam(m1.toArray(), m2.toArray(), 0.3, 0.3, 0.8), beam(A.clone().lerp(Bv, -0.04).toArray(), A.clone().lerp(Bv, 0.1).toArray(), 0.34, 0.3, 0.8), beam(Bv.clone().lerp(A, 0.1).toArray(), Bv.clone().lerp(A, -0.04).toArray(), 0.3, 0.28, 0.8)];
}

/** the golden finial: a stepped base, the bell-shaped kalash, rings, the umbrella and the spike. y0 = its foot. */
export function gajur(y0) {
  const prof = [[0.0, 0], [0.95, 0], [0.95, 0.22], [0.75, 0.24], [0.75, 0.42], [0.55, 0.45], [0.62, 0.62], [0.7, 0.85], [0.64, 1.05], [0.42, 1.22], [0.26, 1.3], [0.34, 1.38], [0.22, 1.46], [0.3, 1.56], [0.18, 1.66], [0.13, 1.9], [0.62, 2.02], [0.7, 2.08], [0.12, 2.12], [0.09, 2.5], [0.05, 2.85], [0.0, 3.05]];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 16); g.translate(0, y0, 0);
  return finish(g);
}

/** the banner of gilt plates hanging from the finial down the front (+x) of both roofs and the upper wall between them */
export function pataka(pts, w = 0.3) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) out.push(beam(pts[i], pts[i + 1], w, 0.03, 0.5));
  return out;
}

/** a small gilt bell / leaf pendant hanging under an eave */
export function pendant(x, y, z) {
  const g = new THREE.ConeGeometry(0.07, 0.2, 6, 1, false); g.rotateX(Math.PI); g.translate(x, y - 0.12, z);
  const s = new THREE.CylinderGeometry(0.012, 0.012, 0.12, 4); s.translate(x, y - 0.03, z);
  return [finish(g), finish(s)];
}

// ---------------------------------------------------------------- statues
const ell = (rx, ry, rz, x, y, z, seg = 12, rows = 9) => { const g = new THREE.SphereGeometry(1, seg, rows); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
const cyl = (r0, r1, h, x, y, z, rx = 0, rz = 0, seg = 10) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return g; };
const place = (list, s, x, y, z, ry) => list.map((g) => { g.scale(s, s, s); g.rotateY(ry); g.translate(x, y, z); return finish(g); });

/** a seated temple lion (singha): on its haunches, front legs straight, chest out, a curled mane, mouth open. Faces +x.
 *  s = scale (1 = about 2.1 m tall), standing on (x, y, z), turned ry. */
export function lion(s, x, y, z, ry = 0) {
  const L = [];
  L.push(ell(0.62, 0.5, 0.52, -0.25, 0.5, 0));                        // haunches
  L.push(ell(0.5, 0.72, 0.46, 0.18, 1.02, 0));                       // chest, upright
  for (const sz of [-1, 1]) {
    L.push(cyl(0.12, 0.14, 0.95, 0.42, 0.48, sz * 0.24));            // straight front legs
    L.push(ell(0.17, 0.08, 0.13, 0.5, 0.06, sz * 0.24));             // paws
    L.push(ell(0.32, 0.26, 0.2, -0.32, 0.3, sz * 0.4));              // folded hind legs
    L.push(ell(0.2, 0.07, 0.13, -0.02, 0.06, sz * 0.42));            // hind paws
    L.push(ell(0.06, 0.07, 0.06, 0.46, 2.04, sz * 0.2, 6, 5));       // small round ears
  }
  L.push(ell(0.5, 0.5, 0.52, 0.3, 1.66, 0, 14, 10));                 // mane
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; L.push(ell(0.09, 0.1, 0.1, 0.12, 1.66 + Math.sin(a) * 0.5, Math.cos(a) * 0.5, 6, 5)); }   // its curls, round the edge of the mane
  L.push(ell(0.3, 0.3, 0.3, 0.55, 1.78, 0));                         // head
  L.push(ell(0.2, 0.15, 0.24, 0.82, 1.68, 0));                       // broad muzzle
  L.push(ell(0.14, 0.05, 0.13, 0.84, 1.52, 0));                      // open lower jaw
  L.push(ell(0.06, 0.05, 0.1, 0.72, 1.96, 0));                       // brow
  { const t = new THREE.TorusGeometry(0.28, 0.05, 6, 12, Math.PI * 1.3); t.rotateY(Math.PI / 2); t.translate(-0.78, 0.55, 0); L.push(t); }   // tail curled up the back
  return place(L, s, x, y, z, ry);
}
/** the eyes and tongue of a lion (painted, in the same pose) */
export function lionPaint(s, x, y, z, ry = 0) {
  const L = [];
  for (const sz of [-1, 1]) L.push(ell(0.045, 0.04, 0.03, 0.8, 1.86, sz * 0.12, 6, 5));
  L.push(ell(0.1, 0.03, 0.08, 0.85, 1.57, 0, 6, 4));
  return place(L, s, x, y, z, ry);
}

/** Nandi, Shiva's bull, lying with his legs folded under him and his head up, a garland at his neck. Faces +x before turning. */
export function nandi(s, x, y, z, ry = 0) {
  const L = [];
  L.push(ell(1.3, 0.55, 0.6, -0.05, 0.6, 0, 16, 10));                // body, long and low
  L.push(ell(0.4, 0.38, 0.38, 0.62, 1.1, 0));                        // the hump over the shoulders
  L.push(ell(0.5, 0.5, 0.52, 0.75, 0.72, 0));                        // shoulders and chest
  L.push(ell(0.34, 0.33, 0.3, 1.12, 1.02, 0));                       // thick neck
  L.push(ell(0.3, 0.3, 0.15, 1.05, 0.7, 0, 10, 8));                  // dewlap hanging under it
  L.push(ell(0.44, 0.22, 0.2, 1.52, 1.13, 0));                       // head, long, held level
  L.push(ell(0.19, 0.13, 0.17, 1.9, 1.02, 0));                       // broad, flat muzzle
  L.push(ell(0.1, 0.06, 0.15, 1.3, 1.36, 0, 8, 6));                  // poll between the horns
  for (const sz of [-1, 1]) {
    L.push(cyl(0.07, 0.025, 0.3, 1.3, 1.4, sz * 0.24, 0, sz * 1.15, 6));   // short horns, curving out to the sides
    L.push(ell(0.08, 0.05, 0.17, 1.26, 1.24, sz * 0.3, 8, 6));             // ears, out sideways
    L.push(ell(0.035, 0.035, 0.03, 1.62, 1.2, sz * 0.19, 6, 5));           // eyes
    L.push(ell(0.46, 0.14, 0.18, 0.92, 0.16, sz * 0.36));                  // fore legs folded under the chest
    L.push(ell(0.2, 0.09, 0.11, 1.32, 0.1, sz * 0.34, 8, 6));              // hooves tucked forward
    L.push(ell(0.58, 0.32, 0.22, -0.72, 0.36, sz * 0.48));                 // haunches
    L.push(ell(0.4, 0.1, 0.12, -0.25, 0.1, sz * 0.56, 8, 6));              // hind legs along the ground
  }
  { const t = new THREE.TorusGeometry(0.33, 0.045, 6, 16); t.rotateY(Math.PI / 2); t.rotateZ(0.35); t.translate(1.0, 0.98, 0); L.push(t); }   // garland of bells
  for (let k = 0; k < 7; k++) { const a = -1.3 + k * 0.43; L.push(ell(0.05, 0.06, 0.05, 1.02 + Math.sin(a) * 0.02, 0.98 - Math.cos(a) * 0.33, Math.sin(a) * 0.33, 6, 5)); }
  L.push(cyl(0.04, 0.03, 0.9, -1.3, 0.34, 0.34, 0.2, 0.95, 6));     // tail along the flank
  return place(L, s, x, y, z, ry);
}

/** a carved, latticed timber window (ankhi jhyal) set in a wall facing +x: frame, sill, lintel and a lattice. */
export function lattice(x, y, z, w, h, ry) {
  const L = [], t = 0.12;
  const b = (lx, ly, lz, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(lx, ly, lz); L.push(g); };
  b(0, 0, -w / 2, 0.16, h, t); b(0, 0, w / 2, 0.16, h, t); b(0, h / 2, 0, 0.18, t, w + 0.5); b(0, -h / 2, 0, 0.2, t, w + 0.36);
  for (let i = 1; i < 5; i++) b(0.02, -h / 2 + i * h / 5, 0, 0.06, 0.04, w);
  for (let i = 1; i < 6; i++) b(0.02, 0, -w / 2 + i * w / 6, 0.06, h, 0.04);
  return L.map((g) => { g.rotateY(ry); g.translate(x, y, z); return finish(g); });
}

// ---------------------------------------------------------------- the whole summit temple
// UV-tiled box like structures.js's boxG (faces ±x: d by h, ±y: w by d, ±z: w by h; one texture repeat per `tile` metres)
function boxg(w, h, d, tile = 1.2) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let i = 0; i < 24; i++) { const f = (i / 4) | 0, su = f < 2 ? d : w, sv = f < 2 ? h : f < 4 ? d : h; uv.setXY(i, uv.getX(i) * su / tile, uv.getY(i) * sv / tile); }
  return g;
}
const PALETTE = [0xc0402c, 0x3f9a52, 0x3c68b0, 0xd89a3a, 0xf0e6d2, 0x9a3c86];      // the old temple colours, bright: they sit in the eaves' shade
const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const aim = (g, from, to) => { const A = new V(...from), B = new V(...to), d = B.clone().sub(A), len = d.length(); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z); return g; };

/** a torana (the arched panel over a Newar door), facing +x, its flat edge on y = 0: a gilt half disc, a rim of flames, and the
 *  face of glory (kirtimukha) at the top. Returns [key, geometry] pairs. */
function toranaParts(r) {
  const L = [];
  const disc = new THREE.CylinderGeometry(r, r, 0.08, 24, 1, false, 0, Math.PI); disc.rotateZ(Math.PI / 2); L.push(['trim', disc]);
  const rim = new THREE.TorusGeometry(r * 1.03, 0.045, 6, 24, Math.PI); rim.rotateY(Math.PI / 2); rim.translate(0.04, 0, 0); L.push(['trim', rim]);
  for (let i = 0; i <= 12; i++) { const th = (i / 12) * Math.PI, c = new THREE.ConeGeometry(0.055, 0.2 + 0.06 * Math.sin(th), 5); c.rotateX(Math.PI / 2 - th); c.translate(0.03, (r * 1.12) * Math.sin(th), (r * 1.12) * Math.cos(th)); L.push(['trim', c]); }
  const face = ell(0.07, 0.16, 0.17, 0.07, r * 0.56, 0, 10, 8); L.push(['trim', face]);
  for (const s of [-1, 1]) { L.push(['paint', ell(0.03, 0.035, 0.035, 0.14, r * 0.6, s * 0.06, 6, 5)]); const fang = new THREE.ConeGeometry(0.022, 0.08, 5); fang.rotateX(Math.PI); fang.translate(0.12, r * 0.42, s * 0.04); L.push(['trim', fang]); }   // its eyes and fangs
  const crest = new THREE.ConeGeometry(0.06, 0.22, 5); crest.translate(0.07, r * 0.84, 0); L.push(['trim', crest]);
  return L;
}

/** a painted figure carved on a strut (the struts of Newar temples carry deities): a robe in one of the old temple colours, a face,
 *  a gilt crown. a, b: the strut's ends; t: the wall's direction (along the side). */
function strutFigure(a, b, t, k) {
  const A = new V(...a), Bv = new V(...b), Y = Bv.clone().sub(A).normalize(), X = new V(...t).normalize(), Z = new V().crossVectors(Y, X).normalize();
  const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(A.clone().lerp(Bv, 0.48)), L = [];
  const robe = tint(boxg(0.17, 0.62, 0.08, 0.6), PALETTE[k % PALETTE.length]); robe.translate(0, -0.05, 0.2); L.push(['figs', robe]);
  const arms = tint(boxg(0.27, 0.08, 0.06, 0.6), PALETTE[(k + 2) % PALETTE.length]); arms.translate(0, 0.12, 0.23); L.push(['figs', arms]);
  const head = tint(ell(0.065, 0.075, 0.05, 0, 0.33, 0.2, 8, 6), 0xe0b88c); L.push(['figs', head]);
  const crown = new THREE.ConeGeometry(0.06, 0.12, 6); crown.translate(0, 0.45, 0.2); L.push(['trim', crown]);
  const halo = new THREE.TorusGeometry(0.11, 0.018, 4, 12); halo.translate(0, 0.35, 0.16); L.push(['trim', halo]);
  for (const [, g] of L) g.applyMatrix4(m);
  return L;
}

/** Every piece of the summit temple, in temple-local coordinates (origin on the plinth's axis at its foot, +x toward the stair, the
 *  shrine floor at y = T). Returns [materialKey, geometry] pairs; sites.js merges them per material and adds the colliders.
 *  Keys: brick carved soffit roof trim silver brass stone paint figs flame. */
export function pagodaParts(T) {
  const out = [], put = (k, g) => { out.push([k, finish(g)]); }, putAll = (L) => L.forEach(([k, g]) => put(k, g));
  const bx = (k, x, y0, z, w, h, d, tile = 1.2, ry = 0) => { const g = boxg(w, h, d, tile); if (ry) g.rotateY(ry); g.translate(x, y0 + h / 2, z); put(k, g); };
  const wallH = 4.4, U = 3.2, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // -- ground floor: walls of thin red brick, a timber band crowning them (the shrine's ceiling), carved corner posts on stone bases with
  //    capitals, two carved bands, a stone base course (on the door side too, either side of the door)
  bx('brick', -4.05, T, 0, 0.9, wallH, 9); bx('brick', 0, T, 4.05, 9, wallH, 0.9); bx('brick', 0, T, -4.05, 9, wallH, 0.9);
  bx('brick', 4.05, T, 2.9, 0.9, wallH, 3.2); bx('brick', 4.05, T, -2.9, 0.9, wallH, 3.2); bx('brick', 4.05, T + 3.3, 0, 0.9, 1.1, 3.0);
  bx('carved', 0, T + wallH, 0, 9.8, 0.5, 9.8);
  for (const sx of [-1.6, 1.6]) bx('carved', sx, T + wallH - 0.42, 0, 0.22, 0.26, 7.2, 1.0);                                                     // the ceiling inside: two beams
  for (let z = -3.3; z <= 3.31; z += 0.6) bx('carved', 0, T + wallH - 0.16, z, 7.2, 0.16, 0.11, 1.0);                                     // and the joists on them
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { bx('carved', sx * 4.5, T + 0.4, sz * 4.5, 0.7, wallH - 0.7, 0.7, 1.0); bx('stone', sx * 4.5, T, sz * 4.5, 0.86, 0.4, 0.86, 1.0); bx('carved', sx * 4.5, T + wallH - 0.32, sz * 4.5, 0.86, 0.32, 0.86, 1.0); }
  for (const sd of [-1, 1]) { bx('carved', 0, T + wallH - 0.95, sd * 4.56, 9.0, 0.26, 0.14, 1.0); bx('carved', sd * 4.56, T + wallH - 0.95, 0, 0.14, 0.26, 9.0, 1.0); bx('carved', 0, T + 0.55, sd * 4.53, 8.2, 0.12, 0.08, 1.0); if (sd < 0) bx('carved', sd * 4.53, T + 0.55, 0, 0.08, 0.12, 8.2, 1.0); else for (const z of [-2.84, 2.84]) bx('carved', 4.53, T + 0.55, z, 0.08, 0.12, 2.52, 1.0);   /* the door side: broken by the doorway */ bx('stone', 0, T, sd * 4.62, 8.0, 0.38, 0.3, 1.0); bx('stone', 4.62, T, sd * 3.0, 0.3, 0.38, 2.4, 1.0); }
  bx('stone', -4.62, T, 0, 0.3, 0.38, 8.0, 1.0);
  // butter lamps on the base course either side of the door
  for (const sz of [-1, 1]) for (const z of [2.25, 2.85, 3.45]) { const cup = new THREE.CylinderGeometry(0.085, 0.055, 0.07, 10); cup.translate(4.62, T + 0.415, sz * z); put('brass', cup); const fl = new THREE.ConeGeometry(0.026, 0.09, 6); fl.translate(4.62, T + 0.495, sz * z); put('flame', fl); }
  // -- the real door: carved posts, a long lintel with a frieze over it, slim pillars on stone bases either side, and a torana
  for (const sz of [-1, 1]) {
    bx('carved', 4.6, T, sz * 1.44, 0.24, 3.55, 0.28, 1.0);
    bx('stone', 4.9, T, sz * 1.65, 0.5, 0.3, 0.5, 1.0); bx('carved', 4.9, T + 0.3, sz * 1.65, 0.34, 3.7, 0.34, 1.0); bx('carved', 4.9, T + 3.86, sz * 1.65, 0.5, 0.14, 0.5, 1.0); bx('carved', 4.9, T + 4.0, sz * 1.65, 0.58, 0.2, 0.58, 1.0);
    for (const y of [1.1, 2.3]) bx('trim', 4.9, T + y, sz * 1.65, 0.38, 0.06, 0.38, 1.0);   // gilt rings round the pillars
  }
  bx('carved', 4.62, T + 3.3, 0, 0.3, 0.26, 4.4, 1.0); bx('carved', 4.6, T + 3.56, 0, 0.2, 0.12, 3.4, 1.0);
  for (const [k, g] of toranaParts(0.78)) { g.translate(4.66, T + 3.7, 0); put(k, g); }
  // a garland of marigolds hung across the door between its pillars, as at every Nepali temple, and a strand falling at either end
  { const fl = (x, y, z, k) => { const g = new THREE.IcosahedronGeometry(0.052, 0); g.rotateY(k * 1.3); g.rotateX(k * 0.7); g.translate(x, y, z); put('figs', tint(g, k % 3 === 2 ? 0xf3b21a : 0xf07a12)); };
    for (let i = 0, n = 30; i <= n; i++) { const t = i / n; fl(4.97, T + 3.24 - 0.42 * Math.sin(Math.PI * t), -1.42 + 2.84 * t, i); }
    for (const s of [-1, 1]) for (let i = 1; i <= 9; i++) fl(4.97, T + 3.24 - i * 0.085, s * 1.42, i + (s > 0 ? 1 : 0)); }
  // -- three blind doors: silver leaves with gilt bands and ring knockers, carved frames, a lintel and a torana each
  for (const [nx, nz] of SIDES.slice(1)) {
    const ry = Math.atan2(-nz, nx), L = [];
    L.push(['silver', boxg(0.08, 3.0, 2.3, 1.0).translate(4.55, T + 1.55, 0)]);
    for (const yb of [0.5, 1.55, 2.6]) L.push(['trim', boxg(0.1, 0.1, 2.2, 1.0).translate(4.6, T + yb, 0)]);
    L.push(['trim', boxg(0.1, 3.0, 0.08, 1.0).translate(4.6, T + 1.55, 0)]);
    for (const s of [-1, 1]) { const ring = new THREE.TorusGeometry(0.08, 0.016, 5, 12); ring.rotateY(Math.PI / 2); ring.translate(4.63, T + 1.3, s * 0.32); L.push(['trim', ring]); }
    for (const t of [-1.3, 1.3]) L.push(['carved', boxg(0.24, 3.3, 0.26, 1.0).translate(4.62, T + 1.65, t)]);
    L.push(['carved', boxg(0.28, 0.24, 3.8, 1.0).translate(4.64, T + 3.36, 0)]);
    for (const [k, g] of toranaParts(0.66)) { g.translate(4.68, T + 3.48, 0); L.push([k, g]); }
    for (const [k, g] of L) { g.rotateY(ry); put(k, g); }
  }
  // -- upper storey: brick walls, carved corner posts, a timber band under the second roof, latticed windows on all four sides
  const uy0 = T + wallH + 0.5, uy1 = T + 8.0;
  for (const sd of [-1, 1]) { bx('brick', sd * (U - 0.2), uy0, 0, 0.4, uy1 - uy0, U * 2); bx('brick', 0, uy0, sd * (U - 0.2), U * 2 - 0.8, uy1 - uy0, 0.4); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx('carved', sx * (U - 0.08), uy0, sz * (U - 0.08), 0.36, uy1 - uy0, 0.36, 1.0);
  bx('carved', 0, uy1 - 0.3, 0, U * 2 + 0.3, 0.3, U * 2 + 0.3, 1.0);
  for (const [nx, nz] of SIDES) for (const g2 of lattice(nx * (U + 0.02), T + 7.15, nz * (U + 0.02), 1.4, 0.9, Math.atan2(-nz, nx))) put('carved', g2);
  // -- the two gilded roofs: gilt tops with raised seams, timber undersides on rafters, fascia boards, gilt hips, a curled ornament
  //    and a big bell at every eave corner, bells with leaf clappers all along both eaves
  const R1 = hipRoof(6.6, T + 4.75, 3.15, T + 6.45), R2 = hipRoof(4.9, T + 8.3, 0.9, T + 10.3, { lift: 0.18 });
  for (const [Rf, wallHalf, lift] of [[R1, 4.9, 0.22], [R2, U + 0.15, 0.18]]) {
    Rf.top.forEach((q) => put('roof', q)); Rf.under.forEach((q) => put('soffit', q)); Rf.fascia.forEach((q) => put('carved', q)); Rf.hips.forEach((q) => put('trim', q));
    const vIn = (Rf.E - wallHalf) / (Rf.E - Rf.Tq), nR = Math.round(2 * Rf.E / 0.48), nS = Math.round(2 * Rf.E / 0.62);
    for (let k = 0; k < 4; k++) {
      for (let i = 1; i < nR; i++) { const u = -0.94 + 1.88 * i / nR; put('carved', beam(Rf.pt(k, u, vIn, -0.24), Rf.pt(k, u, 0.0, -0.24), 0.1, 0.13, 0.8)); }       // rafters
      for (let i = 1; i < nS; i++) { const u = -0.95 + 1.9 * i / nS; put('trim', beam(Rf.pt(k, u, 0.015, 0.025), Rf.pt(k, u, 0.985, 0.025), 0.045, 0.045, 0.6)); }  // seams
    }
    const yb = (u) => Rf.ye - 0.16 - 0.3 + lift * Math.pow(Math.abs(u), 3);
    for (let k = 0; k < 4; k++) {
      const nx = Math.round(Math.cos(k * Math.PI / 2)), nz = Math.round(Math.sin(k * Math.PI / 2)), E = Rf.E, n = Math.round(E * 2 / 0.6);
      for (let i = 0; i <= n; i++) { const u = -1 + 2 * i / n, x = nx * (E - 0.04) - nz * u * E, z = nz * (E - 0.04) + nx * u * E; pendant(x, yb(u), z).forEach((q) => put('trim', q)); const leaf = new THREE.OctahedronGeometry(1, 0); leaf.scale(0.012, 0.11, 0.07); leaf.rotateY(Math.atan2(-nz, nx)); leaf.translate(x, yb(u) - 0.36, z); put('trim', leaf); }
    }
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const E = Rf.E, c0 = [sx * E, Rf.ye + lift, sz * E], c1 = [sx * (E + 0.32), Rf.ye + lift + 0.42, sz * (E + 0.32)];
      put('trim', aim(new THREE.ConeGeometry(0.08, 0.56, 7), c0, c1)); put('trim', ell(0.09, 0.09, 0.09, c0[0], c0[1] + 0.02, c0[2], 8, 6));
      const bell = new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.15, 0.05], [0.11, 0.18], [0.07, 0.27], [0.02, 0.31], [0, 0.31]].map(([r, y]) => new THREE.Vector2(r, y)), 10); bell.translate(c0[0], c0[1] - 0.72, c0[2]); put('brass', bell);
      put('trim', beam([c0[0], c0[1] - 0.05, c0[2]], [c0[0], c0[1] - 0.42, c0[2]], 0.02, 0.02, 0.4));
    }
  }
  // the carved struts under both roofs, each with a painted figure
  let fig = 0;
  const strutsOn = (wallHalf, yLow, eaveHalf, Rf, us, skipDoor) => {
    for (const [nx, nz] of SIDES) for (const u of us) {
      if (skipDoor && nx === 1 && Math.abs(u) < 1.9) continue;
      const tx = -nz, tz = nx, e = eaveHalf - 0.3, top = Rf.yAt(e) - 0.2, a = [nx * (wallHalf + 0.1) + tx * u, yLow, nz * (wallHalf + 0.1) + tz * u], b = [nx * e + tx * u * e / wallHalf, top, nz * e + tz * u * e / wallHalf];
      strut(a, b).forEach((q) => put('carved', q)); for (const [k, g] of strutFigure(a, b, [tx, 0, tz], fig++)) put(k, g);
    }
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const e = eaveHalf - 0.45; strut([sx * (wallHalf + 0.05), yLow + 0.15, sz * (wallHalf + 0.05)], [sx * e, Rf.yAt(e) - 0.22, sz * e]).forEach((q) => put('carved', q)); }   // the corner struts
  };
  strutsOn(4.5, T + 2.75, 6.6, R1, [-3.5, -2.2, -0.9, 0.9, 2.2, 3.5], true);
  strutsOn(U, T + 6.75, 4.9, R2, [-2.3, -1.0, 1.0, 2.3], false);
  // -- the finial on its gilt cap, bells hanging round its umbrella; the banner of gilt plates down the front
  bx('trim', 0, T + 10.25, 0, 2.0, 0.26, 2.0, 1.0); put('trim', gajur(T + 10.5));
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; pendant(Math.cos(a) * 0.68, T + 10.5 + 2.02, Math.sin(a) * 0.68).forEach((q) => put('trim', q)); }
  pataka([[1.0, T + 10.62, 0], [1.05, R2.yAt(1.05) + 0.05, 0], [4.95, T + 8.3 + 0.05, 0], [4.97, R1.yAt(4.97) + 0.05, 0], [6.65, T + 4.75 + 0.05, 0], [6.7, T + 3.7, 0]]).forEach((q) => put('trim', q));
  return out;
}

/** Pashupatinath's great trident on its stone pillar, with a small damaru drum tied to its shaft; stands on (x, y, z). */
export function trishul(x, y, z, sc = 1) {
  const L = [], add = (k, g) => { g.scale(sc, sc, sc); g.translate(x, y, z); L.push([k, finish(g)]); };
  add('stone', boxg(1.0, 0.45, 1.0, 1.0).translate(0, 0.225, 0)); add('stone', new THREE.CylinderGeometry(0.22, 0.28, 2.4, 12).translate(0, 1.65, 0)); add('stone', boxg(0.6, 0.18, 0.6, 1.0).translate(0, 2.94, 0));
  add('trim', new THREE.CylinderGeometry(0.045, 0.05, 1.7, 8).translate(0, 3.88, 0));
  add('trim', new THREE.ConeGeometry(0.09, 0.5, 6).translate(0, 4.98, 0));
  for (const s of [-1, 1]) { const arm = beam([0, 4.62, 0], [0, 4.72, s * 0.32], 0.06, 0.06, 0.4); add('trim', arm); add('trim', new THREE.ConeGeometry(0.07, 0.44, 6).translate(0, 4.98, s * 0.34)); }
  add('trim', boxg(0.1, 0.08, 0.72, 0.4).translate(0, 4.66, 0));
  for (const s of [-1, 1]) { const c = new THREE.ConeGeometry(0.12, 0.14, 10); if (s > 0) c.rotateX(Math.PI); c.translate(0, 3.9 + s * 0.07, 0.12); add('paint', c); }   // the damaru
  return L;
}

/** a big temple bell hanging in a carved wooden frame (posts along z); stands on (x, y, z) */
export function bellFrame(x, y, z) {
  const L = [], add = (k, g) => { g.translate(x, y, z); L.push([k, finish(g)]); };
  for (const s of [-1, 1]) { add('stone', boxg(0.42, 0.3, 0.42, 1.0).translate(0, 0.15, s * 0.85)); add('carved', boxg(0.24, 2.6, 0.24, 1.0).translate(0, 1.6, s * 0.85)); }
  add('carved', boxg(0.3, 0.26, 2.2, 1.0).translate(0, 3.0, 0)); add('carved', boxg(0.36, 0.12, 2.5, 1.0).translate(0, 3.19, 0));
  const prof = [[0, 0], [0.5, 0], [0.48, 0.06], [0.4, 0.3], [0.32, 0.6], [0.26, 0.74], [0.14, 0.82], [0.06, 0.88], [0, 0.88]];
  add('brass', new THREE.LatheGeometry(prof.map(([r, yy]) => new THREE.Vector2(r, yy)), 18).translate(0, 1.95, 0));
  add('brass', new THREE.TorusGeometry(0.07, 0.025, 6, 12).translate(0, 2.88, 0)); add('carved', boxg(0.05, 0.1, 0.05, 1.0).translate(0, 2.82, 0));
  add('brass', ell(0.07, 0.07, 0.07, 0, 2.02, 0, 8, 6));   // the clapper
  return L;
}
