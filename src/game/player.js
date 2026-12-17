// First-person controller: walk / sprint / crouch / jump / swim / fly, terrain + structure + tree collisions,
// pointer-lock look with drag fallback, touch controls, head bob, flashlight.
import * as THREE from 'three';
import { groundH, waterSurface, world, HALF, CELL, W, MAIN } from './world.js';
import { clamp, lerp } from './noise.js';

const EYE = 1.7, EYE_CROUCH = 1.12, RADIUS = 0.36, LIMIT = 1010;

const _jq = new THREE.Quaternion(), _jq2 = new THREE.Quaternion();
export class Player {
  constructor(o) {
    this.camera = o.camera; this.canvas = o.canvas; this.structures = o.structures; this.scene = o.scene;
    this.pos = o.pos.clone();                       // eye position
    this.yaw = o.yaw || 0; this.pitch = 0;
    this.vel = new THREE.Vector3();
    this.limit = { x: MAIN.x, z: MAIN.z, r: MAIN.R + 70 };      // walkable disc (set per dimension)
    this.keys = new Set();
    this.mode = 'walk';                             // walk | swim | fly
    this.canFly = true;                             // story mode turns flying off
    this.zoomFov = 0; this.zoomK = 0;               // scoped weapons: target field of view (0 = none) and its blend
    this.grounded = false; this.crouch = 0; this.slopeMul = 1; this.slopeDeg = 0; this.eye = EYE;
    this.sens = 1; this.baseFov = 72; this.fov = 72; this.sprintAmt = 0;
    this.bobT = 0; this.bobAmp = 0; this.stepDist = 0; this.roll = 0;
    this.active = false; this.locked = false; this.dragMode = false; this.noLock = false; this.dragging = false; this.ptr = { x: 0, y: 0, in: false }; this._jz = null; this._jzm = 0;
    this.waterLevel = -Infinity; this.depth = 0; this.underwater = false; this.surface = 'grass';
    this.speed = 0; this.onStep = () => { }; this.onLand = () => { }; this.onSplash = () => { };
    this.touch = { mx: 0, mz: 0, jump: false, run: false };
    this.flash = false; this.seated = null;
    this.fallV = 0;
    this.grid = o.grid;
    // flashlight
    this.spot = new THREE.SpotLight(0xfff0d0, 0, 70, 0.52, 0.65, 1.5);
    this.spot.castShadow = false;
    this.camera.add(this.spot); this.camera.add(this.spot.target); this.spot.target.position.set(0, 0, -10);
    this.scene.add(this.camera);
    this._bind();
  }

