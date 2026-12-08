// All textures are generated procedurally at start-up (no external assets).
import * as THREE from 'three';
import { tfbm, tnoise, tvoronoi, tfbmXY, normalsFromHeight, mulberry32, clamp, lerp, smoothstep } from './noise.js';
import { LAND } from './custom/land.js';
import { loadImage, textureUrl, setStatus } from './custom/runtime.js';

export const TEX = { aniso: 8 };
const yieldUI = () => new Promise((r) => setTimeout(r, 0));
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const lum = (r, g, b) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;

function canvasTex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = TEX.aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function dataTexFromRGBA(data, w, h, srgb) {
  const c = mk(w, h), ctx = c.getContext('2d');
  const id = ctx.createImageData(w, h); id.data.set(data); ctx.putImageData(id, 0, 0);
  return canvasTex(c, srgb);
}
function wrapDraw(S, x, y, r, fn) {
  fn(0, 0);
  const L = x < r, R = x > S - r, T = y < r, B = y > S - r;
  if (L) fn(S, 0); if (R) fn(-S, 0); if (T) fn(0, S); if (B) fn(0, -S);
  if (L && T) fn(S, S); if (L && B) fn(S, -S); if (R && T) fn(-S, S); if (R && B) fn(-S, -S);
}
const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;

// ------------------------------------------------------------ terrain tile array
const TS = 512;
function bakeTile(baseFn, strokeFn, S = TS) {
  const c = mk(S, S), ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4;
    const col = baseFn(x / S, y / S);
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (strokeFn) strokeFn(ctx, S);
  const out = ctx.getImageData(0, 0, S, S);
  const H = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) H[i] = lum(out.data[i * 4], out.data[i * 4 + 1], out.data[i * 4 + 2]);
  return { rgba: out.data, H };
}

