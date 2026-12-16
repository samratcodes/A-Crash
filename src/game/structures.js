// Landmarks: log cabin (with interior), campfire, lake pier, striped lighthouse.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32, smoothstep, lerp } from './noise.js';
import { world, groundH } from './world.js';
import { makeCampfire, makeChimneySmoke } from './fx.js';
import { makeFlames } from './flames.js';
import { weather } from './skin.js';
import { mergeStatic } from './bake.js';
import { U } from './shaderlib.js';

const V = THREE.Vector3;

// ---------------------------------------------------------------- geometry helpers
export function boxG(w, h, d, tile = 1.5) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let i = 0; i < 24; i++) {
    const f = (i / 4) | 0, su = f < 2 ? d : f < 4 ? w : w, sv = f < 2 ? h : f < 4 ? d : h;
    uv.setXY(i, uv.getX(i) * su / tile, uv.getY(i) * sv / tile);
  }
  return g;
}
export function cylG(r0, r1, h, seg, tile = 1.8, closed = true) {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg, 1, !closed), uv = g.attributes.uv;
  const ur = Math.max(1, Math.round(2 * Math.PI * Math.max(r0, r1) / 0.9));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ur, uv.getY(i) * h / tile);
  return g;
}
export class Parts {
  constructor() { this.m = {}; }
  add(key, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V(1, 1, 1));
    g.applyMatrix4(m); (this.m[key] = this.m[key] || []).push(g); return g;
  }
  mesh(key, mat, cast = true) {
    if (!this.m[key]) return null;
    const mesh = new THREE.Mesh(mergeGeometries(this.m[key].map((g) => (g.index ? g.toNonIndexed() : g)), false), mat);
    mesh.castShadow = cast; mesh.receiveShadow = true; return mesh;
  }
}
export function texClone(t, rx = 1, ry = 1) { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; }
function segments(a, b, gaps) { // solid intervals of [a,b] minus gaps [[g0,g1],...]
  const out = []; let cur = a;
  for (const [g0, g1] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (g0 > cur) out.push([cur, g0]); cur = Math.max(cur, g1); }
  if (cur < b) out.push([cur, b]);
  return out;
}

