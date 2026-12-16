// Landmarks of the dinosaur island: the overgrown return-portal ruins, an abandoned research station with a lookout tower, the raptor
// nesting valley and a giant fossil skeleton on a hill. Colliders are registered with the shared structures so they are solid and walkable.
import * as THREE from 'three';
import { world, groundH } from './world.js';
import { mulberry32 } from './noise.js';
import { boxG, cylG, Parts } from './structures.js';
import { makePortal } from './portal.js';
import { makeFlames } from './flames.js';
const makeTorch = (parent, x, y, z, s = 1) => makeFlames(parent, [{ x, y, z, s: 0.34 * s }], { embers: 5, seed: 7 }).group;

const TAU = Math.PI * 2;
const stdMat = (color, rough = 0.95, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });

function signTexture(lines) {
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 384; const c = cv.getContext('2d');
  c.fillStyle = '#3b3326'; c.fillRect(0, 0, 768, 384); c.strokeStyle = '#d9c28a'; c.lineWidth = 12; c.strokeRect(14, 14, 740, 356);
  for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${30 + Math.random() * 40},${25 + Math.random() * 25},15,.28)`; c.fillRect(Math.random() * 768, Math.random() * 384, 30 + Math.random() * 70, 2); }
  c.fillStyle = '#f2e3b6'; c.textAlign = 'center'; c.textBaseline = 'middle';
  lines.forEach(([txt, px], i) => { c.font = `bold ${px}px Georgia, serif`; c.fillText(txt, 384, 90 + i * (384 - 120) / Math.max(1, lines.length - 1)); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildDinoWorld(scene, ctx) {
  const { pool, S, sites } = ctx, dn = world.dino, M = sites.mats;
  const out = { portals: [], items: [], update() { } }, tickers = [];
  const group = new THREE.Group(); scene.add(group);
  const mats = {
    stone: M.stone, dark: M.dark, moss: M.moss, wood: M.wood, woodDark: M.woodDark,
    canvas: new THREE.MeshStandardMaterial({ color: 0xb9a67a, roughness: 1, side: THREE.DoubleSide }),
    canvas2: new THREE.MeshStandardMaterial({ color: 0x6d7a58, roughness: 1, side: THREE.DoubleSide }),
    metal: stdMat(0x5c6168, 0.5, { metalness: 0.7 }), rust: stdMat(0x7b4a2e, 0.85, { metalness: 0.4 }),
    bone: stdMat(0xd8cdb0, 0.85), nest: stdMat(0x5b4630, 1), egg: stdMat(0xcdbfa0, 0.55), eggG: stdMat(0x9cb07c, 0.55), cloth: stdMat(0xb8332a, 1, { side: THREE.DoubleSide }),
    ash: stdMat(0x2b2926, 1), crate: stdMat(0x8b6b3f, 0.95), crate2: stdMat(0x5f6d3f, 0.95), glow: new THREE.MeshBasicMaterial({ color: 0xff8a3a }),
  };
  // ---- placement helper: local frame (lx, lz) rotated by phi around (ox, oz)
  function Site(ox, oz, phi) {
    const c = Math.cos(phi), s = Math.sin(phi), P = new Parts(), y0 = groundH(ox, oz);
    const W = (lx, lz) => [ox + lx * c - lz * s, oz + lx * s + lz * c];
    const gy = (lx, lz) => { const [x, z] = W(lx, lz); return groundH(x, z); };
    const put = (key, geo, lx, y, lz, ry = 0, rx = 0, rz = 0) => { const [x, z] = W(lx, lz); P.add(key, geo, x, y, z, rx, ry - phi, rz); };
    const box = (key, lx, yb, lz, w, h, d, ry = 0, tile = 1.6) => put(key, boxG(w, h, d, tile), lx, yb + h / 2, lz, ry);
    const colBox = (lx, lz, hx, hz, top, ry = 0) => { const [x, z] = W(lx, lz), a = phi + ry, bc = Math.cos(a), bs = Math.sin(a); const b = { x, z, hx, hz, c: bc, s: bs, br: Math.hypot(hx, hz) }; if (top !== undefined) b.top = top; S.colBoxes.push(b); };
    const colCirc = (lx, lz, r, top) => { const [x, z] = W(lx, lz); const o = { x, z, r }; if (top !== undefined) o.top = top; S.colCircles.push(o); };
    const floor = (lx, lz, hx, hz, y) => S.floors.push({ x: W(lx, lz)[0], z: W(lx, lz)[1], hx, hz, c, s, y, br: Math.hypot(hx, hz) });
    const done = (parent, keys) => { for (const [k, m, cast] of keys) { const mesh = P.mesh(k, m, cast !== false); if (mesh) parent.add(mesh); } };
    return { c, s, P, y0, W, gy, put, box, colBox, colCirc, floor, done, phi, ox, oz };
  }
  const bag = (M0) => M0;

  // =============================================================== RETURN PORTAL RUINS
  {
    const p = dn.portal, st = Site(p.x, p.z, p.yaw), { P } = st, R = mulberry32(77), y0 = p.y;
    // dais + steps (local +x = inland, towards the island)
    P.add('dark', cylG(5.6, 6.0, 0.55, 28, 1.6), p.x, y0 + 0.2, p.z);
    P.add('stone', cylG(4.2, 4.5, 0.6, 24, 1.6), p.x, y0 + 0.55, p.z);
    const pt = makePortal({ radius: 1.9, stone: mats.dark, colA: 0x1d8a4d, colB: 0xc8ff6a });
    pt.group.position.set(p.x, y0 + 0.85 + 2.5, p.z); pt.group.rotation.y = Math.PI / 2 - p.yaw; group.add(pt.group);
    const pl = pool.add(0x78ff9a, 22, 1.4, group, p.x, y0 + 3.4, p.z); pl.intensity = 12;
    // posts either side of the ring so you walk through the disc, not around it
    for (const sg of [-1, 1]) { const [x, z] = st.W(0, sg * 2.4); S.colCircles.push({ x, z, r: 0.5 }); }
    // walkable dais: two stacked square floors inscribed in the round steps so that you stand level with the ring and can walk up to it
    for (const [h, dy] of [[3.95, 0.28], [3.55, 0.56], [3.15, 0.85]]) S.floors.push({ x: p.x, z: p.z, hx: h, hz: h, c: 1, s: 0, y: y0 + dy, br: h * 1.42 });
    const nx = Math.cos(p.yaw), nz = Math.sin(p.yaw);
    out.portals.push({ id: 'dino', x: p.x, y: y0 + 0.85 + 2.5, z: p.z, nx, nz, r: 1.9, dest: 'main' });
    out.portal = { fx: pt, x: p.x, y: y0 + 0.85 + 2.5, z: p.z, r: 1.9 };
    tickers.push((t, night) => { pt.update(t, night); pl.intensity = 11 + 3.5 * Math.sin(t * 3.1) * Math.sin(t * 1.3) + 5 * night; });
    // broken columns and fallen blocks around the plaza
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + 0.3 + R() * 0.3, r = 8.5 + R() * 3.5, lx = Math.cos(a) * r, lz = Math.sin(a) * r, gh = st.gy(lx, lz), h = 1.2 + R() * 3.8, rad = 0.45 + R() * 0.2;
      st.put(R() < 0.5 ? 'stone' : 'dark', cylG(rad, rad * 1.08, h, 12, 1.4), lx, gh + h / 2 - 0.1, lz);
      st.put('dark', cylG(rad * 1.25, rad * 1.3, 0.35, 12, 1.4), lx, gh + 0.1, lz);
      st.colCirc(lx, lz, rad * 1.2, gh + h);
      if (R() < 0.6) { const l2 = lx + (R() - 0.5) * 3, z2 = lz + (R() - 0.5) * 3, g2 = st.gy(l2, z2); st.put('stone', boxG(1.4 + R(), 0.7, 0.9, 1.2), l2, g2 + 0.25, z2, R() * 3); }
    }
    // an arch fragment behind the portal
    for (const sg of [-1, 1]) { st.box('dark', -2.4, y0, sg * 3.4, 1.0, 4.4, 1.0, 0, 1.2); st.colBox(-2.4, sg * 3.4, 0.5, 0.5, y0 + 4.4); }
    st.box('dark', -2.4, y0 + 4.4, 2.2, 1.1, 0.7, 2.6, 0, 1.2);
    st.box('moss', 0, y0 + 0.6, 0, 7.6, 0.04, 7.6, 0);
    st.done(group, [['stone', mats.stone], ['dark', mats.dark], ['moss', mats.moss, false]]);
    out.items.push({ id: 'dportal', name: 'Portal Ruins', x: p.x, z: p.z, r: 40 });
  }

  // =============================================================== ABANDONED RESEARCH STATION
  {
    const cp = dn.camp, st = Site(cp.x, cp.z, cp.yaw), { P } = st, R = mulberry32(88), y0 = cp.y;
    // bell tents
    const tentG = (r, h) => { const g = new THREE.ConeGeometry(r, h, 10, 1, true); g.translate(0, h / 2, 0); return g; };
    const tents = [[-6, -6, 0xb9a67a], [-6.5, 5.5, 0x6d7a58], [5.5, -8.5, 0xb9a67a]];
    tents.forEach(([lx, lz, col], i) => {
      const gh = st.gy(lx, lz); st.put(i === 1 ? 'canvas2' : 'canvas', tentG(2.4, 2.5), lx, gh, lz, R() * 3);
      st.put('woodDark', cylG(0.06, 0.06, 2.9, 6, 1), lx, gh + 1.45, lz); st.colCirc(lx, lz, 2.0, gh + 2.2);
      st.put('cloth', new THREE.CircleGeometry(0.4, 12).rotateX(-Math.PI / 2), lx + 1.6, gh + 0.04, lz, 0);
    });
    // long table + benches + crates
    st.box('wood', 2.5, y0, -1, 3.4, 0.08, 1.2, 0); for (const [dx, dz] of [[-1.5, -0.45], [1.5, -0.45], [-1.5, 0.45], [1.5, 0.45]]) st.box('woodDark', 2.5 + dx, y0, -1 + dz, 0.1, 0.76, 0.1);
    st.box('wood', 2.5, y0 + 0.76, -1, 3.4, 0.08, 1.2); st.colBox(2.5, -1, 1.7, 0.6, y0 + 0.84);
    for (const sz of [-1, 1]) { st.box('woodDark', 2.5, y0 + 0.42, -1 + sz * 1.0, 3.2, 0.07, 0.35); st.colBox(2.5, -1 + sz * 1.0, 1.6, 0.18, y0 + 0.5); }
    const crates = [[0, 7, 0], [1.0, 7.2, 0.4], [0.4, 8.2, 1.1], [-1, 6.6, 0.2], [8, 3, 0.3], [8.9, 3.2, 1.2], [9.2, 2.1, 0.7]];
    crates.forEach(([i, lx, lz], k) => { const gh = st.gy(lx, lz), s = 0.8 + R() * 0.25; st.put(k % 2 ? 'crate' : 'crate2', boxG(s, s, s, 0.8), lx, gh + s / 2, lz + (k % 3) * 0.5, R() * 3); st.colCirc(lx, lz + (k % 3) * 0.5, s * 0.7, gh + s); });
    for (let k = 0; k < 4; k++) { const lx = -2 + k * 1.1, lz = -8.5, gh = st.gy(lx, lz); st.put(k % 2 ? 'rust' : 'metal', cylG(0.38, 0.38, 0.95, 12, 1), lx, gh + 0.47, lz); st.colCirc(lx, lz, 0.42, gh + 0.95); }
    // fire pit
    { const lx = 0.5, lz = 2.8, gh = st.gy(lx, lz); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; st.put('dark', boxG(0.34, 0.26, 0.3, 0.4), lx + Math.cos(a) * 0.8, gh + 0.12, lz + Math.sin(a) * 0.8, a); } st.put('ash', cylG(0.7, 0.7, 0.05, 14, 1), lx, gh + 0.03, lz); for (let k = 0; k < 3; k++) st.put('woodDark', cylG(0.07, 0.07, 1.0, 6, 1), lx, gh + 0.12, lz, k * 2.1, 0, Math.PI / 2); st.colCirc(lx, lz, 0.95, gh + 0.3); }
    // radio mast with a flag
    { const lx = -1, lz = 0, gh = st.gy(lx, lz); st.put('metal', cylG(0.07, 0.1, 8, 8, 2), lx, gh + 4, lz); st.put('cloth', new THREE.PlaneGeometry(1.4, 0.8), lx + 0.75, gh + 7.4, lz); st.put('metal', cylG(0.05, 0.05, 1.4, 6, 1), lx, gh + 7.1, lz, 0, 0, Math.PI / 2); st.colCirc(lx, lz, 0.25); }
    // lookout tower: four legs, bracing, a deck with a rail, and a long ramp-stair up the side
    const TX = 3, TZ = 9, deckY = y0 + 6.2, gT = st.gy(TX, TZ);
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { const g0 = st.gy(TX + dx, TZ + dz); st.box('woodDark', TX + dx, g0 - 0.2, TZ + dz, 0.28, deckY - g0 + 0.2, 0.28); st.colCirc(TX + dx, TZ + dz, 0.25); }
    for (const yy of [2.2, 4.2]) for (const [dx, dz, w, d] of [[0, -1.5, 3.2, 0.1], [0, 1.5, 3.2, 0.1], [-1.5, 0, 0.1, 3.2], [1.5, 0, 0.1, 3.2]]) st.box('woodDark', TX + dx, y0 + yy, TZ + dz, w, 0.14, d);
    st.box('wood', TX, deckY, TZ, 3.8, 0.18, 3.8); st.floor(TX, TZ, 1.9, 1.9, deckY + 0.18);
    for (const [dx, dz, w, d] of [[0, -1.8, 3.8, 0.08], [0, 1.8, 3.8, 0.08], [1.8, 0, 0.08, 3.8]]) { st.box('woodDark', TX + dx, deckY + 0.18, TZ + dz, w, 1.0, d); st.colBox(TX + dx, TZ + dz, w / 2, d / 2, deckY + 1.2); }
    st.box('woodDark', TX - 1.8, deckY + 0.18, TZ - 1.5, 0.08, 1.0, 0.9); st.colBox(TX - 1.8, TZ - 1.5, 0.05, 0.45, deckY + 1.2); st.box('woodDark', TX - 1.8, deckY + 0.18, TZ + 1.5, 0.08, 1.0, 0.9); st.colBox(TX - 1.8, TZ + 1.5, 0.05, 0.45, deckY + 1.2);
    st.box('woodDark', TX, deckY + 3.3, TZ, 4.2, 0.12, 4.2); for (const [dx, dz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) st.box('woodDark', TX + dx, deckY + 0.18, TZ + dz, 0.1, 3.2, 0.1);
    // stair: a ramp climbing along local +x...-x side; enters the deck through the open west side
    { const run = 11.5, [rx, rz] = st.W(TX - 1.9 - run / 2 + 0.2, TZ); S.ramps.push({ x: rx, z: rz, hx: run / 2, hz: 0.75, c: Math.cos(st.phi), s: Math.sin(st.phi), y0: st.gy(TX - 1.9 - run + 0.2, TZ) + 0.05, y1: deckY + 0.18, br: Math.hypot(run / 2, 0.75) });
      const n = 26; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, lx = TX - 1.9 - run + 0.2 + t * run, gg = st.gy(lx, TZ), yy = gg + 0.05 + (deckY + 0.18 - gg - 0.05) * t; st.box('wood', lx, yy - 0.12, TZ, run / n + 0.02, 0.12, 1.5); }
      for (const sz of [-1, 1]) { const lx0 = TX - 1.9 - run + 0.2; for (let k = 0; k <= 6; k++) { const t = k / 6, lx = lx0 + t * run, gg = st.gy(lx, TZ + sz * 0.78), yy = gg + 0.05 + (deckY + 0.18 - gg - 0.05) * t; st.box('woodDark', lx, yy, TZ + sz * 0.78, 0.09, 1.0, 0.09); } st.colBox(TX - 1.9 - run / 2 + 0.2, TZ + sz * 0.85, run / 2, 0.06, undefined); } }
    // sign + journal board
    { const lx = 3.8, lz = 5.2, gh = st.gy(lx, lz), tex = signTexture([['RESEARCH STATION', 74], ['Raptor nests to the east.', 44], ['Keep your distance.', 44]]);
      st.box('woodDark', lx - 0.7, gh, lz, 0.14, 2.0, 0.14); st.box('woodDark', lx + 0.7, gh, lz, 0.14, 2.0, 0.14); st.colBox(lx, lz, 0.9, 0.1, gh + 2);
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide })); const [wx, wz] = st.W(lx, lz); sg.position.set(wx, gh + 1.55, wz); sg.rotation.y = -st.phi - Math.PI / 2; group.add(sg); }
    st.done(group, [['wood', mats.wood], ['woodDark', mats.woodDark], ['canvas', mats.canvas], ['canvas2', mats.canvas2], ['metal', mats.metal], ['rust', mats.rust], ['crate', mats.crate], ['crate2', mats.crate2], ['dark', mats.dark], ['ash', mats.ash, false], ['cloth', mats.cloth]]);
    // a lantern on the table (keeps the camp lit at night) and a flickering fire
    const [lx, lz] = st.W(0.5, 2.8); const fl = makeTorch(group, lx, st.gy(0.5, 2.8) + 0.25, lz, 1.5); void fl;
    const L = pool.add(0xff9a50, 20, 1.5, group, lx, st.gy(0.5, 2.8) + 1.2, lz); L.intensity = 0;
    tickers.push((t, night) => { L.intensity = (4 + 6 * night) * (0.88 + 0.12 * Math.sin(t * 9) * Math.sin(t * 4.3)); });
    out.tower = { top: { x: st.W(TX, TZ)[0], z: st.W(TX, TZ)[1], y: deckY + 0.18 } };
    out.items.push({ id: 'dcamp', name: 'Research Station', x: cp.x, z: cp.z, r: 30 });
  }

  // =============================================================== THE OTHER TWO NESTING GROUNDS (the helicopter's stores among the eggs)
  for (const [nn, big, name, id] of [[dn.hatch, false, 'Raptor Hatchery', 'dhatch'], [dn.horn, true, 'Horned Nesting Ground', 'dhorn']]) {
    if (!nn) continue;
    const st = Site(nn.x, nn.z, 0.7), R = mulberry32(big ? 7 : 5);
    const eggG = (s) => new THREE.SphereGeometry(1, 10, 8).scale(0.17 * s, 0.24 * s, 0.17 * s);
    // the store nest in the middle: the toolkit crate (or the fuel drums) lies in it among the eggs, brooded like one more egg.
    // It has no collider, so you can step in and take what is yours.
    { const gh = st.gy(0, 0), s = big ? 2.3 : 1.7;
      st.put('nest', new THREE.TorusGeometry(1.15 * s, 0.3 * s, 8, 22).rotateX(Math.PI / 2), 0, gh + 0.16 * s, 0, 0.3);
      st.put('nest', new THREE.CylinderGeometry(1.0 * s, 0.85 * s, 0.22, 16), 0, gh + 0.09, 0);
      for (let k = 0; k < 9; k++) { const aa = k / 9 * TAU + R() * 0.4, rr = 1.15 * s + (R() - 0.5) * 0.3; st.put('woodDark', cylG(0.03, 0.04, 0.9 + R() * 0.8, 5, 1), Math.cos(aa) * rr, gh + 0.32 * s, Math.sin(aa) * rr, aa + Math.PI / 2 + (R() - 0.5) * 0.5, 0, Math.PI / 2); }   // twigs woven into the rim
      const ne = big ? 4 : 6; for (let k = 0; k < ne; k++) { const aa = k / ne * TAU + 0.4, rr = 0.6 * s; st.put(big ? 'eggG' : 'egg', eggG(big ? 2.6 : 1.1), Math.cos(aa) * rr, gh + 0.22 + (big ? 0.42 : 0.2), Math.sin(aa) * rr, R() * 3, R() * 0.4, 0); }
      if (!big) {
        // the crate it came in, split open and dragged apart: boards, the lid, a torn tarp, a spanner the raptors had no use for
        for (let k = 0; k < 6; k++) { const aa = R() * TAU, rr = 3.2 + R() * 3.5, lx = Math.cos(aa) * rr, lz = Math.sin(aa) * rr; st.put('crate', boxG(1.1 + R() * 0.4, 0.04, 0.16, 0.6), lx, st.gy(lx, lz) + 0.03, lz, R() * 3, 0, (R() - 0.5) * 0.2); }
        { const lx = -3.6, lz = 2.2, g0 = st.gy(lx, lz); st.put('crate', boxG(1.2, 0.08, 0.8, 0.6), lx, g0 + 0.16, lz, 0.5, 0.3, 0.1); st.put('dark', boxG(0.3, 0.02, 0.08, 1), lx + 0.1, g0 + 0.24, lz, 0.5, 0.3, 0.1); }
        { const lx = 3.0, lz = -3.4, g0 = st.gy(lx, lz); st.put('canvas', boxG(1.8, 0.03, 1.3, 1), lx, g0 + 0.05, lz, 1.1, 0.06, -0.08); st.put('canvas', boxG(0.9, 0.03, 0.7, 1), lx + 0.9, g0 + 0.18, lz + 0.4, 1.4, 0.5, 0.3); }
        { const lx = 2.2, lz = 2.6, g0 = st.gy(lx, lz); st.put('metal', boxG(0.28, 0.03, 0.05, 1), lx, g0 + 0.03, lz, 0.8); st.put('metal', cylG(0.045, 0.045, 0.04, 8, 1), lx + 0.15, g0 + 0.03, lz + 0.1); }
      } else {
        // a drum that rolled out, dented and empty, and the hose from the pump
        { const lx = -3.8, lz = 3.4, g0 = st.gy(lx, lz); st.put('rust', cylG(0.36, 0.36, 0.95, 14, 1), lx, g0 + 0.36, lz, 0.9, 0, Math.PI / 2); st.put('dark', cylG(0.37, 0.37, 0.06, 14, 1), lx + 0.3, g0 + 0.36, lz - 0.22, 0.9, 0, Math.PI / 2); }
        { const lx = 3.4, lz = -2.6, g0 = st.gy(lx, lz); st.put('dark', new THREE.TorusGeometry(0.55, 0.04, 6, 18, Math.PI * 1.5).rotateX(Math.PI / 2), lx, g0 + 0.05, lz, 0.4); }
      }
    }
    const N = big ? 4 : 6;
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU + R() * 0.5, r = (big ? 8 : 6.5) + R() * 8, lx = Math.cos(a) * r, lz = Math.sin(a) * r, gh = st.gy(lx, lz), s = (big ? 1.7 : 0.9) + R() * 0.4;
      st.put('nest', new THREE.TorusGeometry(1.15 * s, 0.34 * s, 8, 18).rotateX(Math.PI / 2), lx, gh + 0.2 * s, lz, R() * 3);
      st.put('nest', new THREE.CylinderGeometry(1.0 * s, 0.85 * s, 0.25, 14), lx, gh + 0.1, lz);
      const ne = big ? 5 : 3 + (R() * 3 | 0); for (let k = 0; k < ne; k++) { const aa = k / ne * TAU + R(), rr = 0.36 * s; st.put(big ? 'eggG' : 'egg', eggG(big ? 2.6 : 1), lx + Math.cos(aa) * rr, gh + 0.3 * s + (big ? 0.25 : 0), lz + Math.sin(aa) * rr, R() * 3, R() * 0.4, 0); }
      st.colCirc(lx, lz, 1.2 * s, gh + 0.5);
    }
    for (let k = 0; k < 10; k++) { const a = R() * TAU, r = 6 + R() * 14, lx = Math.cos(a) * r, lz = Math.sin(a) * r, gh = st.gy(lx, lz), l = 0.6 + R() * 1.2; st.put('bone', cylG(0.07, 0.09, l, 6, 1), lx, gh + 0.1, lz, R() * 3, 0, Math.PI / 2 + (R() - 0.5) * 0.3); }
    st.done(group, [['nest', mats.nest], ['egg', mats.egg], ['eggG', mats.eggG], ['bone', mats.bone], ['dark', mats.dark], ['woodDark', mats.woodDark], ['crate', mats.crate], ['canvas', mats.canvas], ['metal', mats.metal], ['rust', mats.rust]]);
    out.items.push({ id, name, x: nn.x, z: nn.z, r: 24 });
  }

  // =============================================================== RAPTOR NESTING VALLEY
  {
    const nn = dn.nests, st = Site(nn.x, nn.z, 0.4), { P } = st, R = mulberry32(99);
    const eggG = (s) => new THREE.SphereGeometry(1, 10, 8).scale(0.17 * s, 0.24 * s, 0.17 * s);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + R() * 0.5, r = i === 0 ? 0 : 6 + R() * 9, lx = Math.cos(a) * r, lz = Math.sin(a) * r, gh = st.gy(lx, lz), s = 0.9 + R() * 0.5;
      st.put('nest', new THREE.TorusGeometry(1.15 * s, 0.34 * s, 8, 18).rotateX(Math.PI / 2), lx, gh + 0.2 * s, lz, R() * 3);
      st.put('nest', new THREE.CylinderGeometry(1.0 * s, 0.85 * s, 0.25, 14), lx, gh + 0.1, lz);
      const ne = 3 + (R() * 3 | 0); for (let k = 0; k < ne; k++) { const aa = k / ne * TAU + R(), rr = 0.35 * s, big = R() < 0.1; st.put(big ? 'eggG' : 'egg', eggG(big ? 1.35 : 1), lx + Math.cos(aa) * rr, gh + 0.4 * s, lz + Math.sin(aa) * rr, R() * 3, R() * 0.4, R() * 0.4); }
      st.colCirc(lx, lz, 1.25 * s, gh + 0.5);
    }
    // bones and big rocks in the valley
    for (let k = 0; k < 14; k++) { const a = R() * TAU, r = 4 + R() * 18, lx = Math.cos(a) * r, lz = Math.sin(a) * r, gh = st.gy(lx, lz), l = 0.7 + R() * 1.3; st.put('bone', cylG(0.07, 0.09, l, 6, 1), lx, gh + 0.1, lz, R() * 3, 0, Math.PI / 2 + (R() - 0.5) * 0.3); st.put('bone', new THREE.SphereGeometry(0.13, 6, 5), lx + Math.cos(a) * l * 0.5, gh + 0.12, lz + Math.sin(a) * l * 0.5); }
    for (let k = 0; k < 10; k++) { const a = R() * TAU, r = 10 + R() * 16, lx = Math.cos(a) * r, lz = Math.sin(a) * r, gh = st.gy(lx, lz), s = 0.9 + R() * 1.8; st.put('dark', new THREE.IcosahedronGeometry(s, 1).scale(1.2, 0.75, 1), lx, gh + s * 0.28, lz, R() * 3); st.colCirc(lx, lz, s * 0.85, gh + s * 0.7); }
    st.done(group, [['nest', mats.nest], ['egg', mats.egg], ['eggG', mats.eggG], ['bone', mats.bone], ['dark', mats.dark]]);
    out.items.push({ id: 'dnest', name: 'Raptor Nests', x: nn.x, z: nn.z, r: 30 });
  }

  // =============================================================== GIANT FOSSIL SKELETON
  {
    const bn = dn.bones, st = Site(bn.x, bn.z, bn.yaw), { P } = st, y0 = bn.y;
    const curve = (t) => [-9 + t * 18.5, y0 + 1.5 + 1.3 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05)) - 1.0 * Math.max(0, t - 0.75) * 3 * 0 , 0];
    // spine (vertebrae) from the tail tip to the skull
    for (let i = 0; i < 40; i++) {
      const t = i / 39, lx = -11 + t * 20, bump = Math.sin(Math.PI * Math.min(1, t * 1.05)), ly = y0 + 0.8 + 2.0 * bump - (t < 0.4 ? (0.4 - t) * 1.2 : 0), r = (t < 0.3 ? 0.14 + t * 0.7 : 0.35) * (t > 0.88 ? 0.7 : 1);
      st.put('bone', new THREE.CylinderGeometry(r, r * 1.05, 0.46, 8).rotateZ(Math.PI / 2), lx, ly, 0);
      if (i % 2 === 0 && t > 0.1) st.put('bone', new THREE.ConeGeometry(r * 0.5, 0.7 + 0.4 * bump, 5), lx, ly + r + 0.2, 0);
      // ribs: arcs curving down and inwards (only over the chest)
      if (t > 0.45 && t < 0.86 && i % 2 === 1) for (const sg of [-1, 1]) {
        const s0 = 1.35 + 1.1 * Math.sin(Math.PI * (t - 0.4) / 0.5), rib = new THREE.TorusGeometry(s0, 0.1, 5, 14, Math.PI * 0.82);
        // torus lies in the xy plane: rotate it so its arc spans from the spine out to the side and down
        rib.rotateY(Math.PI / 2); rib.rotateZ(0); rib.rotateX(sg > 0 ? Math.PI * 0.1 : -Math.PI * 0.1 + Math.PI);
        st.put('bone', rib, lx, ly - 0.15, 0);
        const [wx, wz] = st.W(lx, sg * s0 * 0.95); S.colCircles.push({ x: wx, z: wz, r: 0.28, top: y0 + 3 });
      }
    }
    // skull: boxy snout + cranium + jaw + teeth + eye sockets
    const sx = 10.2, sy = y0 + 1.4;
    st.put('bone', new THREE.BoxGeometry(2.8, 0.9, 1.0), sx + 1.0, sy + 0.25, 0); st.put('bone', new THREE.BoxGeometry(1.6, 1.4, 1.35), sx - 0.7, sy + 0.55, 0);
    st.put('bone', new THREE.BoxGeometry(2.6, 0.32, 0.9), sx + 0.9, sy - 0.55, 0, 0, 0, 0.06);
    for (let k = 0; k < 12; k++) for (const sg of [-1, 1]) { st.put('bone', new THREE.ConeGeometry(0.075, 0.32, 5).rotateX(Math.PI), sx + 0.1 + k * 0.2, sy - 0.2, sg * 0.42); st.put('bone', new THREE.ConeGeometry(0.06, 0.26, 5), sx + 0.2 + k * 0.18, sy - 0.4, sg * 0.4); }
    for (const sg of [-1, 1]) st.put('ash', new THREE.SphereGeometry(0.28, 8, 6), sx - 0.3, sy + 0.8, sg * 0.62);
    { const [wx, wz] = st.W(sx + 0.5, 0); S.colBoxes.push({ x: wx, z: wz, hx: 2.2, hz: 0.6, c: st.c, s: st.s, br: 2.4, top: y0 + 2.6 }); }
    // legs: femur + tibia + foot bones, and a few leaning fragments
    for (const sg of [-1, 1]) { st.put('bone', new THREE.CylinderGeometry(0.28, 0.34, 3.0, 8), 0.5, y0 + 0.9, sg * 1.55, 0, 0, 0.7); st.put('bone', new THREE.CylinderGeometry(0.2, 0.26, 2.6, 8), -0.9, y0 + 0.4, sg * 1.55, 0, 0, -0.9); for (let k = 0; k < 3; k++) st.put('bone', new THREE.ConeGeometry(0.1, 0.9, 5).rotateZ(Math.PI / 2), -2.2, y0 + 0.15, sg * 1.55 + (k - 1) * 0.3); const [wx, wz] = st.W(0.1, sg * 1.55); S.colCircles.push({ x: wx, z: wz, r: 0.5, top: y0 + 1.6 }); }
    // ground cover: moss tufts on the mound
    st.put('moss', new THREE.CylinderGeometry(9, 9.6, 0.06, 20), 0, y0 + 0.04, 0);
    st.done(group, [['bone', mats.bone], ['ash', mats.ash, false], ['moss', mats.moss, false]]);
    out.items.push({ id: 'dbones', name: 'Fossil Hill', x: bn.x, z: bn.z, r: 25 });
  }

  out.update = (t, st) => { for (const f of tickers) f(t, st.night); };
  return out;
}
