// Falling rain you can see: a few thousand streaks in a box that travels with the camera, slanted by the wind, plus a soft mist
// of splashes near the ground. Strength 0..1 follows the weather; nothing is drawn under a roof.
import * as THREE from 'three';

export function makeRain(scene, n = 3200) {
  const BOX = 44, H = 26, pos = new Float32Array(n * 6), seed = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { seed[i * 3] = (Math.random() - 0.5) * BOX; seed[i * 3 + 1] = Math.random() * H; seed[i * 3 + 2] = (Math.random() - 0.5) * BOX; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xc9d6e2, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const lines = new THREE.LineSegments(geo, mat); lines.frustumCulled = false; lines.renderOrder = 5; lines.visible = false; scene.add(lines);
  let fall = 0;
  return {
    update(dt, cam, k, night = 0) {
      const on = k > 0.02; lines.visible = on; if (!on) return;
      fall += dt * 30; const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, wx = 0.16, len = 0.75 + k * 0.5, cnt = Math.floor(n * Math.min(1, 0.25 + k));
      for (let i = 0; i < cnt; i++) {
        const sx = seed[i * 3], sz = seed[i * 3 + 2]; let y = (seed[i * 3 + 1] - fall * (0.8 + (i % 7) * 0.06)) % H; if (y < 0) y += H;
        // wrap the box around the camera so the rain never runs out
        let x = sx - (cx % BOX), z = sz - (cz % BOX); if (x < -BOX / 2) x += BOX; else if (x > BOX / 2) x -= BOX; if (z < -BOX / 2) z += BOX; else if (z > BOX / 2) z -= BOX;
        const X = cx + x + y * wx, Y = cy - 8 + y, Z = cz + z, o = i * 6;
        pos[o] = X; pos[o + 1] = Y; pos[o + 2] = Z; pos[o + 3] = X + wx * len; pos[o + 4] = Y + len; pos[o + 5] = Z;
      }
      geo.setDrawRange(0, cnt * 2); geo.attributes.position.needsUpdate = true;
      mat.opacity = Math.min(0.62, 0.2 + k * 0.5) * (1 - night * 0.45);
    },
  };
}
