// Ambient life & weather particles: birds, butterflies, fireflies, rain.
import * as THREE from 'three';
import { U, GLSL_WORLD, GLSL_NOISE } from './shaderlib.js';
import { FX } from './fx.js';
import { groundH } from './world.js';
import { mulberry32, clamp } from './noise.js';
import { makeButterflies } from './butterflies.js';
import { BIRDS } from './custom/birds.js';
import { pickFile, loadConfigured, fitModel, bakeParts, setStatus, kit } from './custom/runtime.js';

// ---------------------------------------------------------------- rain
function makeRain(scene, n = 5500) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const R = mulberry32(31), a = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) a[i] = R();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uRain: { value: 0 }, uWind: U.uWind, uCol: { value: new THREE.Vector3(0.6, 0.66, 0.74) } },
    vertexShader: /* glsl */`
attribute vec4 aSeed; uniform float uTime, uRain; uniform vec3 uCam, uWind; varying float vA;
void main(){
  vec3 box = vec3(28.0, 20.0, 28.0);
  float speed = 12.0 + aSeed.w * 5.0;
  vec3 vel = vec3(uWind.x * 4.0, -speed, uWind.y * 4.0);
  vec3 p = aSeed.xyz * box + vel * uTime;
  vec3 rel = mod(p - uCam + box * 0.5, box) - box * 0.5;
  vec3 wp = uCam + rel;
  vec4 vc = viewMatrix * vec4(wp, 1.0);
  vec3 vdir = normalize((viewMatrix * vec4(vel, 0.0)).xyz);
  float len = 0.42 * speed / 14.0;
  vec3 tail = vc.xyz - vdir * len * position.y;
  vec3 side = normalize(cross(vdir, normalize(vc.xyz) + vec3(0.0001))) * 0.0085 * position.x * (1.0 + 0.8 * length(vc.xyz) * 0.05);
  vc.xyz = tail + side;
  gl_Position = projectionMatrix * vc;
  float vis = step(fract(aSeed.x * 57.31 + aSeed.z * 13.7), uRain);
  float d = length(vc.xyz);
  vA = vis * smoothstep(0.5, 2.0, d) * (1.0 - position.y * 0.7) * 0.5;
}`,
    fragmentShader: /* glsl */`
uniform vec3 uCol; varying float vA;
void main(){
  gl_FragColor = vec4(uCol * vA * 1.4, vA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 9; scene.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------- fireflies
function makeFireflies(scene, n = 180) {
  const R = mulberry32(55), s = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) s[i] = R();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, uPlayer: U.uPlayer, uNight: { value: 0 }, uPx: FX.pxScale, uWorld: U.uWorld, uFlat: U.uFlat, uHeightTex: U.uHeightTex, uCtrl: U.uCtrl },
    vertexShader: /* glsl */`
attribute vec4 aSeed; uniform float uTime, uNight, uPx; uniform vec3 uPlayer; uniform sampler2D uCtrl;
${GLSL_WORLD}
varying float vB;
void main(){
  float T = 46.0;
  vec2 base = aSeed.xy * T;
  vec2 wp = base + floor((uPlayer.xz - base) / T + 0.5) * T;
  wp += vec2(sin(uTime * 0.4 + aSeed.z * 30.0), cos(uTime * 0.33 + aSeed.w * 30.0)) * 2.5 + vec2(sin(uTime * 1.3 + aSeed.w * 50.0), cos(uTime * 1.1 + aSeed.z * 40.0)) * 0.5;
  float h = groundHeight(wp);
  vec4 c = texture2D(uCtrl, ((wp + uWorld.x) / uWorld.y + 0.5) / uWorld.z);
  float ok = step(0.12, c.g + c.r * 0.6) * step(0.8, h);
  vec3 p = vec3(wp.x, h + 0.5 + aSeed.z * 1.8 + sin(uTime * 0.7 + aSeed.w * 20.0) * 0.4, wp.y);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float d = length(wp - uPlayer.xz);
  float blink = pow(0.5 + 0.5 * sin(uTime * (0.9 + aSeed.w * 1.2) + aSeed.x * 60.0), 5.0);
  vB = blink * uNight * ok * (1.0 - smoothstep(18.0, 23.0, d));
  gl_Position = (vB < 0.01) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  gl_PointSize = clamp(0.1 * uPx / max(0.5, -mv.z), 2.0, 26.0);
}`,
    fragmentShader: /* glsl */`
varying float vB;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; if (d > 1.0) discard;
  float a = pow(1.0 - d, 2.0); gl_FragColor = vec4(vec3(0.75, 1.5, 0.35) * a * vB * 2.2, a * vB); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 8; scene.add(p);
  return p;
}

