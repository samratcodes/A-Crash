// The film behind the temple door, shot on the island itself: the game's own camera flies to the real places the voice names
// (the temple, the cabin, the lighthouse, the caves, the ruins, the jungle), so what the survivor is told to find is what he will
// actually see when he walks there. The one who speaks stands at the door: a tall figure of living gold, helmed and masked, with no face.
import * as THREE from 'three';
import { loadPeople, person, turn } from './intro3d.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function glowTex(inner = 'rgba(255,246,214,1)', mid = 'rgba(255,214,120,.45)') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(0.28, mid); r.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function rayTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128);
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + Math.sin(i * 7.3) * 0.1, w = 0.03 + (i % 3) * 0.022, L = 86 + (i * 37 % 40); const gr = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L); gr.addColorStop(0, 'rgba(255,240,190,.55)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * L, Math.sin(a - w) * L); g.lineTo(Math.cos(a + w) * L, Math.sin(a + w) * L); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function starTex() {                     // a flare: a hot core and long thin streaks, as a lens draws a point of great light
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256); g.globalCompositeOperation = 'lighter';
  const core = g.createRadialGradient(0, 0, 0, 0, 0, 120); core.addColorStop(0, 'rgba(255,252,235,1)'); core.addColorStop(0.18, 'rgba(255,226,150,.6)'); core.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = core; g.fillRect(-256, -256, 512, 512);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + Math.sin(i * 5.1) * 0.2, L = i % 7 === 0 ? 250 : 110 + (i * 53 % 110), w = i % 7 === 0 ? 5 : 2.2; g.save(); g.rotate(a); const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, 'rgba(255,246,214,.95)'); gr.addColorStop(1, 'rgba(255,210,120,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.closePath(); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function bladeTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, 'rgba(255,236,170,.0)'); gr.addColorStop(0.12, 'rgba(255,240,190,.75)'); gr.addColorStop(1, 'rgba(255,220,140,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(32, 256); g.quadraticCurveTo(-6, 150, 30, 0); g.quadraticCurveTo(70, 150, 32, 256); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}


// ---- the face in the helm is nobody's: a calm face of gold, the way a temple's statues are nobody's. A brow, deep-set eyes of white
// light under heavy lids, a straight nose, closed lips with their corners a little lifted, a firm chin; smooth as cast metal, no skin,
// no beard, no years. All sizes are metres at the figure's own scale, in the frame of its head: the origin is the base of the skull,
// +z the way it faces.
const tab = (T, v) => { let i = 1; while (i < T.length - 1 && v > T[i][0]) i++; const [v0, a] = T[i - 1], [v1, b] = T[i], t = Math.min(1, Math.max(0, (v - v0) / (v1 - v0))); return a + (b - a) * (t * t * (3 - 2 * t)); };
const FW = [[0, 0.03], [0.03, 0.07], [0.1, 0.1], [0.19, 0.128], [0.32, 0.156], [0.46, 0.176], [0.56, 0.182], [0.7, 0.18], [0.85, 0.176], [1, 0.17]];   // half-width, chin to crown
const FD = [[0, 0.13], [0.04, 0.17], [0.1, 0.185], [0.25, 0.197], [0.4, 0.2], [0.56, 0.203], [0.66, 0.212], [0.8, 0.214], [1, 0.205]];               // how far its front stands from the head's axis
const MZC = 0.04, MY0 = -0.14, MH = 0.54, PX = 2.3;      // PX: each cross-section is a superellipse, flatter across the front than a circle
const G = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
// the eyes: almonds from the inner corner (u 0) to the outer (u 1), the outer a little higher
const EYE = (u) => [0.042 + 0.07 * u, 0.158 + 0.007 * u, 0.0115 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.75)];
/** the features: metres out from the face's smooth front at (x, y), x across and y up in the head's frame */
function relief(x, y) {
  const ax = Math.abs(x); let b = 0;
  // the brow, a calm arch over each eye, and the soft rise between the brows; the temples fall away beside it
  const yb = 0.203 + 0.014 * Math.exp(-(((ax - 0.072) / 0.042) ** 2));
  b += 0.0055 * Math.exp(-(((y - yb) / 0.017) ** 2)) * sm(0.0, 0.035, ax) * (1 - sm(0.12, 0.155, ax)) + 0.0045 * G(x, y, 0, 0.192, 0.026, 0.03);
  b -= 0.005 * G(ax, y, 0.155, 0.2, 0.025, 0.04);
  // the sockets, the eyes resting in them, and the lids: a fold over each eye and a softer one under it
  b -= 0.02 * G(ax, y, 0.075, 0.164, 0.04, 0.021);
  b += 0.013 * G(ax, y, 0.076, 0.161, 0.03, 0.015);
  { const u = (ax - 0.042) / 0.07, [, yc, h] = EYE(u), on = sm(-0.15, 0.05, u) * (1 - sm(0.95, 1.15, u));
    b += on * (0.0042 * Math.exp(-(((y - (yc + h * 0.85 + 0.0045)) / 0.0032) ** 2)) + 0.0018 * Math.exp(-(((y - (yc - h * 0.75 - 0.004)) / 0.003) ** 2))); }
  // the nose: a straight ridge from between the brows to a rounded tip, small wings either side, the underside running softly back to the lip
  const nh = 0.004 + 0.038 * sm(0.19, 0.065, y) * (1 - sm(0.06, 0.027, y)), nw = 0.011 + 0.01 * sm(0.17, 0.05, y);
  b += nh * Math.exp(-((x / nw) ** 2)) + 0.007 * G(x, y, 0, 0.058, 0.014, 0.012);
  b += 0.008 * G(ax, y, 0.021, 0.047, 0.01, 0.009) - 0.002 * G(ax, y, 0.01, 0.036, 0.005, 0.003);
  // cheekbones, and the softest of hollows under them
  b += 0.006 * G(ax, y, 0.112, 0.105, 0.05, 0.045);
  // the mouth: the muzzle stands out a little; two closed lips, fuller in the middle, the upper with its bow, the corners lifted
  b += 0.007 * G(x, y, 0, -0.012, 0.075, 0.05);
  const ym = -0.022 + 0.006 * (ax / 0.04) ** 2, mw = 1 - sm(0.022, 0.04, ax), full = Math.max(0, 1 - (ax / 0.042) ** 2);
  b += 0.0065 * mw * (0.6 + 0.4 * full) * Math.exp(-(((y - (ym + 0.0075 + 0.0022 * Math.exp(-(((ax - 0.011) / 0.007) ** 2)) - 0.0012 * Math.exp(-((x / 0.004) ** 2)))) / 0.0062) ** 2));
  b += 0.011 * mw * (0.45 + 0.55 * full) * Math.exp(-(((y - (ym - 0.0105)) / 0.0088) ** 2));
  b -= 0.0026 * (1 - sm(0.03, 0.044, ax)) * Math.exp(-(((y - ym) / 0.0018) ** 2)) + 0.003 * G(ax, y, 0.04, ym + 0.002, 0.006, 0.006);
  // the groove from the nose to the lip; the chin, with a soft crease above it
  b -= 0.002 * Math.exp(-((x / 0.0045) ** 2)) * sm(-0.012, 0.0, y) * (1 - sm(0.026, 0.036, y));
  b += 0.015 * G(x, y, 0, -0.103, 0.03, 0.022) - 0.0025 * G(x, y, 0, -0.07, 0.03, 0.01);
  return b;
}
/** a point of the face: s across (-1..1 is the face you see; past that it runs back inside the helm), v up from the chin (0..1), lift: metres off the surface */
function maskAt(s, v, lift = 0) {
  const ph = s * Math.PI / 2, W = tab(FW, v), D = tab(FD, v) - MZC, y = MY0 + MH * v, sn = Math.sin(ph), cs = Math.cos(ph), e = 2 / PX;
  const x0 = W * Math.sign(sn) * Math.pow(Math.abs(sn), e), z0 = D * Math.sign(cs) * Math.pow(Math.abs(cs), e);
  let nx = Math.sign(x0) * Math.pow(Math.abs(x0) / W, PX - 1) / W, nz = Math.sign(z0) * Math.pow(Math.abs(z0) / D, PX - 1) / D; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
  const b = lift + (Math.abs(s) < 1 ? relief(x0, y) * (1 - sm(0.75, 0.98, Math.abs(s))) : 0);
  return [x0 + b * nx, y, MZC + z0 + b * nz];
}
/** the same, found from a point (x, y) of the front */
const faceXY = (x, y, lift = 0) => { const v = (y - MY0) / MH, r = Math.min(0.999, Math.abs(x) / tab(FW, v)); return maskAt(Math.sign(x) * Math.asin(Math.pow(r, PX / 2)) / (Math.PI / 2), v, lift); };
function gridGeo(nu, nv, f) {
  const pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** the head: helm, mask, eyes, and the sunburst behind it. `gold` is the body's own material, `deep` a darker cut of it. */
function godHead(gold, deep) {
  const g = new THREE.Group(), V2 = (r, y) => new THREE.Vector2(r, y), SZ = 1.12, HZ = 0.015;
  // the helm: a smooth cap closed all round, and below the brow a hood round the sides and back that hugs the cheeks and jaw and then
  // flares onto the shoulders; its opening follows the face
  const cap = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.585], [0.06, 0.578], [0.11, 0.556], [0.152, 0.515], [0.181, 0.448], [0.197, 0.37], [0.2, 0.3]].map(([r, y]) => V2(r, y)), 48), gold);
  cap.scale.set(1, 1, SZ); cap.position.z = HZ; g.add(cap);
  const HR = [[0.3, 0.2], [0.16, 0.201], [0.04, 0.198], [-0.04, 0.204], [-0.12, 0.228], [-0.2, 0.275], [-0.25, 0.335]];      // y, radius: the hood's line down the back
  const hoodR = (y) => tab(HR.map(([a, b]) => [-a, b]), -y);
  const EDGE = [[-0.3, 0.2], [-0.2, 0.188], [-0.12, 0.17], [-0.05, 0.152], [0.02, 0.163], [0.1, 0.18], [0.2, 0.19], [0.3, 0.192]];    // y, how far out the opening's edge runs
  const edgeX = (y) => Math.min(hoodR(y) * 0.985, tab(EDGE, y) + 0.06 * sm(-0.1, -0.25, y));
  const openA = (y) => Math.asin(edgeX(y) / hoodR(y));
  g.add(new THREE.Mesh(gridGeo(56, 28, (u, w) => { const y = 0.3 - 0.55 * w, r = hoodR(y), a0 = openA(y), a = a0 + (Math.PI * 2 - 2 * a0) * u; return [r * Math.sin(a), y, HZ + r * SZ * Math.cos(a)]; }), gold));
  // its edges: a band round the brow, a rolled rim round the opening
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.013, 8, 56).rotateX(Math.PI / 2), gold); band.scale.set(1, 1, SZ); band.position.set(0, 0.3, HZ); g.add(band);
  for (const sd of [-1, 1]) { const pts = []; for (let k = 0; k <= 22; k++) { const y = 0.3 - 0.52 * k / 22, x = edgeX(y), r = hoodR(y); pts.push(new V3(x * sd, y, HZ + SZ * Math.sqrt(Math.max(0, r * r - x * x)))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.012, 8), gold)); }
  // the jewel at the brow, and over the band a diadem of rising blades, tallest at the middle
  { const j = new THREE.Mesh(new THREE.OctahedronGeometry(0.026).scale(0.8, 1.5, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.6, 2.0, 0.9) })); j.position.set(0, 0.3, HZ + 0.2 * SZ + 0.012); g.add(j); }
  { const blade = (h, w) => { const sh = new THREE.Shape(); sh.moveTo(-w, 0); sh.quadraticCurveTo(-w * 0.9, h * 0.55, 0, h); sh.quadraticCurveTo(w * 0.9, h * 0.55, w, 0); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 6 }); };
    for (let i = -4; i <= 4; i++) { const a = i * 0.3, h = 0.21 - 0.024 * Math.abs(i), b = new THREE.Mesh(blade(h, 0.04 - 0.002 * Math.abs(i)), Math.abs(i) % 2 ? deep : gold);
      b.position.set(Math.sin(a) * 0.2, 0.31, HZ + Math.cos(a) * 0.2 * SZ - 0.004); b.rotation.set(-0.16, a, 0, 'YXZ'); g.add(b); } }
  // the face
  g.add(new THREE.Mesh(gridGeo(96, 120, (u, w) => maskAt((u * 2 - 1) * 1.24, w)), gold));
  // the eyes: almonds of white light resting under the lids, looking a little down
  const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.6, 3.0, 1.7), side: THREE.DoubleSide });
  for (const sd of [-1, 1]) g.add(new THREE.Mesh(gridGeo(22, 6, (u, w) => { const [x, yc, h] = EYE(u); return faceXY(sd * x, yc + h * (w * 1.6 - 0.75), 0.0012); }), eyeM));
  // behind the head, a sun: a ring of gold and long blades standing out of it
  const sun = new THREE.Group(); sun.position.set(0, 0.26, -0.17); g.add(sun);
  sun.add(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 56), deep)); sun.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 56), gold));
  for (let i = 0; i < 17; i++) { const a = (i / 16 - 0.5) * 4.3, L = i % 2 ? 0.34 : 0.56, c = new THREE.Mesh(new THREE.ConeGeometry(0.034, L, 4).translate(0, L / 2 + 0.29, 0), i % 2 ? deep : gold); c.scale.z = 0.3; c.rotation.z = -a; sun.add(c); }
  return g;
}
/** everything under `root` becomes one mesh per material: a hundred small pieces, four draw calls */
function fuse(root) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), by = new Map();
  root.traverse((n) => { if (!n.isMesh) return; let ge = n.geometry.clone(); ge.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, n.matrixWorld)); if (ge.index) ge = ge.toNonIndexed();
    for (const k of Object.keys(ge.attributes)) if (k !== 'position' && k !== 'normal') ge.deleteAttribute(k); if (!ge.attributes.normal) ge.computeVertexNormals(); if (!by.has(n.material)) by.set(n.material, []); by.get(n.material).push(ge); });
  root.clear(); for (const [m, list] of by) { const mesh = new THREE.Mesh(mergeGeometries(list, false), m); mesh.frustumCulled = false; mesh.castShadow = false; root.add(mesh); }
}

