// Drivable vehicles: an off-road jeep, a dirt bike and a monster truck on a real rigid-body simulation.
// Each vehicle is a free body (position, orientation, linear + angular velocity) with ray-cast spring/damper suspension,
// tyre friction (friction circle, slip-angle lateral force), anti-roll bars, body/ground contact, collisions with trees,
// buildings and animals, an air-control system for stunts and a stunt scorer. The bike is balanced by a lean controller.
import * as THREE from 'three';
import { world, groundH, waterSurface, HALF, CELL, W, MAIN, DINO } from './world.js';
import { clamp } from './noise.js';
import { VEHICLE_MODELS, VEHICLE_GUIDE } from './custom/vehicles.js';
import { STATUS as CUSTOM_STATUS, setStatus, pickFile, loadConfigured, fitModel, findWheels, kit } from './custom/runtime.js';
import { FX } from './fx.js';
import { buildJeep, buildBike, buildTruck, JEEP, BIKE, TRUCK, RIDER, poseRider, makeRig, makeVehicleMaterial } from './vehicle_models.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, G = 9.81, TAU = Math.PI * 2;
const $ = (id) => (typeof document !== 'undefined' ? document.getElementById(id) : null);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const sgn = (x) => (x < 0 ? -1 : 1);

// ------------------------------------------------------------------ terrain / surface queries
let SM = { floorHeight: () => -1e9, collide() { } }, GRID = { resolve: () => 0, nx: 0, nz: 0 };
let baseH = groundH; export const _setGround = (f) => { baseH = f || groundH; };
const surfH = (x, z, y) => { const g = baseH(x, z), f = SM.floorHeight(x, z, y); return f > g ? f : g; };
// height with the tiny bumps filtered out (a 33-inch tyre rolls over 15 cm ripples, it does not follow them)
const surfS = (x, z, y) => { const g = 0.4 * baseH(x, z) + 0.15 * (baseH(x + 0.5, z) + baseH(x - 0.5, z) + baseH(x, z + 0.5) + baseH(x, z - 0.5)), f = SM.floorHeight(x, z, y); return f > g ? f : g; };
function surfN(x, z, y, out, s = 0.8) {
  const hl = surfH(x - s, z, y), hr = surfH(x + s, z, y), hd = surfH(x, z - s, y), hu = surfH(x, z + s, y);
  const nx = hl - hr, ny = 2 * s, nz = hd - hu, l = Math.hypot(nx, ny, nz); out.set(nx / l, ny / l, nz / l); return out;
}
const SURF = { mu: 0.85, rr: 0.03, dirt: 0 };
function surfInfo(x, z, g, wet) {
  const i = clamp(Math.round((x + HALF) / CELL), 0, W - 1), j = clamp(Math.round((z + HALF) / CELL), 0, W - 1), o = (j * W + i) * 4, B = world.ctrl[o + 2];
  if (B > 110) { SURF.mu = 0.95; SURF.rr = 0.022; SURF.dirt = 1; } else if (g < 2.3) { SURF.mu = 0.74; SURF.rr = 0.07; SURF.dirt = 2; } else if (g > 118) { SURF.mu = 1.05; SURF.rr = 0.03; SURF.dirt = 0; } else { SURF.mu = 0.86; SURF.rr = 0.04; SURF.dirt = 3; }
  SURF.mu *= 1 - 0.24 * wet; return SURF;
}
const waterDepth = (x, z, g) => { const w = waterSurface(x, z); return w > -1e8 ? Math.max(0, w - g) : 0; };

// temp vectors
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _f = new V3(), _g = new V3(), _h = new V3();
const _vu = new V3(), _m = new M4(), _q = new Q4(), _q2 = new Q4(), AXY = new V3(0, 1, 0), _i = new V3(), _j = new V3(), _k = new V3(), _P = new V3(), _Q = new V3();
// Robust suspension ray: marches along the axis from the anchor A (direction -ru) and bisects the first crossing of the terrain.
// Unlike a fixed-point iteration it stays stable when the ray is almost parallel to a very steep slope.
const _ray = { t: 0, px: 0, pz: 0, gh: 0 };
function castRay(A, ru, maxT, hint, o) {
  const fx = (t) => (A.y - ru.y * t) - surfH(A.x - ru.x * t, A.z - ru.z * t, hint);
  let t0 = 0, f0 = fx(0), t1 = 0, f1 = f0, hit = false;
  if (f0 <= 0) { o.t = 0; o.px = A.x; o.pz = A.z; o.gh = surfH(A.x, A.z, hint); return true; }
  const N = 8, dt = maxT / N;
  for (let i = 1; i <= N; i++) { t1 = dt * i; f1 = fx(t1); if (f1 <= 0) { hit = true; break; } t0 = t1; f0 = f1; }
  if (!hit) { o.t = maxT + 1; o.px = A.x - ru.x * maxT; o.pz = A.z - ru.z * maxT; o.gh = 0; return false; }
  for (let k = 0; k < 5; k++) { const tm = 0.5 * (t0 + t1), fm = fx(tm); if (fm > 0) { t0 = tm; f0 = fm; } else { t1 = tm; f1 = fm; } }
  const t = t0 + (t1 - t0) * f0 / (f0 - f1 + 1e-9);
  o.t = t; o.px = A.x - ru.x * t; o.pz = A.z - ru.z * t; o.gh = surfH(o.px, o.pz, hint); return true;
}
// per-vehicle tuning. fPeak: engine force at standstill (N); vmax/vrev: top speeds (m/s); grip: tyre grip multiplier
const TUNE = {
  jeep: { aLat: 1.05, slipD: 0.7, slipK: 10, holdG: 8, handMu: 0.74, eb: 2.6, stick: 6.5, kS: 5, drift: 0.62, cl: { tilt: 0.7, pull: 0.5, from: 0.25, max: 1.0, bite: 0.8, bf: 0.3, slow: 0.8 }, fPeak: 9400, vmax: 33, vrev: 9, drag: 0.46, brakeMax: 4600, arb: 0.9, lift: 0.45, liftY: 0.55, lat: 1.15, grip: 1, maxSteer: 0.5, minSteer: 0.075, rollRes: 1, gears: [0, 7, 14, 22, 34], crashV: 13, holdK: 1, wade: 1, nS: 0.9, nMin: 0.3, feetD: 0.4, dust: 1, exit: 1.9, thrUp: 14, thrDn: 22 },
  bike: { aLat: 1.05, slipD: 0.7, slipK: 10, holdG: 8, handMu: 0.66, eb: 3.0, stick: 3.5, kS: 4, drift: 0.55, cl: { tilt: 0.8, pull: 0.88, from: 0.3, max: 1.4, bite: 0.95, bf: 0.3, slow: 0.4, pitchOnly: true }, fPeak: 3300, vmax: 44, vrev: 6, drag: 0.17, brakeMax: 1500, arb: 0, lift: 0.38, liftY: 0.72, lat: 1.15, grip: 1, maxSteer: 0.62, minSteer: 0.06, rollRes: 1, gears: [0, 6, 12, 19, 27, 42], crashV: 10, holdK: 1, wade: 1, nS: 0.6, nMin: 0.3, feetD: 0.4, dust: 0.8, exit: 1.9, thrUp: 6.5, thrDn: 15 },
  truck: { aLat: 0.8, slipD: 0.7, slipK: 12, holdG: 8, handMu: 0.78, eb: 2.2, stick: 5.5, kS: 5, drift: 0.62, cl: { tilt: 1, pull: 0.95, from: 0.5, max: 1.55, bite: 1, bf: 0.45, slow: 0.35 }, fPeak: 24500, vmax: 31, vrev: 8, drag: 1.25, brakeMax: 26000, arb: 0.55, lift: 1.0, liftY: 1.0, lat: 1.2, grip: 1.35, maxSteer: 0.46, minSteer: 0.07, rollRes: 1.35, gears: [0, 6, 12, 19, 31], crashV: 19, holdK: 0.35, wade: 2.1, nS: 1.3, nMin: 0.12, feetD: 0.3, dust: 1.9, exit: 3.3, thrUp: 9, thrDn: 16 },
};
const CFG = { jeep: JEEP, bike: BIKE, truck: TRUCK };

// ------------------------------------------------------------------ the physical vehicle
export class Vehicle {
  constructor(kind, o = {}) {
    this.kind = kind; this.cfg = CFG[kind];
    const c = this.cfg; this.m = c.mass; this.iI = [1 / c.inertia[0], 1 / c.inertia[1], 1 / c.inertia[2]];
    this.p = new V3(); this.q = new Q4(); this.v = new V3(); this.w = new V3();
    this.fwd = new V3(1, 0, 0); this.up = new V3(0, 1, 0); this.rgt = new V3(0, 0, 1);
    const n = c.wheels.length, share = n === 4 ? 0.25 : null; this.is4 = n === 4;
    this.wh = c.wheels.map((wc, i) => {
      const sh = share || (i === 0 ? 0.474 : 0.526), k = sh * this.m * G / c.staticComp, mi = sh * this.m;
      return {
        c: wc, A: new V3(), P: new V3(), n: new V3(0, 1, 0), contact: false, comp: -c.droop, compVel: 0, load: 0, k, cC: 0.5 * 2 * Math.sqrt(k * mi), cR: 0.8 * 2 * Math.sqrt(k * mi), kB: 6 * k, maxF: 7 * this.m * G, steerAng: 0, spin: 0, slip: 0, dirt: 0, depth: 0, vlon: 0, spinSlip: 0, ly: wc.y,
      };
    });
    // tuning
    Object.assign(this, TUNE[kind], (globalThis.__TUNE && globalThis.__TUNE[kind]) || null);
    c.nS = this.nS; c.nMin = this.nMin; c.robust = kind === 'truck'; c.climb = true;
    this.muAvg = 0.86; this.thrE = 0; this.wLvl = 0; this.sLvl = 0; this.frontT = 0; this.rearT = 0; this.slopeP = 0; this.cut = 0; this.slope = 0; this.trick = { kind: null, t: 0, d: 0, gap: 0 }; this.accS = 0; this.prevVf = 0;
    this.steerIn = 0; this.steer = 0; this.thr = 0; this.rpm = 0.15; this.gear = 1; this.boost = 1; this.boosting = false; this.sleep = false; this.idle = 0; this.speed = 0; this.vf = 0; this.fallen = false;
    this.occupied = false; this.contacts = 0; this.grounded = true; this.airT = 0; this.airRot = [0, 0, 0]; this.airStart = new V3(); this.airMaxH = 0; this.score = 0;
    this.impact = 0; this.impactV = 0; this.slipAmt = 0; this.stall = 0; this.lastSafe = { x: 0, y: 0, z: 0, h: 0, t: 0 }; this.lean = 0; this.braking = false; this.lights = false;
    this.events = []; this.depthC = 0; this.wetAmt = 0; this.sinceHit = 9; this.dust = [];
  }
  place(x, z, heading) {
    const g = surfH(x, z, 1e3);
    // sit on the ground plane (tilted to the local slope), facing 'heading'
    surfN(x, z, g + 0.3, _a, 1.5); this.q.setFromAxisAngle(AXY, -heading); _q.setFromUnitVectors(AXY, _a); this.q.premultiply(_q);
    const hc = this.cfg.hCom + 0.05; this.p.set(x + _a.x * hc, g + _a.y * hc, z + _a.z * hc); this.thrE = 0; this.wLvl = 0; this.sLvl = 0; this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.sleep = false; this.idle = 0; this.fallen = false;
    this.refreshBasis();
  }
  refreshBasis() {
    _m.makeRotationFromQuaternion(this.q); const e = _m.elements;
    this.fwd.set(e[0], e[1], e[2]); this.up.set(e[4], e[5], e[6]); this.rgt.set(e[8], e[9], e[10]);
  }
  invI(t, out) { const a = t.dot(this.fwd) * this.iI[0], b = t.dot(this.up) * this.iI[1], c = t.dot(this.rgt) * this.iI[2]; return out.set(this.fwd.x * a + this.up.x * b + this.rgt.x * c, this.fwd.y * a + this.up.y * b + this.rgt.y * c, this.fwd.z * a + this.up.z * b + this.rgt.z * c); }
  velAt(r, out) { return out.copy(this.w).cross(r).add(this.v); }                       // v + w x r
  get heading() { return Math.atan2(this.fwd.z, this.fwd.x); }
  get leanAngle() { const hx = this.fwd.x, hz = this.fwd.z, l = Math.hypot(hx, hz) || 1, rx = -hz / l, rz = hx / l; return Math.atan2(this.up.x * rx + this.up.z * rz, this.up.y); }

