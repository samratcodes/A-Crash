// Paved roads: an old two-lane strip of cracked asphalt laid over every track the world generator cut (world.roads), with worn edge
// lines and a broken centre line. Tracks that share a stretch are paved once, so the network reads as linked roads with junctions.
import * as THREE from 'three';

function asphaltTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d');
  let s = 9173; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#3b3c3d'; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 26000; i++) { const v = 38 + R() * 46 | 0; g.fillStyle = `rgba(${v},${v},${v + 2},${0.35 + R() * 0.4})`; g.fillRect(R() * 256, R() * 1024, 1 + R() * 2, 1 + R() * 2); }
  for (let i = 0; i < 46; i++) {                                      // patches: old repairs and oil-dark stretches
    const x = R() * 256, y = R() * 1024, w = 20 + R() * 70, h = 30 + R() * 120, d = R() < 0.5;
    g.fillStyle = d ? `rgba(20,20,22,${0.10 + R() * 0.16})` : `rgba(120,116,108,${0.05 + R() * 0.08})`; g.beginPath(); g.ellipse(x, y, w, h, R() * 3, 0, 7); g.fill();
  }
  for (const wx of [78, 178]) { const gr = g.createLinearGradient(wx - 26, 0, wx + 26, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(14,14,15,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(wx - 26, 0, 52, 1024); }   // wheel tracks
  // verge: dust and grit blown over the edges
  for (const [x0, x1] of [[0, 22], [234, 256]]) for (let i = 0; i < 2600; i++) { const x = x0 + R() * (x1 - x0), e = x0 === 0 ? 1 - x / 22 : (x - 234) / 22; if (R() > e * 1.1) continue; g.fillStyle = `rgba(${96 + R() * 30 | 0},${84 + R() * 22 | 0},${62 + R() * 18 | 0},${0.5 + R() * 0.4})`; g.fillRect(x, R() * 1024, 2 + R() * 3, 2 + R() * 3); }
  // lines: worn, never perfect
  const line = (x, y0, y1, w, col) => { for (let y = y0; y < y1; y += 3) { if (R() < 0.16) continue; g.fillStyle = col.replace('A', (0.5 + R() * 0.4).toFixed(2)); g.fillRect(x - w / 2 + (R() - 0.5), y, w, 3); } };
  line(27, 0, 1024, 5, 'rgba(214,212,200,A)'); line(229, 0, 1024, 5, 'rgba(214,212,200,A)');
  for (let y = 0; y < 1024; y += 256) line(128, y + 20, y + 148, 5, 'rgba(222,196,92,A)');
  g.strokeStyle = 'rgba(12,12,13,0.75)'; g.lineWidth = 1.2;         // cracks
  for (let i = 0; i < 22; i++) { let x = R() * 256, y = R() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7 + R() * 9; k++) { x += (R() - 0.5) * 34; y += (R() - 0.3) * 30; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 5; i++) { const x = 40 + R() * 176, y = R() * 1024; g.fillStyle = 'rgba(16,16,17,0.8)'; g.beginPath(); g.ellipse(x, y, 5 + R() * 7, 4 + R() * 6, R() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(92,80,62,0.5)'; g.beginPath(); g.ellipse(x + 1, y + 1, 3, 2.5, 0, 0, 7); g.fill(); }   // potholes
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function makeRoads(scene, world, groundH, keepOut = []) {
  let LIFT = 0.07, runs = 0; const HW = 3.3, ACROSS = [-1, -0.5, 0, 0.5, 1], TILE = 24;
  const mat = new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.94, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const group = new THREE.Group(); scene.add(group); const chunks = [];
  const seen = new Map(), key = (x, z) => Math.round(x / 4) + ',' + Math.round(z / 4);
  const taken = (x, z) => { const i = Math.round(x / 4), j = Math.round(z / 4); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = seen.get((i + a) + ',' + (j + b)); if (l) for (const q of l) if (Math.hypot(q[0] - x, q[1] - z) < 3.4) return true; } return false; };
  const emit = (pts) => {
    if (pts.length < 2) return; LIFT = 0.08 + (runs++ % 5) * 0.012;
    // resample evenly (3 m), then relax the line twice so the generator's kinks become bends
    let rs = [pts[0]], acc = 0;
    for (let i = 1; i < pts.length; i++) { let [px, pz] = pts[i - 1]; const [qx, qz] = pts[i]; let d = Math.hypot(qx - px, qz - pz); while (acc + d >= 3) { const t = (3 - acc) / d; px += (qx - px) * t; pz += (qz - pz) * t; rs.push([px, pz]); d = Math.hypot(qx - px, qz - pz); acc = 0; } acc += d; }
    rs.push(pts[pts.length - 1]);
    for (let pass = 0; pass < 3; pass++) rs = rs.map((p, i) => (i === 0 || i === rs.length - 1 ? p : [(rs[i - 1][0] + 2 * p[0] + rs[i + 1][0]) / 4, (rs[i - 1][1] + 2 * p[1] + rs[i + 1][1]) / 4]));
    // one height per cross-section, smoothed along the road: the carriageway is flat from edge to edge and does not ride up the
    // cutting's banks (which is what folded it into black triangles on steep ground)
    let hs = rs.map(([x, z]) => groundH(x, z));
    for (let pass = 0; pass < 2; pass++) hs = hs.map((h, i) => (i === 0 || i === hs.length - 1 ? h : (hs[i - 1] + 2 * h + hs[i + 1]) / 4));
    // normals, and how tight the bend is: the inside edge of a hairpin is pulled in so the strip never crosses itself
    const sec = rs.map(([x, z], i) => {
      const a = rs[Math.max(0, i - 1)], b = rs[Math.min(rs.length - 1, i + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / dl, tz = (b[1] - a[1]) / dl;
      let turn = 0; if (i > 0 && i < rs.length - 1) { const ax = x - a[0], az = z - a[1], bx = b[0] - x, bz = b[1] - z; turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz); }
      const rad = Math.abs(turn) > 0.02 ? 3 / Math.abs(turn) : 1e6, inner = Math.min(HW, rad * 0.8);
      return { x, z, nx: -tz, nz: tx, h: hs[i], wL: turn > 0 ? inner : HW, wR: turn < 0 ? inner : HW };
    });
    for (let c0 = 0; c0 < sec.length - 1; c0 += 12) {
      const seg = sec.slice(c0, c0 + 13); if (seg.length < 2) break;
      const pos = [], uv = [], idx = []; let cx = 0, cz = 0;
      seg.forEach((q, i) => {
        for (const t of ACROSS) {
          const w = t < 0 ? q.wR : q.wL, vx = q.x + q.nx * w * t, vz = q.z + q.nz * w * t, g = groundH(vx, vz);
          const y = Math.abs(t) > 0.75 ? Math.min(Math.max(g, q.h - 0.1), q.h + 0.18) : Math.max(q.h, Math.min(g, q.h + 0.12));
          pos.push(vx, y + LIFT, vz); uv.push(t * 0.5 + 0.5, (c0 + i) * 3 / TILE);
        }
        cx += q.x; cz += q.z;
      });
      const n = ACROSS.length;
      for (let i = 0; i < seg.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); chunks.push({ m, x: cx / seg.length, z: cz / seg.length });
    }
  };
  for (const road of world.roads || []) {
    let run = [];
    for (let i = 0; i < road.length; i++) {
      const [x, z] = road[i], h = groundH(x, z), E0 = road[0], E1 = road[road.length - 1];
      const nearWreck = keepOut.some((k) => k && Math.hypot(x - k.x, z - k.z) < (k.r || 60));      // no paving through the crash site
      const dup = nearWreck || taken(x, z) || h < 0.6 || Math.hypot(x - E0[0], z - E0[1]) < 15 || Math.hypot(x - E1[0], z - E1[1]) < 15;   // each place keeps a dirt forecourt
      if (!dup) { if (!run.length && i > 0) run.push(road[i - 1]); run.push(road[i]); }
      else if (run.length) { run.push(road[i]); emit(run); run = []; }
    }
    emit(run);
    for (const [x, z] of road) { const k = key(x, z); let l = seen.get(k); if (!l) seen.set(k, l = []); l.push([x, z]); }
  }
  return {
    count: chunks.length,
    update(px, pz) { for (const c of chunks) c.m.visible = Math.hypot(c.x - px, c.z - pz) < 230; },
  };
}
