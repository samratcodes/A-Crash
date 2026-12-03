// The expedition helicopter: a wreck on the lost island until it is repaired, then a flyable machine (arcade flight model, chase camera,
// rotor audio). It seats the player through the same interface as the ground vehicles (player.seated = {p, v, speed}).
import * as THREE from 'three';
import { groundH } from './world.js';
import { clamp } from './noise.js';
import { buildHeli } from './heli_model.js';

const V3 = THREE.Vector3, $ = (id) => document.getElementById(id);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function makeHeli(game) {
  const { scene, camera, player, audio } = game;
  const out = { mode: 'none', seated: false, kind: 'heli', p: new V3(), v: new V3(), speed: 0, alt: 0, h: 0, rpm: 0, thr: 0, wreck: null, craft: null, site: null, hud: null, near: false, onBoard: null, onExit: null };
  const GR = 0;                                            // skids rest on the terrain
  let yawRate = 0, lookT = 9, tilt = 0, roll = 0, spin = 0, camPos = new V3(), camInit = false, lastGround = 0;
  const base = player.look.bind(player); player.look = (dx, dy) => { base(dx, dy); lookT = 0; };

  // ---- DOM: a tiny flight readout and the shared "E" prompt
  const hud = document.createElement('div'); hud.id = 'heliHud';
  hud.style.cssText = 'position:absolute;right:clamp(14px,3vw,34px);bottom:calc(22px + var(--sb,0px));text-align:right;font:700 13px system-ui,sans-serif;letter-spacing:.14em;color:#eafff2;text-shadow:0 1px 4px #000,0 0 10px #000a;display:none;pointer-events:none;white-space:pre';
  { const h = $('hud'); if (h) h.appendChild(hud); } out.hud = hud;

  // ---- placing the machine at its site (local frame of the ruin: nose along +x)
  out.install = (site) => {
    out.site = site;
    const w = buildHeli({ wreck: true }); w.group.position.set(site.x, site.y, site.z); w.group.rotation.y = -(site.yaw + site.ry); scene.add(w.group); out.wreck = w;
    const c = buildHeli({ wreck: false }); c.group.visible = false; scene.add(c.group); out.craft = c;
    c.group.rotation.order = 'YXZ'; out.mode = 'wreck'; out.home = { x: site.x, y: site.y, z: site.z, h: site.yaw + site.ry };
  };
  out.repair = () => {
    if (!out.site || out.mode !== 'wreck') return;
    out.mode = 'parked'; out.wreck.group.visible = false; out.p.set(out.site.x, out.site.y + GR, out.site.z); out.h = out.home.h; out.v.set(0, 0, 0); out.craft.group.visible = true;
    place();
  };
  /** put the (repaired) machine anywhere: x, z, height above the ground, heading, forward speed */
  out.setState = (x, y, z, h, speed = 0) => {
    out.mode = 'parked'; out.wreck && (out.wreck.group.visible = false); out.craft.group.visible = true;
    out.p.set(x, y, z); out.h = h; out.v.set(Math.cos(h) * speed, 0, Math.sin(h) * speed); out.rpm = 1; yawRate = 0; tilt = roll = 0; camInit = false; lookT = 9; place();
  };
  function place() {
    const g = out.craft.group; g.position.copy(out.p); g.rotation.set(roll, -out.h, tilt, 'YXZ');
  }

  // ---- boarding
  const nearPad = () => out.mode === 'parked' && !out.seated && Math.hypot(out.p.x - player.pos.x, out.p.z - player.pos.z) < 5.5 && Math.abs(out.p.y - (player.pos.y - player.eye)) < 6;
  out.board = () => {
    if (out.seated || out.mode !== 'parked') return false;
    out.seated = true; player.seated = out; player.mode = 'walk'; player.vel.set(0, 0, 0); player.keys.clear(); player.yaw = -out.h - Math.PI / 2; player.pitch = -0.16; lookT = 9; camInit = false;
    if (game.weapons) game.weapons.setTrigger(false);
    hud.style.display = 'block'; if (out.onBoard) out.onBoard(); return true;
  };
  out.exit = (force) => {
    if (!out.seated) return;
    const gh = groundH(out.p.x, out.p.z);
    if (!force && (out.p.y - gh > 1.4 || out.speed > 4)) { game.ui && game.ui.say('Land first. Hold C to descend.'); return; }
    if (force && out.p.y - gh > 0.5) { out.p.y = gh; out.v.set(0, 0, 0); place(); }
    const side = out.h + Math.PI / 2, x = out.p.x + Math.cos(side) * 3.6, z = out.p.z + Math.sin(side) * 3.6;
    out.seated = false; player.seated = null; player.teleport(x, z, player.yaw); player.pitch = 0; player.vel.set(0, 0, 0); player.keys.clear();
    camera.fov = player.fov; camera.updateProjectionMatrix(); hud.style.display = 'none'; game.heliAudio = null; if (out.onExit) out.onExit();
  };
  // capture phase: runs before the ground-vehicle handler, so stepping out of a jeep next to the helicopter does not also board it
  addEventListener('keydown', (e) => {
    if (e.repeat || !player.active || game.dead || !(e.code === 'Enter' || e.code === 'NumpadEnter')) return;
    if (out.seated) out.exit(); else if (!player.seated && nearPad()) out.board();
  }, true);

  // ---- per frame (runs right after the player and vehicles, so the camera written here is final)
  const _d = new V3(), P = { x: 0, z: 0 };
  out.update = (dt, t) => {
    const prompt = $('prompt');
    // the intact machine and the wreck are only worth drawing near the player
    if (out.mode === 'wreck' && out.wreck) { const d = Math.hypot(out.home.x - player.pos.x, out.home.z - player.pos.z); out.wreck.group.visible = d < 700; }
    if (out.site && out.site.box) { const b = out.site.box, home = Math.hypot(out.p.x - out.home.x, out.p.z - out.home.z) < 3 && out.p.y - out.home.y < 1.2 && !out.seated; b.top = (out.mode === 'wreck' || (out.mode === 'parked' && home)) ? out.site.y + 2.8 : -1e9; }
    if (out.mode === 'parked' && out.craft) out.craft.group.visible = Math.hypot(out.p.x - player.pos.x, out.p.z - player.pos.z) < 900 || out.seated;
    if (out.mode !== 'parked') { out.near = false; return; }
    const R = out.craft;
    if (!out.seated) {
      // parked: the rotor winds down, and a prompt appears when the player is next to it
      out.rpm = Math.max(0, out.rpm - dt * 0.25); spin += dt * 40 * out.rpm; R.rotor.rotation.y = spin; R.trotor.rotation.z = spin * 1.6; place();
      const near = nearPad(); out.near = near;
      if (prompt && dt > 0) { if (near && !player.underwater) { prompt.classList.remove('hidden'); if (prompt.dataset.h !== '1') { prompt.dataset.h = '1'; prompt.innerHTML = '<b>Enter</b> Board the helicopter'; } } else if (prompt.dataset.h === '1') { prompt.dataset.h = ''; prompt.classList.add('hidden'); } }
      out.speed = 0; out.alt = out.p.y - groundH(out.p.x, out.p.z);
      return;
    }
    if (prompt && prompt.dataset.h === '1') { prompt.dataset.h = ''; prompt.classList.add('hidden'); }
    if (dt <= 0) return;
    dt = Math.min(dt, 0.05);
    const K = player.keys, T = player.touch || { mx: 0, mz: 0, jump: false, run: false };
    const fw = ((K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0)) - clamp(T.mz || 0, -1, 1);
    const yi = ((K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0)) + clamp(T.mx || 0, -1, 1);
    const up = K.has('Space') || T.jump, down = K.has('KeyC') || K.has('ControlLeft') || K.has('KeyX'), boost = K.has('ShiftLeft') || K.has('ShiftRight') || T.run;
    // engine spin-up: no lift until the rotor is turning at speed
    out.rpm = Math.min(1, out.rpm + dt * 0.42); const lift = clamp((out.rpm - 0.82) / 0.16, 0, 1);
    const gh = Math.max(groundH(out.p.x, out.p.z), groundH(out.p.x + 2.4, out.p.z), groundH(out.p.x - 2.4, out.p.z), groundH(out.p.x, out.p.z + 2.4), groundH(out.p.x, out.p.z - 2.4)) + GR;
    const grounded = out.p.y <= gh + 0.06, hov = out.p.y - gh;
    out.alt = out.p.y - groundH(out.p.x, out.p.z);
    // heading
    yawRate += (yi * 1.15 * lift - yawRate) * (1 - Math.exp(-dt * 3.2)); out.h += yawRate * dt;
    // horizontal: forward thrust along the heading, floaty acceleration, stronger drag when nothing is pressed
    const maxV = boost ? 62 : 34, fx = Math.cos(out.h), fz = Math.sin(out.h);
    const wantF = fw * maxV * lift * (grounded && !up ? 0.0 : 1) * (hov < 1.2 && fw > 0 ? 0.55 : 1);
    const k = 1 - Math.exp(-dt * (Math.abs(fw) > 0.05 ? 0.9 : 0.55));
    out.v.x += (fx * wantF - out.v.x) * k; out.v.z += (fz * wantF - out.v.z) * k;
    // vertical
    const wantY = lift * (up ? (boost ? 13 : 9) : down ? -9 : 0) + (1 - lift) * -9;
    out.v.y += (wantY - out.v.y) * (1 - Math.exp(-dt * 2.4));
    out.p.addScaledVector(out.v, dt);
    // terrain: slide along it, a soft floor under the skids; skids hold still when landed
    const gh2 = Math.max(groundH(out.p.x, out.p.z), groundH(out.p.x + 2.4, out.p.z), groundH(out.p.x - 2.4, out.p.z), groundH(out.p.x, out.p.z + 2.4), groundH(out.p.x, out.p.z - 2.4)) + GR;
    if (out.p.y < gh2) { out.p.y = gh2; if (out.v.y < 0) out.v.y = 0; const f = Math.exp(-dt * 4); out.v.x *= f; out.v.z *= f; }
    if (out.p.y > 320) { out.p.y = 320; if (out.v.y > 0) out.v.y = 0; }
    out.speed = Math.hypot(out.v.x, out.v.z); out.thr = clamp(Math.abs(fw) * 0.6 + (up ? 0.6 : 0) + out.speed / 70, 0, 1.2);
    // visual lean: nose down with speed, bank into turns
    const fwdSp = out.v.x * fx + out.v.z * fz, tt = -clamp(fwdSp / 40, -0.4, 1) * 0.2 * lift, rr = clamp(yawRate * 0.28 + (out.v.x * -fz + out.v.z * fx) / 90, -0.4, 0.4);
    tilt += (tt - tilt) * (1 - Math.exp(-dt * 3)); roll += (rr - roll) * (1 - Math.exp(-dt * 3));
    spin += dt * 46 * out.rpm; R.rotor.rotation.y = spin; R.trotor.rotation.z = spin * 1.7; place();
    lastGround = out.p.y - gh2;
    // ---- chase camera
    lookT += dt;
    const idle = lookT > 1.6;
    if (idle) { player.yaw += wrap(-out.h - Math.PI / 2 - player.yaw) * (1 - Math.exp(-dt * 1.4)); player.pitch += (-0.2 - clamp(out.v.y / 60, -0.25, 0.25) - player.pitch) * (1 - Math.exp(-dt * 1.2)); }
    player.pitch = clamp(player.pitch, -1.0, 0.6);
    const cp = Math.cos(player.pitch), dir = _d.set(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
    const sf = clamp(out.speed / 50, 0, 1), dist = 16 + 5 * sf + (boost ? 2 : 0);
    const tx = out.p.x, ty = out.p.y + 2.6, tz = out.p.z;
    const cx = tx - dir.x * dist, cy = ty - dir.y * dist, cz = tz - dir.z * dist;
    const floor = Math.max(groundH(cx, cz), 0) + 1.6, wantY2 = Math.max(cy, floor);
    if (!camInit) { camPos.set(cx, wantY2, cz); camInit = true; } else { const s = 1 - Math.exp(-dt * 14); camPos.x += (cx - camPos.x) * s; camPos.y += (wantY2 - camPos.y) * s; camPos.z += (cz - camPos.z) * s; }
    camera.position.copy(camPos); camera.rotation.set(player.pitch, player.yaw, -roll * 0.35, 'YXZ');
    const fov = player.baseFov + 10 * sf * sf + (boost && out.speed > 30 ? 5 : 0); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
    // when the rotor wash kicks up, rattle the camera a touch on the ground
    if (hov < 1.0 && out.rpm > 0.5) { camera.position.y += (Math.random() - 0.5) * 0.03 * out.rpm; }
    camera.updateMatrixWorld();
    player.pos.set(out.p.x, out.p.y + 1.5, out.p.z); player.speed = out.speed; player.vel.copy(out.v); player.underwater = false; player.depth = 0; player.waterLevel = -1e9;
    player.spot.intensity += (0 - player.spot.intensity) * 0.3;
    game.heliAudio = { rpm: out.rpm, thr: out.thr };
    const kmh = Math.round(out.speed * 3.6);
    hud.textContent = (out.rpm < 0.96 ? 'ROTOR  ' + Math.round(out.rpm * 100) + '%\n' : '') + 'ALT  ' + Math.max(0, Math.round(out.alt)) + ' m   ·   ' + kmh + ' km/h' + (lastGround < 1.2 && out.rpm > 0.9 ? '\nSPACE up · C down · W/S fly · A/D turn · Enter exit when landed' : '');
  };
  out.debug = () => ({ mode: out.mode, seated: out.seated, p: out.p.toArray().map((v) => +v.toFixed(1)), v: out.v.toArray().map((v) => +v.toFixed(1)), rpm: +out.rpm.toFixed(2), alt: +out.alt.toFixed(1), h: +out.h.toFixed(2) });
  return out;
}
