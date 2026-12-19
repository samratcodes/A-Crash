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
      if (mortar) { R = 92; G = 80; B = 70; } else if (id < 0.12) { R = 74; G = 46; B = 36; } else { const t = id; R = 148 + t * 36; G = 64 + t * 20; B = 46 + t * 14; }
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
  return { top, under, fascia: fas, hips, yAt };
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
