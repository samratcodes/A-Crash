// Dimension travel: walking through a portal ring fades to black, swaps the visible island, sky grade, ambience, map and walk limits.
// Dimension 0 = Verdant Isle (west), dimension 1 = the primeval dinosaur world (east).
import * as THREE from 'three';
import { world, DINO, MAIN } from './world.js';
import { U } from './shaderlib.js';

const PLANET_VS = 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(position); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const PLANET_FS = /* glsl */`
uniform vec3 uSun; uniform float uA; varying vec3 vN; varying vec3 vP;
float h(vec3 p){ p = fract(p*0.3183+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  vec3 n = normalize(vN);
  float lat = n.y * 9.0 + vn(vec3(n.x*3.0, n.y*14.0, n.z*3.0)) * 1.6 + vn(n*9.0) * 0.5;
  float b = 0.5 + 0.5 * sin(lat * 3.2);
  vec3 c = mix(vec3(0.74, 0.36, 0.18), vec3(0.95, 0.78, 0.52), b);
  c = mix(c, vec3(0.28, 0.42, 0.52), smoothstep(0.55, 0.9, vn(vec3(lat*0.6, n.x*2.0, n.z*2.0))) * 0.7);
  float storm = smoothstep(0.82, 0.95, vn(n*6.0 + 4.0)) * (1.0 - abs(n.y)); c = mix(c, vec3(0.98, 0.9, 0.78), storm * 0.6);
  float l = clamp(dot(n, normalize(uSun)) * 0.8 + 0.28, 0.12, 1.0);
  vec3 col = c * l * 1.5 + vec3(0.02, 0.01, 0.03);
  gl_FragColor = vec4(col, uA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const RING_FS = /* glsl */`