export function buildStructures(scene, ctx) {
  const { bt, barks, rockMat, pool } = ctx;      // bt: building textures
  const S = { colBoxes: [], colCircles: [], floors: [], ramps: [], update() { }, lights: [] };
  const P = world.pois;
  const addBox = (ox, oz, yaw, lx, lz, hx, hz) => { // local center (lx,lz), half extents
    const c = Math.cos(yaw), s = Math.sin(yaw);
    S.colBoxes.push({ x: ox + lx * c - lz * s, z: oz + lx * s + lz * c, hx, hz, c, s, br: Math.hypot(hx, hz) });
  };
  const addFloor = (ox, oz, yaw, lx, lz, hx, hz, y) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    S.floors.push({ x: ox + lx * c - lz * s, z: oz + lx * s + lz * c, hx, hz, c, s, y, br: Math.hypot(hx, hz) });
  };

  // ---- materials
  const woodTex = bt.planks, stoneTex = bt.stone, shTex = bt.shingles;
  const logMat = new THREE.MeshStandardMaterial({ map: texClone(barks.pine.albedo), normalMap: texClone(barks.pine.normal), color: 0xd9b48a, roughness: 0.95 });
  const plankMat = new THREE.MeshStandardMaterial({ map: woodTex.albedo, normalMap: woodTex.normal, roughness: 0.9, side: THREE.DoubleSide });
  const darkWood = new THREE.MeshStandardMaterial({ map: woodTex.albedo, normalMap: woodTex.normal, color: 0x8a6a4c, roughness: 0.9 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex.albedo, normalMap: stoneTex.normal, roughness: 0.95 });
  const roofMat = new THREE.MeshStandardMaterial({ map: shTex.albedo, normalMap: shTex.normal, roughness: 0.9, side: THREE.DoubleSide });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xa8d0e0, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x000000 });      // faces out only: from inside you look through the glass
  const clothRed = new THREE.MeshStandardMaterial({ color: 0x7a2a22, roughness: 1 });
  const clothCream = new THREE.MeshStandardMaterial({ color: 0xcfc3a4, roughness: 1 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x5b2a24, roughness: 1 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.5, metalness: 0.7 });

  // =============================================================== CABIN
  {
    const cab = P.cabin, yaw = cab.yaw, X = 5.6, Z = 7.0, FL = 0.36, TOP = 2.95, LR = 0.14;
    const parts = new Parts();
    const g = new THREE.Group(); g.position.set(cab.x, cab.y, cab.z); g.rotation.y = -yaw; scene.add(g);
    const toW = (lx, lz) => [cab.x + lx * Math.cos(yaw) - lz * Math.sin(yaw), cab.z + lx * Math.sin(yaw) + lz * Math.cos(yaw)];
    // foundation + floor
    parts.add('stone', boxG(X + 0.4, 0.75, Z + 0.4, 1.2), 0, -0.02, 0);
    parts.add('plank', boxG(X - 0.1, 0.06, Z - 0.1, 1.6), 0, FL - 0.03, 0);
    // log walls
    const rows = 9;
    const doorG = [[-0.85, 0.85]], winFront = [[1.5, 2.55], [-2.55, -1.5]];
    for (let i = 0; i < rows; i++) {
      const yz = 0.5 + i * 0.275, yx = yz + 0.138, wy = yz + 0.32;
      // z-runs (front/back walls)
      const frontGaps = [...(yz < 2.45 ? doorG : []), ...(yz > 1.15 && yz < 2.1 ? winFront : [])];
      for (const [a, b] of segments(-Z / 2 - 0.25, Z / 2 + 0.25, frontGaps)) parts.add('log', cylG(LR, LR, b - a, 9), X / 2, yz, (a + b) / 2, Math.PI / 2, 0, 0);
      const backGaps = yz > 1.15 && yz < 2.1 ? [[-0.55, 0.55]] : [];
      for (const [a, b] of segments(-Z / 2 - 0.25, Z / 2 + 0.25, backGaps)) parts.add('log', cylG(LR, LR, b - a, 9), -X / 2, yz, (a + b) / 2, Math.PI / 2, 0, 0);
      // x-runs (side walls)
      const sideGaps = yx > 1.2 && yx < 2.15 ? [[-0.55, 0.55]] : [];
      for (const sz of [-1, 1]) for (const [a, b] of segments(-X / 2 - 0.25, X / 2 + 0.25, sideGaps)) parts.add('log', cylG(LR, LR, b - a, 9), (a + b) / 2, yx, sz * Z / 2, 0, 0, Math.PI / 2);
    }
    // gables
    const tanA = Math.tan(0.5), ridgeY = TOP + (X / 2) * tanA + 0.05;
    const gable = (x) => {
      const gg = new THREE.BufferGeometry(); const hz = Z / 2 + 0.2;
      gg.setAttribute('position', new THREE.Float32BufferAttribute([x, TOP - 0.2, -hz, x, TOP - 0.2, hz, x, ridgeY, 0], 3));
      gg.setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
      gg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, hz * 2 / 1.6, 0, hz / 1.6, (ridgeY - TOP) / 1.6], 2));
      return gg;
    };
    // the roof ridge runs along z, so the triangular end walls are at z = +-Z/2 (they used to be on the wrong two sides, leaving both ends open to the sky)
    const gableEnd = (z) => {
      const gg = new THREE.BufferGeometry(), hxx = X / 2 + 0.05, flip = z > 0;
      const P = flip ? [-hxx, TOP - 0.2, z, hxx, TOP - 0.2, z, 0, ridgeY, z] : [hxx, TOP - 0.2, z, -hxx, TOP - 0.2, z, 0, ridgeY, z];
      gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      gg.setAttribute('normal', new THREE.Float32BufferAttribute(flip ? [0, 0, 1, 0, 0, 1, 0, 0, 1] : [0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
      gg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, hxx * 2 / 1.6, 0, hxx / 1.6, (ridgeY - TOP) / 1.6], 2));
      return gg;
    };
    for (const z of [Z / 2 - 0.02, -Z / 2 + 0.02]) { parts.add('plank', gableEnd(z)); parts.add('log', cylG(0.13, 0.13, X + 0.3, 8), 0, TOP - 0.12, z, 0, 0, Math.PI / 2); }
    // roof
    const hx = X / 2 + 1.0, slope = hx / Math.cos(0.5), rz = Z + 1.1;
    const midY = TOP + (X / 2 - 1.0) * tanA / 2 + 0.06;
    parts.add('roof', boxG(slope, 0.14, rz, 2.2), hx / 2, midY, 0, 0, 0, -0.5);
    parts.add('roof', boxG(slope, 0.14, rz, 2.2), -hx / 2, midY, 0, 0, 0, 0.5);
    parts.add('plank', boxG(0.26, 0.12, rz + 0.1, 1), 0, ridgeY + 0.07, 0);
    // rafters visible inside + ridge beam
    for (let k = -2; k <= 2; k++) parts.add('plank', boxG(X + 1.6, 0.12, 0.14, 1), 0, TOP + 0.02, k * 1.45);
    parts.add('log', cylG(0.12, 0.12, Z + 0.6, 8), 0, ridgeY - 0.12, 0, Math.PI / 2, 0, 0);
    // door frame + ajar door
    parts.add('plank', boxG(0.16, 2.2, 0.12, 1), X / 2, FL + 1.1, -0.92); parts.add('plank', boxG(0.16, 2.2, 0.12, 1), X / 2, FL + 1.1, 0.92);
    parts.add('plank', boxG(0.16, 0.14, 1.96, 1), X / 2, FL + 2.22, 0);
    {
      const m = new THREE.Matrix4().makeTranslation(X / 2 + 0.06, FL + 1.04, 0.86).multiply(new THREE.Matrix4().makeRotationY(2.95)).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.8));
      const door = boxG(0.07, 2.06, 1.6, 1.2); door.applyMatrix4(m); (parts.m.dark = parts.m.dark || []).push(door);
    }
    // windows (frames + glass + night glow)
    const winDefs = [[X / 2 + 0.01, 2.0, 1], [X / 2 + 0.01, -2.0, 1], [-X / 2 - 0.01, 0, 1], [0, Z / 2 + 0.01, 0], [0, -Z / 2 - 0.01, 0]];
    const winZ = 1.1, winH = 0.84;
    const glass = [], glow = [];
    for (const [wx, wz, alongZ] of winDefs) {
      const winY = alongZ ? 1.6 : 1.74;
      const fr = (along, sy, thru) => (alongZ ? boxG(thru, sy, along, 1) : boxG(along, sy, thru, 1));
      parts.add('plank', fr(winZ + 0.1, 0.08, 0.14), wx, winY - winH / 2, wz); parts.add('plank', fr(winZ + 0.1, 0.08, 0.14), wx, winY + winH / 2, wz);
      for (const sg of [-1, 1]) parts.add('plank', fr(0.08, winH, 0.14), wx + (alongZ ? 0 : sg * winZ / 2), winY, wz + (alongZ ? sg * winZ / 2 : 0));
      parts.add('plank', fr(0.04, winH, 0.1), wx, winY, wz); parts.add('plank', fr(winZ, 0.04, 0.1), wx, winY, wz);
      const gp = new THREE.PlaneGeometry(winZ, winH); if (alongZ) gp.rotateY(Math.PI / 2); gp.translate(wx, winY, wz); glass.push(gp);
      const gl = new THREE.PlaneGeometry(winZ, winH); if (alongZ) gl.rotateY(wx < 0 ? -Math.PI / 2 : Math.PI / 2); else if (wz < 0) gl.rotateY(Math.PI); gl.translate(wx - (alongZ ? Math.sign(wx) * 0.14 : 0), winY, wz - (alongZ ? 0 : Math.sign(wz) * 0.14)); glow.push(gl);
    }
    // porch
    parts.add('plank', boxG(1.5, 0.1, 3.8, 1.5), X / 2 + 0.75 + 0.1, FL - 0.1, 0);
    for (const s of [-1, 1]) parts.add('log', cylG(0.1, 0.1, TOP - 0.1, 8), X / 2 + 0.95, (TOP + FL) / 2, s * 1.65);
    parts.add('plank', boxG(0.22, 0.2, 4.0, 1), X / 2 + 0.95, TOP + 0.05, 0);
    parts.add('stone', boxG(0.5, 0.2, 1.8, 1.2), X / 2 + 1.85, 0.06, 0);
    // chimney + fireplace
    parts.add('stone', boxG(1.0, ridgeY + 1.2, 1.4, 1.2), -X / 2 - 0.45, (ridgeY + 1.2) / 2 - 0.3, -1.5);
    parts.add('stone', boxG(0.7, 0.2, 1.7, 1.2), -X / 2 + 0.4, FL + 0.1, -1.5);
    parts.add('stone', boxG(0.7, 1.5, 1.7, 1.2), -X / 2 + 0.4, FL + 0.95, -1.5).applyMatrix4(new THREE.Matrix4());
    parts.add('stone', boxG(1.0, 0.3, 1.9, 1.2), -X / 2 + 0.45, FL + 1.78, -1.5);
    // interior furniture
    const fx = 0.4, fz = 1.55;
    parts.add('dark', boxG(1.4, 0.07, 0.85, 1), fx, FL + 0.76, fz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.add('dark', boxG(0.07, 0.74, 0.07, 1), fx + sx * 0.62, FL + 0.37, fz + sz * 0.36);
    for (const sz of [-1, 1]) parts.add('dark', cylG(0.2, 0.18, 0.46, 10, 1), fx - 0.1, FL + 0.23, fz + sz * 0.9);
    parts.add('dark', boxG(2.1, 0.32, 1.05, 1), -X / 2 + 1.3, FL + 0.16, 2.35);
    parts.add('dark', boxG(0.1, 0.9, 1.05, 1), -X / 2 + 0.28, FL + 0.45, 2.35);
    for (let k = 0; k < 3; k++) parts.add('dark', boxG(1.4, 0.05, 0.3, 1), -0.2, FL + 1.0 + k * 0.5, -Z / 2 + 0.3, 0, 0, 0);
    parts.add('dark', boxG(0.06, 1.2, 0.3, 1), -0.9, FL + 0.6, -Z / 2 + 0.3); parts.add('dark', boxG(0.06, 1.2, 0.3, 1), 0.5, FL + 0.6, -Z / 2 + 0.3);
    // assemble meshes
    for (const [key, mat] of [['log', logMat], ['plank', plankMat], ['dark', darkWood], ['stone', stoneMat], ['roof', roofMat]]) { const m = parts.mesh(key, mat); if (m) g.add(m); }
    const gm = new THREE.Mesh(mergeGeometries(glass), glassMat); gm.renderOrder = 6; g.add(gm);
    const glm = new THREE.Mesh(mergeGeometries(glow), glowMat); g.add(glm);
    // soft furnishings (separate materials)
    const mattress = new THREE.Mesh(boxG(1.95, 0.16, 0.95, 1), clothCream); mattress.position.set(-X / 2 + 1.3, FL + 0.4, 2.35); mattress.receiveShadow = true;
    const blanket = new THREE.Mesh(boxG(1.2, 0.08, 0.99, 1), clothRed); blanket.position.set(-X / 2 + 1.65, FL + 0.5, 2.35);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.6), clothCream); pillow.position.set(-X / 2 + 0.55, FL + 0.52, 2.35);
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.02, 24), rugMat); rug.position.set(0.1, FL + 0.01, -0.2);
    const ember = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ color: 0x000000 })); ember.position.set(-X / 2 + 0.76, FL + 0.55, -1.5); ember.rotation.y = Math.PI / 2;
    const fireDark = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 1.1), new THREE.MeshBasicMaterial({ color: 0x050403 })); fireDark.position.set(-X / 2 + 0.74, FL + 0.55, -1.5);
    g.add(mattress, blanket, pillow, rug, fireDark, ember);
    // lights
    const lantern = pool.add(0xffb060, 10, 1.6, g, 0, 2.2, 0);
    const hearth = pool.add(0xff7a2a, 8, 1.8, g, -X / 2 + 1.0, FL + 0.6, -1.5);
    const lampM = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x000000 })); lampM.position.copy(lantern.position); g.add(lampM);
    // colliders & floors
    addBox(cab.x, cab.z, yaw, -X / 2, 0, 0.25, Z / 2 + 0.3);
    for (const sz of [-1, 1]) addBox(cab.x, cab.z, yaw, 0, sz * Z / 2, X / 2 + 0.3, 0.22);
    addBox(cab.x, cab.z, yaw, X / 2, (Z / 2 + 0.3 + 1.12) / 2, 0.24, (Z / 2 + 0.3 - 1.12) / 2); addBox(cab.x, cab.z, yaw, X / 2, -(Z / 2 + 0.3 + 1.12) / 2, 0.24, (Z / 2 + 0.3 - 1.12) / 2);   // the doorway is a little wider than it looks, so nobody snags on the jamb
    addBox(cab.x, cab.z, yaw, -X / 2 - 0.45, -1.5, 0.55, 0.75);
    addBox(cab.x, cab.z, yaw, -X / 2 + 0.4, -1.5, 0.4, 0.9);
    addBox(cab.x, cab.z, yaw, fx, fz, 0.72, 0.45); addBox(cab.x, cab.z, yaw, -X / 2 + 1.3, 2.35, 1.1, 0.55);
    addBox(cab.x, cab.z, yaw, -0.2, -Z / 2 + 0.3, 0.75, 0.2);
    for (const s of [-1, 1]) S.colCircles.push({ x: toW(X / 2 + 0.95, s * 1.65)[0], z: toW(X / 2 + 0.95, s * 1.65)[1], r: 0.14 });
    addFloor(cab.x, cab.z, yaw, 0, 0, X / 2, Z / 2, cab.y + FL);
    addFloor(cab.x, cab.z, yaw, X / 2 + 0.85, 0, 0.8, 1.9, cab.y + FL - 0.04);
    addFloor(cab.x, cab.z, yaw, X / 2 + 1.85, 0, 0.3, 1.3, cab.y + 0.2);
    // chimney smoke
    const cs = makeChimneySmoke(scene, ...(() => { const [wx, wz] = toW(-X / 2 - 0.45, -1.5); return [wx, cab.y + ridgeY + 1.2, wz]; })());
    S.cabin = { group: g, lantern, hearth, glowMat, lampM, ember, cs, interior: { x: cab.x, z: cab.z, yaw, X, Z } };
  }

  // =============================================================== CAMPFIRE
  {
    const cf = P.campfire, g = new THREE.Group(); g.position.set(cf.x, cf.y, cf.z); scene.add(g);
    const rnd = mulberry32(11), parts = new Parts();
    const stoneG = (r) => new THREE.DodecahedronGeometry(r, 1);
    const sg = [];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.283, r = 0.55 + rnd() * 0.06, s = 0.17 + rnd() * 0.1;
      const gg = stoneG(s); gg.scale(1, 0.7, 1); const uv = gg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2, uv.getY(k) * 2);
      gg.translate(Math.cos(a) * r, s * 0.5, Math.sin(a) * r); sg.push(gg);
    }
    const ringMat = stoneMat.clone(); ringMat.color.setHex(0x77736c);
    const stones = new THREE.Mesh(mergeGeometries(sg.map((x) => (x.index ? x.toNonIndexed() : x))), ringMat); stones.castShadow = true; stones.receiveShadow = true; g.add(stones);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * 6.283 + 0.4, lg = cylG(0.065, 0.06, 0.95, 8, 1.2); lg.rotateZ(Math.PI / 2 - 0.35); lg.rotateY(-a); lg.translate(Math.cos(a) * 0.12, 0.16, Math.sin(a) * 0.12); parts.add('log', lg);
    }
    const logs = parts.mesh('log', new THREE.MeshStandardMaterial({ map: texClone(barks.spruce.albedo), color: 0x6a4a35, roughness: 1 })); g.add(logs);
    const coals = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.35, 0.06) })); coals.rotation.x = -Math.PI / 2; coals.position.y = 0.06; g.add(coals);
    S.fire = makeCampfire(scene, cf.x, cf.y, cf.z, pool);
    S.fire.group.children[0].visible = false; makeFlames(S.fire.group, [{ x: 0, y: 0.08, z: 0, s: 0.52 }], { embers: 0, seed: 9 });      // the fire itself: real flames over the logs (its sparks and smoke stay)
    S.colCircles.push({ x: cf.x, z: cf.z, r: 0.75 });
    // log seats
    const seatG = []; for (const a of [0.9, 2.6, 4.4]) { const lg = cylG(0.2, 0.2, 1.3, 10, 1.2); lg.rotateZ(Math.PI / 2); lg.rotateY(-(a + Math.PI / 2)); lg.translate(Math.cos(a) * 2.2, 0.2, Math.sin(a) * 2.2); seatG.push(lg); S.colCircles.push({ x: cf.x + Math.cos(a) * 2.2, z: cf.z + Math.sin(a) * 2.2, r: 0.55 }); }
    const seats = new THREE.Mesh(mergeGeometries(seatG), new THREE.MeshStandardMaterial({ map: texClone(barks.oak.albedo), normalMap: texClone(barks.oak.normal), roughness: 0.95 }));
    seats.position.set(cf.x, cf.y, cf.z); seats.castShadow = true; seats.receiveShadow = true; scene.add(seats);
  }

  // =============================================================== PIER
  {
    const pr = P.pier, len = pr.len, deckY = pr.y + 0.06;
    const parts = new Parts();
    const g = new THREE.Group(); g.position.set(pr.x, 0, pr.z); g.rotation.y = -pr.yaw; scene.add(g);
    parts.add('plank', boxG(len + 1.2, 0.1, 2.2, 1.4), len / 2 - 0.4, pr.y, 0);
    for (let x = 0; x < len; x += 1.6) parts.add('dark', boxG(0.14, 0.14, 2.5, 1), x, pr.y - 0.12, 0);
    for (const s of [-1, 1]) parts.add('dark', boxG(len + 1.2, 0.12, 0.14, 1), len / 2 - 0.4, pr.y - 0.1, s * 1.05);
    const cosy = Math.cos(pr.yaw), siny = Math.sin(pr.yaw);
    for (let x = 0.2; x < len + 0.3; x += 2.6) for (const s of [-1, 1]) {
      const wx = pr.x + x * cosy - s * 1.0 * siny, wz = pr.z + x * siny + s * 1.0 * cosy;
      const bottom = groundH(wx, wz) - 0.5, top = pr.y + 0.55;
      parts.add('log', cylG(0.11, 0.11, top - bottom, 8, 1.5), x, (top + bottom) / 2, s * 1.0);
    }
    for (const [key, mat] of [['plank', plankMat], ['dark', darkWood], ['log', logMat]]) { const m = parts.mesh(key, mat); if (m) g.add(m); }
    // lantern post at the end
    const lampPost = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0x000000 })); lampPost.position.set(len + 0.1, pr.y + 0.75, 0.95); g.add(lampPost);
    const lampL = pool.add(0xffb060, 14, 1.8, g, lampPost.position.x, lampPost.position.y, lampPost.position.z);
    addFloor(pr.x, pr.z, pr.yaw, len / 2 - 0.4, 0, (len + 1.2) / 2, 1.1, deckY);
    S.pier = { lampPost, lampL };
  }

  // =============================================================== LIGHTHOUSE (hollow tower: door, spiral stairs, lantern room and a gallery on top)
  {
    const lh = P.lighthouse, phi = lh.yaw, g = new THREE.Group(); g.position.set(lh.x, lh.y, lh.z); g.rotation.y = -phi; scene.add(g);
    // local frame: +x is the door side, y up from the flattened ground. world angle of local angle t is phi + t.
    const BASE = 1.4, NS = 84, RISE = 0.28, DT = 0.274, T0 = 0.6, yL = BASE + NS * RISE;      // yL: lantern / gallery floor height
    const H = yL - BASE, r0 = 3.5, r1 = 3.15, WT = 0.45, rAt = (y) => lerp(r0, r1, (y - BASE) / H);
    const W0 = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    const whiteMat = weather(W0(0xe8e4da), { k: 0.6 }), redMat = weather(W0(0x9c2a22), { k: 0.5 });      // years of salt and rain down the paint
    const inMat = new THREE.MeshStandardMaterial({ map: stoneTex.albedo, normalMap: stoneTex.normal, color: 0xd9d2c0, roughness: 0.95, side: THREE.BackSide });
    const GAP = 0.72, seg = 6, hs = H / seg, doorH = 2.6;      // a wide doorway (2.5 m): easy to walk in at an angle
    const addCyl = (rt, rb, h, y, mat, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 28, 1, true, o.t0 ?? 0, o.tl ?? Math.PI * 2), mat); m.position.y = y; m.castShadow = o.shadow !== false; m.receiveShadow = true; g.add(m); return m; };
    // plinth
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.4, 1.6, 22), stoneMat); base.position.y = 0.6; base.castShadow = base.receiveShadow = true; g.add(base);
    // shell: stripes outside, whitewash inside; the first stripe has a doorway cut into it with a lintel above
    for (let i = 0; i < seg; i++) {
      const y0 = BASE + i * hs, y1 = y0 + hs, mat = i % 2 ? redMat : whiteMat;
      if (i === 0) {
        const t0 = Math.PI / 2 + GAP / 2, tl = Math.PI * 2 - GAP;
        addCyl(rAt(y1), rAt(y0), hs, y0 + hs / 2, mat, { t0, tl }); addCyl(rAt(y1) - WT, rAt(y0) - WT, hs, y0 + hs / 2, inMat, { t0, tl, shadow: false });
        // lintel above the doorway
        const ly0 = BASE + doorH, lh2 = y1 - ly0, f = (ly0 + lh2 / 2 - y0) / hs, rr = lerp(rAt(y0), rAt(y1), f);
        const rt = lerp(rAt(y0), rAt(y1), (y1 - y0) / hs), rb2 = lerp(rAt(y0), rAt(y1), (ly0 - y0) / hs);
        const t1 = Math.PI / 2 - GAP / 2;
        addCyl(rt, rb2, lh2, ly0 + lh2 / 2, mat, { t0: t1, tl: GAP }); addCyl(rt - WT, rb2 - WT, lh2, ly0 + lh2 / 2, inMat, { t0: t1, tl: GAP, shadow: false });
        // reveals (wall thickness at the doorway sides)
        for (const sgn of [-1, 1]) { const a = sgn * GAP / 2, m = new THREE.Mesh(new THREE.BoxGeometry(WT, doorH, 0.12), stoneMat); m.position.set(Math.cos(a) * (r0 - WT / 2), BASE + doorH / 2, Math.sin(a) * (r0 - WT / 2)); m.rotation.y = -a; g.add(m); }
      } else { addCyl(rAt(y1), rAt(y0), hs, y0 + hs / 2, mat); addCyl(rAt(y1) - WT, rAt(y0) - WT, hs, y0 + hs / 2, inMat, { shadow: false }); }
    }
    // plank door standing open
    { const d = new THREE.Mesh(new THREE.BoxGeometry(0.1, doorH - 0.1, 0.95), plankMat); d.position.set(r0 + 0.25, BASE + doorH / 2 - 0.05, 1.75); d.rotation.y = 0.5; d.castShadow = true; g.add(d); }
    // outdoor entrance steps (from the ground up to the plinth)
    for (let k = 0; k < 5; k++) {
      const x = 6.6 - k * 0.5, y = RISE * (k + 1), m = new THREE.Mesh(new THREE.BoxGeometry(0.62, y + 1.2, 4.2), stoneMat); m.position.set(x, y / 2 - 0.6, 0); m.castShadow = m.receiveShadow = true; g.add(m);
      const c = Math.cos(phi), sn = Math.sin(phi); S.floors.push({ x: lh.x + x * c, z: lh.z + x * sn, hx: 0.34, hz: 2.1, c, s: sn, y: lh.y + y, br: 2.3 });
    }
    // interior stair treads (instanced), centre pole, hand rail
    {
      const tread = new THREE.InstancedMesh(new THREE.BoxGeometry(1.75, 0.5, 0.82), plankMat, NS); tread.castShadow = tread.receiveShadow = true;
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new V(1, 1, 1), railPts = [];
      for (let k = 0; k < NS; k++) {
        const t = T0 + k * DT, yTop = BASE + (k + 1) * RISE, rc = 1.85;
        m4.compose(new V(Math.cos(t) * rc, yTop - 0.25, Math.sin(t) * rc), q.setFromEuler(e.set(0, -t, 0)), one); tread.setMatrixAt(k, m4);
        const cx = lh.x + Math.cos(phi + t) * rc, cz = lh.z + Math.sin(phi + t) * rc;
        S.floors.push({ x: cx, z: cz, hx: 0.87, hz: 0.43, c: Math.cos(phi + t), s: Math.sin(phi + t), y: lh.y + yTop, br: 1.0 });
        railPts.push(new V(Math.cos(t) * 1.04, yTop + 0.98, Math.sin(t) * 1.04));
      }
      g.add(tread);
      const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), NS * 3, 0.032, 5), metalMat); rail.castShadow = true; g.add(rail);
      const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 5), metalMat, NS / 2);
      for (let k = 0; k < NS; k += 2) { const t = T0 + k * DT, yTop = BASE + (k + 1) * RISE; m4.compose(new V(Math.cos(t) * 1.04, yTop + 0.5, Math.sin(t) * 1.04), q.identity(), one); posts.setMatrixAt(k / 2, m4); }
      g.add(posts);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, H + 0.2, 10), metalMat); pole.position.y = BASE + H / 2; pole.castShadow = true; g.add(pole);
      // slim wall lamps spiralling up the stairwell (emissive, lit at night and always dim inside)
      const lampM = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }); S.lhLampMat = lampM;
      const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.28, 0.1), lampM, 14);
      for (let k = 0; k < 14; k++) { const t = T0 + (k * 6 + 3) * DT + 1.4, y = BASE + (k * 6 + 3) * RISE + 2.0, r = rAt(y) - WT + 0.06; m4.compose(new V(Math.cos(t) * r, y, Math.sin(t) * r), q.setFromEuler(e.set(0, -t, 0)), one); lamps.setMatrixAt(k, m4); }
      g.add(lamps);
    }
    // ground floor + doorstep
    {
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.05, 0.12, 24), plankMat); fl.position.y = BASE + 0.02; fl.receiveShadow = true; g.add(fl);
      const c = Math.cos(phi), sn = Math.sin(phi);
      S.floors.push({ x: lh.x, z: lh.z, hx: 3.1, hz: 3.1, c, s: sn, y: lh.y + BASE, br: 4.4 });
      S.floors.push({ x: lh.x + 3.9 * c, z: lh.z + 3.9 * sn, hx: 0.6, hz: 2.1, c, s: sn, y: lh.y + BASE, br: 2.3 });
    }
    // wall colliders: a ring of tangential boxes (inner face at r = 2.7) with the doorway left open
    const ringBoxes = (N, rFace, th, skip, top, bot) => {
      for (let i = 0; i < N; i++) {
        const t = i / N * Math.PI * 2; if (skip && skip(t)) continue;
        const rc = rFace + th, hx = Math.PI * rc / N + 0.04, a = phi + t;
        const box = { x: lh.x + Math.cos(a) * rc, z: lh.z + Math.sin(a) * rc, hx, hz: th, c: Math.cos(a + Math.PI / 2), s: Math.sin(a + Math.PI / 2), br: Math.hypot(hx, th) }; if (top !== undefined) box.top = top; if (bot !== undefined) box.bot = bot; S.colBoxes.push(box);
      }
    };
    const angDist = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    ringBoxes(36, 2.7, 0.3, (t) => angDist(t, 0) < 0.36, undefined);
    S.colCircles.push({ x: lh.x, z: lh.z, r: 0.95 });                         // stair pole + rail
    S.colCircles.push({ x: lh.x, z: lh.z, r: 4.4, top: lh.y + BASE });        // plinth (walk over it when standing on the doorstep)
    // ---- lantern room, gallery, dome
    const tEnd = T0 + (NS - 1) * DT, yG = lh.y + yL;
    {
      // landing slab with an opening above the last turn of stairs (sector from tEnd to tEnd+2.4 rad is open)
      const tS = tEnd + 0.1, tl = Math.PI * 2 - 2.5;
      const sector = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 0.3, 28, 1, false, Math.PI / 2 - tS - tl, tl), plankMat); sector.position.y = yL - 0.15; sector.receiveShadow = sector.castShadow = true; g.add(sector);
      const nF = 15; for (let k = 0; k < nF; k++) {
        const t = tS + (k + 0.5) / nF * tl, c = Math.cos(phi + t), sn = Math.sin(phi + t);
        S.floors.push({ x: lh.x + c * 1.9, z: lh.z + sn * 1.9, hx: 0.9, hz: 0.4, c, s: sn, y: yG, br: 1.1 });
      }
      // gallery: ring slab + 12 floor boxes + railing
      const gal = new THREE.Mesh(new THREE.CylinderGeometry(3.95, 3.6, 0.36, 28), new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.6, metalness: 0.35 })); gal.position.y = yL - 0.18; gal.castShadow = gal.receiveShadow = true; g.add(gal);
      for (let k = 0; k < 12; k++) { const t = k / 12 * Math.PI * 2, c = Math.cos(phi + t), sn = Math.sin(phi + t); S.floors.push({ x: lh.x + c * 3.33, z: lh.z + sn * 3.33, hx: 0.7, hz: 1.05, c, s: sn, y: yG, br: 1.3 }); }
      const rail = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.04, 6, 36), metalMat); rail.rotation.x = Math.PI / 2; rail.position.y = yL + 1.05; g.add(rail);
      const rail2 = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.025, 6, 36), metalMat); rail2.rotation.x = Math.PI / 2; rail2.position.y = yL + 0.55; g.add(rail2);
      const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 5), metalMat, 28), m4 = new THREE.Matrix4();
      for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; m4.makeTranslation(Math.cos(a) * 3.85, yL + 0.52, Math.sin(a) * 3.85); posts.setMatrixAt(i, m4); }
      g.add(posts);
      ringBoxes(28, 3.78, 0.1, null, yG + 1.05, yG - 0.7);
      // lantern room glass with a doorway to the gallery
      const tD = tEnd + 1.7;
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.6, 2.7, 28, 1, true, Math.PI / 2 - tD + GAP / 2 * 1.4, Math.PI * 2 - GAP * 1.4), new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide })); glass.position.y = yL + 1.35; g.add(glass);
      for (let i = 0; i < 12; i++) { const t = tD + (i + 0.5) / 12 * Math.PI * 2 * 0.93 + 0.2; if (angDist(t, tD) < GAP * 0.8) continue; const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.7, 0.07), metalMat); b.position.set(Math.cos(t) * 2.57, yL + 1.35, Math.sin(t) * 2.57); g.add(b); }
      const ringTop = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.07, 6, 28), metalMat); ringTop.rotation.x = Math.PI / 2; ringTop.position.y = yL + 2.7; g.add(ringTop);
      ringBoxes(24, 2.55, 0.08, (t) => angDist(t, tD) < 0.32, yG + 2.6, yG - 0.7);
      // lamp pedestal and lens
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.9, 12), stoneMat); ped.position.y = yL + 0.45; ped.castShadow = true; g.add(ped);
      S.colCircles.push({ x: lh.x, z: lh.z, r: 1.15, top: yG + 3, bot: yG - 0.7 });
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.9, side: THREE.DoubleSide })); lens.position.y = yL + 1.7; g.add(lens);
      const frames = new THREE.Group(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), metalMat); b.position.set(Math.cos(a) * 0.62, yL + 1.7, Math.sin(a) * 0.62); frames.add(b); } g.add(frames);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.9, 24, 10, 0, 6.283, 0, Math.PI / 2), redMat); dome.position.y = yL + 2.7; dome.scale.y = 0.55; dome.castShadow = true; g.add(dome);
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.1, 1.0, 6), metalMat); fin.position.y = yL + 4.5; g.add(fin);
      // beam (additive cones) + lights
      const beamMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uI: { value: 0 } },
        vertexShader: 'varying float vT; varying vec3 vN; varying vec3 vV; void main(){ vT = uv.y; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform float uI; varying float vT; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float a = pow(vT, 1.8) * 0.2 * uI * f; gl_FragColor = vec4(vec3(1.0, 0.92, 0.7) * a * 2.4, a);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }',
      });
      const beams = new THREE.Group(); beams.position.y = yL + 1.7;
      for (let k = 0; k < 2; k++) { const cg = new THREE.CylinderGeometry(0.4, 7, 260, 14, 1, true); cg.translate(0, -130, 0); cg.rotateZ(Math.PI / 2); cg.rotateY(k * Math.PI); const m = new THREE.Mesh(cg, beamMat); m.frustumCulled = false; m.renderOrder = 7; beams.add(m); }
      g.add(beams);
      const lampL = pool.add(0xffd9a0, 60, 1.6, g, 0, yL + 1.7, 0);
      const inL = [pool.add(0xffcf94, 16, 1.5, g, 0, BASE + 3.2, 0), pool.add(0xffcf94, 16, 1.5, g, 0, BASE + 11, 0), pool.add(0xffcf94, 16, 1.5, g, 0, BASE + 19, 0)];
      S.lighthouse = { group: g, lantern: lens, beams, beamMat, lampL, inL, top: yG, phi, tEnd, at: (r, t, dy = 0) => ({ x: lh.x + Math.cos(phi + t) * r, z: lh.z + Math.sin(phi + t) * r, y: yG + dy }), inside: () => ({ x: lh.x - Math.cos(phi) * 1.0, z: lh.z - Math.sin(phi) * 1.0, y: lh.y + BASE }) };
    }
    // stylised windows on the outside
    const winM = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.3 });
    for (let i = 0; i < 6; i++) { const a = i * 1.1 + 1.0, y = 5 + i * 3.4, r = rAt(y) + 0.02, w = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 0.5), winM); w.position.set(Math.cos(a) * r, y, Math.sin(a) * r); w.rotation.y = -a; g.add(w); }
    // eighty-four steps, the shell, the rails and the rest: one mesh per material (the turning beams and the lens stay as they are)
    if (S.lighthouse) { S.lighthouse.beams.userData.keep = true; S.lighthouse.lantern.userData.keep = true; } mergeStatic(g);
  }

  // =============================================================== runtime helpers
  S.floorHeight = (x, z, feetY) => {
    let best = -1e9;
    for (const f of S.floors) {
      const dx = x - f.x, dz = z - f.z;
      if (dx > f.br || dx < -f.br || dz > f.br || dz < -f.br) continue;
      const lx = dx * f.c + dz * f.s, lz = -dx * f.s + dz * f.c;
      if (Math.abs(lx) <= f.hx && Math.abs(lz) <= f.hz && f.y - feetY < 0.62 && f.y > best) best = f.y;
    }
    for (const r of S.ramps) {          // sloped surfaces: height rises linearly along local +x from y0 to y1
      const dx = x - r.x, dz = z - r.z;
      if (dx > r.br || dx < -r.br || dz > r.br || dz < -r.br) continue;
      const lx = dx * r.c + dz * r.s, lz = -dx * r.s + dz * r.c;
      if (Math.abs(lx) <= r.hx && Math.abs(lz) <= r.hz) {
        const y = r.y0 + (r.y1 - r.y0) * (lx + r.hx) / (2 * r.hx);
        if (y - feetY < 0.62 && y > best) best = y;
      }
    }
    return best;
  };
  S.collide = (p, r, feetY = -1e9) => { // p: {x,z} mutated, r radius; feetY lets callers walk over low boxes (b.top)
    for (const b of S.colBoxes) {
      if (b.top !== undefined && feetY > b.top - 0.3) continue;
      if (b.bot !== undefined && feetY < b.bot) continue;
      const dx = p.x - b.x, dz = p.z - b.z;
      if (dx > b.br + r || dx < -b.br - r || dz > b.br + r || dz < -b.br - r) continue;
      const lx = dx * b.c + dz * b.s, lz = -dx * b.s + dz * b.c;
      const cx = Math.max(-b.hx, Math.min(b.hx, lx)), cz = Math.max(-b.hz, Math.min(b.hz, lz));
      let ox = lx - cx, oz = lz - cz, d = Math.hypot(ox, oz);
      if (d < r) {
        if (d < 1e-5) { // inside: push along shallow axis
          const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz);
          if (px < pz) { ox = Math.sign(lx || 1); oz = 0; d = -px; } else { ox = 0; oz = Math.sign(lz || 1); d = -pz; }
        } else { ox /= d; oz /= d; }
        const push = r - d, wx = ox * b.c - oz * b.s, wz = ox * b.s + oz * b.c;
        p.x += wx * push; p.z += wz * push;
      }
    }
    for (const c of S.colCircles) {
      if (c.top !== undefined && feetY > c.top - 0.3) continue;
      if (c.bot !== undefined && feetY < c.bot) continue;
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), rr = r + c.r;
      if (d < rr && d > 1e-5) { p.x += dx / d * (rr - d); p.z += dz / d * (rr - d); }
    }
  };
  S.update = (t, st) => {
    const night = st.night, amb = st.amb;
    S.fire.update(t, night, amb);
    const c = S.cabin; c.cs.update(amb);
    const warm = 0.35 + 0.65 * night;
    c.lantern.intensity = 7 * (0.25 + 0.75 * night) * (0.97 + 0.03 * Math.sin(t * 9));
    c.hearth.intensity = (6 + 7 * Math.sin(t * 11) * Math.sin(t * 5.3) * 0.15 + 5) * (0.4 + 0.6 * night);
    c.glowMat.color.setRGB(1.1 * night, 0.62 * night, 0.25 * night);
    c.lampM.material.color.setRGB(2.5, 1.5, 0.6); c.ember.material.color.setRGB(2.0 * (0.8 + 0.2 * Math.sin(t * 8)), 0.45, 0.08);
    S.pier.lampL.intensity = 5 * night; S.pier.lampPost.material.color.setRGB(2.5 * (0.2 + 0.8 * night), 1.5 * (0.2 + 0.8 * night), 0.6 * (0.2 + 0.8 * night));
    const l = S.lighthouse; l.beams.rotation.y = t * 0.55; l.beamMat.uniforms.uI.value = night; l.lampL.intensity = 70 * night + 6;
    l.lantern.material.color.setRGB(1.0 * (0.05 + 0.95 * night) * 2, 0.9 * (0.05 + 0.95 * night) * 2, 0.6 * (0.05 + 0.95 * night) * 2);
    for (const il of l.inL) il.intensity = 4 + 5 * night;
    S.lhLampMat.color.setRGB(1.6, 1.1, 0.55);
  };
  return S;
}
