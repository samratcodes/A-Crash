// Sky dome (gradient + sun + moon + stars + clouds), time-of-day & weather lighting model.
import * as THREE from 'three';
import { U, GLSL_NOISE, GLSL_SKY } from './shaderlib.js';
import { clamp, lerp, smoothstep } from './noise.js';

const KF = [
  { e: -0.30, zen: [.002, .004, .012], hor: [.006, .010, .026], glow: [0, 0, 0], sunI: 0, sunCol: [1, .5, .2], hSky: [.10, .15, .30], hGnd: [.03, .035, .04], hI: .55, expo: 2.0 },
  { e: -0.12, zen: [.010, .016, .045], hor: [.04, .045, .09], glow: [.02, .012, .01], sunI: 0, sunCol: [1, .5, .2], hSky: [.14, .17, .30], hGnd: [.04, .04, .045], hI: .6, expo: 1.8 },
  { e: -0.04, zen: [.03, .06, .17], hor: [.26, .16, .17], glow: [.35, .15, .07], sunI: 0, sunCol: [1, .4, .15], hSky: [.25, .28, .42], hGnd: [.07, .06, .05], hI: .8, expo: 1.4 },
  { e: 0.03, zen: [.07, .14, .36], hor: [.82, .44, .26], glow: [1.1, .42, .14], sunI: 1.0, sunCol: [1, .48, .2], hSky: [.40, .40, .50], hGnd: [.12, .09, .06], hI: 1.0, expo: 1.15 },
  { e: 0.13, zen: [.11, .25, .58], hor: [.78, .62, .50], glow: [.65, .38, .18], sunI: 2.1, sunCol: [1, .74, .50], hSky: [.42, .52, .68], hGnd: [.16, .13, .09], hI: 1.5, expo: 1.0 },
  { e: 0.35, zen: [.12, .30, .72], hor: [.62, .76, .92], glow: [.26, .19, .10], sunI: 3.0, sunCol: [1, .9, .78], hSky: [.40, .55, .80], hGnd: [.20, .17, .12], hI: 1.9, expo: .95 },
  { e: 1.00, zen: [.10, .27, .70], hor: [.58, .75, .95], glow: [.18, .15, .10], sunI: 3.4, sunCol: [1, .96, .9], hSky: [.38, .54, .82], hGnd: [.22, .20, .14], hI: 2.1, expo: .92 },
];
function sampleKF(e) {
  let a = KF[0], b = KF[KF.length - 1];
  if (e <= a.e) return { ...a };
  if (e >= b.e) return { ...b };
  for (let i = 0; i < KF.length - 1; i++) if (e >= KF[i].e && e <= KF[i + 1].e) { a = KF[i]; b = KF[i + 1]; break; }
  const t = smoothstep(a.e, b.e, e), o = {};
  for (const k of Object.keys(a)) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t);
  return o;
}