  /** One physics frame. inp: {thr,steer,brake,hand,boost,pitch,roll,yaw}; env: {wet}. */
  simulate(dt, inp, env) {
    const maxStep = 1 / 120, steps = clamp(Math.ceil(dt / maxStep), 1, 8), h = dt / steps;
    this.contactsSum = 0; this.impactV = 0; this.events.length = 0;
    this.thr = inp.thr; this.braking = false;
    // the throttle is not an on/off switch: the engine (and the rider's wrist) take a moment to respond
    this.thrE += (inp.thr - this.thrE) * (1 - Math.exp(-dt * (Math.abs(inp.thr) > Math.abs(this.thrE) ? this.thrUp : this.thrDn)));
    // steering target (speed sensitive), smoothed in real time
    const sp = Math.abs(this.vf), wb = this.cfg.wbe;
    // the steering lock shrinks with speed: no tyre can corner harder than ~1 g, so a bigger angle would only make it slide
    const maxS = Math.min(this.maxSteer + (this.minSteer - this.maxSteer) * Math.pow(clamp(sp / 20, 0, 1), 0.5), Math.atan(this.aLat * (this.muAvg || 0.86) * G * wb / Math.max(sp * sp, 1)));
    const tgt = inp.steer * maxS, rate = Math.abs(tgt) > Math.abs(this.steer) ? 6 : 9;
    this.steer += (tgt - this.steer) * (1 - Math.exp(-dt * rate));
    // boost meter
    this.boosting = !!inp.boost && this.boost > 0.02 && this.occupied && inp.thr > 0.1;
    this.boost = clamp(this.boost + (this.boosting ? -0.34 : 0.09) * dt, 0, 1);
    this.inp = inp; this.wetAmt = env.wet || 0;
    let contactAcc = 0;
    for (let s = 0; s < steps; s++) contactAcc += this.step(h, inp);
    this.contacts = Math.round(contactAcc / steps);
    this.world(dt);
    // derived
    this.speed = this.v.length(); this.vf = this.v.dot(this.fwd);
    // engine / gearbox model (for sound + HUD)
    const gs = this.gears, a = Math.abs(this.vf); let g = 1; for (let i = 1; i < gs.length - 1; i++) if (a > gs[i]) g = i + 1;
    if (this.vf < -1 && inp.thr < 0) g = 0;
    const frac = g === 0 ? clamp(a / this.vrev, 0, 1) : clamp((a - gs[g - 1]) / (gs[g] - gs[g - 1]), 0, 1);
    const rpmT = this.occupied ? clamp(0.2 + 0.72 * frac + 0.12 * Math.max(0, inp.thr) * (1 - frac) + (this.contacts ? 0 : 0.2 * Math.max(0, inp.thr)), 0.14, 1) : 0.14;
    this.rpm += (Math.max(rpmT, 0.14 + 0.5 * Math.max(0, inp.thr) * (a < 3 ? 1 : 0)) - this.rpm) * (1 - Math.exp(-dt * (g !== this.gear ? 20 : 7)));
    this.gear = g;
    // stunts
    this.trackAir(dt);
    // sleeping
    if (!this.occupied && this.speed < 0.12 && this.w.length() < 0.15 && this.contacts >= (this.is4 ? 3 : 1)) { this.idle += dt; if (this.idle > 1.5) { this.sleep = true; this.v.set(0, 0, 0); this.w.set(0, 0, 0); } } else this.idle = 0;
    // last safe place (for recovery from water / the sea)
    this.lastSafe.t -= dt;
    if (this.lastSafe.t <= 0 && this.contacts >= 2 && this.up.y > 0.7 && this.depthC < 0.25) { this.lastSafe.x = this.p.x; this.lastSafe.z = this.p.z; this.lastSafe.h = this.heading; this.lastSafe.t = 0.6; this.lastSafe.ok = true; }
    this.sinceHit += dt;
  }

