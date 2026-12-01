import * as THREE from 'three';

// Shared uniforms (referenced by every custom material so a single update drives all)
export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },     // true sun direction (world)
  uGlowCol: { value: new THREE.Vector3() },           // mie glow colour (fog + sky)
  uLightDir: { value: new THREE.Vector3(0, 1, 0) },   // dominant light (sun or moon)
  uLightCol: { value: new THREE.Vector3(1, 1, 1) },   // its colour*intensity
  uAmbient: { value: new THREE.Vector3(0.3, 0.4, 0.6) },
  uSunViewDir: { value: new THREE.Vector3(0, 1, 0) }, // dominant light dir in view space
  uWind: { value: new THREE.Vector3(1, 0, 0.3) },     // xz = direction, z=strength in .z? -> (dirx, dirz, strength)
  uPlayer: { value: new THREE.Vector3() },
  uWet: { value: 0 },
  uWorld: { value: new THREE.Vector4(1024, 2, 1025, 0) }, // HALF, CELL, W
  uFlat: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) },
  uHeightTex: { value: null },
  uCtrl: { value: null },
  uVolc: { value: [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(0, 0, 1, 1)] },   // volcano vents: x, z, base radius, rim radius
};

// Film-style colour grade applied right after the tone mapping, inside every material (no extra render pass):
// a gentle S-curve for contrast, cool shadows / warm highlights and slightly richer colour, the look of a modern open-world game.
export function installGrade() {
  if (THREE.ShaderChunk.__graded) return; THREE.ShaderChunk.__graded = true;
  THREE.ShaderChunk.tonemapping_fragment = `
#if defined( TONE_MAPPING )
  gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
  {
    vec3 c = clamp(gl_FragColor.rgb, 0.0, 1.0);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, 1.1);                                              // a little more colour
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);                             // soft S-curve: deeper shadows, brighter mids
    c += vec3(-0.008, 0.0, 0.014) * (1.0 - smoothstep(0.0, 0.45, l));      // cool shadows
    c += vec3(0.016, 0.008, -0.012) * smoothstep(0.45, 1.0, l);            // warm highlights
    gl_FragColor.rgb = clamp(c, 0.0, 1.0);
  }
#endif
`;
}
export function installFog() {
  THREE.ShaderChunk.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
varying float vFogDepth;
varying vec3 vFogDir;
#endif`;
  THREE.ShaderChunk.fog_vertex = /* glsl */`
#ifdef USE_FOG
vFogDepth = - mvPosition.z;
vFogDir = normalize(mvPosition.xyz) * mat3(viewMatrix);
#endif`;
  THREE.ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
uniform vec3 fogColor;
uniform vec3 uSunDir;
uniform vec3 uGlowCol;
varying float vFogDepth;
varying vec3 vFogDir;
uniform float fogDensity;
#endif`;
  // Fog is applied in linear HDR space *before* tone mapping so it matches the sky dome exactly.
  const tone = THREE.ShaderChunk.tonemapping_fragment;
  THREE.ShaderChunk.fog_fragment = '';
  THREE.ShaderChunk.tonemapping_fragment = /* glsl */`
#ifdef USE_FOG
{
  float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  vec3 fdir = normalize(vFogDir);
  float fsd = max(dot(normalize(vec3(fdir.x, 0.0, fdir.z)), uSunDir), 0.0);
  vec3 fcol = sRGBTransferEOTF(vec4(fogColor, 1.0)).rgb + uGlowCol * (pow(fsd, 6.0) * 0.6 + pow(fsd, 40.0) * 0.8);
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fcol, fogFactor );
}
#endif
` + tone;
}

export const GLSL_NOISE = /* glsl */`
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3 hash33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float fbm5(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + vec2(11.7, -5.3); a *= .5; } return s / .96875; }
float fbm3(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 3; i++) { s += a * vn(p); p = p * 2.03 + vec2(11.7, -5.3); a *= .5; } return s / .875; }
`;

