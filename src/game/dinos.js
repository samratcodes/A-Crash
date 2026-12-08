// The dinosaur island's inhabitants. Friendly herbivores (brachiosaurus, parasaurolophus) graze and wander; triceratops and stegosaurus are
// peaceful until hurt, then fight back; the T-Rex and velociraptor pack are violent hunters. Every dinosaur is one rigged draw call
// (same vertex-shader skeleton as the animals) and exposes the target interface the weapons use: hp / dead / hitSpheres() / damage().
import * as THREE from 'three';
import { SPECIES } from './animal_geo.js';
import { hitVolume } from './hitfill.js';
import { makeMaterial } from './animal_mat.js';
import { DINOS, CREATURES, lookOf } from './creatures/index.js';
import { bind as bindModel, beginFrame as modelFrame } from './creatures/model_runtime.js';
import { world, groundH, waterSurface, DINO } from './world.js';
import { mulberry32, clamp } from './noise.js';

const TAU = Math.PI * 2;

// stats / spawn rules / body of every dinosaur live in its own file (creatures/trex.js, raptor.js ...)
const CFG = {};
for (const d of DINOS) CFG[d.id] = d.stats;
const BIPED = { trex: 1, raptor: 1, para: 1 };

export function makeDinos(scene, ctx) {
  const { grid, structures, audio, camera, volcano } = ctx;
  const dn = world.dino, rs = mulberry32(31337);
  const species = {}; const get = (k, v = 0) => species[k + v] || (species[k + v] = SPECIES[k](v));
  const list = [], circles = [];
  const slopeAt = (x, z) => Math.hypot(groundH(x + 3, z) - groundH(x - 3, z), groundH(x, z + 3) - groundH(x, z - 3)) / 6;
  const wetAt = (x, z) => { const w = waterSurface(x, z); return w > -1e8 ? w - groundH(x, z) : 0; };
  const nearVolc = (x, z, m = 30) => world.volcanoes.some((v) => v.x > 0 && Math.hypot(x - v.x, z - v.z) < v.Rb + m);
  const onIsland = (x, z) => Math.hypot(x - DINO.x, z - DINO.z) < DINO.R * 0.92;
  const okLand = (x, z, r = 2) => onIsland(x, z) && groundH(x, z) > 2.2 && wetAt(x, z) < 0.25 && slopeAt(x, z) < 0.42 && !nearVolc(x, z);

  const MASS = {};
  for (const d of DINOS) MASS[d.id] = d.mass;
  function spawn(kind, x, z, variant = 0, home = null) {
    const look = lookOf(kind), sp = get(look, variant), cfg = CFG[kind], mat = makeMaterial(look, variant, rs()), mesh = new THREE.Mesh(sp.geo, mat);
    mesh.rotation.order = 'YZX'; mesh.frustumCulled = true; mesh.castShadow = false; mesh.receiveShadow = true; scene.add(mesh);
    const a = {
      kind, cfg, sp, mesh, mat, u: mat.userData.u, x, z, y: groundH(x, z), h: rs() * TAU, speed: 0, state: 'idle', st: rs() * 4, ph: rs(), amp: 0, pitch: 0, roll: 0, scale: 0.92 + rs() * 0.16,
      home: home || { x, z, r: 90 }, tx: x, tz: z, cd: 0, stam: cfg.stamina || 0, stuck: 0, headP: 0, headY: 0, hpT: 0, hyT: 0, nextCall: 5 + rs() * 20, alertT: 0, windup: 0, hitDone: false, warned: false,
      hp: cfg.hp, max: cfg.hp, dead: false, deadT: 0, fall: 0, hurtT: 0, angry: 0, leader: null, pack: null, flank: 0, circ: { x, z, r: cfg.r * 0.8 }, dormant: false, lastStep: 0, tail: 0.3, graze: 0, wasChase: false,
    };
    a.mesh.scale.setScalar(a.scale); a.radius = cfg.r * a.scale;
    const hv = hitVolume(sp, kind, sp.hit); a.bound = { y: hv.y * a.scale, r: hv.r * a.scale };      // hand-placed spheres + gap fillers (hitfill.js)
    a.hitSpheres = (out) => {
      if (!a.dead && a.model && a.model.hitSpheres && a.model.root.visible && a.model.hitSpheres(out, a)) return;
      const c = Math.cos(a.h), s = Math.sin(a.h), k = a.scale;
      for (const [lx, ly, r, head, lz = 0] of hv.list) { const fx = lx * k, fy = ly * k, fz = lz * k; if (a.dead) out.push([a.x + (c * fx) * (1 - a.fall) - s * fy * a.fall * 0.2, a.y + fy * (1 - a.fall) + r * k * 0.6, a.z + (s * fx) * (1 - a.fall) + c * fy * a.fall * 0.2, r * k, 0]); else out.push([a.x + c * fx - s * fz, a.y + fy, a.z + s * fx + c * fz, r * k, head ? 1 : 0]); }
    };
    a.kx = 0; a.kz = 0; a.mass = MASS[kind] || 3;
    a.push = (vx, vz) => { const k = 1 / a.mass; a.kx += vx * k; a.kz += vz * k; const sp = Math.hypot(a.kx, a.kz); if (sp > 20) { a.kx *= 20 / sp; a.kz *= 20 / sp; } a.speed *= 0.7; };
    a.damage = (dmg, fx, fz, head) => {
      if (a.dead) return; a.hp -= dmg; a.hurtT = 1.2; a.shotAt = { x: fx, z: fz };
      if (a.hp <= 0) { a.dead = true; a.deadT = 0; a.state = 'dead'; a.dv = Math.min(12, Math.abs(a.speed || 0)); a.hopV = 0; a.fside = Math.random() < 0.5 ? -1 : 1; if (a.kind !== 'friendly') { /* nothing: carcass drops */ } audio.call(cfg.snd, Math.hypot(a.x - fx, a.z - fz), 0); if (out.onKilled) out.onKilled(a); return; }
      if (cfg.kind === 'friendly') { a.state = 'flee'; a.st = 6; const d = Math.hypot(a.x - fx, a.z - fz) || 1; a.tx = a.x + (a.x - fx) / d * 90; a.tz = a.z + (a.z - fz) / d * 90; if (a.leader) a.leader.state = 'flee'; if (rs() < 0.5) audio.call(cfg.snd, d, 0); }
      else if (a.state !== 'chase' && a.state !== 'attack') { a.state = 'chase'; a.stam = cfg.stamina; a.angry = 14; a.warned = false; audio.call(cfg.snd, Math.hypot(a.x - fx, a.z - fz), 0); }
      else a.angry = 14;
      if (a.pack) for (const o of a.pack) if (o !== a && !o.dead && o.state !== 'chase' && o.state !== 'attack') { o.state = 'chase'; o.stam = o.cfg.stamina; o.angry = 14; }
    };
    a.dist = 0; list.push(a); circles.push(a.circ); place(a, 0);
    bindModel(a, CREATURES[kind], variant);       // optional imported 3D model (creatures/<id>.js -> model); the built-in body stays if it cannot be used
    return a;
  }
  function place(a, dt) {
    const c = Math.cos(a.h), s = Math.sin(a.h), L = a.sp.len * 0.3 * a.scale, Wd = a.sp.wid * 0.45 * a.scale;
    const hF = groundH(a.x + c * L, a.z + s * L), hB = groundH(a.x - c * L, a.z - s * L), hL = groundH(a.x - s * Wd, a.z + c * Wd), hR = groundH(a.x + s * Wd, a.z - c * Wd);
    const k = dt > 0 ? Math.min(1, dt * 6) : 1;
    a.pitch += (Math.atan2(hF - hB, L * 2) * 0.8 - a.pitch) * k; a.roll += (-Math.atan2(hL - hR, Wd * 2) * 0.8 - a.roll) * k;
    a.y += (Math.max(hF, hB, hL, hR) * 0.35 + ((hF + hB + hL + hR) / 4) * 0.65 - a.y) * k;
    const m = a.mesh, H = a.sp.height * a.scale;
    m.position.set(a.x, a.y - 0.04 + (a.model && a.model.animated ? 0 : Math.sin(a.ph * TAU * 2) * 0.015 * a.amp * a.scale) + (a.hop || 0), a.z);
    if (a.fall > 0) { m.position.y += H * 0.3 * a.fall; m.position.x -= s * 0; }
    m.rotation.set(a.roll + a.fall * 1.5 * (a.fside || 1), -a.h, a.pitch, 'YZX');
  }
  function pickTarget(a, maxR) {
    for (let k = 0; k < 10; k++) {
      const ang = rs() * TAU, r = 10 + rs() * (maxR || a.home.r), x = a.home.x + Math.cos(ang) * r, z = a.home.z + Math.sin(ang) * r;
      if (okLand(x, z, a.cfg.r)) { a.tx = x; a.tz = z; return true; }
    }
    a.tx = a.home.x; a.tz = a.home.z; return false;
  }
  function steer(a, dt, desiredH, speed, turnMul = 1) {
    let dh = desiredH - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const mt = a.cfg.turn * turnMul * dt; a.h += clamp(dh, -mt, mt);
    const face = Math.max(0.12, Math.cos(clamp(dh, -1.4, 1.4)));
    a.speed += (speed * face - a.speed) * Math.min(1, dt * 2.6);
    const nx = a.x + Math.cos(a.h) * a.speed * dt, nz = a.z + Math.sin(a.h) * a.speed * dt, p = { x: nx, z: nz };
    if (wetAt(nx, nz) > 0.7 || groundH(nx, nz) < 0.9 || nearVolc(nx, nz, 4) || !onIsland(nx, nz)) { a.speed *= 0.3; a.stuck += dt * 2; a.h += (a.stuckDir || (a.stuckDir = rs() < 0.5 ? 1 : -1)) * 1.4 * dt * 3; return; }
    a.stuckDir = 0;
    const cr = Math.min(a.radius, 0.9);     // big dinosaurs push through the undergrowth; only solid obstacles stop them
    grid.resolve(p, cr, a.y); structures.collide(p, cr, a.y);
    const moved = Math.hypot(p.x - a.x, p.z - a.z), want = a.speed * dt;
    if (want > 0.002 && moved < want * 0.4) a.stuck += dt; else a.stuck = Math.max(0, a.stuck - dt);
    a.x = p.x; a.z = p.z; a.circ.x = a.x; a.circ.z = a.z;
  }
  function knock(a, dt) {
    const sp = Math.hypot(a.kx, a.kz); if (sp < 0.25) { a.kx = a.kz = 0; return; }
    const p = { x: a.x + a.kx * dt, z: a.z + a.kz * dt };
    if (wetAt(p.x, p.z) > 0.8 || groundH(p.x, p.z) < 0.9 || !onIsland(p.x, p.z)) { a.kx = a.kz = 0; return; }
    const cr = Math.min(a.radius, 0.9); grid.resolve(p, cr, a.y); structures.collide(p, cr, a.y);
    a.x = p.x; a.z = p.z; a.circ.x = a.x; a.circ.z = a.z;
    const f = Math.pow(0.04, dt); a.kx *= f; a.kz *= f;
  }
  function gait(a, dt, camD) {
    const cfg = a.cfg;
    const prev = Math.floor(a.ph * 2);
    a.ph = (a.ph + a.speed / cfg.stride * dt * 0.5) % 1; a.amp += (clamp(a.speed / 3.2, 0, 1) * (a.speed > 5 ? 1.15 : 1) * cfg.ampK - a.amp) * Math.min(1, dt * 6);
    if (Math.floor(a.ph * 2) !== prev && a.speed > 1 && camD < 90 && (a.kind === 'trex' || a.kind === 'brachio' || a.kind === 'trike')) out.stomp(a, camD);
  }
  function applyUniforms(a, t, dt) {
    const u = a.u; u.uPh.value = a.ph; u.uAmp.value = a.amp; u.uTimeA.value = t;
    a.headP += (a.hpT - a.headP) * Math.min(1, dt * 4); a.headY += (a.hyT - a.headY) * Math.min(1, dt * 4);
    u.uHeadP.value = a.headP; u.uHeadY.value = a.headY; u.uRear.value = 0; u.uTail.value = a.tail;
    if (a.model) a.model.update(a, dt);
  }

  // ---------------------------------------------------------------- populate the island
  const spot = (cx, cz, rMin, rMax, minPortal = 0, tries = 500) => {
    for (let k = 0; k < tries; k++) {
      const ang = rs() * TAU, r = rMin + rs() * (rMax - rMin), x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r;
      if (!okLand(x, z, 3)) continue;
      if (Math.hypot(x - dn.portal.x, z - dn.portal.z) < minPortal) continue;
      if (Math.hypot(x - dn.camp.x, z - dn.camp.z) < 22) continue;
      if (list.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + 7)) continue;
      return [x, z];
    }
    return null;
  };
  const herd = (kind, n, cx, cz, rMin, rMax, spread, homeR, minPortal) => {
    const c = spot(cx, cz, rMin, rMax, minPortal); if (!c) return;
    let leader = null;
    for (let i = 0; i < n; i++) {
      const p = leader ? spot(c[0], c[1], 8, spread, minPortal, 120) : c; if (!p) continue;
      const a = spawn(kind, p[0], p[1], i % 2, { x: c[0], z: c[1], r: homeR }); if (!leader) leader = a; else a.leader = leader;
    }
  };
  const L = dn.lake, C = dn.centre, P = dn.portal, N = dn.nests, B = dn.bones;
  // each dinosaur file decides where its herd / pack lives (called in registry order)
  const SPAWN = { dn, L, C, P, N, B, herd, spot, spawn };
  for (const d of DINOS) if (d.spawn) d.spawn(SPAWN);
  // the wrecked helicopter's guards
  let bossObj = null;
  { const pe = world.extras.find((e) => e.id === 'dpod');
    if (pe) {
      const px = pe.x + Math.cos(pe.yaw) * 14, pz = pe.z + Math.sin(pe.yaw) * 14; bossObj = makeBoss(px, pz);
      for (let k = 0; k < 2; k++) { const pack = []; for (let i = 0; i < 3; i++) { const p = spot(pe.x, pe.z, 14, 46, 0, 300); if (!p) continue; const a = spawn('raptor', p[0], p[1], (i + k) % 2, { x: pe.x, z: pe.z, r: 30 }); a.guard = { x: pe.x, z: pe.z, r: 30, leash: 85 }; a.flank = (i - 1) * 0.6; pack.push(a); } for (const a of pack) a.pack = pack; }
    } }
  // the nesting grounds where the helicopter's stores ended up: a raptor pack over the toolkit, a pair of triceratops over the fuel drums
  if (dn.hatch) { const pack = []; for (let i = 0; i < 3; i++) { const p = spot(dn.hatch.x, dn.hatch.z, 6, 20, 0, 300); if (!p) continue; const a = spawn('raptor', p[0], p[1], i % 2, { x: dn.hatch.x, z: dn.hatch.z, r: 24 }); a.guard = { x: dn.hatch.x, z: dn.hatch.z, r: 22, leash: 80 }; a.flank = (i - 1) * 0.6; pack.push(a); } for (const a of pack) a.pack = pack; }
  if (dn.horn) { let lead = null; for (let i = 0; i < 2; i++) { const p = spot(dn.horn.x, dn.horn.z, 8, 18, 0, 300); if (!p) continue; const a = spawn('trike', p[0], p[1], i % 2, { x: dn.horn.x, z: dn.horn.z, r: 20 }); a.nest = { x: dn.horn.x, z: dn.horn.z, r: 19 }; if (lead) a.leader = lead; else lead = a; } }
  { const pack = []; for (let i = 0; i < 3; i++) { const p = spot(C.x + 80, C.z + 80, 6, 50, 150); if (!p) continue; const a = spawn('raptor', p[0], p[1], (i + 1) % 2, { x: C.x + 80, z: C.z + 80, r: 70 }); a.flank = (i - 1) * 0.6; pack.push(a); } for (const a of pack) a.pack = pack; }

  // no tyrannosaur keeps house on a nesting ground: a roaming rex whose range would take in the toolkit or the fuel lives further off
  // (the rex of the bones stays at the bones: world.js keeps the nesting grounds out of its range)
  for (const a of list) {
    if (a.kind !== 'trex' || a.boss || !a.home || (a.home.x === B.x && a.home.z === B.z)) continue;
    for (const q of [dn.hatch, dn.horn]) {
      if (!q) continue; const d = Math.hypot(a.home.x - q.x, a.home.z - q.z); if (d >= 150) continue;
      const ux = d > 1 ? (a.home.x - q.x) / d : 1, uz = d > 1 ? (a.home.z - q.z) / d : 0; let p = null;
      for (const [push, turn] of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6, Math.PI].flatMap((tn) => [[175, tn], [150, tn]])) {
        const c = Math.cos(turn), s2 = Math.sin(turn), vx = ux * c - uz * s2, vz = ux * s2 + uz * c;
        const c2 = spot(q.x + vx * push, q.z + vz * push, 0, 30, 150, 160);
        if (c2 && [dn.hatch, dn.horn].every((o) => !o || Math.hypot(c2[0] - o.x, c2[1] - o.z) > 140)) { p = c2; break; }
      }
      if (!p) continue;
      a.x = a.tx = p[0]; a.z = a.tz = p[1]; a.y = groundH(p[0], p[1]); a.circ.x = p[0]; a.circ.z = p[1]; a.home = { x: p[0], z: p[1], r: a.home.r };
    }
  }
  // ---------------------------------------------------------------- per-frame behaviour
  const out = { list, circles, hurt: null, onAlert: null, onKilled: null, nearest: 1e9, aggressive: 0, shake: 0, active: true };
  out.stomp = (a, camD) => { const k = clamp(1 - camD / 90, 0, 1) * (a.kind === 'trex' ? 1 : a.kind === 'brachio' ? 0.85 : 0.5); audio.thud(0.35 + k); out.shake = Math.max(out.shake, k * (a.kind === 'trex' ? 0.012 : 0.008)); };
  out.update = (t, dt, tgt, flags = {}) => {
    let nearest = 1e9, hunters = 0; out.shake = Math.max(0, out.shake - dt * 0.05);
    const alive = !flags.dead;
    const camR = camera ? { x: Math.cos(camera.rotation.y), z: -Math.sin(camera.rotation.y) } : { x: 1, z: 0 };
    modelFrame(camera);
    for (const a of list) {
      const dx = tgt.x - a.x, dz = tgt.z - a.z, d = Math.hypot(dx, dz), cfg = a.cfg, pan = (camR.x * dx + camR.z * dz) / Math.max(1, d); a.dist = d;
      if (a.dead) {
        a.deadT += dt; { const u = Math.min(1, a.deadT / (a.kind === 'trex' || a.kind === 'brachio' ? 1.5 : 1.1)); a.fall = Math.max(a.fall, u * u * (3 - 2 * u)); }
        if (a.dv > 0.05 && d < a.radius + 1.5) a.dv = 0;
        if (a.dv > 0.05) { a.x += Math.cos(a.h) * a.dv * dt; a.z += Math.sin(a.h) * a.dv * dt; if (a.circ) { a.circ.x = a.x; a.circ.z = a.z; } a.dv *= Math.exp(-3.5 * dt); }
        if (a.hop > 0) { a.hopV = (a.hopV || 0) - 16 * dt; a.hop = Math.max(0, a.hop + a.hopV * dt); } else if (a.hop < 0) a.hop = 0;
        a.leap = 0; a.speed = 0; a.amp *= Math.exp(-6 * dt); a.hpT = -0.2;
        if (a.deadT > 90 && d > 140) { a.mesh.visible = false; }
        if (a.deadT > 260 && d > 160 && !a.boss) { a.dead = false; a.hp = a.max; a.fall = 0; a.state = 'idle'; a.x = a.home.x; a.z = a.home.z; pickTarget(a, 20); a.x = a.tx; a.z = a.tz; a.mesh.visible = true; a.deadT = 0; }
        knock(a, dt); place(a, dt); applyUniforms(a, t, dt); continue;
      }
      // knocked off its feet (shoved by the player): it slides, goes down on its side, lies there a moment, then gets back up
      if (a.downT > 0) {
        a.downT -= dt; const lying = a.downT > 0.5; a.fall += ((lying ? 0.92 : 0) - a.fall) * Math.min(1, dt * (lying ? 9 : 5)); a.speed = 0; a.rear = 0;
        if (a.downT <= 0) { a.fall = 0; a.state = 'chase'; a.cd = Math.max(a.cd || 0, 0.7); }
        knock(a, dt); place(a, dt); applyUniforms(a, t, dt); continue;
      }
      const far = d > 320 && a.state !== 'chase';
      if (far !== a.dormant) { a.dormant = far; a.mesh.visible = !far; }
      if (far) { if (a.guard && (a.state === 'return' || a.state === 'chase')) { a.x = a.guard.x; a.z = a.guard.z; a.state = 'idle'; a.st = 4; a.cd = 5; a.speed = 0; a.stuck = 0; } continue; }   // out of sight, out of mind: a guard that lost you is back at its post
      a.mesh.castShadow = d < 90; a.cd -= dt * (out.fury === 2 ? 1.5 : 1); a.st -= dt; a.hurtT = Math.max(0, a.hurtT - dt); a.angry = Math.max(0, a.angry - dt); a.hpT = 0; a.hyT = 0; a.tail = 0.25;
      const toward = Math.atan2(dz, dx);
      if (cfg.kind === 'friendly' || cfg.kind === 'defender') {
        const dfn = cfg.kind === 'defender';
        // a parent on its nest: whoever walks into the nesting ground gets one bellow, then the charge
        if (dfn && a.nest && alive && (a.state === 'idle' || a.state === 'graze' || a.state === 'wander') && Math.hypot(tgt.x - a.nest.x, tgt.z - a.nest.z) < a.nest.r) {
          a.state = 'chase'; a.stam = cfg.stamina; a.angry = 14; audio.call(cfg.snd, d, pan); if (out.onAlert) out.onAlert(a, d);
          if (a.leader && !a.leader.dead && a.leader.state !== 'chase' && a.leader.state !== 'attack') { a.leader.state = 'chase'; a.leader.stam = a.leader.cfg.stamina; a.leader.angry = 14; }
        }
        // frightened by the player's gunfire / sprinting up close, or by a nearby hunter
        if (a.state === 'idle' || a.state === 'graze') {
          a.speed *= Math.pow(0.03, dt); a.graze += ((a.state === 'graze' ? 1 : 0) - a.graze) * Math.min(1, dt * 3);
          a.hpT = a.state === 'graze' ? (a.kind === 'brachio' ? 0.0 : -0.8) : 0;
          if (a.kind === 'brachio' && a.state === 'graze') a.hpT = -0.6;
          if (d < 22) { a.hyT = clamp(Math.atan2(Math.sin(toward - a.h), Math.cos(toward - a.h)), -0.6, 0.6); a.hpT = 0.08; }
          if (cfg.kind === 'friendly' && d < 9 && tgt.speed > 6.5 && alive) { a.state = 'flee'; a.st = 5; a.tx = a.x - dx / d * 60; a.tz = a.z - dz / d * 60; }
          if (a.st <= 0) { if (rs() < 0.6) { a.state = 'wander'; pickTarget(a); a.st = 10 + rs() * 14; if (a.leader) { a.tx = a.leader.x + (rs() - 0.5) * 14; a.tz = a.leader.z + (rs() - 0.5) * 14; } } else { a.state = rs() < 0.7 ? 'graze' : 'idle'; a.st = 6 + rs() * 12; } }
        } else if (a.state === 'wander' || a.state === 'flee') {
          const fl = a.state === 'flee', ex = a.tx - a.x, ez = a.tz - a.z, dd = Math.hypot(ex, ez);
          steer(a, dt, Math.atan2(ez, ex), fl ? cfg.run : cfg.walk);
          if (fl) a.hpT = 0.15;
          if (dd < 3.5 || a.st <= 0 || a.stuck > 1.6) { a.state = 'graze'; a.st = 5 + rs() * 8; a.stuck = 0; }
        } else if (dfn && (a.state === 'chase' || a.state === 'attack')) {
          // a wounded triceratops / stegosaurus charges the aggressor
          if (!alive || d > 120 || a.angry <= 0) { a.state = 'idle'; a.st = 8; a.cd = 6; }
          else if (a.state === 'chase') {
            a.stam -= dt; steer(a, dt, toward, cfg.run * (a.stam < 1.5 ? 0.5 : 1)); a.hpT = a.kind === 'trike' ? -0.45 : 0.1;
            if (d < cfg.reach + a.radius * 0.5 && a.cd <= 0) { a.state = 'attack'; a.windup = 0; a.hitDone = false; if (out.onAttack) out.onAttack(a); }
            if (a.stuck > 2.5 || a.stam < -4) { a.state = 'idle'; a.st = 6; a.cd = 8; a.angry = 0; }
          } else {
            a.speed *= Math.pow(0.001, dt); a.windup += dt; let dh = toward - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * 1.5 * dt, cfg.turn * 1.5 * dt);
            const w = a.windup / 0.55; a.hpT = a.kind === 'trike' ? (w < 1 ? 0.35 : -0.6) : 0.0; a.tail = a.kind === 'steg' ? 0.9 : 0.3;
            if (w >= 1 && !a.hitDone) { a.hitDone = true; if (d < cfg.reach + a.radius * 0.6 + 1.2 && out.hurt) out.hurt(cfg.dmg, a.x, a.z, a.kind, a.kind === 'trike' ? 'slam' : 'swipeR'); if (out.onSlam) out.onSlam(a, 0.9); }
            if (w >= 1.5) { a.state = 'chase'; a.cd = cfg.cd; }
          }
        }
        a.nextCall -= dt; if (a.nextCall <= 0) { if (d < 220) audio.call(cfg.snd, d, pan); a.nextCall = 22 + rs() * 40; }
        if (a.leader && a.state === 'wander' && !a.leader.dead && Math.hypot(a.leader.x - a.x, a.leader.z - a.z) > 40) { a.tx = a.leader.x; a.tz = a.leader.z; }
      } else {
        // violent hunters
        const crouchK = tgt.crouch > 0.5 ? 0.6 : 1, detect = cfg.detect * (out.sense == null ? 1 : out.sense) * crouchK * (tgt.speed > 5.5 ? 1.2 : 1) * (tgt.inVehicle ? 1.3 : 1), aggro = cfg.aggro * (out.sense == null ? 1 : out.sense) * crouchK * (tgt.inVehicle ? 1.2 : 1);
        if (a.state === 'chase' || a.state === 'attack' || a.state === 'charge') hunters++;
        switch (a.state) {
          case 'idle': case 'rest':
            a.speed *= Math.pow(0.03, dt); a.hpT = a.kind === 'trex' ? 0 : -0.2;
            if (a.st <= 0) { a.state = 'roam'; pickTarget(a); a.st = 10 + rs() * 16; }
            if (alive && d < detect * 0.8 && a.cd <= 0) { a.state = 'alert'; a.alertT = 0; a.warned = false; }
            break;
          case 'roam': {
            const ex = a.tx - a.x, ez = a.tz - a.z, dd = Math.hypot(ex, ez);
            steer(a, dt, Math.atan2(ez, ex), cfg.walk * (a.kind === 'raptor' ? 1.3 : 1));
            if (dd < 4 || a.st <= 0 || a.stuck > 1.5) { a.state = 'idle'; a.st = 3 + rs() * 8; a.stuck = 0; }
            if (alive && d < detect * 0.8 && a.cd <= 0) { a.state = 'alert'; a.alertT = 0; a.warned = false; }
            break;
          }
          case 'alert': {
            a.speed *= Math.pow(0.01, dt); a.alertT += dt;
            let dh = toward - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * dt, cfg.turn * dt);
            a.hpT = a.kind === 'trex' ? 0.5 : 0.2; a.tail = 0.5;
            if (!a.warned && a.alertT > 0.1) { a.warned = true; audio.call(cfg.snd, d, pan); if (out.onAlert) out.onAlert(a); }
            if (!alive || d > detect * 1.3) { a.state = 'idle'; a.st = 5; a.cd = 8; a.warned = false; }
            else if (d < aggro && a.alertT > (a.kind === 'trex' ? 1.4 : 0.6)) { a.state = 'chase'; a.stam = cfg.stamina; a.angry = 20; a.warned = false; audio.call(cfg.snd, d, pan); }
            break;
          }
          case 'chase': {
            if (!alive) { a.state = 'idle'; a.st = 6; a.cd = 10; break; }
            a.stam -= dt;
            let aim = Math.atan2(dz + (tgt.vz || 0) * 0.3, dx + (tgt.vx || 0) * 0.3);
            // raptors fan out and approach from the flank before the final rush
            if (a.kind === 'raptor' && d > 14) { const f = a.flank * clamp((d - 14) / 25, 0, 1); aim += f; }
            const sp = cfg.run * (a.stam < 1.5 ? (a.kind === 'trex' ? 0.5 : 0.55) : 1) * (a.kind === 'trex' && d > 30 ? 0.92 : 1);
            steer(a, dt, aim, sp, 1.0);
            a.hpT = a.kind === 'trex' ? 0.25 : 0.1; a.tail = 0.35;
            if (a.kind === 'raptor' && out.fury !== 0 && d < 7.5 && d > cfg.reach + a.radius * 0.45 + 1.5 && a.cd <= 0) { a.state = 'attack'; a.windup = 0; a.hitDone = false; a.leap = 1; a.leapD = d - (cfg.reach * 0.5 + a.radius * 0.45); if (out.onAttack) out.onAttack(a); break; }      // a raptor does not walk up and bite: it springs the last few metres
            if (d < cfg.reach + a.radius * 0.45 && a.cd <= 0) { a.state = 'attack'; a.windup = 0; a.hitDone = false; a.leap = 0; if (out.onAttack) out.onAttack(a); }
            if (a.guard && Math.hypot(a.x - a.guard.x, a.z - a.guard.z) > a.guard.leash) { a.state = 'return'; a.stuck = 0; a.cd = 6; break; }
            if (d > cfg.lose || a.stam < -6 || a.stuck > 2.5) { a.state = a.guard ? 'return' : 'idle'; a.st = 8; a.cd = 12; a.warned = false; a.stuck = 0; }
            a.nextCall -= dt; if (a.nextCall <= 0) { audio.call(cfg.snd, d, pan); a.nextCall = a.kind === 'trex' ? 6 + rs() * 4 : 2.5 + rs() * 2.5; }
            break;
          }
          case 'return': {   // lost the intruder: walk back to the post (the helicopter) and guard it again
            const ex = a.guard.x - a.x, ez = a.guard.z - a.z, dd = Math.hypot(ex, ez);
            steer(a, dt, Math.atan2(ez, ex), cfg.run * 0.55); a.hpT = a.kind === 'trex' ? 0 : -0.1;
            if (dd < 10 || a.stuck > 2.2) { a.state = 'idle'; a.st = 4; a.cd = 5; a.stuck = 0; a.warned = false; }
            else if (alive && d < detect * 0.45 && a.cd <= 0) { a.state = 'alert'; a.alertT = 0; a.warned = false; }
            break;
          }
          case 'attack': {
            if (a.leap) {
              const CR = 0.2, AIR = 0.36; a.windup += dt; let dh2 = toward - a.h; dh2 = Math.atan2(Math.sin(dh2), Math.cos(dh2)); a.h += clamp(dh2, -cfg.turn * 2 * dt, cfg.turn * 2 * dt);
              if (a.windup < CR) { a.speed *= Math.pow(0.001, dt); a.hop = -0.12 * Math.min(1, a.windup / CR); a.hpT = -0.3; }
              else if (a.windup < CR + AIR) { const u = (a.windup - CR) / AIR, v = a.leapD / AIR; a.x += Math.cos(a.h) * v * dt; a.z += Math.sin(a.h) * v * dt; if (a.circ) { a.circ.x = a.x; a.circ.z = a.z; } a.hop = Math.sin(u * Math.PI) * 0.95; a.hpT = 0.45; a.tail = 0.6; a.speed = v; }
              else { a.hop = 0; a.speed *= Math.pow(0.01, dt); a.hpT = -0.5;
                if (!a.hitDone) { a.hitDone = true; if (d < cfg.reach + a.radius * 0.45 + 1.6 && out.hurt) out.hurt(cfg.dmg * 1.2, a.x, a.z, a.kind, 'pounce'); }
                if (a.windup > CR + AIR + 0.45) { a.state = 'chase'; a.cd = cfg.cd; a.leap = 0; } }
              break;
            }
            a.speed *= a.kind === 'raptor' ? Math.pow(0.02, dt) : Math.pow(0.001, dt); a.windup += dt;
            let dh = toward - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * 1.5 * dt, cfg.turn * 1.5 * dt);
            const w = a.windup / (a.kind === 'trex' ? 0.65 : 0.3);
            if (a.kind === 'trex') { a.hpT = w < 0.7 ? 0.6 * Math.min(1, w / 0.7) : -0.75; a.tail = 0.5; if (w > 0.6 && w < 1.05 && d > a.radius * 0.6) { a.x += Math.cos(a.h) * 7 * dt; a.z += Math.sin(a.h) * 7 * dt; if (a.circ) { a.circ.x = a.x; a.circ.z = a.z; } } }      // the head goes up, then the whole animal lunges as the jaws come down else { a.hpT = w < 0.7 ? 0.3 : -0.5; }
            if (w >= 1 && !a.hitDone) {
              a.hitDone = true;
              if (d < cfg.reach + a.radius * 0.45 + 1.4 && out.hurt) out.hurt(cfg.dmg, a.x, a.z, a.kind, a.kind === 'trex' ? 'slam' : 'bite'); if (a.kind === 'trex' && out.onSlam) out.onSlam(a, 1.3);
              if (a.kind === 'raptor') { const c = Math.cos(a.h), s = Math.sin(a.h); a.speed = 5; a.x += c * 0.0; a.z += s * 0.0; }
            }
            if (w >= 1.5) { a.state = 'chase'; a.cd = cfg.cd; }
            break;
          }
        }
        nearest = Math.min(nearest, d);
        if ((a.state === 'idle' || a.state === 'roam') && (a.nextCall -= dt) <= 0) { if (d < 260) audio.call(cfg.snd, d + 30, pan); a.nextCall = 30 + rs() * 50; }
      }
      knock(a, dt); gait(a, dt, d); place(a, dt); applyUniforms(a, t, dt);
    }
    out.nearest = nearest; out.aggressive = hunters;
  };
  // story boss: the Elder Rex, an enormous alpha Tyrannosaurus that guards the wrecked helicopter. It only notices you up close, but
  // gunfire anywhere within earshot sends it hunting; if you lose it, it trudges back to its post. Never respawns.
  function makeBoss(x, z) {
    const a = spawn('trex', x, z, 1, { x, z, r: 14 }); a.boss = true; a.scale = 1.45; a.mesh.scale.setScalar(a.scale); a.radius = a.cfg.r * a.scale;
    a.hp = a.max = 1300; a.cfg = { ...a.cfg, name: 'Elder Rex', dmg: 46, run: 10.6, stamina: 22, lose: 260, aggro: 52, detect: 62, reach: 7.2 };
    a.guard = { x, z, r: 14, leash: 150 }; a.state = 'idle'; a.st = 4; return a;
  }
  out.spawnBoss = makeBoss; out.boss = bossObj;
  /** a raptor pack bursts out of cover around (x, z) and goes straight for the player (story ambush) */
  out.ambush = (x, z, n = 2) => {
    const pack = [];
    for (let i = 0; i < n; i++) {
      const a0 = rs() * TAU, r = 34 + rs() * 14; let px = x + Math.cos(a0) * r, pz = z + Math.sin(a0) * r;
      if (!okLand(px, pz, 3)) { const q = spot(x, z, 22, 60, 0, 120); if (!q) continue; px = q[0]; pz = q[1]; }
      const a = spawn('raptor', px, pz, i % 2, { x: px, z: pz, r: 60 }); a.state = 'chase'; a.stam = a.cfg.stamina; a.angry = 30; a.warned = true; a.cd = 0; a.flank = (i - (n - 1) / 2) * 0.6; pack.push(a);
    }
    for (const a of pack) a.pack = pack; return pack;
  };
  /** the player fired: guards within earshot hunt for the shooter */
  out.gunshot = (x, z, R = 230) => {
    for (const a of list) if (!a.dead && a.guard && (a.state === 'idle' || a.state === 'roam' || a.state === 'return' || a.state === 'alert')) {
      const d = Math.hypot(a.x - x, a.z - z); if (d < R * (a.boss ? 1 : 0.7)) { a.state = 'chase'; a.stam = a.cfg.stamina; a.angry = 20; a.warned = true; a.cd = 0; if (a.boss || rs() < 0.4) audio.call(a.cfg.snd, d, 0); }
    }
  };
  out.rouse = (x, z, r = 170) => { let n = 0; for (const a of list) if (!a.dead && (a.kind === 'raptor' || a.kind === 'trex') && Math.hypot(a.x - x, a.z - z) < (a.kind === 'trex' ? r * 0.6 : r)) { a.state = 'chase'; a.stam = (a.cfg.stamina || 8) + 8; a.cd = 0; a.warned = true; if (!n) audio.call(a.cfg.snd, 40, 0); n++; } return n; };
  out.removeBoss = (a) => { if (!a) return; a.dead = true; a.deadT = 999; a.mesh.visible = false; a.hp = 0; };
  out.calm = () => { for (const a of list) if (!a.dead && (a.cfg.kind === 'violent' || a.cfg.kind === 'defender')) { a.state = 'idle'; a.st = 6; a.cd = 12; a.angry = 0; a.warned = false; } };
  out.setVisible = (v) => { out.active = v; for (const a of list) a.mesh.visible = v && !a.dormant && !(a.dead && a.deadT > 90); };
  return out;
}