  // ------------------------------------------------------------------ input
  _bind() {
    const c = this.canvas;
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.code === 'Tab' || e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyG' && !this.seated && this.canFly) { this.setMode(this.mode === 'fly' ? 'walk' : 'fly'); }
      if (e.code === 'KeyV' && !this.seated && this.active) { this.third = !this.third; this.onToast && this.onToast(this.third ? 'Third-person view  (V)' : 'First-person view  (V)'); }
      if (this.manualTorch && (e.code === 'KeyT' || e.code === 'KeyF') && !this.seated) { this.flash = !this.flash; this.flashOff = !this.flash; this.onToast && this.onToast(this.flash ? 'Torch on  (T)' : 'Torch off  (T)'); }
      else if (e.code === 'KeyF' && !this.seated) { const dark = (this.night || 0) > 0.45; if (dark) { this.flashOff = !this.flashOff; this.flash = false; } else { this.flash = !this.flash; this.flashOff = false; } const on = dark ? !this.flashOff : this.flash; this.onToast && this.onToast(on ? 'Torch on' : 'Torch off'); }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.ptr.in = false; });
    // cursor position, for the look-by-cursor-offset used when the mouse can't be captured
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this.ptr.x = e.clientX; this.ptr.y = e.clientY; this.ptr.in = true; } });
    document.documentElement.addEventListener('mouseleave', () => { this.ptr.in = false; });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === c; if (this.locked) { this.dragMode = false; this.noLock = false; }
      this.onLockChange && this.onLockChange(this.locked);
    });
    document.addEventListener('pointerlockerror', () => { this._fail && this._fail(); });
    addEventListener('mousemove', (e) => {
      if (!this.active || !this.locked) return;
      this.look(e.movementX, e.movementY);
    });
    // drag-look fallback (and touch look)
    let drag = null;
    c.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (e.pointerType === 'mouse' && this.locked) return;
      if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.35 && e.clientY > innerHeight * 0.4) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; this.dragging = true; try { c.setPointerCapture(e.pointerId); } catch (_) { }
    });
    c.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const k = e.pointerType === 'touch' ? 1.5 : 1;
      drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
      this.look((e.clientX - drag.x) * k, (e.clientY - drag.y) * k); drag.x = e.clientX; drag.y = e.clientY;
    });
    const end = (e) => {
      if (drag && drag.id === e.pointerId) {
        // a quick tap with no drag fires a shot when mouse lock isn't available (the lock-free way to shoot)
        if (e.type === 'pointerup' && e.pointerType === 'mouse' && e.button === 0 && !this.locked && drag.moved < 5 && performance.now() - drag.t < 280) this.onTap && this.onTap();
        drag = null; this.dragging = false;
      }
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    // touch stick
    const stick = document.getElementById('stick');
    if (stick) {
      const knob = stick.firstElementChild; let sid = null;
      const upd = (e) => {
        const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
        this.touch.mx = dx; this.touch.mz = dy; knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`;
      };
      stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; stick.setPointerCapture(sid); upd(e); });
      stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) upd(e); });
      const rel = (e) => { if (e.pointerId === sid) { sid = null; this.touch.mx = this.touch.mz = 0; knob.style.transform = ''; } };
      stick.addEventListener('pointerup', rel); stick.addEventListener('pointercancel', rel);
    }
    const tj = document.getElementById('tJump'), tr = document.getElementById('tRun');
    if (tj) { tj.addEventListener('pointerdown', () => { this.touch.jump = true; }); tj.addEventListener('pointerup', () => { this.touch.jump = false; }); }
    if (tr) { tr.addEventListener('pointerdown', () => { this.touch.run = !this.touch.run; tr.classList.toggle('on', this.touch.run); }); }
  }
  look(dx, dy) {
    const s = 0.0022 * this.sens * (1 - 0.78 * this.zoomK);
    this.yaw -= dx * s; this.pitch = clamp(this.pitch - dy * s, -1.52, 1.52);
  }
  // Browsers refuse a new lock for ~1.3 s after Esc, and embedded pages may not be allowed to lock at all:
  // retry once after the cool-down, then settle on the drag-to-look fallback.
  // A sandboxed preview frame (no allow-pointer-lock) rejects with SecurityError for ever: don't keep retrying, go
  // straight to the drag / arrow-key look and tell the player once.
  requestLock(tries = 2) {
    if (this.blocked) { this.dragMode = true; this.noLock = true; this.onLockFail && this.onLockFail(); return; }
    const fail = (e) => {
      if (this.locked) return;
      this.dragMode = true;
      if (e && e.name === 'SecurityError') this.blocked = true;
      if (tries > 1 && !this.blocked) { clearTimeout(this._rt); this._rt = setTimeout(() => { if (this.active && !this.locked) this.requestLock(tries - 1); }, 1350); }
      else { this.noLock = true; this.onLockFail && this.onLockFail(); }
    };
    this._fail = fail;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(fail);
    } catch (e) { fail(e); }
  }
  /** true while the player is asking to walk, jump or swim: channelled actions (healing) stop when this turns on */
  moveInput() {
    const K = this.keys, T = this.touch, arrows = !(this.dragMode && !this.locked);
    return K.has('KeyW') || K.has('KeyA') || K.has('KeyS') || K.has('KeyD') || K.has('Space') || (arrows && (K.has('ArrowUp') || K.has('ArrowDown') || K.has('ArrowLeft') || K.has('ArrowRight'))) || Math.hypot(T.mx, T.mz) > 0.15 || !!T.jump;
  }
  /** No mouse capture (sandboxed preview): the cursor works like a joystick. Rest it inside the ring to look straight,
   *  move it outward to turn, further out to turn faster. Hold the button and drag for fine aiming. */
  _ptrLook(dt) {
    const jz = this._jz || (this._jz = document.getElementById('jz'));
    const on = this.noLock && this.active && !this.locked && !this.seated;
    if (on && !this._steerOn) this.ptr.in = false;      // just handed back (a film ended, a menu closed): the cursor only steers once it moves again
    this._steerOn = on;
    const W = innerWidth, H = innerHeight, m = Math.min(W, H), dz = 0.1 * m;
    if (jz) {
      const sh = on ? 'block' : 'none'; if (jz.style.display !== sh) jz.style.display = sh;
      if (on && this._jzm !== m) { this._jzm = m; jz.style.width = jz.style.height = dz * 2 + 'px'; jz.style.margin = -dz + 'px'; }
    }
    if (!on || !this.ptr.in || this.dragging || dt <= 0) return;
    const f = (d, half) => { const a = Math.abs(d); if (a <= dz) return 0; return Math.sign(d) * Math.pow(Math.min(1, (a - dz) / (half * 0.85 - dz)), 1.5); };
    this.yaw -= f(this.ptr.x - W / 2, W / 2) * 2.5 * dt * this.sens;
    this.pitch = clamp(this.pitch - f(this.ptr.y - H / 2, H / 2) * 1.1 * dt * this.sens, -1.52, 1.52);
  }
  /** arrow keys turn the view while the mouse can't be captured */
  _keyLook(dt) {
    const K = this.keys, k = 1.7 * dt;
    this.yaw += ((K.has('ArrowLeft') ? 1 : 0) - (K.has('ArrowRight') ? 1 : 0)) * k;
    this.pitch = clamp(this.pitch + ((K.has('ArrowUp') ? 1 : 0) - (K.has('ArrowDown') ? 1 : 0)) * k * 0.7, -1.52, 1.52);
  }
  setMode(m) {
    if (this.mode === m || (m === 'fly' && !this.canFly)) return;
    this.mode = m; this.vel.set(0, 0, 0);
    this.onToast && this.onToast(m === 'fly' ? 'Fly mode (Space up, C down, Shift fast) — G to land' : '');
  }
  teleport(x, z, yaw) {
    const g = groundH(x, z);
    const f = this.structures.floorHeight(x, z, g + 0.5);
    this.pos.set(x, Math.max(g, f) + EYE + 0.05, z); this.vel.set(0, 0, 0); this.mode = 'walk';
    if (yaw !== undefined) this.yaw = yaw;
  }

  // ------------------------------------------------------------------ collisions
  _collideTrees(p, feetY) { this.grid.resolve(p, RADIUS, feetY); this._collideCreatures(p); }
  /** living animals and dinosaurs are solid: each is treated as a short row of circles along its body, and the player is pushed out of them */
  _collideCreatures(p) {
    const LL = this.creatures; if (!LL) return;
    for (const L of LL) for (const a of L) {
      if (a.dead || a.dormant || a.ridden || !a.circ || (a.mesh && a.mesh.visible === false)) continue;   // a carcass never blocks the way (a dead tiger used to plug the cave tunnel)
      const far = Math.abs(p.x - a.x) + Math.abs(p.z - a.z); if (far > 16) continue;
      const sc = a.scale || 1, r0 = (a.radius || a.cfg.r * sc) * 0.9, hit = a.cfg.hit || [], cx = Math.cos(a.h), cz = Math.sin(a.h);
      let fr = 0, bk = 0; if (a.ext) { fr = a.ext.fr; bk = a.ext.bk; } else for (const h of hit) { if (h[0] > fr) fr = h[0]; if (h[0] < bk) bk = h[0]; }
      const lying = a.dead || a.fall > 0.4, side = lying ? (a.height || 1) * 0.45 : 0, pad = RADIUS + 0.2;
      for (const o of [0, fr * 0.45 * sc, fr * 0.85 * sc, bk * 0.5 * sc, bk * 0.8 * sc]) for (const sd of lying ? [-side, 0, side] : [0]) {
        const x = a.x + cx * o - cz * sd, z = a.z + cz * o + cx * sd, r = r0 * (o === 0 ? 1 : 0.8) + pad, dx = p.x - x, dz = p.z - z, d2 = dx * dx + dz * dz;
        if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); p.x = x + dx / d * r; p.z = z + dz / d * r; }
      }
    }
  }
  _surface(x, z, g, onFloor) {
    if (this.depth > 0.12) return 'water';
    if (onFloor) return 'wood';
    const i = clamp(Math.round((x + HALF) / CELL), 0, W - 1), j = clamp(Math.round((z + HALF) / CELL), 0, W - 1), o = (j * W + i) * 4;
    if (world.ctrl[o + 2] > 110) return 'dirt';
    if (g > 118) return 'rock';
    if (g < 2.3) return 'sand';
    const gx = groundH(x + 1.5, z) - groundH(x - 1.5, z), gz = groundH(x, z + 1.5) - groundH(x, z - 1.5);
    if (Math.hypot(gx, gz) / 3 > 0.7) return 'rock';
    return 'grass';
  }

  // ------------------------------------------------------------------ simulation
  update(dt) {
    dt = Math.min(dt, 0.05); this.stun = Math.max(0, (this.stun || 0) - dt);
    if (this.cine) return;          // a cinematic owns the camera
    this._ptrLook(dt);
    if (this.seated) { this.grounded = false; return; }   // a vehicle drives the camera and the position
    const K = this.keys, T = this.touch;
    const al = this.dragMode && !this.locked;   // no mouse capture: the arrow keys look instead of walking
    if (al) this._keyLook(dt);
    let fw = (K.has('KeyW') || (!al && K.has('ArrowUp')) ? 1 : 0) - (K.has('KeyS') || (!al && K.has('ArrowDown')) ? 1 : 0) - T.mz;
    let st = (K.has('KeyD') || (!al && K.has('ArrowRight')) ? 1 : 0) - (K.has('KeyA') || (!al && K.has('ArrowLeft')) ? 1 : 0) + T.mx;
    const len = Math.hypot(fw, st); if (len > 1) { fw /= len; st /= len; }
    const wantRun = (K.has('ShiftLeft') || K.has('ShiftRight') || T.run) && fw > 0.1 && !(this.loadMul < 1 && !this.mount);   // an overloaded bag: no running
    const wantJump = K.has('Space') || T.jump, wantDown = K.has('KeyC') || K.has('ControlLeft');
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    // forward vector (yaw 0 looks toward -Z)
    const fx = -sy, fz = -cy, rx = cy, rz = -sy;
    const pos = this.pos;
    let hSpeed = 0;

    if (this.mode === 'fly') {
      const sp = (wantRun ? 70 : 20) * (K.has('AltLeft') ? 0.25 : 1);
      const c = Math.cos(this.pitch), s = Math.sin(this.pitch);
      const tx = (fx * c * fw + rx * st) * sp, tz = (fz * c * fw + rz * st) * sp, ty = (s * fw + (wantJump ? 1 : 0) - (wantDown ? 1 : 0)) * sp;
      const a = 1 - Math.exp(-dt * 6);
      this.vel.x += (tx - this.vel.x) * a; this.vel.y += (ty - this.vel.y) * a; this.vel.z += (tz - this.vel.z) * a;
      pos.addScaledVector(this.vel, dt);
      pos.y = Math.max(pos.y, groundH(pos.x, pos.z) + 0.6);
      hSpeed = Math.hypot(this.vel.x, this.vel.z); this.grounded = false;
    } else {
      // ---- environment
      const g0 = groundH(pos.x, pos.z);
      const wl = waterSurface(pos.x, pos.z);
      this.waterLevel = wl; this.depth = wl > -1e8 ? Math.max(0, wl - g0) : 0;
      const feetY = pos.y - this.eye;
      const fl = this.structures.floorHeight(pos.x, pos.z, feetY);
      const onFloorAvail = fl > g0 - 0.05;
      const ground = Math.max(g0, fl);

      // swim state
      const deep = this.depth > 1.35;
      if (this.mode === 'walk' && deep && feetY < wl - 0.55 && fl < wl - 0.2) { this.mode = 'swim'; this.onSplash(Math.abs(this.vel.y)); }
      else if (this.mode === 'swim' && (this.depth < 1.05 || fl > wl - 0.3)) { this.mode = 'walk'; }

      if (this.mode === 'swim') {
        const sp = wantRun ? 4.2 : 2.5;
        const tx = (fx * fw + rx * st) * sp, tz = (fz * fw + rz * st) * sp;
        const a = 1 - Math.exp(-dt * 3);
        this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a;
        const bob = Math.sin(U_TIME() * 1.6) * 0.04;
        let ty = ((wantJump ? 1 : 0) - (wantDown ? 1 : 0)) * 1.8;
        // gentle pitch-driven diving when moving forward
        if (fw > 0.2 && this.pitch < -0.45) ty -= 1.2 * Math.abs(this.pitch);
        else if (fw > 0.2 && this.pitch > 0.55) ty += 1.0;
        const top = wl + 0.18 + bob, floorY = g0 + 0.45;
        if (ty === 0) ty = (top - pos.y) * 2.0;     // float to the surface
        this.vel.y += (ty - this.vel.y) * (1 - Math.exp(-dt * 4));
        const p = { x: pos.x + this.vel.x * dt, z: pos.z + this.vel.z * dt };
        this._collideTrees(p, -1e9); this.structures.collide(p, RADIUS, pos.y - this.eye);
        pos.x = p.x; pos.z = p.z;
        pos.y = clamp(pos.y + this.vel.y * dt, groundH(pos.x, pos.z) + 0.45, top);
        hSpeed = Math.hypot(this.vel.x, this.vel.z); this.grounded = false; this.eye = EYE;
      } else {
        // ---- walking
        const wade = this.depth > 0.25 ? clamp(1 - (this.depth - 0.25) * 0.42, 0.45, 1) : 1;
        const crouching = wantDown && this.grounded && !this.mount;
        const target = crouching ? 1 : 0;
        this.crouch += (target - this.crouch) * (1 - Math.exp(-dt * 10));
        this.eye = lerp(EYE, EYE_CROUCH, this.mount ? 0 : this.crouch) + (this.mount ? 0.92 : 0);
        // slope effort (the same idea as the vehicles' climb physics): uphill is slower the steeper it gets, downhill a little faster,
        // and ground steeper than ~55 degrees cannot be stood on - you slide back down it
        // on horseback the horse's own heading and pace drive you (homestead.js sets this.ride): you steer it, you do not strafe it
        const rd = this.mount && this.ride ? this.ride : null, sg = rd ? Math.sign(rd.speed) : 0;
        const stM = this.mount ? st * 0.25 : st, dx0 = rd ? rd.dx * sg : fx * fw + rx * stM, dz0 = rd ? rd.dz * sg : fz * fw + rz * stM, dl0 = Math.hypot(dx0, dz0);
        let slopeT = 1;
        if (this.grounded && this.structures.floorHeight(pos.x, pos.z, pos.y - this.eye) < groundH(pos.x, pos.z) + 0.05) {
          const e = 0.7, gx = (groundH(pos.x + e, pos.z) - groundH(pos.x - e, pos.z)) / (2 * e), gz = (groundH(pos.x, pos.z + e) - groundH(pos.x, pos.z - e)) / (2 * e), gm = Math.hypot(gx, gz);
          this.slopeDeg = Math.atan(gm) * 57.2958;
          if (dl0 > 0.05) { const sAlong = (gx * dx0 + gz * dz0) / dl0; slopeT = sAlong > 0 ? clamp(1 - 0.62 * sAlong, 0.22, 1) : 1 + 0.3 * clamp(-sAlong, 0, 0.7); }
          if (gm > 1.45) { const k = clamp((gm - 1.45) / 0.5, 0, 1) * 7 * dt; this.vel.x -= gx / gm * k; this.vel.z -= gz / gm * k; }
        } else this.slopeDeg = 0;
        this.slopeMul += (slopeT - this.slopeMul) * (1 - Math.exp(-dt * 6));
        const sp = (rd ? Math.abs(rd.speed) : this.mount ? (wantRun ? 12.5 : fw < 0 ? 2.2 : 5.0) : crouching ? 1.9 : wantRun ? 6.6 : 3.7) * wade * (this.mount ? 0.5 + 0.5 * this.slopeMul : this.slopeMul * (this.loadMul || 1) * (wantRun ? this.stamRun || 1 : (this.stamRun || 1) < 1 ? 0.92 : 1));
        const tx = dx0 * sp, tz = dz0 * sp;
        const a = (1 - Math.exp(-dt * (rd ? 7 : this.mount ? 2.4 : this.grounded ? 11 : 1.6))) * (this.stun > 0 ? 0.18 : 1);
        this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a;
        if (this.grounded && (wantJump) && !crouching && !this.mount) { this.vel.y = 5.4 * (this.depth > 0.4 ? 0.8 : 1); this.grounded = false; }
        this.vel.y -= 17 * dt;
        // horizontal move in sub-steps
        const dist = Math.hypot(this.vel.x, this.vel.z) * dt, n = Math.max(1, Math.ceil(dist / 0.22));
        for (let s = 0; s < n; s++) {
          const mx = this.vel.x * dt / n, mz = this.vel.z * dt / n;
          let nx = pos.x + mx, nz = pos.z + mz;
          const fy = pos.y - this.eye;
          // slope limiting (only on the ground)
          if (this.grounded) {
            const gOld = Math.max(groundH(pos.x, pos.z), this.structures.floorHeight(pos.x, pos.z, fy));
            const gNew = Math.max(groundH(nx, nz), this.structures.floorHeight(nx, nz, fy));
            const run = Math.hypot(mx, mz) || 1e-6;
            if ((gNew - gOld) / run > 1.15 && gNew - gOld > 0.35) {
              // try sliding along either axis
              const gx = Math.max(groundH(pos.x + mx, pos.z), this.structures.floorHeight(pos.x + mx, pos.z, fy));
              const gz = Math.max(groundH(pos.x, pos.z + mz), this.structures.floorHeight(pos.x, pos.z + mz, fy));
              const okx = Math.abs(mx) > 1e-7 && (gx - gOld) / Math.abs(mx) < 1.15, okz = Math.abs(mz) > 1e-7 && (gz - gOld) / Math.abs(mz) < 1.15;
              nx = okx ? pos.x + mx : pos.x; nz = okz ? pos.z + mz : pos.z;
              if (!okx) this.vel.x *= 0.5; if (!okz) this.vel.z *= 0.5;
            }
          }
          const p = { x: nx, z: nz };
          this._collideTrees(p, fy); this.structures.collide(p, RADIUS, fy);
          pos.x = p.x; pos.z = p.z;
        }
        // vertical
        const g1 = groundH(pos.x, pos.z);
        const fl1 = this.structures.floorHeight(pos.x, pos.z, pos.y - this.eye);
        const ground1 = Math.max(g1, fl1);
        let feet = pos.y - this.eye + this.vel.y * dt;
        const stick = this.mount ? Math.max(0.55, 0.3 + hSpeed * dt * 2) : 0.55;
        if (this.grounded && this.vel.y <= 0 && feet - ground1 < stick && feet > ground1 - 0.9) feet = ground1;   // stick to slopes / stairs
        if (feet <= ground1) {
          if (!this.grounded && this.vel.y < -4.5) { this.onLand(-this.vel.y, this._surface(pos.x, pos.z, g1, fl1 > g1)); this.dipV = (this.dipV || 0) - Math.min(2.6, -this.vel.y * 0.16); }      // the knees take the landing: the view dips and comes back (camera only)
          if (!this.grounded && this.depth > 0.3 && this.vel.y < -2) this.onSplash(-this.vel.y);
          feet = ground1; this.vel.y = 0; this.grounded = true;
        } else this.grounded = false;
        pos.y = feet + this.eye;
        hSpeed = Math.hypot(this.vel.x, this.vel.z);
        this.surface = this._surface(pos.x, pos.z, g1, fl1 > g1 + 0.02);
        // footsteps
        if (this.grounded && hSpeed > 0.8) {
          this.stepDist += hSpeed * dt;
          const stride = crouching ? 1.4 : wantRun ? 2.3 : 1.75;
          if (this.stepDist > stride) { this.stepDist = 0; this.onStep(this.surface, clamp(hSpeed / 6.6, 0.3, 1.2), crouching); }
        }
      }
    }
    this.speed = hSpeed;
    // world limit
    { const L = this.limit, dx = pos.x - L.x, dz = pos.z - L.z, r = Math.hypot(dx, dz); if (r > L.r) { pos.x = L.x + dx * L.r / r; pos.z = L.z + dz * L.r / r; } }

    // water / camera state
    if (this.mode !== 'fly') {
      const wl = waterSurface(pos.x, pos.z); this.waterLevel = wl;
      this.underwater = wl > -1e8 && pos.y < wl - 0.02;
    } else { const wl = waterSurface(pos.x, pos.z); this.underwater = wl > -1e8 && pos.y < wl; }

    // ---- camera feel
    const moving = this.grounded && hSpeed > 0.6;
    this.bobAmp += ((moving ? clamp(hSpeed / 6.6, 0.25, 1) : 0) - this.bobAmp) * (1 - Math.exp(-dt * 8));
    this.bobT += dt * (6 + hSpeed * 0.9);
    const bobK = this.mount ? 0 : 1, bobY = Math.sin(this.bobT * 2) * 0.032 * this.bobAmp * bobK, bobX = Math.cos(this.bobT) * 0.022 * this.bobAmp * bobK;      // on horseback the view rides level: no footstep bob
    this.sprintAmt += ((wantRun && hSpeed > 4.5 ? 1 : 0) - this.sprintAmt) * (1 - Math.exp(-dt * 5));
    this.fov = this.baseFov + 7 * this.sprintAmt + (this.mode === 'fly' ? 3 * Math.min(1, hSpeed / 40) : 0) + (this.mount ? 10 * Math.min(1, Math.max(0, (hSpeed - 7) / 8)) : 0);   // a racing gallop widens the view
    { const zt = this.zoomFov > 0 ? 1 : 0; this.zoomK += (zt - this.zoomK) * (1 - Math.exp(-dt * 14)); if (this.zoomK > 0.002) this.fov = this.fov + (this.zoomFov - this.fov) * this.zoomK; }
    this.roll += (-st * 0.012 - this.roll) * (1 - Math.exp(-dt * 6));
    const cam = this.camera;
    { const d0 = this.dip || 0, v0 = (this.dipV || 0) + (-d0 * 120 - (this.dipV || 0) * 14) * dt; this.dipV = v0; this.dip = Math.max(-0.28, Math.min(0.05, d0 + v0 * dt)); }
    cam.position.set(pos.x + rx * bobX, pos.y + bobY + (this.thirdK > 0.5 ? 0 : this.dip), pos.z + rz * bobX);
    if (this.mount && this.ride && (this.thirdK || 0) < 0.99) { const f = 1 - (this.thirdK || 0); cam.position.x += this.ride.dx * 0.3 * f; cam.position.z += this.ride.dz * 0.3 * f; cam.position.y += 0.5 * f; }   // first person in the saddle: sit tall enough to see over the horse's neck
    let kp = 0, kr = 0;
    // in the saddle a landing is felt in first person too: the view sinks with the horse and nods forward, then comes back up
    if (this.mount && this.rideDip && (this.thirdK || 0) < 0.99) { const f = 1 - (this.thirdK || 0); cam.position.y -= this.rideDip * 0.75 * f; kp -= this.rideDip * 0.22 * f; }
    if (this.knockT > 0) { this.knockT -= dt; const T = this.knockD || 1, u = 1 - Math.max(0, this.knockT) / T, k = u < 0.12 ? u / 0.12 : u > 0.5 ? Math.max(0, (1 - u) / 0.5) : 1, e = k * k * (3 - 2 * k); cam.position.y -= 0.72 * e; kp = 0.26 * e; kr = (this.knockS || 1) * 0.38 * e; }      // knocked down: the view drops, tips over and looks up at what did it, then you get back up
    cam.rotation.set(this.pitch + kp, this.yaw, this.roll + kr, 'YXZ');
    // third person: the camera pulls back over the right shoulder (and never goes under the ground)
    this.thirdK = (this.thirdK || 0) + ((this.third ? 1 : 0) - (this.thirdK || 0)) * Math.min(1, dt * 7);
    if (this.thirdK > 0.01) { const k = this.thirdK, cp = Math.cos(this.pitch), fx = -Math.sin(this.yaw) * cp, fy = Math.sin(this.pitch), fz = -Math.cos(this.yaw) * cp; const gal = this.mount ? Math.min(1, Math.max(0, (hSpeed - 7) / 7)) : 0; let B = (this.mount ? 6.2 + 1.2 * gal : 3.7) * k; if (this.structures && this.structures.collide) { const q = { x: 0, z: 0 }; for (let d = 0.6; d <= 3.7 * k + 0.01; d += 0.35) { q.x = pos.x - fx * d; q.z = pos.z - fz * d; const qx = q.x, qz = q.z; this.structures.collide(q, 0.3, pos.y - fy * d - 0.6); if (Math.abs(q.x - qx) + Math.abs(q.z - qz) > 0.02) { B = Math.max(0.3, d - 0.5); break; } } } const sh = this.mount ? 0 : 0.55, up = this.mount ? 1.35 - 0.35 * gal : 0.45, ph = this.mount ? (this.mount.ph || 0) : 0, bob = this.mount ? Math.sin(ph * Math.PI * 4) * (0.018 + 0.03 * gal) * k : 0;
      cam.position.x += -fx * B + Math.cos(this.yaw) * sh * k; cam.position.y += -fy * B + up * k + bob; cam.position.z += -fz * B - Math.sin(this.yaw) * sh * k;
      if (this.mount) { cam.rotateX(-0.2 * k); cam.rotateZ(Math.sin(ph * Math.PI * 2) * 0.004 * gal * k); }
      // the jump camera: as the horse leaves the ground the view swings out wide to one side and drops low, so you watch the whole leap
      // side-on (knees up, hind legs out behind), then it comes back in behind you as the hooves touch down
      if (this.mount && this.rideDip) cam.position.y -= this.rideDip * 0.8 * this.thirdK;
      this.jumpCamK = (this.jumpCamK || 0) + ((this.mount && this.jumpCam ? 1 : 0) - (this.jumpCamK || 0)) * Math.min(1, dt * (this.jumpCam ? 3.2 : 1.8));
      if (this.mount && this.jumpCamK > 0.01) { const J = this.jumpCamK, e = J * J * (3 - 2 * J), a2 = this.yaw - 0.9 * e, d2 = B * (1 - 0.22 * e) + 1.2 * e, ox = Math.sin(a2) * d2, oz = Math.cos(a2) * d2;
        const tx = pos.x + ox, ty = pos.y + up * k - 1.5 * e, tz = pos.z + oz;
        _jq.copy(cam.quaternion); cam.position.x += (tx - cam.position.x) * e; cam.position.y += (ty - cam.position.y) * e; cam.position.z += (tz - cam.position.z) * e;
        cam.lookAt(pos.x - fx * 1.2, pos.y - 0.9, pos.z - fz * 1.2); _jq2.copy(cam.quaternion); cam.quaternion.copy(_jq).slerp(_jq2, e); }
      if (this.groundAt) { const gy = this.groundAt(cam.position.x, cam.position.z) + 0.35; if (cam.position.y < gy) cam.position.y = gy; } }
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    const dark = (this.night || 0) > 0.45; if (!dark) this.flashOff = false;                 // the torch comes on by itself when night falls (F switches it off)
    const tgt = (this.manualTorch ? this.flash : this.flash || (dark && !this.flashOff)) ? 38 : 0; this.spot.intensity += (tgt - this.spot.intensity) * (1 - Math.exp(-dt * 20));
    cam.updateMatrixWorld();
  }
}
let _t = 0; export const setPlayerTime = (t) => { _t = t; }; const U_TIME = () => _t;