  step(h, inp) {
    if (this.wantUp) { this.wantUp = false; this.place(this.p.x, this.p.z, this.heading); }      // a dropped bike being stood back up
    const c = this.cfg, m = this.m, p = this.p, v = this.v, w = this.w, up = this.up, fwd = this.fwd, rgt = this.rgt, isBike = this.kind === 'bike';
    this.refreshBasis();
    const F = _a.set(0, -m * G, 0), T = _b.set(0, 0, 0);
    // ---- driver demands
    const vf = v.dot(fwd), thr = inp.thr, te = this.thrE, wantFwd = thr > 0.05, wantRev = thr < -0.05;
    let engine = 0, brakeIn = 0;
    const stalled = this.depthC > 1.05 * this.wade;
    // on steep ground the engine cannot hold full speed: the climb is a real effort for the jeep and the bike
    const vcap = this.vmax * (1 - this.cl.slow * clamp((this.slope - 0.17) / 0.7, 0, 1));
    if (wantFwd) { if (vf < -1.2) brakeIn = thr; else engine = Math.max(te, 0) * this.fPeak * (this.boosting ? 1.55 : 1) * Math.max(0, 1 - Math.pow(Math.max(0, vf) / (vcap * (this.boosting ? 1.22 : 1)), 1.7)); }
    else if (wantRev) { if (vf > 1.2) brakeIn = -thr; else engine = Math.min(te, 0) * this.fPeak * 0.5 * Math.max(0, 1 - Math.pow(Math.max(0, -vf) / this.vrev, 1.5)); }
    if (inp.brake) brakeIn = Math.max(brakeIn, 1);
    if (!this.occupied || stalled) engine = 0;
    if (this.cut > 0) engine *= 1 - this.cut;
    this.braking = brakeIn > 0.1 || (inp.hand && Math.abs(vf) > 1);
    const nDrive = c.wheels.reduce((a, q) => a + q.drive, 0), stp = isBike && inp.stoppie && this.occupied;
    // ---- suspension ray-casts
    let nContact = 0;
    // suspension axis: the vehicle's own up vector; the bike's axis stays close to vertical so a leaned bike keeps its wheels on the ground
    const ru = isBike ? _vu.copy(up).multiplyScalar(0.4).setY(up.y * 0.4 + 0.6).normalize() : up;
    for (const wc of this.wh) {
      const L = wc.c, A = wc.A.set(L.x, L.y, L.z).applyQuaternion(this.q).add(p);
      const maxLen = c.rest + c.droop + c.R, hint = A.y - c.rest - c.R;
      let t = c.rest + c.R, px = A.x, pz = A.z, gh = 0, Reff = c.R;
      if (c.robust) {
        // big wheel: robust ray, then treat the tyre as a sphere resting on the local ground plane (R / cos of the incidence angle)
        const hit = castRay(A, ru, c.rest + c.droop + c.R * 2, hint, _ray); t = _ray.t; px = _ray.px; pz = _ray.pz; gh = _ray.gh;
        if (hit) { surfN(px, pz, gh + 0.3, wc.n, c.nS); if (wc.n.y < c.nMin) wc.n.set(wc.n.x * 0.5, 1, wc.n.z * 0.5).normalize(); Reff = c.R / clamp(ru.dot(wc.n), 0.4, 1); }
        wc.contact = hit && t < c.rest + c.droop + Reff && ru.y > 0.12;
      } else {
        const upy = Math.max(ru.y, 0.3);
        for (let it = 0; it < 3; it++) { px = A.x - ru.x * t; pz = A.z - ru.z * t; gh = (it < 2 ? surfH : surfS)(px, pz, hint); t = clamp((A.y - gh) / upy, 0, maxLen + 1); }
        wc.contact = t < maxLen && ru.y > 0.12;
        if (wc.contact) { surfN(px, pz, gh + 0.3, wc.n, c.nS); if (wc.n.y < c.nMin) wc.n.set(wc.n.x * 0.5, 1, wc.n.z * 0.5).normalize(); }
      }
      if (wc.contact) {
        nContact++; wc.comp = Math.min(c.rest + Reff - t, c.bump + 0.1);
        if (c.robust) { const d = t - Reff; wc.P.set(A.x - ru.x * d - wc.n.x * c.R, A.y - ru.y * d - wc.n.y * c.R, A.z - ru.z * d - wc.n.z * c.R); } else wc.P.set(px, gh, pz);
        const dw = waterDepth(px, pz, gh); wc.depth = dw;
        const sf = surfInfo(px, pz, gh, this.wetAmt);
        // huge claw tyres bite harder the steeper the ground gets
        const bite = 1 + this.cl.bite * 1.25 * clamp((Math.acos(clamp(wc.n.y, 0, 1)) - this.cl.bf) / 0.7, 0, 1);
        wc.mu = sf.mu * this.grip * bite * (dw > 0.1 ? clamp(1 - dw * 1.3, 0.15, 1) : 1); wc.rr = sf.rr + dw * 0.25; wc.dirt = sf.dirt;
      } else { wc.comp += (-c.droop - wc.comp) * Math.min(1, h * 9); wc.load = 0; }
    }
    const wh = this.wh;
    { let ms = 0, mn = 0; for (const q of wh) if (q.contact) { ms += q.mu; mn++; } if (mn) this.muAvg += (ms / mn - this.muAvg) * Math.min(1, h * 6); }
    if (isBike) { this.frontT = wh[0].contact ? 0 : this.frontT + h; this.rearT = wh[1].contact ? 0 : this.rearT + h; }
    // ---- forces from every wheel
    for (let i = 0; i < wh.length; i++) {
      const wc = wh[i]; if (!wc.contact) { wc.slip = 0; wc.spinSlip = 0; continue; }
      const A = wc.A, P = wc.P, n = wc.n, r = _c.copy(P).sub(p);
      // suspension
      // compression speed = hub speed along the ground normal (not along the possibly pitched axle, which would count forward speed as compression)
      const compVel = -this.velAt(_d.copy(A).sub(p), _e).dot(n) / Math.max(ru.dot(n), 0.35);
      let Fs = wc.k * wc.comp + (compVel > 0 ? wc.cC : wc.cR) * compVel;
      const lim = c.bump * 0.8; if (wc.comp > lim) Fs += wc.kB * (wc.comp - lim);
      if (this.arb) { const o = wh[this.is4 ? i ^ 1 : i]; if (o !== wc && o.contact) Fs += this.arb * wc.k * (wc.comp - o.comp); }
      Fs = clamp(Fs, 0, wc.maxF); wc.load = Fs;
      F.addScaledVector(n, Fs); T.add(_d.copy(r).cross(_e.copy(n).multiplyScalar(Fs)));
      // tyre
      const dl = this.steer * wc.c.steer, cs = Math.cos(dl), sn = Math.sin(dl); wc.steerAng = dl;
      const wf = _f.copy(fwd).multiplyScalar(cs).addScaledVector(rgt, sn); wf.addScaledVector(n, -wf.dot(n)).normalize();
      const wr = _g.copy(wf).cross(n);
      const vc = this.velAt(r, _h), vlon = vc.dot(wf), vlat = vc.dot(wr); wc.vlon = vlon;
      const N = Fs, hand = inp.hand && wc.c.hand;
      let muY = wc.mu * this.lat * (hand ? this.handMu : 1), muX = wc.mu;
      let Fx = 0;
      if (wc.c.drive && engine) Fx += engine / nDrive;
      if (brakeIn > 0.02) Fx -= this.brakeMax * wc.c.brake * brakeIn * Math.tanh(vlon * 3) * (stp && !wc.c.front ? 0.15 : 1);
      if (stp && wc.c.front) Fx -= this.brakeMax * 1.7 * Math.tanh(vlon * 3);
      if (hand) Fx -= this.brakeMax * 1.3 * Math.tanh(vlon * 3);
      Fx -= N * wc.rr * Math.tanh(vlon * 2) * this.rollRes;
      // engine braking: letting go of the throttle slows the machine promptly instead of letting it glide for ever
      if (wc.c.drive && !wantFwd && !wantRev && !inp.brake && this.occupied) Fx -= (m * this.eb / nDrive) * Math.tanh(vlon * 0.9) * (hand ? 0.3 : 1);
      if (!wantFwd && !wantRev && !inp.brake) { const hold = clamp(1.1 - Math.abs(vlon) * 1.1 * this.holdK, 0, 1); Fx -= N * muX * 0.9 * hold * clamp(vlon * this.holdG, -1, 1); }
      let Fy = -muY * N * Math.tanh(vlat / (Math.abs(vlon) + this.slipD) * this.slipK);
      // when the driver is on the throttle at walking pace the drive force gets priority over the sideways force (otherwise a tiny sideways creep
      // robs the tyre of its grip and a heavy vehicle cannot pull away on a steep slope)
      const maxF = muX * N, floor = 0.3 + 0.55 * clamp(Math.abs(te), 0, 1) * clamp(1 - Math.abs(vlon) / 6, 0, 1) * (wantFwd || wantRev ? 1 : 0), ax = Math.max(Math.sqrt(Math.max(0, maxF * maxF - Fy * Fy)), floor * maxF);
      wc.spinSlip = Math.abs(Fx) > ax ? clamp((Math.abs(Fx) - ax) / (maxF + 1), 0, 1.5) * (Fx * vlon >= 0 ? 1 : 0.5) : 0; Fx = clamp(Fx, -ax, ax);
      // water drag at the wheel
      if (wc.depth > 0.12) { Fx -= vlon * m * 0.05 * clamp(wc.depth, 0, 1.2); }
      if (N < 80) { wc.slip = 0; wc.spinSlip = 0; } else wc.slip = clamp(Math.abs(vlat) / (Math.abs(vlon) + 3) * 3 + wc.spinSlip + (hand ? 0.5 * clamp(Math.abs(vlon) / 8, 0, 1) : 0) + (brakeIn > 0.6 ? 0.25 * clamp(Math.abs(vlon) / 10, 0, 1) : 0), 0, 1);
      const FtX = wf.x * Fx + wr.x * Fy, FtY = wf.y * Fx + wr.y * Fy, FtZ = wf.z * Fx + wr.z * Fy;
      F.x += FtX; F.y += FtY; F.z += FtZ;
      // torque: the bike's lean is handled by the balance controller, so its tyre forces act through the centre line
      const rt = _d.copy(r); if (isBike) rt.addScaledVector(rgt, -rt.dot(rgt));
      _e.copy(wf).multiplyScalar(Fx); T.add(_h.copy(rt).addScaledVector(up, this.lift).cross(_e));
      _e.copy(wr).multiplyScalar(Fy); T.add(_h.copy(rt).addScaledVector(up, this.liftY).cross(_e));
    }
    // ---- grip assist (arcade feel): the body is not allowed to slide sideways much, so the machine goes where its nose points
    if (this.occupied && this.stick > 0 && nContact >= (this.is4 ? 2 : 1)) {
      const nav = _i.set(0, 0, 0); for (const q of wh) if (q.contact) nav.add(q.n); nav.normalize();
      const sr = _j.copy(rgt).addScaledVector(nav, -rgt.dot(nav)); const sl = sr.length();
      if (sl > 0.2) {
        sr.divideScalar(sl); const vl = v.dot(sr), fr = nContact / wh.length;
        const a = clamp(-this.kS * vl, -this.stick, this.stick) * fr * (inp.hand ? 0.3 : 1) * clamp(this.muAvg / 0.86, 0.45, 1.2);
        F.addScaledVector(sr, m * a);
      }
      // drift catcher: a slide is allowed up to 'drift' radians, past that the nose is pulled back towards the direction of travel (no spin-outs)
      const vh = Math.hypot(v.x, v.z);
      if (vf > 2.5 && vh > 2.5) {
        _k.set(v.x / vh, 0, v.z / vh); const fh = Math.hypot(fwd.x, fwd.z) || 1, cx = (fwd.z * _k.x - fwd.x * _k.z) ; // y-component of fwd x vdir (flattened)
        const beta = Math.asin(clamp(-cx / fh, -1, 1)), ex = beta - clamp(beta, -this.drift, this.drift);
        if (ex !== 0) T.addScaledVector(up, c.inertia[1] * (-26 * ex - 2.2 * w.dot(up)) * clamp(nContact / wh.length * 1.5, 0, 1));
      }
    }
    // ---- slope climbing: body hugs the slope, anti-tip, and the "claws" take part of the gravity pull away while the driver gives throttle
    if (c.climb && nContact >= 2) this.climbAssist(F, T, inp, vf, stalled); else this.slope *= 1 - Math.min(1, h * 4);
    // ---- air drag / water
    const sp2 = v.lengthSq(), sp = Math.sqrt(sp2);
    if (sp > 0.01) F.addScaledVector(v, -this.drag * sp * (1 + 0.5 * (1 - up.y)));
    const wl = waterSurface(p.x, p.z); this.depthC = wl > -1e8 ? Math.max(0, wl - (p.y - c.hCom)) : 0;
    if (this.depthC > 0.3 * this.wade) { F.addScaledVector(v, -m * (this.depthC / this.wade - 0.2) * 0.9); w.multiplyScalar(1 - h * this.depthC * 1.2); }
    // ---- body contact with the ground (roof, bumpers, belly)
    for (let i = 0; i < c.body.length; i++) {
      const b = c.body[i]; _d.set(b[0], b[1], b[2]).applyQuaternion(this.q); const px = p.x + _d.x, py = p.y + _d.y, pz = p.z + _d.z, g = surfS(px, pz, py + 0.5), pen = g - py;
      if (pen <= 0) continue;
      surfN(px, pz, py + 0.5, _e, 0.8); const vp = this.velAt(_d, _f), vn = vp.dot(_e);
      const kc = 80 * m, cc = 0.8 * Math.sqrt(kc * m / 4);
      let Fn = kc * pen - cc * vn; if (Fn < 0) Fn = 0; Fn = Math.min(Fn, m * 40);
      F.addScaledVector(_e, Fn); T.add(_g.copy(_d).cross(_h.copy(_e).multiplyScalar(Fn)));
      // friction against sliding
      _g.copy(vp).addScaledVector(_e, -vn); const vt = _g.length();
      if (vt > 1e-3) { const Ft = 0.7 * Fn * Math.tanh(vt * 4); _g.multiplyScalar(-Ft / vt); F.add(_g); T.add(_h.copy(_d).cross(_g)); }
      if (vn < -3 && Fn > 0) this.impactV = Math.max(this.impactV, -vn);
    }
    // ---- bike balance (virtual lean control: keeps it upright and leans it into turns) + wheelie / stoppie assist
    if (isBike) {
      const lean = this.leanAngle; this.lean = lean;
      // It only counts as dropped once it is nearly flat on its side. A dropped bike does not stay down: as soon as it has come to rest
      // the rider (or, parked, its stand) picks it up again, so it can never be left lying there with no way to right it.
      if (Math.abs(lean) > 1.38 || up.y < 0.18) this.fallen = true;
      if (this.fallen) {
        if (Math.abs(lean) < 0.5 && up.y > 0.8) { this.fallen = false; this.downT = 0; }
        else { this.downT = this.speed < 3 && w.length() < 2 ? (this.downT || 0) + h : 0; if (this.downT > (this.occupied ? 0.8 : 1.8)) { this.downT = 0; this.wantUp = true; } }
      }
      // balance: at walking pace the rider's feet do most of the work (much firmer, and able to catch a deep lean); at speed the bike leans
      // into the turn, but never further than a tyre could hold
      const slow = 1 - clamp(Math.abs(vf) / 6, 0, 1), deep = clamp((Math.abs(lean) - 0.7) / 0.5, 0, 1);
      const cf = this.fallen ? 0 : (nContact ? 1 : 0.0), tgt = clamp(Math.atan2(vf * vf * Math.tan(this.steer) / c.wb, G) * 0.8, -0.62, 0.62);
      if (cf > 0) {
        const roll = w.dot(fwd), kp = 4300 * (this.occupied ? 1 : 1.3) * (1 + 0.9 * slow + 1.8 * deep), kd = 780 * (1 + 0.5 * slow + 1.2 * deep), lim = 2800 + 2600 * slow + 8500 * deep, tq = clamp(kp * (tgt - lean) - kd * roll, -lim, lim) * cf;
        T.addScaledVector(fwd, tq);
      }
      // Q: pull the front wheel up and balance it near the tipping point; X: front brake + nose-down, rear wheel up.
      // The targets are measured against the slope under the bike, and the rider rolls the throttle off if it goes past the balance point.
      const pitchA = Math.asin(clamp(fwd.y, -1, 1)), rearOn = this.rearT < 0.2, frontOn = this.frontT < 0.2, pw = w.dot(rgt), I2 = c.inertia[2];
      const gn = (rearOn ? this.wh[1] : this.wh[0]).n, fh = Math.hypot(fwd.x, fwd.z) || 1, sg = clamp(Math.atan2(-(gn.x * fwd.x + gn.z * fwd.z) / fh, gn.y), -0.7, 0.7);
      this.slopeP += (sg - this.slopeP) * Math.min(1, h * 6); const rel = pitchA - this.slopeP;
      const wantW = this.occupied && inp.wheelie && vf > 1.2 && rearOn && !this.fallen && !inp.stoppie && te >= -0.05;
      const wantS = stp && vf > 3 && frontOn && !this.fallen && !inp.wheelie;
      this.wLvl += ((wantW ? 1 : 0) - this.wLvl) * Math.min(1, h * (wantW ? 7 : 4)); this.sLvl += ((wantS ? 1 : 0) - this.sLvl) * Math.min(1, h * (wantS ? 7 : 5));
      this.cut = this.wLvl > 0.2 ? clamp((rel - 0.62) / 0.25, 0, 1) : 0;
      if (this.wLvl > 0.01 && rearOn && !this.fallen) { const tp = this.slopeP + (rel > 0.8 ? 0.35 : 0.62) * this.wLvl; T.addScaledVector(rgt, clamp(I2 * (58 * (tp - pitchA) - 13 * pw), -7500, 7500)); }
      if (this.sLvl > 0.01 && frontOn && !this.fallen) { const tp = this.slopeP - 0.46 * this.sLvl; T.addScaledVector(rgt, clamp(I2 * (50 * (tp - pitchA) - 11 * pw), -5000, 5000)); }
    }
    // ---- in the air nothing can be steered: the machine levels itself out and lands wheels-down (no roll / flip control)
    if (nContact === 0 && this.up.y > -0.3) {
      const lean = this.leanAngle, pitch = Math.asin(clamp(fwd.y, -1, 1)), vh = Math.hypot(v.x, v.z), kR = isBike ? 1.7 : 0.9;   // a rider keeps the bike straight in the air
      if (Math.abs(lean) < 1.3) { const I0 = c.inertia[0]; T.addScaledVector(fwd, clamp(I0 * (9 * kR * (0 - lean) - 6 * kR * w.dot(fwd)), -4000 * kR, 4000 * kR)); }
      const flipIn = isBike && this.occupied ? (inp.stoppie ? -1 : inp.wheelie ? 1 : 0) : 0;      // flips are deliberate: Q back flip, X front flip. Holding the throttle no longer tips the bike over in the air
      if (flipIn) { const I2 = c.inertia[2]; T.addScaledVector(rgt, clamp(I2 * 9 * (flipIn * 6.5 - w.dot(rgt)), -9000, 9000)); }
      else if (Math.abs(pitch) < 1.1 && vh > 3) { const I2 = c.inertia[2], tp = clamp(Math.atan2(v.y, vh), -0.6, 0.6); T.addScaledVector(rgt, clamp(I2 * (6 * kR * (tp - pitch) - 4.5 * kR * w.dot(rgt)), -4000, 4000)); }
      T.addScaledVector(up, -w.dot(up) * c.inertia[1] * 1.6);                      // no free spinning either
    }
    // ---- integrate
    v.addScaledVector(F, h / m);
    this.invI(T, _e); w.addScaledVector(_e, h);
    if (w.lengthSq() > 625) w.multiplyScalar(25 / w.length());
    if (v.lengthSq() > 6400) v.multiplyScalar(80 / v.length());
    p.addScaledVector(v, h);
    const q = this.q, hh = 0.5 * h;
    q.set(q.x + hh * (w.x * q.w + w.y * q.z - w.z * q.y), q.y + hh * (w.y * q.w + w.z * q.x - w.x * q.z), q.z + hh * (w.z * q.w + w.x * q.y - w.y * q.x), q.w + hh * (-w.x * q.x - w.y * q.y - w.z * q.z)).normalize();
    if (isBike && this.occupied) {
      this.refreshBasis(); const ln = this.leanAngle, LIM = 0.72;
      if (Math.abs(ln) > LIM) { _q.setFromAxisAngle(this.fwd, Math.sign(ln) * LIM - ln); q.premultiply(_q).normalize(); const rw = w.dot(this.fwd); if (rw * ln > 0) w.addScaledVector(this.fwd, -rw); }
      this.fallen = false;
      // rider assist: on the ground the bike goes where it points. Sideways slip and spin are bled off, so it tracks cleanly across
      // hills and rough ground; holding the handbrake on level ground switches this off, which is how you drift on purpose.
      if (nContact > 0 && !(inp.hand && this.up.y > 0.95)) {
        const rg = this.rgt, vl = v.dot(rg), kS = 1 - Math.exp(-h * (this.up.y > 0.95 ? 9 : 15)); v.addScaledVector(rg, -vl * kS);
        const wy = w.dot(this.up), wMax = Math.min(2.4, 11 / Math.max(Math.abs(this.vf), 2.5)); if (Math.abs(wy) > wMax) w.addScaledVector(this.up, (Math.sign(wy) * wMax - wy) * (1 - Math.exp(-h * 14)));
      }
    }
    this.grounded = nContact > 0;
    return nContact;
  }

