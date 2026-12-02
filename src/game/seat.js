// One airliner economy seat, used everywhere a seat appears: the cabin in the opening scenes, the cabin after the crash, and the
// wreck on the island. Contoured back with side bolsters, checked blue cloth, white headrest cover, grey armrests, tray table and
// pocket on the hard back shell, belt, and the metal frame underneath. Seat faces +z, origin on the floor under the cushion.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries as mergeG } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const mergeGeometries = (a) => mergeG(a.map((g) => (g.index ? g.toNonIndexed() : g)));

const RECL = -0.15;
function cloth(base, a, b, worn) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.globalAlpha = 0.55 + ((x * 7 + y * 13) % 5) * 0.06; g.fillRect(x * 8, y * 8, 8, 8); }
  g.globalAlpha = 1; for (let i = 0; i < 128; i += 2) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(i, 0, 1, 128); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, i, 128, 1); }
  if (worn) for (let i = 0; i < 46; i++) { const r = 4 + Math.random() * 20, x = Math.random() * 128, y = Math.random() * 128, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${i % 3 ? '20,16,12' : '70,60,48'},0.55)`); gr.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const rb = (w, h, d, r, x = 0, y = 0, z = 0, seg = 3) => { const g = new RoundedBoxGeometry(w, h, d, seg, r); g.translate(x, y, z); return g; };
const bx = (w, h, d, x = 0, y = 0, z = 0, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
const recline = (g) => { g.rotateX(RECL); g.translate(0, 0.9, -0.2); return g; };       // local back -> its place on the seat

function parts() {
  // ---- the back: taller than wide, narrower at the head, the cloth face dished between two side bolsters, a lumbar swell
  const back = new RoundedBoxGeometry(0.45, 0.76, 0.12, 6, 0.055), p = back.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const u = x / 0.225, v = y / 0.38;
    const top = Math.max(0, (v - 0.35) / 0.65); x *= 1 - 0.16 * top * top;                       // shoulders taper to the headrest
    if (v < -0.6) x *= 1 - 0.08 * (-(v + 0.6) / 0.4);                                            // and in a little at the hinge
    if (z > 0) { z += 0.04 * u * u * (1 - 0.5 * top) + 0.016 * Math.exp(-((v + 0.35) ** 2) / 0.05) + 0.022 * Math.exp(-((v - 0.72) ** 2) / 0.03) * (0.4 + 0.6 * u * u); const seam = Math.abs(Math.abs(u) - 0.42); if (seam < 0.07 && v < 0.45) z -= 0.012 * (1 - seam / 0.07); }
    p.setXYZ(i, x, y, z);
  }
  back.computeVertexNormals(); recline(back);
  // ---- the cushion: thick, front edge rolled over, raised a little at the sides
  const cush = new RoundedBoxGeometry(0.46, 0.14, 0.47, 5, 0.06), q = cush.attributes.position;
  for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); const u = x / 0.23, w = z / 0.235; if (y > 0) y += 0.018 * u * u - 0.012 * Math.exp(-(w * w) / 0.3) + (w > 0.5 ? -0.03 * ((w - 0.5) / 0.5) ** 2 : 0); if (w < -0.7 && y > 0) y += 0.012; q.setXYZ(i, x, y, z); }
  cush.computeVertexNormals(); cush.rotateX(-0.06); cush.translate(0, 0.44, 0.04);
  const fabric = mergeGeometries([back, cush]);
  // ---- white headrest cover over the top of the back
  const cov = new RoundedBoxGeometry(0.3, 0.19, 0.135, 4, 0.05), cp = cov.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i); if (z > 0) cp.setZ(i, z + 0.022 * (x / 0.165) ** 2 + 0.014); }
  cov.computeVertexNormals(); cov.translate(0, 0.285, 0.004); recline(cov);
  // ---- hard grey plastics: back shell, armrests on their posts, side shrouds, the recline button
  const shell = recline(rb(0.4, 0.66, 0.03, 0.03, 0, -0.03, -0.058));
  const pl = [shell];
  for (const s of [-1, 1]) {
    const arm = new RoundedBoxGeometry(0.055, 0.05, 0.38, 3, 0.02), ap = arm.attributes.position; for (let i = 0; i < ap.count; i++) { const z = ap.getZ(i); if (z > 0.1) ap.setY(i, ap.getY(i) - 0.02 * ((z - 0.1) / 0.09) ** 2); } arm.computeVertexNormals(); arm.translate(s * 0.262, 0.655, 0.03); pl.push(arm);
    pl.push(bx(0.035, 0.2, 0.07, s * 0.262, 0.55, -0.13, -0.2), bx(0.03, 0.17, 0.42, s * 0.262, 0.41, 0.02), rb(0.036, 0.12, 0.1, 0.015, s * 0.262, 0.47, 0.2, 2));
  }
  const plastic = mergeGeometries(pl);
  // ---- tray table (stowed), its latch, and the seat pocket, on the back of the shell
  const tray = mergeGeometries([recline(rb(0.36, 0.22, 0.02, 0.008, 0, 0.1, -0.086, 2)), recline(bx(0.05, 0.022, 0.012, 0, 0.225, -0.098))]);
  const pocket = mergeGeometries([recline(rb(0.36, 0.17, 0.03, 0.012, 0, -0.2, -0.088, 2)), bx(0.035, 0.012, 0.44, -0.1, 0.515, 0.03), bx(0.035, 0.012, 0.44, 0.1, 0.515, 0.03)]);     // + the two belt straps on the cushion
  // ---- metal: buckle, legs, floor rails, the spar under the cushion
  const spar = new THREE.CylinderGeometry(0.02, 0.02, 0.56, 8); spar.rotateZ(Math.PI / 2); spar.translate(0, 0.34, -0.1); const spar2 = spar.clone(); spar2.translate(0, 0, 0.26);
  const metal = mergeGeometries([spar, spar2, bx(0.03, 0.34, 0.035, -0.2, 0.17, -0.12, 0.25), bx(0.03, 0.34, 0.035, 0.2, 0.17, -0.12, 0.25), bx(0.03, 0.33, 0.035, -0.2, 0.17, 0.14, -0.3), bx(0.03, 0.33, 0.035, 0.2, 0.17, 0.14, -0.3), bx(0.035, 0.022, 0.5, -0.2, 0.011, 0.02), bx(0.035, 0.022, 0.5, 0.2, 0.011, 0.02), bx(0.06, 0.018, 0.045, 0.02, 0.528, 0.02)]);
  return { fabric, cover: cov, plastic, tray, pocket, metal };
}

let GEO = null; const MATS = {};
function mats(worn) {
  const k = worn ? 'w' : 'n'; if (MATS[k]) return MATS[k];
  const S = (o) => new THREE.MeshStandardMaterial(o);
  return (MATS[k] = worn
    ? { fabric: S({ map: cloth('#1b2a4c', '#243a66', '#16223e', true), roughness: 1, color: 0xb9b2a6 }), cover: S({ color: 0x8f897c, roughness: 1 }), plastic: S({ color: 0x33353a, roughness: 0.8 }), tray: S({ color: 0x6f716f, roughness: 0.7 }), pocket: S({ color: 0x1c1d20, roughness: 0.95 }), metal: S({ color: 0x6b6e72, roughness: 0.55, metalness: 0.6 }) }
    : { fabric: S({ map: cloth('#22397a', '#2d4a96', '#1b2d63', false), roughness: 0.95 }), cover: S({ color: 0xeeeeea, roughness: 0.9 }), plastic: S({ color: 0x4b4f57, roughness: 0.55 }), tray: S({ color: 0xa9adb3, roughness: 0.5 }), pocket: S({ color: 0x24262b, roughness: 0.9 }), metal: S({ color: 0xb4b8be, roughness: 0.35, metalness: 0.8 }) });
}
/** Seats as instanced meshes. `list` = [{ x, y, z, ry, rx, rz }] (floor point and turn of each seat). */
export function makeSeats(list, { worn = false, shadows = false } = {}) {
  GEO = GEO || parts(); const m = mats(worn), grp = new THREE.Group(), d = new THREE.Object3D();
  for (const k of Object.keys(GEO)) {
    const im = new THREE.InstancedMesh(GEO[k], m[k], list.length); im.castShadow = im.receiveShadow = shadows; im.frustumCulled = false;
    list.forEach((s, i) => { d.position.set(s.x, s.y || 0, s.z); d.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0, 'YXZ'); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    grp.add(im);
  }
  return grp;
}
