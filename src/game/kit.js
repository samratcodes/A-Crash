// Shared building kit for the extra ruins / artifacts on both islands: materials, a local-frame "Site" helper that merges geometry per material
// and registers colliders with the shared structures, plus a sign texture and glow helpers.
import { relief, weather } from './skin.js';
import * as THREE from 'three';
import { groundH } from './world.js';
import { mulberry32 } from './noise.js';
import { boxG, cylG, Parts } from './structures.js';
import { makeTorch } from './fx.js';
import { makeFlames } from './flames.js';

export const TAU = Math.PI * 2;
export { boxG, cylG, Parts, mulberry32, makeTorch };
// (solid, opaque kit materials wear a grain: skin.js relief)
/** troop-seat webbing: red nylon straps woven on a frame, the wall showing through between them (drawn once, at the kit's first build) */
function webTex() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 128);
  const strap = (px, py, w, h, horiz) => { const gr = horiz ? x.createLinearGradient(0, py, 0, py + h) : x.createLinearGradient(px, 0, px + w, 0);
    gr.addColorStop(0, '#5e1a12'); gr.addColorStop(0.5, '#9c3020'); gr.addColorStop(1, '#5a1810'); x.fillStyle = gr; x.fillRect(px, py, w, h);
    x.fillStyle = 'rgba(0,0,0,.18)'; for (let k = horiz ? px : py; k < (horiz ? px + w : py + h); k += 3) { if (horiz) x.fillRect(k, py, 1, h); else x.fillRect(px, k, w, 1); } };
  for (let k = 0; k < 32; k++) strap(k * 8 + 1, 0, 6, 128, false);                   // the uprights, close together
  for (const py of [2, 30, 58, 86, 114]) strap(0, py, 256, 7, true);               // and the bands woven across them
  x.fillStyle = 'rgba(20,12,8,.25)'; for (let k = 0; k < 40; k++) { x.beginPath(); x.arc(Math.random() * 256, Math.random() * 128, 4 + Math.random() * 12, 0, Math.PI * 2); x.fill(); }   // soot
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const stdMat = (color, rough = 0.95, extra = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }); return extra.transparent ? m : relief(m, { k: (extra.metalness || 0) > 0.3 ? 0.3 : 0.22 }); };
/** A flat burn mark of radius R (lying in the xz plane): rings of soot, darkest at the heart, fading to nothing at a ragged edge.
 *  The colour carries the alpha (rgba vertex colours), for the 'scorch' material. */
export function scorchGeo(R, seed = 1) {
  const RING = [0, 0.22, 0.45, 0.65, 0.8, 0.92, 1.0], A = [0.95, 0.93, 0.9, 0.8, 0.6, 0.28, 0], N = 40, pos = [], col = [], uv = [], nor = [], idx = [];
  const wob = (k) => 1 + 0.13 * Math.sin(k * 0.9 + seed * 1.7) + 0.08 * Math.sin(k * 2.3 + seed * 3.1) + 0.05 * Math.sin(k * 5.1 + seed);
  for (let i = 0; i < RING.length; i++) for (let k = 0; k < N; k++) {
    const a = k / N * Math.PI * 2, r = R * RING[i] * (i >= 4 ? wob(k) : 1), x = Math.cos(a) * r, z = Math.sin(a) * r, c = 0.05 + 0.05 * RING[i];
    pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(0.5 + x / (2 * R), 0.5 + z / (2 * R)); col.push(c * 1.1, c, c * 0.85, A[i]);
  }
  for (let i = 0; i + 1 < RING.length; i++) for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + (k + 1) % N, c = (i + 1) * N + k, d = (i + 1) * N + (k + 1) % N; idx.push(a, b, c, b, d, c); }   // wound to face up
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g;
}