const L0 = {
  grass: () => bakeTile((u, v) => {
    const n1 = tfbm(u, v, 5, 4, 3), n2 = tfbm(u, v, 24, 2, 5), n3 = tfbm(u, v, 2, 2, 8);
    const t = clamp(n1 * 1.4 - 0.2, 0, 1), k = 0.8 + 0.4 * n2, dry = smoothstep(0.55, 0.8, n3);
    let r = lerp(48, 100, t), g = lerp(78, 132, t), b = lerp(22, 46, t);
    r = lerp(r, 140, dry * 0.5); g = lerp(g, 132, dry * 0.3); b = lerp(b, 56, dry * 0.3);
    return [r * k, g * k, b * k];
  }, (ctx, S) => {
    const rnd = mulberry32(5), cols = [[40, 70, 20], [70, 105, 30], [95, 130, 40], [120, 150, 55], [140, 150, 70], [55, 88, 28]];
    for (let i = 0; i < 9000; i++) {
      const x = rnd() * S, y = rnd() * S, a = rnd() * 6.283, l = 5 + rnd() * 9, c = cols[(rnd() * cols.length) | 0];
      wrapDraw(S, x, y, 14, (ox, oy) => {
        ctx.strokeStyle = rgb(c[0], c[1], c[2], 0.75); ctx.lineWidth = 1 + rnd() * 1.2;
        ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 + 2, y + oy + Math.sin(a) * l * 0.5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); ctx.stroke();
      });
    }
  }),
  forest: () => bakeTile((u, v) => {
    const n1 = tfbm(u, v, 6, 4, 13), n2 = tfbm(u, v, 20, 2, 15), moss = smoothstep(0.62, 0.78, tfbm(u, v, 4, 3, 17));
    const t = clamp(n1 * 1.3, 0, 1), k = 0.8 + 0.4 * n2;
    let r = lerp(56, 94, t), g = lerp(40, 68, t), b = lerp(26, 40, t);
    r = lerp(r, 52, moss * 0.7); g = lerp(g, 82, moss * 0.7); b = lerp(b, 32, moss * 0.6);
    return [r * k, g * k, b * k];
  }, (ctx, S) => {
    const rnd = mulberry32(7);
    const nd = [[150, 100, 52], [120, 78, 40], [90, 60, 32], [170, 120, 62], [70, 48, 28]];
    for (let i = 0; i < 9000; i++) { // needles
      const x = rnd() * S, y = rnd() * S, a = rnd() * 6.283, l = 8 + rnd() * 8, c = nd[(rnd() * nd.length) | 0];
      wrapDraw(S, x, y, 18, (ox, oy) => { ctx.strokeStyle = rgb(c[0], c[1], c[2], 0.85); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); ctx.stroke(); });
    }
    const lc = [[150, 92, 40], [120, 80, 36], [170, 130, 50], [100, 62, 34]];
    for (let i = 0; i < 380; i++) { // leaves
      const x = rnd() * S, y = rnd() * S, a = rnd() * 6.283, l = 10 + rnd() * 10, c = lc[(rnd() * lc.length) | 0];
      wrapDraw(S, x, y, 24, (ox, oy) => { ctx.save(); ctx.translate(x + ox, y + oy); ctx.rotate(a); ctx.fillStyle = rgb(c[0], c[1], c[2], 0.9); ctx.beginPath(); ctx.ellipse(0, 0, l, l * 0.45, 0, 0, 6.283); ctx.fill(); ctx.strokeStyle = rgb(60, 40, 22, 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(l, 0); ctx.stroke(); ctx.restore(); });
    }
    for (let i = 0; i < 90; i++) { // twigs
      const x = rnd() * S, y = rnd() * S, a = rnd() * 6.283, l = 30 + rnd() * 50;
      wrapDraw(S, x, y, 80, (ox, oy) => { ctx.strokeStyle = rgb(60, 44, 30, 0.9); ctx.lineWidth = 1.5 + rnd(); ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); ctx.stroke(); });
    }
  }),
  rock: () => bakeTile((u, v) => {
    const warp = tfbm(u, v, 3, 3, 21) * 0.14;
    const vv = v + warp + tfbm(u, v, 12, 3, 22) * 0.03;
    const band = Math.sin(vv * 6.283 * 8) * 0.5 + 0.5, band2 = Math.sin(vv * 6.283 * 21 + 2) * 0.5 + 0.5;
    const n = tfbm(u, v, 10, 4, 23), vor = tvoronoi(u + warp, v, 5, 24), edge = clamp((vor[1] - vor[0]) * 5, 0, 1);
    let t = band * 0.5 + band2 * 0.15 + n * 0.55;
    let r = lerp(86, 142, t) , g = lerp(80, 130, t), b = lerp(72, 118, t);
    const warm = smoothstep(0.5, 0.8, tfbm(u, v, 3, 3, 25)); r = lerp(r, r * 1.12, warm); b = lerp(b, b * 0.88, warm);
    const crack = 0.45 + 0.55 * smoothstep(0.0, 0.5, edge);
    const lich = smoothstep(0.72, 0.8, tfbm(u, v, 30, 2, 26));
    r = lerp(r * crack, 150, lich * 0.4); g = lerp(g * crack, 160, lich * 0.4); b = lerp(b * crack, 100, lich * 0.3);
    return [r, g, b];
  }),
  sand: () => bakeTile((u, v) => {
    const n = tfbm(u, v, 8, 4, 31), fine = tnoise(u, v, 128, 32), rip = Math.sin((u * 14 + tfbm(u, v, 4, 3, 33) * 2.5) * 6.283) * 0.5 + 0.5;
    const t = n * 0.5 + fine * 0.35 + rip * 0.12;
    const vor = tvoronoi(u, v, 26, 34), peb = smoothstep(0.17, 0.12, vor[0]) * smoothstep(0.78, 0.9, tnoise(u, v, 13, 35));
    let r = lerp(176, 218, t), g = lerp(154, 196, t), b = lerp(108, 150, t);
    r = lerp(r, 120, peb * 0.6); g = lerp(g, 112, peb * 0.6); b = lerp(b, 100, peb * 0.6);
    return [r, g, b];
  }),
  snow: () => bakeTile((u, v) => {
    const n = tfbm(u, v, 6, 4, 41), fine = tnoise(u, v, 200, 42);
    const t = n * 0.8 + fine * 0.25;
    return [lerp(206, 246, t), lerp(220, 248, t), lerp(238, 252, t)];
  }),
  dirt: () => bakeTile((u, v) => {
    const n = tfbm(u, v, 7, 4, 51), n2 = tfbm(u, v, 30, 2, 52);
    const vor = tvoronoi(u, v, 20, 53), peb = smoothstep(0.26, 0.15, vor[0]) * smoothstep(0.35, 0.65, tnoise(u, v, 9, 54));
    const t = clamp(n * 1.2, 0, 1) * (0.8 + 0.4 * n2);
    let r = lerp(78, 122, t), g = lerp(58, 92, t), b = lerp(40, 66, t);
    r = lerp(r, 132, peb * 0.7); g = lerp(g, 124, peb * 0.7); b = lerp(b, 112, peb * 0.7);
    return [r, g, b];
  }),
};
const NSTR = { grass: 2.6, forest: 3.4, rock: 3.4, sand: 2.2, snow: 1.2, dirt: 4.2 };
const LAYER_ORDER = ['grass', 'forest', 'rock', 'sand', 'snow', 'dirt'];