// Mirrors world.js groundH() exactly so GPU-placed things sit on the CPU mesh.
export const GLSL_WORLD = /* glsl */`
uniform highp sampler2D uHeightTex;
uniform vec4 uWorld;
uniform vec3 uFlat[12];
float ihashJS(ivec2 p, int s){
  uint h = uint(p.x) * 374761393u + uint(p.y) * 668265263u + uint(s) * 1442695041u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  h ^= h >> 16u;
  return float(h) / 4294967296.0;
}
float vnJS(vec2 p, int s){
  vec2 i = floor(p); vec2 f = p - i; vec2 u = f * f * (3.0 - 2.0 * f); ivec2 ii = ivec2(i);
  float a = ihashJS(ii, s), b = ihashJS(ii + ivec2(1, 0), s), c = ihashJS(ii + ivec2(0, 1), s), d = ihashJS(ii + ivec2(1, 1), s);
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
}
float gridHeight(vec2 xz){
  vec2 f = (xz + uWorld.x) / uWorld.y;
  f = clamp(f, vec2(0.0), vec2(uWorld.z - 1.001));
  ivec2 i0 = ivec2(floor(f)); vec2 t = f - vec2(i0);
  float a = texelFetch(uHeightTex, i0, 0).r, b = texelFetch(uHeightTex, i0 + ivec2(1, 0), 0).r;
  float c = texelFetch(uHeightTex, i0 + ivec2(0, 1), 0).r, d = texelFetch(uHeightTex, i0 + ivec2(1, 1), 0).r;
  return a + (b - a) * t.x + (c - a) * t.y + (a - b - c + d) * t.x * t.y;
}
float groundHeight(vec2 xz){
  float h = gridHeight(xz);
  float amp = smoothstep(-0.5, 2.5, h);
  if (amp <= 0.0) return h;
  float det = (vnJS(xz * 0.65, 71) - 0.5) * 0.2 + (vnJS(xz * 0.17, 72) - 0.5) * 0.55;
  float m = 1.0;
  for (int i = 0; i < 12; i++) { float d = length(xz - uFlat[i].xy); m = min(m, smoothstep(uFlat[i].z, uFlat[i].z + 8.0, d)); }
  return h + det * amp * m;
}
`;

export const GLSL_SKY = /* glsl */`
vec3 skyColor(vec3 d, vec3 zen, vec3 hor, vec3 glow, vec3 sunDir){
  float y = max(d.y, 0.0);
  vec3 col = mix(hor, zen, 1.0 - exp(-y * 2.6));
  float sd = max(dot(d, sunDir), 0.0);
  col += glow * (pow(sd, 6.0) * 0.6 + pow(sd, 40.0) * 0.8);
  return col;
}
`;

export const COMMON_V = 'uniform float uTime; uniform vec3 uWind; uniform vec3 uPlayer;\n';
export const COMMON_F = 'uniform float uTime; uniform vec3 uSunViewDir; uniform vec3 uLightCol; uniform vec3 uAmbient; uniform float uWet;\n';

export function addShared(shader, extra) {
  Object.assign(shader.uniforms, {
    uTime: U.uTime, uSunDir: U.uSunDir, uGlowCol: U.uGlowCol, uLightDir: U.uLightDir, uLightCol: U.uLightCol,
    uAmbient: U.uAmbient, uSunViewDir: U.uSunViewDir, uWind: U.uWind, uPlayer: U.uPlayer, uWet: U.uWet,
    uWorld: U.uWorld, uFlat: U.uFlat, uHeightTex: U.uHeightTex, uCtrl: U.uCtrl, uVolc: U.uVolc,
  }, extra || {});
}

// quick helper: inject code after/before a chunk include
export function inject(src, chunk, code, where = 'after') {
  const tag = `#include <${chunk}>`;
  if (!src.includes(tag)) { console.warn('inject: chunk not found', chunk); return src; }
  return src.replace(tag, where === 'after' ? tag + '\n' + code : code + '\n' + tag);
}
export function replaceChunk(src, chunk, code) {
  const tag = `#include <${chunk}>`;
  if (!src.includes(tag)) { console.warn('replaceChunk: chunk not found', chunk); return src; }
  return src.replace(tag, code);
}