  // Slope stabiliser, tuned per vehicle (this.cl). On steep ground it (1) tilts the body to lie along the slope so it cannot tip over
  // backwards or pitch onto its nose, and (2) cancels part of the downhill pull of gravity while the driver gives it throttle ("claw" traction).
  // Truck: nearly all of it, up to almost vertical. Jeep and bike: about two thirds, fading out above ~55 / ~48 degrees, so they climb with effort.
  climbAssist(F, T, inp, vf, stalled) {
    const m = this.m, up = this.up, fwd = this.fwd, w = this.w, cl = this.cl, nav = _i.set(0, 0, 0); let n = 0;
    for (const wc of this.wh) if (wc.contact) { nav.add(wc.n); n++; }
    if (n < 2) return;
    nav.normalize();
    const steep = Math.acos(clamp(nav.y, 0, 1)), mis = Math.acos(clamp(up.dot(nav), -1, 1)); this.slope = steep;
    // strength: grows with the steepness, and with how far the body has pitched/rolled away from the ground (anti-wheelie, anti-tip)
    const k = Math.max(clamp((steep - 0.45) / 0.45, 0, 1), clamp((mis - 0.1) / 0.3, 0, 1) * clamp((1.5 - mis) / 0.4, 0, 1)) * cl.tilt;
    if (k > 0.001) {
      const Kt = 5200 * this.cfg.inertia[2] / 7200;
      _j.copy(up).cross(nav);                                                // rotation axis * sin(angle) taking 'up' onto the slope normal
      if (cl.pitchOnly) { const pj = _j.dot(this.rgt); T.addScaledVector(this.rgt, 8 * Kt * k * pj - 5 * Kt * k * w.dot(this.rgt)); }
      else { _k.copy(w).addScaledVector(up, -w.dot(up)); T.addScaledVector(_j, 8 * Kt * k).addScaledVector(_k, -5 * Kt * k); }   // yaw is left alone
    }
    const th = this.occupied && !stalled ? Math.max(0, inp.thr) : 0;
    if (th > 0 && vf > -1) {
      _j.set(0, 1, 0).addScaledVector(nav, -nav.y); const l = _j.length();    // uphill direction in the slope plane
      if (l > 0.05) {
        _j.divideScalar(l); const fu = fwd.dot(_j);
        const ka = clamp((steep - cl.from) / 0.3, 0, 1) * clamp((cl.max - steep) / 0.2, 0, 1) * clamp(fu * 1.6, 0, 1);
        F.addScaledVector(_j, m * G * Math.sin(steep) * cl.pull * ka * th);
      }
    }
  }

  // collisions with trees, buildings, animals and the world edge; called once per frame
  world(dt) {
    const c = this.cfg, p = this.p, v = this.v, w = this.w;
    this.refreshBasis();
    const hx = this.fwd.x, hz = this.fwd.z, hl = Math.hypot(hx, hz) || 1, fx = hx / hl, fz = hz / hl;
    for (const ci of c.circles) {
      const cx = p.x + fx * ci[0], cz = p.z + fz * ci[0], feet = p.y - this.feetD;
      const pt = { x: cx, z: cz };
      let pen = GRID.resolve(pt, ci[1], feet), nx = GRID.nx, nz = GRID.nz;
      const ox = pt.x, oz = pt.z; SM.collide(pt, ci[1], feet);
      if (pt.x !== ox || pt.z !== oz) { const dx = pt.x - ox, dz = pt.z - oz, d = Math.hypot(dx, dz); if (d > 1e-5 && d > pen * 0.5) { pen += d; nx = dx / d; nz = dz / d; } }
      if (pen > 0) this.bounce(pt.x - cx, pt.z - cz, nx, nz, cx - p.x, cz - p.z, 0.2, 0);
    }
    { const C = p.x > 0 ? DINO : MAIN, ex = p.x - C.x, ez = p.z - C.z, r = Math.hypot(ex, ez), L = C.R + 70; if (r > L) { const nx = ex / r, nz = ez / r; p.x = C.x + nx * L; p.z = C.z + nz * L; const vo = v.x * nx + v.z * nz; if (vo > 0) { v.x -= nx * vo * 1.4; v.z -= nz * vo * 1.4; } } }
  }
  // positional correction + impulse response for a horizontal contact: (dx,dz) correction, (nx,nz) normal, (rx,rz) arm from the CoM
  bounce(dx, dz, nx, nz, rx, rz, e, otherInv) {
    this.p.x += dx; this.p.z += dz;
    const n = _a.set(nx, 0, nz), r = _b.set(rx, 0, rz), vc = this.velAt(r, _c), vn = vc.dot(n);
    if (vn < 0) {
      const rn = _d.copy(r).cross(n); this.invI(rn, _e); const den = 1 / this.m + otherInv + _f.copy(_e).cross(r).dot(n);
      const j = -(1 + e) * vn / den;
      this.v.addScaledVector(n, j / this.m); this.invI(_d.copy(r).cross(_g.copy(n).multiplyScalar(j)), _e); this.w.add(_e);
      const t = _g.copy(vc).addScaledVector(n, -vn); this.v.addScaledVector(t, -0.05);
      this.impactV = Math.max(this.impactV, -vn);
    }
  }

