// The title-screen backdrop: the cargo plane from the opening cinematic, one engine burning, falling through a dusk sky towards the island, over and over.
// It is its own tiny three.js scene on its own canvas (sky dome, sea, a ridge of forest, sprite clouds, the plane, fire and smoke) and is thrown away when the game starts.
import * as THREE from 'three';
import { FX } from './fx.js';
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
const SEA_FS = `varying vec3 vW; uniform vec3 uSun, uHor, uDeep, uSunC, uFog; uniform float uT, uFogD;
void main(){ vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
  vec2 p = vW.xz * 0.05; vec3 N = normalize(vec3(sin(p.x * 1.7 + uT * 0.8) * 0.05 + sin(p.y * 2.3 - uT * 0.6 + p.x) * 0.04, 1.0, cos(p.y * 1.9 + uT * 0.7) * 0.05 + sin(p.x * 3.1 + uT) * 0.025));
  float fr = pow(1.0 - max(dot(N, V), 0.0), 4.0); vec3 c = mix(uDeep, uHor * 0.9, clamp(fr * 1.3 + 0.1, 0.0, 1.0));
  vec3 R = reflect(-V, N); float s = max(dot(R, uSun), 0.0); c += uSunC * (pow(s, 24.0) * 0.55 + pow(s, 420.0) * 2.6);
  float f = 1.0 - exp(-uFogD * uFogD * dist * dist); c = mix(c, uFog, clamp(f, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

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
  const seaU = { uSun: { value: SUN }, uHor: { value: C(0xe0845a) }, uDeep: { value: C(0x0b1a2c) }, uSunC: { value: C(0xffa860) }, uFog: { value: fogCol }, uFogD: { value: FOGD }, uT: { value: 0 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: SEA_VS, fragmentShader: SEA_FS, uniforms: seaU, fog: false })); sea.position.y = 0; scene.add(sea);

  // the island: a displaced grid with vertex colours, plus a few hundred conifers
  const lg = new THREE.PlaneGeometry(2800, 1200, touch ? 90 : 150, touch ? 40 : 64).rotateX(-Math.PI / 2).translate(0, 0, 760), pos = lg.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = landH(x, z); pos.setY(i, h);
    const n = fbm(x * 0.03, z * 0.03), k = h < 2.5 ? 0 : h > 105 ? 1 : 0.2 + 0.4 * n;
    const sand = [0.34, 0.22, 0.14], forest = [0.04 + n * 0.05, 0.1 + n * 0.09, 0.05], rock = [0.2, 0.16, 0.16];
    const a = k === 0 ? sand : k === 1 ? rock : forest, b = h > 70 ? rock : a, t = sstep(60, 120, h);
    for (let c = 0; c < 3; c++) col[i * 3 + c] = lerp(a[c], b[c], t);
  }
  lg.setAttribute('color', new THREE.BufferAttribute(col, 3)); lg.computeVertexNormals();
  const land = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, flatShading: true })); scene.add(land);
  { const N = touch ? 260 : 700, cone = new THREE.ConeGeometry(3.1, 13, 6).translate(0, 6.5, 0), inst = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ color: 0x1b3a26, roughness: 1, flatShading: true }), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), cc = new THREE.Color(); let n = 0;
    for (let t = 0; t < N * 8 && n < N; t++) {
      const x = (rnd() - 0.5) * 2300, z = 215 + rnd() * rnd() * 700, h = landH(x, z); if (h < 4 || h > 85) continue;
      const s = 0.8 + rnd() * 1.5; sc.set(s, s * (0.9 + rnd() * 0.7), s); m.compose(new THREE.Vector3(x, h - 0.5, z), q, sc); inst.setMatrixAt(n, m); inst.setColorAt(n, cc.setHSL(0.36 + rnd() * 0.06, 0.4, 0.07 + rnd() * 0.06)); n++;
    }
    inst.count = n; inst.frustumCulled = false; scene.add(inst); }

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
  let t = 0, fade = 0, flashed = false, blast = 0, raf = 0, lastT = 0, aspect = 1, dead = false;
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
    t = 0; flashed = false; blast = 0; for (const c of [fire, smoke]) { c.age.fill(1e9); c.size.fill(0); for (let i = 0; i < c.n; i++) c.col[i * 4 + 3] = 0; }
    holder.visible = true; prev.copy(A);
  }
  restart();

  let acc = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame); if (dead) return;
    const dt = clamp((now - (lastT || now)) / 1000, 0, 0.05); lastT = now; t += dt; seaU.uT.value += dt;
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
        for (let i = 0; i < (touch ? 90 : 190); i++) { tmp.set(I.x + (rnd() - 0.5) * 24, I.y + rnd() * 14, I.z + (rnd() - 0.5) * 24); fire.emit(tmp.x, tmp.y, tmp.z, (rnd() - 0.5) * 34, rnd() * 30 + 4, (rnd() - 0.5) * 34, { life: 0.8 + rnd() * 1.5, s0: 14 + rnd() * 10, s1: 4, a: 0.95, drag: 1.1, c0: [1.0, 0.8, 0.35], c1: [0.85, 0.15, 0.02] }); }
      }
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
