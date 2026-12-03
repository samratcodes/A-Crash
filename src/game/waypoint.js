// In-world guidance to the tracked goal: a tall light beam you can see from far away, a floating diamond with the
// distance, and when the goal is off-screen the diamond slides to the screen edge with an arrow pointing the way.
import * as THREE from 'three';
import { groundH } from './world.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.max(0, Math.round(d / 5) * 5) + ' m');

export function makeWaypoint(game) {
  const { scene, camera } = game;
  const el = $('wp'), lab = el.querySelector('b'), dst = el.querySelector('small');
  // vertical gradient: bright at the foot, fading to nothing at the top
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128;
  { const x = cv.getContext('2d'), gr = x.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 128); }
  const tex = new THREE.CanvasTexture(cv);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffd24a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), mat); beam.frustumCulled = false; beam.visible = false; beam.renderOrder = 6; scene.add(beam);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 48), ringMat); ring.rotation.x = -Math.PI / 2; ring.frustumCulled = false; ring.visible = false; ring.renderOrder = 6; scene.add(ring);
  const v = new THREE.Vector3(), cMain = new THREE.Color(0xffd24a), cSide = new THREE.Color(0x7fd8ff);
  let a = 0, key = '', gh = 0, ghKey = '', fr = 0;

  const wp = {
    shown: false, edge: false, dist: 0,
    /** show: draw it at all (playing, alive). Called once per frame after the camera has moved. */
    update(dt, t, show) {
      const S = game.story, tg = show && !game.cine && S && S.tracked ? S.tracked() : null;
      if (!tg) { if (wp.shown) { wp.shown = false; a = 0; el.style.opacity = 0; el.style.display = 'none'; beam.visible = false; ring.visible = false; } key = ''; return; }
      if (!wp.shown) { wp.shown = true; el.style.display = 'block'; }
      fr++;
      if (tg.key !== key) { key = tg.key; a = 0; el.classList.toggle('side', !!tg.side); lab.textContent = tg.label; mat.color.copy(tg.side ? cSide : cMain); ringMat.color.copy(mat.color); }
      a += (1 - a) * Math.min(1, dt * 6);
      const cp = camera.position, d = Math.hypot(tg.x - cp.x, tg.z - cp.z); wp.dist = d;
      if (ghKey !== key || fr % 30 === 0) { gh = groundH(tg.x, tg.z); ghKey = key; }
      const ty = (tg.y != null ? tg.y : gh) + 2.6 + clamp(d * 0.012, 0, 8);
      // --- beam: thicker and taller the further away you are; gone when you stand next to it
      const near = clamp((d - 22) / 30, 0, 1), night = game.sky && game.sky.state ? clamp((0.15 - (game.sky.state.e || 0)) / 0.3, 0, 1) : 0;
      const H = 150 + Math.min(d, 1500) * 0.2, r = 1.1 + Math.min(d, 1500) * 0.015;
      beam.visible = near > 0.01; ring.visible = d < 260;
      if (beam.visible) {
        beam.scale.set(r, H, r); beam.position.set(tg.x, Math.min(gh, ty) - 3 + H / 2, tg.z);
        mat.opacity = (0.62 + 0.2 * night + 0.06 * Math.sin(t * 2.2)) * near * a;
      }
      if (ring.visible) { const rr = 2.4 + 0.5 * Math.sin(t * 3); ring.scale.set(rr, rr, rr); ring.position.set(tg.x, gh + 0.35, tg.z); ringMat.opacity = 0.55 * a * clamp((260 - d) / 120, 0, 1); }
      // --- screen marker
      camera.updateMatrixWorld();
      v.set(tg.x, ty, tg.z).project(camera);
      const W = innerWidth, Hh = innerHeight, behind = v.z > 1;
      let nx = v.x, ny = v.y; if (behind) { nx = -nx; ny = -ny; }
      let sx = (nx * 0.5 + 0.5) * W, sy = (-ny * 0.5 + 0.5) * Hh;
      const mx = 58, mt = 84, mb = 132;
      const edge = behind || sx < mx || sx > W - mx || sy < mt || sy > Hh - mb;
      let ang = 0;
      if (edge) {
        const cx = W / 2, cy = Hh / 2; let dx = sx - cx, dy = sy - cy;
        if (behind && Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = Hh;             // straight behind: point down
        if (behind) { const m = Math.max(Math.abs(dx), Math.abs(dy), 1); dx = dx / m * W; dy = dy / m * W; }
        ang = Math.atan2(dy, dx);
        const kx = dx !== 0 ? ((dx > 0 ? W - mx : mx) - cx) / dx : 1e9, ky = dy !== 0 ? ((dy > 0 ? Hh - mb : mt) - cy) / dy : 1e9, k = Math.min(kx, ky);
        sx = cx + dx * k; sy = cy + dy * k;
      }
      if (sx > W - 250 && sy < 340) sy = 340;                                    // never on top of the minimap and the clock
      if (sx < 372 && sy > 180 && sy < Math.min(Hh - 140, 560)) sx = 372;
      if (sx < 330 && sy < 180) sx = 330;                                         // nor on the kill feed                            // nor on the missions panel
      if (edge !== wp.edge) { wp.edge = edge; el.classList.toggle('edge', edge); }
      el.style.setProperty('--ph', ((t * 0.55) % 1).toFixed(3)); el.style.setProperty('--r', ang + 'rad'); el.style.setProperty('--ax', Math.cos(ang) * 30 + 'px'); el.style.setProperty('--ay', Math.sin(ang) * 30 + 'px');
      el.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0)';
      const txt = fmt(d); if (dst.textContent !== txt) dst.textContent = txt;
      el.style.opacity = (edge ? 0.92 : 1) * a * clamp((d - 3) / 10, 0, 1);
    },
  };
  return wp;
}
