// Shared scaffolding for the ruin builders: one Group per site (culled by distance), a per-site ticker list, and the loot / slot / map-item registry.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---- far off, a site is drawn as one mesh: every opaque finished part in its own average colour (at that range a texture is a blur of
// that colour anyway), and the glowing parts as one more. A site of a dozen materials is a dozen draw calls up close and two from across
// the island. Up close nothing changes. Built once, when the site is finished; switched by the camera's distance, with a margin so it
// never flickers at the line.
const FAR_ON = 285, FAR_OFF = 255;
const farTest = () => (typeof window !== 'undefined' && window.__farLod) || null;      // [on, off] metres, for checking the far look up close
let farStd = null, farGlow = null;
const avgOf = new WeakMap();
function texAvg(t) {
  if (!t) return null; if (avgOf.has(t)) return avgOf.get(t);
  let c = null;
  try {
    const im = t.image;
    if (im && im.data && im.width) { const d = im.data, n = im.width * im.height, ch = Math.max(1, Math.round(d.length / n)), stp = Math.max(1, Math.floor(n / 4096)), sc = d instanceof Float32Array ? 1 : 255;
      let r = 0, gg = 0, b = 0, k = 0; for (let i = 0; i < n; i += stp) { const o = i * ch; r += d[o]; gg += d[o + (ch > 1 ? 1 : 0)]; b += d[o + (ch > 2 ? 2 : 0)]; k++; } c = new THREE.Color(r / k / sc, gg / k / sc, b / k / sc); }
    else if (im && im.width && typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 8, 8);
      const p = x.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < 256; i += 4) { r += p[i]; gg += p[i + 1]; b += p[i + 2]; } c = new THREE.Color(r / 64 / 255, gg / 64 / 255, b / 64 / 255); }
    if (c && t.colorSpace === THREE.SRGBColorSpace) c.convertSRGBToLinear();
  } catch (e) { c = null; }
  avgOf.set(t, c); return c;
}
function colorOf(m) {
  const c = m.color ? m.color.clone() : new THREE.Color(1, 1, 1), a = texAvg(m.map);
  if (a) c.multiply(a); else if (m.map) c.multiplyScalar(0.6);
  if ((m.metalness || 0) > 0.3) c.multiplyScalar(1 - 0.4 * m.metalness);
  return c;
}
function farOf(g) {
  const std = [], glow = [];
  for (const m of g.children) { if (!m.isMesh || !m.userData.kit || !m.visible || Array.isArray(m.material)) continue; const mt = m.material;
    if (mt.transparent || mt.alphaTest > 0) continue; (mt.isMeshBasicMaterial ? glow : std).push(m); }
  if (std.length + glow.length < 5) return null;
  farStd = farStd || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }); farGlow = farGlow || new THREE.MeshBasicMaterial({ vertexColors: true });
  const pack = (list, mat) => {
    if (!list.length) return null; const geos = [];
    for (const m of list) { let src = m.geometry; if (!src.attributes.normal) src.computeVertexNormals(); const o = new THREE.BufferGeometry(), n = src.attributes.position.count;
      o.setAttribute('position', src.attributes.position.clone()); o.setAttribute('normal', src.attributes.normal.clone());
      const c = colorOf(m.material), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      o.setAttribute('color', new THREE.BufferAttribute(col, 3)); m.updateMatrix(); o.applyMatrix4(m.matrix); if (src.index) o.setIndex(src.index.clone()); geos.push(o.index ? o.toNonIndexed() : o); }
    const mg = mergeGeometries(geos, false); if (!mg) return null; mg.computeBoundingSphere();
    const mesh = new THREE.Mesh(mg, mat); mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = false; g.add(mesh); return mesh;
  };
  const far = [pack(std, farStd), pack(glow, farGlow)].filter(Boolean); if (!far.length) return null;
  return { far, near: std.concat(glow) };
}


export function makeOut() {
  return {
    items: [], loot: [], slots: {}, sites: [],
    update(t, st) {
      for (const s of this.sites) {
        const d = Math.hypot(st.x - s.x, st.z - s.z), v = d < 520 && !s.g.userData.hide;
        if (s.g.visible !== v) s.g.visible = v;
        if (v && s.far) { const dc = st.cx == null ? d : Math.hypot(st.cx - s.x, st.cz - s.z), FO = farTest(), want = s.farOn ? dc > (FO ? FO[1] : FAR_OFF) : dc > (FO ? FO[0] : FAR_ON);
          if (want !== !!s.farOn) { s.farOn = want; for (const m of s.near) m.visible = !want; for (const m of s.far) m.visible = want; } }
        if (v && d < 260) for (const f of s.tick) f(t, st.night, d);
      }
    },
  };
}
export function begin(kit, e, out) {
  const g = new THREE.Group(); g.name = e.id; kit.group.add(g);
  const st = kit.Site(e.x, e.z, e.yaw, e.y), site = { g, x: e.x, z: e.z, tick: [] }; out.sites.push(site);
  return { g, st, tick: site.tick, e, kit, H: kit.H, R: kit.rng(Math.abs(e.x * 3 + e.z * 7) | 0), y0: st.gy(0, 0) };
}
/** Finish a site: merge geometry, register the map item, the lore-slot (local x,z + absolute y) and loot [[kind, lx, lz, absY?], ...]. */
export function end(c, out, slot, loot = []) {
  const { st, g, e } = c;
  st.finish(g);
  { const f = farOf(g), site = out.sites.find((q) => q.g === g); if (f && site) { site.far = f.far; site.near = f.near; site.farOn = false; } }
  out.items.push({ id: e.id, name: e.name, x: e.x, z: e.z, r: e.R });
  if (slot) { const [x, z] = st.W(slot[0], slot[1]); out.slots[e.kind] = { x, y: slot[2], z, yaw: e.yaw }; }
  for (const [kind, lx, lz, y] of loot) { const [x, z] = st.W(lx, lz); out.loot.push({ kind, x, z, y: y == null ? undefined : y }); }
}
/** Glowing additive light pillar (used by obelisks, wells, shrines). */
export function pillar(parent, color, x, y, z, r = 0.5, h = 30, op = 0.13) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.6, h, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.set(x, y + h / 2, z); m.frustumCulled = false; parent.add(m); return m;
}
