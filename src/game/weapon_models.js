// First-person weapon models: seven guns built from rounded boxes, lathe-turned barrels, wood-grain textures and real metal reflections,
// each with its own animated parts (slide, bolt, pump, cylinder, drum, magazine) and a pair of gloved hands that follow the gun.
// Muzzle points toward -z, +y is up. userData on every gun:
//   muzzle / eject : local positions        parts : named sub-groups the animation code moves
//   hip / ads      : holder position hip-fire and aimed (camera space, already scaled)        sc : holder scale
//   sight          : height of the sight line above the gun origin
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const V3 = THREE.Vector3;

function woodTexture(base = [112, 70, 38], dark = [58, 34, 16]) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, 128, 256);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { const x = r() * 128, w = 0.6 + r() * 2.4, a = 0.05 + r() * 0.22; g.strokeStyle = `rgba(${dark},${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 256; y += 32) g.lineTo(x + Math.sin(y * 0.03 + i) * 2.2 + (r() - 0.5) * 1.2, y); g.stroke(); }
  for (let i = 0; i < 4; i++) { const x = 20 + r() * 90, y = 20 + r() * 220; g.fillStyle = `rgba(${dark},0.28)`; g.beginPath(); g.ellipse(x, y, 4 + r() * 3, 9 + r() * 6, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function gripTexture() {   // fine stipple for polymer grips
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#222426'; g.fillRect(0, 0, 64, 64); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 380; i++) { const v = 20 + r() * 40 | 0; g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(r() * 64, r() * 64, 1.6, 1.6); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeGunMaterials() {
  const wt = woodTexture(), wt2 = woodTexture([84, 58, 34], [40, 24, 12]);
  return {
    steel: new THREE.MeshStandardMaterial({ color: 0x8b9096, metalness: 0.95, roughness: 0.26 }),
    blued: new THREE.MeshStandardMaterial({ color: 0x2a2d32, metalness: 0.9, roughness: 0.34 }),
    black: new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.55, roughness: 0.5 }),
    poly: Object.assign(new THREE.MeshStandardMaterial({ color: 0xffffff, map: gripTexture(), metalness: 0.1, roughness: 0.75 }), { userData: { pc: 0x2b2d30 } }),
    tan: new THREE.MeshStandardMaterial({ color: 0x8a7a5c, metalness: 0.15, roughness: 0.72 }),
    wood: Object.assign(new THREE.MeshStandardMaterial({ color: 0xffffff, map: wt, metalness: 0.0, roughness: 0.5 }), { userData: { pc: 0x7a4a2a } }),
    wood2: Object.assign(new THREE.MeshStandardMaterial({ color: 0xffffff, map: wt2, metalness: 0.0, roughness: 0.55 }), { userData: { pc: 0x5a3a20 } }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.95, roughness: 0.28 }),
    shell: new THREE.MeshStandardMaterial({ color: 0xb3261e, metalness: 0.1, roughness: 0.5 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x4aa8c8, metalness: 0.2, roughness: 0.05, emissive: 0x0a3a4a, emissiveIntensity: 0.6, transparent: true, opacity: 0.55 }),
    dot: new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
    olive: new THREE.MeshStandardMaterial({ color: 0x4d5a3c, metalness: 0, roughness: 0.92 }),
    glove: new THREE.MeshStandardMaterial({ color: 0x1b1c1a, metalness: 0, roughness: 0.85 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xd2a183, metalness: 0, roughness: 0.62 }),      // bare hands and forearms, the same arms that shove
    finger: new THREE.MeshStandardMaterial({ color: 0x242622, metalness: 0, roughness: 0.9 }),
  };
}

const rb = (w, h, d, r, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
};
const bx = (w, h, d, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
/** cylinder along z (barrel-like) */
const cz = (r0, r1, len, mat, x, y, z, parent, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); parent.add(m); return m; };
/** cylinder along x */
const cx = (r, len, mat, x, y, z, parent, seg = 14) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat); m.rotation.z = Math.PI / 2; m.position.set(x, y, z); parent.add(m); return m; };
const cyl = (r, len, mat, x, y, z, parent, seg = 14) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat); m.position.set(x, y, z); parent.add(m); return m; };
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

/** gloved hand with a sleeved forearm running back toward the camera. side: +1 right, -1 left */
function hand(M, parent, x, y, z, side, o = {}) {
  const g = grp(parent, x, y, z); g.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); g.userData.isHand = true;
  rb(0.064, 0.034, 0.092, 0.016, M.skin, 0, 0, 0, g);                                  // palm
  for (let i = 0; i < 4; i++) { const f = rb(0.014, 0.014, o.curl ? 0.05 : 0.06, 0.006, M.skin, -0.024 + i * 0.016, -0.004, -0.07 - (i === 1 || i === 2 ? 0.006 : 0), g); f.rotation.x = o.curl ? 0.55 : 0.25; }
  rb(0.016, 0.016, 0.05, 0.007, M.skin, side * 0.04, 0.004, -0.03, g, 0, side * 0.5, 0);   // thumb
  rb(0.052, 0.034, 0.034, 0.014, M.skin, 0, 0.001, 0.058, g);                              // cuff
  const dir = new V3(side * (o.out == null ? 0.3 : o.out), -(o.down == null ? 0.5 : o.down), 0.9).normalize();
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.029, 0.46, 14), M.skin); arm.position.copy(dir.clone().multiplyScalar(0.27)).add(new V3(0, 0, 0.06));
  arm.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir); g.add(arm); return g;
}

export function viewmodels() {
  const M = makeGunMaterials(), out = {};
  const mkG = (name, sc) => { const g = new THREE.Group(); g.name = name; g.userData = { parts: {}, sc, eject: null }; return g; };

  // ---------------------------------------------------------------- pistol
  { const g = mkG('pistol', 1.25), P = g.userData.parts;
    const frame = grp(g); rb(0.03, 0.03, 0.2, 0.006, M.black, 0, 0.0, -0.04, frame); rb(0.028, 0.012, 0.045, 0.004, M.black, 0, -0.025, -0.1, frame);
    const gr = grp(frame, 0, -0.06, 0.055); gr.rotation.x = -0.2; rb(0.034, 0.105, 0.056, 0.012, M.poly, 0, 0, 0, gr); rb(0.03, 0.02, 0.05, 0.004, M.black, 0, -0.05, 0.002, gr);
    const mag = P.mag = grp(gr, 0, -0.06, 0); rb(0.028, 0.03, 0.05, 0.005, M.blued, 0, 0.0, 0, mag);
    bx(0.006, 0.026, 0.05, M.black, 0, -0.045, -0.036, frame); bx(0.006, 0.02, 0.012, M.black, 0, -0.027, -0.06, frame, 0.35);   // trigger guard + trigger
    bx(0.026, 0.004, 0.034, M.black, 0, -0.0, -0.06, frame);
    const slide = P.slide = grp(g, 0, 0.038, -0.045); rb(0.032, 0.036, 0.2, 0.006, M.blued, 0, 0, 0, slide); rb(0.034, 0.008, 0.2, 0.003, M.black, 0, 0.018, 0, slide);
    for (let i = 0; i < 6; i++) bx(0.034, 0.03, 0.003, M.black, 0, -0.002, 0.058 + i * 0.008, slide); bx(0.003, 0.012, 0.05, M.black, 0.0165, 0.004, -0.01, slide);
    bx(0.006, 0.01, 0.006, M.steel, 0, 0.022, -0.095, slide); bx(0.016, 0.01, 0.006, M.black, 0, 0.022, 0.095, slide); cz(0.0075, 0.0075, 0.03, M.steel, 0, -0.004, -0.115, slide, 10);
    g.userData.muzzle = new V3(0, 0.036, -0.15); g.userData.eject = new V3(0.02, 0.05, -0.02); g.userData.sight = 0.062;
    g.userData.hip = [0.15, -0.145, -0.36]; g.userData.ads = [0, -0.078, -0.3];
    g.userData.rhand = hand(M, g, 0.002, -0.028, 0.06, 1, { out: 0.55, down: 0.55, rz: 0 }); g.userData.lhand = hand(M, g, -0.036, -0.06, 0.02, -1, { out: 0.35, down: 0.3, ry: 0.5, curl: 1 });
    out.pistol = g; }

  // ---------------------------------------------------------------- revolver
  { const g = mkG('revolver', 1.2), P = g.userData.parts;
    rb(0.032, 0.062, 0.12, 0.01, M.steel, 0, 0.008, 0.03, g); rb(0.026, 0.026, 0.07, 0.005, M.steel, 0, 0.0, -0.05, g);
    cz(0.012, 0.012, 0.24, M.steel, 0, 0.012, -0.165, g, 18); cz(0.0145, 0.0145, 0.2, M.blued, 0, -0.006, -0.145, g, 14); cz(0.005, 0.005, 0.16, M.steel, 0, -0.018, -0.14, g, 8);
    bx(0.008, 0.016, 0.014, M.black, 0, 0.03, -0.275, g); bx(0.012, 0.012, 0.02, M.black, 0, 0.032, 0.0, g); bx(0.003, 0.012, 0.026, M.steel, 0, 0.04, 0.0, g);
    const cyl6 = P.cyl = grp(g, 0, 0.012, -0.012); cz(0.0285, 0.0285, 0.074, M.steel, 0, 0, 0, cyl6, 20);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; cz(0.0044, 0.0044, 0.075, M.black, Math.cos(a) * 0.017, Math.sin(a) * 0.017, 0, cyl6, 8); const fl = bx(0.011, 0.004, 0.056, M.black, Math.cos(a + 0.52) * 0.0275, Math.sin(a + 0.52) * 0.0275, 0, cyl6); fl.rotation.z = a + 0.52 - Math.PI / 2; }
    const ham = P.hammer = grp(g, 0, 0.04, 0.085); bx(0.01, 0.026, 0.012, M.blued, 0, 0.008, 0.002, ham, -0.5); bx(0.014, 0.008, 0.014, M.blued, 0, 0.022, 0.008, ham);
    bx(0.006, 0.02, 0.01, M.blued, 0, -0.03, 0.04, g, 0.3); bx(0.006, 0.03, 0.05, M.steel, 0, -0.038, 0.012, g);
    const gr = grp(g, 0, -0.06, 0.1); gr.rotation.x = -0.32; rb(0.036, 0.11, 0.065, 0.016, M.wood, 0, 0, 0, gr); bx(0.038, 0.008, 0.068, M.steel, 0, -0.056, 0, gr);
    g.userData.muzzle = new V3(0, 0.012, -0.29); g.userData.eject = new V3(0, 0.0, -0.01); g.userData.sight = 0.052;
    g.userData.hip = [0.15, -0.15, -0.34]; g.userData.ads = [0, -0.07, -0.29];
    g.userData.rhand = hand(M, g, 0.002, -0.03, 0.105, 1, { out: 0.5, down: 0.6 }); g.userData.lhand = hand(M, g, -0.038, -0.07, 0.07, -1, { out: 0.3, down: 0.3, ry: 0.5, curl: 1 });
    out.revolver = g; }

  // ---------------------------------------------------------------- SMG (compact, suppressed, red-dot)
  { const g = mkG('smg', 1.1), P = g.userData.parts;
    rb(0.042, 0.052, 0.27, 0.01, M.black, 0, 0, -0.01, g); rb(0.044, 0.014, 0.22, 0.005, M.blued, 0, 0.03, -0.01, g);
    for (let i = 0; i < 7; i++) bx(0.044, 0.003, 0.012, M.black, 0, 0.0385, -0.08 + i * 0.022, g);
    cz(0.022, 0.022, 0.17, M.black, 0, 0.004, -0.255, g, 18); for (let i = 0; i < 5; i++) cz(0.0235, 0.0235, 0.004, M.blued, 0, 0.004, -0.19 - i * 0.03, g, 18);
    cz(0.011, 0.011, 0.07, M.steel, 0, 0.004, -0.165, g, 10);
    const hg = grp(g, 0, -0.0, -0.16); rb(0.046, 0.05, 0.1, 0.014, M.poly, 0, -0.004, 0, hg); for (let i = 0; i < 4; i++) bx(0.048, 0.006, 0.01, M.black, 0, -0.004, -0.032 + i * 0.02, hg);
    const mag = P.mag = grp(g, 0, -0.06, -0.035); rb(0.028, 0.14, 0.05, 0.006, M.blued, 0, -0.05, 0.0, mag, 0.08); bx(0.026, 0.006, 0.048, M.black, 0, -0.123, 0.01, mag, 0.08);
    const gr = grp(g, 0, -0.07, 0.085); gr.rotation.x = -0.28; rb(0.034, 0.1, 0.05, 0.012, M.poly, 0, 0, 0, gr);
    bx(0.006, 0.026, 0.05, M.black, 0, -0.045, 0.012, g); bx(0.006, 0.02, 0.012, M.black, 0, -0.03, 0.035, g, 0.3);
    const bolt = P.bolt = grp(g, 0.024, 0.014, 0.02); bx(0.012, 0.012, 0.03, M.steel, 0.006, 0, 0, bolt); cx(0.007, 0.014, M.steel, 0.016, 0, 0.01, bolt, 8);
    // folding stock
    cz(0.0055, 0.0055, 0.24, M.black, 0.018, 0.012, 0.25, g, 8); cz(0.0055, 0.0055, 0.24, M.black, -0.018, 0.012, 0.25, g, 8); rb(0.05, 0.06, 0.03, 0.01, M.poly, 0, 0.0, 0.37, g);
    // red-dot sight
    rb(0.03, 0.012, 0.06, 0.004, M.black, 0, 0.048, 0.02, g); rb(0.028, 0.04, 0.012, 0.004, M.black, 0, 0.07, -0.01, g); rb(0.028, 0.012, 0.016, 0.004, M.black, 0, 0.092, 0.008, g);
    const gl = bx(0.024, 0.028, 0.002, M.glass, 0, 0.072, -0.0035, g); gl.rotation.x = 0.0; bx(0.005, 0.005, 0.002, M.dot, 0, 0.073, -0.0045, g);
    g.userData.muzzle = new V3(0, 0.004, -0.34); g.userData.eject = new V3(0.026, 0.02, 0.0); g.userData.sight = 0.073;
    g.userData.hip = [0.17, -0.17, -0.36]; g.userData.ads = [0, -0.083, -0.28];
    g.userData.rhand = hand(M, g, 0.002, -0.05, 0.095, 1, { out: 0.45, down: 0.55 }); g.userData.lhand = hand(M, g, -0.002, -0.036, -0.16, -1, { out: 0.35, down: 0.5, curl: 1, rz: 0.2 });
    out.smg = g; }

  // ---------------------------------------------------------------- assault rifle (polymer, rails, holo sight, curved magazine)
  { const g = mkG('rifle', 1.0), P = g.userData.parts;
    rb(0.046, 0.066, 0.3, 0.008, M.black, 0, 0.0, 0.0, g); rb(0.04, 0.018, 0.32, 0.004, M.blued, 0, 0.042, -0.03, g);
    for (let i = 0; i < 14; i++) bx(0.03, 0.005, 0.006, M.black, 0, 0.054, -0.17 + i * 0.022, g);
    const hg = grp(g, 0, 0.006, -0.3); rb(0.05, 0.056, 0.26, 0.016, M.tan, 0, 0, 0, hg); for (let i = 0; i < 5; i++) { bx(0.052, 0.014, 0.018, M.black, 0, 0.004, -0.09 + i * 0.045, hg); }
    cz(0.011, 0.011, 0.34, M.steel, 0, 0.014, -0.56, g, 12); cz(0.0165, 0.0165, 0.07, M.black, 0, 0.014, -0.7, g, 14); for (let i = 0; i < 3; i++) bx(0.036, 0.004, 0.012, M.steel, 0, 0.014, -0.675 - i * 0.02, g);
    bx(0.01, 0.04, 0.012, M.black, 0, 0.056, -0.5, g); cz(0.007, 0.007, 0.03, M.black, 0, 0.03, -0.52, g, 8);                         // gas block + front sight post
    const stock = grp(g, 0, -0.012, 0.28); rb(0.04, 0.074, 0.2, 0.014, M.poly, 0, -0.004, 0.06, stock, 0.1); rb(0.044, 0.09, 0.024, 0.008, M.black, 0, -0.012, 0.172, stock, 0.1);
    const mag = P.mag = grp(g, 0, -0.08, -0.03);
    { const a = rb(0.03, 0.09, 0.05, 0.008, M.blued, 0, -0.01, 0, mag, 0.12), b = rb(0.03, 0.09, 0.05, 0.008, M.blued, 0, -0.095, 0.03, mag, 0.38); bx(0.028, 0.006, 0.05, M.black, 0, -0.145, 0.045, mag, 0.38); a.castShadow = b.castShadow = false; }
    const gr = grp(g, 0, -0.09, 0.075); gr.rotation.x = -0.3; rb(0.034, 0.1, 0.05, 0.012, M.poly, 0, 0, 0, gr);
    bx(0.006, 0.03, 0.06, M.black, 0, -0.058, 0.0, g); bx(0.006, 0.022, 0.012, M.black, 0, -0.04, 0.025, g, 0.3);
    const ch = P.bolt = grp(g, 0.027, 0.02, 0.0); bx(0.014, 0.014, 0.034, M.steel, 0.006, 0, 0, ch); bx(0.012, 0.01, 0.01, M.black, 0.018, 0, 0.012, ch);
    // holographic sight
    rb(0.034, 0.012, 0.07, 0.004, M.black, 0, 0.072, 0.02, g); rb(0.036, 0.032, 0.012, 0.004, M.black, 0, 0.094, -0.01, g); rb(0.036, 0.032, 0.012, 0.004, M.black, 0, 0.094, 0.05, g); rb(0.036, 0.008, 0.07, 0.004, M.black, 0, 0.116, 0.02, g);
    bx(0.028, 0.026, 0.002, M.glass, 0, 0.094, 0.0, g); bx(0.004, 0.004, 0.002, M.dot, 0, 0.095, -0.0005, g);
    g.userData.muzzle = new V3(0, 0.014, -0.74); g.userData.eject = new V3(0.026, 0.02, 0.03); g.userData.sight = 0.095;
    g.userData.hip = [0.18, -0.19, -0.4]; g.userData.ads = [0, -0.108, -0.34];
    g.userData.rhand = hand(M, g, 0.002, -0.058, 0.09, 1, { out: 0.45, down: 0.55 }); g.userData.lhand = hand(M, g, -0.004, -0.024, -0.34, -1, { out: 0.3, down: 0.5, curl: 1, rz: 0.1 });
    out.rifle = g; }

  // ---------------------------------------------------------------- pump shotgun
  { const g = mkG('shotgun', 1.0), P = g.userData.parts;
    cz(0.0165, 0.0165, 0.56, M.blued, 0, 0.018, -0.34, g, 18); cz(0.0135, 0.0135, 0.4, M.blued, 0, -0.016, -0.27, g, 14); cz(0.019, 0.019, 0.008, M.steel, 0, -0.016, -0.46, g, 12);
    cz(0.0095, 0.0095, 0.01, M.black, 0, 0.018, -0.62, g, 10); bx(0.005, 0.014, 0.005, M.brass, 0, 0.042, -0.6, g);
    rb(0.046, 0.07, 0.2, 0.01, M.blued, 0, 0.0, 0.03, g); bx(0.002, 0.026, 0.07, M.black, 0.0235, 0.012, 0.05, g); bx(0.046, 0.004, 0.18, M.steel, 0, 0.037, 0.03, g);
    const pump = P.pump = grp(g, 0, -0.016, -0.28); rb(0.05, 0.05, 0.19, 0.02, M.wood, 0, -0.002, 0, pump); for (let i = 0; i < 6; i++) bx(0.052, 0.006, 0.006, M.black, 0, -0.002, -0.07 + i * 0.026, pump);
    const stock = grp(g, 0, -0.01, 0.2); rb(0.046, 0.075, 0.34, 0.016, M.wood, 0, -0.012, 0.1, stock, 0.1); rb(0.05, 0.1, 0.03, 0.01, M.black, 0, -0.03, 0.28, stock, 0.1);
    const gr = grp(g, 0, -0.07, 0.11); gr.rotation.x = -0.22; rb(0.036, 0.08, 0.05, 0.014, M.wood, 0, 0, 0, gr);
    bx(0.006, 0.026, 0.07, M.blued, 0, -0.05, 0.04, g); bx(0.006, 0.02, 0.012, M.black, 0, -0.04, 0.062, g, 0.3);
    const sh = P.shell = grp(g, 0, 0.0, 0.06); cx(0.009, 0.05, M.shell, 0, 0, 0, sh, 10); cx(0.0094, 0.012, M.brass, -0.03, 0, 0, sh, 10); sh.visible = false;
    g.userData.muzzle = new V3(0, 0.018, -0.63); g.userData.eject = new V3(0.024, 0.014, 0.05); g.userData.sight = 0.052;
    g.userData.hip = [0.18, -0.18, -0.38]; g.userData.ads = [0, -0.07, -0.34];
    g.userData.rhand = hand(M, g, 0.002, -0.05, 0.115, 1, { out: 0.45, down: 0.55 });
    g.userData.lhand = hand(M, pump, 0.0, -0.034, 0.0, -1, { out: 0.3, down: 0.4, curl: 1, rz: 0.1 });
    out.shotgun = g; }

  // ---------------------------------------------------------------- bolt-action sniper rifle with a scope
  { const g = mkG('sniper', 1.0), P = g.userData.parts;
    cz(0.0125, 0.0125, 0.62, M.blued, 0, 0.014, -0.58, g, 18);
    cz(0.0185, 0.0185, 0.07, M.black, 0, 0.014, -0.92, g, 14); bx(0.044, 0.018, 0.014, M.black, 0, 0.014, -0.94, g); bx(0.044, 0.018, 0.014, M.black, 0, 0.014, -0.905, g);
    rb(0.05, 0.07, 0.3, 0.012, M.blued, 0, 0.002, 0.0, g); bx(0.012, 0.004, 0.26, M.black, 0, 0.04, -0.01, g);
    const bolt = P.bolt = grp(g, 0.03, 0.02, 0.08); cx(0.008, 0.04, M.steel, 0.0, 0, 0, bolt, 10); cz(0.0045, 0.0045, 0.05, M.steel, 0.025, 0, 0.0, bolt, 8); cz(0.011, 0.011, 0.016, M.steel, 0.025, 0, 0.034, bolt, 12); bx(0.03, 0.01, 0.01, M.steel, 0.006, 0, -0.01, bolt);
    const stock = grp(g, 0, -0.02, 0.2); rb(0.052, 0.078, 0.46, 0.02, M.poly, 0, -0.002, 0.1, stock, 0.07); rb(0.044, 0.04, 0.2, 0.014, M.black, 0, 0.034, 0.18, stock, 0.07); rb(0.052, 0.11, 0.028, 0.01, M.black, 0, -0.012, 0.34, stock, 0.07);
    const fore = grp(g, 0, -0.016, -0.26); rb(0.054, 0.066, 0.26, 0.02, M.poly, 0, -0.004, 0, fore);
    const gr = grp(g, 0, -0.075, 0.09); gr.rotation.x = -0.35; rb(0.036, 0.1, 0.052, 0.014, M.poly, 0, 0, 0, gr);
    bx(0.006, 0.026, 0.06, M.black, 0, -0.058, 0.02, g); bx(0.006, 0.02, 0.012, M.black, 0, -0.04, 0.045, g, 0.3);
    const mag = P.mag = grp(g, 0, -0.07, -0.03); rb(0.03, 0.06, 0.085, 0.006, M.blued, 0, 0, 0, mag);
    // bipod, folded
    cz(0.004, 0.004, 0.14, M.black, 0.02, -0.04, -0.4, g, 6); cz(0.004, 0.004, 0.14, M.black, -0.02, -0.04, -0.4, g, 6);
    // scope
    const sc = grp(g, 0, 0.082, -0.02); cz(0.0225, 0.0225, 0.2, M.black, 0, 0, 0, sc, 22); cz(0.034, 0.028, 0.07, M.black, 0, 0, -0.13, sc, 22); cz(0.022, 0.03, 0.05, M.black, 0, 0, 0.12, sc, 22);
    const l1 = cz(0.03, 0.03, 0.004, M.glass, 0, 0, -0.166, sc, 22); const l2 = cz(0.019, 0.019, 0.004, M.glass, 0, 0, 0.146, sc, 18);
    cz(0.0235, 0.0235, 0.01, M.steel, 0, 0, -0.04, sc, 22); cz(0.0235, 0.0235, 0.01, M.steel, 0, 0, 0.06, sc, 22); cx(0.008, 0.02, M.black, 0.03, 0.005, -0.01, sc, 10); cyl(0.008, 0.02, M.black, 0, 0.033, -0.01, sc, 10);
    bx(0.014, 0.03, 0.012, M.black, 0, -0.03, -0.04, sc); bx(0.014, 0.03, 0.012, M.black, 0, -0.03, 0.06, sc);
    g.userData.muzzle = new V3(0, 0.014, -0.97); g.userData.eject = new V3(0.03, 0.03, 0.06); g.userData.sight = 0.082; g.userData.scope = true;
    g.userData.hip = [0.19, -0.2, -0.44]; g.userData.ads = [0, -0.095, -0.3];
    g.userData.rhand = hand(M, g, 0.002, -0.06, 0.1, 1, { out: 0.45, down: 0.55 }); g.userData.lhand = hand(M, g, -0.002, -0.036, -0.28, -1, { out: 0.3, down: 0.5, curl: 1, rz: 0.1 });
    out.sniper = g; }

  // ---------------------------------------------------------------- 40 mm revolving grenade launcher
  { const g = mkG('launcher', 1.0), P = g.userData.parts;
    rb(0.056, 0.08, 0.24, 0.014, M.black, 0, 0.0, 0.0, g); cz(0.022, 0.022, 0.24, M.blued, 0, 0.012, -0.32, g, 20); cz(0.0265, 0.0265, 0.012, M.steel, 0, 0.012, -0.44, g, 20); cz(0.015, 0.015, 0.012, M.black, 0, 0.012, -0.447, g, 14);
    const drum = P.drum = grp(g, 0, 0.0, -0.13); cz(0.062, 0.062, 0.14, M.blued, 0, 0, 0, drum, 24);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cz(0.0215, 0.0215, 0.142, M.black, Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0, drum, 14); cz(0.0225, 0.0225, 0.006, M.brass, Math.cos(a) * 0.04, Math.sin(a) * 0.04, -0.073, drum, 14); }
    cz(0.012, 0.012, 0.15, M.steel, 0, 0, 0, drum, 8); for (let i = 0; i < 12; i++) bx(0.012, 0.018, 0.14, M.steel, Math.cos(i / 12 * 6.283) * 0.064, Math.sin(i / 12 * 6.283) * 0.064, 0, drum).rotation.z = i / 12 * 6.283;
    bx(0.03, 0.05, 0.012, M.black, 0, 0.064, -0.14, g); bx(0.02, 0.006, 0.08, M.black, 0, 0.088, -0.13, g, 0.2);   // ladder sight
    rb(0.032, 0.012, 0.16, 0.004, M.black, 0, 0.052, 0.04, g); rb(0.052, 0.034, 0.012, 0.004, M.black, 0, 0.072, 0.02, g);   // carry rail
    const fg = grp(g, 0, -0.07, -0.22); rb(0.032, 0.11, 0.04, 0.012, M.poly, 0, -0.01, 0, fg); bx(0.01, 0.01, 0.1, M.black, 0, 0.052, 0.0, fg);
    const gr = grp(g, 0, -0.085, 0.07); gr.rotation.x = -0.28; rb(0.036, 0.1, 0.052, 0.012, M.poly, 0, 0, 0, gr);
    bx(0.006, 0.03, 0.06, M.black, 0, -0.056, -0.0, g); bx(0.006, 0.02, 0.012, M.black, 0, -0.04, 0.025, g, 0.3);
    cz(0.006, 0.006, 0.26, M.black, 0.02, 0.0, 0.25, g, 8); cz(0.006, 0.006, 0.26, M.black, -0.02, 0.0, 0.25, g, 8); rb(0.05, 0.1, 0.03, 0.01, M.poly, 0, -0.02, 0.38, g);
    g.userData.muzzle = new V3(0, 0.012, -0.46); g.userData.eject = null; g.userData.sight = 0.093;
    g.userData.hip = [0.18, -0.19, -0.4]; g.userData.ads = [0, -0.1, -0.32];
    g.userData.rhand = hand(M, g, 0.002, -0.058, 0.09, 1, { out: 0.45, down: 0.55 }); g.userData.lhand = hand(M, fg, 0.0, -0.05, 0.0, -1, { out: 0.3, down: 0.4, curl: 1 });
    out.launcher = g; }

  for (const k in out) { const g = out[k]; g.userData.rhand && g.add(g.userData.rhand); g.userData.lhand && !g.userData.lhand.parent && g.add(g.userData.lhand); g.userData.rhandBase = g.userData.rhand ? g.userData.rhand.position.clone() : null; g.userData.lhandBase = g.userData.lhand ? g.userData.lhand.position.clone() : null; }
  return out;
}
