// A path of small golden lights on the ground that runs from your feet toward the goal you are tracking: look down and follow it.
import * as THREE from 'three';

export function makeTrail(scene, groundH, n = 14) {
  const geo = new THREE.CircleGeometry(0.16, 12).rotateX(-Math.PI / 2), dots = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0, depthWrite: false, fog: false })); m.renderOrder = 4; m.visible = false; scene.add(m); dots.push(m); }
  let ph = 0, shown = 0;
  return {
    update(dt, player, target) {
      const p = player.pos, dx = target ? target.x - p.x : 0, dz = target ? target.z - p.z : 0, d = Math.hypot(dx, dz);
      const want = target && d > 14 && !player.seated ? 1 : 0; shown += (want - shown) * Math.min(1, dt * 3);
      if (shown < 0.02) { for (const m of dots) m.visible = false; return; }
      ph = (ph + dt * 1.6) % 1; const ux = dx / (d || 1), uz = dz / (d || 1), STEP = 2.6;
      for (let i = 0; i < n; i++) {
        const s = 3 + (i + ph) * STEP, m = dots[i]; if (s > d - 4) { m.visible = false; continue; }
        const x = p.x + ux * s, z = p.z + uz * s, y = groundH(x, z) + 0.12, k = (i + ph) / n;
        m.visible = true; m.position.set(x, y, z); m.scale.setScalar(1.25 - k * 0.6); m.material.opacity = shown * 0.85 * Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k * k);
      }
    },
  };
}
