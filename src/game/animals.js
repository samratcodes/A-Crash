// Procedural animals: cows and horses around the camp; tigers, bears and elephants in the jungle (they defend their territory).
// Every animal is ONE draw call: legs / head / trunk / tail / ears are animated in the vertex shader from a per-vertex rig attribute.
import * as THREE from 'three';
import { SPECIES } from './animal_geo.js';
import { hitVolume } from './hitfill.js';
import { makeMaterial } from './animal_mat.js';
import { ANIMALS, CREATURES, lookOf } from './creatures/index.js';
import { bind as bindModel, beginFrame as modelFrame } from './creatures/model_runtime.js';
import { world, groundH, waterSurface, HALF, CELL, W, MAIN } from './world.js';
import { mulberry32, vnoise, clamp, smoothstep } from './noise.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const rnd = mulberry32(4242);

// geometry (animal_geo.js: lofted anatomical meshes) and the procedural fur / skin material (animal_mat.js)
export { ellipsoid, limb } from './animal_geo.js';

// ---------------------------------------------------------------- the herd manager
export function makeAnimals(scene, ctx) {
  const { grid, structures, audio, camera } = ctx;
  const cabin = world.pois.cabin, camp = world.pois.campfire;
  const rs = mulberry32(90210);
  const species = {}; const get = (k, v = 0) => { const key = k + v; return species[key] || (species[key] = SPECIES[k](v)); };
  const list = [], circles = [];
  const ctrlAt = (x, z, ch) => { const i = clamp(Math.round((x + HALF) / CELL), 0, W - 1), j = clamp(Math.round((z + HALF) / CELL), 0, W - 1); return world.ctrl[(j * W + i) * 4 + ch] / 255; };
  const slopeAt = (x, z) => Math.hypot(groundH(x + 3, z) - groundH(x - 3, z), groundH(x, z + 3) - groundH(x, z - 3)) / 6;
  const wetAt = (x, z) => { const w = waterSurface(x, z); return w > -1e8 ? w - groundH(x, z) : 0; };
  const free = (x, z, r) => { const p = { x, z }; const g = grid.resolve(p, r); structures.collide(p, r, groundH(x, z)); return g < 0.05 && Math.hypot(p.x - x, p.z - z) < 0.05; };
  const nearVolc = (x, z) => world.volcanoes.some((v) => v.x < 0 && Math.hypot(x - v.x, z - v.z) < v.Rb + 12);
  const okLand = (x, z, r = 1.2) => groundH(x, z) > 2.2 && !nearVolc(x, z) && wetAt(x, z) < 0.2 && slopeAt(x, z) < 0.42 && free(x, z, r) && Math.hypot(x - cabin.x, z - cabin.z) > 16;
  const farFromSites = (x, z, d) => ['temple', 'cave', 'lighthouse'].every((k) => !world.pois[k] || Math.hypot(world.pois[k].x - x, world.pois[k].z - z) > d);

  // every creature's stats / hit volumes / spawn rules live in its own file (creatures/<id>.js)
  const CFG = {}, MASS = {}, HP = {}, HIT = {}, HEIGHT = {};
  for (const d of ANIMALS) { CFG[d.id] = d.stats; MASS[d.id] = d.mass; HP[d.id] = d.hp; HIT[d.id] = d.hit; HEIGHT[d.id] = d.height; }
  function spawn(kind, x, z, variant = 0, home = null) {
    const look = lookOf(kind), sp = get(look, variant), cfg = CFG[kind], mat = makeMaterial(look, variant, rs()), mesh = new THREE.Mesh(sp.geo, mat);
    mesh.rotation.order = 'YZX'; mesh.frustumCulled = true; mesh.castShadow = false; mesh.receiveShadow = true; scene.add(mesh);
    const a = {
      kind, cfg, sp, mesh, mat, u: mat.userData.u, x, z, y: groundH(x, z), h: rs() * TAU, speed: 0, want: 0, state: 'idle', st: rs() * 3, ph: rs(), amp: 0, pitch: 0, roll: 0,
      home: home || { x, z, r: cfg.homeR || 90 }, tx: x, tz: z, cd: 0, stam: cfg.stamina || 0, stuck: 0, headP: 0, headY: 0, rear: 0, windup: 0, nextCall: 6 + rs() * 25, alertT: 0, dormant: false, circ: { x, z, r: cfg.r }, hitDone: false, trunk: 0, ear: 0, graze: 0,
      hpT: 0, hyT: 0, leader: null, scale: CREATURES[kind].scale ? CREATURES[kind].scale(rs) : 1,
    };
    mesh.scale.setScalar(a.scale);
    a.hp = a.max = HP[kind]; a.dead = false; a.deadT = 0; a.fall = 0; a.hurtT = 0; a.height = HEIGHT[kind];
    // hit volumes: the hand-placed spheres from the creature file plus small ones that cover the legs, neck, tail ... (see hitfill.js)
    const hv = hitVolume(sp, kind, HIT[kind]); a.bound = { y: hv.y * a.scale, r: hv.r * a.scale };
    a.hitSpheres = (o) => {
      if (a.model && a.model.hitSpheres && a.model.root.visible && a.model.hitSpheres(o, a)) return;
      const c = Math.cos(a.h), s = Math.sin(a.h), k = a.scale, fl = a.fall;
      for (const [lx, ly, r, head, lz = 0] of hv.list) {
        if (fl > 0.4) o.push([a.x + c * lx * k * (1 - fl) - s * ly * k * fl * 0.5, a.y + ly * k * (1 - fl) + r * k * 0.7, a.z + s * lx * k * (1 - fl) + c * ly * k * fl * 0.5, r * k, 0]);
        else o.push([a.x + (c * lx - s * lz) * k, a.y + ly * k, a.z + (s * lx + c * lz) * k, r * k, head ? 1 : 0]);
      }
    };
    a.kx = 0; a.kz = 0; a.mass = MASS[kind] || 1;
    a.push = (vx, vz) => { const k = 1 / a.mass; a.kx += vx * k; a.kz += vz * k; const sp = Math.hypot(a.kx, a.kz); if (sp > 26) { a.kx *= 26 / sp; a.kz *= 26 / sp; } a.speed *= 0.55; };
    a.damage = (dmg, fx, fz, head, beast) => {
      if (a.dead) return; a.hp -= dmg; a.hurtT = 1;
      const d = Math.hypot(a.x - fx, a.z - fz) || 1;
      if (a.hp <= 0) { a.dead = true; a.deadT = 0; a.state = 'dead'; a.dv = Math.min(14, Math.abs(a.speed || 0)); a.hopV = 0; a.fside = Math.random() < 0.5 ? -1 : 1; audio.call(kind === 'cow' ? 'moo2' : kind === 'horse' ? 'snort' : kind === 'elephant' ? 'trumpet' : 'growl', d, 0); if (out.onKilled && !beast) out.onKilled(a); return; }
      if (beast) return;
      if (cfg.kind === 'tame') { a.state = 'flee'; a.st = 7; a.tx = a.x + (a.x - fx) / d * 60; a.tz = a.z + (a.z - fz) / d * 60; if (rs() < 0.6) audio.call(kind === 'cow' ? 'moo' : 'whinny', d, 0); }
      else if (a.state !== 'chase' && a.state !== 'charge' && a.state !== 'attack') { a.state = kind === 'elephant' ? 'charge' : 'chase'; a.stam = cfg.stamina + 4; a.warned = false; audio.call(cfg.snd, d, 0); if (a.pack) for (const o of a.pack) if (o !== a && !o.dead && o.state !== 'attack') { o.state = 'chase'; o.stam = o.cfg.stamina; o.warned = false; } }
    };
    a.dist = 0; list.push(a); circles.push(a.circ); place(a, 0);
    bindModel(a, CREATURES[kind], variant);       // optional imported 3D model (creatures/<id>.js -> model); the built-in body stays if it cannot be used
    return a;
  }
  // how far the animal's nose is in front of its centre, in metres (the imported model's real length when there is one)
  const frontOf = (a) => { if (a.ext) return a.ext.fr * a.scale; let fr = 0; for (const h of a.cfg.hit || HIT[a.kind] || []) if (h[0] > fr) fr = h[0]; return (fr + 0.2) * a.scale; };
  function place(a, dt) {
    const c = Math.cos(a.h), s = Math.sin(a.h), L = a.sp.len * 0.32 * a.scale, Wd = a.sp.wid * 0.5 * a.scale;
    const hF = groundH(a.x + c * L, a.z + s * L), hB = groundH(a.x - c * L, a.z - s * L), hL = groundH(a.x - s * Wd, a.z + c * Wd), hR = groundH(a.x + s * Wd, a.z - c * Wd);
    const k = dt > 0 ? Math.min(1, dt * 8) : 1;
    a.airK = (a.airK || 0) + ((a.ridden && a.airborne ? 1 : 0) - (a.airK || 0)) * Math.min(1, dt * 5); a.pitch += (Math.atan2(hF - hB, L * 2) * (1 - 0.75 * a.airK) - a.pitch) * k * (1 - 0.6 * a.airK); a.roll += (-Math.atan2(hL - hR, Wd * 2) + (a.ridden ? a.lean || 0 : 0) - a.roll) * k;
    a.y += ((hF + hB + hL + hR) / 4 - a.y) * k;
    const animatedModel = a.model && a.model.animated;     // an imported model with its own animation clips: no procedural bounce
    const m = a.mesh; m.position.set(a.x, a.y - 0.02 + (animatedModel ? 0 : Math.sin(a.ph * TAU * 2) * 0.012 * a.amp), a.z);
    if (a.ridden && a.lift > 0) m.position.y += a.lift; if (a.ridden && a.squat) m.position.y -= a.squat;                 // off the ground with its rider when it jumps
    const ownAtk = animatedModel && a.model.actions.attack;       // a model with its own attack animation does not also get tipped up by code
    const rp = ownAtk ? 0 : a.kind === 'bear' ? 0.75 : a.kind === 'tiger' || a.kind === 'wolf' ? 0.25 : 0.15; if (!ownAtk) m.position.y += (a.kind === 'bear' ? 0.55 : 0.2) * a.rear;
    if (a.fall > 0) m.position.y += a.height * 0.28 * a.fall; if (a.dead && a.buckle) m.position.y -= a.height * 0.16 * a.buckle * (1 - a.fall);
    if (a.hop) m.position.y += a.hop; if (a.dead && a.sink) m.position.y -= a.sink * a.height * 1.1;
    m.rotation.set(a.roll + a.fall * 1.5 * (a.dead ? a.fside || 1 : 1), -a.h, a.pitch + (ownAtk && a.kind === 'bear' ? ((a.rear || 0) < 0 ? a.rear * 1.1 : a.rear * BEARP.pitch) : (a.rear || 0) * rp) - (a.dead && a.buckle ? 0.2 * a.buckle * (1 - a.fall) : 0) + (a.jp || 0), 'YZX');
    // a rearing bear stands ON its hind paws: wherever the tilt put them, the body is set down so they touch the ground
    if (a.kind === 'bear' && a.rear > 0.02 && !a.dead && animatedModel && a.model.bb) { m.updateMatrixWorld(true); let lo = 1e9; for (const n of ['Hind_Paw_L', 'Hind_Paw_R']) { const b = a.model.bb[n]; if (b) { const e = b.matrixWorld.elements; lo = Math.min(lo, e[13] - groundH(e[12], e[14])); } } if (lo < 1e8) m.position.y -= (lo - 0.12 * (a.scale || 1)) * Math.min(1, a.rear * 3); }
    // a body with a skeleton comes to rest ON the ground it fell on: its spine settles a flank's thickness above the grass, wherever it rolled to
    if (a.dead && animatedModel && a.model.core && a.model.core.length && a.fall > 0.02 && !(a.dist > 150)) { m.updateMatrixWorld(true); let mc = 1e9; for (const p of a.model.core) { const e = p.b.matrixWorld.elements; mc = Math.min(mc, e[13] - groundH(e[12], e[14])); } if (mc < 1e8) m.position.y -= (mc - a.height * 0.15) * Math.min(1, a.fall * 1.6); }
  }
  // random walkable target around the home point
  function pickTarget(a, maxR) {
    if (a.guard) { for (let k = 0; k < 10; k++) { const ang = rs() * TAU, r = 2 + rs() * a.guard.r, x = a.guard.x + Math.cos(ang) * r, z = a.guard.z + Math.sin(ang) * r; if (wetAt(x, z) < 0.3 && free(x, z, a.cfg.r)) { a.tx = x; a.tz = z; return true; } } a.tx = a.guard.x; a.tz = a.guard.z; return false; }
    for (let k = 0; k < 8; k++) {
      const ang = rs() * TAU, r = (a.penned ? 0.4 : 6) + rs() * (maxR || a.home.r), x = a.home.x + Math.cos(ang) * r, z = a.home.z + Math.sin(ang) * r;
      if (okLand(x, z, a.cfg.r) && (a.cfg.kind === 'tame' || ctrlAt(x, z, 0) > 0.25)) { a.tx = x; a.tz = z; return true; }
    }
    a.tx = a.home.x; a.tz = a.home.z; return false;
  }
  // ---- the island eats, too: a tiger or a bear that sees a cow or a horse in the open stalks it, runs it down, pulls it over and feeds.
  // Animals shut in the cattle shed, on your rope or under your saddle are safe. Come too close and it turns on you instead.
  function huntPrey(a, dt, dP, alive, t) {
    const cfg = a.cfg;
    if (a.prey) {
      const q = a.prey;
      if (a.state !== 'hunt' && a.state !== 'maul' && a.state !== 'feed') { a.prey = null; return false; }           // something else took its mind off it (it was shot)
      if (alive && dP < cfg.aggro * (a.state === 'feed' ? 0.55 : 0.4) && a.state !== 'maul') { a.prey = null; a.hungry = 60; a.state = 'alert'; a.alertT = 0; a.warned = false; a.hop = 0; return false; }
      const ex = q.x - a.x, ez = q.z - a.z, dd = Math.hypot(ex, ez) || 0.01, ang = Math.atan2(ez, ex), reach = frontOf(a) + (q.cfg.r || 0.8) * 0.6;
      if (a.state === 'hunt') {
        if (q.dead || q.ridden || q.penned || q.led || dd > 95 || (a.huntT -= dt) < 0 || a.stuck > 3) { a.prey = null; a.state = 'idle'; a.st = 6; a.hungry = 45; a.stuck = 0; return true; }
        if (dd < 24 && q.state !== 'flee') { q.state = 'flee'; q.st = 7; q.tx = q.x + ex / dd * 55; q.tz = q.z + ez / dd * 55; audio.call(q.kind === 'cow' ? 'moo2' : 'whinny', q.dist || 30, 0); }
        const stalk = dd > 28; steer(a, dt, ang, stalk ? cfg.walk * 1.7 : cfg.run * 1.08, 1); a.hpT = stalk ? -0.25 : 0.1;
        if (dd < reach + (a.kind === 'tiger' ? 4.2 : 0.8)) { a.state = 'maul'; a.maulT = 0; a.biteT = 0.5; a.leapD = Math.max(0, dd - reach); audio.call(cfg.snd, a.dist, 0); }
        return true;
      }
      if (a.state === 'maul') {
        a.maulT += dt; const AIR = 0.45, fly = a.maulT < AIR;
        if (dd > reach) { const v = Math.min(dd - reach, (fly ? a.leapD / AIR + 2 : cfg.run) * dt); a.x += ex / dd * v; a.z += ez / dd * v; a.circ.x = a.x; a.circ.z = a.z; }
        let dh = ang - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * 2 * dt, cfg.turn * 2 * dt); a.speed = 0;
        a.hop = fly && a.kind === 'tiger' ? Math.sin(a.maulT / AIR * Math.PI) * 0.7 : 0; a.rear += ((fly ? 0.45 : a.kind === 'bear' ? 0.25 + 0.2 * Math.sin(t * 9) : -0.12) - a.rear) * Math.min(1, dt * 10); a.hpT = -0.3;
        if (!q.dead && !fly) { q.pinned = 0.5; a.biteT -= dt; if (a.biteT <= 0) { a.biteT = 0.6; q.damage(a.kind === 'bear' ? 40 : 34, a.x, a.z, false, true); audio.call(q.dead ? (q.kind === 'cow' ? 'moo2' : 'snort') : 'growl', a.dist, 0); } }
        if (q.dead) { a.state = 'feed'; a.feedT = 16 + rs() * 12; a.hop = 0; q.pinned = 0; }
        else if (a.maulT > 9) { a.prey = null; a.state = 'idle'; a.st = 5; a.hungry = 30; a.hop = 0; }
        return true;
      }
      // feeding: head down over the kill; then it wanders off, full, and does not hunt again for a good while
      a.speed *= Math.pow(0.01, dt); a.hpT = -0.9; a.rear += (0 - a.rear) * Math.min(1, dt * 6); a.feedT -= dt;
      if (a.feedT <= 0 || dd > 8) { a.prey = null; a.state = 'idle'; a.st = 6; a.hungry = 160 + rs() * 140; }
      return true;
    }
    a.hungry = (a.hungry == null ? 6 + rs() * 25 : a.hungry) - dt;
    if (a.hungry > 0 || (a.state !== 'idle' && a.state !== 'roam' && a.state !== 'rest')) return false;
    a.hungry = 2.5;
    let best = null, bd = 60;
    for (const q of list) { if (q.cfg.kind !== 'tame' || q.dead || q.ridden || q.penned || q.led || q.dormant) continue; const dq = Math.hypot(q.x - a.x, q.z - a.z); if (dq < bd) { bd = dq; best = q; } }
    if (!best) return false;
    a.prey = best; a.state = 'hunt'; a.huntT = 26; a.warned = false; a.stuck = 0; return true;
  }
  const BEARP = { pitch: 1.05 };
  function steer(a, dt, desiredH, speed, turnMul = 1) {
    let dh = desiredH - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const mt = a.cfg.turn * turnMul * dt; a.h += clamp(dh, -mt, mt);
    // slow down when facing away from the target
    const face = Math.max(0.15, Math.cos(clamp(dh, -1.4, 1.4)));
    a.speed += (speed * face - a.speed) * Math.min(1, dt * 3.5);
    const nx = a.x + Math.cos(a.h) * a.speed * dt, nz = a.z + Math.sin(a.h) * a.speed * dt, p = { x: nx, z: nz };
    const wet = wetAt(nx, nz);
    if (wet > 0.55 || groundH(nx, nz) < 0.7) { a.speed *= 0.3; a.stuck += dt * 2; a.h += (rs() < 0.5 ? 1 : -1) * 1.2 * dt * 3; return; }
    grid.resolve(p, a.cfg.r, a.y); structures.collide(p, a.cfg.r, a.y);
    const moved = Math.hypot(p.x - a.x, p.z - a.z), want = a.speed * dt;
    if (want > 0.002 && moved < want * 0.45) a.stuck += dt; else a.stuck = Math.max(0, a.stuck - dt);
    a.x = p.x; a.z = p.z; a.circ.x = a.x; a.circ.z = a.z;
  }
  function knock(a, dt) {     // shoved by a bullet / blast / hit: decaying slide that still respects water and solid things
    const sp = Math.hypot(a.kx, a.kz); if (sp < 0.25) { a.kx = a.kz = 0; return; }
    const p = { x: a.x + a.kx * dt, z: a.z + a.kz * dt };
    if (wetAt(p.x, p.z) > 0.8 || groundH(p.x, p.z) < 0.5) { a.kx = a.kz = 0; return; }
    grid.resolve(p, a.cfg.r, a.y); structures.collide(p, a.cfg.r, a.y);
    a.x = p.x; a.z = p.z; a.circ.x = a.x; a.circ.z = a.z;
    const f = Math.pow(0.04, dt); a.kx *= f; a.kz *= f;
  }
  function gait(a, dt) {
    const stride = a.kind === 'elephant' ? 3.4 : a.kind === 'cow' ? 1.9 : 2.2;
    a.ph = (a.ph + a.speed / stride * dt * 0.5) % 1; a.amp += (clamp(a.speed / 3.2, 0, 1) * (a.speed > 4.5 ? 1.15 : 1) - a.amp) * Math.min(1, dt * 8);
  }
  function applyUniforms(a, t, dt) {
    const u = a.u; u.uPh.value = a.ph; u.uAmp.value = a.amp; u.uTimeA.value = t + a.ph * 0;
    a.headP += (a.hpT - a.headP) * Math.min(1, dt * 5); a.headY += (a.hyT - a.headY) * Math.min(1, dt * 5);
    u.uHeadP.value = a.headP; u.uHeadY.value = a.headY; u.uRear.value = a.rear; u.uTrunk.value = a.trunk; u.uEar.value = a.ear; u.uTail.value = a.kind === 'cow' ? 0.5 : a.kind === 'horse' ? 0.35 : 0.25 + (a.state === 'charge' ? 0.3 : 0);
    if (a.model) a.model.update(a, dt);
  }

  // ---------------------------------------------------------------- placement
  const add = (kind, n, centre, rMin, rMax, variantFn, homeR) => {
    let placed = 0;
    for (let t = 0; t < 400 && placed < n; t++) {
      const ang = rs() * TAU, r = rMin + rs() * (rMax - rMin), x = centre.x + Math.cos(ang) * r, z = centre.z + Math.sin(ang) * r;
      if (!okLand(x, z, 1.6) || ctrlAt(x, z, 0) > 0.3) continue;
      if (list.some((o) => Math.hypot(o.x - x, o.z - z) < 5)) continue;
      spawn(kind, x, z, variantFn ? variantFn(placed) : 0, { x: centre.x, z: centre.z, r: homeR }); placed++;
    }
  };
  // wild animals: jungle (dense forest) far from the camp
  const wildSpot = (cx, cz, rMin, rMax, tries = 600) => {
    for (let k = 0; k < tries; k++) {
      const ang = rs() * TAU, r = rMin + rs() * (rMax - rMin), x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r;
      if (Math.hypot(x - cabin.x, z - cabin.z) < 260 || ctrlAt(x, z, 0) < 0.6 || !okLand(x, z, 2.2) || !farFromSites(x, z, 45)) continue;
      if (list.some((o) => o.cfg.kind === 'wild' && Math.hypot(o.x - x, o.z - z) < 70)) continue;
      return [x, z];
    }
    return null;
  };
  const P = world.pois, anywhere = [MAIN.x, MAIN.z];
  const wild = (kind, n, cx, cz, rMin, rMax, herd) => {
    let leader = null;
    for (let i = 0; i < n; i++) {
      const sp = herd && leader ? [leader.x + (rs() - 0.5) * 18, leader.z + (rs() - 0.5) * 18] : wildSpot(cx, cz, rMin, rMax);
      if (!sp || (herd && leader && !okLand(sp[0], sp[1], 2.4))) continue;
      const a = spawn(kind, sp[0], sp[1], 0, { x: sp[0], z: sp[1], r: CFG[kind].homeR || 70 }); if (herd) { if (!leader) leader = a; else a.leader = leader; }
    }
  };
  // each creature file decides where it lives (cow.js, horse.js, tiger.js ...): called in registry order
  const SPAWN = { add, wild, camp, poi: P, anywhere };
  for (const d of ANIMALS) if (d.spawn) d.spawn(SPAWN);
  for (const a of list) { a.hpT = 0; a.hyT = 0; }

  // ---------------------------------------------------------------- per-frame behaviour
  const out = { list, circles, hurt: null, onAlert: null, onKilled: null, nearest: 1e9, aggressive: 0, visible: true };
  /** move every animal out of a circle (the crash film: nothing grazes on the spot where an airliner is about to come down) */
  out.clearArea = (x, z, r) => { for (const a of list) { if (a.dead || Math.hypot(a.x - x, a.z - z) > r) continue; let done = false; for (let k = 0; k < 12 && !done; k++) { const an = Math.atan2(a.z - z, a.x - x) + k * 0.52, nx = x + Math.cos(an) * (r + 50), nz = z + Math.sin(an) * (r + 50); if (groundH(nx, nz) > 3) { a.x = nx; a.z = nz; a.y = groundH(nx, nz); if (a.circ) { a.circ.x = nx; a.circ.z = nz; } a.home = { x: nx, z: nz, r: (a.home && a.home.r) || 30 }; a.tx = nx; a.tz = nz; done = true; } } } };
  const tmpP = { x: 0, z: 0 };
  out.update = (t, dt, tgt, flags = {}) => {
    // tgt: {x, z, y, speed, crouch, inVehicle, vx, vz}
    let nearest = 1e9, hunters = 0;
    const camR = camera ? new V3(Math.cos(camera.rotation.y), 0, -Math.sin(camera.rotation.y)) : new V3(1, 0, 0);
    modelFrame(camera);
    for (const a of list) {
      const dx = tgt.x - a.x, dz = tgt.z - a.z, d = Math.hypot(dx, dz); a.dist = d;
      if (a.dead) {
        a.deadT += dt; { const t = a.deadT, u = Math.min(1, Math.max(0, (t - 0.3) / 0.7)); a.buckle = Math.min(1, t / 0.4); a.fall = t > 1 ? 1 - 0.05 * Math.exp(-(t - 1) * 5) * Math.abs(Math.cos((t - 1) * 13)) : u * u; }
        if (a.dv > 0.05 && d < (a.cfg.r || 0.6) + 1.3) a.dv = 0;
        if (a.dv > 0.05) { a.x += Math.cos(a.h) * a.dv * dt; a.z += Math.sin(a.h) * a.dv * dt; a.circ.x = a.x; a.circ.z = a.z; a.dv *= Math.exp(-4.2 * dt); }      // shot at a run, it goes down still moving and ploughs to a stop
        if (a.hop > 0) { a.hopV = (a.hopV || 0) - 16 * dt; a.hop = Math.max(0, a.hop + a.hopV * dt); } else if (a.hop < 0) a.hop *= Math.exp(-8 * dt);       // killed in mid-leap: it drops, it does not hang there
        a.rear += (0 - (a.rear || 0)) * Math.min(1, dt * 6); a.leap = 0;
        a.speed = 0; a.amp *= Math.exp(-6 * dt); a.hpT = -0.3; a.mesh.castShadow = false;
        if (a.deadT > 80 && d > 120 && a.mesh.visible) a.mesh.visible = false;
        if (a.deadT > 150 && a.mesh.visible) { a.sink = Math.min(1, (a.sink || 0) + dt / 7); if (a.sink >= 1) a.mesh.visible = false; }       // nobody came for it: the island takes it back
        if (a.deadT > 240 && d > 160 && !a.guard) { a.dead = false; a.buckle = 0; a.sink = 0; a.hp = a.max; a.fall = 0; a.state = 'idle'; a.x = a.home.x; a.z = a.home.z; a.mesh.visible = out.visible; a.deadT = 0; a.dormant = false; }
        knock(a, dt); place(a, dt); applyUniforms(a, t, dt); continue;
      }
      // knocked off its feet (shoved by the player): it slides, goes down on its side, lies there a moment, then gets back up
      if (a.downT > 0) {
        if (a.spin) { a.h += a.spin * dt; a.spin *= Math.pow(0.03, dt); if (Math.abs(a.spin) < 0.05) a.spin = 0; }
        a.downT -= dt; const lying = a.downT > 0.5; a.fall += ((lying ? 0.92 : 0) - a.fall) * Math.min(1, dt * (lying ? 9 : 5)); a.speed = 0; a.rear = 0;
        if (a.downT <= 0) { a.fall = 0; a.state = 'chase'; a.cd = Math.max(a.cd || 0, 0.7); }
        knock(a, dt); place(a, dt); applyUniforms(a, t, dt); continue;
      }
      // dormant far away
      const far = d > (a.dormant ? 170 : 185) && a.state !== 'chase' && a.state !== 'charge' && !a.ridden;
      if (far !== a.dormant) { a.dormant = far; a.mesh.visible = !far; }
      if (far) continue;
      a.mesh.castShadow = d < 70;
      const cfg = a.cfg, FY = out.fury == null ? 1 : out.fury; a.cd -= dt * (FY === 2 ? 1.5 : 1); a.st -= dt; if (a.bluffCd > 0) a.bluffCd -= dt; a.hpT = 0; a.hyT = 0; a.rear += (0 - a.rear) * Math.min(1, dt * 4); a.ear += (0.25 * Math.sin(t * 1.7 + a.ph * 9) - a.ear) * Math.min(1, dt * 3); a.trunk += (Math.sin(t * 0.9 + a.ph * 7) * 0.1 - a.trunk) * Math.min(1, dt * 3);
      const toward = Math.atan2(dz, dx);
      if (cfg.kind === 'tame') {
        // cows and horses: graze, wander, glance at the player, drift away when someone charges at them
        if (a.ridden) { gait(a, dt); place(a, dt); applyUniforms(a, t, dt); nearest = Math.min(nearest, 99); continue; }   // the rider drives it (homestead.js)
        if (a.pinned > 0) { a.pinned -= dt; a.speed *= Math.pow(0.004, dt); a.roll = Math.sin(t * 17) * 0.05; gait(a, dt); place(a, dt); applyUniforms(a, t, dt); continue; } else if (a.roll && !a.fall) a.roll *= 0.8;
        const scare = !a.led && !a.penned && d < 7 && tgt.speed > 5.5;
        if (scare && a.state !== 'flee') { a.state = 'flee'; a.st = 2.5; a.tx = a.x - dx / d * 25; a.tz = a.z - dz / d * 25; if (a.kind === 'horse' && d < 14) audio.call('whinny', d, camR.x * dx / d + camR.z * dz / d); }
        if (a.led) {
          // on the rope: it walks after you, hurries when the rope goes tight, and stands when you stand
          a.graze += (0 - a.graze) * Math.min(1, dt * 3); a.hyT = clamp(Math.atan2(Math.sin(toward - a.h), Math.cos(toward - a.h)), -0.6, 0.6); a.hpT = 0.05; a.state = 'idle'; a.st = 3;
          if (d > 3.6) steer(a, dt, toward, Math.min(Math.max(cfg.run, 4.4), Math.max(cfg.walk, (tgt.speed || 0) * 1.04 + (d > 6.5 ? 2.2 : 0.3)))); else a.speed *= Math.pow(0.01, dt);
          if (a.whistle) { if (d > 6) steer(a, dt, toward, Math.max(cfg.run, 9)); if (d < 4.5) { a.led = false; a.whistle = false; a.home = { x: a.x, z: a.z, r: 8 }; } }
          else if (d > 26 || a.stuck > 4) { a.led = false; a.stuck = 0; if (out.onRopeLost) out.onRopeLost(a); }
        } else if (a.state === 'idle' || a.state === 'graze') {
          a.speed *= Math.pow(0.02, dt); a.graze += ((a.state === 'graze' ? 1 : 0) - a.graze) * Math.min(1, dt * 3);
          a.hpT = a.state === 'graze' ? (cfg.grazeP ?? -1.0) : 0;
          if (d < 9) { a.hyT = clamp(Math.atan2(Math.sin(toward - a.h), Math.cos(toward - a.h)), -0.7, 0.7); a.hpT = 0.05; }
          if (a.st <= 0) { if (rs() < 0.55) { a.state = 'wander'; pickTarget(a); a.st = 8 + rs() * 12; } else { a.state = rs() < 0.65 ? 'graze' : 'idle'; a.st = 5 + rs() * 12; } }
        } else if (a.state === 'wander' || a.state === 'flee') {
          const fl = a.state === 'flee', ex = a.tx - a.x, ez = a.tz - a.z, dd = Math.hypot(ex, ez);
          steer(a, dt, Math.atan2(ez, ex), fl ? cfg.run : cfg.walk * (a.kind === 'horse' && rs() < 0.0008 ? 2.2 : 1));
          if (dd < 2.5 || a.st <= 0 || a.stuck > 1.2) { a.state = 'graze'; a.st = 4 + rs() * 8; a.stuck = 0; }
        }
        a.nextCall -= dt;
        if (a.nextCall <= 0 && d < 22) { audio.call(cfg.snd === 'moo' ? (rs() < 0.8 ? 'moo' : 'moo2') : (rs() < 0.5 ? 'whinny' : 'snort'), d, (camR.x * dx + camR.z * dz) / Math.max(1, d)); a.nextCall = 45 + rs() * 60; } else if (a.nextCall <= 0) a.nextCall = 6 + rs() * 8;
      } else {
        // wild animals
        const SN = out.sense == null ? 1 : out.sense, detect = cfg.detect * SN * (tgt.crouch > 0.5 ? 0.55 : 1) * (tgt.speed > 5.5 ? 1.25 : 1) * (tgt.inVehicle ? 1.35 : 1), aggro = cfg.aggro * SN * (tgt.crouch > 0.5 ? 0.7 : 1) * (tgt.inVehicle ? 1.25 : 1);
        hunters += a.state === 'chase' || a.state === 'charge' || a.state === 'attack' ? 1 : 0;
        const alive = !flags.dead;
        if ((a.kind === 'tiger' || a.kind === 'bear') && !a.guard && huntPrey(a, dt, d, alive, t)) { knock(a, dt); gait(a, dt); place(a, dt); applyUniforms(a, t, dt); continue; }
        switch (a.state) {
          case 'idle': case 'rest':
            a.speed *= Math.pow(0.02, dt); a.hpT = a.kind === 'elephant' ? 0.0 : -0.3; if (a.kind === 'bear') a.hpT = -0.6;
            if (a.st <= 0) { a.state = 'roam'; pickTarget(a); a.st = 9 + rs() * 14; }
            if (alive && d < detect * 0.8 && a.cd <= 0) { a.state = 'alert'; a.alertT = 0; a.st = 99; }
            break;
          case 'roam': {
            const ex = a.tx - a.x, ez = a.tz - a.z, dd = Math.hypot(ex, ez);
            if (a.leader && Math.hypot(a.leader.x - a.x, a.leader.z - a.z) > 14) { a.tx = a.leader.x + (rs() - 0.5) * 8; a.tz = a.leader.z + (rs() - 0.5) * 8; }
            steer(a, dt, Math.atan2(ez, ex), cfg.walk * (a.leader && Math.hypot(a.leader.x - a.x, a.leader.z - a.z) > 18 ? 1.8 : 1));
            if (dd < 3 || a.st <= 0 || a.stuck > 1.2) { a.state = 'idle'; a.st = 3 + rs() * 8; a.stuck = 0; }
            if (alive && d < detect * 0.8 && a.cd <= 0) { a.state = 'alert'; a.alertT = 0; }
            break;
          }
          case 'alert': { // freeze, face the intruder, warn
            a.speed *= Math.pow(0.01, dt); a.alertT += dt;
            let dh = toward - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * dt, cfg.turn * dt);
            a.hpT = a.kind === 'elephant' ? 0.1 : -0.2; a.ear += (a.kind === 'elephant' ? 0.9 - a.ear : 0) * Math.min(1, dt * 6);
            if (a.alertT > 0.05 && !a.warned) { a.warned = true; audio.call(cfg.warn, d, (camR.x * dx + camR.z * dz) / Math.max(1, d)); if (out.onAlert) out.onAlert(a); if (a.kind === 'elephant') a.trunkUp = 1.2; }
            if (a.kind === 'elephant') a.trunk += ((a.trunkUp > 0 ? 1.0 : 0.0) - a.trunk) * Math.min(1, dt * 6); a.trunkUp = Math.max(0, (a.trunkUp || 0) - dt);
            if (!alive || d > detect * 1.25) { a.state = 'idle'; a.st = 5; a.warned = false; a.cd = 6; }
            else if (d < aggro && a.alertT > (a.kind === 'elephant' ? 1.1 : 0.45)) { a.state = a.kind === 'elephant' ? 'charge' : 'chase'; a.stam = cfg.stamina; a.st = 0; a.warned = false; audio.call(cfg.snd, d, (camR.x * dx + camR.z * dz) / Math.max(1, d)); if (a.pack) for (const o of a.pack) if (o !== a && !o.dead && (o.state === 'idle' || o.state === 'roam' || o.state === 'alert' || o.state === 'return')) { o.state = 'chase'; o.stam = o.cfg.stamina; o.warned = false; } }
            break;
          }
          case 'chase': case 'charge': {
            if (!alive) { a.state = 'idle'; a.st = 6; a.cd = 8; break; }
            a.stam -= dt;
            const aim = Math.atan2(dz + (tgt.vz || 0) * 0.25, dx + (tgt.vx || 0) * 0.25), sp = cfg.run * (a.stam < 1.5 ? 0.55 : 1);
            const hold = a.state === 'chase' ? frontOf(a) + 1.2 : 0;                    // nose about a metre from you
            if (a.wary > 0) {                                                               // just thrown off: it backs away to a few metres and circles, watching you, before it tries again
              a.wary -= dt; a.side = a.side || (rs() < 0.5 ? 1 : -1); const sd = a.side, ca = toward + sd * (d < 5 ? 2.2 : d < 8 ? 1.57 : 1.0); steer(a, dt, ca, cfg.run * 0.5, 1.0); a.stuck = 0; a.hpT = 0.1; break;
            }
            if (a.dispT > 0) {                                                              // the threat display is done standing still: it does not glide at you on its hind legs
              a.dispT -= dt; a.speed *= Math.pow(0.0005, dt); let dh = toward - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * 2 * dt, cfg.turn * 2 * dt);
              if (a.kind === 'bear') { a.rear = Math.min(1, a.rear + (1.4 - a.rear) * Math.min(1, dt * 9)); a.hpT = -0.2; }
              else { a.ear += (1.2 - a.ear) * Math.min(1, dt * 10); a.trunk += (1.2 - a.trunk) * Math.min(1, dt * 8); a.hop = Math.abs(Math.sin(t * 8)) * 0.06; a.hpT = -0.3; }
              if (a.dispT <= 0) { a.surge = 5; a.hop = 0; a.stam = Math.max(a.stam, cfg.stam || 6); }
              break;
            }
            if (d < hold) {
              a.speed *= Math.pow(0.0005, dt); let dh = toward - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * 1.5 * dt, cfg.turn * 1.5 * dt);
              if (d < hold - 0.35) { const p = { x: a.x - dx / Math.max(d, 0.01) * 2.2 * dt, z: a.z - dz / Math.max(d, 0.01) * 2.2 * dt }; grid.resolve(p, cfg.r, a.y); structures.collide(p, cfg.r, a.y); a.x = p.x; a.z = p.z; a.circ.x = a.x; a.circ.z = a.z; }   // too close: it gives ground
            } else steer(a, dt, aim, sp * (d < hold + 3 ? 0.35 + 0.65 * (d - hold) / 3 : 1), 1.0);
            a.hpT = a.kind === 'elephant' ? -0.15 : 0.12; if (a.kind === 'elephant') { a.ear += (0.8 - a.ear) * Math.min(1, dt * 6); a.trunk += (0.7 - a.trunk) * Math.min(1, dt * 4); }
            // threat display before the charge, as the real animals do: a bear stands to its full height and roars; an elephant stops,
            // spreads its ears, throws its trunk up and trumpets, stamping. Then it comes, faster than before.
            { const DISP = a.kind === 'bear' ? [11, 1.5] : a.kind === 'elephant' ? [19, 1.8] : null, nowT = performance.now();
              if (DISP && !(a.dispT > 0) && !(a.bluffCd > 0) && d < DISP[0] && d > hold + 3 && !(a.wary > 0)) { a.bluffCd = 30; a.dispT = DISP[1]; if (out.onRoar) out.onRoar(a); audio.call(a.kind === 'elephant' ? 'trumpet' : 'bear', d, 0); }
              if (a.dispT > 0) {
                a.dispT -= dt; a.speed *= Math.pow(0.0005, dt); let dh = toward - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * 2 * dt, cfg.turn * 2 * dt);
                if (a.kind === 'bear') { a.rear += (1.0 - a.rear) * Math.min(1, dt * 16); a.hpT = -0.2; }
                else { a.ear += (1.2 - a.ear) * Math.min(1, dt * 10); a.trunk += (1.2 - a.trunk) * Math.min(1, dt * 8); a.hop = Math.abs(Math.sin(t * 8)) * 0.06; a.hpT = -0.3; }
                if (a.dispT <= 0) { a.surge = 5; a.hop = 0; a.stam = Math.max(a.stam, cfg.stam || 6); }
                break;
              }
              if (a.surge > 0) { a.surge -= dt; a.speed = Math.min(cfg.run * 1.3, a.speed + cfg.run * 0.6 * dt); } }
            const leapR = a.kind === 'tiger' ? (FY === 2 ? 10.5 : 8.5) : a.kind === 'wolf' ? 4.6 : 0;           // big cats spring from well out; a wolf darts the last few metres
            if (leapR && d < leapR && d > hold + 1.2 && a.cd <= 0) { a.state = 'attack'; a.windup = 0; a.hitDone = false; a.swipe = 0; a.combo = 0; a.bite2 = false; a.leap = 1; a.leapD = d - hold * 0.75; a.hop = 0; if (out.onAttack) out.onAttack(a); break; }
            if (d < Math.max(cfg.reach + 0.6, hold + 0.7) && a.cd <= 0) { a.state = 'attack'; a.windup = 0; a.hitDone = false; a.swipe = 0; a.combo = 0; a.bite2 = false; a.leap = 0; if (out.onAttack) out.onAttack(a); }
            if (a.guard && Math.hypot(a.x - a.guard.x, a.z - a.guard.z) > a.guard.leash) { a.state = 'return'; a.stuck = 0; break; }
            if (d > cfg.lose || a.stam < -5 || a.stuck > 2.5) { a.state = a.guard ? 'return' : 'idle'; a.st = 8; a.cd = 10; a.warned = false; a.stuck = 0; }
            a.nextCall -= dt; if (a.nextCall <= 0) { audio.call(cfg.snd, d, (camR.x * dx + camR.z * dz) / Math.max(1, d)); a.nextCall = 4 + rs() * 3; }
            break;
          }
          case 'return': {
            const ex = a.guard.x - a.x, ez = a.guard.z - a.z, dd = Math.hypot(ex, ez);
            steer(a, dt, Math.atan2(ez, ex), cfg.run * 0.75); a.hpT = 0.05;
            if (dd < 5 || a.stuck > 2) { a.state = 'idle'; a.st = 4; a.cd = 4; a.stuck = 0; a.warned = false; }
            if (alive && d < aggro * 0.7 && a.cd <= 0) { a.state = 'chase'; a.stam = cfg.stamina; }
            break;
          }
          case 'attack': {
            if (a.leap) {                                                                   // crouch, spring, land on you
              const CR = a.kind === 'tiger' ? 0.42 : 0.22, AIR = a.kind === 'tiger' ? 0.5 : 0.32, HOP = a.kind === 'tiger' ? 0.8 : 0.4; a.windup += dt;
              let dh = toward - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * 2 * dt, cfg.turn * 2 * dt);
              if (a.windup < CR) { a.speed *= Math.pow(0.001, dt); a.rear += (-0.45 - a.rear) * Math.min(1, dt * 14); a.hop = -0.12 * a.height * Math.min(1, a.windup / CR); }
              else if (a.windup < CR + AIR) {
                const u = (a.windup - CR) / AIR, v = a.leapD / AIR, p = { x: a.x + Math.cos(a.h) * v * dt, z: a.z + Math.sin(a.h) * v * dt };
                if (d > frontOf(a) + 0.5) { grid.resolve(p, cfg.r, a.y); structures.collide(p, cfg.r, a.y); a.x = p.x; a.z = p.z; a.circ.x = a.x; a.circ.z = a.z; }
                a.hop = Math.sin(u * Math.PI) * HOP; a.rear += ((u < 0.5 ? 0.55 : -0.3) - a.rear) * Math.min(1, dt * 12); a.speed = v;
              } else {
                a.hop = 0; a.rear += (0 - a.rear) * Math.min(1, dt * 10); a.speed *= Math.pow(0.001, dt);
                if (a.kind === 'tiger' && a.hitDone && d > frontOf(a) + 0.5 && a.windup < CR + AIR + 0.5) { const p = { x: a.x + Math.cos(a.h) * 5 * dt, z: a.z + Math.sin(a.h) * 5 * dt }; grid.resolve(p, cfg.r, a.y); structures.collide(p, cfg.r, a.y); a.x = p.x; a.z = p.z; a.circ.x = a.x; a.circ.z = a.z; }      // it stays on you after the pounce, it does not land and stand back
                if (!a.hitDone) { a.hitDone = true; if (d < Math.max(cfg.reach, frontOf(a) + 0.6) + 2.0 && out.hurt) out.hurt(cfg.dmg * (a.kind === 'tiger' ? 1.25 : 1), a.x, a.z, a.kind, 'pounce'); audio.call('growl', d, 0); if (out.onSlam) out.onSlam(a, 0.55); }
                if (a.kind === 'tiger' && FY > 0 && !a.bite2 && a.windup > CR + AIR + 0.42) { a.bite2 = true; if (d < Math.max(cfg.reach, frontOf(a) + 0.6) + 1.2 && out.hurt) out.hurt(cfg.dmg * 0.5, a.x, a.z, a.kind, 'bite'); }
                if (a.windup > CR + AIR + 0.7) { a.state = 'chase'; a.cd = cfg.cd; a.leap = 0; }
              }
              break;
            }
            a.speed *= Math.pow(0.001, dt); a.windup += dt;
            let dh = toward - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += clamp(dh, -cfg.turn * 1.5 * dt, cfg.turn * 1.5 * dt);
            if (a.kind === 'bear' && a.swipe) {                                            // it does not hit once and wait: it keeps coming, a paw from each side
              const ws = a.windup / 0.55, sd = a.swipe % 2 ? 1 : -1;
              a.rear += ((ws < 0.45 ? 0.5 : -0.12) - a.rear) * Math.min(1, dt * 12); a.roll = Math.sin(Math.min(1, ws) * Math.PI) * 0.2 * sd;
              if (ws > 0.1 && ws < 0.7 && d > frontOf(a) * 0.5) { const v = Math.max(4.5, Math.min(12, (d - frontOf(a)) * 5)), p = { x: a.x + Math.cos(a.h) * v * dt, z: a.z + Math.sin(a.h) * v * dt }; a.speed = v; grid.resolve(p, cfg.r, a.y); a.x = p.x; a.z = p.z; a.circ.x = a.x; a.circ.z = a.z; }
              if (ws >= 0.5 && !a.hitDone) { a.hitDone = true; if (d < Math.max(cfg.reach, frontOf(a) + 0.6) + 1.4 && out.hurt) out.hurt(cfg.dmg * 0.25, a.x, a.z, a.kind, sd > 0 ? 'swipeR' : 'swipeL'); audio.call('growl', d, 0); }
              if (ws >= 1) { a.roll = 0; if (d < frontOf(a) + 6.5 && a.combo < FY) { a.combo++; a.swipe = a.combo; a.windup = 0; a.hitDone = false; } else { a.swipe = 0; a.combo = 0; a.state = 'chase'; a.cd = cfg.cd; } }
              break;
            }
            const w = a.windup / (a.kind === 'elephant' ? 0.7 : a.kind === 'bear' ? 0.95 : 0.4);
            if (a.kind === 'bear') { a.rear = Math.min(1, a.rear + ((w < 0.78 ? 1.4 : -0.25) - a.rear) * Math.min(1, dt * (w < 0.78 ? 9 : 15))); if (w > 0.78 && w < 1.05 && d > frontOf(a) * 0.5) { const p = { x: a.x + Math.cos(a.h) * 5 * dt, z: a.z + Math.sin(a.h) * 5 * dt }; grid.resolve(p, cfg.r, a.y); a.x = p.x; a.z = p.z; a.circ.x = a.x; a.circ.z = a.z; } }       // up on its hind legs, then the whole weight comes down and forward
            else if (a.kind === 'tiger' || a.kind === 'wolf') { a.hpT = 0.0; a.rear += (0.7 * Math.min(1, w) - a.rear) * Math.min(1, dt * 12); }
            else { a.rear += (0.6 * Math.min(1, w) - a.rear) * Math.min(1, dt * 10); a.trunk += (1.0 - a.trunk) * Math.min(1, dt * 8); }
            if (w >= 1 && !a.hitDone) {
              a.hitDone = true;
              if (d < Math.max(cfg.reach, frontOf(a) + 0.6) + 1.7 && out.hurt) { out.hurt(cfg.dmg, a.x, a.z, a.kind, a.kind === 'bear' || a.kind === 'elephant' ? 'slam' : 'hit'); }
              if ((a.kind === 'bear' || a.kind === 'elephant') && out.onSlam) out.onSlam(a, a.kind === 'elephant' ? 1.3 : 1);
              if (a.kind === 'tiger' || a.kind === 'bear' || a.kind === 'wolf') audio.call('growl', d, 0);
            }
            if (w >= 1.5) { if (a.kind === 'bear' && FY > 0 && d < frontOf(a) + 6.5 && alive) { a.combo = 1; a.swipe = 1; a.windup = 0; a.hitDone = false; } else { a.state = 'chase'; a.cd = cfg.cd; } }
            break;
          }
        }
        nearest = Math.min(nearest, d);
      }
      // reset the call timer for wild animals that are idle (rare distant calls)
      if (cfg.kind === 'wild' && (a.state === 'idle' || a.state === 'roam')) { a.nextCall -= dt; if (a.nextCall <= 0) { if (d < 55) audio.call(a.kind === 'tiger' ? 'growl' : cfg.snd, d + 10, (camR.x * dx + camR.z * dz) / Math.max(1, d)); a.nextCall = 35 + rs() * 50; } }
      knock(a, dt); gait(a, dt); place(a, dt); applyUniforms(a, t, dt);
    }
    out.nearest = nearest; out.aggressive = hunters;
  };
  // story guards: fixed posts (a pack of wolves, tigers at the cave) that chase intruders but give up and return to their post
  out.spawnGuard = (kind, x, z, o = {}) => {
    const a = spawn(kind, x, z, 0, { x, z, r: o.r || 8 }); a.guard = { x, z, r: o.r || 8, leash: o.leash || 60 }; a.cfg = { ...a.cfg, ...(o.cfg || {}) };
    if (o.hp) a.hp = a.max = o.hp; if (o.scale) { a.scale = o.scale; a.mesh.scale.setScalar(a.scale); }
    { const q = { x: a.x, z: a.z }; if (grid.resolve(q, a.cfg.r + 0.4) > 0) { a.x = q.x; a.z = q.z; a.circ.x = q.x; a.circ.z = q.z; a.guard.x = q.x; a.guard.z = q.z; } }
    a.h = o.yaw != null ? o.yaw : a.h; a.state = 'idle'; a.st = rs() * 3; a.y = o.y != null ? o.y : a.y; place(a, 0); return a;
  };
  out.remove = (a) => { a.dead = true; a.deadT = 9999; a.mesh.visible = false; a.hp = 0; a.guard = a.guard || {}; };
  // after the player dies or respawns calm everyone down
  out.setVisible = (v) => { out.visible = v; for (const a of list) a.mesh.visible = v && !a.dormant && !(a.dead && a.deadT > 80); };
  out.calm = () => { for (const a of list) if (a.cfg.kind === 'wild') { a.state = 'idle'; a.st = 6; a.cd = 12; a.warned = false; a.rear = 0; } };
  return out;
}