// a picture from custom/land.js drawn into one 512 x 512 layer (tiled `repeat` times): { rgba, H, nrm|null }, or null = keep the procedural layer
async function customLayer(name) {
  const cfg = LAND[name]; if (!cfg || !cfg.file) return null;
  const sid = 'land.' + name;
  const draw = async (file, tint) => {
    const im = await loadImage(textureUrl(file));
    const rep = Math.max(1, Math.min(8, Math.round(cfg.repeat || 1))), cell = TS / rep, c = mk(TS, TS), ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    for (let y = 0; y < rep; y++) for (let x = 0; x < rep; x++) ctx.drawImage(im, x * cell, y * cell, cell, cell);
    const d = ctx.getImageData(0, 0, TS, TS);
    if (tint != null) { const r = ((tint >> 16) & 255) / 255, g = ((tint >> 8) & 255) / 255, b = (tint & 255) / 255; for (let i = 0; i < TS * TS; i++) { d.data[i * 4] *= r; d.data[i * 4 + 1] *= g; d.data[i * 4 + 2] *= b; d.data[i * 4 + 3] = 255; } }
    return d.data;
  };
  try {
    setStatus(sid, { state: 'loading', file: cfg.file });
    const rgba = await draw(cfg.file, cfg.tint);
    const H = new Float32Array(TS * TS); for (let i = 0; i < TS * TS; i++) H[i] = lum(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    let nrm = null;
    if (cfg.normal) { try { nrm = await draw(cfg.normal, null); } catch (e) { console.warn(`[custom model] ${sid}: normal map ${cfg.normal}: ${e.message} - bumps are made from the picture instead`); } }
    setStatus(sid, { state: 'using', file: cfg.file, note: nrm ? 'with normal map' : undefined });
    return { rgba, H, nrm };
  } catch (e) { setStatus(sid, { state: 'fallback', file: cfg.file, reason: (e && e.message) || String(e) }); return null; }
}

export async function makeTerrainArrays(progress = () => { }) {
  const n = LAYER_ORDER.length;
  const alb = new Uint8Array(TS * TS * 4 * n), nrm = new Uint8Array(TS * TS * 4 * n);
  for (let i = 0; i < n; i++) {
    const name = LAYER_ORDER[i];
    const cu = await customLayer(name);
    const { rgba, H } = cu || L0[name]();
    alb.set(rgba, i * TS * TS * 4);
    nrm.set(cu && cu.nrm ? cu.nrm : normalsFromHeight(H, TS, TS, NSTR[name] * 5 * (cu && cu.bump != null ? cu.bump : (cu ? (LAND[name].bump == null ? 1 : LAND[name].bump) : 1))), i * TS * TS * 4);
    progress(i / n, 'Weathering the ground');
    await yieldUI();
  }
  const A = new THREE.DataArrayTexture(alb, TS, TS, n);
  const N = new THREE.DataArrayTexture(nrm, TS, TS, n);
  for (const [t, srgb] of [[A, true], [N, false]]) {
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = TEX.aniso; t.needsUpdate = true;
  }
  return { albedo: A, normal: N };
}

export function makeMacroTexture() {
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, o = (y * S + x) * 4;
    d[o] = tfbm(u, v, 4, 4, 61) * 255; d[o + 1] = tfbm(u, v, 9, 3, 62) * 255; d[o + 2] = tfbm(u, v, 17, 3, 63) * 255; d[o + 3] = tfbm(u, v, 3, 4, 64) * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export function makeWaterNormals() {
  const S = 256, H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const w = tfbm(u, v, 3, 3, 71) * 0.15;
    let h = 0, a = 0.5, p = 4;
    for (let o = 0; o < 5; o++) { const n = tnoise(u + w, v - w, p, 72 + o); h += a * (1 - Math.abs(n * 2 - 1)); a *= 0.55; p *= 2; }
    H[y * S + x] = h;
  }
  const t = dataTexFromRGBA(normalsFromHeight(H, S, S, 22), S, S, false);
  return t;
}

// ------------------------------------------------------------ bark
function barkTex(kind) {
  const W = 256, H = 512, c = mk(W, H), ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H), d = img.data, hf = new Float32Array(W * H);
  const P = {
    spruce: { a: [64, 52, 44], b: [112, 94, 80], fu: 7, fv: 3, rid: 0.9 },
    pine: { a: [84, 58, 44], b: [150, 98, 66], fu: 6, fv: 3, rid: 1.0 },
    oak: { a: [58, 50, 44], b: [112, 98, 84], fu: 8, fv: 4, rid: 1.2 },
    birch: { a: [214, 210, 200], b: [242, 238, 228], fu: 3, fv: 8, rid: 0.0 },
  }[kind];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, o = (y * W + x) * 4;
    let n = tfbmXY(u, v, P.fu, P.fv, 4, 91), r2 = tfbmXY(u, v, P.fu * 2, P.fv, 3, 92);
    let ridge = 1 - Math.abs(r2 * 2 - 1);
    let t = clamp(n * 0.55 + ridge * 0.5 * P.rid + (kind === 'birch' ? 0.3 : 0), 0, 1);
    let col = [lerp(P.a[0], P.b[0], t), lerp(P.a[1], P.b[1], t), lerp(P.a[2], P.b[2], t)];
    let h = t;
    if (kind === 'birch') { // dark horizontal lenticels / patches
      const m = tfbmXY(u, v, 3, 22, 3, 93), m2 = tfbmXY(u, v, 6, 40, 2, 94);
      const dark = smoothstep(0.62, 0.7, m) * (0.4 + 0.6 * smoothstep(0.45, 0.65, m2));
      const grey = smoothstep(0.55, 0.8, tfbmXY(u, v, 2, 3, 3, 95)) * 0.3;
      for (let k = 0; k < 3; k++) col[k] = lerp(col[k], [30, 28, 26][k], dark * 0.92);
      for (let k = 0; k < 3; k++) col[k] = lerp(col[k], [160, 156, 148][k], grey);
      h = t * 0.4 - dark * 0.3;
    }
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; hf[y * W + x] = h;
  }
  ctx.putImageData(img, 0, 0);
  return { albedo: canvasTex(c, true), normal: dataTexFromRGBA(normalsFromHeight(hf, W, H, kind === 'birch' ? 3 : 9), W, H, false) };
}
export function makeBarks() { return { spruce: barkTex('spruce'), pine: barkTex('pine'), oak: barkTex('oak'), birch: barkTex('birch') }; }

