// Weapons, ammunition and supplies.
// Seven guns (pistol, revolver, SMG, assault rifle, pump shotgun, bolt-action sniper, grenade launcher), each with its own first-person model,
// reload / cycling animation and ballistics: instant rays for the small arms, nine pellets for the shotgun, a real flying bullet with travel
// time and drop for the sniper, and a bouncing grenade with a blast radius for the launcher. Brass casings are tossed out and bounce on the ground,
// hits shove animals and dinosaurs back, and body armour / medkits / bandages are used by hand (channelled, so they take a few seconds).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { groundH, waterSurface } from './world.js';
import { clamp, mulberry32 } from './noise.js';
import { FX } from './fx.js';
import { loadPeople, person, turn } from './intro3d.js';
import { viewmodels } from './weapon_models.js';
export { viewmodels };

export const AMMO = {
  p9: { name: '9mm', cap: 480, pick: 36, w: 0.03, pk: 'ammoP' },
  r556: { name: '5.56', cap: 600, pick: 90, w: 0.04, pk: 'ammoR' },
  g12: { name: '12 gauge', cap: 120, pick: 12, w: 0.12, pk: 'ammoS' },
  m357: { name: '.357', cap: 96, pick: 12, w: 0.07, pk: 'ammoM' },
  r762: { name: '7.62', cap: 90, pick: 10, w: 0.14, pk: 'ammoX' },
  gren: { name: '40mm', cap: 24, pick: 6, w: 0.9, pk: 'ammoG' },
};
export const AMMO_BY_PICKUP = Object.fromEntries(Object.entries(AMMO).map(([k, v]) => [v.pk, k]));
export const WEAPONS = {
  pistol: { name: 'Pistol', cls: 'Sidearm', ammo: 'p9', dmg: 32, rate: 0.26, mag: 12, auto: false, spread: 0.004, range: 130, kick: 0.028, reload: 1.15, kb: 3.5, head: 2, wt: 2 },
  rifle: { name: 'Assault Rifle', cls: 'Primary', ammo: 'r556', dmg: 25, rate: 0.095, mag: 30, auto: true, spread: 0.011, range: 240, kick: 0.017, reload: 1.8, kb: 4.5, head: 2, wt: 6 },
  smg: { name: 'SMG', cls: 'Primary', ammo: 'p9', dmg: 17, rate: 0.062, mag: 35, auto: true, spread: 0.017, range: 120, kick: 0.011, reload: 1.55, kb: 2.4, head: 1.8, wt: 4 },
  shotgun: { name: 'Pump Shotgun', cls: 'Primary', ammo: 'g12', dmg: 13, pellets: 9, rate: 0.95, mag: 6, auto: false, spread: 0.042, range: 62, kick: 0.085, reload: 0.5, shell: true, kb: 15, head: 1.5, wt: 6 },
  sniper: { name: 'Sniper Rifle', cls: 'Primary', ammo: 'r762', dmg: 140, rate: 1.45, mag: 5, auto: false, spread: 0.014, range: 900, kick: 0.075, reload: 2.9, kb: 14, speed: 600, bolt: true, scope: 11, head: 2.5, wt: 8 },
  revolver: { name: 'Magnum Revolver', cls: 'Sidearm', ammo: 'm357', dmg: 80, rate: 0.55, mag: 6, auto: false, spread: 0.003, range: 170, kick: 0.08, reload: 3.0, kb: 10, head: 2.2, wt: 3 },
  launcher: { name: 'Grenade Launcher', cls: 'Heavy', ammo: 'gren', dmg: 190, rate: 0.9, mag: 4, auto: false, spread: 0.004, range: 220, kick: 0.05, reload: 2.7, kb: 0, speed: 30, blast: 9.5, head: 1, wt: 9 },
};
export const ORDER = ['pistol', 'rifle', 'smg', 'shotgun', 'sniper', 'revolver', 'launcher'];
export const ITEM_WT = { med: 3, bandage: 1, armor: 6, relic: 1 };
/** what the homestead's goods weigh in the bag, per piece (kg) */
export const GOODS_WT = { wood: 0, meat: 1, hide: 1.5, food: 0.5 };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const seg = (x, a, b) => clamp((x - a) / (b - a), 0, 1);          // 0..1 ramp between a and b

// ------------------------------------------------------------------ soft particles (smoke, fire, sparks, dust)
const PVS = 'attribute float aSize; attribute float aAlpha; attribute vec3 aCol; uniform float uScale; varying vec3 vC; varying float vA; void main(){ vC = aCol; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aSize * uScale / max(0.3, -mv.z), 1.0, 360.0); }';
const PFS = 'varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; float a = smoothstep(1.0, 0.15, r) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC, a);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n}';
function makeParticles(scene, n, additive) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
  const vel = new Float32Array(n * 3), life = new Float32Array(n), max = new Float32Array(n), grow = new Float32Array(n), grav = new Float32Array(n), drag = new Float32Array(n), a0 = new Float32Array(n), s0 = new Float32Array(n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const m = new THREE.ShaderMaterial({ vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uScale: FX.pxScale } });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 9; scene.add(pts);
  let next = 0;
  return {
    emit(x, y, z, vx, vy, vz, sz, gr, r, gg, b, lf, al, gv = 0, dg = 0) {
      const k = next; next = (next + 1) % n;
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; vel[k * 3] = vx; vel[k * 3 + 1] = vy; vel[k * 3 + 2] = vz; s0[k] = sz; size[k] = sz; grow[k] = gr; col[k * 3] = r; col[k * 3 + 1] = gg; col[k * 3 + 2] = b; life[k] = max[k] = lf; a0[k] = al; alpha[k] = al; grav[k] = gv; drag[k] = dg;
    },
    update(dt) {
      for (let i = 0; i < n; i++) {
        if (life[i] <= 0) { if (alpha[i] !== 0) { alpha[i] = 0; pos[i * 3 + 1] = -9999; } continue; }
        life[i] -= dt; const f = Math.max(0, life[i] / max[i]), dk = Math.max(0, 1 - drag[i] * dt);
        vel[i * 3] *= dk; vel[i * 3 + 1] = vel[i * 3 + 1] * dk - grav[i] * dt; vel[i * 3 + 2] *= dk;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] = s0[i] + grow[i] * (1 - f); alpha[i] = a0[i] * Math.min(1, f * 3.2) * (additive ? f : Math.sqrt(f));
      }
      g.attributes.position.needsUpdate = g.attributes.aSize.needsUpdate = g.attributes.aAlpha.needsUpdate = true; g.attributes.aCol.needsUpdate = true;
    },
  };
}

