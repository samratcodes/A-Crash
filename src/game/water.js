// Ocean + lake water: analytic shading, depth from the heightmap (shoreline foam, transparency), no extra render pass.
import * as THREE from 'three';
import { U, GLSL_NOISE, GLSL_WORLD, GLSL_SKY } from './shaderlib.js';
import { world, HALF, CELL } from './world.js';

const VS = /* glsl */`
#include <fog_pars_vertex>
varying vec3 vWPos;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWPos = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FS = /* glsl */`
const float HALFW = ${HALF.toFixed(1)}; const float CELLW = ${CELL.toFixed(1)};
#include <fog_pars_fragment>
varying vec3 vWPos;
uniform sampler2D uNormalMap;
uniform float uTime, uLevel, uWaveAmp, uAbsorb, uFoam;
uniform vec3 uBounds;
uniform sampler2D uMask; uniform vec4 uMaskI;   // lake basin mask: (first cell x, first cell z, cells x, cells z); zero size = no mask (the ocean)
uniform vec3 uZen, uHor, uDeep, uShallow, uLightDir, uLightCol, uAmbient;
${GLSL_NOISE}
${GLSL_WORLD}
${GLSL_SKY}
void main(){
  vec2 xz = vWPos.xz;
  float terr = groundHeight(xz);
  float depth = uLevel - terr;
  if (depth < -0.03 || length(xz - uBounds.xy) > uBounds.z) discard;
  if (uMaskI.z > 0.0) {      // only the basin that is connected to the lake holds water; a pit that merely dips below the level stays dry
    vec2 mc = floor((xz + HALFW) / CELLW + 0.5) - uMaskI.xy;
    if (mc.x < 0.0 || mc.y < 0.0 || mc.x >= uMaskI.z || mc.y >= uMaskI.w || texture2D(uMask, (mc + 0.5) / uMaskI.zw).r < 0.5) discard;
  }
  vec3 toCam = cameraPosition - vWPos;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  float t = uTime;
  vec3 n0 = texture2D(uNormalMap, xz * 0.012 + vec2(t * 0.004, t * 0.003)).xyz * 2.0 - 1.0;
  vec3 n1 = texture2D(uNormalMap, xz * 0.045 + vec2(t * 0.015, t * 0.010)).xyz * 2.0 - 1.0;
  vec3 n2 = texture2D(uNormalMap, xz * 0.12 + vec2(-t * 0.020, t * 0.017)).xyz * 2.0 - 1.0;
  vec3 n3 = texture2D(uNormalMap, xz * 0.33 + vec2(t * 0.032, -t * 0.021)).xyz * 2.0 - 1.0;
  float amp = uWaveAmp / (1.0 + dist * 0.0035);
  vec2 g = (n0.xy * 0.8 + n1.xy + n2.xy * 0.65 + n3.xy * 0.35 * (1.0 - smoothstep(30.0, 140.0, dist))) * amp;
  // gentle ripples near shore get damped, big swell offshore
  vec3 N = normalize(vec3(g.x, 1.0, g.y));
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.01;
  vec3 sky = skyColor(normalize(R), uZen, uHor, uGlowCol, uSunDir);
  // the banks, hills and trees mirror in the water: step along the reflected ray and see whether it runs into land
  { vec3 Rn = normalize(R); float hit = 0.0, s = 2.5;
    // finer steps (2.5 m growing to ~95 m) and a soft edge, so the mirrored shoreline is a smooth band instead of hard patches
    for (int i = 0; i < 10; i++) { vec2 p = xz + Rn.xz * s; float gh = groundHeight(p); gh += 5.0 * smoothstep(1.5, 4.0, gh - uLevel); hit = max(hit, smoothstep(-0.5, 2.0 + s * 0.08, gh - (uLevel + Rn.y * s))); s *= 1.5; }
    vec3 land = vec3(0.075, 0.12, 0.055) * (uAmbient * 0.75 + uLightCol * max(uLightDir.y, 0.0) * 0.35);
    sky = mix(sky, land, hit * 0.8); }
  // faint cloud/sky variation in reflection
  sky *= 0.92 + 0.16 * vn(R.xz / (R.y + 0.2) * 1.6 + t * 0.01);
  vec3 H = normalize(uLightDir + V);
  float nh = max(dot(N, H), 0.0);
  float lightUp = smoothstep(0.0, 0.06, uLightDir.y);
  vec3 spec = uLightCol * (pow(nh, 700.0) * 9.0 + pow(nh, 70.0) * 0.45) * lightUp;
  float T = exp(-depth * uAbsorb);
  float shallowK = exp(-depth * 0.18);
  vec3 body = mix(uDeep, uShallow, shallowK) * (uAmbient * 0.34 + uLightCol * max(uLightDir.y, 0.0) * 0.10);
  // subsurface glow when looking toward the light through waves
  body += uShallow * uLightCol * 0.06 * pow(max(dot(-V, uLightDir), 0.0), 3.0) * max(uLightDir.y, 0.0);
  float alpha = 1.0 - T * (1.0 - fres);
  vec3 C = ((1.0 - T) * (1.0 - fres) * body + fres * sky + spec) / max(alpha, 0.001);
  // shoreline foam
  float fn = fbm3(xz * 0.55 + vec2(t * 0.05, -t * 0.03));
  float pulse = 0.55 + 0.45 * sin(t * 1.1 - depth * 6.0 + fn * 7.0);
  float foam = (1.0 - smoothstep(0.0, 0.5, depth + (fn - 0.5) * 0.4)) * pulse * uFoam;
  foam += (1.0 - smoothstep(0.55, 1.1, depth + (fn - 0.5) * 0.9)) * 0.18 * fn * uFoam;
  foam = clamp(foam, 0.0, 1.0) * smoothstep(-0.03, 0.04, depth);
  vec3 foamCol = vec3(0.9, 0.95, 0.97) * (uAmbient * 0.28 + uLightCol * max(uLightDir.y, 0.0) * 0.12);
  C = mix(C, foamCol, foam);
  alpha = max(alpha, foam);
  alpha *= smoothstep(-0.03, 0.05, depth);
  gl_FragColor = vec4(C, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const NOMASK = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat, THREE.UnsignedByteType); NOMASK.needsUpdate = true;
function maskTexture(m) {
  const t = new THREE.DataTexture(m.data.map((v) => (v ? 255 : 0)), m.nx, m.nz, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export function makeWater(scene, normalMap) {
  const group = new THREE.Group(); scene.add(group);
  const mats = [];
  const mk = (level, size, opts) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uNormalMap: { value: normalMap }, uMask: { value: opts.maskTex || NOMASK }, uMaskI: { value: opts.maskI || new THREE.Vector4(0, 0, 0, 0) }, uLevel: { value: level }, uWaveAmp: { value: opts.amp }, uBounds: { value: new THREE.Vector3(opts.cx || 0, opts.cz || 0, opts.r || 1e9) }, uAbsorb: { value: opts.absorb }, uFoam: { value: opts.foam },
        uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() },
        uDeep: { value: new THREE.Vector3(...opts.deep) }, uShallow: { value: new THREE.Vector3(...opts.shallow) },
      }]),
    });
    Object.assign(mat.uniforms, {
      uTime: U.uTime, uSunDir: U.uSunDir, uGlowCol: U.uGlowCol, uLightDir: U.uLightDir, uLightCol: U.uLightCol, uAmbient: U.uAmbient,
      uWorld: U.uWorld, uFlat: U.uFlat, uHeightTex: U.uHeightTex,
    });
    const g = new THREE.PlaneGeometry(size, size, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.y = level; m.frustumCulled = false; m.renderOrder = 5;
    group.add(m); mats.push(mat);
    return m;
  };
  const ocean = mk(0, 16000, { amp: 0.26, absorb: 0.36, foam: 0.6, deep: [0.008, 0.06, 0.105], shallow: [0.04, 0.24, 0.22] });
  const lakes = world.lakes.map((lk) => {
    const m = mk(lk.L, lk.R * 3.6, { amp: 0.028, absorb: 2.6, foam: 0.05, deep: [0.01, 0.055, 0.09], shallow: [0.045, 0.2, 0.19], cx: lk.x, cz: lk.z, r: lk.R * 1.65, maskTex: lk.mask ? maskTexture(lk.mask) : null, maskI: lk.mask ? new THREE.Vector4(lk.mask.i0, lk.mask.j0, lk.mask.nx, lk.mask.nz) : null });
    m.position.x = lk.x; m.position.z = lk.z; return m;
  });
  return {
    group, mats, ocean, lakes,
    update(camera, sky) {
      ocean.position.x = camera.position.x; ocean.position.z = camera.position.z;
      const u = sky.uni;
      for (const m of mats) { m.uniforms.uZen.value.copy(u.uZen.value); m.uniforms.uHor.value.copy(u.uHor.value); }
    },
  };
}
