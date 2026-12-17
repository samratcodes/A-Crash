// The cargo plane of the opening cinematic and the title screen: a four-engine, high-wing turboprop freighter (Hercules class) built from
// lofted surfaces - a drooped radome nose, a round pressure hull with an upswept rear ramp, tapered aerofoil wings and tail, four nacelles
// with twisted four-blade propellers, underwing tanks and the landing-gear fairings low on the hull.
// Nose towards +z, up +y, +x is the port (left) wing. 30 m long, 40 m span.
// buildPlane() returns { root, bank, tail, props, eng, ramp }: `bank` rolls, `tail` is the rear hull + empennage (it breaks off in the crash),
// props = [{ g, rate, ph }] spin about z, eng = [{ x, g, burning, hurt }] (fire and smoke are emitted at each engine group).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { skin, skinGeo, glassy } from './skin.js';

const DEG = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;

// hull sections: [z, half-width, half-height, centre height]
const HULL = [
  [14.0, 0.06, 0.06, -0.55], [13.75, 0.38, 0.38, -0.52], [13.3, 0.72, 0.74, -0.46], [12.6, 1.14, 1.2, -0.36], [11.8, 1.52, 1.62, -0.24],
  [10.8, 1.86, 1.95, -0.12], [9.6, 2.08, 2.12, -0.04], [8.4, 2.15, 2.15, 0], [-5, 2.15, 2.15, 0], [-7.5, 2.02, 1.86, 0.27],
  [-10, 1.72, 1.42, 0.68], [-12.5, 1.25, 0.95, 1.12], [-14.5, 0.78, 0.55, 1.45], [-15.8, 0.36, 0.3, 1.62], [-16.2, 0.05, 0.05, 1.66],
];
const BREAK_Z = -5;   // where the tail section separates
const RAMP_Z0 = -7.0, RAMP_Z1 = -11.6;   // the loading ramp's run under the upswept tail (hinge at the end of the cargo floor)

function sectionAt(table, z) {
  if (z >= table[0][0]) return table[0];
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i], b = table[i + 1];
    if (z <= a[0] && z >= b[0]) { const t = (a[0] - z) / ((a[0] - b[0]) || 1); return [z, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; }
  }
  return table[table.length - 1];
}

/** a skin lofted over the sections of `table` between z0 (front) and z1 (back). a0..a1 = the arc covered, in degrees (0 = +x side, 90 = top);
 *  grow = pushed out by this much (paint bands and glazing sit just above the hull); zOff is subtracted from z; flat = how flat the belly is */