// ---------------------------------------------------------------- birds
// Two flocks (over world / dinosaur world), each configured in custom/birds.js. Built-in shapes are one tiny InstancedMesh; a custom model is baked into
// one InstancedMesh per material. Wings flap in the vertex shader (aFlap per bird): a vertex moves up by |x| * aFlap.
// All shapes use the same frame: nose toward -z, wings along x, y up.
export function birdGeometry(kind) {
  const v = kind === 'pterosaur' ? [
    0, 0, -0.62, -0.06, 0, 0.1, 0.06, 0, 0.1,                         // body + long head
    0, 0.06, -0.78, -0.03, 0, -0.5, 0.03, 0, -0.5,                   // head crest
    -0.04, 0, -0.1, -0.7, 0, 0.0, -0.95, 0.02, 0.5, -0.04, 0, 0.2, -0.95, 0.02, 0.5, -0.2, 0, 0.34,  // left wing: leading arm and swept membrane
    0.04, 0, -0.1, 0.95, 0.02, 0.5, 0.7, 0, 0.0, 0.04, 0, 0.2, 0.2, 0, 0.34, 0.95, 0.02, 0.5,      // right wing
    0, 0, 0.1, -0.06, 0, 0.42, 0.06, 0, 0.42,                         // short tail
  ] : [
    0, 0, -0.45, -0.07, 0, 0.12, 0.07, 0, 0.12,                       // body
    -0.05, 0, -0.1, -1.0, 0, 0.05, -0.12, 0, 0.3, 0.05, 0, -0.1, 0.12, 0, 0.3, 1.0, 0, 0.05, // wings (L: 3, R: 3)
    0, 0, 0.1, -0.12, 0, 0.5, 0.12, 0, 0.5,                           // tail
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); geo.computeVertexNormals();
  return geo;
}
function flapify(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFlap;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += abs(position.x) * aFlap;');
  };
  mat.customProgramCacheKey = () => 'bird-flap-' + mat.type;
  return mat;
}

