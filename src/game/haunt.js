// Supernatural haunting of the dark jungle: whispers, footsteps, a tall watcher that peeks from behind trees, "something is behind you"
// moments and the occasional jump scare. Dread builds up while the player lingers in dark woods, caves and the old graveyard.
import * as THREE from 'three';
import { world, groundH, HALF, CELL, W } from './world.js';
import { Parts } from './structures.js';
import { clamp, smoothstep } from './noise.js';

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2, KEY = 'verdant.horror';

const UT = { value: 0 };
/** sway for the shroud, rags and hair: grows towards the loose ends, so the head and torso stay put */
function wobble(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = UT;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float wh = transformed.y; float wl = max(smoothstep(1.7, 0.1, wh), 0.45 * smoothstep(2.7, 2.0, wh));
      transformed.x += (sin(uT * 2.1 + wh * 5.0 + position.z * 9.0) + 0.5 * sin(uT * 4.7 + wh * 11.0)) * 0.085 * wl;
      transformed.z += (cos(uT * 1.7 + wh * 4.0 + position.x * 9.0) + 0.5 * sin(uT * 3.9 + wh * 9.0)) * 0.085 * wl;`);
  };
}
export function buildFigure() {
  const P = new Parts(), V3 = THREE.Vector3, rr = (a, b) => a + Math.random() * (b - a);
  const T = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(1, 1, 1));
  const put = (key, g, mx) => { if (mx) g.applyMatrix4(mx); P.add(key, g); };
  // ---- tattered shroud: ragged strips that hang from the waist and sway
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + rr(-0.1, 0.1), h = rr(0.85, 1.55), w = rr(0.2, 0.3), g = new THREE.PlaneGeometry(w, h, 1, 7); g.translate(0, -h / 2, 0);
    const ps = g.attributes.position; for (let k = 0; k < ps.count; k++) { const t = -ps.getY(k) / h; ps.setX(k, ps.getX(k) * (1 - 0.78 * t * t) + Math.sin(t * 7 + i) * 0.03 * t); ps.setZ(k, Math.sin(t * 5 + i * 2) * 0.04 * t); }
    g.rotateX(-rr(0.1, 0.32)); g.rotateY(a); put('b', g, T(Math.sin(a) * 0.15, rr(1.5, 1.72), Math.cos(a) * 0.15));
  }
  // ---- hunched torso, shoulders, neck
  put('b', new THREE.CylinderGeometry(0.19, 0.11, 0.8, 8), T(0, 1.9, 0.02, 0.28));
  put('b', new THREE.BoxGeometry(0.7, 0.1, 0.16), T(0, 2.22, 0.1, 0.28));
  put('b', new THREE.CylinderGeometry(0.04, 0.06, 0.34, 6), T(0, 2.4, 0.16, 0.7));
  // ribs peek out of the rotted chest
  for (let r = 0; r < 5; r++) put('k', new THREE.TorusGeometry(0.15 - r * 0.008, 0.011, 4, 10, Math.PI).rotateX(Math.PI / 2), T(0, 1.58 + r * 0.1, 0.06 + r * 0.01, 0.28));
  // ---- long reaching arms with bony claws
  for (const s of [-1, 1]) {
    const L = 1.45, th = -0.95 - s * 0.08, ph = s * 0.17;
    const arm = new THREE.CylinderGeometry(0.032, 0.045, L, 6); arm.translate(0, -L / 2, 0); put('b', arm, T(s * 0.34, 2.12, 0.1, th, 0, ph));
    const hand = new THREE.SphereGeometry(0.05, 6, 5).scale(1, 1.3, 0.6); hand.translate(0, -L - 0.03, 0); hand.applyMatrix4(T(s * 0.34, 2.12, 0.1, th, 0, ph)); P.add('k', hand);
    for (let f = 0; f < 5; f++) {
      const fl = rr(0.3, 0.42) * (f === 0 ? 0.8 : 1), fg = new THREE.ConeGeometry(0.011, fl, 4).rotateX(Math.PI); fg.translate(0, -fl / 2, 0);
      fg.applyMatrix4(T((f - 2) * 0.026, -L - 0.07, 0, 0, 0, (f - 2) * 0.1 + rr(-0.05, 0.05))); fg.applyMatrix4(T(s * 0.34, 2.12, 0.1, th, 0, ph)); P.add('k', fg);
    }
  }
  // ---- skull
  const hx = (g, x, y, z, rx = 0, rz = 0) => put('k', g, T(x, y, z, rx, 0, rz));
  hx(new THREE.SphereGeometry(1, 12, 10).scale(0.14, 0.205, 0.155), 0, 2.64, 0.2, 0.32);
  hx(new THREE.SphereGeometry(1, 8, 6).scale(0.09, 0.05, 0.07), 0, 2.53, 0.3, 0.3);
  const jaw = new THREE.ConeGeometry(0.095, 0.4, 6).rotateX(Math.PI).scale(1, 1, 0.55); jaw.translate(0, -0.2, 0); hx(jaw, 0, 2.5, 0.25, -0.5);
  for (let t = -3; t <= 3; t++) { hx(new THREE.ConeGeometry(0.009, 0.05, 4).rotateX(Math.PI), t * 0.018, 2.5, 0.318 - Math.abs(t) * 0.006, 0.3); hx(new THREE.ConeGeometry(0.008, 0.045, 4), t * 0.016, 2.31, 0.38 - Math.abs(t) * 0.005, -0.4); }
  // black voids: eye sockets, nose and the gaping mouth (dark part of the mesh, so they sit in front of the pale bone)
  for (const s of [-1, 1]) put('b', new THREE.SphereGeometry(1, 8, 6).scale(0.052, 0.078, 0.04), T(s * 0.062, 2.68, 0.337, 0.32, 0, s * 0.35));
  put('b', new THREE.ConeGeometry(0.02, 0.07, 3).rotateX(Math.PI), T(0, 2.585, 0.366, 0.32));
  put('b', new THREE.SphereGeometry(1, 8, 6).scale(0.052, 0.12, 0.045), T(0, 2.42, 0.33, -0.2));
  // lank hair that drapes over one side of the face
  for (let h = 0; h < 14; h++) { const a = rr(-1.2, 1.2) + Math.PI, hl = rr(0.5, 1.15), hg = new THREE.CylinderGeometry(0.004, 0.009, hl, 3); hg.translate(0, -hl / 2, 0); put('b', hg, T(Math.sin(a) * 0.15 + rr(-0.03, 0.03), 2.78 - Math.abs(Math.sin(a)) * 0.08, Math.cos(a) * 0.14 + 0.15, 0.1, 0, rr(-0.1, 0.1))); }
  const mat = new THREE.MeshStandardMaterial({ color: 0x040507, roughness: 1, emissive: 0x141a24, transparent: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  const bmat = new THREE.MeshStandardMaterial({ color: 0xa8b0aa, roughness: 0.85, emissive: 0x242c30, transparent: true, opacity: 0, fog: false });
  wobble(mat); wobble(bmat);
  const body = P.mesh('b', mat, false), bone = P.mesh('k', bmat, false), root = new THREE.Group(); root.add(body, bone);
  body.onBeforeRender = () => { UT.value = performance.now() / 1000; };
  const emat = new THREE.MeshBasicMaterial({ color: 0xe4f2ff, transparent: true, opacity: 0, fog: false });
  const gc = document.createElement('canvas'); gc.width = gc.height = 64; const gx = gc.getContext('2d'), gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(210,235,255,0.55)'); gr.addColorStop(1, 'rgba(120,170,255,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64);
  const gmat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const eyes = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), emat); m.position.set(s * 0.062, 2.68, 0.352); root.add(m); const sp = new THREE.Sprite(gmat); sp.scale.set(0.5, 0.5, 1); sp.position.copy(m.position); sp.position.z += 0.04; root.add(sp); return m; });
  root.visible = false; root.traverse((o) => { o.frustumCulled = false; });
  return { root, mat, bmat, emat, eyes, set(o) { mat.opacity = o; bmat.opacity = o; emat.opacity = Math.min(1, o * 1.2); gmat.opacity = Math.min(1, o * 0.95); root.visible = o > 0.01; } };
}

function faceCanvas() {
  const cv = document.createElement('canvas'); cv.width = 480; cv.height = 480; const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 480, 480);
  const g = c.createRadialGradient(240, 230, 20, 240, 240, 250); g.addColorStop(0, '#d8dcd6'); g.addColorStop(0.55, '#8d928c'); g.addColorStop(1, '#000'); c.fillStyle = g;
  c.beginPath(); c.ellipse(240, 240, 150, 215, 0, 0, TAU); c.fill();
  c.fillStyle = '#050505'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(240 + s * 62, 200, 34, 52, s * 0.15, 0, TAU); c.fill(); }
  c.fillStyle = '#e8f4ff'; for (const s of [-1, 1]) { c.beginPath(); c.arc(240 + s * 62, 208, 6, 0, TAU); c.fill(); }
  c.fillStyle = '#080808'; c.beginPath(); c.moveTo(240, 258); c.lineTo(222, 305); c.lineTo(258, 305); c.closePath(); c.fill();
  c.beginPath(); c.ellipse(240, 372, 72, 62, 0, 0, TAU); c.fill();
  c.strokeStyle = '#cfd2cc'; c.lineWidth = 5; for (let i = -5; i <= 5; i++) { c.beginPath(); c.moveTo(240 + i * 12, 318); c.lineTo(240 + i * 12 + (i % 2) * 3, 336); c.stroke(); c.beginPath(); c.moveTo(240 + i * 12, 426); c.lineTo(240 + i * 12, 408); c.stroke(); }
  for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(0,0,0,${0.1 + Math.random() * 0.25})`; c.fillRect(Math.random() * 480, Math.random() * 480, 2 + Math.random() * 60, 1 + Math.random() * 2); }
  return cv.toDataURL('image/jpeg', 0.8);
}