uniform vec3 uSun; uniform float uA; varying vec3 vN; varying vec3 vP;
void main(){
  float r = length(vP.xy) / 1.0; float t = smoothstep(1.35, 1.45, r) * (1.0 - smoothstep(2.35, 2.45, r));
  float bands = 0.55 + 0.45 * sin(r * 70.0) * sin(r * 23.0 + 1.0);
  float gap = 1.0 - smoothstep(0.012, 0.0, abs(r - 1.92)) * 0.9;
  float a = t * bands * gap * 0.85 * uA; if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.9, 0.78, 0.6) * (0.7 + 0.5 * bands), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function makeDimension(g) {
  const $ = (id) => document.getElementById(id);
  const D = { dim: 0, mix: 0, f: 0, phase: 'idle', cool: 1.5, dest: null, onSwitch: null, prev: new Map() };
  // a ringed gas giant hanging over the dinosaur world (a hint that this is somewhere else entirely)
  const planet = new THREE.Group(); planet.visible = false; planet.renderOrder = 2;
  const pm = new THREE.ShaderMaterial({ vertexShader: PLANET_VS, fragmentShader: PLANET_FS, uniforms: { uSun: { value: new THREE.Vector3(0.6, 0.4, 0.3) }, uA: { value: 1 } }, fog: false, depthWrite: true });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), pm); planet.add(sphere);
  const rm = new THREE.ShaderMaterial({ vertexShader: PLANET_VS, fragmentShader: RING_FS, uniforms: { uSun: pm.uniforms.uSun, uA: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.45, 96, 1), rm); ring.rotation.x = Math.PI / 2 + 0.35; ring.rotation.y = 0.2; ring.material.depthTest = true; planet.add(ring);
  // the ring shader reads position.xy, so give it a ring geometry in its own plane (rotation applied on the mesh)
  planet.scale.setScalar(300); g.scene.add(planet);
  const PDIR = new THREE.Vector3(-0.62, 0.34, -0.7).normalize();
  const limitFor = (d) => (d ? { x: DINO.x, z: DINO.z, r: DINO.R + 70 } : { x: MAIN.x, z: MAIN.z, r: MAIN.R + 70 });

  D.portals = () => {
    const all = [...(g.sites.portals || []), ...((g.dinoWorld && g.dinoWorld.portals) || [])];
    return all.filter((p) => p.dest === (D.dim ? 'main' : 'dino'));
  };
  D.setDim = (d, instant) => {
    D.dim = d; g.ui.dim = d; g.player.limit = limitFor(d);
    g.terrain.setRange(d ? 0 : -1e9, d ? 1e9 : 0); g.sky.dimMix = instant ? d : g.sky.dimMix; if (instant) D.mix = d;
    g.dimension = d; if (g.dinos) g.dinos.setVisible(d === 1);
    if (g.animals && g.animals.setVisible) g.animals.setVisible(d === 0);
    if (g.fauna && g.fauna.setVisible) g.fauna.setVisible(d === 0);
    if (g.volcano) g.volcano.group.visible = true;
  };
  let warmed = false;
  // compile the dinosaur shaders while the screen is fading to black (avoids a hitch on arrival)
  function warm() {
    if (warmed || !g.dinos) return; warmed = true;
    const prev = g.dinos.list.map((a) => a.mesh.visible); g.dinos.list.forEach((a) => { a.mesh.visible = true; });
    try { const b = g.post && g.post.bind(); g.renderer.compile(g.scene, g.camera); if (b) g.post.unbind(); } catch (e) { /* ignore */ }
    g.dinos.list.forEach((a, i) => { a.mesh.visible = prev[i]; });
  }
  D.warm = warm;
  function travel(p) {
    D.phase = 'out'; D.dest = p; g.audio.portal(); if (p.dest === 'dino') setTimeout(warm, 120);
    g.ui.toast(p.dest === 'dino' ? 'The portal pulls you through…' : 'Heading home…', 2200);
  }
  function arrive() {
    const p = D.dest;
    if (p.custom) { p.custom(); D.cool = 2.5; D.prev.clear(); return; }
    const goDino = p.dest === 'dino';
    if (g.vehicles) g.vehicles.exit(true);
    const dn = world.dino;
    if (goDino) {
      const yaw = Math.atan2(-Math.cos(dn.spawn.yaw), -Math.sin(dn.spawn.yaw));
      D.setDim(1); g.player.teleport(dn.spawn.x, dn.spawn.z, yaw);
    } else {
      const t = g.sites.temple, a = t.at(-0.6, 0.05, 0), tp = world.pois.temple, yaw = Math.atan2(-Math.cos(tp.yaw), -Math.sin(tp.yaw));
      D.setDim(0); g.player.pos.set(a.x, a.y + g.player.eye + 0.05, a.z); g.player.vel.set(0, 0, 0); g.player.yaw = yaw; g.player.mode = 'walk';
    }
    g.player.pitch = 0;
    if (D.onSwitch) D.onSwitch(D.dim);
    g.ui.showPlace(goDino ? 'The Lost World' : 'Verdant Isle'); g.ui.placeCool = 8; g.ui.lastPlace = '';
    setTimeout(() => g.ui.toast(goDino ? 'You step into a primeval world. The green ring behind you leads home.' : 'You are back in the temple.', 5200), 900);
    D.cool = 3.0; D.prev.clear();
  }
  /** fade to black, run fn() while the screen is dark, fade back in (used by the helicopter portal jump) */
  D.go = (fn) => { if (D.phase !== 'idle') return false; D.phase = 'out'; D.dest = { custom: fn }; g.audio.portal(); return true; };
  D.update = (dt, active) => {
    const fade = $('fade');
    D.cool = Math.max(0, D.cool - dt);
    // sky grade follows the active dimension
    g.sky.dimMix += ((D.dim ? 1 : 0) - g.sky.dimMix) * Math.min(1, dt * 1.2); D.mix = g.sky.dimMix;
    if (D.phase === 'out') { D.f = Math.min(1, D.f + dt / 0.55); if (D.f >= 1) { arrive(); D.phase = 'in'; } }
    else if (D.phase === 'in') { D.f = Math.max(0, D.f - dt / 0.8); if (D.f <= 0) D.phase = 'idle'; }
    fade.style.opacity = D.f.toFixed(3);
    // planet follows the camera
    const vis = D.mix > 0.02; planet.visible = vis;
    if (vis) { planet.position.copy(g.camera.position).addScaledVector(PDIR, 4300); pm.uniforms.uSun.value.copy(U.uSunDir.value).multiplyScalar(1).add(new THREE.Vector3(0.2, 0.1, 0)); pm.uniforms.uA.value = rm.uniforms.uA.value = D.mix; }
    if (!active || D.phase !== 'idle' || D.cool > 0 || g.dead) { return; }
    const pp = g.player.pos, feet = pp.y - g.player.eye;
    for (const p of D.portals()) {
      if (g.story && g.story.portalLocked && g.story.portalLocked(p)) continue;
      const dx = pp.x - p.x, dz = pp.z - p.z, along = dx * p.nx + dz * p.nz, lat = Math.abs(-dx * p.nz + dz * p.nx), dy = Math.abs(feet + 0.9 - p.y);
      const prev = D.prev.get(p.id); D.prev.set(p.id, along);
      if (lat > p.r * 0.92 || dy > p.r) continue;
      if (Math.abs(along) < 0.5 || (prev !== undefined && prev * along < 0 && Math.abs(prev) < 2.5)) { travel(p); break; }
    }
  };
  D.setDim(0, true);
  return D;
}