export function makeWeapons(scene, camera, { audio, pool, player, toast, $ }) {
  const S = {
    have: Object.fromEntries(ORDER.map((k) => [k, false])), cur: null, mag: Object.fromEntries(ORDER.map((k) => [k, 0])), ammo: Object.fromEntries(Object.keys(AMMO).map((k) => [k, 0])),
    med: 0, bandage: 0, armor: 0, armorBag: 0, relics: 0, relicsTotal: 0, kills: 0, coins: 0, cap: 110, using: null,
    // carried guns: three body slots (1 first weapon, 2 second weapon, 3 pocket sidearm) plus whatever is stowed in the backpack
    slots: [null, null, null], stash: [],
  };
  const rng = mulberry32(777);
  // ---- viewmodel pass (own scene + camera so the gun never clips into walls)
  const vcam = new THREE.PerspectiveCamera(60, 1.6, 0.02, 10), vm = new THREE.Scene(), models = viewmodels(), holder = new THREE.Group(); vm.add(holder);
  vm.add(new THREE.HemisphereLight(0xdfeaff, 0x40352a, 1.1)); const vmSun = new THREE.DirectionalLight(0xfff0d8, 2.6); vmSun.position.set(0.5, 1, 0.7); vm.add(vmSun);
  const vmFill = new THREE.DirectionalLight(0x9db8ff, 0.8); vmFill.position.set(-0.8, 0.2, 0.4); vm.add(vmFill);
  for (const k in models) { models[k].visible = false; holder.add(models[k]); }
  const flashTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(0.16, 'rgba(255,214,130,0.92)'); gr.addColorStop(0.45, 'rgba(255,140,40,0.35)'); gr.addColorStop(1, 'rgba(255,100,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) { g.save(); g.translate(64, 64); g.rotate(i * Math.PI * 2 / 7 + 0.3); const L = 38 + (i % 3) * 12, sg = g.createLinearGradient(0, 0, L, 0); sg.addColorStop(0, 'rgba(255,225,160,0.9)'); sg.addColorStop(1, 'rgba(255,130,30,0)'); g.fillStyle = sg; g.beginPath(); g.moveTo(0, -3.2); g.lineTo(L, 0); g.lineTo(0, 3.2); g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const flashMat = new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const flash = new THREE.Group(); { const a = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), flashMat); const b = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.12), flashMat); b.rotation.y = Math.PI / 2; b.position.z = -0.08; const c = b.clone(); c.rotation.x = Math.PI / 2; flash.add(a, b, c); } flash.visible = false; holder.add(flash);
  const lightSrc = pool.add(0xffc680, 22, 1.5, camera, 0.15, -0.1, -0.9); lightSrc.dynamic = true;
  const expL = pool.add(0xffa860, 90, 1.2, scene, 0, 0, 0); expL.dynamic = true; expL.intensity = 0;
  let pmrem = null, envDone = false;
  let fireT = 0, reloadT = 0, reloadMax = 1, switchT = 0, kick = 0, flashT = 0, firing = false, trig = false, bob = 0, hitT = 0, killT = 0, cycT = 0, cycMax = 1, ejected = true, aimWant = false, aimK = 0, sprintK = 0, dirty = true, shake = 0, scopeOn = false;
  let slideBack = 0, gameRef = null;
  // ---- particles
  const smoke = makeParticles(scene, 140, false), fire = makeParticles(scene, 90, true);
  const burst = (x, y, z, n, r, g, b, spd, life, grav, nx = 0, ny = 1, nz = 0, add = false, sz = 0.14) => {
    const sys = add ? fire : smoke;
    for (let i = 0; i < n; i++) sys.emit(x, y, z, (nx + (rng() - 0.5) * 1.4) * spd * (0.4 + rng()), (ny + (rng() - 0.3) * 1.2) * spd * (0.4 + rng()), (nz + (rng() - 0.5) * 1.4) * spd * (0.4 + rng()), sz * (0.7 + rng() * 0.7), sz * 1.5, r * (0.7 + rng() * 0.5), g * (0.7 + rng() * 0.5), b * (0.7 + rng() * 0.5), life * (0.6 + rng() * 0.6), 0.9, grav, 1.2);
  };
  // ---- tracers (instant rays) and the sniper's flying-bullet streaks
  const NT = 14, tr = [], trMat = new THREE.LineBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < NT; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); const l = new THREE.Line(g, trMat.clone()); l.frustumCulled = false; l.visible = false; l.userData.t = 0; scene.add(l); tr.push(l); }
  let trI = 0;
  const tracer = (a, b, life = 0.07) => { const T = tr[trI++ % NT], pa = T.geometry.attributes.position; pa.setXYZ(0, a.x, a.y, a.z); pa.setXYZ(1, b.x, b.y, b.z); pa.needsUpdate = true; T.visible = true; T.userData.t = T.userData.life = life; T.material.opacity = 0.8; };
  // ---- brass casings and shotgun shells with real bounces
  const NC = 26, casGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.032, 6), shellGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.062, 8);
  const casM = new THREE.InstancedMesh(casGeo, new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.9, roughness: 0.3 }), NC), shM = new THREE.InstancedMesh(shellGeo, new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.5 }), NC);
  for (const m of [casM, shM]) { m.frustumCulled = false; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  const cas = []; for (let i = 0; i < NC; i++) cas.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), life: 0, sh: false, bounced: 0 });
  let casI = 0; const _m = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const ejectCasing = (kind, shell) => {
    const m = models[kind]; if (!m || !m.userData.eject) return;
    holder.updateMatrixWorld(true); const w = camera.localToWorld(m.localToWorld(m.userData.eject.clone()));
    const c = cas[casI++ % NC]; c.on = true; c.sh = !!shell; c.life = 5; c.bounced = 0; c.p.copy(w);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(camera.matrixWorld), up = new THREE.Vector3(0, 1, 0), back = new THREE.Vector3(0, 0, 1).transformDirection(camera.matrixWorld);
    c.v.copy(right).multiplyScalar(2.2 + rng() * 1.6).addScaledVector(up, 1.8 + rng() * 1.4).addScaledVector(back, 0.4 + rng() * 0.8);
    c.q.setFromEuler(_e.set(rng() * 6, rng() * 6, rng() * 6)); c.w.set((rng() - 0.5) * 40, (rng() - 0.5) * 40, (rng() - 0.5) * 40);
  };
  const NCH = 36, chipM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.022, 0), new THREE.MeshStandardMaterial({ color: 0x4a4034, roughness: 1 }), NCH); chipM.frustumCulled = false; chipM.count = 0; chipM.visible = false; chipM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); chipM.castShadow = false; scene.add(chipM);
  const chips = []; for (let i = 0; i < NCH; i++) chips.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), life: 0, s: 1, b: 0 }); let chipI = 0; const _cs = new THREE.Vector3();
  const throwChips = (x, y, z, n) => { for (let i = 0; i < n; i++) { const c = chips[chipI++ % NCH]; c.on = true; c.life = 6; c.b = 0; c.s = 0.6 + rng() * 1.3; c.p.set(x, y + 0.03, z); const a = rng() * 6.283, sp = 1 + rng() * 2.6; c.v.set(Math.cos(a) * sp, 2.2 + rng() * 3.2, Math.sin(a) * sp); c.w.set((rng() - 0.5) * 30, (rng() - 0.5) * 30, (rng() - 0.5) * 30); } };
  function updateChips(dt) {
    let n = 0;
    for (const c of chips) { if (!c.on) continue; c.life -= dt; if (c.life <= 0) { c.on = false; continue; }
      c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); const gy = groundH(c.p.x, c.p.z) + 0.012 * c.s;
      if (c.p.y < gy) { c.p.y = gy; if (Math.abs(c.v.y) > 0.8 && c.b < 3) { c.v.y *= -0.32; c.v.x *= 0.55; c.v.z *= 0.55; c.w.multiplyScalar(0.5); c.b++; } else { c.v.set(0, 0, 0); c.w.set(0, 0, 0); } }
      _e.set(c.w.x * dt, c.w.y * dt, c.w.z * dt); _q.setFromEuler(_e); c.q.premultiply(_q); const k = c.s * Math.min(1, c.life * 2); _m.compose(c.p, c.q, _cs.set(k, k * 0.7, k)); chipM.setMatrixAt(n++, _m); }
    chipM.count = n; chipM.visible = n > 0; chipM.instanceMatrix.needsUpdate = true;
  }
  function updateCasings(dt) {
    updateChips(dt);
    let nc = 0, ns = 0;
    for (const c of cas) {
      if (!c.on) continue; c.life -= dt; if (c.life <= 0) { c.on = false; continue; }
      c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt);
      const gy = groundH(c.p.x, c.p.z) + (c.sh ? 0.009 : 0.0055);
      if (c.p.y < gy) { c.p.y = gy; if (Math.abs(c.v.y) > 0.9 && c.bounced < 3) { c.v.y *= -0.38; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5); c.bounced++; if (c.bounced === 1) audio.casing(c.sh ? 1.5 : 1); } else { c.v.set(0, 0, 0); c.w.multiplyScalar(0.8); } }
      _e.set(c.w.x * dt, c.w.y * dt, c.w.z * dt); _q.setFromEuler(_e); c.q.premultiply(_q); _m.compose(c.p, c.q, _s);
      if (c.sh) shM.setMatrixAt(ns++, _m); else casM.setMatrixAt(nc++, _m);
    }
    casM.count = nc; shM.count = ns; casM.visible = nc > 0; shM.visible = ns > 0; casM.instanceMatrix.needsUpdate = shM.instanceMatrix.needsUpdate = true;
  }

  // ---- ray / segment test against the terrain and every living target
  const sph = [], AIM_PAD = 0.05;
  function trace(ox, oy, oz, dx, dy, dz, len, t0 = 1.0) {
    let tMax = len, ground = false;
    for (let t = t0; t < len; t += t < 60 ? 1 : 3) {
      const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
      if (y < groundH(x, z)) { let lo = Math.max(0, t - (t < 60 ? 1 : 3)), hi = t; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (oy + dy * m < groundH(ox + dx * m, oz + dz * m)) hi = m; else lo = m; } tMax = hi; ground = true; break; }
    }
    let best = null, bt = tMax;
    for (const e of api.targets()) {
      if (e.dead || e.hp <= 0) continue;
      const ex0 = e.x - ox, ez0 = e.z - oz; if (ex0 * ex0 + ez0 * ez0 > (tMax + 14) * (tMax + 14)) continue;
      if (e.bound) {        // cheap pre-test: does the ray pass near the creature at all?
        const by = e.y + e.bound.y - oy, bc = ex0 * dx + by * dy + ez0 * dz, R = e.bound.r + AIM_PAD + 0.4;
        if (bc < -R || bc > bt + R || ex0 * ex0 + by * by + ez0 * ez0 - bc * bc > R * R) continue;
      }
      sph.length = 0; e.hitSpheres(sph);
      for (const s of sph) {
        const ex = s[0] - ox, ey = s[1] - oy, ez = s[2] - oz, tc = ex * dx + ey * dy + ez * dz;
        const rr = s[3] + AIM_PAD + Math.min(0.3, Math.max(0, tc) * 0.0012);        // a little forgiveness, a bit more at long range
        if (tc < -rr || tc > bt + rr) continue;
        const dd = ex * ex + ey * ey + ez * ez - tc * tc, r2 = rr * rr; if (dd > r2) continue;
        const half = Math.sqrt(r2 - dd); if (tc + half < 0.01) continue;
        const th = Math.max(0.01, tc - half);          // muzzle inside the volume (point-blank): hit at once instead of passing through
        if (th < bt) { bt = th; best = { e, head: !!s[4] }; }
      }
    }
    return { t: bt, e: best && best.e, head: best && best.head, ground: !best && ground };
  }
  const impact = (x, y, z, r) => {
    const wet = waterSurface(x, z) > -1e8 && waterSurface(x, z) > y - 0.3;
    if (wet) burst(x, y + 0.1, z, 9, 0.8, 0.9, 1.0, 3, 0.6, 10, 0, 1, 0, false, 0.16);
    else { throwChips(x, y, z, r > 1.2 ? 5 : 3); burst(x, y + 0.05, z, 6, 0.5, 0.42, 0.3, 2.6 * r, 0.7, 7, 0, 1, 0, false, 0.18); burst(x, y + 0.05, z, 3, 1.0, 0.8, 0.35, 5, 0.22, 12, 0, 1, 0, true, 0.05); }
  };
  /** apply a hit: damage, a shove, a blood puff, kill bookkeeping */
  function hurt(e, dmg, ox, oz, head, kb, ix, iy, iz, dxn, dzn) {
    const was = e.hp > 0; e.damage(dmg, ox, oz, head);
    if (e.push && kb) e.push(dxn * kb, dzn * kb);
    burst(ix, iy, iz, 8, 0.5, 0.04, 0.04, 2.6, 0.5, 8, dxn, 0.4, dzn, false, 0.12);
    hitT = 0.18; if (was && api.onHit) api.onHit(e, !!head, e.hp <= 0);
    if (was && e.hp <= 0) { S.kills++; killT = 0.5; dirty = true; if (api.onKill) api.onKill(e); }
  }

  // ---- flying bullets (sniper) and grenades
  const bullets = [], grenades = [];
  const bulMat = new THREE.LineBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const grenGeo = (() => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.085, 10), new THREE.MeshStandardMaterial({ color: 0x4f5a34, roughness: 0.6, metalness: 0.4 })); b.rotation.x = Math.PI / 2; const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshStandardMaterial({ color: 0x4f5a34, roughness: 0.6, metalness: 0.4 })); nose.position.z = -0.042; const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0212, 0.0212, 0.012, 10), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.9, roughness: 0.3 })); band.rotation.x = Math.PI / 2; band.position.z = 0.012; const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.01, 10), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.9, roughness: 0.3 })); cap.rotation.x = Math.PI / 2; cap.position.z = 0.047; g.add(b, nose, band, cap); g.scale.setScalar(2.4); return g; })();
  const scorch = [], scorchGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), scorchMat = new THREE.MeshBasicMaterial({ color: 0x0a0806, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(scorchGeo, scorchMat.clone()); m.visible = false; m.userData.t = 0; scene.add(m); scorch.push(m); }
  let scI = 0;
  const ringM = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ringM.visible = false; scene.add(ringM);
  const coreM = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); coreM.visible = false; scene.add(coreM);
  let boomT = 0, boomMax = 0.6, boomR = 9;
  function explode(x, y, z, R, dmg) {
    audio.explosion(R / 9, 0); boomT = boomMax = 0.65; boomR = R; ringM.position.set(x, groundH(x, z) + 0.15, z); coreM.position.set(x, y + 0.5, z); ringM.visible = coreM.visible = true; expL.position.set(x, y + 2, z); expL.intensity = 40; expL.ready = false;
    for (let i = 0; i < 16; i++) { const a = rng() * 6.283, r = rng() * 2.2; fire.emit(x + Math.cos(a) * r * 0.5, y + rng() * 1.2, z + Math.sin(a) * r * 0.5, Math.cos(a) * r * 1.6, 2 + rng() * 5, Math.sin(a) * r * 1.6, 1.6 + rng() * 1.4, 4.5 + rng() * 3, 1.0, 0.55 + rng() * 0.3, 0.12, 0.7 + rng() * 0.5, 0.95, -1.2, 1.4); }
    for (let i = 0; i < 20; i++) { const a = rng() * 6.283, r = rng() * 3.4; smoke.emit(x + Math.cos(a) * r * 0.4, y + 0.6 + rng() * 1.5, z + Math.sin(a) * r * 0.4, Math.cos(a) * r, 1.2 + rng() * 3.6, Math.sin(a) * r, 1.8 + rng() * 1.8, 4 + rng() * 4, 0.16, 0.15, 0.14, 2.2 + rng() * 1.6, 0.7, -0.5, 0.9); }
    for (let i = 0; i < 22; i++) { const a = rng() * 6.283, u = 5 + rng() * 11; fire.emit(x, y + 0.3, z, Math.cos(a) * u, 4 + rng() * 9, Math.sin(a) * u, 0.09, 0.0, 1.0, 0.75, 0.3, 0.7 + rng() * 0.7, 1, 18, 0.2); smoke.emit(x, y + 0.2, z, Math.cos(a) * u * 0.7, 3 + rng() * 6, Math.sin(a) * u * 0.7, 0.22, 0.3, 0.25, 0.2, 0.15, 1.1 + rng(), 0.8, 14, 0.3); }
    const sc = scorch[scI++ % scorch.length]; sc.position.set(x, groundH(x, z) + 0.06, z); sc.scale.setScalar(R * 0.34); sc.userData.t = 25; sc.visible = true; sc.material.opacity = 0.55;
    const cp = camera.position, dc = Math.hypot(cp.x - x, cp.y - y, cp.z - z); shake = Math.max(shake, clamp(1.2 - dc / (R * 4), 0, 1) * 0.55);
    for (const e of api.targets()) {
      if (e.dead || e.hp <= 0) continue; sph.length = 0; e.hitSpheres(sph); let dmin = 1e9;
      for (const s of sph) dmin = Math.min(dmin, Math.hypot(s[0] - x, s[1] - y, s[2] - z) - s[3]);
      if (dmin >= R) continue;
      const f = 1 - Math.max(0, dmin) / R, dx = e.x - x, dz = e.z - z, dl = Math.hypot(dx, dz) || 1;
      hurt(e, dmg * f * f * 0.5 + dmg * f * 0.5, x, z, false, 16 * f + 3, e.x, y + 1, e.z, dx / dl, dz / dl);
    }
    if (gameRef && gameRef.hurt && !gameRef.dead && dc < R * 0.95) { const f = 1 - dc / (R * 0.95); gameRef.hurt(Math.round(dmg * 0.55 * f * f + 8 * f), x, z, 'blast'); }
  }
  function stepBullets(dt) {
    for (const b of bullets) {
      if (!b.on) continue; let rem = dt;
      while (rem > 1e-5 && b.on) {
        const h = Math.min(rem, 0.012); rem -= h;
        b.v.y -= 9.81 * h; const sp = b.v.length(), len = sp * h, dx = b.v.x / sp, dy = b.v.y / sp, dz = b.v.z / sp;
        const r = trace(b.p.x, b.p.y, b.p.z, dx, dy, dz, len, 0);
        b.life -= h; b.dist += len;
        if (r.e || r.ground || r.t < len && (r.e || r.ground)) {
          const ix = b.p.x + dx * r.t, iy = b.p.y + dy * r.t, iz = b.p.z + dz * r.t; b.on = false; b.line.visible = false;
          if (r.e) { const w = WEAPONS.sniper, d0 = Math.hypot(r.e.x - b.o.x, r.e.z - b.o.z) || 1; hurt(r.e, w.dmg * (r.head ? w.head : 1), b.o.x, b.o.z, r.head, w.kb, ix, iy, iz, (r.e.x - b.o.x) / d0, (r.e.z - b.o.z) / d0); }
          else impact(ix, iy, iz, 1.4);
          break;
        }
        b.p.addScaledVector(b.v, h);
        if (b.life <= 0) { b.on = false; b.line.visible = false; break; }
      }
      if (b.on) { const pa = b.line.geometry.attributes.position, s = b.v.clone().normalize(); pa.setXYZ(0, b.p.x - s.x * 14, b.p.y - s.y * 14, b.p.z - s.z * 14); pa.setXYZ(1, b.p.x, b.p.y, b.p.z); pa.needsUpdate = true; b.line.visible = b.dist > 4; b.line.material.opacity = 0.55; }
    }
  }
  function stepGrenades(dt) {
    for (const g of grenades) {
      if (!g.on) continue; g.t += dt; let rem = dt;
      while (rem > 1e-5 && g.on) {
        const h = Math.min(rem, 0.016); rem -= h; g.v.y -= 9.81 * h; g.v.multiplyScalar(1 - 0.05 * h);
        const sp = g.v.length(), len = sp * h; if (len < 1e-6) break; const dx = g.v.x / sp, dy = g.v.y / sp, dz = g.v.z / sp;
        const r = trace(g.p.x, g.p.y, g.p.z, dx, dy, dz, len + 0.12, 0);
        if (r.e && g.t > 0.08) { g.on = false; g.m.visible = false; explode(g.p.x + dx * r.t, g.p.y + dy * r.t, g.p.z + dz * r.t, WEAPONS.launcher.blast, WEAPONS.launcher.dmg); break; }
        const nx = g.p.x + g.v.x * h, ny = g.p.y + g.v.y * h, nz = g.p.z + g.v.z * h, gy = groundH(nx, nz) + 0.05;
        if (ny < gy) {
          // bounce: reflect about the terrain normal, lose energy, roll
          const e = 0.05, nxv = groundH(nx - e, nz) - groundH(nx + e, nz), nzv = groundH(nx, nz - e) - groundH(nx, nz + e), nv = new THREE.Vector3(nxv, 2 * e, nzv).normalize();
          const vn = g.v.dot(nv); g.v.addScaledVector(nv, -(1 + 0.42) * vn); g.v.x *= 0.78; g.v.z *= 0.78; g.p.set(nx, gy + 0.01, nz); g.w.set((rng() - 0.5) * 12, (rng() - 0.5) * 12, (rng() - 0.5) * 12);
          if (Math.abs(vn) > 3) audio.thunk(clamp(Math.abs(vn) / 14, 0.3, 1));
          if (g.t > 2.6 || (Math.abs(vn) < 1.2 && g.t > 1.2)) { g.on = false; g.m.visible = false; explode(g.p.x, g.p.y + 0.1, g.p.z, WEAPONS.launcher.blast, WEAPONS.launcher.dmg); break; }
        } else g.p.set(nx, ny, nz);
        if (g.t > 3.4) { g.on = false; g.m.visible = false; explode(g.p.x, g.p.y, g.p.z, WEAPONS.launcher.blast, WEAPONS.launcher.dmg); break; }
      }
      if (g.on) { g.m.position.copy(g.p); g.m.rotation.x += g.w.x * dt; g.m.rotation.y += g.w.y * dt; g.m.rotation.z += g.w.z * dt; if (rng() < 0.6) smoke.emit(g.p.x, g.p.y, g.p.z, 0, 0.3, 0, 0.12, 0.5, 0.7, 0.7, 0.7, 0.7, 0.35, 0, 1); }
    }
  }
  for (let i = 0; i < 4; i++) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), bulMat.clone()); l.frustumCulled = false; l.visible = false; scene.add(l); bullets.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), o: new THREE.Vector3(), life: 0, dist: 0, line: l }); }
  for (let i = 0; i < 3; i++) { const m = grenGeo.clone(); m.visible = false; scene.add(m); grenades.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), t: 0, m }); }

  // ---- bag weight
  const weight = () => { let w = S.med * ITEM_WT.med + S.bandage * ITEM_WT.bandage + S.armorBag * ITEM_WT.armor + S.relics * ITEM_WT.relic; if (S.home) for (const g in GOODS_WT) w += (S.home[g] || 0) * GOODS_WT[g]; for (const k of ORDER) if (S.have[k]) w += WEAPONS[k].wt; for (const a in AMMO) w += S.ammo[a] * AMMO[a].w; return w; };
  // ---- carried guns: slot 1 / 2 hold a long gun each, slot 3 (the pocket) always a pistol or revolver; the rest rides in the backpack
  const MED_T = 5.5, BAND_T = 3.0, SLOT_NAMES = ['First weapon', 'Second weapon', 'Sidearm (pocket)'], FIRE_MODE = { pistol: 'SEMI', rifle: 'AUTO', smg: 'AUTO', shotgun: 'PUMP', sniper: 'BOLT', revolver: 'SINGLE', launcher: 'SINGLE' };
  const shortName = (k) => WEAPONS[k].name.replace(' Rifle', '').replace('Pump ', '').replace('Magnum ', '').replace('Grenade ', 'Gren. ');
  const isSide = (k) => !!WEAPONS[k] && WEAPONS[k].cls === 'Sidearm', slotOf = (k) => S.slots.indexOf(k);
  // ---- API
  const api = {
    impact,
    S, targets: () => [], onKill: null, vm, models, WEAPONS, AMMO, AMMO_BY_PICKUP, ORDER, autoEquip: true, god: false, shake: 0,
    has: () => S.slots.some(Boolean),
    weight, capacity: () => S.cap,
    isSide, slotOf, SLOT_NAMES, FIRE_MODE,
    canTake(kind) {
      return !api.whyNot(kind);
    },
    /** is this pickup ammunition for a gun you are carrying? (it is drawn in from further off) */
    usesAmmo(kind) { const t = AMMO_BY_PICKUP[kind]; return !!t && Object.keys(WEAPONS).some((w) => WEAPONS[w].ammo === t && S.have[w]); },
    /** why an item cannot go in the bag: 'pouch' (that ammunition is at its limit), 'weight' (the bag is too heavy) or '' */
    whyNot(kind) {
      let w = ITEM_WT[kind] || GOODS_WT[kind] || 0; if (WEAPONS[kind]) w = S.have[kind] ? 0 : WEAPONS[kind].wt;
      if (AMMO_BY_PICKUP[kind]) { const t = AMMO_BY_PICKUP[kind]; if (S.ammo[t] >= AMMO[t].cap) return 'pouch'; return ''; }      // ammunition always goes in: for a gun you hold or one you have yet to find
      return weight() + w <= S.cap + 1e-6 ? '' : 'weight';
    },
    /** where a gun goes when it is picked up: a free body slot of its kind, otherwise the backpack */
    give(kind, quiet) {
      if (WEAPONS[kind]) {
        const w = WEAPONS[kind], had = S.have[kind], first = !api.has();
        S.ammo[w.ammo] = Math.min(AMMO[w.ammo].cap, S.ammo[w.ammo] + (had ? Math.ceil(w.mag * 0.8) : w.mag * (w.ammo === 'gren' ? 2 : 4)));
        let where = '';
        if (!had) {
          S.have[kind] = true;
          const want = isSide(kind) ? [2] : [0, 1], free = want.find((i) => !S.slots[i]);
          if (free != null) { S.slots[free] = kind; where = `slot ${free + 1}`; } else { S.stash.push(kind); where = 'the backpack'; }
          if (S.mag[kind] === 0 && S.ammo[w.ammo] > 0) { const n = Math.min(w.mag, S.ammo[w.ammo]); S.mag[kind] = n; S.ammo[w.ammo] -= n; }
        }
        if (api.autoEquip && (first || !S.cur) && slotOf(kind) >= 0) api.equip(kind, true);
        if (!quiet && had) toast(`${w.name}: spare ammunition +${Math.ceil(w.mag * 0.8)}`);
        else if (!quiet && where === 'the backpack') toast(`${w.name} stowed in the backpack: both ${isSide(kind) ? 'sidearm' : 'gun'} slots are taken. Open the bag (Tab) to swap.`, 4200, true);
        else if (!quiet) toast(`${w.name} in slot ${slotOf(kind) + 1}: press ${slotOf(kind) + 1} to draw it`, 3000, true);
      } else if (AMMO_BY_PICKUP[kind]) { const t = AMMO_BY_PICKUP[kind]; S.ammo[t] = Math.min(AMMO[t].cap, S.ammo[t] + AMMO[t].pick); }
      else if (kind === 'med') S.med++;
      else if (kind === 'bandage') S.bandage++;
      else if (kind === 'armor') { if (api.autoEquip && S.armor <= 0) { S.armor = 100; } else S.armorBag++; }
      else if (kind === 'relic') S.relics++;
      dirty = true; return true;
    },
    /** open-world loadout: guns in the slots, the rest in the backpack, full mags, supplies */
    giveAll() {
      S.slots = [null, null, null]; S.stash = [];
      const put = ['rifle', 'shotgun', 'pistol'];
      for (const k of ORDER) { S.have[k] = true; S.mag[k] = WEAPONS[k].mag; }
      put.forEach((k, i) => { S.slots[i] = k; });
      for (const k of ORDER) if (!put.includes(k)) S.stash.push(k);
      for (const a in AMMO) S.ammo[a] = Math.round(AMMO[a].cap * 0.8); S.med = 5; S.bandage = 6; S.armor = 100; S.armorBag = 1; S.cap = 9999; dirty = true;
      if (!S.cur) api.equip('rifle', true);
    },
    equip(kind, instant) {
      if (!S.have[kind] || S.cur === kind) return;
      if (slotOf(kind) < 0) { toast(`${WEAPONS[kind].name} is in the backpack: swap it into a slot in the bag (Tab)`, 3200, true); return; }
      api.cancelUse();
      S.cur = kind; switchT = instant ? 0.15 : 0.4; reloadT = 0; cycT = 0; aimWant = false; for (const k in models) models[k].visible = k === kind; dirty = true;
    },
    holster() { api.cancelUse(); S.cur = null; reloadT = 0; for (const k in models) models[k].visible = false; dirty = true; },
    cycle(dir) { const own = S.slots.filter(Boolean); if (!own.length) return; const i = own.indexOf(S.cur); api.equip(own[(i + dir + own.length + (i < 0 ? (dir > 0 ? 0 : 1) : 0)) % own.length]); },
    /** bag screen: put a gun into a body slot (from the backpack or from another slot; whatever was there swaps places). Returns false when the gun does not fit that slot. */
    setSlot(kind, i) {
      if (!S.have[kind] || i < 0 || i > 2) return false;
      if ((i === 2) !== isSide(kind)) { toast(i === 2 ? 'Only a pistol or a revolver fits in your pocket' : 'A sidearm goes in the pocket slot (3)', 2600, true); return false; }
      const from = slotOf(kind), other = S.slots[i]; if (from === i) return true;
      const held = S.cur;
      if (from >= 0) S.slots[from] = other; else { const si = S.stash.indexOf(kind); if (si >= 0) S.stash.splice(si, 1); if (other) S.stash.push(other); }
      S.slots[i] = kind;
      if (held && slotOf(held) < 0) { api.holster(); api.equip(kind, true); }         // the gun in your hands went to the backpack: take the new one
      else api.cancelUse();
      dirty = true; return true;
    },
    /** move a gun from a body slot into the backpack (the pocket sidearm cannot be stowed: it is always there) */
    stow(kind) {
      const i = slotOf(kind); if (i < 0) return false;
      if (i === 2) { toast('Your sidearm stays in your pocket. Swap it with another one instead.', 2800, true); return false; }
      if (S.cur === kind) api.holster(); S.slots[i] = null; S.stash.push(kind); dirty = true; return true;
    },
    reload() {
      const k = S.cur, w = k && WEAPONS[k]; if (!w || reloadT > 0 || S.mag[k] >= w.mag || S.ammo[w.ammo] <= 0 || S.using) return;
      reloadT = reloadMax = w.reload; aimWant = false; ejected = false;
      if (w.shell) audio.shellIn(); else if (k === 'revolver') audio.cylinder(); else audio.magOut();
    },
    /** channelled use of a supply (M medkit, B bandage, spare vest). Healing only happens if you stand still until the bar is full: moving, being hit, drawing a gun ... cancels it and the item is NOT used up. */
    useItem(kind, game) {
      if (S.using || game.dead) return false;
      if (game.player && (game.player.seated || (game.heli && game.heli.seated))) { toast('You cannot heal while driving', 2200, true); return false; }
      const hp = game.health;
      if (api.moving || (game.player && game.player.moveInput && game.player.moveInput())) { toast('Stand still to heal: moving cancels it', 2200, true); return false; }
      if (kind === 'armor') { if (S.armorBag <= 0) { toast('No spare body armour in the bag', 2200, true); return false; } if (S.armor >= 99) { toast('You are already wearing a full vest', 2200, true); return false; } S.using = { kind, t: 0, dur: 2.4, label: 'Putting on body armour' }; audio.armorOn(); }
      else if (kind === 'med') { if (S.med <= 0) { toast('No medkits', 2200, true); return false; } if (hp.hp >= hp.max - 0.5) { toast('Health is already full', 2200, true); return false; } S.using = { kind, t: 0, dur: MED_T, label: 'Using medkit' }; audio.inject(); }
      else if (kind === 'bandage') { if (S.bandage <= 0) { toast('No bandages', 2200, true); return false; } if (hp.hp >= hp.max - 0.5) { toast('Health is already full', 2200, true); return false; } S.using = { kind, t: 0, dur: BAND_T, label: 'Applying bandage' }; audio.bandage(); }
      else return false;
      reloadT = 0; trig = false; aimWant = false; dirty = true; return true;
    },
    cancelUse(why) { if (S.using) { const u = S.using; S.using = null; dirty = true; if (why) toast(why.replace('{x}', u.label), 3000, true); } },
    /** take something out of the bag so it can be dropped on the ground; returns the pickup kind or null */
    take(kind) {
      if (WEAPONS[kind]) {
        if (!S.have[kind]) return null; const w = WEAPONS[kind], i = slotOf(kind);
        if (i === 2) { toast('Your sidearm stays in your pocket. Swap it for another one to change it.', 2800, true); return null; }
        S.ammo[w.ammo] += S.mag[kind]; S.mag[kind] = 0; S.have[kind] = false;
        if (i >= 0) S.slots[i] = null; else { const si = S.stash.indexOf(kind); if (si >= 0) S.stash.splice(si, 1); }
        if (S.cur === kind) { S.cur = null; for (const k in models) models[k].visible = false; } dirty = true; return kind;
      }
      if (AMMO[kind]) { const a = AMMO[kind], n = Math.min(a.pick, S.ammo[kind]); if (n <= 0) return null; S.ammo[kind] -= n; dirty = true; return a.pk; }
      if (kind === 'med' && S.med > 0) { S.med--; dirty = true; return 'med'; }
      if (kind === 'bandage' && S.bandage > 0) { S.bandage--; dirty = true; return 'bandage'; }
      if (kind === 'armorBag' && S.armorBag > 0) { S.armorBag--; dirty = true; return 'armor'; }
      if (kind === 'armorWorn' && S.armor > 0) { S.armor = 0; dirty = true; return 'armor'; }
      return null;
    },
    /** absorb part of incoming damage with body armour; returns the damage that goes through */
    absorb(dmg) { if (S.armor <= 0) return dmg; const take = Math.min(S.armor, dmg * 0.65); S.armor -= take; dirty = true; return dmg - take; },
    /** everything the save file needs about the player's gear */
    markDirty() { dirty = true; },
    _hurt: (e, dmg, head) => hurt(e, dmg, e.x, e.z, head, 0, e.x, (e.y || 0) + 1, e.z, 0, 0),
    snapshot() { return { coins: S.coins, have: { ...S.have }, mag: { ...S.mag }, ammo: { ...S.ammo }, med: S.med, bandage: S.bandage, armor: S.armor, armorBag: S.armorBag, relics: S.relics, kills: S.kills, cap: S.cap, slots: S.slots.slice(), stash: S.stash.slice(), cur: S.cur, home: S.home ? JSON.parse(JSON.stringify(S.home)) : null }; },
    restore(o) {
      if (!o) return;
      if (o.home && S.home) Object.assign(S.home, o.home); if (api.onHome) api.onHome();
      for (const k of ORDER) { S.have[k] = !!(o.have && o.have[k]); S.mag[k] = Math.max(0, Math.min(WEAPONS[k].mag, (o.mag && o.mag[k]) | 0)); }
      for (const a in AMMO) S.ammo[a] = Math.max(0, Math.min(AMMO[a].cap, (o.ammo && o.ammo[a]) | 0));
      S.med = Math.max(0, o.med | 0); S.bandage = Math.max(0, o.bandage | 0); S.armor = Math.max(0, Math.min(100, +o.armor || 0)); S.armorBag = Math.max(0, o.armorBag | 0); S.relics = Math.max(0, o.relics | 0); S.kills = Math.max(0, o.kills | 0); S.coins = Math.max(0, o.coins | 0); if (o.cap) S.cap = o.cap > 5000 ? o.cap : Math.max(110, o.cap);
      S.slots = [0, 1, 2].map((i) => { const k = o.slots && o.slots[i]; return k && S.have[k] && ((i === 2) === isSide(k)) ? k : null; });
      S.stash = (o.stash || []).filter((k) => S.have[k] && !S.slots.includes(k));
      for (const k of ORDER) if (S.have[k] && !S.slots.includes(k) && !S.stash.includes(k)) S.stash.push(k);
      S.using = null; S.cur = null; for (const k in models) models[k].visible = false;
      if (o.cur && S.slots.includes(o.cur)) api.equip(o.cur, true);
      dirty = true;
    },
    reset() { firing = false; },
    onDeath() { api.cancelUse(); },
    setTrigger(v) { trig = v; },
    setAim(v) { aimWant = v; },
    key(code, game) {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(code);
      if (i >= 0) { const k = S.slots[i]; if (!k) toast(i === 2 ? 'No sidearm in your pocket' : `Nothing in slot ${i + 1}: open the bag (Tab) to arrange your guns`, 2400, true); else if (S.cur === k) api.holster(); else api.equip(k); }
      else if (code === 'Digit0') api.holster();
      else if (code === 'KeyR') api.reload();
      else if (code === 'KeyM') api.useItem('med', game);
      else if (code === 'KeyB') api.useItem('bandage', game);
    },
    fire() {
      const kind = S.cur, w = WEAPONS[kind]; if (!w || fireT > 0 || switchT > 0 || S.using) return;
      if (reloadT > 0) { if (w.shell && S.mag[kind] > 0) { reloadT = 0; ejected = true; } else return; }
      if (S.mag[kind] <= 0) { if (S.ammo[w.ammo] > 0) api.reload(); else { audio.dryFire(); fireT = 0.3; toast('Out of ammo'); } return; }
      { const pp = models[kind].userData.parts; if (pp.cyl) pp.cyl.userData.tgt = (pp.cyl.userData.tgt || 0) + Math.PI / 3; if (pp.drum) pp.drum.userData.tgt = (pp.drum.userData.tgt || 0) + Math.PI / 3; }
      S.mag[kind]--; fireT = w.rate; cycT = cycMax = w.rate; ejected = false; kick = 1; flashT = w.shell || kind === 'launcher' ? 0.08 : 0.05; dirty = true; audio.gun(kind); if (api.onShot) api.onShot(kind, w); if (S.mag[kind] <= 0 && S.ammo[w.ammo] > 0) setTimeout(() => { if (S.cur === kind && S.mag[kind] <= 0) api.reload(); }, 320);
      camera.updateMatrixWorld(); const o = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), fwd = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
      const sp0 = w.spread * (1 + clamp(api.moveSpeed / 6, 0, 1) * 1.6) * (1 - (1 - (w.ads == null ? 0.5 : w.ads)) * aimK * (kind === 'sniper' ? 0 : 1));
      const sniperAim = kind === 'sniper' ? lerp(1, 0.04, aimK) : 1, sp = sp0 * sniperAim;
      player.pitch = clamp(player.pitch + w.kick * (0.8 + rng() * 0.4) * (1 - 0.35 * aimK), -1.5, 1.5); player.yaw += (rng() - 0.5) * w.kick * 0.5;
      holder.updateMatrixWorld(); const mz = models[kind].userData.muzzle, mp = camera.localToWorld(holder.localToWorld(mz.clone()));
      const ang = (n) => { const d = fwd.clone(); d.x += (rng() - 0.5) * sp * 2 * n; d.y += (rng() - 0.5) * sp * 2 * n; d.z += (rng() - 0.5) * sp * 2 * n; return d.normalize(); };
      // muzzle smoke
      smoke.emit(mp.x, mp.y, mp.z, fwd.x * 1.5, fwd.y * 1.5 + 0.5, fwd.z * 1.5, 0.08, 0.5, 0.75, 0.75, 0.75, 0.9, 0.35, -0.2, 2);
      if (kind === 'launcher') {
        const g = grenades.find((q) => !q.on) || grenades[0], d = ang(1); g.on = true; g.t = 0; g.p.copy(mp).addScaledVector(fwd, 0.4); g.v.copy(d).multiplyScalar(w.speed).addScaledVector(player.vel, 0.6); g.w.set(3, 1, 2); g.m.visible = true; g.m.position.copy(g.p); g.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d);
        return;
      }
      if (kind === 'sniper') {
        const b = bullets.find((q) => !q.on) || bullets[0], d = ang(1); b.on = true; b.p.copy(o); b.v.copy(d).multiplyScalar(w.speed); b.o.copy(o); b.life = 3.2; b.dist = 0; b.line.visible = false;
        smoke.emit(mp.x, mp.y, mp.z, fwd.x * 2, 0.8, fwd.z * 2, 0.12, 1.4, 0.8, 0.8, 0.8, 1.6, 0.35, -0.3, 1.2);
        return;
      }
      const n = w.pellets || 1;
      for (let p = 0; p < n; p++) {
        const d = ang(w.pellets ? 0.8 + rng() * 0.8 : 1), r = trace(o.x, o.y, o.z, d.x, d.y, d.z, w.range, 1.5);
        const ix = o.x + d.x * r.t, iy = o.y + d.y * r.t, iz = o.z + d.z * r.t;
        tracer(mp, { x: ix, y: iy, z: iz }, w.pellets ? 0.05 : 0.07);
        if (r.e) {
          const fall = w.pellets ? 1 - 0.75 * clamp((r.t - 4) / (w.range - 4), 0, 1) : 1 - 0.35 * clamp(r.t / w.range, 0, 1), dmg = w.dmg * (r.head ? w.head : 1) * fall;
          hurt(r.e, dmg, o.x, o.z, r.head, w.kb / n * (w.pellets ? 1 : 1), ix, iy, iz, d.x / (Math.hypot(d.x, d.z) || 1), d.z / (Math.hypot(d.x, d.z) || 1));
        } else if (r.ground) impact(ix, iy, iz, w.pellets ? 0.6 : 1);
      }
      if (!w.shell && !w.bolt && kind !== 'revolver') ejectCasing(kind, false);
    },
    moveSpeed: 0, active: false, moving: false, icon: null,
    update(dt, t, st) {
      const { active, speed, game } = st; api.moveSpeed = speed; api.active = active; api.moving = !!st.moving; gameRef = game;
      fireT = Math.max(0, fireT - dt); switchT = Math.max(0, switchT - dt); hitT = Math.max(0, hitT - dt); cycT = Math.max(0, cycT - dt);
      const kind0 = S.cur, w0 = kind0 && WEAPONS[kind0];
      // ---- channelled item use
      if (S.using) {
        const u = S.using; if (!active || game.dead) { S.using = null; dirty = true; }
        else if (st.moving) { S.using = null; dirty = true; toast(`${u.label} interrupted: you moved. Use it again to start over.`, 3200, true); audio.cancel && audio.cancel(); }
        else {
          u.t += dt; if (u.t >= u.dur) {
            if (u.kind === 'med') { game.heal(70); toast('Medkit used  +70 health'); S.med--; } else if (u.kind === 'bandage') { game.heal(25); toast('Bandage used  +25 health'); S.bandage--; } else if (u.kind === 'armor') { S.armorBag--; S.armor = 100; toast('Body armour on'); }
            S.using = null; dirty = true;
          }
        }
      }
      // ---- reload progress (shotguns load one shell per cycle)
      if (reloadT > 0) {
        reloadT -= dt;
        if (w0 && w0.shell) { const p = 1 - reloadT / reloadMax; if (p > 0.55 && !ejected) { ejected = true; S.mag[kind0]++; S.ammo[w0.ammo]--; dirty = true; audio.shellIn(); } if (reloadT <= 0) { if (S.mag[kind0] < w0.mag && S.ammo[w0.ammo] > 0) { reloadT = reloadMax; ejected = false; } else audio.pump(); } }
        else if (w0) {
          const p = 1 - reloadT / reloadMax;
          if (kind0 === 'revolver' && !ejected && p > 0.3) { ejected = true; const n = Math.max(0, S.mag.revolver); for (let i = 0; i < Math.min(6, w0.mag); i++) ejectCasing('revolver', false); S.ammo.m357 += n; S.mag.revolver = 0; audio.casing(1); dirty = true; }
          if (kind0 === 'revolver' && p > 0.62 && !ejected2) { ejected2 = true; audio.shellIn(); }
          if (kind0 !== 'revolver' && p > 0.55 && !ejected2) { ejected2 = true; audio.magIn(); }
          if (reloadT <= 0) { const k = kind0, n = Math.min(w0.mag - S.mag[k], S.ammo[w0.ammo]); S.mag[k] += n; S.ammo[w0.ammo] -= n; dirty = true; ejected2 = false; if (w0.bolt || kind0 === 'rifle' || kind0 === 'smg') audio.bolt(); }
        }
      }
      if (reloadT <= 0) ejected2 = false;
      // bolt / pump cycle sounds and casings
      if (cycMax > 0 && w0 && (w0.bolt || w0.shell) && cycT > 0) { const p = 1 - cycT / cycMax; if (p > 0.32 && !cycSnd) { cycSnd = true; if (w0.bolt) audio.bolt(); else audio.pump(); ejectCasing(kind0, !!w0.shell); } } if (cycT <= 0) cycSnd = false;
      const sprinting = speed > 6.4 && !aimWant;
      if (active && S.cur && trig && (w0.auto || !firing)) { const m0 = S.mag[S.cur], f0 = fireT; api.fire(); if (S.mag[S.cur] !== m0 || fireT !== f0) firing = true; } if (!trig) firing = false;   // a semi-auto click is only used up once it actually fires (not during the draw or the recovery)
      // ---- aiming
      const aiming = active && !!S.cur && aimWant && reloadT <= 0 && !S.using && switchT < 0.2 && !sprinting;
      aimK += ((aiming ? 1 : 0) - aimK) * (1 - Math.exp(-dt * (w0 && w0.scope ? 9 : 12))); api.aimK = aimK;
      sprintK += ((sprinting && active && S.cur ? 1 : 0) - sprintK) * (1 - Math.exp(-dt * 8));
      const scoped = !!(w0 && w0.scope) && aimK > 0.82;
      if (scoped !== scopeOn) { scopeOn = scoped; $('scope').classList.toggle('on', scoped); if (scoped) audio.scopeIn(); }
      player.zoomFov = active && S.cur && aimK > 0.05 ? (w0.scope ? w0.scope : player.baseFov * 0.8) : 0; if (player.zoomFov && aimK < 0.5) player.zoomFov = lerp(player.baseFov, player.zoomFov, Math.min(1, aimK * 2));
      // ---- viewmodel pose
      const show = active && !!S.cur && !scoped; holder.visible = show; api.visible = (active && !!S.cur) || (boomT > 0);
      if (shoveT > 0 || api._pose != null) { shoveT -= dt; const u = 1 - Math.max(0, shoveT) / 0.6, k = u < 0.28 ? u / 0.28 : 1 - (u - 0.28) / 0.72, e = api._pose != null ? api._pose : k * k * (3 - 2 * k);      // out fast, back slower (api._pose holds a pose for testing)
        api.visible = true; holder.visible = false;
        if (body) { body.visible = true; hands.visible = false; poseArms(e); body.position.set(0, -1.6, 0.16 - 0.1 * e); }
        else hands.visible = true;
        for (const arm of hands.children) { const sd = arm.userData.sd; arm.position.set(sd * (0.2 - 0.05 * e), -0.3 + 0.17 * e, -0.2 - 0.36 * e); arm.rotation.set(-0.35 + 0.5 * e, sd * -0.12 * e, sd * 0.15); }
      } else if (warmArms > 0 && body) { warmArms--; body.visible = true; body.position.set(0, -1.6, 3); api.visible = true; }      // (behind the camera: only so the graphics card prepares it)
      else { if (hands.visible) hands.visible = false; if (body && body.visible) body.visible = false; }      // (the gun's own hands hold it; the full arms only come up for the shove)
      if (!envDone && api.renderer) { try { pmrem = new THREE.PMREMGenerator(api.renderer); vm.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture; vm.environmentIntensity = 0.55; } catch (e) { /* no env: still lit */ } envDone = true; }
      if (active && S.cur) {
        const w = S.cur, m = models[w], U = m.userData, P = U.parts, cfg = WEAPONS[w], wk = Math.hypot(0, speed);
        bob += dt * (3 + wk * 0.9); kick = Math.max(0, kick - dt * (cfg.kick > 0.05 ? 5.5 : 9)); flashT = Math.max(0, flashT - dt);
        const sw = ease(1 - clamp(switchT / 0.4, 0, 1)), rlp = reloadT > 0 ? 1 - reloadT / reloadMax : 0, amp = clamp(speed / 6, 0, 1) * 0.012 * (1 - aimK * 0.85);
        // reload: lower-left dip. Per gun the moving parts do the work.
        let dip = 0, tilt = 0, roll = 0;
        if (reloadT > 0) { if (cfg.shell) { const q = Math.sin(clamp(rlp / 0.7, 0, 1) * Math.PI); dip = q * 0.07; tilt = q * 0.5; roll = q * -0.4; } else { const q = Math.sin(rlp * Math.PI); dip = q * 0.1; tilt = q * 0.55; roll = q * -0.55; } }
        const hip = U.hip, ads = U.ads;
        const px = lerp(hip[0], ads[0], aimK) + Math.sin(bob) * amp * 0.6 + sprintK * -0.07 - dip * 0.2, py = lerp(hip[1], ads[1], aimK) + Math.abs(Math.cos(bob)) * amp - (1 - sw) * 0.45 - dip - sprintK * 0.07, pz = lerp(hip[2], ads[2], aimK) + kick * (cfg.kick > 0.05 ? 0.1 : 0.06) * (1 - aimK * 0.4);
        holder.position.set(px, py, pz);
        holder.rotation.set(kick * (cfg.kick > 0.05 ? 0.22 : 0.1) + tilt * 0.9 + sprintK * 0.5, -0.045 * (1 - aimK) + Math.sin(bob * 0.5) * amp * 0.5 + sprintK * 0.5, roll + (1 - sw) * 0.5 + sprintK * 0.22);
        holder.scale.setScalar(U.sc); m.visible = true;
        // ---- per-gun animation of the moving parts
        const fireP = cycMax > 0 ? 1 - cycT / cycMax : 1;     // 0 just fired .. 1 settled
        const recoilBack = Math.max(0, 1 - fireP * 4);        // quick snap back
        if (w === 'pistol') {
          slideBack = S.mag.pistol <= 0 && reloadT <= 0 ? 0.034 : recoilBack * 0.034; let r = 0;
          if (reloadT > 0) { r = seg(rlp, 0.8, 0.9) * (1 - seg(rlp, 0.9, 1)); slideBack = Math.max(slideBack, r * 0.034); }
          P.slide.position.z = -0.045 + slideBack; mag(P.mag, rlp, reloadT > 0, 0.14);
        } else if (w === 'smg' || w === 'rifle') {
          if (P.bolt) P.bolt.position.z = (w === 'smg' ? 0.02 : 0.0) + (recoilBack * 0.5 + (reloadT > 0 ? seg(rlp, 0.78, 0.88) * (1 - seg(rlp, 0.88, 1)) : 0)) * 0.035; mag(P.mag, rlp, reloadT > 0, 0.18);
        } else if (w === 'shotgun') {
          const pumpP = cycMax > 0 ? seg(fireP, 0.28, 0.5) * (1 - seg(fireP, 0.5, 0.74)) : 0;
          P.pump.position.z = -0.28 + pumpP * 0.13; P.shell.visible = reloadT > 0 && rlp > 0.1 && rlp < 0.55; P.shell.position.set(0, -0.03 - (0.55 - rlp) * 0.1, 0.06);
        } else if (w === 'sniper') {
          const bp = cycMax > 0 && cycT > 0 && fireP > 0.25 ? seg(fireP, 0.25, 0.4) * (1 - seg(fireP, 0.62, 0.8)) : 0, up = cycMax > 0 ? seg(fireP, 0.22, 0.3) * (1 - seg(fireP, 0.8, 0.9)) : 0;
          P.bolt.position.z = 0.08 + bp * 0.07; P.bolt.rotation.z = -up * 1.3; mag(P.mag, rlp, reloadT > 0, 0.1);
        } else if (w === 'revolver') {
          const open = reloadT > 0 ? seg(rlp, 0.1, 0.25) * (1 - seg(rlp, 0.78, 0.95)) : 0, c = P.cyl.userData; c.a = (c.a || 0) + ((c.tgt || 0) - (c.a || 0)) * Math.min(1, dt * 18);
          P.cyl.position.x = -open * 0.07; P.cyl.rotation.z = c.a + open * 0.15 + (reloadT > 0 ? rlp * 7 : 0);
          P.hammer.rotation.x = -0.65 * (cycMax > 0 ? seg(fireP, 0.3, 0.7) : 1);
        } else if (w === 'launcher') {
          const d = P.drum.userData; d.a = (d.a || 0) + ((d.tgt || 0) - (d.a || 0)) * Math.min(1, dt * 14); P.drum.rotation.z = d.a + (reloadT > 0 ? Math.sin(rlp * Math.PI) * 2.2 : 0);
        }
        // left hand follows the magazine during reloads
        if (U.lhand && w !== 'shotgun') { const l = U.lhand, b = U.lhandBase; if (reloadT > 0 && w !== 'revolver') { const q = Math.sin(clamp(rlp, 0, 1) * Math.PI); l.position.set(b.x - q * 0.02, b.y - q * 0.16, b.z + q * 0.3); } else l.position.copy(b); }
        flash.visible = flashT > 0 && !scoped; if (flashT > 0) { flash.position.copy(U.muzzle); flash.rotation.z = rng() * 6; flash.scale.setScalar((0.6 + rng() * 0.6) * (cfg.shell || w === 'launcher' || w === 'sniper' ? 1.5 : w === 'smg' ? 0.8 : 1)); }
        lightSrc.intensity = flashT > 0 ? 26 : 0;
      } else lightSrc.intensity = 0;
      // ---- effects
      smoke.update(dt); fire.update(dt); updateCasings(dt); stepBullets(dt); stepGrenades(dt);
      if (boomT > 0) {
        boomT -= dt; const p = 1 - Math.max(0, boomT) / boomMax; ringM.scale.setScalar(1 + p * boomR * 1.2); ringM.material.opacity = (1 - p) * 0.7; coreM.scale.setScalar(1.6 + p * boomR * 0.36); coreM.material.opacity = Math.max(0, 1 - p * 2.2) * 0.9; expL.intensity = Math.max(0, 40 * (1 - p * 1.6));
        if (boomT <= 0) { ringM.visible = coreM.visible = false; expL.intensity = 0; }
      }
      for (const sc of scorch) if (sc.visible) { sc.userData.t -= dt; sc.material.opacity = clamp(sc.userData.t / 6, 0, 1) * 0.55; if (sc.userData.t <= 0) sc.visible = false; }
      for (const T of tr) if (T.visible) { T.userData.t -= dt; T.material.opacity = Math.max(0, T.userData.t / T.userData.life) * 0.8; if (T.userData.t <= 0) T.visible = false; }
      shake = Math.max(0, shake - dt * 1.4); api.shake = shake;
      // ---- crosshair + HUD
      const xh = $('xh'); xh.classList.toggle('on', active && !!S.cur && !scoped && aimK < 0.9); xh.classList.toggle('hit', hitT > 0 || killT > 0); killT = Math.max(0, killT - dt);
      const ub = $('useBar'); if (S.using) { ub.classList.add('on'); $('useFill').style.width = (S.using.t / S.using.dur * 100).toFixed(0) + '%'; $('useTxt').textContent = S.using.label; } else ub.classList.remove('on');
      if (dirty) {
        dirty = false;
        const k = S.cur, wc = $('wpn'); wc.classList.toggle('hidden', !k);
        if (k) { const w = WEAPONS[k]; $('wName').textContent = w.name; $('wMode').textContent = FIRE_MODE[k] || ''; $('wAmmo').innerHTML = `${S.mag[k]}<small>${S.ammo[w.ammo]}</small>`; $('wAmmo').classList.toggle('low', S.mag[k] <= Math.max(1, Math.floor(w.mag * 0.2))); }
        $('slots').innerHTML = [0, 1, 2].map((i) => {
          const q = S.slots[i], ic = q && api.icon ? api.icon(q) : '';
          return `<i class="${q ? 'have' : ''}${q && S.cur === q ? ' cur' : ''}"><b>${i + 1}</b>${ic ? `<img alt="" src="${ic}">` : ''}<span>${q ? shortName(q) : i === 2 ? 'Sidearm' : 'Empty'}</span></i>`;
        }).join('');
        $('nM').textContent = S.med; $('nB').textContent = S.bandage; $('supM').classList.toggle('none', S.med <= 0); $('supB').classList.toggle('none', S.bandage <= 0);
        const parts = []; if (S.armorBag) parts.push(`Vest <b>${S.armorBag}</b>`); if (S.relicsTotal) parts.push(`Relics <b>${S.relics}/${S.relicsTotal}</b>`);
        $('inv').innerHTML = parts.map((p) => `<span>${p}</span>`).join('');
        $('armor').classList.toggle('show', S.armor > 0); $('armorBar').style.width = S.armor + '%'; $('armorNum').textContent = Math.ceil(S.armor);
        $('kN').textContent = S.kills;
      }
      $('supM').classList.toggle('use', !!S.using && S.using.kind === 'med'); $('supB').classList.toggle('use', !!S.using && S.using.kind === 'bandage');
      $('hb').classList.toggle('veh', !!st.vehicleHud);
    },
    /** draw the viewmodel on top of the world (own depth range) */
    render(renderer) {
      api.renderer = renderer; if (!api.visible || api.hideView) return;
      vcam.fov = camera.fov; vcam.aspect = camera.aspect; vcam.near = 0.02; vcam.far = 10; vcam.updateProjectionMatrix();
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(vm, vcam); renderer.autoClear = ac;
    },
    touch() { dirty = true; },
    blast: explode,
  };
  let ejected2 = false, cycSnd = false;
  // ---- the shove: both forearms thrown out, palms open, from under the camera
  const hands = new THREE.Group(); hands.visible = false; vm.add(hands); let shoveT = 0;
  { const skin = new THREE.MeshStandardMaterial({ color: 0xc8956e, roughness: 0.75 }), sleeve = new THREE.MeshStandardMaterial({ color: 0x4a5a6c, roughness: 0.9 });
    for (const sd of [-1, 1]) { const arm = new THREE.Group();
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.3, 4, 10), sleeve); fore.rotation.x = Math.PI / 2; fore.position.z = 0.2;
      const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.06, 4, 10), skin); wrist.rotation.x = Math.PI / 2; wrist.position.z = -0.01;
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.03), skin); palm.position.set(0, 0.03, -0.075);
      arm.add(fore, wrist, palm);
      for (let f = 0; f < 4; f++) { const fg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.055, 3, 6), skin); fg.position.set((f - 1.5) * 0.022, 0.115, -0.08); fg.rotation.x = -0.12; arm.add(fg); }
      const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 3, 6), skin); th.position.set(-sd * 0.055, 0.05, -0.07); th.rotation.z = sd * 0.9; arm.add(th);
      arm.userData.sd = sd; hands.add(arm); } }
  api.shove = () => { shoveT = 0.6; };
  api.blast = (x, y, z, R = 9, dmg = 120) => explode(x, y, z, R, dmg);      // a scripted explosion (the story's fuel drums)
  // The real arms: the survivor's own body model stands under the camera, and the shove raises his arms into view (skin, sleeves, fingers).
  let body = null, BB = null, base = null, warmArms = 0;
  loadPeople(['male_adult_01']).then(() => {
    const g = person('male_adult_01', { pose: 'stand', soldier: 'a' }); if (!g) return; BB = g.userData.B; if (!BB.LeftArm || !BB.RightArm) return;
    if (BB.Head) BB.Head.scale.setScalar(0.001);                                   // no head in front of the lens
    g.rotation.y = Math.PI; g.position.set(0, -1.6, 0.16); g.visible = false; vm.add(g); g.updateMatrixWorld(true);
    base = {}; for (const k of ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'Spine2']) if (BB[k]) base[k] = BB[k].quaternion.clone();
    g.traverse((n) => { if (/Finger/.test(n.name)) fingers.push({ n, q: n.quaternion.clone(), thumb: /Finger0/.test(n.name), left: /_L_/.test(n.name) }); });
    body = g; warmArms = 3;
  });
  const fingers = [], _fq = new THREE.Quaternion(), _fa = new THREE.Vector3();
  function curl(c) { const h = (typeof window !== 'undefined' && window.__hold) || HOLD, ax = h.fax || 'z'; _fa.set(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0); for (const f of fingers) { f.n.quaternion.copy(f.q); if (c) f.n.quaternion.multiply(_fq.setFromAxisAngle(_fa, (f.thumb ? 0.35 : 1) * c * (h.fs || -1))); } }
  // both hands on the weapon. Each arm is solved to its grip point (shoulder–elbow–wrist, two-bone IK), so the hand is ON the gun
  // wherever that gun sits in view: right hand at the pistol grip, left under the fore-end (or cupping the right on a handgun).
  const ik_S = new THREE.Vector3(), ik_E = new THREE.Vector3(), ik_W = new THREE.Vector3(), ik_T = new THREE.Vector3(), ik_d = new THREE.Vector3(), ik_pl = new THREE.Vector3(), ik_e2 = new THREE.Vector3(), ik_v1 = new THREE.Vector3(), ik_v2 = new THREE.Vector3(), ik_q = new THREE.Quaternion(), ik_pq2 = new THREE.Quaternion(), ik_bx = new THREE.Box3();
  function aimBone(bone, from, to) {            // turn `bone` (world space) so the direction `from` becomes `to`
    ik_q.setFromUnitVectors(ik_v1.copy(from).normalize(), ik_v2.copy(to).normalize()); bone.parent.updateWorldMatrix(true, false); bone.parent.getWorldQuaternion(ik_pq2);
    bone.quaternion.premultiply(ik_pq2).premultiply(ik_q).premultiply(ik_pq2.invert()); bone.updateMatrixWorld(true);
  }
  function reach(S, target, pole) {
    const up = BB[S + 'Arm'], fo = BB[S + 'ForeArm'], ha = BB[S + 'Hand']; up.updateWorldMatrix(true, true);
    up.getWorldPosition(ik_S); fo.getWorldPosition(ik_E); ha.getWorldPosition(ik_W);
    const a = ik_S.distanceTo(ik_E), b = ik_E.distanceTo(ik_W); ik_d.copy(target).sub(ik_S); const d = Math.min(a + b - 0.004, Math.max(0.05, ik_d.length())); ik_d.normalize();
    const ca = (a * a + d * d - b * b) / (2 * a * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    ik_pl.copy(pole).addScaledVector(ik_d, -pole.dot(ik_d)).normalize();                         // elbow bends toward the pole, square to the reach
    ik_e2.copy(ik_S).addScaledVector(ik_d, a * ca).addScaledVector(ik_pl, a * sa);
    aimBone(up, ik_v1.copy(ik_E).sub(ik_S), ik_v2.copy(ik_e2).sub(ik_S)); fo.getWorldPosition(ik_E); ha.getWorldPosition(ik_W);
    ik_T.copy(ik_S).addScaledVector(ik_d, d); aimBone(fo, ik_v1.copy(ik_W).sub(ik_E), ik_v2.copy(ik_T).sub(ik_E));
  }
  const HOLD = { fc: 1.0, by: -1.58, bz: 0.24, rroll: 1.2, lroll: -0.5, lpit: 0.0 }; let gripKey = null; const GR = new THREE.Vector3(), GL = new THREE.Vector3(); let small = false;
  function poseHold() {
    const h = (typeof window !== 'undefined' && window.__hold) || HOLD; for (const k in base) BB[k].quaternion.copy(base[k]);
    body.position.set(0.02, h.by, h.bz); body.updateMatrixWorld(true);
    // where the hands go: the gun models carry their own grip points (their old gloved hands, now hidden): the real hands take those places
    let gm = null; holder.traverse((c) => { if (!gm && c.userData && c.userData.rhand && c.visible) gm = c; }); if (!gm) { body.visible = false; return; }
    const rh = gm.userData.rhand, lh = gm.userData.lhand; rh.visible = false; if (lh) lh.visible = false; holder.updateMatrixWorld(true);
    rh.getWorldPosition(GR); GR.z += 0.075; GR.y -= 0.012; if (lh) { lh.getWorldPosition(GL); GL.z += 0.07; GL.y -= 0.02; small = false; } else { GL.copy(GR); GL.x -= 0.05; GL.y -= 0.015; small = true; }
    if (h.gr) GR.add(ik_v1.fromArray(h.gr)); if (h.gl) GL.add(ik_v1.fromArray(h.gl));
    reach('Right', GR, ik_v2.set(0.75, -0.65, 0.2)); reach('Left', GL, ik_v2.set(-0.7, -0.7, 0.1));
    // wrists: right hand rolled thumb-up around its forearm, palm in toward the grip; left palm up under the fore-end
    BB.RightForeArm.getWorldPosition(ik_E); BB.RightHand.getWorldPosition(ik_W); ik_d.copy(ik_W).sub(ik_E).normalize(); turn(BB.RightHand, ik_d.x, ik_d.y, ik_d.z, h.rroll);
    BB.LeftForeArm.getWorldPosition(ik_E); BB.LeftHand.getWorldPosition(ik_W); ik_d.copy(ik_W).sub(ik_E).normalize(); turn(BB.LeftHand, ik_d.x, ik_d.y, ik_d.z, small ? -1.2 : h.lroll); turn(BB.LeftHand, 1, 0, 0, h.lpit);
    curl(h.fc);
  }
  function poseArms(e) {
    for (const k in base) BB[k].quaternion.copy(base[k]); curl(0);
    turn(BB.Spine2, 1, 0, 0, 0.18 * e);                                           // lean into it
    for (const [S, sd] of [['Left', -1], ['Right', 1]]) {
      turn(BB[S + 'Arm'], 1, 0, 0, 1.32 * e); turn(BB[S + 'Arm'], 0, 1, 0, sd * 0.2 * e);            // upper arm up and forward, a little inward
      turn(BB[S + 'ForeArm'], 1, 0, 0, 0.5 * (1 - e) * e * 2);                                         // elbow bent on the way, straight at full reach
      turn(BB[S + 'Hand'], 1, 0, 0, 0.95 * e); turn(BB[S + 'Hand'], 0, 1, 0, -sd * 1.25 * e);                                                         // wrist back: palm to the front, fingers up
    }
  }
  /** pistol/rifle-style magazine swap: the old one drops out and a fresh one slides up from below */
  function mag(g, rlp, on, drop) {
    if (!g) return; if (!on) { g.position.y = g.userData.y0 == null ? (g.userData.y0 = g.position.y) : g.userData.y0; g.visible = true; return; }
    if (g.userData.y0 == null) g.userData.y0 = g.position.y;
    const out = seg(rlp, 0.12, 0.3), inn = seg(rlp, 0.52, 0.72); g.visible = !(rlp > 0.3 && rlp < 0.5);
    g.position.y = g.userData.y0 - drop * (rlp < 0.5 ? out : 1 - inn);
  }
  return api;
}
