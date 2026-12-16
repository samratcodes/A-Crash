// Making still things cheap to draw (laptop graphics spend most of a frame on these):
//  bakePose(root)    a posed figure that will never move again (the dead in the wreck) stops being skinned: its vertices are worked out
//                    once and it becomes an ordinary mesh, with no skeleton to recompute and upload every frame.
//  mergeStatic(root) the plain meshes under a group that share a material become one mesh each, so a model of 70 parts is a handful of draws.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function bakePose(root) {
  root.updateMatrixWorld(true);
  const sk = []; root.traverse((n) => { if (n.isSkinnedMesh) sk.push(n); });
  const v = new THREE.Vector3();
  for (const m of sk) {
    try {
      m.skeleton.update();
      const src = m.geometry, pos = src.attributes.position, out = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); m.applyBoneTransform(i, v); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3));
      if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv); if (src.index) g.setIndex(src.index);
      for (const gr of src.groups || []) g.addGroup(gr.start, gr.count, gr.materialIndex);
      g.computeVertexNormals(); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, m.material); mesh.name = m.name; mesh.position.copy(m.position); mesh.quaternion.copy(m.quaternion); mesh.scale.copy(m.scale);
      mesh.castShadow = m.castShadow; mesh.receiveShadow = m.receiveShadow; mesh.visible = m.visible; mesh.renderOrder = m.renderOrder;
      const p = m.parent; p.add(mesh); p.remove(m);
    } catch (e) { /* this one stays skinned */ }
  }
  root.traverse((n) => { n.updateMatrix(); n.matrixAutoUpdate = false; });
  return root;
}

export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), by = new Map(), m4 = new THREE.Matrix4();
  root.traverse((n) => {
    if (!n.isMesh || n.isSkinnedMesh || n.isInstancedMesh || Array.isArray(n.material) || !n.visible || n.userData.keep || n.children.length) return;
    for (let p = n.parent; p && p !== root; p = p.parent) if (!p.visible || p.userData.keep) return;
    const k = n.material.uuid + (n.castShadow ? 'c' : '') + (n.receiveShadow ? 'r' : '') + '|' + n.renderOrder; (by.get(k) || by.set(k, []).get(k)).push(n);
  });
  for (const list of by.values()) {
    if (list.length < 2) continue;
    try {
      const geos = list.map((n) => { let g = n.geometry.index ? n.geometry.toNonIndexed() : n.geometry.clone(); const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position);
        if (!g.attributes.normal) g.computeVertexNormals(); o.setAttribute('normal', g.attributes.normal);
        o.setAttribute('uv', g.attributes.uv || new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (g.attributes.skinP) o.setAttribute('skinP', g.attributes.skinP);                                     // panel coordinates stay as the part had them (skin.js)
        m4.multiplyMatrices(inv, n.matrixWorld); o.applyMatrix4(m4); return o; });
      const merged = mergeGeometries(geos, false); if (!merged) continue; merged.computeBoundingSphere();
      const a = list[0], mesh = new THREE.Mesh(merged, a.material); mesh.castShadow = a.castShadow; mesh.receiveShadow = a.receiveShadow; mesh.renderOrder = a.renderOrder; mesh.matrixAutoUpdate = false;
      root.add(mesh); for (const n of list) n.parent.remove(n);
    } catch (e) { /* these stay as they are */ }
  }
  return root;
}

/** Like mergeStatic, but meshes whose materials merely look the same (same kind, textures, colour, finish) are merged too, not only
 *  those sharing one material object: a crowd of figures that each cloned their materials becomes a handful of draws. Only for things
 *  that never move again (the dead in the wreck). */
const sig = (m) => [m.type, m.name, m.map && m.map.uuid, m.normalMap && m.normalMap.uuid, m.color && m.color.getHexString(), m.emissive && m.emissive.getHexString(), m.roughness, m.metalness, m.transparent, m.opacity, m.side, m.alphaTest, m.vertexColors, m.customProgramCacheKey ? m.customProgramCacheKey() : ''].join('|');
export function fuseLike(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), by = new Map(), m4 = new THREE.Matrix4(), drop = [];
  root.traverse((n) => {
    if (!n.isMesh || n.isSkinnedMesh || n.isInstancedMesh || Array.isArray(n.material) || n.userData.keep) return;
    for (let p = n; p && p !== root; p = p.parent) if (!p.visible) { drop.push(n); return; }                        // hidden for good (hair under a helmet)
    const k = sig(n.material) + (n.castShadow ? 'c' : '') + (n.receiveShadow ? 'r' : '') + '|' + n.renderOrder; (by.get(k) || by.set(k, []).get(k)).push(n);
  });
  const done = [];
  for (const list of by.values()) {
    try {
      const geos = list.map((n) => { const g = n.geometry.index ? n.geometry.toNonIndexed() : n.geometry.clone(); const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position);
        if (!g.attributes.normal) g.computeVertexNormals(); o.setAttribute('normal', g.attributes.normal);
        o.setAttribute('uv', g.attributes.uv || new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        m4.multiplyMatrices(inv, n.matrixWorld); o.applyMatrix4(m4); return o; });
      const merged = mergeGeometries(geos, false); if (!merged) continue; merged.computeBoundingSphere();
      const a = list[0], mesh = new THREE.Mesh(merged, a.material); mesh.castShadow = a.castShadow; mesh.receiveShadow = a.receiveShadow; mesh.renderOrder = a.renderOrder; mesh.frustumCulled = true; mesh.matrixAutoUpdate = false;
      done.push(mesh); for (const n of list) n.userData._fused = true;
    } catch (e) { /* these stay as they are */ }
  }
  // take away what was merged (and what was hidden for good), then everything left empty
  const gone = []; root.traverse((n) => { if (n.isMesh && (n.userData._fused || drop.includes(n))) gone.push(n); }); for (const n of gone) n.parent.remove(n);
  const empty = (n) => !n.isMesh && n.children.every(empty); for (const c of [...root.children]) if (empty(c)) root.remove(c);
  for (const m of done) root.add(m);
  return root;
}