function loft(table, z0, z1, { a0 = 0, a1 = 360, seg = 32, step = 0.4, grow = 0, zOff = 0, flat = 0.94 } = {}) {
  const zs = [];
  for (let z = z0; z > z1 + 1e-6; z -= step) zs.push(z);
  zs.push(z1);
  for (const k of table) if (k[0] < z0 - 1e-6 && k[0] > z1 + 1e-6) zs.push(k[0]);
  zs.sort((p, q) => q - p);
  const rings = zs.filter((z, i) => i === 0 || Math.abs(z - zs[i - 1]) > 1e-4);
  const closed = a1 - a0 >= 359.9, n = closed ? seg : seg + 1, pos = [], idx = [];
  for (const z of rings) {
    const s = sectionAt(table, z);
    for (let j = 0; j < n; j++) {
      const a = (a0 + (a1 - a0) * (j / seg)) * DEG, sn = Math.sin(a);
      pos.push((s[1] + grow) * Math.cos(a), s[3] + (s[2] + grow) * sn * (sn < 0 ? flat : 1), z - zOff);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < (closed ? seg : seg); j++) {
    const j1 = closed ? (j + 1) % seg : j + 1, p = i * n + j, q = i * n + j1, r = (i + 1) * n + j, s = (i + 1) * n + j1;
    idx.push(p, r, q, q, r, s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// aerofoil outline (x: 0 leading edge .. 1 trailing edge; y for a thickness of 1), upper surface first, then back along the lower one
const FOIL = (() => {
  const n = 10, up = [], lo = [];
  for (let i = 0; i <= n; i++) {
    const x = 0.5 * (1 - Math.cos(Math.PI * i / n)), t = 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    up.push([x, t]); lo.push([x, -t]);
  }
  return [...up, ...lo.reverse().slice(1, -1)];
})();

/** a wing / tail surface lofted through sections [{ x: span position, le: z of the leading edge, chord, y, th: thickness ratio }] */
function surface(sections, camber = 0.02) {
  const m = FOIL.length, pos = [], idx = [];
  for (const s of sections) for (const [fx, fy] of FOIL) pos.push(s.x, s.y + s.chord * (fy * s.th + camber * 4 * fx * (1 - fx)), s.le - s.chord * fx);
  for (let i = 0; i < sections.length - 1; i++) for (let j = 0; j < m; j++) {
    const j1 = (j + 1) % m, p = i * m + j, q = i * m + j1, r = (i + 1) * m + j, s = (i + 1) * m + j1;
    idx.push(p, r, q, q, r, s);
  }
  for (const end of [0, sections.length - 1]) {        // close both ends
    const s = sections[end], c = pos.length / 3; pos.push(s.x, s.y, s.le - s.chord * 0.45);
    for (let j = 0; j < m; j++) idx.push(c, end * m + j, end * m + (j + 1) % m);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** one propeller blade along +y: a paddle that narrows at the root and the tip and twists from root to tip */
function bladeGeo(r0 = 0.22, r1 = 2.05) {
  const g = new THREE.BoxGeometry(0.4, r1 - r0, 0.06, 2, 10, 1).translate(0, (r0 + r1) / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getY(i) - r0) / (r1 - r0), w = lerp(0.55, 1, Math.min(1, u * 2.6)) * (u > 0.78 ? 1 - (u - 0.78) * 2.4 : 1), a = lerp(58, 20, u) * DEG;
    const x = p.getX(i) * w, z = p.getZ(i);
    p.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), p.getY(i), x * Math.sin(a) + z * Math.cos(a));
  }
  g.computeVertexNormals(); return g;
}

const NACELLE = [[3.3, 0.3, 0.3, 0], [3.1, 0.48, 0.48, 0], [2.6, 0.6, 0.6, 0], [1.0, 0.64, 0.64, 0], [-1.0, 0.6, 0.6, 0.04], [-2.6, 0.42, 0.42, 0.14], [-3.6, 0.2, 0.2, 0.22], [-4.0, 0.04, 0.04, 0.24]];
const SPINNER = [[4.15, 0.03, 0.03, 0], [3.95, 0.2, 0.2, 0], [3.6, 0.3, 0.3, 0], [3.3, 0.32, 0.32, 0]];
const SCOOP = [[3.25, 0.2, 0.14, -0.52], [2.9, 0.3, 0.2, -0.56], [1.6, 0.3, 0.2, -0.56], [0.7, 0.1, 0.05, -0.5]];
const TANK = [[3.4, 0.04, 0.04, 0], [2.9, 0.38, 0.38, 0], [1.8, 0.55, 0.55, 0], [-1.2, 0.55, 0.55, 0], [-2.6, 0.36, 0.36, 0], [-3.4, 0.05, 0.05, 0]];
const POD = [[4.2, 0.05, 0.05, 0], [3.4, 0.36, 0.5, 0], [2.0, 0.62, 0.85, 0], [-2.0, 0.62, 0.85, 0], [-3.6, 0.36, 0.5, 0], [-4.6, 0.05, 0.05, 0]];

// (the airliner that stood in for the transport during the airline version of the story: profile tables kept for reference)
const JET = [
  [14.0, 0.05, 0.05, -0.38], [13.75, 0.42, 0.4, -0.36], [13.2, 0.88, 0.82, -0.3], [12.3, 1.36, 1.3, -0.2], [11.1, 1.72, 1.7, -0.1], [9.7, 1.9, 1.9, -0.03],
  [8.4, 1.98, 1.98, 0], [-6.5, 1.98, 1.98, 0], [-9.5, 1.84, 1.78, 0.18], [-12.5, 1.46, 1.36, 0.5], [-15.2, 0.98, 0.88, 0.88], [-17.3, 0.5, 0.44, 1.16], [-18.2, 0.06, 0.06, 1.26],
];
const JNAC = [[2.45, 0.9, 0.9, 0], [2.3, 1.0, 1.0, 0], [1.2, 1.08, 1.08, 0], [-0.6, 1.02, 1.02, 0], [-1.7, 0.8, 0.8, 0], [-2.3, 0.62, 0.62, 0]];
const JCORE = [[-1.6, 0.55, 0.55, 0], [-2.5, 0.48, 0.48, 0], [-3.1, 0.3, 0.3, 0], [-3.6, 0.04, 0.04, 0]];
// ---- markings: the army roundel, the word ARMY and the stencilled serial, drawn once and shared
let MARK = null;
function markings() {
  if (MARK) return MARK;
  const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const roundel = mk(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128); g.fillStyle = '#1d2a1c'; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c9c2a4'; g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1d2a1c'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 18 : 44; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.closePath(); g.fill();
  });
  const text = (lines, w, h, col) => mk(w, h, (g) => { g.clearRect(0, 0, w, h); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [t, sz, y] of lines) { g.font = '700 ' + sz + 'px Arial'; g.fillText(t, w / 2, y); } });
  MARK = { roundel, army: text([['ARMY', 92, 64]], 512, 128, '#1a2018'), serial: text([['RAVEN 6', 74, 52], ['20-0466', 44, 112]], 512, 140, '#1a2018') };
  return MARK;
}
/** a painted marking: a thin plane laid just off the skin, facing along `ry` (and tipped by rx) */
function decal(p, tex, w, h, x, y, z, ry = 0, rx = 0, flip = false) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.92, roughness: 0.9, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); if (flip) m.scale.x = -1; p.add(m); return m;
}

