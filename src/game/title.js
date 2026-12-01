// The title-screen backdrop: the cargo plane from the opening cinematic, one engine burning, falling through a dusk sky towards the island, over and over.
// It is its own tiny three.js scene on its own canvas (sky dome, sea, a ridge of forest, sprite clouds, the plane, fire and smoke) and is thrown away when the game starts.
import * as THREE from 'three';
import { FX } from './fx.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildPlane, Cloud } from './crash.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = Math.random;

// ---- tiny value noise for the ridge line
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v); };
const fbm = (x, y) => { let a = 0.5, s = 0, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, y * f); a *= 0.5; f *= 2.03; } return s; };
const shore = (x) => 215 + 30 * Math.sin(x * 0.011 + 1) + 16 * Math.sin(x * 0.029 + 2);
function landH(x, z) {
  const d = z - shore(x); if (d < -40) return -6;
  const m = sstep(-20, 70, d);
  return m * (10 + 70 * sstep(40, 700, d)) + (fbm(x * 0.004, z * 0.004) - 0.45) * 150 * sstep(80, 600, d) + (fbm(x * 0.02 + 9, z * 0.02) - 0.5) * 14 * m - 6 * (1 - m);
}

const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`;
const SKY_FS = `varying vec3 vDir; uniform vec3 uSun, uTop, uMid, uHor, uSunC;
void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.22, h)); c = mix(c, uTop, smoothstep(0.18, 0.75, h));
  float s = max(dot(d, uSun), 0.0); c += uSunC * (pow(s, 5.0) * 0.55 + pow(s, 40.0) * 0.7 + pow(s, 900.0) * 6.0);
  if (d.y < 0.0) c = mix(uHor, uHor * 0.6, clamp(-d.y * 4.0, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
const SEA_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SEA_FS = `varying vec3 vW; uniform vec3 uSun, uHor, uMid, uTop, uDeep, uSunC, uFog; uniform float uT, uFogD;
vec3 skyCol(vec3 d){ float h = max(d.y, 0.0); vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.22, h)); c = mix(c, uTop, smoothstep(0.18, 0.75, h));
  float s = max(dot(d, uSun), 0.0); return c + uSunC * (pow(s, 5.0) * 0.45 + pow(s, 40.0) * 0.5); }
void main(){ vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
  vec2 p = vW.xz, g = vec2(0.0); float fr = 0.045, am = 0.55, a = 0.6;
  for (int i = 0; i < 7; i++) {                       // seven wave trains, each shorter, weaker and turned from the last
    vec2 d = vec2(cos(a), sin(a)); float k = am / (1.0 + dist * fr * 0.035);
    g += d * k * cos(dot(d, p) * fr + uT * (0.7 + fr * 3.0) + float(i) * 1.7);
    fr *= 1.72; am *= 0.66; a += 2.2;
  }
  vec3 N = normalize(vec3(-g.x * 0.42, 1.0, -g.y * 0.42));
  float nv = max(dot(N, V), 0.0), fres = 0.03 + 0.97 * pow(1.0 - nv, 5.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 c = mix(uDeep * (0.55 + 0.45 * nv), skyCol(R), clamp(fres * 1.15 + 0.06, 0.0, 1.0));
  float s = max(dot(R, uSun), 0.0); c += uSunC * (pow(s, 70.0) * 0.5 + pow(s, 900.0) * 7.0);
  float f = 1.0 - exp(-uFogD * uFogD * dist * dist); c = mix(c, uFog, clamp(f, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---- foreground grass: instanced blades that bend in the wind, dark at the root and catching the low sun at the tip
const GRASS_VS = `uniform float uT; varying float vH; varying float vD;
void main(){ vH = position.y; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  float b = position.y * position.y, ph = w.x * 0.31 + w.z * 0.23;
  w.x += (sin(uT * 1.6 + ph) * 0.2 + sin(uT * 3.7 + ph * 2.3) * 0.05) * b; w.z += cos(uT * 1.3 + ph * 1.4) * 0.12 * b;
  vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const GRASS_FS = `uniform vec3 uRoot, uTip, uFog; uniform float uFogD; varying float vH; varying float vD;
void main(){ vec3 c = mix(uRoot, uTip, smoothstep(0.15, 1.0, vH) * smoothstep(0.15, 1.0, vH));
  float f = 1.0 - exp(-uFogD * uFogD * vD * vD); c = mix(c, uFog, clamp(f, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// the grassy bank the camera stands behind (bottom right of the frame)
function bankH(x, z) {
  const u = (x - 34) / 46, v = (z - 36) / 26, d = u * u + v * v; if (d > 1.6) return -3;
  return 4.9 * Math.exp(-d * 1.5) - 1.1 + (fbm(x * 0.09, z * 0.09) - 0.5) * 1.4;
}

// ---- trees: tiered conifers and a few round-crowned broadleaves, with their own shading baked into vertex colours
function tint(geo, fn) { const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = v[0]; c[i * 3 + 1] = v[1]; c[i * 3 + 2] = v[2]; } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; }
function coniferGeo(tiers, lean) {
  const parts = [], H = 13;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1), r = lerp(3.3, 0.55, Math.pow(u, 0.85)) * (0.88 + rnd() * 0.24), h = lerp(4.4, 2.6, u), y = 1.7 + u * (H - 4.2);
    const c = new THREE.ConeGeometry(r, h, 8, 2, true).translate(0, y + h / 2, 0), p = c.attributes.position;
    for (let k = 0; k < p.count; k++) {                     // ragged skirts: push the lower rings in and out and let them droop
      const yy = p.getY(k) - y, low = 1 - clamp(yy / h, 0, 1), j = 1 + (rnd() - 0.5) * 0.5 * low;
      p.setXYZ(k, p.getX(k) * j + lean * (y / H), p.getY(k) - low * rnd() * 0.7, p.getZ(k) * j);
    }
    c.computeVertexNormals();
    parts.push(tint(c, (x, yy) => { const l = 0.55 + 0.45 * clamp((yy - y) / h, 0, 1); return [0.5 * l, l, 0.62 * l]; }));
  }
  parts.push(tint(new THREE.CylinderGeometry(0.22, 0.42, 3.4, 6).translate(0, 1.7, 0), () => [0.55, 0.36, 0.26]));
  return mergeGeometries(parts);
}
function broadleafGeo() {
  const parts = [];
  for (const [x, y, z, r] of [[0, 7.2, 0, 3.4], [1.9, 6.1, 0.8, 2.5], [-1.7, 6.4, -0.9, 2.6], [0.4, 8.8, -0.6, 2.3], [-0.6, 5.6, 1.6, 2.2]]) {
    const b = new THREE.IcosahedronGeometry(r, 1), p = b.attributes.position;
    for (let k = 0; k < p.count; k++) { const j = 0.84 + hash(Math.round(p.getX(k) * 31), Math.round(p.getY(k) * 17 + p.getZ(k) * 13)) * 0.3; p.setXYZ(k, p.getX(k) * j, p.getY(k) * j * 0.82, p.getZ(k) * j); }
    b.translate(x, y, z); b.computeVertexNormals();
    const g = b.index ? b : b; parts.push(tint(g, (xx, yy) => { const l = 0.5 + 0.5 * clamp((yy - 3.5) / 7, 0, 1); return [0.62 * l, l, 0.5 * l]; }));
  }
  const trunk = new THREE.CylinderGeometry(0.3, 0.5, 5.2, 6).translate(0, 2.6, 0).toNonIndexed();
  parts.push(tint(trunk, () => [0.5, 0.34, 0.24]));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

function cloudTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = 36 + rnd() * 184, y = 62 + rnd() * 22 - Math.abs(x - 128) * 0.2 - rnd() * 14, r = 16 + rnd() * 32, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.34)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeTitle(canvas, { touch = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1 : 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 1, 7000), C = (h) => new THREE.Color(h);
  const SUN = new THREE.Vector3(-0.34, 0.085, 1).normalize(), fogCol = C(0x8a5a62), FOGD = 0.00135;
  scene.fog = new THREE.FogExp2(fogCol, FOGD);

  // sky + sea
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uSun: { value: SUN }, uTop: { value: C(0x101d44) }, uMid: { value: C(0x5a4a86) }, uHor: { value: C(0xf08a52) }, uSunC: { value: C(0xffb870) } } }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  const seaU = { uSun: { value: SUN }, uHor: { value: C(0xf08a52) }, uMid: { value: C(0x5a4a86) }, uTop: { value: C(0x101d44) }, uDeep: { value: C(0x06131f) }, uSunC: { value: C(0xffa860) }, uFog: { value: fogCol }, uFogD: { value: FOGD }, uT: { value: 0 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: SEA_VS, fragmentShader: SEA_FS, uniforms: seaU, fog: false })); sea.position.y = 0; scene.add(sea);

  // the island: a displaced grid with vertex colours, plus a few hundred conifers
  const lg = new THREE.PlaneGeometry(2800, 1200, touch ? 110 : 260, touch ? 48 : 110).rotateX(-Math.PI / 2).translate(0, 0, 760), pos = lg.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = landH(x, z); pos.setY(i, h);
    const n = fbm(x * 0.03, z * 0.03), k = h < 2.5 ? 0 : h > 105 ? 1 : 0.2 + 0.4 * n;
    const n2 = fbm(x * 0.11 + 5, z * 0.11), sand = [0.36 + n2 * 0.08, 0.25 + n2 * 0.05, 0.16], forest = [0.05 + n * 0.06 + n2 * 0.02, 0.11 + n * 0.1 + n2 * 0.04, 0.05 + n2 * 0.02], rock = [0.21 + n2 * 0.06, 0.17 + n2 * 0.05, 0.17 + n2 * 0.04];
    const a = k === 0 ? sand : k === 1 ? rock : forest, b = h > 70 ? rock : a, t = sstep(60, 120, h);
    for (let c = 0; c < 3; c++) col[i * 3 + c] = lerp(a[c], b[c], t);
  }
  lg.setAttribute('color', new THREE.BufferAttribute(col, 3)); lg.computeVertexNormals();
  const land = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })); scene.add(land);
  {
    const N = touch ? 700 : 2600, kinds = [coniferGeo(6, 0), coniferGeo(7, 0.5), coniferGeo(5, -0.4), broadleafGeo()], per = [[], [], [], []];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), cc = new THREE.Color();
    for (let t = 0, n = 0; t < N * 10 && n < N; t++) {
      const x = (rnd() - 0.5) * 2500, z = 215 + Math.pow(rnd(), 1.5) * 820, h = landH(x, z); if (h < 3.5 || h > 92) continue;
      const stand = fbm(x * 0.007 + 3, z * 0.007); if (stand < 0.36 + rnd() * 0.2) continue;               // trees grow in stands, with clearings between
      const low = h < 16 && rnd() < 0.55, k = low ? 3 : Math.floor(rnd() * 3), s = (low ? 0.75 : 0.8) + rnd() * (low ? 0.7 : 1.5) * (0.5 + stand);
      sc.set(s * (0.85 + rnd() * 0.3), s * (0.9 + rnd() * 0.6), s * (0.85 + rnd() * 0.3));
      m.compose(new THREE.Vector3(x, h - 0.6, z), q.setFromAxisAngle(up, rnd() * 6.28), sc);
      per[k].push([m.clone(), cc.setHSL(low ? 0.27 + rnd() * 0.07 : 0.34 + rnd() * 0.08, 0.42 + rnd() * 0.18, 0.11 + rnd() * 0.09).clone()]); n++;
    }
    kinds.forEach((geo, k) => {
      const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), Math.max(1, per[k].length));
      per[k].forEach(([mm, col], i) => { inst.setMatrixAt(i, mm); inst.setColorAt(i, col); }); inst.count = per[k].length; inst.frustumCulled = false; scene.add(inst);
    });
  }

  // the grassy bank in the foreground, covered in blades that move with the wind
  const grassU = { uT: { value: 0 }, uRoot: { value: C(0x06100a) }, uTip: { value: C(0x8a6a2c) }, uFog: { value: fogCol }, uFogD: { value: FOGD } };
  {
    const bg = new THREE.PlaneGeometry(130, 80, 64, 40).rotateX(-Math.PI / 2).translate(34, 0, 36), bp = bg.attributes.position;
    for (let i = 0; i < bp.count; i++) bp.setY(i, bankH(bp.getX(i), bp.getZ(i)));
    bg.computeVertexNormals(); scene.add(new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: 0x0a1409, roughness: 1 })));
    const blade = new THREE.PlaneGeometry(0.16, 1, 1, 5).translate(0, 0.5, 0), pp = blade.attributes.position;
    for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); pp.setX(i, pp.getX(i) * (1 - y * 0.92)); pp.setZ(i, y * y * 0.22); }
    const N = touch ? 6000 : 26000, gi = new THREE.InstancedMesh(blade, new THREE.ShaderMaterial({ vertexShader: GRASS_VS, fragmentShader: GRASS_FS, uniforms: grassU, side: THREE.DoubleSide }), N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(); let n = 0;
    for (let t = 0; t < N * 4 && n < N; t++) {
      const x = -24 + rnd() * 116, z = 4 + rnd() * 66, h = bankH(x, z); if (h < 0.25) continue;
      const hh = (0.7 + rnd() * 1.5) * (0.6 + Math.min(1, h / 2.5) * 0.6); sc.set(0.8 + rnd() * 0.9, hh, 1);
      m.compose(new THREE.Vector3(x, h - 0.05, z), q.setFromEuler(e.set((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.5)), sc); gi.setMatrixAt(n++, m);
    }
    gi.count = n; gi.frustumCulled = false; scene.add(gi);
  }

  // clouds
  const ctex = cloudTexture(), clouds = [];
  for (let i = 0; i < (touch ? 22 : 40); i++) {
    const hi = rnd(), z = 700 + rnd() * 2600, y = 70 + hi * 520 + z * 0.05, w = 380 + rnd() * 900;
    const lit = new THREE.Color().setHSL(0.03 + rnd() * 0.04, 0.75 - hi * 0.4, 0.36 + (1 - hi) * 0.22 - hi * 0.12);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex, color: lit, transparent: true, opacity: 0.5 + rnd() * 0.35, depthWrite: false, fog: false }));
    sp.position.set((rnd() - 0.5) * 4200, y, z); sp.scale.set(w, w * (0.28 + rnd() * 0.22), 1); sp.userData.v = 1 + rnd() * 2.2; clouds.push(sp); scene.add(sp);
  }

  // lights: low warm sun behind the island, cool sky fill, and a flickering light on the burning engine
  const sunL = new THREE.DirectionalLight(0xff9a55, 2.6); sunL.position.copy(SUN).multiplyScalar(500); scene.add(sunL);
  const fill = new THREE.DirectionalLight(0xffc89a, 0.55); fill.position.set(0.5, 0.35, -1); scene.add(fill);
  scene.add(new THREE.HemisphereLight(0x8d7fb4, 0x40262e, 1.15));
  const fireL = new THREE.PointLight(0xff7a2a, 0, 130, 1.4); scene.add(fireL);
  const blastL = new THREE.PointLight(0xff6a1a, 0, 700, 1.1); blastL.position.set(-105, 30, 335); scene.add(blastL);

  // the plane
  const plane = buildPlane(), holder = new THREE.Group(); holder.add(plane.root); holder.scale.setScalar(1.9); holder.rotation.order = 'YXZ'; scene.add(holder);
  const fire = new Cloud(scene, touch ? 500 : 900, true), smoke = new Cloud(scene, touch ? 900 : 1500, false);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), prev = new THREE.Vector3(), vel = new THREE.Vector3();
  const A = new THREE.Vector3(210, 78, 105), I = new THREE.Vector3(-105, 16, 335), FLIGHT = 15.5, TOTAL = 27;
  const burnEng = plane.eng.find((e) => e.burning), hurtEng = plane.eng.find((e) => e.hurt);
  const camBase = new THREE.Vector3(0, 7, 0), look = new THREE.Vector3(95, 40, 230);
  let t = 0, fade = 0, flashed = false, blast = 0, raf = 0, lastT = 0, aspect = 1, dead = false, ringT = -1;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc890, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  ring.position.set(I.x, Math.max(1.5, landH(I.x, I.z) + 2), I.z); ring.visible = false; scene.add(ring);
  const fadeEl = canvas.parentElement && canvas.parentElement.querySelector('#titleFade');

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); aspect = w / h;
    camera.aspect = aspect; camera.fov = aspect < 1.45 ? clamp(42 + (1.45 - aspect) * 46, 42, 92) : 42;
    if (aspect > 1.3) camera.setViewOffset(w, h, w * 0.1, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix(); FX.pxScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  }
  addEventListener('resize', resize); resize();

  const flightPos = (u, out) => {
    const e = Math.pow(u, 1.12);
    return out.set(lerp(A.x, I.x, e), lerp(A.y, I.y, Math.pow(u, 1.55)) + Math.sin(u * 9) * 2.2 * (1 - u), lerp(A.z, I.z, e));
  };
  function emitFire(p) { fire.emit(p.x + (rnd() - 0.5) * 1.2, p.y + (rnd() - 0.5) * 1.2, p.z + (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 4 - vel.x * 0.15, rnd() * 3 + 1, (rnd() - 0.5) * 4 - vel.z * 0.15, { life: 0.4 + rnd() * 0.5, s0: 3.2, s1: 0.9, a: 0.95, drag: 1.2, c0: [1.0, 0.82, 0.38], c1: [0.9, 0.18, 0.03] }); }
  function emitSmoke(p, big, grey) { smoke.emit(p.x + (rnd() - 0.5) * 1.5, p.y + (rnd() - 0.5) * 1.5, p.z + (rnd() - 0.5) * 1.5, (rnd() - 0.5) * 3 - vel.x * 0.08, rnd() * 2 + (big ? 6 : 1), (rnd() - 0.5) * 3 - vel.z * 0.08, { life: big ? 7 + rnd() * 5 : 4 + rnd() * 3.5, s0: big ? 12 : 3.5, s1: big ? 70 + rnd() * 40 : 18 + rnd() * 14, a: big ? 0.6 : 0.5, drag: 0.35, grav: -0.5, c0: grey ? [0.14, 0.13, 0.13] : [0.05, 0.045, 0.045], c1: grey ? [0.34, 0.27, 0.26] : [0.22, 0.15, 0.14] }); }

  function restart() {
    t = 0; flashed = false; blast = 0; ringT = -1; ring.visible = false; for (const c of [fire, smoke]) { c.age.fill(1e9); c.size.fill(0); for (let i = 0; i < c.n; i++) c.col[i * 4 + 3] = 0; }
    holder.visible = true; prev.copy(A);
  }
  restart();

  let acc = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame); if (dead) return;
    const dt = clamp((now - (lastT || now)) / 1000, 0, 0.05); lastT = now; t += dt; seaU.uT.value += dt; grassU.uT.value += dt;
    // plane
    const u = clamp(t / FLIGHT, 0, 1);
    if (u < 1) {
      flightPos(u, tmp); vel.copy(tmp).sub(prev).divideScalar(Math.max(dt, 1e-3)); prev.copy(tmp); holder.position.copy(tmp);
      const yaw = Math.atan2(vel.x, vel.z) + 0.04, pitch = 0.14 + 0.5 * u * u * u + (vel.y < -4 ? 0.1 : 0);
      holder.rotation.set(pitch, yaw, 0); plane.bank.rotation.z = 0.3 + Math.sin(t * 0.9) * 0.1 + 0.5 * sstep(0.45, 1, u);
      for (const p of plane.props) p.g.rotation.z += p.rate * dt;
      acc += dt; const n = Math.min(6, Math.floor(acc * 90)); acc -= n / 90;
      for (let i = 0; i < n; i++) {
        burnEng.g.getWorldPosition(tmp2); emitFire(tmp2); if (rnd() < 0.8) { emitSmoke(tmp2, false, false); }
        if (rnd() < 0.35) { hurtEng.g.getWorldPosition(tmp2); emitSmoke(tmp2, false, true); }
      }
      burnEng.g.getWorldPosition(fireL.position); fireL.intensity = (55 + Math.sin(t * 40) * 14 + rnd() * 10) * (1 - u * 0.4);
    } else {
      if (!flashed) {
        flashed = true; holder.visible = false; fireL.intensity = 0; blast = 1;
        const B = touch ? 0.5 : 1, at = (sp, up0) => tmp.set(I.x + (rnd() - 0.5) * sp, I.y + up0 + rnd() * sp * 0.5, I.z + (rnd() - 0.5) * sp);
        for (let i = 0; i < 36 * B; i++) { at(16, 2); fire.emit(tmp.x, tmp.y, tmp.z, (rnd() - 0.5) * 20, rnd() * 14, (rnd() - 0.5) * 20, { life: 0.22 + rnd() * 0.22, s0: 34, s1: 70, a: 1, drag: 2, c0: [1.0, 0.96, 0.82], c1: [1.0, 0.62, 0.2] }); }                       // white-hot flash
        for (let i = 0; i < 240 * B; i++) { at(22, 0); const a = rnd() * 6.283, sp = Math.pow(rnd(), 0.6) * 26; fire.emit(tmp.x, tmp.y, tmp.z, Math.cos(a) * sp, 10 + rnd() * 34, Math.sin(a) * sp, { life: 1.2 + rnd() * 1.7, s0: 10 + rnd() * 12, s1: 26 + rnd() * 12, a: 0.95, drag: 1.5, grav: -3.5, c0: [1.0, 0.78, 0.32], c1: [0.32, 0.045, 0.01] }); }   // rolling fireball
        for (let i = 0; i < 130 * B; i++) { at(10, 2); const a = rnd() * 6.283, sp = 12 + rnd() * 42; fire.emit(tmp.x, tmp.y, tmp.z, Math.cos(a) * sp, 18 + rnd() * 44, Math.sin(a) * sp, { life: 1.8 + rnd() * 2.6, s0: 1.5, s1: 0.5, a: 1, drag: 0.3, grav: 16, c0: [1.0, 0.85, 0.5], c1: [1.0, 0.28, 0.04] }); }                    // embers
        for (let i = 0; i < 70 * B; i++) { at(26, 3); const a = rnd() * 6.283, sp = rnd() * 16; smoke.emit(tmp.x, tmp.y, tmp.z, Math.cos(a) * sp, 6 + rnd() * 16, Math.sin(a) * sp, { life: 6 + rnd() * 6, s0: 14, s1: 80 + rnd() * 50, a: 0.72, drag: 0.6, grav: -1.1, c0: [0.03, 0.028, 0.028], c1: [0.2, 0.14, 0.13] }); }               // black smoke
        ringT = 0; ring.visible = true;
      }
      if (ringT >= 0) { ringT += dt; const r = ringT / 1.5; ring.scale.setScalar(6 + 230 * (1 - Math.pow(1 - Math.min(r, 1), 2.4))); ring.material.opacity = 0.55 * Math.max(0, 1 - r); if (r >= 1) { ringT = -1; ring.visible = false; } }
      blast = Math.max(0, blast - dt * 0.12); blastL.intensity = 4200 * blast * blast * (0.85 + Math.sin(t * 23) * 0.15);
      acc += dt; const n = Math.min(5, Math.floor(acc * 22)); acc -= n / 22;
      for (let i = 0; i < n; i++) { tmp.set(I.x + (rnd() - 0.5) * 20, I.y + 2 + rnd() * 4, I.z + (rnd() - 0.5) * 20); emitSmoke(tmp, true, rnd() < 0.5); if (rnd() < 0.7) { tmp.y += rnd() * 4; fire.emit(tmp.x, tmp.y, tmp.z, (rnd() - 0.5) * 5, 4 + rnd() * 9, (rnd() - 0.5) * 5, { life: 0.7 + rnd() * 0.9, s0: 8, s1: 2, a: 0.8, drag: 0.8, c0: [1.0, 0.7, 0.28], c1: [0.8, 0.14, 0.02] }); } }
    }
    fire.update(dt); smoke.update(dt);
    for (const c of clouds) { c.position.x += c.userData.v * dt * 3; if (c.position.x > 2400) c.position.x = -2400; }
    // camera: slow drift to the right with the plane, then a settle on the fire
    const k = sstep(0, FLIGHT + 4, t), cam = camBase;
    camera.position.set(cam.x + Math.sin(t * 0.21) * 3, cam.y + Math.sin(t * 0.33) * 0.7, cam.z + Math.sin(t * 0.17) * 2 - k * 6);
    tmp.set(lerp(95, -10, k), lerp(52, 30, k), lerp(240, 300, k)); look.lerp(tmp, 1 - Math.exp(-dt * 2.2)); camera.lookAt(look); camera.rotateZ(Math.sin(t * 0.27) * 0.012);
    // loop: fade out the last two seconds, back in at the start
    fade = t > TOTAL - 2 ? clamp((t - (TOTAL - 2)) / 1.6, 0, 1) : clamp(1 - t / 1.2, 0, 1);
    if (fadeEl) fadeEl.style.opacity = fade.toFixed(3);
    if (t > TOTAL) restart();
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    dispose() {
      dead = true; cancelAnimationFrame(raf); removeEventListener('resize', resize);
      fire.dispose(scene); smoke.dispose(scene);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* ignore */ }
      canvas.style.display = 'none';
    },
    get time() { return t; },
    seek(x) { t = x; },
  };
}