  // ---- wheelies and stoppies (bike)
  trackTricks(dt) {
    if (this.kind !== 'bike') return;
    const tr = this.trick, pitchA = Math.asin(clamp(this.fwd.y, -1, 1)), vf = this.vf;
    // the front (or rear) wheel stays up while the other keeps rolling; short bounces of the working wheel do not break the trick
    const kind = this.occupied && !this.fallen ? (this.frontT > 0.15 && this.rearT < 0.35 && pitchA > 0.2 && vf > 2 ? 'wheelie' : this.rearT > 0.15 && this.frontT < 0.35 && pitchA < -0.12 && vf > 2.5 ? 'stoppie' : null) : null;
    if (kind && tr.kind === kind) { tr.t += dt; tr.d += Math.abs(vf) * dt; }
    else { if (tr.kind && tr.t > (tr.kind === 'wheelie' ? 1.0 : 0.6)) this.events.push({ type: 'trick', kind: tr.kind, t: tr.t, dist: tr.d }); tr.kind = kind; tr.t = kind ? dt : 0; tr.d = 0; }
  }
  // ---- stunt tracking
  trackAir(dt) {
    const ground = this.contacts > 0;
    const hAbove = this.p.y - this.cfg.hCom - surfH(this.p.x, this.p.z, this.p.y + 1);
    this.trackTricks(dt);
    if (!ground && hAbove > 0.25) {
      if (this.airT === 0) { this.airStart.copy(this.p); this.airRot = [0, 0, 0]; this.airMaxH = 0; this.airFall = 0; }
      this.airT += dt; this.airMaxH = Math.max(this.airMaxH, hAbove);
      this.airRot[0] += this.w.dot(this.fwd) * dt; this.airRot[1] += this.w.dot(this.up) * dt; this.airRot[2] += this.w.dot(this.rgt) * dt;
    } else if (ground && this.airT > 0) {
      const t = this.airT; this.airT = 0;
      if (t > 0.5) {
        const dist = Math.hypot(this.p.x - this.airStart.x, this.p.z - this.airStart.z), flips = Math.floor(Math.abs(this.airRot[2]) / TAU + 0.28), rolls = Math.floor(Math.abs(this.airRot[0]) / TAU + 0.28), spins = Math.floor(Math.abs(this.airRot[1]) / (Math.PI) + 0.3);
        const crashed = this.occupied && this.kind === 'bike' ? this.up.y < -0.2 : this.up.y < 0.25 || this.impactV > this.crashV;
        this.events.push({ type: 'landing', air: t, dist, height: this.airMaxH, flips, rolls, spins, back: this.airRot[2] < 0, crashed, impact: this.impactV });
      }
    }
  }
}