// ---- the army transport: a four-engine, high-wing turboprop freighter (Hercules class) in matt grey-green: no airline windows, a few troop
// portholes, roundels on the hull and wings, ARMY on the nose and the serial on the fin. healthy: all four engines running (the air base and
// the flight); otherwise the outer port engine is the one that burns. `ramp` is the rear loading ramp: ramp.userData.open(0..1) lowers it.
export function buildPlane({ healthy = false } = {}) {
  const root = new THREE.Group(), bank = new THREE.Group(), tail = new THREE.Group(); root.add(bank); bank.add(tail);
  const M = (c, r, m, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide, ...o });
  const paint = skin(M(0x6d7366, 0.78, 0.22)), paintD = skin(M(0x4c5149, 0.82, 0.25)), stripe = skin(M(0x3b4038, 0.85, 0.2)), glass = glassy(M(0x0a1822, 0.08, 0.9));      // panelled, weathered paint; glazing that shows the sky
  const black = M(0x1b1d1f, 0.8, 0.3), burnt = M(0x141211, 0.95, 0.1), propM = M(0x232527, 0.6, 0.45), metal = M(0x9a9e9f, 0.45, 0.7);
  const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
  const MK = markings();
  // ---- forward and centre hull
  add(bank, loft(HULL, 14.0, BREAK_Z), paint);
  add(bank, loft(HULL, 14.0, 13.15, { grow: 0.012 }), black);                                   // radome
  add(bank, loft(HULL, 11.5, BREAK_Z, { a0: 205, a1: 335, seg: 14, grow: 0.012 }), paintD);    // darker belly
  add(bank, loft(HULL, 12.45, 11.55, { a0: 22, a1: 158, seg: 16, grow: 0.02, step: 0.3 }), glass);                                // windscreen
  for (const [a0, a1] of [[20, 56], [124, 160]]) add(bank, loft(HULL, 11.55, 10.5, { a0, a1, seg: 5, grow: 0.02, step: 0.3 }), glass);   // side windows
  for (const s of [-1, 1]) {
    for (const z of [6.4, 0.2, -3.6]) { const w = add(bank, new THREE.CircleGeometry(0.2, 14), glass, s * 2.158, 0.55, z); w.rotation.y = s * Math.PI / 2; }   // troop portholes
    add(bank, new THREE.PlaneGeometry(0.95, 1.85), paintD, s * 2.165, -0.3, 9.2).rotation.y = s * Math.PI / 2;                                                // crew door
    add(bank, loft(POD, 4.2, -4.6, { seg: 14, flat: 1 }), paintD, s * 2.0, -1.42, -1.0);         // landing-gear fairing
    decal(bank, MK.roundel, 1.3, 1.3, s * 2.19, 0.35, -2.2, s * Math.PI / 2);
    decal(bank, MK.army, 2.4, 0.6, s * 2.18, 0.95, 4.6, s * Math.PI / 2);
  }
  add(bank, loft([[7.2, 0.3, 0.1, 2.0], [6.2, 2.0, 0.42, 2.02], [1.0, 2.1, 0.46, 2.02], [-1.6, 0.5, 0.12, 2.0]], 7.2, -1.6, { seg: 16, flat: 1 }), paint);   // wing-root fairing
  // ---- wings, nacelles, propellers, tanks
  const wingY = (x) => 2.05 + Math.max(0, x - 6.6) / 13.6 * 0.4;
  const props = [], eng = [];
  for (const s of [-1, 1]) {
    const w = add(bank, surface([{ x: 0, le: 5.3, chord: 5.0, y: 2.05, th: 0.16 }, { x: 6.6, le: 5.3, chord: 5.0, y: 2.05, th: 0.16 }, { x: 20.2, le: 4.75, chord: 2.6, y: 2.45, th: 0.13 }]), paint);
    w.scale.x = s;
    decal(bank, MK.roundel, 1.6, 1.6, s * 15.6, wingY(15.6) + 0.14, 3.3, 0, -Math.PI / 2);
    add(bank, new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: s > 0 ? 0xff3524 : 0x35ff6a }), s * 20.2, 2.45, 3.6);   // navigation light
    add(bank, loft(TANK, 3.4, -3.4, { seg: 14, flat: 1 }), paint, s * 7.8, 0.92, 3.0);
    add(bank, new THREE.BoxGeometry(0.14, 0.62, 2.8), paintD, s * 7.8, 1.6, 3.0);
    for (const ax of [5.2, 10.4]) {
      const x = s * ax, g = new THREE.Group(); g.position.set(x, wingY(ax) - 1.05, 4.9); bank.add(g);
      const burning = !healthy && x === 10.4, hurt = !healthy && x === 5.2;
      add(g, loft(NACELLE, 3.3, -4.0, { seg: 16, flat: 1 }), burning ? burnt : paintD);
      add(g, new THREE.TorusGeometry(0.31, 0.03, 6, 16), black, 0, 0, 3.3);
      add(g, loft(SCOOP, 3.25, 0.7, { seg: 10, flat: 1 }), burning ? burnt : paintD);
      add(g, new THREE.CircleGeometry(0.19, 10), black, 0, -0.52, 3.26);
      add(g, loft(SPINNER, 4.15, 3.3, { seg: 14, flat: 1, step: 0.15 }), burning ? burnt : metal);
      const pr = new THREE.Group(); pr.position.z = 3.6; g.add(pr);
      if (!burning) {
        const bg = bladeGeo();
        for (let b = 0; b < 4; b++) add(pr, bg, propM).rotation.z = b * Math.PI / 2 + 0.3;
        add(pr, new THREE.CircleGeometry(2.05, 28), new THREE.MeshBasicMaterial({ color: 0x1b1d1f, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0.05);
        props.push({ g: pr, rate: hurt ? 12 : 55, ph: Math.random() * 6 });
      } else {                                                                                   // the burning engine keeps two bent stubs
        const bg = bladeGeo(0.22, 1.0);
        for (let b = 0; b < 2; b++) add(pr, bg, burnt).rotation.z = b * 2.2 + 0.9;
        props.push({ g: pr, rate: 3, ph: 0 });
      }
      eng.push({ x, g, burning, hurt });
    }
  }
  // ---- tail section: upswept rear hull with the loading ramp, fin and tailplane (breaks off in the crash)
  tail.position.set(0, 0, BREAK_Z);
  const shut = tailParts(tail, { paint, paintD, stripe }, add);
  for (const s of [-1, 1]) decal(tail, MK.serial, 2.4, 0.66, s * 0.3, 1.7 + 3.2, -11.0 - BREAK_Z, s * Math.PI / 2);
  // the rear loading ramp: hinged at the end of the cargo floor. Shut, it is the hull's own ramp panel; open, the panel goes, the ramp leaf
  // swings down to the ground and the dark of the hold shows behind it
  const inner = add(tail, loft(HULL, BREAK_Z + 0.2, -15.9, { grow: -0.07, zOff: BREAK_Z, seg: 24 }), new THREE.MeshBasicMaterial({ color: 0x0b0c0d, side: THREE.BackSide })); inner.visible = false;
  const ramp = new THREE.Group(); ramp.position.set(0, -1.52, RAMP_Z0 - BREAK_Z); tail.add(ramp); ramp.visible = false;
  { const deck = M(0x3a3e37, 0.85, 0.35), L = RAMP_Z0 - RAMP_Z1;
    add(ramp, new THREE.BoxGeometry(2.8, 0.14, L), paintD, 0, 0, -L / 2); add(ramp, new THREE.BoxGeometry(2.6, 0.02, L - 0.2), deck, 0, 0.08, -L / 2);
    for (let k = 0; k < 9; k++) add(ramp, new THREE.BoxGeometry(2.5, 0.03, 0.06), black, 0, 0.1, -0.4 - k * (L - 0.6) / 8);
    for (const s of [-1, 1]) add(ramp, new THREE.BoxGeometry(0.12, 0.3, L), paintD, s * 1.35, 0.1, -L / 2); }
  ramp.userData.open = (k) => { const o = k > 0.01; ramp.visible = inner.visible = o; shut.visible = !o; ramp.rotation.x = -k * 0.29; };
  root.traverse((o) => { o.frustumCulled = false; });
  skinGeo(root);
  return { root, bank, tail, props, eng, ramp };
}

