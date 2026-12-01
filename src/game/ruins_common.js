// Shared scaffolding for the ruin builders: one Group per site (culled by distance), a per-site ticker list, and the loot / slot / map-item registry.
import * as THREE from 'three';

export function makeOut() {
  return {
    items: [], loot: [], slots: {}, sites: [],
    update(t, st) {
      for (const s of this.sites) {
        const d = Math.hypot(st.x - s.x, st.z - s.z), v = d < 520 && !s.g.userData.hide;
        if (s.g.visible !== v) s.g.visible = v;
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
  out.items.push({ id: e.id, name: e.name, x: e.x, z: e.z, r: e.R });
  if (slot) { const [x, z] = st.W(slot[0], slot[1]); out.slots[e.kind] = { x, y: slot[2], z, yaw: e.yaw }; }
  for (const [kind, lx, lz, y] of loot) { const [x, z] = st.W(lx, lz); out.loot.push({ kind, x, z, y: y == null ? undefined : y }); }
}
/** Glowing additive light pillar (used by obelisks, wells, shrines). */
export function pillar(parent, color, x, y, z, r = 0.5, h = 30, op = 0.13) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.6, h, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.set(x, y + h / 2, z); m.frustumCulled = false; parent.add(m); return m;
}