export function signTexture(lines, bg = '#3b3326', fg = '#f2e3b6', border = '#d9c28a') {
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 384; const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, 768, 384); c.strokeStyle = border; c.lineWidth = 12; c.strokeRect(14, 14, 740, 356);
  for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${30 + Math.random() * 40},${25 + Math.random() * 25},15,.28)`; c.fillRect(Math.random() * 768, Math.random() * 384, 30 + Math.random() * 70, 2); }
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
  lines.forEach(([txt, px], i) => { c.font = `bold ${px}px Georgia, serif`; c.fillText(txt, 384, 90 + i * (384 - 120) / Math.max(1, lines.length - 1)); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Procedural runic texture (glowing glyph lines on dark stone) used for obelisks, altars and shrine walls. */
export function runeTexture(color = '#7fe8ff', seed = 7) {
  const R = mulberry32(seed), cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#1b1d22'; c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${40 + R() * 30},${42 + R() * 30},${46 + R() * 30},.35)`; c.fillRect(R() * 256, R() * 512, 6 + R() * 22, 2); }
  c.strokeStyle = color; c.lineWidth = 5; c.lineCap = 'round'; c.shadowColor = color; c.shadowBlur = 12;
  for (let row = 0; row < 8; row++) {
    const y = 40 + row * 58, x0 = 60 + R() * 20;
    c.beginPath(); c.moveTo(x0, y); for (let k = 0; k < 4; k++) { const dx = 20 + R() * 25, dy = (R() - 0.5) * 36; c.lineTo(x0 + (k + 1) * dx * 0.8 + (R() < 0.5 ? 0 : 14), y + dy); } c.stroke();
    c.beginPath(); c.arc(128, y + 24, 6 + R() * 6, 0, TAU); c.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** ctx: {pool, S (structures), sites}. Returns the kit. */
export function makeKit(scene, ctx) {
  const { pool, S, sites } = ctx, M = sites.mats, cc = ctx.bt && ctx.bt.concrete;
  const group = new THREE.Group(); scene.add(group);
  const mats = {
    stone: M.stone, dark: M.dark, moss: M.moss, wood: M.wood, woodDark: M.woodDark,
    canvas: new THREE.MeshStandardMaterial({ color: 0xb9a67a, roughness: 1, side: THREE.DoubleSide }),
    canvas2: new THREE.MeshStandardMaterial({ color: 0x6d7a58, roughness: 1, side: THREE.DoubleSide }),
    metal: stdMat(0x5c6168, 0.5, { metalness: 0.7 }), rust: stdMat(0x7b4a2e, 0.85, { metalness: 0.4 }),
    paint: stdMat(0xb9c4c9, 0.45, { metalness: 0.5 }), paintRed: stdMat(0x9a2f26, 0.5, { metalness: 0.4 }),
    bone: stdMat(0xd8cdb0, 0.85), cloth: stdMat(0xb8332a, 1, { side: THREE.DoubleSide }), cloth2: stdMat(0x2c4f7a, 1, { side: THREE.DoubleSide }),
    ash: stdMat(0x2b2926, 1), crate: stdMat(0x8b6b3f, 0.95), crate2: stdMat(0x5f6d3f, 0.95), dirt: stdMat(0x4a3a2a, 1), black: stdMat(0x111214, 0.8),
    glass: stdMat(0x9ec6d6, 0.1, { metalness: 0.2, transparent: true, opacity: 0.45 }),
    glowCyan: new THREE.MeshBasicMaterial({ color: 0x7fe8ff }), glowGold: new THREE.MeshBasicMaterial({ color: 0xffd24a }), glowGreen: new THREE.MeshBasicMaterial({ color: 0x78ff9a }), glowOrange: new THREE.MeshBasicMaterial({ color: 0xff8a3a }),
    glowViolet: new THREE.MeshBasicMaterial({ color: 0xb48cff }),
    paintD: stdMat(0xb9c4c9, 0.5, { metalness: 0.45, side: THREE.DoubleSide }), rustD: stdMat(0x7b4a2e, 0.85, { metalness: 0.4, side: THREE.DoubleSide }),
    tar: stdMat(0x07080a, 0.12, { metalness: 0.3 }), boneD: stdMat(0xd8cdb0, 0.85, { side: THREE.DoubleSide }), gold: stdMat(0xd8a73a, 0.35, { metalness: 0.85 }),
    skin: stdMat(0x7a5a45, 0.9), webbing: stdMat(0xffffff, 1, { side: THREE.DoubleSide, map: webTex(), alphaTest: 0.5 }),
    // a burn mark on the ground: soot at the heart fading out into the grass (its see-through edge is in the geometry: scorchGeo)
    scorch: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    concrete: cc ? weather(new THREE.MeshStandardMaterial({ map: cc.albedo, normalMap: cc.normal, color: 0xc4c4bc, roughness: 0.97 })) : stdMat(0x9b9d95, 0.97), concreteD: cc ? weather(new THREE.MeshStandardMaterial({ map: cc.albedo, normalMap: cc.normal, color: 0x8a8a84, roughness: 0.98 })) : stdMat(0x6a6c66, 0.97), hazard: stdMat(0xd2ac1c, 0.7), glowRed: new THREE.MeshBasicMaterial({ color: 0xff3b30 }), tank: stdMat(0xa8d4c8, 0.05, { metalness: 0.1, transparent: true, opacity: 0.28, side: THREE.DoubleSide }), leaf: stdMat(0x2f4a24, 1, { side: THREE.DoubleSide }),
  };
  /** Local frame (lx, lz) rotated by phi around (ox, oz). Add geometry by material key and call done() once. */
  function Site(ox, oz, phi, y0 = groundH(ox, oz)) {
    const c = Math.cos(phi), s = Math.sin(phi), P = new Parts();
    const W = (lx, lz) => [ox + lx * c - lz * s, oz + lx * s + lz * c];
    const gy = (lx, lz) => { const [x, z] = W(lx, lz); return groundH(x, z); };
    const put = (key, geo, lx, y, lz, ry = 0, rx = 0, rz = 0) => { const [x, z] = W(lx, lz); P.add(key, geo, x, y, z, rx, ry - phi, rz); };
    const box = (key, lx, yb, lz, w, h, d, ry = 0, tile = 1.6) => put(key, boxG(w, h, d, tile), lx, yb + h / 2, lz, ry);
    const colBox = (lx, lz, hx, hz, top, ry = 0, bot) => { const [x, z] = W(lx, lz), a = phi + ry, bc = Math.cos(a), bs = Math.sin(a); const b = { x, z, hx, hz, c: bc, s: bs, br: Math.hypot(hx, hz) }; if (top !== undefined) b.top = top; if (bot !== undefined) b.bot = bot; S.colBoxes.push(b); return b; };
    const colCirc = (lx, lz, r, top, bot) => { const [x, z] = W(lx, lz); const o = { x, z, r }; if (top !== undefined) o.top = top; if (bot !== undefined) o.bot = bot; S.colCircles.push(o); return o; };
    const floor = (lx, lz, hx, hz, y, ry = 0) => { const a = phi + ry, f = { x: W(lx, lz)[0], z: W(lx, lz)[1], hx, hz, c: Math.cos(a), s: Math.sin(a), y, br: Math.hypot(hx, hz) }; S.floors.push(f); return f; };
    /** Ramp climbing along local +x from (lx0) at height ya to (lx1) at height yb, half-width hz. */
    const ramp = (lx0, lx1, lz, hz, ya, yb) => { const [x, z] = W((lx0 + lx1) / 2, lz); const o = { x, z, hx: Math.abs(lx1 - lx0) / 2, hz, c: lx1 >= lx0 ? c : -c, s: lx1 >= lx0 ? s : -s, y0: ya, y1: yb, br: Math.hypot(Math.abs(lx1 - lx0) / 2, hz) }; S.ramps.push(o); return o; };
    const done = (parent, keys) => { for (const [k, m, cast] of keys) { const mesh = P.mesh(k, mats[m] || m, cast !== false); if (mesh) parent.add(mesh); } };
    /** Finishes every material key that was used (key -> mats[key]); keys listed in `noCast` don't cast shadows. */
    const finish = (parent = group, noCast = ['moss', 'ash', 'scorch', 'dirt', 'tar', 'glowCyan', 'glowGold', 'glowGreen', 'glowOrange', 'glowViolet']) => { for (const k of Object.keys(P.m)) { const mesh = P.mesh(k, mats[k], !noCast.includes(k)); if (mesh) { mesh.userData.kit = 1; parent.add(mesh); } } };
    return { c, s, P, y0, W, gy, put, box, colBox, colCirc, floor, ramp, done, finish, phi, ox, oz };
  }
  /** Billboard-free sign / plaque mesh on a post-less plane. */
  function plane(tex, w, h, x, y, z, ry, parent = group) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
  }

  // ------------------------------------------------------------------ building helpers (all take a Site `st` and work in its local frame)
  const R0 = (a, b, c, d) => mulberry32((Math.abs(a * 131 + b * 71 + c * 31 + d * 17) | 0) + 7);
  /** Straight wall of stone blocks from (ax,az) to (bx,bz) with an optional ragged top, door gaps (fractions along the wall) and low "window" sills. */
  function wall(st, ax, az, bx, bz, h, th, o = {}) {
    const R = R0(ax, az, bx, bz), L = Math.hypot(bx - ax, bz - az), al = Math.atan2(bz - az, bx - ax); let n = Math.max(1, Math.round(L / (o.seg || 1.9))); if ((o.gaps || o.sill) && n % 2 === 0) n++; const sl = L / n, minH = o.minH == null ? 1 : o.minH;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n; if (o.gaps && o.gaps.some(([a, b]) => t >= a && t <= b)) continue;
      const cx = ax + (bx - ax) * t, cz = az + (bz - az) * t, gh = o.base != null ? o.base : st.gy(cx, cz);
      let hh = h * (minH + (1 - minH) * R()); if (o.sill && o.sill.some(([a, b]) => t >= a && t <= b)) hh = Math.min(hh, o.sillH || 0.9);
      const hs = hh + 0.4, key = o.mat || (R() < (o.moss == null ? 0.25 : o.moss) ? 'moss' : 'stone');
      st.put(key, boxG(sl + 0.05, hs, th, 1.4), cx, gh - 0.4 + hs / 2, cz, -al);
      st.colBox(cx, cz, sl / 2, th / 2, gh + hh, al, o.base != null ? o.base - 0.7 : undefined);
      if (o.rubble && R() < o.rubble) { const k = 0.35 + R() * 0.45, off = (R() - 0.5) * 2.4 * Math.max(0.6, th); st.put('stone', boxG(k * 1.3, k, k, 0.8), cx - Math.sin(al) * off, gh + k * 0.4, cz + Math.cos(al) * off, R() * 3, (R() - 0.5) * 0.5, (R() - 0.5) * 0.5); }
    }
  }
  /** Fluted column on a plinth (broken ones have no capital). */
  function column(st, lx, lz, h, r = 0.42, o = {}) {
    const gh = st.gy(lx, lz), m = o.mat || 'stone';
    st.put(m, boxG(r * 2.6, 0.4, r * 2.6, 1), lx, gh + 0.1, lz, o.ry || 0);
    st.put(m, cylG(r * 0.88, r, h, 12, 2), lx, gh + 0.3 + h / 2, lz);
    if (!o.broken) { st.put(m, boxG(r * 2.5, 0.35, r * 2.5, 1), lx, gh + 0.3 + h + 0.17, lz, o.ry || 0); }
    st.colCirc(lx, lz, r * 1.15, gh + h + 0.4);
  }
  /** A drum or whole fallen column lying along local direction `al`. */
  function drum(st, lx, lz, len, r, al, mat = 'stone') {
    const gh = st.gy(lx, lz); st.put(mat, cylG(r, r, len, 11, 2), lx, gh + r * 0.85, lz, -al, 0, Math.PI / 2);
    st.colBox(lx, lz, len / 2, r * 0.9, gh + r * 1.8, al);
  }
  function rubble(st, lx, lz, n, spread, o = {}) {
    const R = R0(lx, lz, n, spread);
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * spread, x = lx + Math.cos(a) * d, z = lz + Math.sin(a) * d, s = (0.3 + R() * 0.7) * (o.s || 1), gh = st.gy(x, z);
      st.put(R() < 0.25 ? 'moss' : R() < 0.35 ? 'dark' : (o.mat || 'stone'), boxG(s * 1.25, s * 0.8, s, 0.8), x, gh + s * 0.3, z, R() * 3, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6);
      if (s > 0.75 * (o.s || 1)) st.colCirc(x, z, s * 0.65, gh + s * 0.7);
    }
  }
  /** Sloped walkway from local x lx0 (height ya) to lx1 (height yb), registered as a walkable ramp. */
  function slab(st, lx0, lx1, lz, hz, ya, yb, mat = 'stone', th = 0.4) {
    const run = Math.abs(lx1 - lx0), rise = yb - ya, len = Math.hypot(run, rise), ang = Math.atan2(rise, run) * (lx1 >= lx0 ? 1 : -1);
    st.put(mat, boxG(len, th, hz * 2, 1.6), (lx0 + lx1) / 2, (ya + yb) / 2 - th / 2, lz, 0, 0, ang); st.ramp(lx0, lx1, lz, hz, ya, yb);
  }
  function table(st, lx, lz, w = 2.4, d = 1.0, mat = 'wood', al = 0, h = 0.78) {
    const gh = st.gy(lx, lz), c = Math.cos(al), s = Math.sin(al);
    st.put(mat, boxG(w, 0.08, d, 1), lx, gh + h, lz, -al);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const ox = a * (w / 2 - 0.1), oz = b * (d / 2 - 0.1); st.put('woodDark', boxG(0.09, h, 0.09, 1), lx + ox * c - oz * s, gh + h / 2, lz + ox * s + oz * c, -al); }
    st.colBox(lx, lz, w / 2, d / 2, gh + h + 0.06, al); return gh + h + 0.04;
  }
  function crate(st, lx, lz, sz = 0.85, al = 0, mat = 'crate') { const gh = st.gy(lx, lz); st.put(mat, boxG(sz, sz, sz, 0.8), lx, gh + sz / 2, lz, -al); st.colBox(lx, lz, sz / 2, sz / 2, gh + sz, al); return gh + sz; }
  function barrel(st, lx, lz, mat = 'rust', h = 0.95) { const gh = st.gy(lx, lz); st.put(mat, cylG(0.38, 0.38, h, 12, 1), lx, gh + h / 2, lz); st.colCirc(lx, lz, 0.42, gh + h); }
  function tent(st, lx, lz, r, h, mat = 'canvas', ry = 0) {
    const gh = st.gy(lx, lz), g = new THREE.ConeGeometry(r, h, 10, 1, true); g.translate(0, h / 2, 0); st.put(mat, g, lx, gh, lz, ry);
    st.put('woodDark', cylG(0.06, 0.06, h + 0.5, 6, 1), lx, gh + h / 2 + 0.2, lz); st.colCirc(lx, lz, r * 0.8, gh + h * 0.7);
  }
  /** Two-sided sloping roof over a rectangle (w along local x, d along z) centred at (lx,lz); `skip` is the chance a panel has collapsed. */
  function roof(st, lx, lz, w, d, yb, rise, al = 0, mat = 'woodDark', skip = 0, R = Math.random) {
    const ang = Math.atan2(rise, d / 2), len = Math.hypot(d / 2, rise) + 0.35, c = Math.cos(al), s = Math.sin(al);
    for (const sg of [-1, 1]) { if (R() < skip) continue; const oz = sg * d / 4; st.put(mat, boxG(w + 0.6, 0.14, len, 1.2), lx - oz * s, yb + rise / 2 + 0.04, lz + oz * c, -al, sg * ang, 0); }
  }
  /** Glowing lantern bulb + a pooled point light that comes up at night. Returns the ticker. */
  function lantern(st, parent, lx, lz, y, o = {}) {
    const [x, z] = st.W(lx, lz); st.put(o.glow || 'glowOrange', new THREE.SphereGeometry(o.size || 0.11, 8, 6), lx, y, lz);
    const L = pool.add(o.color || 0xffa45a, o.dist || 18, 1.5, parent, x, y + 0.15, z); L.intensity = 0; const base = o.base || 8, k = o.day == null ? 0.15 : o.day, ph = Math.random() * 9;
    return (t, night) => { L.intensity = base * (k + (1 - k) * night) * (0.9 + 0.1 * Math.sin(t * 8 + ph) * Math.sin(t * 3.1 + ph)); };
  }
  /** a fire standing at a place (flames.js): s is the old torch scale, 1 = a hand torch, 2.4 = a fire in a burnt-out building */
  function flame(parent, st, lx, lz, y, s = 1) { const [x, z] = st.W(lx, lz); return makeFlames(parent, [{ x, y, z, s: 0.34 * s }], { embers: s >= 2 ? 8 : 5, seed: 3 + Math.abs((x * 7 + z * 3) | 0) % 50 }).group; }
  /** Standing sign board (two posts + painted plane) facing local direction `face`. */
  function sign(st, parent, lx, lz, lines, face = 0, w = 1.9, h = 0.95, y = 1.5, bg, fg, border) {
    const gh = st.gy(lx, lz), tex = signTexture(lines, bg, fg, border), c = Math.cos(face + Math.PI / 2), s = Math.sin(face + Math.PI / 2);
    for (const k of [-1, 1]) st.put('woodDark', boxG(0.12, y + h / 2 + 0.2, 0.12, 1), lx + c * k * (w / 2 - 0.1), gh + (y + h / 2 + 0.2) / 2, lz + s * k * (w / 2 - 0.1), -face);
    st.colBox(lx, lz, 0.12, w / 2, gh + y + h, face);
    const [x, z] = st.W(lx, lz); return plane(tex, w, h, x, gh + y, z, Math.PI / 2 - st.phi - face, parent);
  }
  // ------------------------------------------------------------------ dressing: the small things that make a built box read as a building
  // (all visual: nothing here is solid unless it says so)
  /** An opening finished as a builder would have left it: a steel frame round it; and under a window a concrete sill, a mullion and
   *  transom, and what is left of the glass. The wall runs along local x at z = `at` (axis 'x') or along z at x = `at` (axis 'z');
   *  [b0, b1] along it, y0 the floor, `sill`..`top` the opening (sill 0 = a doorway), th the wall's thickness. */
  function frame(S, axis, at, b0, b1, y0, sill, top, th, o = {}) {
    const R = o.R || Math.random, m = o.mat || 'rust', L = b1 - b0, hh = top - sill, mid = (b0 + b1) / 2, D = th + 0.09, yb = y0 + sill;
    const pb = (key, la, lh, lt, a, y, off = 0) => (axis === 'x' ? S.put(key, boxG(la, lh, lt, 1), a, y, at + off) : S.put(key, boxG(lt, lh, la, 1), at + off, y, a));
    pb(m, 0.07, hh, D, b0 + 0.035, yb + hh / 2); pb(m, 0.07, hh, D, b1 - 0.035, yb + hh / 2); pb(m, L, 0.07, D, mid, y0 + top - 0.035);
    if (sill > 0) { pb(m, L, 0.06, D, mid, yb + 0.03); if (!o.plain) { pb(m, 0.045, hh, 0.05, mid, yb + hh / 2); pb(m, L, 0.045, 0.05, mid, yb + hh * 0.62); } pb(o.sillMat || 'concreteD', L + 0.26, 0.09, th + 0.28, mid, yb - 0.045);
      if (o.glass !== 0 && R() < (o.glass || 0.6)) pb('glass', L * 0.44, hh * 0.3, 0.014, b0 + 0.07 + L * 0.22, yb + 0.06 + hh * 0.15); if (o.glass !== 0 && R() < 0.35) pb('glass', L * 0.3, hh * 0.22, 0.014, b1 - 0.07 - L * 0.15, y0 + top - 0.07 - hh * 0.11);
      if (o.boards) for (let k = 0; k < 3; k++) pb('woodDark', L + 0.3, 0.16, 0.035, mid + (R() - 0.5) * 0.08, yb + hh * (0.2 + k * 0.3), (o.out || 1) * (th / 2 + 0.035));       // boarded from outside
      if (o.bars) for (let k = 1; k < 6; k++) pb('metal', 0.022, hh, 0.022, b0 + L * k / 6, yb + hh / 2, (o.out || 1) * (th / 2 - 0.03)); }
  }
  /** a low kerb along the listed edges of a flat roof: 'nx' 'px' (the edges at x0, x1) 'nz' 'pz' */
  function kerb(S, x0, x1, z0, z1, y, sides = ['nx', 'px', 'nz', 'pz'], mat = 'concreteD', h = 0.34, w = 0.24) {
    for (const sd of sides) { const [cx, cz, lw, ld] = sd === 'nz' ? [(x0 + x1) / 2, z0, x1 - x0, w] : sd === 'pz' ? [(x0 + x1) / 2, z1, x1 - x0, w] : sd === 'nx' ? [x0, (z0 + z1) / 2, w, z1 - z0] : [x1, (z0 + z1) / 2, w, z1 - z0]; S.put(mat, boxG(lw, h, ld, 1.4), cx, y + h / 2, cz); }
  }
  /** a vent pipe with a cowl, standing on a roof */
  function vent(S, x, z, y, h = 0.9, mat = 'rust') { S.put(mat, cylG(0.13, 0.13, h, 8, 1), x, y + h / 2, z); S.put(mat, cylG(0.24, 0.2, 0.08, 10, 1), x, y + h + 0.06, z); S.put('dark', cylG(0.16, 0.16, 0.05, 8, 1), x, y + h - 0.02, z); }
  /** a rain pipe down a wall from y1 to y0, clipped to it, with a shoe at the foot (dx, dz: the way it stands off the wall) */
  function downpipe(S, x, z, y0, y1, mat = 'rust') {
    S.put(mat, cylG(0.055, 0.055, y1 - y0 - 0.1, 7, 1), x, (y0 + y1) / 2 + 0.05, z); for (let k = 0; k < 3; k++) S.put('metal', boxG(0.16, 0.035, 0.16, 1), x, y0 + (y1 - y0) * (0.2 + k * 0.3), z);
    S.put(mat, cylG(0.075, 0.075, 0.16, 7, 1), x, y1 - 0.04, z); S.put(mat, cylG(0.055, 0.055, 0.26, 7, 1), x, y0 + 0.12, z, 0, 0.9, 0);
  }
  /** a metal box with a fan grille on its face: a condenser on a roof, a unit on a wall. ry: the way the grille faces */
  function unit(S, x, z, y, w = 1.1, h = 0.7, d = 0.7, ry = 0, mat = 'paint') {
    const c = Math.cos(ry), s2 = Math.sin(ry); S.put(mat, boxG(w, h, d, 1), x, y + h / 2 + 0.06, z, -ry); for (const k of [-1, 1]) S.put('dark', boxG(w * 0.9, 0.06, 0.08, 1), x - s2 * k * d * 0.32, y + 0.03, z + c * k * d * 0.32, -ry);
    const fx = x + s2 * (d / 2 + 0.006), fz = z + c * (d / 2 + 0.006), r = Math.min(w, h) * 0.36; S.put('black', new THREE.CircleGeometry(r, 18), fx, y + h / 2 + 0.06, fz, -ry); S.put('metal', new THREE.TorusGeometry(r, 0.018, 5, 20), fx, y + h / 2 + 0.06, fz, -ry);
    for (const k of [-1, 0, 1]) S.put('metal', boxG(r * 2, 0.014, 0.014, 1), fx + s2 * 0.01, y + h / 2 + 0.06 + k * r * 0.5, fz + c * 0.01, -ry);
  }
  /** a door leaf of steel or planks, hung on the jamb at (x, z) and standing open by `ang` from the wall's line (which runs at `ry`) */
  function doorLeaf(S, x, z, y, w, h, ry, ang, mat = 'rust') {
    const a = ry + ang, c = Math.cos(a), s2 = Math.sin(a), mx = x + c * w / 2, mz = z + s2 * w / 2; S.put(mat, boxG(w, h, 0.05, 1), mx, y + h / 2 + 0.02, mz, -a);
    if (mat === 'wood' || mat === 'woodDark') { for (const k of [0.18, 0.82]) S.put('woodDark', boxG(w * 0.96, 0.12, 0.025, 1), mx - s2 * 0.035, y + h * k, mz + c * 0.035, -a); S.put('woodDark', boxG(Math.hypot(w * 0.9, h * 0.62), 0.1, 0.025, 1), mx - s2 * 0.035, y + h / 2, mz + c * 0.035, -a, 0, Math.atan2(h * 0.62, w * 0.9)); }
    else { for (const k of [0.3, 0.7]) S.put('metal', boxG(w * 0.8, 0.03, 0.02, 1), mx - s2 * 0.032, y + h * k, mz + c * 0.032, -a); }
    S.put('metal', boxG(0.12, 0.035, 0.07, 1), x + c * (w - 0.12), y + h * 0.48, z + s2 * (w - 0.12), -a);                                             // the handle
    for (const k of [0.15, 0.85]) S.put('metal', cylG(0.022, 0.022, 0.14, 6, 1), x, y + h * k, z);                                                       // hinges
  }
  /** a lamp on a short arm over a door: shade down, bulb dead (or glowing, if `tick` is given a list to push its light on) */
  function wallLamp(S, x, z, y, ry = 0, o = {}) {
    const c = Math.cos(ry), s2 = Math.sin(ry), ox = x + c * 0.32, oz = z + s2 * 0.32; S.put('metal', boxG(0.34, 0.035, 0.035, 1), x + c * 0.16, y + 0.12, z + s2 * 0.16, -ry); S.put('metal', boxG(0.1, 0.16, 0.1, 1), x + c * 0.02, y + 0.1, z + s2 * 0.02, -ry);
    S.put(o.mat || 'rust', new THREE.ConeGeometry(0.17, 0.14, 12, 1, true), ox, y + 0.05, oz); S.put(o.lit ? 'glowGold' : 'glass', new THREE.SphereGeometry(0.045, 8, 6), ox, y - 0.01, oz);
  }
  /** a slender mast with crossbars, standing from y on (x, z): for a roof or a yard */
  function mast(S, x, z, y, h = 5, o = {}) {
    S.put(o.mat || 'rust', cylG(0.04, 0.07, h, 6, 1), x, y + h / 2, z); for (const [f, w] of [[0.82, 1.5], [0.93, 1.0]]) S.put('metal', boxG(w, 0.035, 0.035, 1), x, y + h * f, z, o.ry || 0); S.put('metal', boxG(0.035, 0.035, 1.1, 1), x, y + h * 0.875, z, o.ry || 0);
    for (const [ox, oz] of o.guys || []) { const L = Math.hypot(ox, oz, h * 0.72); S.put('metal', cylG(0.011, 0.011, L, 4, 1), x + ox / 2, y + h * 0.36, z + oz / 2, Math.atan2(ox, oz), Math.atan2(Math.hypot(ox, oz), h * 0.72), 0); }
  }
  /** bare, trodden earth laid to the lie of the land: a ragged patch of radius R (rgb: its colour) */
  function dirt(S, lx, lz, Rr, seed = 3, rgb = [0.17, 0.14, 0.1]) {
    const R = mulberry32(seed * 977 + 13), ge = scorchGeo(Rr, seed), P = ge.attributes.position, C = ge.attributes.color, y0 = S.gy(lx, lz);
    for (let i = 0; i < P.count; i++) { P.setY(i, S.gy(lx + P.getX(i), lz + P.getZ(i)) - y0); const k = 0.92 + 0.16 * R(); C.setXYZ(i, rgb[0] * k, rgb[1] * k, rgb[2] * k); C.setW(i, C.getW(i) * 0.92); }
    S.put('scorch', ge, lx, y0 + 0.07, lz);
  }
  /** the triangle of wall under a pitched roof's end: base `w` (lying along the wall's line `ry`), `rise` high, `th` thick, its foot at y */
  function gable(S, x, z, y, w, rise, th = 0.12, ry = 0, mat = 'wood') {
    const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, rise); sh.closePath(); const ge = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }); ge.translate(0, 0, -th / 2);
    const uv = ge.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.4, uv.getY(i) / 1.4); S.put(mat, ge, x, y, z, -ry);
  }
  /** iron railings from (ax, az) to (bx, bz): two rails, pickets with spear heads, a few bent or gone. Solid as a fence. */
  function railing(S, ax, az, bx, bz, h = 1.35, o = {}) {
    const R = o.R || Math.random, L = Math.hypot(bx - ax, bz - az), al = Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2, g0 = S.gy(mx, mz), m = o.mat || 'rust', n = Math.max(2, Math.round(L / 0.2));
    const sag = o.sag ? -0.25 * R() : 0;
    for (const y of [0.22, h - 0.2]) S.put(m, boxG(L, 0.045, 0.03, 1), mx, g0 + y + sag * (y > 0.5 ? 1 : 0.3), mz, -al, 0, sag * 0.3);
    for (let i = 1; i < n; i++) { if (R() < (o.gone == null ? 0.06 : o.gone)) continue; const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, lean = R() < 0.1 ? (R() - 0.5) * 0.5 : 0, hh = h * (0.96 + 0.08 * R());
      S.put(m, boxG(0.022, hh, 0.022, 1), x, g0 + hh / 2 + 0.03 + sag * 0.6, z, -al, lean, 0); S.put(m, new THREE.ConeGeometry(0.03, 0.1, 4), x - Math.sin(al) * 0, g0 + hh + 0.07 + sag * 0.6, z, -al, lean, 0); }
    if (o.solid !== false) S.colBox(mx, mz, L / 2, 0.08, g0 + h, al);
  }
  const H = { wall, column, drum, rubble, slab, table, crate, barrel, tent, roof, lantern, flame, sign, frame, kerb, vent, downpipe, unit, doorLeaf, wallLamp, mast, dirt, gable, railing };
  const rng = (seed) => mulberry32(seed);
  return { H, scene, group, mats, Site, plane, rng, pool, S, sites, stdMat, signTexture, runeTexture, makeTorch, boxG, cylG, Parts, groundH, TAU };
}