/** The one in the light: more than three metres tall, floating in the doorway. Its frame is a human one, but nothing of a man is left
 *  to see: a tall helm and a mask with two slits of light for eyes, a sun of gold blades behind its head, a broad collar, a banded
 *  breastplate, a robe in deep folds falling past its feet, a cloak down its back. All of it one substance, lit from behind and within. */
export function buildGuide() {
  const body = person(GUIDE, { pose: 'stand' }); if (!body) return buildRobeGuide();
  const g = new THREE.Group(), add = THREE.AdditiveBlending, K = 1.8, B = body.userData.B;
  body.scale.setScalar(K); g.add(body);
  // the whole body is one substance: living gold, lit from inside. No cloth, no skin: amber in the hollows, yellow where it faces up,
  // white-hot along every edge, slow bands of brighter light climbing through it, and shaded as if a lamp were held up beside the
  // lens, so every plane of it reads from wherever it is seen
  const rim = (k) => (sh) => { sh.uniforms.uGT = GT; sh.fragmentShader = 'uniform float uGT;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 gN = normalize(normal); float fr = pow(1.0 - abs(dot(gN, normalize(vViewPosition))), 2.0);
    float fl = 0.5 + 0.5 * sin(vViewPosition.y * 5.0 + sin(vViewPosition.x * 4.0) * 1.5 - uGT * 1.6);
    float key = clamp(dot(gN, normalize(vec3(0.42, 0.55, 0.72))), 0.0, 1.0), under = clamp(-gN.y, 0.0, 1.0);
    vec3 gold = mix(vec3(0.9, 0.34, 0.03), vec3(1.0, 0.78, 0.2), smoothstep(-0.35, 0.6, gN.y));
    totalEmissiveRadiance += (gold * (0.2 + 0.62 * pow(key, 1.3) + 0.16 * fl * fl) * (1.0 - 0.35 * under) + vec3(1.0, 0.9, 0.6) * fr * fr * 1.3) * ${k.toFixed(2)}; }`); };
  const goldOf = (m, k = 1) => { m.color.setRGB(0.3, 0.19, 0.04); if (m.emissive) m.emissive.setRGB(0, 0, 0); m.roughness = 0.35; m.metalness = 0.5; m.onBeforeCompile = rim(k); m.customProgramCacheKey = () => 'godGold' + k; return m; };
  body.traverse((n) => { if (!n.isMesh) return; n.castShadow = false; n.frustumCulled = false; const m = n.material.clone(); m.map = null; m.normalMap = null; n.material = goldOf(m); });      // (no seams, no pockets: the relief of the man's clothes goes with his colours)
  // arms a little away from the body, palms open: nothing hidden, nothing held
  body.updateMatrixWorld(true);
  turn(B.LeftArm, 0, 0, 1, ARM[0]); turn(B.RightArm, 0, 0, 1, -ARM[0]); turn(B.LeftForeArm, 0, 0, 1, ARM[1]); turn(B.RightForeArm, 0, 0, 1, -ARM[1]); turn(B.LeftForeArm, 1, 0, 0, -0.25); turn(B.RightForeArm, 1, 0, 0, -0.25);
  for (const sd of ['Left', 'Right']) if (B[sd + 'Foot']) turn(B[sd + 'Foot'], 1, 0, 0, 0.6);        // feet hang: it is not standing on anything
  if (B.Head) B.Head.scale.setScalar(0.58);                                                           // the man's own head shrinks out of sight inside the helm
  body.updateMatrixWorld(true);
  const hv = new V3(); (B.Head || B.Neck || B.Spine).getWorldPosition(hv); const headY = hv.y + 0.08 * K, hipY = B.Hips.getWorldPosition(new V3()).y;
  // what it wears is the same gold (`deep`: a darker cut of it, so plate reads against plate)
  const wear = new THREE.Group(); g.add(wear);
  { const gold = goldOf(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })), deep = goldOf(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), 0.62);
    const at = (b) => (b ? b.getWorldPosition(new V3()) : hv.clone()), V2 = (r, y) => new THREE.Vector2(r, y);
    const head = godHead(gold, deep); head.position.copy(hv); wear.add(head);
    // a broad collar in three tiers over the shoulders and chest, a row of drops hanging from its rim and a sun at its middle
    const collar = new THREE.Group(); collar.position.set(hv.x, hv.y - 0.1, hv.z - 0.03); collar.scale.set(1.08, 1, 0.7); wear.add(collar);
    [[[0.13, 0.03], [0.17, 0.0], [0.255, -0.045]], [[0.245, -0.03], [0.3, -0.07], [0.37, -0.135]], [[0.36, -0.118], [0.42, -0.17], [0.485, -0.26]]].forEach((pr, i) => {
      collar.add(new THREE.Mesh(new THREE.LatheGeometry(pr.map(([r, y]) => V2(r, y)), 56), i === 1 ? deep : gold)); const [r, y] = pr[pr.length - 1];
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.009, 6, 72).rotateX(Math.PI / 2), gold); t.position.y = y; collar.add(t); });
    for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 3.7; if (i === 6) continue; const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.024).scale(0.75, 2.4, 0.75), gold); d.position.set(Math.sin(a) * 0.485, -0.315, Math.cos(a) * 0.485); collar.add(d); }
    { const sunP = new THREE.Group(); sunP.position.set(0, -0.36, 0.492); collar.add(sunP); sunP.add(new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 28).rotateX(Math.PI / 2), gold));
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 4).translate(0, 0.085, 0), deep); c.rotation.z = a; sunP.add(c); } }
    // plates on the shoulders, cuffs on the forearms
    for (const sp of [at(B.LeftArm), at(B.RightArm)]) { const sd = Math.sign(sp.x - hv.x) || 1;
      for (const [k, tilt, out2, dy, rr] of [[0, 0.3, 0.0, 0.06, 0.118], [1, 0.72, 0.05, 0.02, 0.132], [2, 1.1, 0.095, -0.04, 0.146]]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(rr, 26, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), k === 1 ? deep : gold); cap.scale.set(1, 0.5, 0.86); cap.position.set(sp.x + sd * out2, sp.y + dy, sp.z); cap.rotation.z = -sd * tilt; wear.add(cap);
        const er = rr * Math.sin(Math.PI * 0.42), t = new THREE.Mesh(new THREE.TorusGeometry(er, 0.0075, 6, 44).rotateX(Math.PI / 2), gold); t.position.y = rr * Math.cos(Math.PI * 0.42); cap.add(t); } }
    for (const [el, ha] of [[at(B.LeftForeArm), at(B.LeftHand)], [at(B.RightForeArm), at(B.RightHand)]]) { const d = ha.clone().sub(el), L = d.length() || 0.4; d.normalize(); const len = L * 0.5;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.1, len, 22, 1, true), gold); br.position.copy(el).addScaledVector(d, L * 0.6); br.quaternion.setFromUnitVectors(new V3(0, 1, 0), d); wear.add(br);
      for (const [e, r] of [[-0.5, 0.1], [0.5, 0.078], [0, 0.09]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r + 0.004, e ? 0.009 : 0.005, 6, 30).rotateX(Math.PI / 2), e ? gold : deep); t.position.y = e * len; br.add(t); } }
    // a breastplate in overlapping bands from the collar to the waist, and from the waist a robe in deep folds that falls past its feet:
    // nothing of the man's clothes or his shoes is left to see
    const hp = at(B.Hips), CZ = hp.z + 0.07, RZ = 0.82;
    { const pr = []; const R = [[1.0, 0.33], [0.84, 0.372], [0.66, 0.39], [0.48, 0.398], [0.3, 0.404], [0.14, 0.412]];
      for (let i = 0; i + 1 < R.length; i++) { const [y0, r0] = R[i], [y1, r1] = R[i + 1]; pr.push(V2(r0 - (i ? 0.01 : 0), hp.y + y0), V2(r1 + 0.006, hp.y + y1 - 0.012)); }
      const cu = new THREE.Mesh(new THREE.LatheGeometry(pr, 56), gold); cu.scale.set(1, 1, RZ); cu.position.set(hp.x, 0, CZ); wear.add(cu);
      const ridge = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(R.map(([y, r]) => new V3(hp.x, hp.y + y, CZ + (r + 0.004) * RZ))), 20, 0.012, 6), gold); wear.add(ridge); }
    { const top = hp.y + 0.16, rg = new THREE.LatheGeometry([[0.405, top], [0.43, hp.y - 0.1], [0.45, hp.y * 0.62], [0.49, hp.y * 0.3], [0.55, 0.05], [0.6, -0.36]].map(([r, y]) => V2(r, y)), 64);
      const p3 = rg.attributes.position; for (let i = 0; i < p3.count; i++) { const x = p3.getX(i), y = p3.getY(i), z = p3.getZ(i), a = Math.atan2(x, z), k = sm(top, top - 0.5, y) * (0.5 + 0.5 * sm(top, 0, y)), f = 1 + k * (0.055 * Math.sin(a * 16) + 0.03 * Math.sin(a * 37 + 1.3)); p3.setX(i, x * f); p3.setZ(i, z * f); if (y < 0) p3.setY(i, y + 0.05 * Math.sin(a * 5 + 0.6)); } rg.computeVertexNormals();
      const robe = new THREE.Mesh(rg, deep); robe.scale.set(1, 1, RZ); robe.position.set(hp.x, 0, CZ); wear.add(robe); }
    // a girdle with a round clasp, and a long tongue of plate hanging from it before and behind
    { const by = hp.y + 0.14, belt = new THREE.Group(); belt.position.set(hp.x, by, CZ); belt.scale.set(1, 1, RZ); wear.add(belt);
      belt.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.425, 0.13, 56, 1, true), deep)); for (const e of [-0.065, 0.065]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.424, 0.01, 6, 72).rotateX(Math.PI / 2), gold); t.position.y = e; belt.add(t); }
      const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 28).rotateX(Math.PI / 2), gold); clasp.position.set(0, 0, 0.432); belt.add(clasp);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, c = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 4).translate(0, 0.11, 0), gold); c.rotation.z = a; clasp.add(c); }
      const sh2 = new THREE.Shape(); sh2.moveTo(-0.15, 0); sh2.lineTo(0.15, 0); sh2.lineTo(0.09, -0.92); sh2.lineTo(0, -1.08); sh2.lineTo(-0.09, -0.92); sh2.closePath();
      const tg = new THREE.ExtrudeGeometry(sh2, { depth: 0.016, bevelEnabled: false });
      for (const fz of [1, -1]) { const t = new THREE.Mesh(tg, gold); t.position.set(hp.x, by - 0.06, CZ + fz * (0.44 * RZ + 0.012) - 0.008); t.rotation.x = -fz * 0.085; wear.add(t);
        for (let i = 0; i < 5; i++) { const b2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.022).scale(1, 1.6, 0.5), deep); b2.position.set(0, -0.15 - i * 0.17, fz > 0 ? 0.02 : -0.004); t.add(b2); } } }
    // a cloak down its back: deep folds, open at the front, falling past its feet
    { const sy = (at(B.LeftArm).y + at(B.RightArm).y) / 2 + 0.02, cg = new THREE.LatheGeometry([[0.42, sy], [0.47, sy - 0.45], [0.55, sy * 0.55], [0.65, sy * 0.28], [0.76, 0.0], [0.86, -0.55]].map(([r, y]) => V2(r, y)), 48, Math.PI - 1.25, 2.5);
      const p2 = cg.attributes.position; for (let i = 0; i < p2.count; i++) { const x = p2.getX(i), y = p2.getY(i), z = p2.getZ(i), a = Math.atan2(x, -z), k = sm(sy, 0, y), f = 1 + k * (0.07 * Math.sin(a * 13) + 0.035 * Math.sin(a * 29 + 1)); p2.setX(i, x * f); p2.setZ(i, z * f); } cg.computeVertexNormals();
      const cloak = new THREE.Mesh(cg, deep); cloak.scale.set(1, 1, 0.74); cloak.position.set(hp.x, 0, CZ - 0.02); wear.add(cloak); } }
  // a veil of light from the waist down, long past the feet
  { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,236,180,0)'); gr.addColorStop(0.2, 'rgba(255,226,150,.5)'); gr.addColorStop(0.75, 'rgba(255,205,110,.28)'); gr.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 22; i++) { const u = (i * 37 % 64); const g2 = x.createLinearGradient(0, 30, 0, 256); g2.addColorStop(0, 'rgba(255,246,214,.0)'); g2.addColorStop(0.3, 'rgba(255,246,214,.22)'); g2.addColorStop(1, 'rgba(255,246,214,0)'); x.fillStyle = g2; x.fillRect(u, 30, 1 + (i % 3), 226); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 4;
    const prof = [[0.2, hipY + 0.25], [0.3, hipY], [0.36, hipY * 0.6], [0.5, hipY * 0.2], [0.72, -0.5], [0.95, -1.0]].map(([r, y]) => new THREE.Vector2(r, y));
    const vg = new THREE.LatheGeometry(prof, 36); { const p = vg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = sm(hipY, -0.6, y), a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + k * (0.12 * Math.sin(a * 7) + 0.06 * Math.sin(a * 13 + 1)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f * 0.8); } }
    for (const [sc, op] of [[1, 0.42], [1.25, 0.18]]) { const veil = new THREE.Mesh(vg, new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: add, depthWrite: false, side: THREE.DoubleSide, opacity: op })); veil.scale.set(sc, 1, sc); veil.userData.veil = sc; g.add(veil); } }
  const R = radiance(g, headY - 0.62 + 0.1);
  const fill = new THREE.PointLight(0xffe2b0, 14, 12, 1.6); fill.position.set(0, headY - 0.3, 2.6); g.add(fill);
  g.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.frustumCulled = false; } });
  g.updateMatrixWorld(true); fuse(wear); body.attach(wear);                                    // what it wears turns with it
  return { root: g, headY, floatY: 0.75,
    update(t, k = 1) {
      g.position.y = g.userData.y0 + 0.75 + Math.sin(t * 0.7) * 0.09; body.rotation.y = Math.sin(t * 0.25) * 0.05;
      for (const ch of g.children) if (ch.userData.veil) ch.rotation.y = t * 0.12 * (ch.userData.veil > 1 ? -1 : 1);
      R.update(t, k); fill.intensity = 2.5 * k;
    } };
}
const GUIDE = 'male_adult_05', ARM = [0.18, 0.2], GT = { value: 0 };
/** what burns behind it: a halo ring, slow rays, six long blades of light fanned like wings, the glow it hangs in, motes rising */
function radiance(g, y) {
  const add = THREE.AdditiveBlending;
  const back = new THREE.Group(); back.position.set(0, y, -0.5); g.add(back);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.022, 8, 60), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); halo.position.set(0, 0.62, 0.1); back.add(halo);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.008, 6, 60), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.7 })); halo2.position.copy(halo.position); back.add(halo2);
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: rayTex(), blending: add, transparent: true, depthWrite: false, opacity: 0.16, side: THREE.DoubleSide })); rays.position.set(0, 0.5, -0.3); back.add(rays);
  const rays2 = rays.clone(); rays2.material = rays.material.clone(); rays2.material.opacity = 0.09; rays2.scale.setScalar(1.5); rays2.position.z = -0.4; back.add(rays2);
  const bT = bladeTex(), blades = [];
  for (let i = 0; i < 6; i++) { const sd = i < 3 ? -1 : 1, k = i % 3, b = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.4 - k * 0.5).translate(0, 1.7 - k * 0.25, 0), new THREE.MeshBasicMaterial({ map: bT, blending: add, transparent: true, depthWrite: false, opacity: 0.3 - k * 0.06, side: THREE.DoubleSide })); b.position.set(sd * 0.25, -0.2, -0.05 - k * 0.03); b.userData = { sd, k, base: sd * -(0.55 + k * 0.42) }; b.rotation.z = b.userData.base; back.add(b); blades.push(b); }
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,244,205,.95)', 'rgba(255,205,105,.4)'), blending: add, depthWrite: false, transparent: true, opacity: 0.85 })); aura.position.set(0, y - 0.5, -0.9); aura.scale.set(6, 7, 1); g.add(aura);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex(), blending: add, transparent: true, depthWrite: false, opacity: 0.7 })); pool.position.y = -0.7; g.add(pool);
  const N = 90, mp = new Float32Array(N * 3), seed = []; for (let i = 0; i < N; i++) seed.push([Math.random() * 6.28, 0.5 + Math.random() * 2.4, Math.random(), 0.15 + Math.random() * 0.3]);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: glowTex(), size: 0.13, transparent: true, blending: add, depthWrite: false, color: 0xffe6a6, sizeAttenuation: true })); motes.frustumCulled = false; g.add(motes);
  const key = new THREE.PointLight(0xffd58a, 60, 34, 1.6); key.position.set(0, y + 0.3, -1.6); g.add(key);
  // a star of light at its heart, two ribbons of light circling it, and the six crystals of the island turning round it
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), blending: add, depthWrite: false, transparent: true, opacity: 0.9 })); flare.position.set(0, y - 0.55, -0.6); flare.scale.set(5, 5, 1); g.add(flare);
  const ribbons = [0.5, -0.7].map((tilt, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.55 + i * 0.35, 0.022, 6, 90, Math.PI * 1.25), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.4, 1.7, 0.6), transparent: true, opacity: 0.85, blending: add, depthWrite: false })); const h = new THREE.Group(); h.rotation.set(Math.PI / 2 + tilt, 0, i * 2); h.add(m); const o = new THREE.Group(); o.position.y = y - 0.9; o.add(h); g.add(o); return { o, m }; });
  const shards = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.13).scale(1, 2.3, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.6, 2.2, 1.3) })), gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: add, depthWrite: false, transparent: true, opacity: 0.8 })); gl.scale.setScalar(0.9); m.add(gl); g.add(m); shards.push(m); }
  return { update(t, k) {
    GT.value = t; flare.material.rotation = t * 0.06; flare.scale.setScalar(5 * (1 + 0.06 * Math.sin(t * 2.3)) * (0.7 + 0.3 * k)); flare.material.opacity = Math.min(1, 0.4 * k);
    ribbons.forEach((r, i) => { r.o.rotation.y = t * (i ? -0.9 : 1.2); r.m.rotation.z = t * 0.4; });
    shards.forEach((m, i) => { const a = t * 0.45 + i * Math.PI / 3; m.position.set(Math.cos(a) * 2.05, y - 0.8 + Math.sin(t * 0.9 + i * 1.7) * 0.35, Math.sin(a) * 2.05); m.rotation.y = t * 1.4 + i; });
    rays.rotation.z = t * 0.05; rays2.rotation.z = -t * 0.032; halo2.rotation.z = t * 0.3; halo.scale.setScalar(1 + 0.02 * Math.sin(t * 1.3));
    for (const b of blades) b.rotation.z = b.userData.base + b.userData.sd * 0.07 * Math.sin(t * 0.55 + b.userData.k * 0.8);
    for (let i = 0; i < N; i++) { const s = seed[i], u = (s[2] + t * s[3] * 0.25) % 1, r = s[1] * (0.5 + 0.5 * u); mp[i * 3] = Math.cos(s[0] + t * 0.2) * r; mp[i * 3 + 1] = -0.4 + u * 5.2; mp[i * 3 + 2] = Math.sin(s[0] + t * 0.2) * r * 0.8 - 0.2; } mg.attributes.position.needsUpdate = true;
    aura.material.opacity = 0.22 * k; key.intensity = 16 * k;
  } };
}

/** (fallback when the figure's model has not loaded) a floating, hooded robe three and a half metres tall, dark against its own radiance, the hood filled with light. */
function buildRobeGuide() {
  const g = new THREE.Group(), add = THREE.AdditiveBlending;
  const robeM = new THREE.MeshStandardMaterial({ color: 0x0f0c0a, roughness: 0.95, metalness: 0, emissive: 0x241505, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  const rimM = new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.2, blending: add, depthWrite: false, side: THREE.BackSide });
  const trimM = new THREE.MeshStandardMaterial({ color: 0xd9a63c, roughness: 0.35, metalness: 0.85, emissive: 0xffc35a, emissiveIntensity: 0.9 });
  const lightM = new THREE.MeshBasicMaterial({ color: 0xfff6dc });
  // the robe: narrow at the shoulders, falling in a long bell that never touches the ground, its hem uneven like cloth in still water
  const prof = [[0.02, 3.0], [0.16, 2.98], [0.3, 2.9], [0.39, 2.76], [0.38, 2.56], [0.31, 2.3], [0.3, 2.0], [0.33, 1.5], [0.39, 1.0], [0.48, 0.5], [0.6, 0.05], [0.66, -0.35]].map(([r, y]) => new THREE.Vector2(r, y));
  const robeG = new THREE.LatheGeometry(prof, 40); { const p = robeG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = sm(1.6, -0.1, y), a = Math.atan2(p.getZ(i), p.getX(i)); const f = 1 + k * (0.13 * Math.sin(a * 9) + 0.07 * Math.sin(a * 17 + 1.3)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f * 0.82); if (y < 0.2) p.setY(i, y + 0.16 * Math.sin(a * 5 + 0.6) - 0.1 * Math.abs(Math.sin(a * 2.5))); } robeG.computeVertexNormals(); }
  const robe = new THREE.Mesh(robeG, robeM); g.add(robe);
  { const sh = new THREE.Mesh(robeG, rimM); sh.scale.set(1.07, 1.005, 1.1); robe.add(sh); }
  // shoulders and the long sleeves, held a little open: the gesture of someone showing empty hands
  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1.12, 0.5, 0.78), robeM); mantle.position.y = 2.48; g.add(mantle);
  const sleeves = [];
  for (const sd of [-1, 1]) {
    const s = new THREE.Group(); s.position.set(sd * 0.44, 2.56, 0.02);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.55, 16, 6, true).translate(0, -0.775, 0).scale(1, 1, 1.25), robeM); s.add(arm);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 26).rotateX(Math.PI / 2).scale(1, 1, 1.25), trimM); cuff.position.y = -1.53; s.add(cuff);
    const hand = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: add, depthWrite: false, transparent: true, opacity: 0.45 })); hand.scale.setScalar(0.42); hand.position.y = -1.6; s.add(hand);
    s.rotation.z = sd * 0.1; s.rotation.x = -0.12; g.add(s); sleeves.push(s);
  }
  // the hood: deep, pointed at the crown, and nothing inside it but light
  const hoodP = [[0.0, 0.6], [0.14, 0.56], [0.3, 0.42], [0.39, 0.2], [0.4, 0.0], [0.36, -0.2], [0.3, -0.36], [0.4, -0.5]].map(([r, y]) => new THREE.Vector2(r, y));
  const hoodG = new THREE.LatheGeometry(hoodP, 32, Math.PI * 0.27, Math.PI * 1.46);
  const hood = new THREE.Mesh(hoodG, robeM); hood.position.set(0, 3.12, -0.02); hood.scale.set(1, 1, 1.12); g.add(hood);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 14), lightM); face.position.set(0, 3.08, 0.0); face.scale.set(0.9, 1.2, 0.6); g.add(face);
  const faceGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: add, depthWrite: false, transparent: true })); faceGlow.position.set(0, 3.08, 0.32); faceGlow.scale.setScalar(1.25); g.add(faceGlow);
  // gold: a collar, a band down the front, a belt of linked plates
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.016, 8, 30).rotateX(Math.PI / 2).scale(1.08, 1, 0.85), trimM); collar.position.y = 2.66; g.add(collar);
  // radiance behind it: a halo ring, slow rays, six long blades of light fanned like wings, and the glow it stands in
  const back = new THREE.Group(); back.position.set(0, 2.5, -0.5); g.add(back);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.022, 8, 60), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); halo.position.set(0, 0.62, 0.1); back.add(halo);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.008, 6, 60), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.7 })); halo2.position.copy(halo.position); back.add(halo2);
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: rayTex(), blending: add, transparent: true, depthWrite: false, opacity: 0.5, side: THREE.DoubleSide })); rays.position.set(0, 0.5, -0.3); back.add(rays);
  const rays2 = rays.clone(); rays2.material = rays.material.clone(); rays2.material.opacity = 0.3; rays2.scale.setScalar(1.5); rays2.position.z = -0.4; back.add(rays2);
  const bT = bladeTex(), blades = [];
  for (let i = 0; i < 6; i++) { const sd = i < 3 ? -1 : 1, k = i % 3, b = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.4 - k * 0.5).translate(0, 1.7 - k * 0.25, 0), new THREE.MeshBasicMaterial({ map: bT, blending: add, transparent: true, depthWrite: false, opacity: 0.55 - k * 0.1, side: THREE.DoubleSide })); b.position.set(sd * 0.25, -0.2, -0.05 - k * 0.03); b.userData = { sd, k, base: sd * -(0.55 + k * 0.42) }; b.rotation.z = b.userData.base; back.add(b); blades.push(b); }
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,244,205,.95)', 'rgba(255,205,105,.4)'), blending: add, depthWrite: false, transparent: true, opacity: 0.85 })); aura.position.set(0, 2.0, -0.9); aura.scale.set(9, 10, 1); g.add(aura);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex(), blending: add, transparent: true, depthWrite: false, opacity: 0.7 })); pool.position.y = -0.52; g.add(pool);
  // motes rising through it
  const N = 90, mp = new Float32Array(N * 3), seed = []; for (let i = 0; i < N; i++) seed.push([Math.random() * 6.28, 0.5 + Math.random() * 2.4, Math.random(), 0.15 + Math.random() * 0.3]);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: glowTex(), size: 0.13, transparent: true, blending: add, depthWrite: false, color: 0xffe6a6, sizeAttenuation: true })); motes.frustumCulled = false; g.add(motes);
  const key = new THREE.PointLight(0xffd58a, 60, 34, 1.6); key.position.set(0, 2.8, -1.6); g.add(key);
  g.scale.set(1, 1.14, 1);
  g.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.frustumCulled = false; } });
  return {
    root: g,
    update(t, k = 1) {
      g.position.y = g.userData.y0 + 0.55 + Math.sin(t * 0.7) * 0.09;
      robe.rotation.y = Math.sin(t * 0.25) * 0.05;
      sleeves.forEach((s, i) => { const sd = i ? 1 : -1; s.rotation.z = sd * (0.1 + 0.03 * Math.sin(t * 0.6 + i)); s.rotation.x = -0.12 + 0.03 * Math.sin(t * 0.5 + i * 2); });
      rays.rotation.z = t * 0.05; rays2.rotation.z = -t * 0.032;
      halo2.rotation.z = t * 0.3; halo.scale.setScalar(1 + 0.02 * Math.sin(t * 1.3));
      for (const b of blades) b.rotation.z = b.userData.base + b.userData.sd * 0.07 * Math.sin(t * 0.55 + b.userData.k * 0.8);
      faceGlow.material.opacity = 0.85 + 0.15 * Math.sin(t * 1.9);
      for (let i = 0; i < N; i++) { const s = seed[i], u = (s[2] + t * s[3] * 0.25) % 1, r = s[1] * (0.5 + 0.5 * u); mp[i * 3] = Math.cos(s[0] + t * 0.2) * r; mp[i * 3 + 1] = -0.4 + u * 5.2; mp[i * 3 + 2] = Math.sin(s[0] + t * 0.2) * r * 0.8 - 0.2; } mg.attributes.position.needsUpdate = true;
      aura.material.opacity = 0.85 * k; key.intensity = 60 * k;
    },
  };
}

const GOD_LINES = new Set([0, 1, 2, 10, 11, 13, 19]);
export function makeWorldFilm(game) {
  const { scene, camera, player, groundH } = game;
  let F = null, guide = null, label = null;
  try { loadPeople([GUIDE]); } catch (e) { /* the robe stands in */ }
  const out = { on: false };
  const beamM = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const setLabel = (txt) => {
    if (!label) { label = document.createElement('div'); label.style.cssText = 'position:fixed;left:max(5vw,24px);top:calc(11vh + 18px);z-index:61;pointer-events:none;color:#fff1cf;font:600 13px/1.2 system-ui,sans-serif;letter-spacing:.34em;text-transform:uppercase;text-shadow:0 1px 8px #000,0 0 2px #000;opacity:0;transition:opacity .5s'; document.body.appendChild(label); }
    if (txt) { label.textContent = txt; label.style.opacity = '1'; } else label.style.opacity = '0';
  };
  const gy = (x, z) => groundH(x, z);
  // a camera spot `d` metres from (x, z) at bearing `a`, `up` metres above whichever is higher: the ground there or the subject
  const around = (p, a, d, up) => { const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; return new V3(x, Math.max(gy(x, z) + 2.2, (p.y != null ? p.y : gy(p.x, p.z)) + up), z); };
  // keep the lens above the ground along the whole move
  const lift = (v, min = 2.0) => { const g = gy(v.x, v.z) + min; if (v.y < g) v.y = g; return v; };

  function shots(hY = 3.3, fY = 0.75) {
    const W = game.world, T = game.sites && game.sites.temple, sp = (game.story && game.story.spots) || {}, P = W.pois || {};
    const d = T && T.door, tp = P.temple || { x: d.x, z: d.z };
    const door = d ? { x: d.x, y: d.y, z: d.z, nx: d.nx, nz: d.nz } : { x: tp.x, y: gy(tp.x, tp.z), z: tp.z, nx: 1, nz: 0 };
    const gp = { x: door.x + door.nx * 3.4, y: door.y, z: door.z + door.nz * 3.4 };                       // where the guide stands
    const out2 = (k, h) => new V3(gp.x + door.nx * k, gp.y + h, gp.z + door.nz * k), side = (k, s, h) => new V3(gp.x + door.nx * k - door.nz * s, gp.y + h, gp.z + door.nz * k + door.nx * s);
    const head = new V3(gp.x, gp.y + fY + hY, gp.z), chest = new V3(gp.x, gp.y + fY + hY * 0.7, gp.z);
    const isl = game.mainIsland || { x: -480, z: 0, R: 400 }, ic = { x: isl.x, y: 30, z: isl.z };
    const orbit = (p, a0, a1, d0, d1, u0, u1, look, lab) => ({ lab, cam: (k) => around(p, a0 + (a1 - a0) * k, d0 + (d1 - d0) * k, u0 + (u1 - u0) * k), look: () => look || new V3(p.x, (p.y != null ? p.y : gy(p.x, p.z)) + 2, p.z), beam: lab ? p : null });
    const cab = sp.cabinPos || P.cabin, lh = P.lighthouse, cave = sp.cavePos || P.cave, jun = sp.jungleSpot || P.jungle, ruin = (sp.fragSpots && (sp.fragSpots[1] || sp.fragSpots[0])) || P.temple;
    const lhTop = lh && { x: lh.x, y: (sp.lightPos ? sp.lightPos.y : lh.y + 25), z: lh.z };
    const xs = (k) => (W.extras || []).find((q) => q.kind === k), at0 = (q) => q && { x: q.x, z: q.z, y: q.y != null ? q.y : gy(q.x, q.z) };
    const vil = at0(xs('hamlet')), bar = at0(xs('barracks')), gra = at0(xs('graves')), col = at0(xs('colossus')), cln = at0(xs('colonnade')), fir = sp.firePos ? { x: sp.firePos.x, z: sp.firePos.z, y: sp.firePos.y } : null;
    const aP = sp.aPos || door, gate = (sp.gate && sp.gate.x != null) ? sp.gate : aP;
    const tAng = Math.atan2(door.nx, door.nz);
    // a place seen from outside: of twelve bearings take the one with open ground between the lens and the subject, the sun at our back if we can
    const see = (p, d, up, lab, drift = 0.3, d1 = d * 0.85) => { const py = p.y != null ? p.y : gy(p.x, p.z) + 1; let best = 0, bs = -1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = around({ x: p.x, y: py, z: p.z }, a, d, up); let clear = 1e9; for (let k = 1; k < 10; k++) { const u = k / 10, x = c.x + (p.x - c.x) * u, z = c.z + (p.z - c.z) * u, y = c.y + (py + 1 - c.y) * u; clear = Math.min(clear, y - gy(x, z)); } const sc = Math.min(clear, 6) * 3 - Math.max(0, c.y - py - up) * 0.6 + Math.cos(a - 4.4) * 2; if (sc > bs) { bs = sc; best = a; } } return orbit({ x: p.x, y: py, z: p.z }, best - drift / 2, best + drift / 2, d, d1, up, up * 0.85, null, lab); };
    const toDoor = (p) => { const dx = door.x - p.x, dz = door.z - p.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l }; };
    const aD = toDoor(aP), gD = toDoor(gate), gY = gate.y != null ? gate.y : aP.y;
    // the altar is seen from deep inside the shrine, the gateway side, so the closed door is behind it and not in the way
    const agl = Math.hypot(gate.x - aP.x, gate.z - aP.z), aG = agl > 0.5 ? { x: (gate.x - aP.x) / agl, z: (gate.z - aP.z) / agl } : { x: -aD.x, z: -aD.z }, aGd = agl > 0.5 ? Math.min(3.8, Math.max(2.2, agl * 0.72)) : 3;                                                               // the bearing the temple faces
    return {
      gp, door,
      lines: [
        // 0  the door, and what stands in it
        [{ dur: 6, cam: (k) => out2(13 - 3.5 * k, 1.5 + 0.4 * k), look: () => chest, fov: 46, glare: 1 }],
        // 1  "Who are you? Why have you come?"  low, looking up at it
        [{ dur: 5, cam: (k) => side(7.4 - 0.8 * k, 2.4, 1.0), look: () => head.clone().add(new V3(0, -1.1, 0)), fov: 44 }],
        // 2  his answer: the soldier, from beside the spirit
        [{ dur: 8, cam: (k) => side(2.6 + 0.6 * k, -2.2, fY + hY - 0.6), look: () => out2(9, 1.6), fov: 40 }],
        // 3  "Long before your soldiers came..."  the island from the air
        [{ dur: 12, far: 1, cam: (k) => around(ic, 0.9 + 0.3 * k, isl.R * 1.2, 250 - 30 * k), look: () => new V3(ic.x, 20, ic.z), fov: 50, lab: 'The island' }],
        // 4  "...the centre point of the universe"  the temple
        [{ dur: 14, cam: (k) => around({ x: tp.x, y: door.y, z: tp.z }, tAng + 0.75 - 0.6 * k, 62 - 10 * k, 3 + 6 * k), look: () => new V3(tp.x, door.y - 2, tp.z), fov: 48, lab: 'The temple' }],
        // 5  "They drove the villagers from their homes"  the village
        [vil ? { dur: 9, fov: 50, ...see(vil, 34, 9, 'The village') } : { dur: 8, cam: (k) => around(ic, 1.4, isl.R, 160), look: () => new V3(ic.x, 20, ic.z), fov: 50 }],
        // 6  "...learned to open doors in time"  the barracks
        [bar ? { dur: 9, fov: 50, ...see(bar, 52, 16, 'Site 7') } : { dur: 8, cam: (k) => around(ic, 1.9, isl.R, 160), look: () => new V3(ic.x, 20, ic.z), fov: 50 }],
        // 7  "They began to break this temple"  the gateway
        [{ dur: 9, cam: (k) => new V3(gate.x + gD.x * (5.2 - 1.4 * k), gY - 0.5, gate.z + gD.z * (5.2 - 1.4 * k)), look: () => new V3(gate.x, gY, gate.z), fov: 58, lab: 'The portal' }],
        // 8  "So the guardians woke"  the dark of the jungle
        [jun ? { dur: 10, ...see({ x: jun.x, z: jun.z }, 75, 26, 'The guardians', 0.2), fov: 38 } : { dur: 8, cam: (k) => around(ic, 2.4, isl.R, 160), look: () => new V3(ic.x, 20, ic.z), fov: 50 }],
        // 9  "We raised a barrier around the island"  far out, over the sea
        [{ dur: 12, far: 1, cam: (k) => around(ic, 2.6 + 0.25 * k, isl.R * 1.7, 120 + 30 * k), look: () => new V3(ic.x, 25, ic.z), fov: 46, lab: 'The barrier' }],
        // 10 "The guardians will come for you too."  the mask, and no face in it
        [{ dur: 6, cam: (k) => side(5.4 - 0.7 * k, -1.0, fY + hY - 0.3), look: () => head.clone().add(new V3(0, -0.2, 0)), fov: 30 }],
        // 11 "Then help me."
        [{ dur: 5, cam: (k) => side(7.4 - 0.6 * k, 2.4, 1.0), look: () => head.clone().add(new V3(0, -1.1, 0)), fov: 42 }],
        // 12 "Burn what your army built"  the barracks again
        [bar ? { dur: 8, fov: 48, ...see(bar, 40, 10, 'The price') } : { dur: 8, cam: (k) => out2(13, 3), look: () => chest, fov: 46 }],
        // 13 "I give you my word."
        [{ dur: 6, cam: (k) => side(2.2 + 0.4 * k, -2.4, fY + hY - 0.7), look: () => out2(9, 1.6), fov: 38 }],
        // 14 "...six crystals"  the altar
        [{ dur: 9, cam: (k) => new V3(aP.x + aG.x * (aGd - 0.5 * k) - aG.z * (0.9 - 0.5 * k), aP.y + 1.9, aP.z + aG.z * (aGd - 0.5 * k) + aG.x * (0.9 - 0.5 * k)), look: () => new V3(aP.x, aP.y + 0.6, aP.z), fov: 62, lab: 'The altar' }],
        // 15 Water and Land
        [lh && { lab: 'Water · the lighthouse', beam: lhTop, cam: (k) => around(lhTop, 2.2 + 0.35 * k, 46, -6 + 5 * k), look: () => new V3(lh.x, lhTop.y - 9, lh.z) },
          vil && see(vil, 30, 8, 'Land · the village')].filter(Boolean).map((s2) => ({ dur: 4.2, fov: 52, ...s2 })),
        // 16 Soul and the three pieces of Fire
        [gra && see(gra, 26, 7, 'Soul · the graveyard'), fir && see(fir, 40, 14, 'Fire · the volcano'), col && see(col, 30, 8, 'Fire · the colossus'), cln && see(cln, 34, 9, 'Fire · the colonnade')].filter(Boolean).map((s2) => ({ dur: 3.0, fov: 52, ...s2 })),
        // 17 Dark and Unified
        [cave && see({ x: (P.cave || cave).x, z: (P.cave || cave).z }, 30, 6, 'Dark · the caves'), jun && { ...see({ x: jun.x, z: jun.z }, 75, 26, 'Unified · the jungle', 0.2), fov: 38 }].filter(Boolean).map((s2) => ({ dur: 4.0, fov: 52, ...s2 })),
        // 18 "Then the door will open, but not to your world."  from behind it, out over everything
        [{ dur: 9, cam: (k) => out2(-1 + 5 * k, 11 + 9 * k), look: (k) => new V3(gp.x + door.nx * 400, gp.y - 40 + 25 * k, gp.z + door.nz * 400), fov: 56 }],
        // 19 "Go, soldier."  it lets him go
        [{ dur: 13, cam: (k) => out2(8.5 + 5 * k, 1.75), look: () => chest, fov: 44, fade: 1 }],
      ],
    };
  }

  let beam = null;
  const showBeam = (p) => {
    if (beam) { scene.remove(beam); beam.geometry.dispose(); beam = null; }
    if (!p) return; const y = p.y != null ? p.y : gy(p.x, p.z);
    beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 90, 14, 1, true), beamM); beam.position.set(p.x, y + 45, p.z); beam.frustumCulled = false; scene.add(beam);
  };

  out.begin = () => {
    if (F) return;
    if (!guide) guide = buildGuide(); const S = guide.headY ? shots(guide.headY, guide.floatY) : shots(4.05 - 0.55, 0.55);
    const gp = S.gp, d = S.door; guide.root.position.set(gp.x, gp.y, gp.z); guide.root.userData.y0 = gp.y; guide.root.rotation.y = Math.atan2(d.nx, d.nz); scene.add(guide.root);
    F = { S, li: -1, si: 0, t: 0, st: 0, T: 0, keep: { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch, fov: camera.fov, far: camera.far, hours: game.sky.hours, wx: game.sky.weatherTarget, third: player.third }, white: null };
    game.sky.setHours(15.8); game.sky.setWeather(0.05); game.sky.weather = Math.min(game.sky.weather, 0.2); game.sky.paused = true;
    player.cine = true; game.cine = true; document.body.classList.add('cine'); out.on = true;
    try { camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.065, innerWidth, innerHeight); } catch (e) { /* frame the subject in the band between the bars */ }
    const w = document.createElement('div'); w.style.cssText = 'position:fixed;inset:0;z-index:59;pointer-events:none;opacity:1;transition:opacity 2.6s ease-out;background:radial-gradient(circle at 50% 46%,#fffdf2 0%,#fff3c4 40%,#ffd97a 100%)'; document.body.appendChild(w); F.white = w;
    requestAnimationFrame(() => requestAnimationFrame(() => { w.style.opacity = '0'; }));
  };
  out.shot = (li) => { if (!F) out.begin(); if (!F.S.lines[li]) li = F.S.lines.length - 1; F.li = li; F.si = -1; F.st = 0; F.t = 0; F.k = 1; };
  /** the spoken line turned out to last T seconds: its shots slow down or speed up to fill it, so the camera never stops dead and every place is shown */
  out.stretch = (T) => { if (!F || F.li < 0 || !(T > 0) || !isFinite(T)) return; const L = F.S.lines[F.li], tot = L.reduce((a, q) => a + (q.dur || 0), 0); if (tot > 0) F.k = Math.max(0.5, Math.min(3, T / tot)); };
  out.seek = (li, t) => { if (!F || F.li !== li) out.shot(li); F.t = t; };                 // tests: jump to a moment of the film
  out.end = () => {
    if (!F) return; const k = F.keep;
    if (guide) scene.remove(guide.root); showBeam(null); setLabel('');
    if (F.white) F.white.remove();
    camera.clearViewOffset(); camera.fov = player.baseFov || k.fov; camera.far = k.far; camera.updateProjectionMatrix();
    player.pos.set(k.x, k.y, k.z); player.yaw = k.yaw; player.pitch = k.pitch; if (player.vel) player.vel.set(0, 0, 0);
    game.sky.paused = false; game.sky.setHours(k.hours); game.sky.setWeather(k.wx || 0);
    player.cine = false; game.cine = false; game.godLook = false; document.body.classList.remove('cine'); out.on = false; F = null;
    if (game.setWorld) game.setWorld(0, k.x, k.z);
  };
  const _l = new V3();
  out.update = (dt) => {
    if (!F || F.li < 0) return;
    const L = F.S.lines[F.li]; F.t += dt / (F.k || 1); F.T += dt;
    // which sub-shot of this line
    let acc = 0, si = L.length - 1; for (let i = 0; i < L.length; i++) { if (F.t < acc + L[i].dur || i === L.length - 1) { si = i; break; } acc += L[i].dur; }
    const s = L[si], k = Math.min(1, (F.t - acc) / s.dur), e = k * (2 - k) * 0.85 + k * 0.15;                // ease out, never quite still
    if (si !== F.si) { F.si = si; setLabel(s.lab || ''); showBeam(s.beam || null); const c0 = s.cam(0); if (game.setWorld) game.setWorld(0, c0.x, c0.z); F.far = !!s.far; }
    { const f = s.fov || 50; if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } }
    const c = s.cam(e); lift(c, 1.2); camera.position.copy(c); _l.copy(s.look(e)); camera.lookAt(_l);
    player.pos.set(c.x, c.y, c.z); if (player.vel) player.vel.set(0, 0, 0);
    if (guide) { guide.update(F.T, s.fade ? 1 + 2.5 * sm(0.55, 1, k) : 1); guide.root.visible = true; }
    game.godLook = GOD_LINES.has(F.li);                                  // where it is on screen the day goes dark round it, and it is the light
    if (beam) beam.material.opacity = 0.42 + 0.12 * Math.sin(F.T * 2.2);
    if (s.fade && F.white) { F.white.style.transition = 'none'; F.white.style.opacity = String(sm(0.72, 1, k) * 0.96); }
  };
  return out;
}