/** the rear hull, fin and tailplane, built around the break (local z = 0 at the break, running back to -11.2) */
function tailParts(tail, { paint, paintD, stripe }, add) {
  const T = -BREAK_Z;   // add to a plane z to get the tail-local z
  add(tail, loft(HULL, BREAK_Z, RAMP_Z0, { zOff: BREAK_Z }), paint);
  add(tail, loft(HULL, RAMP_Z0, RAMP_Z1, { a0: 318, a1: 582, seg: 26, zOff: BREAK_Z }), paint);                                    // round the top, over the ramp
  add(tail, loft(HULL, RAMP_Z1, -16.2, { zOff: BREAK_Z }), paint);
  const shut = add(tail, loft(HULL, RAMP_Z0, RAMP_Z1, { a0: 222, a1: 318, seg: 10, zOff: BREAK_Z }), paintD);                     // the loading ramp, shut
  add(tail, loft(HULL, BREAK_Z, RAMP_Z0, { a0: 222, a1: 318, seg: 10, grow: 0.012, zOff: BREAK_Z }), paintD);                      // the dark belly band, ahead of it
  add(tail, loft(HULL, RAMP_Z1, -13.6, { a0: 222, a1: 318, seg: 10, grow: 0.012, zOff: BREAK_Z }), paintD);                       // and the cargo door behind it
  for (const [a0, a1] of [[-7, 5], [175, 187]]) add(tail, loft(HULL, BREAK_Z, -9.5, { a0, a1, seg: 3, grow: 0.02, zOff: BREAK_Z }), stripe);
  const finAt = (h, grow = 0) => ({ x: h, le: lerp(-8.2, -12.4, h / 7) + grow, chord: lerp(6.4, 2.9, h / 7) + grow * 2, y: 0, th: 0.11 * (grow ? 1.1 : 1) });
  const upright = (geo, mat) => add(tail, geo.rotateZ(Math.PI / 2), mat, 0, 1.7, T);
  upright(surface([finAt(0), finAt(7)], 0), paint);
  upright(surface([finAt(4.5, 0.02), finAt(5.9, 0.02)], 0), stripe);                                                               // tail band
  upright(surface([{ x: -0.1, le: -4.6, chord: 4.6, y: 0, th: 0.05 }, { x: 1.7, le: -8.6, chord: 0.5, y: 0, th: 0.05 }], 0), paint);   // dorsal fin
  for (const s of [-1, 1]) add(tail, surface([{ x: 0, le: -11.6, chord: 4.4, y: 1.95, th: 0.11 }, { x: 8.0, le: -13.2, chord: 2.1, y: 1.95, th: 0.1 }], 0), paint, 0, 0, T).scale.x = s;
  return shut;
}

/** The same aircraft after the crash, for the wreck on the island: belly on the ground (y = -2 is ground level), the hull intact from the nose
 *  back to an open break 11 m behind the wing (the way in), a gash torn in one shoulder, one wing snapped off and lying beside it, the outer
 *  engine burnt out, and the tail section thrown clear with its fin still standing. Same frame as buildPlane: nose +z, up +y. */
