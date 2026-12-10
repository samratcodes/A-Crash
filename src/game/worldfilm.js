// The film behind the temple door, shot on the island itself: the game's own camera flies to the real places the voice names
// (the temple, the cabin, the lighthouse, the caves, the ruins, the jungle), so what the survivor is told to find is what he will
// actually see when he walks there. The one who speaks stands at the door: a tall hooded shape made of light, with no face.
import * as THREE from 'three';
import { loadPeople, person, turn } from './intro3d.js';

const V3 = THREE.Vector3;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function glowTex(inner = 'rgba(255,246,214,1)', mid = 'rgba(255,214,120,.45)') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(0.28, mid); r.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function rayTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128);
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + Math.sin(i * 7.3) * 0.1, w = 0.03 + (i % 3) * 0.022, L = 86 + (i * 37 % 40); const gr = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L); gr.addColorStop(0, 'rgba(255,240,190,.55)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * L, Math.sin(a - w) * L); g.lineTo(Math.cos(a + w) * L, Math.sin(a + w) * L); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function starTex() {                     // a flare: a hot core and long thin streaks, as a lens draws a point of great light
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256); g.globalCompositeOperation = 'lighter';
  const core = g.createRadialGradient(0, 0, 0, 0, 0, 120); core.addColorStop(0, 'rgba(255,252,235,1)'); core.addColorStop(0.18, 'rgba(255,226,150,.6)'); core.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = core; g.fillRect(-256, -256, 512, 512);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + Math.sin(i * 5.1) * 0.2, L = i % 7 === 0 ? 250 : 110 + (i * 53 % 110), w = i % 7 === 0 ? 5 : 2.2; g.save(); g.rotate(a); const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, 'rgba(255,246,214,.95)'); gr.addColorStop(1, 'rgba(255,210,120,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.closePath(); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function bladeTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, 'rgba(255,236,170,.0)'); gr.addColorStop(0.12, 'rgba(255,240,190,.75)'); gr.addColorStop(1, 'rgba(255,220,140,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(32, 256); g.quadraticCurveTo(-6, 150, 30, 0); g.quadraticCurveTo(70, 150, 32, 256); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** The one in the light: a figure with a real human shape, more than three metres tall, floating in the doorway. It is lit from
 *  behind and from within: warm gold skin, every edge of it burning with light, a veil of light falling from its waist. */
export function buildGuide() {
  const body = person(GUIDE, { pose: 'stand' }); if (!body) return buildRobeGuide();
  const g = new THREE.Group(), add = THREE.AdditiveBlending, K = 1.8, B = body.userData.B;
  body.scale.setScalar(K); g.add(body);
  // the whole body is one substance: living gold, lit from inside. No cloth, no skin: amber in the hollows, yellow where it faces up,
  // white-hot along every edge, with slow bands of brighter light climbing through it
  const rim = (sh) => { sh.uniforms.uGT = GT; sh.fragmentShader = 'uniform float uGT;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 gN = normalize(normal); float fr = pow(1.0 - abs(dot(gN, normalize(vViewPosition))), 2.0);
    float fl = 0.5 + 0.5 * sin(vViewPosition.y * 5.0 + sin(vViewPosition.x * 4.0) * 1.5 - uGT * 1.6);
    vec3 gold = mix(vec3(0.95, 0.4, 0.04), vec3(1.0, 0.8, 0.22), smoothstep(-0.35, 0.6, gN.y));
    totalEmissiveRadiance += gold * (0.62 + 0.3 * fl * fl) + vec3(1.0, 0.9, 0.6) * fr * fr * 1.5; }`); };
  body.traverse((n) => { if (!n.isMesh) return; n.castShadow = false; n.frustumCulled = false; const m = n.material.clone(); m.map = null; m.color.setRGB(0.3, 0.19, 0.04); if (m.emissive) m.emissive.setRGB(0, 0, 0); m.roughness = 0.35; m.metalness = 0.5; m.onBeforeCompile = rim; m.customProgramCacheKey = () => 'godGold'; n.material = m; });
  // arms a little away from the body, palms open: nothing hidden, nothing held
  body.updateMatrixWorld(true);
  turn(B.LeftArm, 0, 0, 1, ARM[0]); turn(B.RightArm, 0, 0, 1, -ARM[0]); turn(B.LeftForeArm, 0, 0, 1, ARM[1]); turn(B.RightForeArm, 0, 0, 1, -ARM[1]); turn(B.LeftForeArm, 1, 0, 0, -0.25); turn(B.RightForeArm, 1, 0, 0, -0.25);
  for (const sd of ['Left', 'Right']) if (B[sd + 'Foot']) turn(B[sd + 'Foot'], 1, 0, 0, 0.6);        // feet hang: it is not standing on anything
  body.updateMatrixWorld(true);
  const hv = new V3(); (B.Head || B.Neck || B.Spine).getWorldPosition(hv); const headY = hv.y + 0.08 * K, hipY = B.Hips.getWorldPosition(new V3()).y;
  // what it wears is the same gold: a crown of rays, a short mantle over the shoulders, a long cloak down its back
  { const goldM = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.3, 0.19, 0.04), roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide }); goldM.onBeforeCompile = rim; goldM.customProgramCacheKey = () => 'godGold';
    const hy = hv.y, crown = new THREE.Group(); crown.position.set(hv.x, hy + 0.27, hv.z - 0.02); g.add(crown);
    crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.195, 0.09, 28, 1, true), goldM));
    for (let i = 0; i < 9; i++) { const a2 = (i / 9) * Math.PI * 2 + Math.PI / 9, tall = i % 2 ? 0.3 : 0.5, c = new THREE.Mesh(new THREE.ConeGeometry(0.035, tall, 4).translate(0, tall / 2, 0), goldM); c.position.set(Math.sin(a2) * 0.2, 0.04, Math.cos(a2) * 0.2); c.rotation.set(Math.cos(a2) * 0.22, 0, -Math.sin(a2) * 0.22); crown.add(c); }
    const mantle = new THREE.Mesh(new THREE.LatheGeometry([[0.15, 0], [0.24, -0.06], [0.4, -0.2], [0.52, -0.42], [0.55, -0.5]].map(([r, y2]) => new THREE.Vector2(r, y2)), 30), goldM); mantle.position.set(hv.x, hy - 0.1, hv.z - 0.03); mantle.scale.set(1.08, 1, 0.66); g.add(mantle);
    const cg = new THREE.PlaneGeometry(1, 1, 8, 14); { const p2 = cg.attributes.position; for (let i = 0; i < p2.count; i++) { const u = 0.5 - p2.getY(i), x = p2.getX(i); p2.setX(i, x * (0.95 + u * 1.0)); p2.setZ(i, -0.05 - u * 0.55 + 0.07 * Math.sin(x * 9 + u * 5) * u); } cg.computeVertexNormals(); }
    const cloak = new THREE.Mesh(cg, goldM); cloak.scale.set(1, hy + 0.35, 1); cloak.position.set(hv.x, (hy - 0.3) / 2 - 0.25, hv.z - 0.2); g.add(cloak); }
  // a veil of light from the waist down, long past the feet
  { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,236,180,0)'); gr.addColorStop(0.2, 'rgba(255,226,150,.5)'); gr.addColorStop(0.75, 'rgba(255,205,110,.28)'); gr.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 22; i++) { const u = (i * 37 % 64); const g2 = x.createLinearGradient(0, 30, 0, 256); g2.addColorStop(0, 'rgba(255,246,214,.0)'); g2.addColorStop(0.3, 'rgba(255,246,214,.22)'); g2.addColorStop(1, 'rgba(255,246,214,0)'); x.fillStyle = g2; x.fillRect(u, 30, 1 + (i % 3), 226); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 4;
    const prof = [[0.2, hipY + 0.25], [0.3, hipY], [0.36, hipY * 0.6], [0.5, hipY * 0.2], [0.72, -0.5], [0.95, -1.0]].map(([r, y]) => new THREE.Vector2(r, y));
    const vg = new THREE.LatheGeometry(prof, 36); { const p = vg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = sm(hipY, -0.6, y), a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + k * (0.12 * Math.sin(a * 7) + 0.06 * Math.sin(a * 13 + 1)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f * 0.8); } }
    for (const [sc, op] of [[1, 0.42], [1.25, 0.18]]) { const veil = new THREE.Mesh(vg, new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: add, depthWrite: false, side: THREE.DoubleSide, opacity: op })); veil.scale.set(sc, 1, sc); veil.userData.veil = sc; g.add(veil); } }
  const R = radiance(g, headY - 0.62 + 0.1);
  const fill = new THREE.PointLight(0xffe2b0, 14, 12, 1.6); fill.position.set(0, headY - 0.3, 2.6); g.add(fill);
  g.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.frustumCulled = false; } });
  return { root: g, headY, floatY: 0.75,
    update(t, k = 1) {
      g.position.y = g.userData.y0 + 0.75 + Math.sin(t * 0.7) * 0.09; body.rotation.y = Math.sin(t * 0.25) * 0.05;
      for (const ch of g.children) if (ch.userData.veil) ch.rotation.y = t * 0.12 * (ch.userData.veil > 1 ? -1 : 1);
      R.update(t, k); fill.intensity = 2.5 * k;
    } };
}
const GUIDE = 'male_adult_05', ARM = [0.18, 0.2], GT = { value: 0 };
/** what burns behind it: a halo ring, slow rays, six long blades of light fanned like wings, the glow it hangs in, motes rising */
function radiance(g, y) {
  const add = THREE.AdditiveBlending;
  const back = new THREE.Group(); back.position.set(0, y, -0.5); g.add(back);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.022, 8, 60), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); halo.position.set(0, 0.62, 0.1); back.add(halo);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.008, 6, 60), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.7 })); halo2.position.copy(halo.position); back.add(halo2);
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: rayTex(), blending: add, transparent: true, depthWrite: false, opacity: 0.16, side: THREE.DoubleSide })); rays.position.set(0, 0.5, -0.3); back.add(rays);
  const rays2 = rays.clone(); rays2.material = rays.material.clone(); rays2.material.opacity = 0.09; rays2.scale.setScalar(1.5); rays2.position.z = -0.4; back.add(rays2);
  const bT = bladeTex(), blades = [];
  for (let i = 0; i < 6; i++) { const sd = i < 3 ? -1 : 1, k = i % 3, b = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.4 - k * 0.5).translate(0, 1.7 - k * 0.25, 0), new THREE.MeshBasicMaterial({ map: bT, blending: add, transparent: true, depthWrite: false, opacity: 0.3 - k * 0.06, side: THREE.DoubleSide })); b.position.set(sd * 0.25, -0.2, -0.05 - k * 0.03); b.userData = { sd, k, base: sd * -(0.55 + k * 0.42) }; b.rotation.z = b.userData.base; back.add(b); blades.push(b); }
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,244,205,.95)', 'rgba(255,205,105,.4)'), blending: add, depthWrite: false, transparent: true, opacity: 0.85 })); aura.position.set(0, y - 0.5, -0.9); aura.scale.set(6, 7, 1); g.add(aura);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex(), blending: add, transparent: true, depthWrite: false, opacity: 0.7 })); pool.position.y = -0.7; g.add(pool);
  const N = 90, mp = new Float32Array(N * 3), seed = []; for (let i = 0; i < N; i++) seed.push([Math.random() * 6.28, 0.5 + Math.random() * 2.4, Math.random(), 0.15 + Math.random() * 0.3]);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: glowTex(), size: 0.13, transparent: true, blending: add, depthWrite: false, color: 0xffe6a6, sizeAttenuation: true })); motes.frustumCulled = false; g.add(motes);
  const key = new THREE.PointLight(0xffd58a, 60, 34, 1.6); key.position.set(0, y + 0.3, -1.6); g.add(key);
  // a star of light at its heart, two ribbons of light circling it, and the six crystals of the island turning round it
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), blending: add, depthWrite: false, transparent: true, opacity: 0.9 })); flare.position.set(0, y - 0.55, -0.6); flare.scale.set(5, 5, 1); g.add(flare);
  const ribbons = [0.5, -0.7].map((tilt, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.55 + i * 0.35, 0.022, 6, 90, Math.PI * 1.25), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.4, 1.7, 0.6), transparent: true, opacity: 0.85, blending: add, depthWrite: false })); const h = new THREE.Group(); h.rotation.set(Math.PI / 2 + tilt, 0, i * 2); h.add(m); const o = new THREE.Group(); o.position.y = y - 0.9; o.add(h); g.add(o); return { o, m }; });
  const shards = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.13).scale(1, 2.3, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.6, 2.2, 1.3) })), gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: add, depthWrite: false, transparent: true, opacity: 0.8 })); gl.scale.setScalar(0.9); m.add(gl); g.add(m); shards.push(m); }
  return { update(t, k) {
    GT.value = t; flare.material.rotation = t * 0.06; flare.scale.setScalar(5 * (1 + 0.06 * Math.sin(t * 2.3)) * (0.7 + 0.3 * k)); flare.material.opacity = Math.min(1, 0.4 * k);
    ribbons.forEach((r, i) => { r.o.rotation.y = t * (i ? -0.9 : 1.2); r.m.rotation.z = t * 0.4; });
    shards.forEach((m, i) => { const a = t * 0.45 + i * Math.PI / 3; m.position.set(Math.cos(a) * 2.05, y - 0.8 + Math.sin(t * 0.9 + i * 1.7) * 0.35, Math.sin(a) * 2.05); m.rotation.y = t * 1.4 + i; });
    rays.rotation.z = t * 0.05; rays2.rotation.z = -t * 0.032; halo2.rotation.z = t * 0.3; halo.scale.setScalar(1 + 0.02 * Math.sin(t * 1.3));
    for (const b of blades) b.rotation.z = b.userData.base + b.userData.sd * 0.07 * Math.sin(t * 0.55 + b.userData.k * 0.8);
    for (let i = 0; i < N; i++) { const s = seed[i], u = (s[2] + t * s[3] * 0.25) % 1, r = s[1] * (0.5 + 0.5 * u); mp[i * 3] = Math.cos(s[0] + t * 0.2) * r; mp[i * 3 + 1] = -0.4 + u * 5.2; mp[i * 3 + 2] = Math.sin(s[0] + t * 0.2) * r * 0.8 - 0.2; } mg.attributes.position.needsUpdate = true;
    aura.material.opacity = 0.22 * k; key.intensity = 16 * k;
  } };
}

/** (fallback when the figure's model has not loaded) a floating, hooded robe three and a half metres tall, dark against its own radiance, the hood filled with light. */
function buildRobeGuide() {
  const g = new THREE.Group(), add = THREE.AdditiveBlending;
  const robeM = new THREE.MeshStandardMaterial({ color: 0x0f0c0a, roughness: 0.95, metalness: 0, emissive: 0x241505, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  const rimM = new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.2, blending: add, depthWrite: false, side: THREE.BackSide });
  const trimM = new THREE.MeshStandardMaterial({ color: 0xd9a63c, roughness: 0.35, metalness: 0.85, emissive: 0xffc35a, emissiveIntensity: 0.9 });
  const lightM = new THREE.MeshBasicMaterial({ color: 0xfff6dc });
  // the robe: narrow at the shoulders, falling in a long bell that never touches the ground, its hem uneven like cloth in still water
  const prof = [[0.02, 3.0], [0.16, 2.98], [0.3, 2.9], [0.39, 2.76], [0.38, 2.56], [0.31, 2.3], [0.3, 2.0], [0.33, 1.5], [0.39, 1.0], [0.48, 0.5], [0.6, 0.05], [0.66, -0.35]].map(([r, y]) => new THREE.Vector2(r, y));
  const robeG = new THREE.LatheGeometry(prof, 40); { const p = robeG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = sm(1.6, -0.1, y), a = Math.atan2(p.getZ(i), p.getX(i)); const f = 1 + k * (0.13 * Math.sin(a * 9) + 0.07 * Math.sin(a * 17 + 1.3)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f * 0.82); if (y < 0.2) p.setY(i, y + 0.16 * Math.sin(a * 5 + 0.6) - 0.1 * Math.abs(Math.sin(a * 2.5))); } robeG.computeVertexNormals(); }
  const robe = new THREE.Mesh(robeG, robeM); g.add(robe);
  { const sh = new THREE.Mesh(robeG, rimM); sh.scale.set(1.07, 1.005, 1.1); robe.add(sh); }
  // shoulders and the long sleeves, held a little open: the gesture of someone showing empty hands
  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1.12, 0.5, 0.78), robeM); mantle.position.y = 2.48; g.add(mantle);
  const sleeves = [];
  for (const sd of [-1, 1]) {
    const s = new THREE.Group(); s.position.set(sd * 0.44, 2.56, 0.02);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.55, 16, 6, true).translate(0, -0.775, 0).scale(1, 1, 1.25), robeM); s.add(arm);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 26).rotateX(Math.PI / 2).scale(1, 1, 1.25), trimM); cuff.position.y = -1.53; s.add(cuff);
    const hand = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: add, depthWrite: false, transparent: true, opacity: 0.45 })); hand.scale.setScalar(0.42); hand.position.y = -1.6; s.add(hand);
    s.rotation.z = sd * 0.1; s.rotation.x = -0.12; g.add(s); sleeves.push(s);
  }
  // the hood: deep, pointed at the crown, and nothing inside it but light
  const hoodP = [[0.0, 0.6], [0.14, 0.56], [0.3, 0.42], [0.39, 0.2], [0.4, 0.0], [0.36, -0.2], [0.3, -0.36], [0.4, -0.5]].map(([r, y]) => new THREE.Vector2(r, y));
  const hoodG = new THREE.LatheGeometry(hoodP, 32, Math.PI * 0.27, Math.PI * 1.46);
  const hood = new THREE.Mesh(hoodG, robeM); hood.position.set(0, 3.12, -0.02); hood.scale.set(1, 1, 1.12); g.add(hood);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 14), lightM); face.position.set(0, 3.08, 0.0); face.scale.set(0.9, 1.2, 0.6); g.add(face);
  const faceGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: add, depthWrite: false, transparent: true })); faceGlow.position.set(0, 3.08, 0.32); faceGlow.scale.setScalar(1.25); g.add(faceGlow);
  // gold: a collar, a band down the front, a belt of linked plates
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.016, 8, 30).rotateX(Math.PI / 2).scale(1.08, 1, 0.85), trimM); collar.position.y = 2.66; g.add(collar);
  // radiance behind it: a halo ring, slow rays, six long blades of light fanned like wings, and the glow it stands in
  const back = new THREE.Group(); back.position.set(0, 2.5, -0.5); g.add(back);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.022, 8, 60), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); halo.position.set(0, 0.62, 0.1); back.add(halo);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.008, 6, 60), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.7 })); halo2.position.copy(halo.position); back.add(halo2);
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: rayTex(), blending: add, transparent: true, depthWrite: false, opacity: 0.5, side: THREE.DoubleSide })); rays.position.set(0, 0.5, -0.3); back.add(rays);
  const rays2 = rays.clone(); rays2.material = rays.material.clone(); rays2.material.opacity = 0.3; rays2.scale.setScalar(1.5); rays2.position.z = -0.4; back.add(rays2);
  const bT = bladeTex(), blades = [];
  for (let i = 0; i < 6; i++) { const sd = i < 3 ? -1 : 1, k = i % 3, b = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.4 - k * 0.5).translate(0, 1.7 - k * 0.25, 0), new THREE.MeshBasicMaterial({ map: bT, blending: add, transparent: true, depthWrite: false, opacity: 0.55 - k * 0.1, side: THREE.DoubleSide })); b.position.set(sd * 0.25, -0.2, -0.05 - k * 0.03); b.userData = { sd, k, base: sd * -(0.55 + k * 0.42) }; b.rotation.z = b.userData.base; back.add(b); blades.push(b); }
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,244,205,.95)', 'rgba(255,205,105,.4)'), blending: add, depthWrite: false, transparent: true, opacity: 0.85 })); aura.position.set(0, 2.0, -0.9); aura.scale.set(9, 10, 1); g.add(aura);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex(), blending: add, transparent: true, depthWrite: false, opacity: 0.7 })); pool.position.y = -0.52; g.add(pool);
  // motes rising through it
  const N = 90, mp = new Float32Array(N * 3), seed = []; for (let i = 0; i < N; i++) seed.push([Math.random() * 6.28, 0.5 + Math.random() * 2.4, Math.random(), 0.15 + Math.random() * 0.3]);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: glowTex(), size: 0.13, transparent: true, blending: add, depthWrite: false, color: 0xffe6a6, sizeAttenuation: true })); motes.frustumCulled = false; g.add(motes);
  const key = new THREE.PointLight(0xffd58a, 60, 34, 1.6); key.position.set(0, 2.8, -1.6); g.add(key);
  g.scale.set(1, 1.14, 1);
  g.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.frustumCulled = false; } });
  return {
    root: g,
    update(t, k = 1) {
      g.position.y = g.userData.y0 + 0.55 + Math.sin(t * 0.7) * 0.09;
      robe.rotation.y = Math.sin(t * 0.25) * 0.05;
      sleeves.forEach((s, i) => { const sd = i ? 1 : -1; s.rotation.z = sd * (0.1 + 0.03 * Math.sin(t * 0.6 + i)); s.rotation.x = -0.12 + 0.03 * Math.sin(t * 0.5 + i * 2); });
      rays.rotation.z = t * 0.05; rays2.rotation.z = -t * 0.032;
      halo2.rotation.z = t * 0.3; halo.scale.setScalar(1 + 0.02 * Math.sin(t * 1.3));
      for (const b of blades) b.rotation.z = b.userData.base + b.userData.sd * 0.07 * Math.sin(t * 0.55 + b.userData.k * 0.8);
      faceGlow.material.opacity = 0.85 + 0.15 * Math.sin(t * 1.9);
      for (let i = 0; i < N; i++) { const s = seed[i], u = (s[2] + t * s[3] * 0.25) % 1, r = s[1] * (0.5 + 0.5 * u); mp[i * 3] = Math.cos(s[0] + t * 0.2) * r; mp[i * 3 + 1] = -0.4 + u * 5.2; mp[i * 3 + 2] = Math.sin(s[0] + t * 0.2) * r * 0.8 - 0.2; } mg.attributes.position.needsUpdate = true;
      aura.material.opacity = 0.85 * k; key.intensity = 60 * k;
    },
  };
}

const GOD_LINES = new Set([0, 1, 2, 10, 11, 13, 19]);
export function makeWorldFilm(game) {
  const { scene, camera, player, groundH } = game;
  let F = null, guide = null, label = null;
  try { loadPeople([GUIDE]); } catch (e) { /* the robe stands in */ }
  const out = { on: false };
  const beamM = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const setLabel = (txt) => {
    if (!label) { label = document.createElement('div'); label.style.cssText = 'position:fixed;left:max(5vw,24px);top:calc(11vh + 18px);z-index:61;pointer-events:none;color:#fff1cf;font:600 13px/1.2 system-ui,sans-serif;letter-spacing:.34em;text-transform:uppercase;text-shadow:0 1px 8px #000,0 0 2px #000;opacity:0;transition:opacity .5s'; document.body.appendChild(label); }
    if (txt) { label.textContent = txt; label.style.opacity = '1'; } else label.style.opacity = '0';
  };
  const gy = (x, z) => groundH(x, z);
  // a camera spot `d` metres from (x, z) at bearing `a`, `up` metres above whichever is higher: the ground there or the subject
  const around = (p, a, d, up) => { const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; return new V3(x, Math.max(gy(x, z) + 2.2, (p.y != null ? p.y : gy(p.x, p.z)) + up), z); };
  // keep the lens above the ground along the whole move
  const lift = (v, min = 2.0) => { const g = gy(v.x, v.z) + min; if (v.y < g) v.y = g; return v; };

  function shots(hY = 3.3, fY = 0.75) {
    const W = game.world, T = game.sites && game.sites.temple, sp = (game.story && game.story.spots) || {}, P = W.pois || {};
    const d = T && T.door, tp = P.temple || { x: d.x, z: d.z };
    const door = d ? { x: d.x, y: d.y, z: d.z, nx: d.nx, nz: d.nz } : { x: tp.x, y: gy(tp.x, tp.z), z: tp.z, nx: 1, nz: 0 };
    const gp = { x: door.x + door.nx * 3.4, y: door.y, z: door.z + door.nz * 3.4 };                       // where the guide stands
    const out2 = (k, h) => new V3(gp.x + door.nx * k, gp.y + h, gp.z + door.nz * k), side = (k, s, h) => new V3(gp.x + door.nx * k - door.nz * s, gp.y + h, gp.z + door.nz * k + door.nx * s);
    const head = new V3(gp.x, gp.y + fY + hY, gp.z), chest = new V3(gp.x, gp.y + fY + hY * 0.7, gp.z);
    const isl = game.mainIsland || { x: -480, z: 0, R: 400 }, ic = { x: isl.x, y: 30, z: isl.z };
    const orbit = (p, a0, a1, d0, d1, u0, u1, look, lab) => ({ lab, cam: (k) => around(p, a0 + (a1 - a0) * k, d0 + (d1 - d0) * k, u0 + (u1 - u0) * k), look: () => look || new V3(p.x, (p.y != null ? p.y : gy(p.x, p.z)) + 2, p.z), beam: lab ? p : null });
    const cab = sp.cabinPos || P.cabin, lh = P.lighthouse, cave = sp.cavePos || P.cave, jun = sp.jungleSpot || P.jungle, ruin = (sp.fragSpots && (sp.fragSpots[1] || sp.fragSpots[0])) || P.temple;
    const lhTop = lh && { x: lh.x, y: (sp.lightPos ? sp.lightPos.y : lh.y + 25), z: lh.z };
    const xs = (k) => (W.extras || []).find((q) => q.kind === k), at0 = (q) => q && { x: q.x, z: q.z, y: q.y != null ? q.y : gy(q.x, q.z) };
    const vil = at0(xs('hamlet')), bar = at0(xs('barracks')), gra = at0(xs('graves')), col = at0(xs('colossus')), cln = at0(xs('colonnade')), fir = sp.firePos ? { x: sp.firePos.x, z: sp.firePos.z, y: sp.firePos.y } : null;
    const aP = sp.aPos || door, gate = (sp.gate && sp.gate.x != null) ? sp.gate : aP;
    const tAng = Math.atan2(door.nx, door.nz);
    // a place seen from outside: of twelve bearings take the one with open ground between the lens and the subject, the sun at our back if we can
    const see = (p, d, up, lab, drift = 0.3, d1 = d * 0.85) => { const py = p.y != null ? p.y : gy(p.x, p.z) + 1; let best = 0, bs = -1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = around({ x: p.x, y: py, z: p.z }, a, d, up); let clear = 1e9; for (let k = 1; k < 10; k++) { const u = k / 10, x = c.x + (p.x - c.x) * u, z = c.z + (p.z - c.z) * u, y = c.y + (py + 1 - c.y) * u; clear = Math.min(clear, y - gy(x, z)); } const sc = Math.min(clear, 6) * 3 - Math.max(0, c.y - py - up) * 0.6 + Math.cos(a - 4.4) * 2; if (sc > bs) { bs = sc; best = a; } } return orbit({ x: p.x, y: py, z: p.z }, best - drift / 2, best + drift / 2, d, d1, up, up * 0.85, null, lab); };
    const toDoor = (p) => { const dx = door.x - p.x, dz = door.z - p.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l }; };
    const aD = toDoor(aP), gD = toDoor(gate), gY = gate.y != null ? gate.y : aP.y;
    // the altar is seen from deep inside the shrine, the gateway side, so the closed door is behind it and not in the way
    const agl = Math.hypot(gate.x - aP.x, gate.z - aP.z), aG = agl > 0.5 ? { x: (gate.x - aP.x) / agl, z: (gate.z - aP.z) / agl } : { x: -aD.x, z: -aD.z }, aGd = agl > 0.5 ? Math.min(3.8, Math.max(2.2, agl * 0.72)) : 3;                                                               // the bearing the temple faces
    return {
      gp, door,
      lines: [
        // 0  the door, and what stands in it
        [{ dur: 6, cam: (k) => out2(13 - 3.5 * k, 1.5 + 0.4 * k), look: () => chest, fov: 46, glare: 1 }],
        // 1  "Who are you? Why have you come?"  low, looking up at it
        [{ dur: 5, cam: (k) => side(7.4 - 0.8 * k, 2.4, 1.0), look: () => head.clone().add(new V3(0, -1.1, 0)), fov: 44 }],
        // 2  his answer: the soldier, from beside the spirit
        [{ dur: 8, cam: (k) => side(2.6 + 0.6 * k, -2.2, fY + hY - 0.6), look: () => out2(9, 1.6), fov: 40 }],
        // 3  "Long before your soldiers came..."  the island from the air
        [{ dur: 12, far: 1, cam: (k) => around(ic, 0.9 + 0.3 * k, isl.R * 1.2, 250 - 30 * k), look: () => new V3(ic.x, 20, ic.z), fov: 50, lab: 'The island' }],
        // 4  "...the centre point of the universe"  the temple
        [{ dur: 14, cam: (k) => around({ x: tp.x, y: door.y, z: tp.z }, tAng + 0.75 - 0.6 * k, 62 - 10 * k, 3 + 6 * k), look: () => new V3(tp.x, door.y - 2, tp.z), fov: 48, lab: 'The temple' }],
        // 5  "They drove the villagers from their homes"  the village
        [vil ? { dur: 9, fov: 50, ...see(vil, 34, 9, 'The village') } : { dur: 8, cam: (k) => around(ic, 1.4, isl.R, 160), look: () => new V3(ic.x, 20, ic.z), fov: 50 }],
        // 6  "...learned to open doors in time"  the barracks
        [bar ? { dur: 9, fov: 50, ...see(bar, 52, 16, 'Site 7') } : { dur: 8, cam: (k) => around(ic, 1.9, isl.R, 160), look: () => new V3(ic.x, 20, ic.z), fov: 50 }],
        // 7  "They began to break this temple"  the gateway
        [{ dur: 9, cam: (k) => new V3(gate.x + gD.x * (5.2 - 1.4 * k), gY - 0.5, gate.z + gD.z * (5.2 - 1.4 * k)), look: () => new V3(gate.x, gY, gate.z), fov: 58, lab: 'The portal' }],
        // 8  "So the guardians woke"  the dark of the jungle
        [jun ? { dur: 10, ...see({ x: jun.x, z: jun.z }, 75, 26, 'The guardians', 0.2), fov: 38 } : { dur: 8, cam: (k) => around(ic, 2.4, isl.R, 160), look: () => new V3(ic.x, 20, ic.z), fov: 50 }],
        // 9  "We raised a barrier around the island"  far out, over the sea
        [{ dur: 12, far: 1, cam: (k) => around(ic, 2.6 + 0.25 * k, isl.R * 1.7, 120 + 30 * k), look: () => new V3(ic.x, 25, ic.z), fov: 46, lab: 'The barrier' }],
        // 10 "The guardians will come for you too."  the hood, and nothing in it
        [{ dur: 6, cam: (k) => side(5.4 - 0.7 * k, -1.0, fY + hY - 0.3), look: () => head.clone().add(new V3(0, -0.2, 0)), fov: 30 }],
        // 11 "Then help me."
        [{ dur: 5, cam: (k) => side(7.4 - 0.6 * k, 2.4, 1.0), look: () => head.clone().add(new V3(0, -1.1, 0)), fov: 42 }],
        // 12 "Burn what your army built"  the barracks again
        [bar ? { dur: 8, fov: 48, ...see(bar, 40, 10, 'The price') } : { dur: 8, cam: (k) => out2(13, 3), look: () => chest, fov: 46 }],
        // 13 "I give you my word."
        [{ dur: 6, cam: (k) => side(2.2 + 0.4 * k, -2.4, fY + hY - 0.7), look: () => out2(9, 1.6), fov: 38 }],
        // 14 "...six crystals"  the altar
        [{ dur: 9, cam: (k) => new V3(aP.x + aG.x * (aGd - 0.5 * k) - aG.z * (0.9 - 0.5 * k), aP.y + 1.9, aP.z + aG.z * (aGd - 0.5 * k) + aG.x * (0.9 - 0.5 * k)), look: () => new V3(aP.x, aP.y + 0.6, aP.z), fov: 62, lab: 'The altar' }],
        // 15 Water and Land
        [lh && { lab: 'Water · the lighthouse', beam: lhTop, cam: (k) => around(lhTop, 2.2 + 0.35 * k, 46, -6 + 5 * k), look: () => new V3(lh.x, lhTop.y - 9, lh.z) },
          vil && see(vil, 30, 8, 'Land · the village')].filter(Boolean).map((s2) => ({ dur: 4.2, fov: 52, ...s2 })),
        // 16 Soul and the three pieces of Fire
        [gra && see(gra, 26, 7, 'Soul · the graveyard'), fir && see(fir, 40, 14, 'Fire · the volcano'), col && see(col, 30, 8, 'Fire · the colossus'), cln && see(cln, 34, 9, 'Fire · the colonnade')].filter(Boolean).map((s2) => ({ dur: 3.0, fov: 52, ...s2 })),
        // 17 Dark and Unified
        [cave && see({ x: (P.cave || cave).x, z: (P.cave || cave).z }, 30, 6, 'Dark · the caves'), jun && { ...see({ x: jun.x, z: jun.z }, 75, 26, 'Unified · the jungle', 0.2), fov: 38 }].filter(Boolean).map((s2) => ({ dur: 4.0, fov: 52, ...s2 })),
        // 18 "Then the door will open, but not to your world."  from behind it, out over everything
        [{ dur: 9, cam: (k) => out2(-1 + 5 * k, 11 + 9 * k), look: (k) => new V3(gp.x + door.nx * 400, gp.y - 40 + 25 * k, gp.z + door.nz * 400), fov: 56 }],
        // 19 "Go, soldier."  it lets him go
        [{ dur: 13, cam: (k) => out2(8.5 + 5 * k, 1.75), look: () => chest, fov: 44, fade: 1 }],
      ],
    };
  }

  let beam = null;
  const showBeam = (p) => {
    if (beam) { scene.remove(beam); beam.geometry.dispose(); beam = null; }
    if (!p) return; const y = p.y != null ? p.y : gy(p.x, p.z);
    beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 90, 14, 1, true), beamM); beam.position.set(p.x, y + 45, p.z); beam.frustumCulled = false; scene.add(beam);
  };

  out.begin = () => {
    if (F) return;
    if (!guide) guide = buildGuide(); const S = guide.headY ? shots(guide.headY, guide.floatY) : shots(4.05 - 0.55, 0.55);
    const gp = S.gp, d = S.door; guide.root.position.set(gp.x, gp.y, gp.z); guide.root.userData.y0 = gp.y; guide.root.rotation.y = Math.atan2(d.nx, d.nz); scene.add(guide.root);
    F = { S, li: -1, si: 0, t: 0, st: 0, T: 0, keep: { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch, fov: camera.fov, far: camera.far, hours: game.sky.hours, wx: game.sky.weatherTarget, third: player.third }, white: null };
    game.sky.setHours(15.8); game.sky.setWeather(0.05); game.sky.weather = Math.min(game.sky.weather, 0.2); game.sky.paused = true;
    player.cine = true; game.cine = true; document.body.classList.add('cine'); out.on = true;
    try { camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.065, innerWidth, innerHeight); } catch (e) { /* frame the subject in the band between the bars */ }
    const w = document.createElement('div'); w.style.cssText = 'position:fixed;inset:0;z-index:59;pointer-events:none;opacity:1;transition:opacity 2.6s ease-out;background:radial-gradient(circle at 50% 46%,#fffdf2 0%,#fff3c4 40%,#ffd97a 100%)'; document.body.appendChild(w); F.white = w;
    requestAnimationFrame(() => requestAnimationFrame(() => { w.style.opacity = '0'; }));
  };
  out.shot = (li) => { if (!F) out.begin(); if (!F.S.lines[li]) li = F.S.lines.length - 1; F.li = li; F.si = -1; F.st = 0; F.t = 0; F.k = 1; };
  /** the spoken line turned out to last T seconds: its shots slow down or speed up to fill it, so the camera never stops dead and every place is shown */
  out.stretch = (T) => { if (!F || F.li < 0 || !(T > 0) || !isFinite(T)) return; const L = F.S.lines[F.li], tot = L.reduce((a, q) => a + (q.dur || 0), 0); if (tot > 0) F.k = Math.max(0.5, Math.min(3, T / tot)); };
  out.seek = (li, t) => { if (!F || F.li !== li) out.shot(li); F.t = t; };                 // tests: jump to a moment of the film
  out.end = () => {
    if (!F) return; const k = F.keep;
    if (guide) scene.remove(guide.root); showBeam(null); setLabel('');
    if (F.white) F.white.remove();
    camera.clearViewOffset(); camera.fov = player.baseFov || k.fov; camera.far = k.far; camera.updateProjectionMatrix();
    player.pos.set(k.x, k.y, k.z); player.yaw = k.yaw; player.pitch = k.pitch; if (player.vel) player.vel.set(0, 0, 0);
    game.sky.paused = false; game.sky.setHours(k.hours); game.sky.setWeather(k.wx || 0);
    player.cine = false; game.cine = false; game.godLook = false; document.body.classList.remove('cine'); out.on = false; F = null;
    if (game.setWorld) game.setWorld(0, k.x, k.z);
  };
  const _l = new V3();
  out.update = (dt) => {
    if (!F || F.li < 0) return;
    const L = F.S.lines[F.li]; F.t += dt / (F.k || 1); F.T += dt;
    // which sub-shot of this line
    let acc = 0, si = L.length - 1; for (let i = 0; i < L.length; i++) { if (F.t < acc + L[i].dur || i === L.length - 1) { si = i; break; } acc += L[i].dur; }
    const s = L[si], k = Math.min(1, (F.t - acc) / s.dur), e = k * (2 - k) * 0.85 + k * 0.15;                // ease out, never quite still
    if (si !== F.si) { F.si = si; setLabel(s.lab || ''); showBeam(s.beam || null); const c0 = s.cam(0); if (game.setWorld) game.setWorld(0, c0.x, c0.z); F.far = !!s.far; }
    { const f = s.fov || 50; if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } }
    const c = s.cam(e); lift(c, 1.2); camera.position.copy(c); _l.copy(s.look(e)); camera.lookAt(_l);
    player.pos.set(c.x, c.y, c.z); if (player.vel) player.vel.set(0, 0, 0);
    if (guide) { guide.update(F.T, s.fade ? 1 + 2.5 * sm(0.55, 1, k) : 1); guide.root.visible = true; }
    game.godLook = GOD_LINES.has(F.li);                                  // where it is on screen the day goes dark round it, and it is the light
    if (beam) beam.material.opacity = 0.42 + 0.12 * Math.sin(F.T * 2.2);
    if (s.fade && F.white) { F.white.style.transition = 'none'; F.white.style.opacity = String(sm(0.72, 1, k) * 0.96); }
  };
  return out;
}