// ------------------------------------------------------------------ dust / spray particles
class Dust {
  constructor(scene, n = 150) {
    this.n = n; this.i = 0; this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.maxLife = new Float32Array(n).fill(1); this.size0 = new Float32Array(n); this.col = new Float32Array(n * 3);
    this.aS = new Float32Array(n); this.aA = new Float32Array(n); this.amax = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(this.aS, 1)); g.setAttribute('aA', new THREE.BufferAttribute(this.aA, 1)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e5);
    this.light = { value: 1 };
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uPx: FX.pxScale, uLight: this.light },
      vertexShader: `attribute float aS; attribute float aA; attribute vec3 aC; uniform float uPx; varying float vA; varying vec3 vC;
void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(aS*uPx/max(0.3,-mv.z),1.0,260.0); vA=aA; vC=aC; }`,
      fragmentShader: `uniform float uLight; varying float vA; varying vec3 vC;
void main(){ vec2 c = gl_PointCoord-0.5; float d=length(c)*2.0; if(d>1.0) discard; float a = smoothstep(1.0,0.0,d)*vA; gl_FragColor = vec4(vC*uLight, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.Points(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, size, life, kind, a = 0.5) {
    const i = this.i; this.i = (this.i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life; this.size0[i] = size; this.alpha = a; this.aA[i] = a;
    const c = kind === 1 ? [0.82, 0.9, 0.95] : kind === 2 ? [0.75, 0.66, 0.46] : kind === 3 ? [0.28, 0.27, 0.27] : kind === 4 ? [1.4, 0.8, 0.3] : [0.52, 0.44, 0.33];
    this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2]; this.amax[i] = a;
  }
  update(dt, light) {
    this.light.value = light; const n = this.n;
    for (let i = 0; i < n; i++) {
      if (this.life[i] <= 0) { this.aA[i] = 0; continue; }
      this.life[i] -= dt; const k = 1 - Math.max(0, this.life[i]) / this.maxLife[i];
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const d = Math.exp(-dt * 1.6); this.vel[i * 3] *= d; this.vel[i * 3 + 2] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d + 0.35 * dt;
      this.aS[i] = this.size0[i] * (0.5 + 1.6 * k); this.aA[i] = this.amax[i] * (1 - k) * Math.min(1, k * 8);
    }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.aS.needsUpdate = g.attributes.aA.needsUpdate = g.attributes.aC.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ manager: models, input, camera, HUD, enter/exit
export function makeVehicles(scene, ctx) {
  const { pool, structures, grid, audio, camera, player, game } = ctx;
  SM = structures || SM; GRID = grid || GRID;
  const jeepM = buildJeep(), bikeM = buildBike(), truckM = buildTruck();
  const matBody = makeVehicleMaterial(), matGlass = new THREE.MeshStandardMaterial({ color: 0x9fc0c8, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false });
  const lampMat = () => new THREE.MeshBasicMaterial({ color: 0x2a2a28, vertexColors: true }), tailMat = () => new THREE.MeshBasicMaterial({ color: 0x300606, vertexColors: true, side: THREE.DoubleSide });
  const list = [], dust = new Dust(scene, 170);
  const out = { list, current: null, score: 0, audio: null, dust, near: null };
  out.thirdCam = () => camMode === 0;

  function mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
  const names = { jeep: 'Jeep', bike: 'Dirt bike', truck: 'Monster truck' }, Y_UP = new V3(0, 1, 0);
  function make(kind) {
    const v = new Vehicle(kind), grp = new THREE.Group(); scene.add(grp); v.grp = grp; v.vis = {};
    const wheelsOnHolders = (geo) => v.wh.map((wc) => { const hold = new THREE.Group(), sp = mesh(geo, matBody); hold.add(sp); grp.add(hold); wc.hold = hold; wc.mesh = sp; wc.flip = wc.c.z < 0; return hold; });
    if (kind === 'jeep') {
      grp.add(mesh(jeepM.chassis, matBody)); const gl = mesh(jeepM.glass, matGlass, false); gl.renderOrder = 3; grp.add(gl);
      v.lampM = lampMat(); v.tailM = tailMat(); grp.add(mesh(jeepM.lamp, v.lampM, false), mesh(jeepM.tail, v.tailM, false));
      v.driver = mesh(jeepM.driver, matBody); v.driver.visible = false; grp.add(v.driver); v.driver.layers.set(7); v.driver.geometry.computeBoundingBox();      // the stand-in driver is never drawn: the survivor himself takes the seat (main.js)
      v.vis.wheels = wheelsOnHolders(jeepM.wheel);
      v.vis.camH = 1.15; v.vis.camD = 6.4; v.vis.hl = pool.add(0xfff1d4, 30, 1.5, grp, 3.4, 0.35, 0); v.vis.hl.dynamic = true;
    } else if (kind === 'truck') {
      grp.add(mesh(truckM.chassis, matBody)); const gl = mesh(truckM.glass, matGlass, false); gl.renderOrder = 3; grp.add(gl);
      v.lampM = lampMat(); v.tailM = tailMat(); grp.add(mesh(truckM.lamp, v.lampM, false), mesh(truckM.tail, v.tailM, false));
      v.driver = mesh(truckM.driver, matBody); v.driver.visible = false; grp.add(v.driver); v.driver.layers.set(7); v.driver.geometry.computeBoundingBox();      // the stand-in driver is never drawn: the survivor himself takes the seat (main.js)
      v.vis.wheels = wheelsOnHolders(truckM.wheel);
      // axles, differentials, coil-over shocks and trailing links: pieces that stretch and swing with the suspension
      const part = (geo) => { const m = mesh(geo, matBody); grp.add(m); return m; };
      v.susp = { axle: [part(truckM.axle), part(truckM.axle)], diff: [part(truckM.diff), part(truckM.diff)], shock: [0, 1, 2, 3].map(() => part(truckM.shock)), link: [0, 1, 2, 3].map(() => part(truckM.link)) };
      v.vis.camH = 2.3; v.vis.camD = 8.8; v.vis.hl = pool.add(0xfff1d4, 38, 1.5, grp, 4.6, 0.9, 0); v.vis.hl.dynamic = true;
    } else {
      grp.add(mesh(bikeM.body, matBody)); v.lampM = lampMat(); v.tailM = tailMat();
      // the rider is a group pivoting at the hips so the body can lean, lunge and twist with the bike
      const rg = new THREE.Group(), rm = mesh(bikeM.rider, matBody); rg.position.set(-0.12, 0.4, 0); rm.position.set(0.12, -0.4, 0); rg.add(rm); rg.visible = false; grp.add(rg); v.rider = rg;
      grp.add(mesh(bikeM.tail, v.tailM, false));
      const st = new THREE.Group(); st.position.set(...BIKE.steerPivot); grp.add(st); v.steerG = st; st.add(mesh(bikeM.fork, matBody), mesh(bikeM.lamp, v.lampM, false));
      v.rig = makeRig(bikeM.riderM, v.rider.children[0], (geo) => mesh(geo, matBody));
      for (const s of [-1, 1]) { const gm = mesh(bikeM.riderM.glove, matBody); gm.position.set(RIDER.grip[0], RIDER.grip[1], s * RIDER.grip[2]); st.add(gm); v.rig.gl.push(gm); }
      v.rider.traverse((n) => n.layers.set(7)); for (const gm of v.rig.gl) gm.layers.set(7);      // the stand-in rider is never drawn: the survivor himself sits the bike (main.js poses him on these same hips, grips and pegs)
      const fw = mesh(bikeM.wheelF, matBody); st.add(fw); v.wh[0].mesh = fw; v.wh[0].hold = fw;
      const sw = new THREE.Group(); sw.position.set(...BIKE.swingPivot); grp.add(sw); v.swingG = sw; sw.add(mesh(bikeM.swing, matBody));
      const rw = mesh(bikeM.wheelR, matBody); sw.add(rw); v.wh[1].mesh = rw; v.wh[1].hold = rw;
      v.vis.camH = 1.2; v.vis.camD = 4.6; v.vis.hl = pool.add(0xfff1d4, 26, 1.5, grp, 3.0, 0.4, 0); v.vis.hl.dynamic = true;
    }
    v.vis.hl.intensity = 0; v.spinCache = [0, 0, 0, 0]; v.name = names[kind];
    list.push(v); v.index = list.filter((q) => q.kind === kind).length - 1; customize(v); return v;
  }

  // ------------- your own model (custom/vehicles.js): swapped in as soon as it is ready; until then (and if anything is wrong) the built-in one stays
  const MKEY = { jeep: 'car', bike: 'bike', truck: 'truck' };
  async function customize(v) {
    const key = MKEY[v.kind], cfg = VEHICLE_MODELS[key], id = 'vehicle.' + key, guide = VEHICLE_GUIDE[key]; if (!cfg) return;
    const file = pickFile(cfg, v.index);
    try {
      let root, label = file;
      if (typeof cfg.build === 'function') { root = cfg.build(kit); label = 'build()'; if (!root || !root.isObject3D) throw new Error('build() must return a THREE.Group'); root.traverse((o) => { if (o.isMesh) { o.castShadow = cfg.shadows !== false; o.receiveShadow = true; } }); if (cfg.scale && cfg.scale !== 1) root.scale.multiplyScalar(cfg.scale); }
      else if (file) {
        const gltf = await loadConfigured(id, file); if (!gltf) return;
        root = fitModel(gltf, { ...cfg, file }, { length: guide.length, height: guide.height }).body.root;
      } else { setStatus(id, { state: 'builtin' }); return; }
      const grp = v.grp, c = v.cfg;
      root.position.set(0, -c.hCom, 0); root.updateMatrixWorld(true);
      // wheels of the model: matched to the physics wheels by position, so they spin, steer and ride the suspension
      let wheels = null, note = '';
      if (cfg.wheels === 'auto') {
        wheels = findWheels(root, c.wheels.map((w) => ({ x: w.x, z: w.z })));
        note = wheels ? 'wheels found' : 'no wheel nodes found - the model\'s wheels stay still';
      }
      // take the built-in model away (everything except lights); wheels: 'builtin' keeps the game's wheels
      for (const ch of grp.children.slice()) {
        if (ch === root || ch.isLight) continue;
        if (cfg.wheels === 'builtin' && v.wh.some((wc) => wc.hold === ch || wc.mesh === ch)) continue;
        if (cfg.wheels === 'builtin' && v.kind === 'bike' && (ch === v.steerG || ch === v.swingG)) continue;
        if (cfg.driver && (ch === v.driver || ch === v.rider)) continue;
        grp.remove(ch);
      }
      if (!cfg.driver) { v.rider = null; v.rig = null; if (v.driver) v.driver.visible = false; }
      v.susp = null;
      if (cfg.wheels !== 'builtin') for (const wc of v.wh) { wc.hold = null; wc.mesh = null; }
      grp.add(root);
      if (wheels) wheels.forEach((w, i) => {
        const wc = v.wh[i], hold = new THREE.Group(), spin = new THREE.Group(); hold.position.copy(w.c); root.add(hold); hold.add(spin); hold.updateMatrixWorld(true); spin.attach(w.node);
        wc.cw = { hold, spin, c: w.c.clone(), hy0: wc.c.y - (c.rest - c.staticComp) };
      });
      if (cfg.camera) { if (cfg.camera.height) v.vis.camH = cfg.camera.height; if (cfg.camera.distance) v.vis.camD = cfg.camera.distance; }
      if (cfg.eye) c.eye = cfg.eye;
      v.customRoot = root; setStatus(id, { state: 'using', file: label, note });
    } catch (e) { setStatus(id, { state: 'fallback', file, reason: (e && e.message) || String(e) }); }
  }

  // ------------- spawning
  const slope = (x, z) => Math.hypot(groundH(x + 2, z) - groundH(x - 2, z), groundH(x, z + 2) - groundH(x, z - 2)) / 4;
  const clear = (x, z, r) => { const pt = { x, z }; const pen = GRID.resolve(pt, r, groundH(x, z) + 0.3); const o = { x, z }; SM.collide(o, r, groundH(x, z)); return pen < 0.02 && Math.hypot(o.x - x, o.z - z) < 0.02; };
  const yard = world.homestead, offYard = (x, z) => !yard || Math.hypot(x - yard.x, z - yard.z) > 25;      // nothing parks on the homestead's yard
  const okSpot = (x, z, r = 2.6) => offYard(x, z) && groundH(x, z) > 2.6 && waterDepth(x, z, groundH(x, z)) < 0.05 && slope(x, z) < 0.09 && clear(x, z, r);
  function spawnNear(kind, cx, cz, rMin, rMax, seed, headingTo, optional) {
    let sx = cx + rMin, sz = cz, found = false; const big = kind === 'truck', rr = big ? 3.6 : 2.6, off = big ? 3.4 : 2.5;
    for (let k = 0; k < 400; k++) {
      const a = (seed * 2.399 + k * 0.7) % TAU, r = rMin + (rMax - rMin) * ((k * 0.618) % 1), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (okSpot(x, z, rr) && okSpot(x + off, z, rr) && okSpot(x - off, z, rr) && okSpot(x, z + off, rr) && okSpot(x, z - off, rr)) { sx = x; sz = z; found = true; break; }
    }
    if (!found && optional) return null;
    const v = make(kind); v.place(sx, sz, headingTo !== undefined ? headingTo : Math.atan2(sz - cz, sx - cx)); v.home = { x: sx, z: sz, h: v.heading }; settle(v); return v;
  }
  function settle(v) { const sm = new Set(); v.occupied = false; for (let i = 0; i < 200; i++) v.simulate(1 / 60, { thr: 0, steer: 0, brake: false, hand: false, boost: false, pitch: 0, roll: 0, yaw: 0 }, { wet: 0 }); v.v.set(0, 0, 0); v.w.set(0, 0, 0); v.sleep = true; sync(v, 0, true); }
  const cab = world.pois.cabin, cf = world.pois.campfire, tpo = world.pois.temple;
  // near the camp
  const away = Math.atan2(cab.z - cf.z, cab.x - cf.x);
  spawnNear('jeep', cab.x, cab.z, 13, 26, 1, undefined);
  spawnNear('bike', list[0].p.x, list[0].p.z, 5, 9, 2, undefined);
  spawnNear('truck', cab.x, cab.z, 30, 50, 3, undefined);
  // a second truck waits below the temple
  spawnNear('truck', tpo.x, tpo.z, 48, 70, 5, undefined, true);
  // the dinosaur island: a research jeep, a bike and a truck left at the abandoned station
  { const dc = world.dino && world.dino.camp; if (dc) { spawnNear('jeep', dc.x, dc.z, 13, 26, 7, undefined, true); spawnNear('bike', dc.x, dc.z, 9, 17, 9, undefined, true); spawnNear('truck', dc.x, dc.z, 26, 46, 8, undefined, true); } }

  // ------------- visuals
  function strut(m, A, B) {                      // orient/stretch a unit-length (along +y) mesh between two points
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, len = Math.hypot(dx, dy, dz) || 1e-3;
    m.position.set((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); _a.set(dx / len, dy / len, dz / len); m.quaternion.setFromUnitVectors(Y_UP, _a); m.scale.set(1, len, 1);
  }
  function syncTruck(v) {
    const c = TRUCK, S = v.susp, hub = (i) => { const wc = v.wh[i]; return wc.c.y - (c.rest - wc.comp); };
    for (let ax = 0; ax < 2; ax++) {
      const iL = ax * 2, iR = ax * 2 + 1, wl = v.wh[iL].c, wr = v.wh[iR].c, yl = hub(iL), yr = hub(iR);
      _P.set(wl.x, yl, wl.z); _Q.set(wr.x, yr, wr.z); strut(S.axle[ax], _P, _Q); S.diff[ax].position.copy(S.axle[ax].position); S.diff[ax].quaternion.copy(S.axle[ax].quaternion);
      const ym = (yl + yr) / 2, sl = (yr - yl) / (wr.z - wl.z), xw = wl.x;
      for (let side = 0; side < 2; side++) {
        const z = side ? 1 : -1, k = ax * 2 + side;
        _P.set(xw * 0.93, ym + sl * z * c.shockZ + 0.12, z * c.shockZ); _Q.set(xw * 0.93, c.shockTop, z * c.shockZ); strut(S.shock[k], _P, _Q);
        _P.set(xw, ym + sl * z * 0.4, z * 0.4); _Q.set(xw * 0.52, 0.1, z * 0.5); strut(S.link[k], _P, _Q);
      }
    }
  }
  function sync(v, dt, force) {
    const g = v.grp; g.position.copy(v.p); g.quaternion.copy(v.q);
    const c = v.cfg, spd = v.vf;
    for (let i = 0; i < v.wh.length; i++) {
      const wc = v.wh[i];
      if (dt > 0) wc.spin += (wc.vlon + wc.spinSlip * 9 * Math.sign(v.thr || 1)) / c.R * dt * (wc.contact ? 1 : 0.9);
      const hy = wc.c.y - (c.rest - wc.comp);
      if (wc.cw) { const k = wc.cw; k.hold.position.set(k.c.x, k.c.y + (hy - k.hy0), k.c.z); k.hold.rotation.y = -wc.steerAng; k.spin.rotation.z = -wc.spin; continue; }
      if (!wc.hold) continue;
      if (v.kind !== 'bike') {
        wc.hold.position.set(wc.c.x, hy, wc.c.z); wc.hold.rotation.set(0, -wc.steerAng + (wc.flip ? Math.PI : 0), 0); wc.mesh.rotation.z = wc.flip ? wc.spin : -wc.spin;
      } else if (i === 0) {
        const P = BIKE.steerPivot; wc.mesh.position.set(wc.c.x - P[0], hy - P[1], 0); wc.mesh.rotation.z = -wc.spin;
        const ax = _a.set(BIKE.hubRest[0] - P[0], BIKE.hubRest[1] - P[1], 0).normalize(); v.steerG.quaternion.setFromAxisAngle(ax, wc.steerAng);
      } else {
        const S = BIKE.swingPivot, rh = [-0.72 - S[0], -0.38 - S[1]]; wc.mesh.position.set(rh[0], rh[1], 0); wc.mesh.rotation.z = -wc.spin;
        v.swingG.rotation.z = Math.atan2(hy - S[1], wc.c.x - S[0]) - Math.atan2(rh[1], rh[0]);
      }
    }
    if (v.susp) syncTruck(v);
    if (v.kind === 'bike' && v.rider && dt > 0) {
      // rider: leans back when accelerating (and in a wheelie), forward under braking, into the corner, and turns with the bars
      const acc = (v.vf - v.prevVf) / dt; v.prevVf = v.vf; v.accS += (clamp(acc, -14, 10) - v.accS) * Math.min(1, dt * 5);
      const sp = clamp(v.speed / 25, 0, 1), rg = v.rider;
      const rz = clamp(v.accS * 0.022, -0.3, 0.22) + 0.22 * v.wLvl - 0.18 * v.sLvl - 0.1 * sp, rx = clamp(v.lean, -0.8, 0.8) * 0.32, ry = -v.steer * 0.14;
      rg.rotation.set(rx, ry, rz, 'YXZ');
      if (v.rig && rg.visible) poseRider(v.rig, rg, v.steerG);
      else if (v.rig) for (const gm of v.rig.gl) gm.visible = false;
    }
    // (wheels done)
    // lights
    const night = out.night || 0; if (v.occupied && night > 0.35) v.lights = true;      // driven after dark: the lights are always on
    const on = v.lights;
    if (v.lampM) v.lampM.color.setRGB(on ? 2.4 : 0.22, on ? 2.2 : 0.22, on ? 1.7 : 0.2);
    if (v.tailM) { const b = v.braking && v.occupied; v.tailM.color.setRGB(b ? 2.2 : on ? 0.9 : 0.25, b ? 0.12 : 0.03, b ? 0.1 : 0.03); }
    v.vis.hl.intensity = on && !v.occupied ? 7 : on ? 4 : 0;
    g.updateMatrixWorld(true);
  }

  // ------------- input
  const K = player.keys, T = player.touch;
  function readInput() {
    const up = K.has('KeyW') || K.has('ArrowUp'), dn = K.has('KeyS') || K.has('ArrowDown'), lf = K.has('KeyA') || K.has('ArrowLeft'), rt = K.has('KeyD') || K.has('ArrowRight');
    const thr = (up ? 1 : 0) - (dn ? 1 : 0) - clamp(T.mz, -1, 1) * 1, st = (rt ? 1 : 0) - (lf ? 1 : 0) + clamp(T.mx, -1, 1);
    return { thr: clamp(thr, -1, 1), steer: clamp(st, -1, 1), brake: false, hand: K.has('Space') || T.jump, boost: K.has('ShiftLeft') || K.has('ShiftRight') || T.run,
      pitch: 0, roll: 0, yaw: 0, wheelie: K.has('KeyQ'), stoppie: K.has('KeyX') };
  }
  const IDLE = { thr: 0, steer: 0, brake: false, hand: false, boost: false, pitch: 0, roll: 0, yaw: 0 };

  // ------------- camera
  let camMode = 0, enterT = 1, shake = 0, lookT = 0, tgtS = new V3(), lastUp = 1, hudT = 0, stuntT = 0, scoreT = 0, fovExtra = 0, camFrom = new V3(), flashSpot = 0, recoverT = 0, promptV = null;
  const baseLook = player.look.bind(player); player.look = (dx, dy) => { baseLook(dx, dy); lookT = 0; };
  function updateCamera(dt, v) {
    const cam = camera, sf = clamp(v.speed / 34, 0, 1);
    lookT += dt;
    // auto-align the view behind the vehicle when the mouse is idle
    const tYaw = -v.heading - Math.PI / 2, idle = lookT > 1.3;
    if (idle) { player.yaw += wrap(tYaw - player.yaw) * (1 - Math.exp(-dt * (camMode ? 4 : 1.0 + 2.2 * sf))); const tp = camMode ? clamp(-0.02 + (Math.asin(clamp(v.fwd.y, -1, 1))) * 0.6, -0.4, 0.4) : -0.17; player.pitch += (tp - player.pitch) * (1 - Math.exp(-dt * 1.6)); }
    player.pitch = clamp(player.pitch, -0.9, 1.1);
    const sm = 1 - Math.exp(-dt * 22);
    { const sy = 1 - Math.exp(-dt * (v.contacts > 0 ? 7 : 12)); tgtS.x += (v.p.x - tgtS.x) * sm; tgtS.z += (v.p.z - tgtS.z) * sm; tgtS.y += (v.p.y - tgtS.y) * sy; if (Math.abs(v.p.y - tgtS.y) > 2.2) tgtS.y = v.p.y - Math.sign(v.p.y - tgtS.y) * 2.2; }      // the view rides over bumps instead of copying every one of them
    const cp = Math.cos(player.pitch), dir = _b.set(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
    let fov = player.baseFov + 14 * sf * sf + (v.boosting ? 9 : 0);
    if (camMode === 0) {
      const d = v.vis.camD * (1 + 0.16 * sf + (v.boosting ? 0.1 : 0));
      _c.copy(tgtS); _c.y += v.vis.camH; _a.copy(_c); _c.addScaledVector(dir, -d);
      // keep the camera in front of trunks and rocks: walk the boom outward and stop at the first collider
      for (let k = 1; k <= 7; k++) { const f = k / 7, qx = _a.x + (_c.x - _a.x) * f, qz = _a.z + (_c.z - _a.z) * f, pt = { x: qx, z: qz }; if (GRID.resolve(pt, 0.45, _a.y + (_c.y - _a.y) * f - 1.0) > 0.01) { const g = Math.max(2.4, d * (f - 1 / 7) - 0.3) / d; _c.copy(_a).addScaledVector(dir, -d * g); break; } }
      const gy = surfH(_c.x, _c.z, _c.y) + 0.45; if (_c.y < gy) _c.y = gy;
      cam.position.copy(_c); cam.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
    } else {
      const e = v.cfg.eye; _c.set(e[0], e[1], e[2]).applyQuaternion(v.q).add(v.p);
      cam.position.copy(_c); const roll = -clamp(Math.atan2(v.up.x * (-v.fwd.z) + v.up.z * v.fwd.x, v.up.y) * 0.55, -0.7, 0.7);
      cam.rotation.set(player.pitch, player.yaw, roll, 'YXZ'); fov += 4;
    }
    if (shake > 0.01) { cam.position.x += (Math.random() - 0.5) * shake * 0.25; cam.position.y += (Math.random() - 0.5) * shake * 0.25; cam.position.z += (Math.random() - 0.5) * shake * 0.25; shake *= Math.exp(-dt * 7); }
    if (enterT < 1) { enterT = Math.min(1, enterT + dt / 0.55); const e = enterT * enterT * (3 - 2 * enterT); cam.position.lerpVectors(camFrom, cam.position, e); }
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 6); cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    player.pos.copy(v.p); player.pos.y += 0.8; player.speed = v.speed; player.vel.copy(v.v);
    const wl = waterSurface(cam.position.x, cam.position.z); player.waterLevel = wl; player.underwater = wl > -1e8 && cam.position.y < wl - 0.02; player.depth = v.depthC || 0;
    // headlight beam via the player's spot light (shared, no extra shader cost)
    const tgt = v.lights ? 70 : 0; player.spot.intensity += (tgt - player.spot.intensity) * (1 - Math.exp(-dt * 12));
  }

  // ------------- stunts HUD
  let touchLbl = false;
  const hud = { veh: null, spd: null, gear: null, boost: null, boostW: null, trick: null, score: null, stunt: null, prompt: null, tEnter: null, k: -1, g: '' };
  function bindDom() { hud.veh = $('veh'); hud.spd = $('vSpd'); hud.gear = $('vGear'); hud.boost = $('vBoost'); hud.boostW = $('vBoostW'); hud.trick = $('vTrick'); hud.score = $('vScore'); hud.stunt = $('stunt'); hud.prompt = $('prompt'); hud.tEnter = $('tEnter'); }
  // the old dial is gone: a small speed read-out sits in the corner (km/h, gear and the boost reserve)
  function drawSpeed(v) {
    if (!hud.spd) return;
    const k = Math.round(v.speed * 3.6); if (k !== hud.k) { hud.k = k; hud.spd.textContent = k; }
    const g = v.vf < -1 && v.thr <= 0 ? 'R' : v.speed < 0.6 ? 'N' : String(v.gear); if (g !== hud.g) { hud.g = g; hud.gear.textContent = g; }
    hud.boost.style.width = Math.round(v.boost * 100) + '%'; hud.boostW.classList.toggle('on', !!v.boosting);
  }
  function trickText(v) {
    if (v.airT > 0.3) return 'Air ' + v.airT.toFixed(1) + ' s  ·  ' + Math.round(v.airMaxH) + ' m';
    if (v.trick.kind && v.trick.t > 0.3) return (v.trick.kind === 'wheelie' ? 'Wheelie ' : 'Stoppie ') + v.trick.t.toFixed(1) + ' s';
    if (v.contacts >= 2 && v.slope > 0.45) return 'Climbing ' + Math.round(v.slope * 57.3) + '°';
    return '';
  }
  function showStunt(title, sub) {
    if (!hud.stunt) return; hud.stunt.innerHTML = '<b>' + title + '</b><small>' + sub + '</small>'; hud.stunt.classList.add('show'); clearTimeout(stuntT); stuntT = setTimeout(() => hud.stunt.classList.remove('show'), 2600);
  }
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  function handleEvents(v) {
    for (const e of v.events) {
      if (e.type === 'trick') {
        const wl = e.kind === 'wheelie', pts = Math.round(e.t * (wl ? 150 : 230) + e.dist * (wl ? 8 : 12));
        out.score += pts; v.score += pts; const cw = Math.max(1, Math.round(pts / 45)); if (out.onCoins) out.onCoins(cw, wl ? 'Wheelie' : 'Stoppie'); showStunt((wl ? 'Wheelie' : 'Stoppie') + ' <em>+' + cw + ' coins</em>', e.t.toFixed(1) + ' s  ·  ' + Math.round(e.dist) + ' m'); continue;
      }
      if (e.type !== 'landing') continue;
      const big = e.impact > 5;
      if (e.crashed) { if (v.kind === 'bike') v.wantUp = true; showStunt('Wipeout', 'landed too hard'); audio.crash(clamp(e.impact / 14, 0.5, 1.3)); shake = Math.max(shake, 1.2); continue; }
      const pts = Math.round((e.air * 90 + e.dist * 4 + e.height * 20 + e.flips * 900 + e.rolls * 700 + e.spins * 220) * (1 + 0.15 * (e.flips + e.rolls + e.spins)));
      out.score += pts; v.score += pts;
      const names = []; if (e.flips) names.push((e.back ? 'Backflip' : 'Frontflip') + (e.flips > 1 ? ' ×' + e.flips : '')); if (e.rolls) names.push('Barrel roll' + (e.rolls > 1 ? ' ×' + e.rolls : '')); if (e.spins) names.push(e.spins * 180 + '° spin');
      const title = names.length ? names.join(' + ') : e.air > 1.8 ? 'Huge air' : e.air > 1.1 ? 'Big air' : 'Air time';
      const cn = Math.max(1, Math.round(pts / 45)); if (out.onCoins) out.onCoins(cn, title);
      showStunt(title + ' <em>+' + cn + ' coins</em>', e.air.toFixed(1) + ' s in the air · ' + Math.round(e.dist) + ' m · ' + Math.round(e.height) + ' m high');
      audio.thud(clamp(e.impact / 8, 0.4, 1.3)); if (e.air > 1) { shake = Math.max(shake, 0.6); }
    }
  }

  // ------------- enter / exit
  function nearestVehicle() {
    let best = null, bd = 1e9; for (const v of list) { if (v.occupied) continue; const d = Math.hypot(v.p.x - player.pos.x, v.p.z - player.pos.z); if (d < bd && Math.abs(v.p.y - (player.pos.y - player.eye)) < 3) { bd = d; best = v; } }
    return bd < (best ? (best.kind === 'jeep' ? 3.8 : best.kind === 'truck' ? 5.4 : 3.0) : 0) ? best : null;
  }
  function enter(v) {
    if (out.current || !v) return;
    if (out.lock) { const why = out.lock(v); if (why) { toast(why); return; } }      // a story can hold a machine back (no key, no fuel)
    out.current = v; v.occupied = true; v.sleep = false; v.idle = 0; player.seated = v; player.mode = 'walk'; player.vel.set(0, 0, 0); player.keys.clear();
    camFrom.copy(camera.position); enterT = 0; tgtS.copy(v.p); lookT = 5; player.yaw = -v.heading - Math.PI / 2 + 0.0; player.pitch = -0.17; v.lights = out.night > 0.35 || v.lights;
    if (v.driver) v.driver.visible = camMode === 0; if (v.rider) v.rider.visible = camMode === 0;
    audio.engineStart(v.kind); toast(({ jeep: 'Jeep — W/S drive · A/D steer · Space handbrake · Shift boost · Enter exit', bike: 'Dirt bike — W/S · A/D · Q wheelie / back flip · X stoppie / front flip · Space brake · Shift boost · Enter exit', truck: 'Monster truck — W/S · A/D (4-wheel steer) · Space handbrake · Shift boost · Enter exit' })[v.kind]);
    if (hud.veh) hud.veh.classList.remove('hidden'); if (hud.prompt) hud.prompt.classList.add('hidden'); if (typeof document !== 'undefined') document.body.classList.add('driving');
  }
  function exitSpot(v) {
    const side = [-1, 1, 2, -2];
    for (const s of side) {
      const x = v.p.x + (Math.abs(s) === 2 ? -v.fwd.x * 2.8 * sgn(s) : v.rgt.x * v.exit * s), z = v.p.z + (Math.abs(s) === 2 ? -v.fwd.z * (v.is4 ? 3.2 : 2.8) * sgn(s) : v.rgt.z * v.exit * s);
      if (clear(x, z, 0.5) && waterDepth(x, z, groundH(x, z)) < 0.6) return [x, z];
    }
    return [v.p.x + 0, v.p.z + 2.2];
  }
  function exit(force) {
    const v = out.current; if (!v) return;
    if (!force && v.speed > 7.5) { toast('Slow down to get out'); return; }
    const [x, z] = exitSpot(v), yaw = player.yaw;
    out.current = null; v.occupied = false; v.idle = 0; v.lights = v.lights && out.night > 0.35; player.seated = null; player.teleport(x, z, yaw); player.pitch = 0; player.vel.set(0, 0, 0); player.keys.clear();
    player.spot.intensity = 0; camera.fov = player.fov; camera.updateProjectionMatrix(); if (v.driver) v.driver.visible = false; if (v.rider) v.rider.visible = false;
    if (hud.veh) hud.veh.classList.add('hidden'); out.audio = null; if (typeof document !== 'undefined') document.body.classList.remove('driving');
  }
  function reset(v) {
    const h = v.heading; v.q.setFromAxisAngle(AXY, -h); v.p.y += 1.4 + v.cfg.hCom * 0.5; v.v.multiplyScalar(0.3); v.w.set(0, 0, 0); v.fallen = false; v.refreshBasis(); toast('Vehicle upright');
  }
  const toast = (m) => game && game.ui && game.ui.toast(m, 3600);
  addEventListener('keydown', (e) => {
    if (e.repeat || !player.active) return;
    if ((e.code === 'Enter' || e.code === 'NumpadEnter')) { if (out.current) { if (out.current.contacts > 0) exit(); } else if (!player.seated && !player.mount) { const v = nearestVehicle(); if (v) { e.preventDefault(); enter(v); } } }
    else if (e.code === 'KeyE' && !out.current && !player.seated && nearestVehicle() && game.ui) game.ui.toast('Press Enter to get in', 1600);
    else if (out.current) {
      if (e.code === 'KeyV') { camMode ^= 1; const v = out.current; if (v.driver) v.driver.visible = camMode === 0; if (v.rider) v.rider.visible = camMode === 0; player.pitch = camMode ? 0 : -0.17; toast(camMode ? 'First-person view' : 'Chase view'); }
      else if (e.code === 'KeyR') reset(out.current);
      else if (e.code === 'KeyF') { out.current.lights = !out.current.lights; toast(out.current.lights ? 'Headlights on' : 'Headlights off'); }
    }
  });
  const tEnter = () => { const t = $('tEnter'); if (t) t.addEventListener('pointerdown', (e) => { e.preventDefault(); if (out.current) exit(); else { const v = nearestVehicle(); if (v) enter(v); } }); };

  // ------------- per frame
  let dustT = 0, domBound = false, airHint = false;
  out.update = (dt, t, env) => {
    if (!domBound && typeof document !== 'undefined') { bindDom(); tEnter(); domBound = true; }
    out.night = env.night; dust.update(dt, 0.1 + 0.9 * (env.day || 0));
    const cur = out.current;
    if (dt <= 0) return;
    // headlights for parked machines follow the time of day only while driven
    for (const v of list) {
      if (v !== cur) { const dx = v.p.x - camera.position.x, dz = v.p.z - camera.position.z, far = dx * dx + dz * dz > (v.grp.visible ? 300 * 300 : 280 * 280); if (v.grp.visible === far) v.grp.visible = !far; } else if (!v.grp.visible) v.grp.visible = true;      // a parked machine across the island is not drawn
      if (v.sleep && !v.occupied) continue;
      const inp = v === cur ? readInput() : IDLE;
      v.simulate(dt, inp, env);
      if (v.occupied && v.thr === 0 && inp.thr === 0) { /* coasting */ }
      // collisions with animals
      if (ctx.animals) collideAnimals(v);
      // impact feedback
      if (v.impactV > 4.5 && v.sinceHit > 0.2) { v.sinceHit = 0; const k = clamp(v.impactV / 14, 0.25, 1.3); audio.crash(k); if (v === cur) { shake = Math.max(shake, k * 1.2); } for (let i = 0; i < 5; i++) dust.emit(v.p.x, v.p.y - 0.3, v.p.z, (Math.random() - 0.5) * 3, Math.random() * 1.5, (Math.random() - 0.5) * 3, 1.2, 1.2, 2, 0.4); }
      // landings and stunts
      if (v === cur) { handleEvents(v); } else v.events.length = 0;
      // dust & spray from the wheels
      emitDust(v, dt);
      // recover from deep water
      if (v.depthC > 1.1 * v.wade) { v.stall += dt; if (v.stall > 2.5) { recover(v); } } else v.stall = Math.max(0, v.stall - dt);
      if (!isFinite(v.p.x + v.p.y + v.p.z + v.v.x + v.q.x)) recover(v, true);
      sync(v, dt);
    }
    // auto lights
    for (const v of list) if (v === cur) { if (env.night > 0.5 && !v.lightsUser) { /* set on enter */ } }
    if (cur) {
      updateCamera(dt, cur);
      // engine audio state
      const gnd = cur.contacts > 0; let sl = 0; for (const wc of cur.wh) sl = Math.max(sl, wc.slip);
      out.audio = { kind: cur.kind, rpm: cur.rpm, throttle: clamp(cur.thr, 0, 1) * (cur.depthC > 1 ? 0 : 1), slip: sl, speed: cur.speed, ground: gnd };
      if (game) game.vehicleAudio = out.audio;
      // HUD
      hudT += dt; if (hudT > 0.05) { hudT = 0;
        drawSpeed(cur); if (hud.trick) hud.trick.textContent = trickText(cur); if (hud.score) hud.score.textContent = out.score ? 'Stunt score ' + fmt(out.score) : '';
        if ((cur.up.y < 0.25 || cur.fallen) && cur.speed < 2) { recoverT += 0.05; if (recoverT > 2.0 && recoverT < 2.06) toast('Press R to flip the vehicle upright'); } else recoverT = 0; }
    } else {
      if (game) game.vehicleAudio = null; out.audio = null;
      // prompt
      const nv = nearestVehicle(); out.near = nv;
      if (hud.prompt) { if (nv && !player.underwater) { hud.prompt.classList.remove('hidden'); if (promptV !== nv) { promptV = nv; hud.prompt.innerHTML = '<b>Enter</b> Drive the ' + nv.name.toLowerCase(); } } else { hud.prompt.classList.add('hidden'); promptV = null; } }
      if (hud.tEnter) hud.tEnter.classList.toggle('hidden', !nv);
    }
    if (hud.tEnter && cur) { hud.tEnter.classList.remove('hidden'); hud.tEnter.textContent = 'EXIT'; } else if (hud.tEnter) hud.tEnter.textContent = 'DRIVE';
    if (touchLbl !== !!cur) { touchLbl = !!cur; const tj = $('tJump'), tr = $('tRun'); if (tj) tj.textContent = cur ? 'BRAKE' : 'JUMP'; if (tr) tr.textContent = cur ? 'BOOST' : 'RUN'; }
  };
  function recover(v, hard) {
    const s = v.lastSafe; const x = s.ok ? s.x : v.home.x, z = s.ok ? s.z : v.home.z, h = s.ok ? s.h : v.home.h;
    v.place(x, z, h); v.stall = 0; v.sleep = false; toast(v.name + ' recovered'); if (v === out.current) { tgtS.copy(v.p); }
  }
  function emitDust(v, dt) {
    if (v.speed < 2.5 && !(v.occupied && v.thr > 0.3)) return;
    for (const wc of v.wh) {
      if (!wc.contact) continue; const q = wc.slip * 0.9 + v.speed / 60; if (Math.random() > q * dt * 38) continue;
      const kind = wc.depth > 0.12 ? 1 : wc.dirt === 2 ? 2 : 0; if (wc.depth <= 0.12 && wc.dirt === 0) continue;
      const sp = v.speed * 0.15;
      dust.emit(wc.P.x, wc.P.y + 0.12, wc.P.z, -v.v.x * 0.1 + (Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 1.2 + (kind === 1 ? 1.2 : 0), -v.v.z * 0.1 + (Math.random() - 0.5) * 1.6, (0.45 + Math.random() * 0.45 + sp * 0.05) * v.dust, 0.8 + Math.random() * 0.8, kind, kind === 1 ? 0.5 : 0.42);
    }
  }
  function collideAnimals(v) {
    const A = ctx.animals, circ = A.circles; if (!circ.length) return;
    const hx = v.fwd.x, hz = v.fwd.z, hl = Math.hypot(hx, hz) || 1, fx = hx / hl, fz = hz / hl;
    for (let i = 0; i < circ.length; i++) {
      const c = circ[i]; if (Math.abs(c.x - v.p.x) > 6 || Math.abs(c.z - v.p.z) > 6) continue;
      for (const ci of v.cfg.circles) {
        const cx = v.p.x + fx * ci[0], cz = v.p.z + fz * ci[0], dx = cx - c.x, dz = cz - c.z, d = Math.hypot(dx, dz), rr = ci[1] + c.r;
        if (d < rr && d > 1e-4) {
          const pen = rr - d, nx = dx / d, nz = dz / d, a = A.list[i];
          v.bounce(nx * pen * 0.65, nz * pen * 0.65, nx, nz, cx - v.p.x, cz - v.p.z, 0.15, 1 / 650);
          if (a) { a.x -= nx * pen * 0.35; a.z -= nz * pen * 0.35; a.circ.x = a.x; a.circ.z = a.z; }
          if (v.speed > 8 && v.sinceHit > 0.3) { v.impactV = Math.max(v.impactV, 6); }
        }
      }
    }
  }
  out.knock = (ax, az, k) => { const v = out.current; if (!v) return; const dx = v.p.x - ax, dz = v.p.z - az, d = Math.hypot(dx, dz) || 1; v.v.x += dx / d * k; v.v.z += dz / d * k; v.v.y += 1.2; v.w.y += (Math.random() - 0.5) * 1.5; shake = Math.max(shake, 1.0); };
  out.shake = (k) => { shake = Math.max(shake, k); };
  out.debug = () => list.map((v) => ({ kind: v.kind, x: +v.p.x.toFixed(1), y: +v.p.y.toFixed(2), z: +v.p.z.toFixed(1), speed: +v.speed.toFixed(2), sleep: v.sleep, up: +v.up.y.toFixed(2), contacts: v.contacts, rpm: +v.rpm.toFixed(2) }));
  /** move a vehicle to a new resting place (and make that its home) */
  out.park = (v, x, z, h) => { if (!v || v.occupied) return; v.place(x, z, h); v.home = { x, z, h: v.heading }; settle(v); };
  out.enter = enter; out.exit = exit; out.nearest = nearestVehicle; out.reset = reset; out._handleEvents = handleEvents;
  return out;
}