// ---- the hold of the wreck, dressed as a transport's hold is: a rib every 55 cm, quilted insulation between them, pipes and cable runs and
// the static lines along the roof, caged lights (most dead, one red emergency lamp still burning), a treadplate deck with two roller
// tracks and its tie-down rings. Where the roof tore open on the starboard shoulder the ribs end in torn stubs, the insulation and the
// cables hang down into the hold, and daylight falls in. Wreck frame: nose +z, port +x, up +y; the deck is at y = -1.1.
const canvasTex = (w, h, draw, rep = [1, 1]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t; };
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
function quiltTex() {
  return canvasTex(256, 256, (x, w, h) => {
    // a padded blanket in squares, each square stitched corner to corner: pale grey-green cloth, a soft shadow down every seam, and the
    // smoke of the fire darkening it from above
    x.fillStyle = '#a9ad9d'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x0 = i * 64, y0 = j * 64, gr = x.createLinearGradient(x0, y0, x0 + 64, y0 + 64);
      gr.addColorStop(0, '#b8bcad'); gr.addColorStop(0.5, '#a3a797'); gr.addColorStop(1, '#8b8f80'); x.fillStyle = gr; x.fillRect(x0, y0, 64, 64);
      x.strokeStyle = 'rgba(70,72,62,.5)'; x.lineWidth = 1.5; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(x0 + 4, y0 + 4); x.lineTo(x0 + 60, y0 + 60); x.moveTo(x0 + 60, y0 + 4); x.lineTo(x0 + 4, y0 + 60); x.stroke(); x.setLineDash([]);
      x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(x0 + 3, y0 + 3, 58, 3); }
    x.strokeStyle = 'rgba(48,50,43,.8)'; x.lineWidth = 3; for (let v = 0; v <= 256; v += 64) { x.beginPath(); x.moveTo(v, 0); x.lineTo(v, h); x.stroke(); x.beginPath(); x.moveTo(0, v); x.lineTo(w, v); x.stroke(); }
    const sm = x.createLinearGradient(0, 0, w, 0); sm.addColorStop(0, 'rgba(30,26,22,.18)'); sm.addColorStop(0.5, 'rgba(30,26,22,.04)'); sm.addColorStop(1, 'rgba(30,26,22,.2)'); x.fillStyle = sm; x.fillRect(0, 0, w, h);
  });
}
function treadTex() {
  return canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#5d6163'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const cx = i * 16 + 8, cy = j * 16 + 8, a = (i + j) % 2 ? 0.6 : -0.6;
      x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = '#82878a'; x.fillRect(-6, -1.6, 12, 3.2); x.fillStyle = '#3e4143'; x.fillRect(-6, 1.6, 12, 1.2); x.restore(); }
    for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(20,18,15,${0.05 + rnd() * 0.12})`; x.beginPath(); x.arc(rnd() * w, rnd() * h, 3 + rnd() * 14, 0, Math.PI * 2); x.fill(); }
  });
}
/** a loft with texture coordinates: u along the arc and v along the hull, both in tiles of `tile` metres */
function loftUV(table, z0, z1, o = {}, tile = 0.55) {
  const g = loft(table, z0, z1, o), p = g.attributes.position, uv = new Float32Array(p.count * 2), { a0 = 0, a1 = 360, seg = 32 } = o, closed = a1 - a0 >= 359.9, n = closed ? seg : seg + 1;
  for (let i = 0; i < p.count; i++) { const j = i % n; uv[i * 2] = ((a0 + (a1 - a0) * (j / seg)) * DEG * 2.1) / tile; uv[i * 2 + 1] = p.getZ(i) / tile; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function dressHold(g) {
  const M = (c, r, m, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const quilt = M(0xa4a69b, 1, 0, { map: quiltTex(), side: THREE.DoubleSide }), frameM = M(0x5d6459, 0.65, 0.35), pipeM = M(0x8e9290, 0.45, 0.6), cableM = M(0x1c1e1f, 0.8, 0.1);
  const tread = M(0xa9abab, 0.7, 0.5, { map: treadTex() }), dark = M(0x2a2d2e, 0.7, 0.4), lensOn = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.5, 1.38, 1.15) }), lensOff = M(0x3a3c3a, 0.4, 0.1), redLamp = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.6, 0.18, 0.08) });
  tread.map.repeat.set(3.4 / 0.5, 19.4 / 0.5);
  const put = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.receiveShadow = true; g.add(m); return m; };
  const R0 = 2.15, FLAT = 0.94, at = (a, r) => { const sn = Math.sin(a * DEG); return [r * Math.cos(a * DEG), r * sn * (sn < 0 ? FLAT : 1)]; };
  const Z0 = 8.2, Z1 = -10.85, TEAR = [4, -9], torn = (z) => z < TEAR[0] && z > TEAR[1];
  const WH = [[14, R0, R0, 0], [-11, R0, R0, 0]];
  // insulation between the ribs: walls and roof, above the deck; none where the roof is gone
  put(loftUV(WH, Z0, TEAR[0], { a0: -33, a1: 213, seg: 40, grow: -0.075 }), quilt); put(loftUV(WH, TEAR[1], Z1, { a0: -33, a1: 213, seg: 40, grow: -0.075 }), quilt);
  put(loftUV(WH, TEAR[0], TEAR[1], { a0: -33, a1: 93, seg: 22, grow: -0.075 }), quilt); put(loftUV(WH, TEAR[0], TEAR[1], { a0: 168, a1: 213, seg: 8, grow: -0.075 }), quilt);
  // the ribs: square-section hoops standing in from the skin; across the tear they end in torn stubs bent out to the sky
  const ribs = [];
  const arc = (z, a0, a1, r = R0 - 0.13) => { const pts = []; for (let k = 0; k <= 18; k++) { const [x, y] = at(a0 + (a1 - a0) * k / 18, r); pts.push(new THREE.Vector3(x, y, z)); } return pts; };
  for (let z = Z0; z > Z1; z -= 0.55) {
    if (!torn(z)) ribs.push(arc(z, -33, 213));
    else { const e0 = 95 - 6 * rnd(), e1 = 165 + 6 * rnd(); ribs.push(arc(z, -33, e0)); ribs.push(arc(z, e1, 213));
      for (const [ae, sd] of [[e0, 1], [e1, -1]]) { const [x, y] = at(ae, R0 - 0.13), [x2, y2] = at(ae + sd * 9, R0 + 0.25); ribs.push([new THREE.Vector3(x, y, z), new THREE.Vector3(x2, y2, z + (rnd() - 0.5) * 0.2)]); } }
  }
  const ribGeo = ribs.map((pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length > 2 ? 28 : 2, 0.045, 4, false).rotateZ(0));
  put(mergeGeometries(ribGeo, false), frameM);
  // stringers: thin strips along the hull between the ribs
  for (const a of [-20, 20, 50, 130, 160, 200]) for (const [za, zb] of (a > 92 && a < 168 ? [[Z0, TEAR[0]], [TEAR[1], Z1]] : [[Z0, Z1]])) { const [x, y] = at(a, R0 - 0.09), L = za - zb;
    put(new THREE.BoxGeometry(0.03, 0.05, L), frameM, x, y, (za + zb) / 2, 0, 0, a * DEG); }
  // along the roof on the port side: a cable tray, three pipes and a bundle of cables; on the starboard side the same pipes, torn off at the tear
  { const [tx, ty] = at(78, R0 - 0.2); put(new THREE.BoxGeometry(0.32, 0.06, Z0 - Z1), dark, tx, ty, (Z0 + Z1) / 2, 0, 0, -12 * DEG); }
  for (const [a, r0] of [[62, 0.03], [67, 0.022], [72, 0.018]]) { const [x, y] = at(a, R0 - 0.16); put(new THREE.CylinderGeometry(r0, r0, Z0 - Z1, 8, 1).rotateX(Math.PI / 2), pipeM, x, y, (Z0 + Z1) / 2); }
  for (const [a, r0] of [[118, 0.03], [124, 0.022]]) for (const [za, zb, end] of [[Z0, TEAR[0] - 0.3, TEAR[0] - 0.3], [TEAR[1] + 0.4, Z1, TEAR[1] + 0.4]]) { const [x, y] = at(a, R0 - 0.16);
    put(new THREE.CylinderGeometry(r0, r0, za - zb, 8, 1).rotateX(Math.PI / 2), pipeM, x, y, (za + zb) / 2);
    const sd = end > 0 ? -1 : 1, bend = new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, end), new THREE.Vector3(x * 0.9, y - 0.25, end + sd * 0.35), new THREE.Vector3(x * 0.75, y - 0.75 - rnd() * 0.3, end + sd * 0.55)]);
    put(new THREE.TubeGeometry(bend, 10, r0, 8, false), pipeM); }
  { const pts = (z0, z1, sag = 0) => { const a = []; for (let k = 0; k <= 12; k++) { const u = k / 12, [x, y] = at(70 + Math.sin(u * 9) * 0.8, R0 - 0.24); a.push(new THREE.Vector3(x, y - sag * Math.sin(u * Math.PI), z0 + (z1 - z0) * u)); } return a; };
    for (const [z0, z1, s0] of [[Z0, 2.5, 0.05], [2.5, -3, 0.12], [-3, Z1, 0.07]]) put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts(z0, z1, s0)), 30, 0.04, 6, false), cableM); }
  // the static lines the paratroopers clip onto: the port one still taut, the starboard one snapped and hanging into the hold
  put(new THREE.CylinderGeometry(0.009, 0.009, Z0 - Z1, 5, 1).rotateX(Math.PI / 2), pipeM, 0.7, 1.62, (Z0 + Z1) / 2);
  for (const [za, zb] of [[Z0, 1.2], [Z1, -2.4]]) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.7, 1.62, za), new THREE.Vector3(-0.7, 1.55, (za * 2 + zb) / 3), new THREE.Vector3(-0.66, 0.9, zb + (za > 0 ? 0.6 : -0.6)), new THREE.Vector3(-0.6, 0.15, zb)]);
    put(new THREE.TubeGeometry(c, 24, 0.009, 5, false), pipeM); }
  // cables and insulation hanging down from the edges of the tear
  for (let k = 0; k < 7; k++) { const z = TEAR[0] - 0.8 - k * 1.7 - rnd() * 0.4, a = k % 2 ? 97 : 163, [x, y] = at(a, R0 - 0.1), L = 0.6 + rnd() * 1.0, sw = (rnd() - 0.5) * 0.4;
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, z), new THREE.Vector3(x * 0.92 + sw * 0.3, y - L * 0.5, z + sw * 0.2), new THREE.Vector3(x * 0.85 + sw, y - L, z + sw * 0.5)]), 10, 0.012 + rnd() * 0.01, 5, false), cableM); }
  for (const [z, a] of [[2.6, 97], [-0.9, 163], [-4.6, 98], [-7.6, 164]]) { const [x, y] = at(a, R0 - 0.09), w = 0.5, hgt = 0.7 + rnd() * 0.5, pg = new THREE.PlaneGeometry(w, hgt, 3, 6), pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) { const v = (pp.getY(i) + hgt / 2) / hgt; pp.setZ(i, Math.sin((1 - v) * 2.4) * 0.12 * (a > 130 ? -1 : 1)); }
    pg.translate(0, -hgt / 2, 0); pg.computeVertexNormals(); const m = put(pg, quilt, x * 0.97, y - 0.02, z, 0, Math.PI / 2, (a > 130 ? -1 : 1) * 0.25); m.material.side = THREE.DoubleSide; }
  // caged lights down the middle of the roof (only two still lit) and a red emergency lamp at each end
  for (const [z, on] of [[6.9, true], [4.1, false], [1.3, false], [-1.5, true], [-4.3, false], [-7.1, false], [-9.9, true]]) { const y = R0 - 0.16;
    put(new THREE.CylinderGeometry(0.13, 0.15, 0.07, 14), dark, 0, y, z); put(new THREE.CircleGeometry(0.11, 14), on ? lensOn : lensOff, 0, y - 0.037, z, Math.PI / 2);
    for (const r of [-1, 1]) put(new THREE.TorusGeometry(0.12, 0.008, 4, 14, Math.PI), dark, 0, y - 0.035, z + r * 0.04, 0, Math.PI / 2, 0); }
  for (const z of [7.6, -10.4]) { const [x, y] = at(28, R0 - 0.16); put(new THREE.SphereGeometry(0.06, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), redLamp, x, y, z, 0, 0, Math.PI / 2 + 28 * DEG); }
  // the deck: treadplate, two roller tracks and a row of tie-down rings either side and down the middle
  put(new THREE.PlaneGeometry(3.4, 19.4).rotateX(-Math.PI / 2), tread, 0, -1.094, -1.3);
  const rollers = [], rings = [];
  for (const x of [-0.58, 0.58]) { put(new THREE.BoxGeometry(0.15, 0.025, 19.2), dark, x, -1.085, -1.3); for (let z = 8.1; z > -10.8; z -= 0.3) rollers.push(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 8).rotateZ(Math.PI / 2).translate(x, -1.07, z)); }
  for (const x of [-1.28, 0, 1.28]) for (let z = 7.9; z > -10.6; z -= 0.55) rings.push(new THREE.TorusGeometry(0.035, 0.008, 4, 10).rotateX(Math.PI / 2).translate(x, -1.09, z));
  put(mergeGeometries(rollers, false), pipeM); put(mergeGeometries(rings, false), pipeM);
}

export function buildWreck() {
  const g = new THREE.Group();
  const M = (c, r, m, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide, ...o });
  const SOOT = { grime: 0.36, tone: 0.14, dark: 0.5 };
  const paint = skin(M(0x5f645a, 0.9, 0.12), SOOT), paintD = skin(M(0x41453e, 0.92, 0.15), SOOT), stripe = skin(M(0x33372f, 0.9, 0.08), SOOT), glass = glassy(M(0x06090c, 0.35, 0.5), 0.3);      // burnt out: soot-dark army paint
  const black = M(0x1b1d1f, 0.85, 0.2), burnt = M(0x191614, 1, 0.05), propM = M(0x232527, 0.7, 0.4), metal = M(0x8d9093, 0.5, 0.6), inner = M(0x4b5054, 0.9, 0.2);
  const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  const WH = HULL.filter((k) => k[0] >= BREAK_Z).concat([[-11, 2.15, 2.15, 0]]), END = -11;

  // hull: whole at the nose and the rear frame, torn open along one shoulder between them
  add(g, loft(WH, 14.0, 4), paint); add(g, loft(WH, 4, -9, { a0: 165, a1: 455, seg: 28 }), paint); add(g, loft(WH, -9, END), paint);
  inner.side = THREE.BackSide;                                                                                                // darker lining seen from inside; open where the hull is torn, so daylight falls in
  add(g, loft(WH, 13.9, 4, { grow: -0.05 }), inner); add(g, loft(WH, 4, -9, { a0: 165, a1: 455, seg: 28, grow: -0.05 }), inner); add(g, loft(WH, -9, END, { grow: -0.05 }), inner);
  dressHold(g);
  add(g, loft(WH, 14.0, 13.15, { grow: 0.012 }), black);
  add(g, loft(WH, 11.5, END, { a0: 205, a1: 335, seg: 14, grow: 0.012 }), paintD);
  for (const [a0, a1] of [[-7, 5], [175, 187]]) add(g, loft(WH, 10.2, END, { a0, a1, seg: 3, grow: 0.02 }), stripe);
  add(g, loft(WH, 12.45, 11.55, { a0: 22, a1: 158, seg: 16, grow: 0.02, step: 0.3 }), glass);
  for (const [a0, a1] of [[20, 56], [124, 160]]) add(g, loft(WH, 11.55, 10.5, { a0, a1, seg: 5, grow: 0.02, step: 0.3 }), glass);
  add(g, loft(WH, END + 0.9, END, { grow: 0.02 }), burnt);                                                                    // scorched rim of the break
  add(g, loft(WH, 4.4, 3.4, { a0: 60, a1: 200, seg: 10, grow: 0.02 }), burnt); add(g, loft(WH, -8.4, -9.4, { a0: 60, a1: 200, seg: 10, grow: 0.02 }), burnt);
  for (const s of [-1, 1]) {
    for (const z of [6.4, 0.2, -3.6, -7.4]) { const w = add(g, new THREE.CircleGeometry(0.2, 14), glass, s * 2.158, 0.55, z); w.rotation.y = s * Math.PI / 2; }
    add(g, loft(POD, 4.2, -4.6, { seg: 14, flat: 1 }), paintD, s * 2.0, -1.42, -1.0);
  }
  add(g, loft([[7.2, 0.3, 0.1, 2.0], [6.2, 2.0, 0.42, 2.02], [1.0, 2.1, 0.46, 2.02], [-1.6, 0.5, 0.12, 2.0]], 7.2, -1.6, { seg: 16, flat: 1 }), paint);

  // wings: the port wing is whole and sags, its outer engine burnt out; the starboard wing has snapped outboard of the inner engine
  const wingY = (x) => 2.05 + Math.max(0, x - 6.6) / 13.6 * 0.4;
  const nacelle = (x, s, dead, blades) => {
    const e = new THREE.Group(); e.position.set(s * x, wingY(x) - 1.05, 4.9); g.add(e);
    add(e, loft(NACELLE, 3.3, -4.0, { seg: 16, flat: 1 }), dead ? burnt : paintD); add(e, new THREE.TorusGeometry(0.31, 0.03, 6, 16), black, 0, 0, 3.3);
    add(e, loft(SCOOP, 3.25, 0.7, { seg: 10, flat: 1 }), dead ? burnt : paintD); add(e, loft(SPINNER, 4.15, 3.3, { seg: 14, flat: 1, step: 0.15 }), dead ? burnt : metal);
    const bg = bladeGeo(0.22, dead ? 1.0 : 2.05); blades.forEach((a, i) => { const b = add(e, bg, dead ? burnt : propM, 0, 0, 3.6); b.rotation.z = a; b.rotation.x = dead ? 0 : (i % 2 ? -0.35 : 0.25); });   // bent back by the ground
    return e;
  };
  const port = new THREE.Group(); port.rotation.z = -0.045; g.add(port);
  add(port, surface([{ x: 0, le: 5.3, chord: 5.0, y: 2.05, th: 0.16 }, { x: 6.6, le: 5.3, chord: 5.0, y: 2.05, th: 0.16 }, { x: 20.2, le: 4.75, chord: 2.6, y: 2.45, th: 0.13 }]), paint);
  add(port, surface([{ x: 8.6, le: 5.25, chord: 4.72, y: 2.12, th: 0.168 }, { x: 13.4, le: 5.05, chord: 3.8, y: 2.26, th: 0.156 }]), burnt);        // soot around the dead engine
  add(port, loft(TANK, 3.4, -3.4, { seg: 14, flat: 1 }), paint, 7.8, 0.92, 3.0); add(port, new THREE.BoxGeometry(0.14, 0.62, 2.8), paintD, 7.8, 1.6, 3.0);
  nacelle(5.2, 1, false, [0.3, 1.9, 3.4, 5.0]); nacelle(10.4, 1, true, [0.9, 3.1]);
  const stb = add(g, surface([{ x: 0, le: 5.3, chord: 5.0, y: 2.05, th: 0.16 }, { x: 6.6, le: 5.3, chord: 5.0, y: 2.05, th: 0.16 }, { x: 8.3, le: 5.25, chord: 4.72, y: 2.1, th: 0.16 }]), paint); stb.scale.x = -1;
  add(g, new THREE.BoxGeometry(0.5, 0.9, 4.6), burnt, -8.3, 2.1, 3.0);                                                           // torn spar where the wing let go
  nacelle(5.2, -1, false, [0.6, 2.2, 3.7, 5.3]);
  const lost = new THREE.Group(); lost.position.set(-13.5, -1.72, -3.5); lost.rotation.set(0.05, 0.5, -0.04); g.add(lost);          // the outer starboard wing, on the ground
  add(lost, surface([{ x: 0, le: 2.3, chord: 4.72, y: 0, th: 0.16 }, { x: 11.9, le: 1.75, chord: 2.6, y: 0, th: 0.13 }]), paint).scale.x = -1;
  add(lost, loft(NACELLE, 3.3, -4.0, { seg: 14, flat: 1 }), burnt, -2.1, -0.1, 1.9);


  // the tail section, thrown clear and leaning on one tailplane
  const tail = new THREE.Group(); tail.position.set(6.5, -0.25, -12.5); tail.rotation.set(0, -0.45, 0.42); g.add(tail);
  tailParts(tail, { paint, paintD, stripe }, add);
  add(tail, loft(HULL, BREAK_Z, BREAK_Z - 0.8, { grow: 0.02, zOff: BREAK_Z }), burnt);
  skinGeo(g);
  return g;
}