// ------------------------------------------------------------ foliage cards
function fixFringe(c, col) {
  const ctx = c.getContext('2d'), id = ctx.getImageData(0, 0, c.width, c.height), d = id.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 24) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; }
  ctx.putImageData(id, 0, 0);
}
function leaf(ctx, x, y, a, len, wid, fill, vein) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(len * 0.25, -wid, len * 0.75, -wid * 0.8, len, 0); ctx.bezierCurveTo(len * 0.75, wid * 0.8, len * 0.25, wid, 0, 0);
  ctx.fillStyle = fill; ctx.fill();
  if (vein) { ctx.strokeStyle = vein; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.92, 0); ctx.stroke(); }
  ctx.restore();
}

export function makeFoliage() {
  const out = {};
  // spruce frond: stem along +x
  {
    const W = 512, H = 256, c = mk(W, H), ctx = c.getContext('2d'), rnd = mulberry32(101);
    ctx.lineCap = 'round';
    const stemY = (t) => H / 2 + Math.sin(t * 3) * 6;
    ctx.strokeStyle = rgb(70, 48, 30); ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(4, stemY(0)); for (let t = 0; t <= 1; t += 0.02) ctx.lineTo(8 + t * 494, stemY(t)); ctx.stroke();
    for (let pass = 0; pass < 2; pass++)
      for (let t = 0.03; t < 1; t += 0.0052) {
        const x0 = 8 + t * 494, y0 = stemY(t);
        const prof = Math.sin(Math.PI * Math.pow(t, 0.55)) * (1 - 0.35 * t);
        for (const side of [-1, 1]) {
          const L2 = (14 + 104 * prof) * (0.75 + rnd() * 0.5), ang = side * (0.95 + rnd() * 0.25 - t * 0.2);
          const x1 = x0 + Math.sin(Math.abs(ang)) * L2 * 0.45, y1 = y0 + side * Math.cos(Math.abs(ang) * 0.4) * L2 * 0.98;
          const dk = pass === 0 ? 0.7 : 1, g = [lerp(34, 64, rnd()) * dk, lerp(78, 118, rnd()) * dk, lerp(34, 58, rnd()) * dk];
          const tip = smoothstep(0.7, 1, 1) * 0;
          ctx.strokeStyle = rgb(60, 42, 28, 0.9); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          const nn = 12;
          for (let k = 1; k <= nn; k++) {
            const f = k / nn, bx = lerp(x0, x1, f), by = lerp(y0, y1, f);
            for (const s2 of [-1, 1]) {
              const na = Math.atan2(y1 - y0, x1 - x0) + s2 * (0.85 + rnd() * 0.3), nl = (12 + 9 * (1 - f * 0.4)) * (0.8 + rnd() * 0.4);
              const lit = t > 0.84 || f > 0.75 ? 0.6 : 0;
              ctx.strokeStyle = rgb(lerp(g[0], 122, lit), lerp(g[1], 166, lit), lerp(g[2], 62, lit), 0.95);
              ctx.lineWidth = 1.9; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(na) * nl, by + Math.sin(na) * nl); ctx.stroke();
            }
          }
        }
      }
    fixFringe(c, [40, 72, 38]); out.spruce = canvasTex(c, true, false); out.spruce.wrapS = out.spruce.wrapT = THREE.ClampToEdgeWrapping;
  }
  // pine tuft (radial needle bundles)
  {
    const S = 256, c = mk(S, S), ctx = c.getContext('2d'), rnd = mulberry32(102);
    ctx.lineCap = 'round';
    for (let i = 0; i < 110; i++) { // twigs
      const a = rnd() * 6.283, l = 20 + rnd() * 60; ctx.strokeStyle = rgb(92, 62, 40, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(S / 2, S / 2); ctx.lineTo(S / 2 + Math.cos(a) * l, S / 2 + Math.sin(a) * l); ctx.stroke();
    }
    for (let i = 0; i < 1100; i++) {
      const a = rnd() * 6.283, r0 = rnd() * 80, x = S / 2 + Math.cos(a) * r0, y = S / 2 + Math.sin(a) * r0, na = a + (rnd() - 0.5) * 1.6, l = 22 + rnd() * 34;
      const g = [lerp(42, 90, rnd()), lerp(78, 128, rnd()), lerp(40, 62, rnd())];
      ctx.strokeStyle = rgb(g[0], g[1], g[2], 0.95); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(na) * l * 0.5 + 3, y + Math.sin(na) * l * 0.5, x + Math.cos(na) * l, y + Math.sin(na) * l); ctx.stroke();
    }
    fixFringe(c, [60, 98, 48]); out.pine = canvasTex(c, true, false); out.pine.wrapS = out.pine.wrapT = THREE.ClampToEdgeWrapping;
  }
  const cluster = (seed, n, pal, lenR, widR, vein, S = 256, spread = 100, twig = [96, 74, 50]) => {
    const c = mk(S, S), ctx = c.getContext('2d'), rnd = mulberry32(seed);
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) { // twigs
      const a = rnd() * 6.283, l = 30 + rnd() * spread; ctx.strokeStyle = rgb(twig[0], twig[1], twig[2], 0.95); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(S / 2, S / 2); ctx.lineTo(S / 2 + Math.cos(a) * l, S / 2 + Math.sin(a) * l); ctx.stroke();
    }
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * spread * (0.9 + 0.25 * rnd());
      pts.push([S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r * 0.92, rnd() * 6.283, rnd()]);
    }
    pts.sort((p, q) => p[3] - q[3]);
    for (const [x, y, a, k] of pts) {
      const c0 = pal[(rnd() * pal.length) | 0], sh = 0.72 + 0.4 * k;
      leaf(ctx, x, y, a, lerp(lenR[0], lenR[1], rnd()), lerp(widR[0], widR[1], rnd()), rgb(c0[0] * sh, c0[1] * sh, c0[2] * sh), vein);
    }
    fixFringe(c, pal[0]);
    const t = canvasTex(c, true, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  };
  out.oak = cluster(103, 130, [[62, 104, 34], [78, 120, 40], [50, 90, 30], [92, 130, 46]], [30, 46], [12, 19], 'rgba(40,70,22,0.7)', 256, 104);
  out.birch = cluster(104, 90, [[104, 150, 52], [128, 168, 62], [90, 138, 46], [150, 184, 72]], [22, 32], [10, 15], 'rgba(60,90,30,0.5)', 256, 100, [188, 184, 170]);
  out.bush = cluster(105, 110, [[52, 96, 40], [66, 112, 44], [44, 84, 34], [88, 124, 50]], [22, 34], [11, 16], 'rgba(30,60,22,0.6)', 256, 98);
  // fern frond (stem along +y from bottom)
  {
    const W = 256, H = 512, c = mk(W, H), ctx = c.getContext('2d'), rnd = mulberry32(106);
    ctx.lineCap = 'round';
    const sx = (t) => W / 2 + Math.sin(t * 2.2) * 10;
    ctx.strokeStyle = rgb(60, 92, 36); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx(0), H - 4); for (let t = 0; t <= 1; t += 0.02) ctx.lineTo(sx(t), H - 6 - t * (H - 20)); ctx.stroke();
    for (let t = 0.04; t < 1; t += 0.03) {
      const y = H - 6 - t * (H - 20), x = sx(t), L = (14 + 108 * Math.sin(Math.PI * Math.pow(t, 0.7))) * (1 - 0.1 * t);
      for (const s of [-1, 1]) {
        const x1 = x + s * L, y1 = y - L * 0.38;
        const g = [lerp(38, 74, rnd()), lerp(92, 140, rnd()), lerp(30, 54, rnd())];
        ctx.strokeStyle = rgb(g[0] * 0.8, g[1] * 0.8, g[2] * 0.8, 0.95); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x1, y1); ctx.stroke();
        for (let k = 1; k < 8; k++) {
          const f = k / 8, bx = lerp(x, x1, f), by = lerp(y, y1, f), ll = L * 0.3 * (1 - f * 0.75);
          for (const s2 of [-1, 1]) { ctx.fillStyle = rgb(g[0], g[1], g[2], 0.96); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + s * ll * 0.5, by - ll * s2 * 0.2 - 6 * (1 - f)); ctx.lineTo(bx + s * ll * 0.15, by + s2 * ll * 0.75); ctx.closePath(); ctx.fill(); }
        }
      }
    }
    fixFringe(c, [50, 110, 40]); out.fern = canvasTex(c, true, false); out.fern.wrapS = out.fern.wrapT = THREE.ClampToEdgeWrapping;
  }
  return out;
}