const skyVS = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`;
const skyFS = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform vec3 uSunDir, uMoonDir, uZen, uHor, uGlow, uCloudLit, uCloudShade, uSunCol;
uniform float uTime, uStars, uCover, uMoonVis, uSunVis, uWeather;
${GLSL_NOISE}
${GLSL_SKY}
void main(){
  vec3 d = normalize(vDir);
  vec3 col = skyColor(d, uZen, uHor, uGlow, uSunDir);
  float below = smoothstep(0.0, -0.08, d.y);
  // stars + milky way
  if (uStars > 0.01 && d.y > -0.05) {
    vec3 sp = d * 160.0; vec3 id = floor(sp); vec3 f = fract(sp) - 0.5;
    float r = hash13(id); vec3 off = (hash33(id) - 0.5) * 0.6;
    float st = step(0.985, r) * smoothstep(0.22, 0.0, length(f - off));
    float tw = 0.75 + 0.25 * sin(uTime * (2.0 + r * 6.0) + r * 40.0);
    col += st * (0.4 + 3.0 * pow(r, 12.0)) * tw * uStars * mix(vec3(.8,.9,1.), vec3(1.,.9,.75), hash12(id.xy)) * 1.4;
    float band = dot(d, normalize(vec3(0.35, 0.75, 0.55)));
    float mw = exp(-band * band * 10.0) * (0.35 + 0.65 * fbm3(d.xz * 7.0 + d.y * 4.0)) ;
    col += vec3(.10, .12, .18) * mw * uStars * 0.5;
  }
  // moon
  float md = dot(d, uMoonDir);
  if (md > 0.99) {
    vec3 t = normalize(cross(uMoonDir, vec3(0, 1, 0))); vec3 b = cross(t, uMoonDir);
    vec2 mp = vec2(dot(d, t), dot(d, b)) / 0.022;
    float disc = smoothstep(1.0, 0.94, length(mp));
    float maria = fbm3(mp * 2.3 + 3.0);
    float shade = 0.75 + 0.35 * smoothstep(0.35, 0.65, maria) - 0.3 * smoothstep(0.55, 1.0, length(mp));
    col += vec3(1.0, 0.97, 0.9) * disc * shade * 2.6 * uMoonVis;
  }
  col += vec3(.45, .55, .8) * pow(max(md, 0.0), 220.0) * 0.5 * uMoonVis;
  // sun disc
  float sd = dot(d, uSunDir);
  col += uSunCol * smoothstep(0.99988, 0.99994, sd) * 55.0 * uSunVis * (1.0 - uWeather);
  col += uSunCol * pow(max(sd, 0.0), 900.0) * 3.0 * uSunVis * (1.0 - uWeather * 0.8);
  // clouds (planar projection, 2 layers)
  if (d.y > 0.0) {
    float fadeH = smoothstep(0.0, 0.16, d.y);
    vec2 cuv = d.xz / (d.y + 0.14) * 0.85;
    vec2 wind = vec2(uTime * 0.006, uTime * 0.0022);
    float n = fbm5(cuv * 1.25 + wind);
    float n2 = fbm3(cuv * 3.4 - wind * 1.7 + 4.0);
    float dens = smoothstep(1.0 - uCover, 1.0 - uCover + 0.30, n * 0.82 + n2 * 0.18);
    vec2 sdir = normalize(uSunDir.xz + 0.0001) * 0.07;
    float ns = fbm5((cuv + sdir) * 1.25 + wind);
    float lightT = smoothstep(1.0 - uCover, 1.0 - uCover + 0.42, ns * 0.82 + n2 * 0.18);
    float shade = clamp(lightT * 0.9 + dens * 0.25, 0.0, 1.0);
    vec3 cc = mix(uCloudLit, uCloudShade, shade);
    float rim = pow(clamp(sd, 0.0, 1.0), 5.0) * (1.0 - dens * 0.7) * uSunVis;
    cc += uGlow * rim * 1.2;
    float a = dens * fadeH;
    // high thin cirrus
    float ci = smoothstep(0.55, 0.9, fbm5(vec2(cuv.x * 0.6, cuv.y * 3.0) + wind * 0.5 + 9.0)) * 0.35 * fadeH * (1.0 - dens);
    col = mix(col, cc, a * 0.96);
    col = mix(col, uCloudLit * 0.9 + uGlow * 0.2, ci);
  }
  col = mix(col, uHor, below);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.hours = 8.3; this.speed = 1 / 60;        // game hours per real second (1 day = 24 min)
    this.paused = false;
    this.weather = 0; this.weatherTarget = 0;
    this.autoWeather = true; this.wxT = 240 + Math.random() * 120;     // seconds until the weather changes by itself: rain comes in short spells and always clears again
    this.sunDir = new THREE.Vector3(); this.moonDir = new THREE.Vector3();
    this.uni = {
      uSunDir: U.uSunDir, uMoonDir: { value: new THREE.Vector3() }, uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uGlow: U.uGlowCol,
      uCloudLit: { value: new THREE.Vector3() }, uCloudShade: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3() },
      uTime: U.uTime, uStars: { value: 0 }, uCover: { value: 0.5 }, uMoonVis: { value: 0 }, uSunVis: { value: 1 }, uWeather: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: skyVS, fragmentShader: skyFS, depthWrite: false, side: THREE.BackSide, fog: false });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1000;
    scene.add(this.mesh);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 700;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.12;
    this.sun.shadow.radius = 2.5;
    scene.add(this.sun); scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0x88aaff, 0x443322, 1.5);
    scene.add(this.hemi);
    scene.fog = new THREE.FogExp2(0x9ab8e0, 0.0007);
    this.shadowRange = 80;
    this.setShadowRange(80, 2048);
    this.state = {}; this.dimMix = 0;
  }
  setShadowRange(r, size) {
    this.shadowRange = r;
    const c = this.sun.shadow.camera; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.updateProjectionMatrix();
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
  }
  /** the player (or the story) asks for weather: rain lasts a couple of minutes and clears by itself, clear sky lasts a good while */
  setWeather(v) { this.weatherTarget = v; this.wxT = v > 0.3 ? 120 + v * 60 : 480; }
  setHours(h) { this.hours = ((h % 24) + 24) % 24; }
  update(dt, camera, playerPos) {
    if (!this.paused) this.hours = (this.hours + dt * this.speed) % 24;
    if (this.autoWeather && dt > 0 && dt < 1) {
      this.wxT -= dt;
      if (this.wxT <= 0) {
        if (this.weatherTarget > 0.3) { this.weatherTarget = 0; this.wxT = (420 + Math.random() * 300) / (this.moodRain || 1); }                     // the rain ends: 7–12 minutes of clear sky
        else { const hv = (this.moodRain || 1) > 2; this.weatherTarget = hv ? 0.75 + Math.random() * 0.25 : 0.5 + Math.random() * 0.4; this.wxT = (100 + Math.random() * 80) * (hv ? 1.8 : 1); }                       // a shower of 1.5–3 minutes
      }
    }
    this.weather += (this.weatherTarget - this.weather) * Math.min(1, dt * 0.25);
    const w = this.weather;
    // sun path
    const ang = (this.hours - 6) / 12 * Math.PI;
    const sd = this.sunDir.set(Math.cos(ang), Math.sin(ang) * 0.93, -0.32 * Math.sin(ang) + 0.12).normalize();
    this.moonDir.set(-sd.x + 0.12, -sd.y * 0.95 + 0.04, -sd.z * 0.8 + 0.18).normalize();
    const e = sd.y;
    const k = sampleKF(e);
    // weather modulation
    const gray = (c, amt, lum) => { const m = (c[0] + c[1] + c[2]) / 3 * lum; return c.map((v) => lerp(v, m, amt)); };
    let zen = gray(k.zen, w * 0.85, 0.85 - 0.25 * w), hor = gray(k.hor, w * 0.75, 0.95 - 0.2 * w);
    const dm = this.dimMix || 0;
    // the lost world is soaked in dark energy: a black-violet zenith, a bruised crimson horizon and slow lightning
    let lt = 0;
    if (dm > 0.001) {
      const mz = (zen[0] + zen[1] + zen[2]) / 3, mh = (hor[0] + hor[1] + hor[2]) / 3;
      zen = zen.map((v, i) => lerp(v, mz * [0.16, 0.05, 0.3][i] + [0.004, 0, 0.012][i], dm)); hor = hor.map((v, i) => lerp(v, mh * [0.3, 0.13, 0.26][i] + [0.008, 0.002, 0.014][i], dm));   // a dusky plum, not neon
      if (dm > 0.5) { this._ltT = (this._ltT === undefined ? 6 : this._ltT) - dt; if (this._ltT <= 0) { this._ltT = 9 + Math.random() * 26; this._lt = 1; if (this.onLightning) this.onLightning(); } }
      this._lt = (this._lt || 0) * Math.exp(-dt * 6.5); lt = this._lt * dm * (0.55 + 0.45 * Math.abs(Math.sin(this._ltT * 37)));
      if (lt > 0.01) { zen = zen.map((v, i) => v + [0.26, 0.1, 0.5][i] * lt); hor = hor.map((v, i) => v + [0.4, 0.14, 0.45][i] * lt); }
    }
    const glow = k.glow.map((v) => v * (1 - w * 0.85));
    const sunI = k.sunI * (1 - w * 0.88);
    const hI = k.hI * (1 - w * 0.25);
    // moon light
    const nightAmt = 1 - smoothstep(-0.2, -0.02, e);
    const moonI = 0.42 * nightAmt * (1 - w * 0.5);
    const moonUp = clamp(this.moonDir.y * 4, 0, 1);
    // dominant light
    const useSun = sunI > 0.01 && e > -0.04;
    const lDir = useSun ? sd : this.moonDir;
    const lCol = useSun ? new THREE.Color().setRGB(...k.sunCol) : new THREE.Color(0.55, 0.68, 1.0);
    let lInt = useSun ? sunI : moonI * moonUp;
    if (dm > 0.001) { lCol.lerp(new THREE.Color(1.0, 0.42, 0.32), dm * 0.7); lInt = Math.max(lInt * (1 - 0.5 * dm), dm * (useSun ? 1.4 : 0.7)); }      // moody, never pitch black: the crimson sky always lights the ground a little
    U.uLightDir.value.copy(lDir);
    U.uLightCol.value.set(lCol.r * lInt * (1 - 0.97 * (this.cave || 0)), lCol.g * lInt * (1 - 0.97 * (this.cave || 0)), lCol.b * lInt * (1 - 0.97 * (this.cave || 0)));
    this.uni.uSunCol.value.set(k.sunCol[0], k.sunCol[1], k.sunCol[2]);
    // sky uniforms
    this.uni.uZen.value.set(...zen); this.uni.uHor.value.set(...hor); U.uGlowCol.value.set(...glow);
    U.uSunDir.value.copy(sd);
    this.uni.uMoonDir.value.copy(this.moonDir);
    this.uni.uStars.value = clamp(1 - smoothstep(-0.14, -0.015, e), 0, 1) * (1 - w * 0.9);
    this.uni.uMoonVis.value = nightAmt * (1 - w * 0.6) + 0.12 * (1 - nightAmt) * (this.moonDir.y > 0 ? 1 : 0) * (1 - w);
    this.uni.uSunVis.value = smoothstep(-0.06, 0.0, e);
    this.uni.uWeather.value = w;
    this.uni.uCover.value = lerp(0.46, 0.98, w);
    const litBase = new THREE.Vector3(...k.sunCol).multiplyScalar(clamp(sunI / 3.0, 0, 1.2) * 1.15);
    const night = new THREE.Vector3(0.10, 0.12, 0.2).multiplyScalar(nightAmt * 0.9 * moonUp + 0.05);
    const hs = new THREE.Vector3(...k.hSky);
    this.uni.uCloudLit.value.copy(litBase.multiplyScalar(1 - w * 0.35)).add(night).add(hs.clone().multiplyScalar(0.18));
    this.uni.uCloudShade.value.copy(hs.clone().multiplyScalar(0.55 * (1 - w * 0.25)).add(new THREE.Vector3(0.02, 0.02, 0.03)).add(night.clone().multiplyScalar(0.3)));
    if (dm > 0.001) { // roiling storm clouds: bruised violet, lit from beneath by the crimson horizon
      this.uni.uCloudLit.value.lerp(new THREE.Vector3(0.34 + 0.9 * lt, 0.08 + 0.3 * lt, 0.2 + 0.7 * lt), dm * 0.88);
      this.uni.uCloudShade.value.lerp(new THREE.Vector3(0.028, 0.008, 0.045), dm * 0.9);
    }
    // lights
    const cv = this.cave || 0;
    this.sun.color.setRGB(lCol.r, lCol.g, lCol.b); this.sun.intensity = lInt * (1 - 0.97 * cv);
    const skyC = new THREE.Color().setRGB(...gray(k.hSky, w * 0.5, 0.9)), gndC = new THREE.Color().setRGB(...k.hGnd);
    if (dm > 0.001) { skyC.lerp(new THREE.Color(0.3, 0.14, 0.46), dm * 0.7); gndC.lerp(new THREE.Color(0.26, 0.13, 0.12), dm * 0.6); }
    this.hemi.color.copy(skyC); this.hemi.groundColor.copy(gndC); const fillK = 1.08 + 0.42 * Math.min(1, lInt / 3);                       // daylight bounces: the shaded side of a wall is dim, not black
    gndC.multiplyScalar(1 + 0.4 * Math.min(1, lInt / 3));
    this.hemi.groundColor.copy(gndC); const hE = (Math.max(lerp(hI, 0.38, cv) * (1 - 0.2 * dm), dm * 1.35 * (1 - cv)) + 2.0 * lt) * fillK; this.hemi.intensity = hE;
    U.uAmbient.value.set(skyC.r * hE, skyC.g * hE, skyC.b * hE);
    // fog
    const fog = this.scene.fog; fog.color.setRGB(hor[0], hor[1], hor[2]);
    const base = 0.00068 + w * 0.0011 + (1 - smoothstep(0.0, 0.25, e)) * 0.00012;
    this.fogBase = base;
    fog.density = this.under ? 0.03 : base * (1 + 3 * cv) * (1 + 1.1 * dm) * (this.rdFog || 1) * (this.moodFog || 1);
    if (cv > 0) fog.color.lerp(new THREE.Color(0.02, 0.025, 0.035), cv * 0.95);
    // renderer exposure
    this.renderer.toneMappingExposure = lerp(k.expo, k.expo * 1.0, w) * (1 + w * 0.0) * (1 - 0.1 * dm) * (this.moodExpo || 1);
    // sky follows camera
    this.mesh.position.copy(camera.position);
    // shadow light follows player (texel snapped)
    const L = this.sun, T = L.target, r = this.shadowRange, size = L.shadow.mapSize.x;
    const texel = (2 * r) / size;
    const tp = playerPos;
    const f = lDir.clone().normalize();
    const up = Math.abs(f.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, f).normalize(), upv = new THREE.Vector3().crossVectors(f, right).normalize();
    let px = tp.x * 1, py = tp.y, pz = tp.z;
    const a = px * right.x + py * right.y + pz * right.z, b = px * upv.x + py * upv.y + pz * upv.z, c = px * f.x + py * f.y + pz * f.z;
    const sa = Math.round(a / texel) * texel, sb = Math.round(b / texel) * texel;
    const tx = right.x * sa + upv.x * sb + f.x * c, ty = right.y * sa + upv.y * sb + f.y * c, tz = right.z * sa + upv.z * sb + f.z * c;
    T.position.set(tx, ty, tz); T.updateMatrixWorld();
    L.position.set(tx + f.x * 350, ty + f.y * 350, tz + f.z * 350);
    L.castShadow = this.shadows !== false && lInt > 0.02 && lDir.y > 0.02 && cv < 0.5;
    U.uSunViewDir.value.copy(lDir).transformDirection(camera.matrixWorldInverse);
    this.state = { e, k, w, lInt };
  }
}