export function makeHaunt(game) {
  const { scene, camera, player, grid, audio } = game, V = THREE.Vector3;
  const fig = buildFigure(); scene.add(fig.root);
  let lv = 0; try { const s = localStorage.getItem(KEY); if (s !== null) lv = clamp(parseFloat(s), 0, 1); } catch (e) { /* storage unavailable */ }
  const H = { level: lv, E: 0, shake: 0, mode: 'none', figure: fig };
  let modeT = 0, seenT = 0, op = 0, opT = 0, peekCd = 8, cueCd = 5, scareCd = 70, hbT = 0, hbPulse = 0, lastDim = 0, side = 1, behindCd = 40, flashT = 0, faceT = 0, scareScale = 1, lean = 0;
  const pos = new V(), rnd = Math.random;
  H.setLevel = (l) => { H.level = l; try { localStorage.setItem(KEY, String(l)); } catch (e) { /* ignore */ } if (!l) H.hide(); };
  H.hide = () => { H.mode = 'none'; op = 0; opT = 0; fig.set(0); H.E *= 0.3; };
  H.calm = (k = 0.35) => { H.E *= k; peekCd = 40; scareCd = Math.max(scareCd, 120); };
  const forestAt = (x, z) => { const i = Math.round((x + HALF) / CELL), j = Math.round((z + HALF) / CELL); return world.ctrl[(clamp(j, 0, W - 1) * W + clamp(i, 0, W - 1)) * 4] / 255; };
  const fwd = () => { const y = player.yaw; return [-Math.sin(y), -Math.cos(y)]; };
  const dirTo = (x, z) => { const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz) || 1, f = fwd(); return { d, dot: (dx * f[0] + dz * f[1]) / d, dx, dz }; };
  const SCARE_IMG = (() => { try { return faceCanvas(); } catch (e) { return ''; } })();
  if (SCARE_IMG && $('scare')) $('scare').style.backgroundImage = `url(${SCARE_IMG})`;

  /** A spot just behind a tree trunk 22-44 m away (in or just outside the field of view). */
  function peekSpot(minD, maxD) {
    const px = player.pos.x, pz = player.pos.z, f = fwd(), base = Math.atan2(f[1], f[0]);
    for (let n = 0; n < 18; n++) {
      const wide = rnd() < 0.6 ? 0.9 : 1.6, a = base + (rnd() * 2 - 1) * wide, d = minD + rnd() * (maxD - minD), x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
      if (forestAt(x, z) < 0.3 || groundH(x, z) < 1.8) continue;
      const tr = grid.nearest(x, z, 9); if (!tr) continue;
      let ux = tr.x - px, uz = tr.z - pz; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      const sd = rnd() < 0.5 ? -1 : 1, fx = tr.x + ux * 0.5 - uz * 0.46 * sd, fz = tr.z + uz * 0.5 + ux * 0.46 * sd, dd = Math.hypot(fx - px, fz - pz);
      if (dd < minD * 0.8 || dd > maxD * 1.15) continue;
      side = sd; return { x: fx, z: fz, tx: tr.x, tz: tr.z };
    }
    return null;
  }
  function place(x, z, scale = 1) { pos.set(x, groundH(x, z), z); fig.root.position.copy(pos); fig.root.scale.setScalar(scale); face(); }
  function face() { fig.root.rotation.y = Math.atan2(player.pos.x - fig.root.position.x, player.pos.z - fig.root.position.z); }
  function fadeTo(o, dur = 0.5) { opT = o; H._fs = Math.abs(o - op) / Math.max(0.05, dur); }
  function cue(E) {
    const pan = (rnd() * 2 - 1) * 0.9, k = 0.5 + 0.7 * E, r = rnd();
    if (r < 0.38) audio.whisper(pan, k); else if (r < 0.62) { for (let i = 0; i < 3; i++) setTimeout(() => audio.foot(pan * (1 - i * 0.2), 0.7 * k), 380 * i); }
    else if (r < 0.8) audio.snap(pan, k); else audio.breath(pan * 0.5, k);
  }
  function stinger(k = 1, shake = 0.1) { audio.stinger(k); H.shake = Math.max(H.shake, shake); flashT = 0.35; H.E = Math.max(0, H.E - 0.42); }

  function doScare(kind) {
    if (kind === 'figure') { const f = fwd(), px = player.pos.x, pz = player.pos.z; place(px + f[0] * 5.4, pz + f[1] * 5.4, 1.1); H.mode = 'scare'; modeT = 0; fadeTo(1, 0.05); op = 0.6; fig.set(op); fig.emat.color.setHex(0xffffff); stinger(1.1, 0.14); }
    else { faceT = 0.5; stinger(1, 0.1); }
  }
  H.flashFace = (t = 0.4, shake = 0.14) => { faceT = Math.max(faceT, t); stinger(1, shake); };
  H.trigger = (kind) => { H.hide(); doScare(kind); };
  H.update = (dt, t, st) => {
    const lvl = H.level; let dark = 0;
    { const sc = H.mode === 'scare'; if (sc !== H._em) { H._em = sc; fig.mat.emissive.setHex(sc ? 0x38424f : 0x141a24); } }
    const px = player.pos.x, pz = player.pos.z, onFoot = !st.seated && !st.dead;
    if (st.dim !== lastDim) { lastDim = st.dim; H.hide(); }
    if (lvl <= 0 || st.paused) { audio.horror(0); if (H.mode !== 'none') H.hide(); $('dread').style.opacity = 0; return; }
    const forest = forestAt(px, pz);
    dark = clamp((forest * (0.5 + 0.5 * st.night + 0.3 * st.weather) - 0.22) * 1.6, 0, 1);
    if (st.caveAmt > 0.5) dark = Math.max(dark, st.caveAmt * 0.65);
    for (const z of st.zones || []) { const d = Math.hypot(px - z.x, pz - z.z); if (d < z.r) dark = Math.max(dark, (z.w + (z.night ? 0.35 * st.night : 0)) * (1 - smoothstep(z.r * 0.55, z.r, d))); }
    if (!onFoot) dark *= 0.25; if (st.boss) dark = 0;
    H.dark = dark;
    H.E = clamp(H.E + (dark > 0.3 ? dark * 0.07 * (0.5 + 0.5 * lvl) : -0.12) * dt, 0, 1);
    const E = H.E;
    audio.horror(clamp(E * 1.1, 0, 1) * (st.paused ? 0 : 1));
    // ---- unseen cues
    cueCd -= dt; if (cueCd <= 0 && E > 0.1 && dark > 0.25 && onFoot) { cue(E); cueCd = (6 + rnd() * 9) / (0.6 + E); }
    // ---- heartbeat + vignette
    hbT -= dt; hbPulse = Math.max(0, hbPulse - dt * 2.2);
    if (E > 0.45 && onFoot) { if (hbT <= 0) { audio.heartbeat(0.35 + 0.6 * E); hbPulse = 1; hbT = 1.15 - 0.5 * E; } }
    $('dread').style.opacity = (clamp((E - 0.1) * 0.75, 0, 0.62) + hbPulse * 0.14 * E).toFixed(3);
    flashT = Math.max(0, flashT - dt); $('flash').style.opacity = flashT > 0.2 ? '0.95' : (flashT / 0.2 * 0.5).toFixed(3);
    faceT = Math.max(0, faceT - dt); $('scare').style.opacity = faceT > 0 ? '1' : '0';
    H.shake = Math.max(0, H.shake - dt * 0.35);
    // ---- fade handling
    if (op !== opT) { const s = (H._fs || 2) * dt; op += clamp(opT - op, -s, s); fig.set(op); }
    peekCd -= dt; scareCd -= dt; behindCd -= dt; modeT += dt;
    const here = H.mode;
    if (here === 'none') {
      if (!onFoot || st.dead) return;
      if (peekCd <= 0 && E > 0.22 && dark > 0.3) {
        const sp = peekSpot(17, 36);
        if (sp) { H.mode = 'peek'; modeT = 0; seenT = 0; lean = 0; place(sp.x, sp.z); fadeTo(0.92, 0.9); audio.breath(dirTo(sp.x, sp.z).dx > 0 ? 0.4 : -0.4, 0.4); }
        else peekCd = 3;
      } else if (E > 0.55 && lvl >= 0.5 && scareCd <= 0 && rnd() < dt / 14) {
        doScare(rnd() < 0.55 ? 'figure' : 'face'); scareCd = (85 + rnd() * 90) / lvl; peekCd = 12;
      } else if (E > 0.5 && behindCd <= 0 && rnd() < dt / 12) {
        const f = fwd(), a = Math.atan2(f[1], f[0]) + Math.PI + (rnd() - 0.5) * 0.7, d = 4.2 + rnd() * 2;
        place(px + Math.cos(a) * d, pz + Math.sin(a) * d, 1); H.mode = 'behind'; modeT = 0; fadeTo(0.9, 0.2); audio.whisper(0, 1.2); setTimeout(() => audio.foot(0, 1), 450); behindCd = (60 + rnd() * 60) / lvl;
      }
      return;
    }
    const f = dirTo(fig.root.position.x, fig.root.position.z);
    face(); fig.root.rotation.z = Math.sin(t * 0.9) * 0.03; fig.root.rotation.x = Math.sin(t * 0.55) * 0.02;
    if (H.mode === 'peek') {
      lean = Math.min(1, lean + dt * 0.12); // leans further out of cover the longer it is watched
      if (f.dot > 0.95 && f.d < 70) seenT += dt; else seenT = Math.max(0, seenT - dt * 0.4);
      if (f.d < 13 || !onFoot) { H.mode = 'gone'; modeT = 0; fadeTo(0, 0.2); peekCd = 10 + rnd() * 10; if (f.d < 13) audio.whisper(f.dx > 0 ? 0.5 : -0.5, 1); }
      else if (seenT > 0.55) { H.mode = 'seen'; modeT = 0; H.E = Math.min(1, E + 0.07); audio.heartbeat(0.7); hbPulse = 1; }
      else if (modeT > 24) { H.mode = 'gone'; modeT = 0; fadeTo(0, 1.2); peekCd = 10 + rnd() * 14; }
    } else if (H.mode === 'seen') {
      if (modeT > 1.3 + rnd() * 0.02) { H.mode = 'gone'; modeT = 0; fadeTo(0, 0.12); audio.whisper(f.dx > 0 ? 0.6 : -0.6, 1.1); peekCd = (14 + rnd() * 18) * (1.5 - E * 0.8); }
    } else if (H.mode === 'scare') {
      if (modeT > 0.5) { H.mode = 'gone'; modeT = 0; fadeTo(0, 0.08); op = 0; fig.set(0); fig.emat.color.setHex(0xe4f2ff); }
    } else if (H.mode === 'behind') {
      if (f.dot > 0.45 && modeT > 1.2) { H.mode = 'gone'; modeT = 0; op = 0; fadeTo(0, 0.05); fig.set(0); stinger(1, 0.12); }   // you turned around: it is gone, and everything shakes
      else if (modeT > 11) { H.mode = 'gone'; modeT = 0; fadeTo(0, 1.0); }
    } else if (H.mode === 'gone') { if (op <= 0.01 || modeT > 1.5) { H.mode = 'none'; fig.set(0); op = 0; opT = 0; } }
  };
  return H;
}