function makeFlock(scene, cfg, id) {
  const n = Math.max(0, cfg.count | 0), flap = new Float32Array(n), R = mulberry32(id === 'dino' ? 9 : 4), st = [];
  let meshes = [], unit = 1;                                      // unit: instance scale multiplier of the current shape
  const d = new THREE.Object3D(), [alt0, alt1] = cfg.altitude, [r0, r1] = cfg.radius, [sp0, sp1] = cfg.speed, [sz0, sz1] = cfg.sizeVar;
  for (let i = 0; i < n; i++) st.push({ cx: 0, cz: 0, r: r0 + R() * (r1 - r0), a: R() * 6.28, w: (R() < 0.5 ? -1 : 1) * (sp0 + R() * (sp1 - sp0)), alt: alt0 + R() * (alt1 - alt0), ph: R() * 50, init: false, size: sz0 + R() * (sz1 - sz0), part: i });
  const clear = () => { for (const m of meshes) { scene.remove(m); m.geometry.dispose(); } meshes = []; };
  const add = (geo, mat, part) => {
    geo.setAttribute('aFlap', new THREE.InstancedBufferAttribute(flap, 1));
    const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.userData.part = part; scene.add(m); meshes.push(m); return m;
  };
  function builtIn() {
    clear(); unit = cfg.scale || 1;
    add(birdGeometry(cfg.shape), flapify(new THREE.MeshBasicMaterial({ color: cfg.color, side: THREE.DoubleSide })), 0);
    setStatus('birds.' + id, { state: 'builtin' });
  }
  /** a custom model: bake the file's meshes (each fitted to the same bird frame) into instanced meshes */
  async function custom() {
    const files = cfg.files && cfg.files.length ? cfg.files : [cfg.file];
    const variants = [];
    try {
      if (typeof cfg.build === 'function') {
        const g = cfg.build(kit); if (!g || !g.isObject3D) throw new Error('build() must return a THREE.Group');
        const holder = new THREE.Group(); holder.add(g); variants.push({ parts: bakeParts(holder), size: new THREE.Box3().setFromObject(holder).getSize(new THREE.Vector3()), label: 'build()' });
      } else for (const f of files) {
        const gltf = await loadConfigured('birds.' + id, f); if (!gltf) return;
        const { tpl, body } = fitModel(gltf, { ...cfg, file: f, fit: 'length', size: cfg.size, scale: 1, offset: [0, 0, 0] }, { length: 1, height: 0.3 });
        variants.push({ parts: bakeParts(body.root), size: tpl.size, label: f });
      }
    } catch (e) { setStatus('birds.' + id, { state: 'fallback', file: files[0], reason: (e && e.message) || String(e) }); return; }
    if (!variants.length || !variants.some((v) => v.parts.length)) { setStatus('birds.' + id, { state: 'fallback', file: files[0], reason: 'the model has no meshes' }); return; }
    clear(); unit = cfg.scale || 1;
    const rot = new THREE.Matrix4().makeRotationY(Math.PI / 2 + THREE.MathUtils.degToRad(cfg.build ? (cfg.yaw || 0) : 0));   // +x forward  ->  -z forward (the flock's frame)
    variants.forEach((v, vi) => {
      for (const p of v.parts) {
        p.geo.translate(0, -v.size.y / 2, 0); p.geo.applyMatrix4(rot);                      // centre vertically; face -z
        const mat = Array.isArray(p.mat) ? p.mat.map((m) => flapify(m.clone())) : flapify(p.mat.clone()); if (!Array.isArray(mat)) mat.side = THREE.DoubleSide;
        add(p.geo, mat, vi);
      }
    });
    st.forEach((b) => { b.part = variants.length > 1 ? (b.part % variants.length) : 0; });
    cfg._nv = variants.length;
    setStatus('birds.' + id, { state: 'using', file: variants.map((v) => v.label).join(', ') });
  }
  builtIn();
  if (typeof cfg.build === 'function' || cfg.file || (cfg.files && cfg.files.length)) custom();
  return {
    id, get meshes() { return meshes; },
    update(t, dt, pp, vis) {
      const show = vis > 0.02 && n > 0; for (const m of meshes) m.visible = show;
      if (!show) return;
      const nv = cfg._nv || 1;
      for (let i = 0; i < n; i++) {
        const b = st[i];
        if (!b.init || Math.hypot(b.cx - pp.x, b.cz - pp.z) > 420) { const a = R() * 6.28, r = R() * 240; b.cx = pp.x + Math.cos(a) * r; b.cz = pp.z + Math.sin(a) * r; b.init = true; }
        b.a += b.w / b.r * dt;
        const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r;
        const y = Math.max(groundH(x, z), 0) + b.alt + Math.sin(t * 0.2 + b.ph) * 12;
        const dir = Math.sign(b.w);
        d.position.set(x, y, z);
        d.rotation.set(0, dir > 0 ? Math.PI - b.a : -b.a, -dir * 0.28, 'YXZ');
        d.scale.setScalar(b.size * unit * vis); d.updateMatrix();
        for (const m of meshes) { if (nv > 1 && m.userData.part !== b.part) { d.scale.setScalar(0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); d.scale.setScalar(b.size * unit * vis); d.updateMatrix(); } else m.setMatrixAt(i, d.matrix); }
        const glide = 0.5 + 0.5 * Math.sin(t * 0.05 * cfg.flapRate + b.ph * 3);
        flap[i] = !cfg.flap ? 0 : (glide > 1 - cfg.glide * 0.9 ? 0.1 : Math.sin(t * cfg.flapRate + b.ph) * 0.9);
      }
      for (const m of meshes) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aFlap.needsUpdate = true; }
    },
  };
}

export function makeFauna(scene) {
  const rain = makeRain(scene), fire = makeFireflies(scene), fly = makeButterflies(scene, 40), birds = makeFlock(scene, BIRDS.world, 'world'), birdsDino = makeFlock(scene, BIRDS.dino, 'dino');
  return {
    rain, fire, fly, birds, birdsDino,
    update(t, dt, camera, s) {
      // s: {day, night, weather, indoors}
      rain.material.uniforms.uCam.value.copy(camera.position);
      rain.material.uniforms.uRain.value = clamp((s.weather - 0.55) / 0.45, 0, 1) * (s.indoors ? 0 : 1);
      rain.visible = rain.material.uniforms.uRain.value > 0.01;
      fire.material.uniforms.uNight.value = s.night * (1 - s.weather * 0.8);
      fire.visible = fire.material.uniforms.uNight.value > 0.02;
      const dayv = s.day * (1 - clamp(s.weather * 1.4, 0, 1));
      fly.update(t, dt, camera.position, dayv > 0.2 && !s.indoors ? clamp((dayv - 0.2) * 2, 0, 1) : 0, s.speed || 0);
      const inDino = camera.position.x > 0, fly2 = dayv > 0.1 && !s.quiet ? 1 : 0;      // (quiet: the crash film; no bird may be near that aircraft)           // the dinosaur world lies on the +x side of the map
      birds.update(t, dt, camera.position, inDino ? 0 : fly2); birdsDino.update(t, dt, camera.position, inDino ? fly2 : 0);
    },
  };
}
