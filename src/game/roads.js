// Paved roads: an old two-lane strip of cracked asphalt laid over every track the world generator cut (world.roads), with worn edge
// lines and a broken centre line. Tracks that share a stretch are paved once, so the network reads as linked roads with junctions.
import * as THREE from 'three';

function asphaltTex() {
  // 320 px across: 30 px gravel shoulder · 260 px carriageway · 30 px gravel shoulder. The shoulders fade to nothing at their outer
  // edge, so the road sits in the ground instead of ending in a hard line.
  const WD = 320, SH = 30, c = document.createElement('canvas'); c.width = WD; c.height = 1024; const g = c.getContext('2d');
  let s = 9173; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#38393a'; g.fillRect(0, 0, WD, 1024);
  for (let i = 0; i < 30000; i++) { const v = 36 + R() * 44 | 0; g.fillStyle = `rgba(${v},${v},${v + 2},${0.3 + R() * 0.4})`; g.fillRect(SH + R() * (WD - SH * 2), R() * 1024, 1 + R() * 2, 1 + R() * 2); }
  for (let i = 0; i < 40; i++) { const x = SH + R() * (WD - SH * 2), y = R() * 1024, w = 20 + R() * 60, h = 30 + R() * 120, d = R() < 0.5; g.fillStyle = d ? `rgba(20,20,22,${0.08 + R() * 0.14})` : `rgba(120,116,108,${0.04 + R() * 0.07})`; g.beginPath(); g.ellipse(x, y, w, h, R() * 3, 0, 7); g.fill(); }
  for (const wx of [SH + 72, WD - SH - 72]) { const gr = g.createLinearGradient(wx - 26, 0, wx + 26, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(14,14,15,0.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(wx - 26, 0, 52, 1024); }
  const line = (x, y0, y1, w, col) => { for (let y = y0; y < y1; y += 3) { if (R() < 0.14) continue; g.fillStyle = col.replace('A', (0.5 + R() * 0.4).toFixed(2)); g.fillRect(x - w / 2 + (R() - 0.5), y, w, 3); } };
  line(SH + 14, 0, 1024, 5, 'rgba(214,212,200,A)'); line(WD - SH - 14, 0, 1024, 5, 'rgba(214,212,200,A)');
  for (let y = 0; y < 1024; y += 256) line(WD / 2, y + 20, y + 148, 5, 'rgba(222,196,92,A)');
  g.strokeStyle = 'rgba(12,12,13,0.6)'; g.lineWidth = 1.1;
  for (let i = 0; i < 14; i++) { let x = SH + R() * (WD - SH * 2), y = R() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6 + R() * 8; k++) { x += (R() - 0.5) * 30; y += (R() - 0.3) * 30; g.lineTo(x, y); } g.stroke(); }
  // shoulders: packed gravel and dust
  for (const x0 of [0, WD - SH]) { g.fillStyle = '#6a5d49'; g.fillRect(x0, 0, SH, 1024); for (let i = 0; i < 5200; i++) { const v = R(); g.fillStyle = `rgba(${70 + v * 80 | 0},${62 + v * 66 | 0},${48 + v * 50 | 0},${0.5 + R() * 0.5})`; g.fillRect(x0 + R() * SH, R() * 1024, 1 + R() * 3, 1 + R() * 3); } }
  for (const [x0, dir] of [[SH, 1], [WD - SH, -1]]) for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${96 + R() * 30 | 0},${84 + R() * 22 | 0},${62 + R() * 18 | 0},${0.3 + R() * 0.4})`; g.fillRect(x0 + dir * R() * R() * 16, R() * 1024, 2 + R() * 2, 2 + R() * 2); }
  const im = g.getImageData(0, 0, WD, 1024), d = im.data;
  for (let y = 0; y < 1024; y++) { const wob = Math.sin(y * 0.05) * 3 + Math.sin(y * 0.013 + 2) * 4; for (let x = 0; x < WD; x++) { const e = Math.min(x, WD - 1 - x), a = Math.max(0, Math.min(1, (e - 3 - wob) / 16)); d[(y * WD + x) * 4 + 3] = a * 255; } }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function makeRoads(scene, world, groundH, keepOut = []) {
  let LIFT = 0.07, runs = 0; const HW = 3.3, SHO = 0.76, ACROSS = [-1 - 30 / 130, -1, -0.5, 0, 0.5, 1, 1 + 30 / 130], TILE = 24;      // HW: half the carriageway; the shoulders add 0.76 m a side
  const mat = new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.94, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, transparent: true, depthWrite: false, vertexColors: true });
  const group = new THREE.Group(); scene.add(group); const chunks = [];
  const seen = new Map(), key = (x, z) => Math.round(x / 4) + ',' + Math.round(z / 4);
  const taken = (x, z) => { const i = Math.round(x / 4), j = Math.round(z / 4); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = seen.get((i + a) + ',' + (j + b)); if (l) for (const q of l) if (Math.hypot(q[0] - x, q[1] - z) < 3.4) return true; } return false; };
  const emit = (pts) => {
    if (pts.length < 2) return; LIFT = 0.08 + (runs++ % 5) * 0.012;
    // resample evenly (3 m), then relax the line twice so the generator's kinks become bends
    let rs = [pts[0]], acc = 0;
    for (let i = 1; i < pts.length; i++) { let [px, pz] = pts[i - 1]; const [qx, qz] = pts[i]; let d = Math.hypot(qx - px, qz - pz); while (acc + d >= 3) { const t = (3 - acc) / d; px += (qx - px) * t; pz += (qz - pz) * t; rs.push([px, pz]); d = Math.hypot(qx - px, qz - pz); acc = 0; } acc += d; }
    rs.push(pts[pts.length - 1]);
    for (let pass = 0; pass < 4; pass++) rs = rs.map((p, i) => (i === 0 || i === rs.length - 1 ? p : [(rs[i - 1][0] + 2 * p[0] + rs[i + 1][0]) / 4, (rs[i - 1][1] + 2 * p[1] + rs[i + 1][1]) / 4]));
    // one height per cross-section, smoothed along the road: the carriageway is flat from edge to edge and does not ride up the
    // cutting's banks (which is what folded it into black triangles on steep ground)
    let hs = rs.map(([x, z]) => groundH(x, z));
    for (let pass = 0; pass < 6; pass++) hs = hs.map((h, i) => (i === 0 || i === hs.length - 1 ? h : (hs[i - 1] + 2 * h + hs[i + 1]) / 4));
    // normals, and how tight the bend is: the inside edge of a hairpin is pulled in so the strip never crosses itself
    const sec = rs.map(([x, z], i) => {
      const a = rs[Math.max(0, i - 1)], b = rs[Math.min(rs.length - 1, i + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / dl, tz = (b[1] - a[1]) / dl;
      let turn = 0; if (i > 0 && i < rs.length - 1) { const ax = x - a[0], az = z - a[1], bx = b[0] - x, bz = b[1] - z; turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz); }
      const rad = Math.abs(turn) > 0.02 ? 3 / Math.abs(turn) : 1e6, inner = Math.min(HW, rad * 0.8);
      return { x, z, nx: -tz, nz: tx, h: hs[i], wL: turn > 0 ? inner : HW, wR: turn < 0 ? inner : HW };
    });
    // paving is laid only where a road could really be built: not on a grade steeper than about one in five, not round a bend
    // tighter than ~14 m, not across a steep side-slope and not where the cutting's bank would hang over it. Those stretches stay
    // as the dirt track they were. Short leftovers between two bad stretches are dropped as well.
    const bad = sec.map((q, i) => {
      const nb = sec[Math.min(sec.length - 1, i + 1)], pv = sec[Math.max(0, i - 1)], grade = Math.abs(nb.h - pv.h) / 6;
      const a2 = sec[Math.max(0, i - 1)], b2 = nb, t1x = q.x - a2.x, t1z = q.z - a2.z, t2x = b2.x - q.x, t2z = b2.z - q.z, turn = Math.abs(Math.atan2(t1x * t2z - t1z * t2x, t1x * t2x + t1z * t2z));
      const gl = groundH(q.x + q.nx * (HW + 1.4), q.z + q.nz * (HW + 1.4)), gr = groundH(q.x - q.nx * (HW + 1.4), q.z - q.nz * (HW + 1.4));
      return grade > 0.19 || turn > 0.21 || Math.max(gl, gr) > q.h + 0.9 || Math.min(gl, gr) < q.h - 2.2 || q.h < 0.8;
    });
    const mark = bad.slice(); for (let i = 0; i < bad.length; i++) if (bad[i]) for (let d = -3; d <= 3; d++) if (i + d >= 0 && i + d < bad.length) mark[i + d] = true;
    const spans = []; for (let i = 0; i < mark.length;) { if (mark[i]) { i++; continue; } let j = i; while (j < mark.length && !mark[j]) j++; if (j - i >= 20) spans.push([i, j]); i = j; }
    for (const [s0, s1] of spans) for (let c0 = s0; c0 < s1 - 1; c0 += 12) {
      const seg = sec.slice(c0, Math.min(s1, c0 + 13)); if (seg.length < 2) break;
      const pos = [], uv = [], idx = [], colr = []; let cx = 0, cz = 0;
      seg.forEach((q, i) => {
        for (const t of ACROSS) {
          const w = t < 0 ? q.wR : q.wL, vx = q.x + q.nx * w * t, vz = q.z + q.nz * w * t, g = groundH(vx, vz);
          const y = Math.abs(t) > 1.01 ? Math.min(Math.max(g, q.h - 0.3), q.h + 0.35) - 0.02 : Math.abs(t) > 0.75 ? Math.min(Math.max(g, q.h - 0.1), q.h + 0.18) : Math.max(q.h, Math.min(g, q.h + 0.12));
          const al = Math.min(1, (c0 + i - s0) / 3, (s1 - 1 - (c0 + i)) / 3); colr.push(1, 1, 1, Math.max(0, al));      // the paving thins out over its last few metres
          pos.push(vx, y + LIFT, vz); uv.push((t / (1 + 30 / 130)) * 0.5 + 0.5, (c0 + i) * 3 / TILE);
        }
        cx += q.x; cz += q.z;
      });
      const n = ACROSS.length;
      for (let i = 0; i < seg.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 4)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); chunks.push({ m, x: cx / seg.length, z: cz / seg.length });
    }
  };
  const ends = []; for (const road of world.roads || []) if (road.length) ends.push(road[0], road[road.length - 1]);
  for (const road of world.roads || []) {
    let run = [];
    for (let i = 0; i < road.length; i++) {
      const [x, z] = road[i], h = groundH(x, z), E0 = road[0], E1 = road[road.length - 1];
      const nearWreck = keepOut.some((k) => k && Math.hypot(x - k.x, z - k.z) < (k.r || 60));      // no paving through the crash site
      const dup = nearWreck || taken(x, z) || h < 0.6 || ends.some((e) => Math.hypot(x - e[0], z - e[1]) < 16);   // each place keeps a dirt forecourt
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