// ------------------------------------------------------------ man-made surfaces
function surface(S, fn, strength, strokes) {
  const c = mk(S, S), ctx = c.getContext('2d'), img = ctx.createImageData(S, S), d = img.data, H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4, r = fn(x / S, y / S);
    d[o] = r[0]; d[o + 1] = r[1]; d[o + 2] = r[2]; d[o + 3] = 255; H[y * S + x] = r[3];
  }
  ctx.putImageData(img, 0, 0);
  if (strokes) strokes(ctx, S);
  return { albedo: canvasTex(c, true), normal: dataTexFromRGBA(normalsFromHeight(H, S, S, strength), S, S, false) };
}
export function makeBuildingTex() {
  const planks = surface(256, (u, v) => {
    const n = 8, pu = u * n, id = Math.floor(pu), fu = pu - id;
    const gap = smoothstep(0.0, 0.03, fu) * smoothstep(1.0, 0.97, fu);
    const rnd = (Math.sin(id * 91.7) * 43758.5453) % 1, k = 0.78 + 0.35 * Math.abs(rnd);
    const grain = tfbmXY(u * 1, v, 24, 3, 3, 110 + id);
    const g = 0.6 + 0.5 * grain;
    return [(126 * k) * g * (0.35 + 0.65 * gap), (88 * k) * g * (0.35 + 0.65 * gap), (56 * k) * g * (0.35 + 0.65 * gap), gap * (0.6 + 0.4 * grain)];
  }, 6);
  const shingles = surface(256, (u, v) => {
    const rows = 8, rv = v * rows, ri = Math.floor(rv), fv = rv - ri, off = (ri % 2) * 0.5, cu = (u * 6 + off) % 1;
    const col = Math.floor(u * 6 + off), r = Math.abs(Math.sin(ri * 12.9 + col * 78.2) * 43758.5453) % 1;
    const edge = smoothstep(0.0, 0.05, cu) * smoothstep(1.0, 0.95, cu), shade = smoothstep(0, 0.35, fv);
    const n = tfbmXY(u, v, 30, 30, 2, 120);
    const k = (0.65 + 0.5 * r) * (0.55 + 0.45 * edge * shade) * (0.8 + 0.4 * n);
    return [88 * k, 70 * k, 56 * k, edge * (0.3 + 0.7 * fv)];
  }, 5);
  const stone = surface(256, (u, v) => {
    const vo = tvoronoi(u, v, 6, 130), e = clamp((vo[1] - vo[0]) * 7, 0, 1), n = tfbm(u, v, 16, 3, 131);
    const id = Math.floor((vo[0] * 997) % 7), t = 0.7 + 0.5 * n;
    const m = smoothstep(0.0, 0.5, e);
    const base = [118 + id * 3, 112 + id * 2, 102 + id * 2];
    return [base[0] * t * (0.4 + 0.6 * m), base[1] * t * (0.4 + 0.6 * m), base[2] * t * (0.4 + 0.6 * m), m * (0.5 + 0.5 * n)];
  }, 8);
  // old cast concrete: blotched, rain-streaked, with hairline cracks (the barracks and the other army ruins)
  const concrete = surface(256, (u, v) => {
    const n = tfbm(u, v, 5, 4, 140), f = tfbm(u, v, 48, 2, 141);
    const sk = tfbmXY(u, v, 22, 1, 3, 142), streak = smoothstep(0.56, 0.78, sk) * (0.55 + 0.45 * tfbmXY(u, v, 4, 3, 2, 144));
    const vo = tvoronoi(u, v, 3, 143), crack = (1 - smoothstep(0.0, 0.03, vo[1] - vo[0])) * smoothstep(0.42, 0.6, tfbm(u, v, 3, 2, 145));
    const k = (0.72 + 0.36 * n + 0.1 * f) * (1 - 0.3 * streak) * (1 - 0.5 * crack);
    return [150 * k, 148 * k, 138 * k, 0.55 + 0.25 * f - 0.5 * crack];
  }, 3);
  return { planks, shingles, stone, concrete };
}
