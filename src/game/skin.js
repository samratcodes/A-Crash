// Surfaces as they look close to, drawn in the material itself (no texture files, nothing to load):
//  skin(mat)    painted aircraft metal. A real airframe is not one smooth colour: it is riveted panels, each a shade off its neighbour,
//               with a dark seam between them, streaked by rain and exhaust. The panels are laid out in the part's own coordinates
//               (the `skinP` attribute, see skinGeo), so the seams ring the hull and run along the wing however the part lies.
//  glassy(mat)  glazing that shows the sky: without a reflection a windscreen is a black hole. The sheen follows the sky light of the
//               scene, so it is bright by day and gone at night.
import * as THREE from 'three';

const HEAD = `
varying vec3 vSkinP;
uniform vec4 uSkin;       // panel size (m), seam half-width (m), how dark the seam is, how much grime
uniform float uSkinTone;  // how far one panel's shade may differ from the next
float skHash(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float skN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(skHash(vec3(i, 1.7)), skHash(vec3(i + vec2(1.0, 0.0), 1.7)), f.x), mix(skHash(vec3(i + vec2(0.0, 1.0), 1.7)), skHash(vec3(i + vec2(1.0, 1.0), 1.7)), f.x), f.y); }
`;
const BODY = `
  vec3 skP = vSkinP / uSkin.x, skF = max(fwidth(skP), vec3(1e-5)), skG = abs(fract(skP - 0.5) - 0.5), skW = vec3(uSkin.y / uSkin.x);
  vec3 skA = abs(normalize(cross(dFdx(vSkinP), dFdy(vSkinP))));                                  // which way the surface faces, in the part's frame
  // a seam where the surface crosses a panel boundary: antialiased, fading out with distance instead of shimmering, and not drawn for
  // the boundary planes the surface runs along
  vec3 skL = (1.0 - smoothstep(skW, skW + skF, skG)) * clamp(skW * 2.2 / skF, 0.0, 1.0) * (1.0 - smoothstep(0.5, 0.8, skA));
  float skLine = max(skL.x, max(skL.y, skL.z));
  float skTone = skHash(floor(skP)) - 0.5;
  float skGr = skN(vec2(vSkinP.z * 0.8 + vSkinP.x * 0.8, vSkinP.y * 0.3)) * 0.6 + skN(vSkinP.zy * 4.6 + vSkinP.x * 2.9) * 0.4;   // streaks running down, and fine mottling
  diffuseColor.rgb *= (1.0 + skTone * uSkinTone) * (1.0 - uSkin.w * skGr) * (1.0 - skLine * uSkin.z);
`;

/** painted, panelled metal. cell = panel size in metres, seam = half the seam's width, dark = how dark the seam, tone = shade
 *  difference between panels, grime = dirt. Meshes that use the material need the skinP attribute: call skinGeo(root) once built. */
export function skin(mat, { cell = 1.2, seam = 0.011, dark = 0.34, tone = 0.1, grime = 0.2 } = {}) {
  mat.userData.skin = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSkin = { value: new THREE.Vector4(cell, seam, dark, grime) }; sh.uniforms.uSkinTone = { value: tone };
    sh.vertexShader = 'attribute vec3 skinP;\nvarying vec3 vSkinP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSkinP = skinP;');
    sh.fragmentShader = HEAD + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + BODY)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + skTone * 0.16 + skGr * 0.14 - 0.06, 0.05, 1.0);');
  };
  mat.customProgramCacheKey = () => 'skin';
  return mat;
}

/** every mesh under root that wears a skin() material gets its panel coordinates: its own vertex positions, kept as they are now, so they
 *  survive merging, mirroring and being laid on the ground at an angle */
export function skinGeo(root) {
  root.traverse((n) => { if (n.isMesh && n.material && n.material.userData && n.material.userData.skin && n.geometry && !n.geometry.attributes.skinP) n.geometry.setAttribute('skinP', n.geometry.attributes.position.clone()); });
  return root;
}

/** glazing: a sheen of sky that strengthens towards a glancing view, on top of whatever the material already does */
export function glassy(mat, k = 0.55) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlassK = { value: k };
    sh.fragmentShader = 'uniform float uGlassK;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  #if NUM_HEMI_LIGHTS > 0
  { float gF = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2); totalEmissiveRadiance += hemisphereLights[0].skyColor * (0.07 + gF * uGlassK) * 0.3183; }
  #endif`);
  };
  mat.customProgramCacheKey = () => 'glassy';
  return mat;
}

// ---- ground seen from a man's height: concrete, tarmac and turf are grainy. grit() lays two sizes of fine grain over a material's
// colour, mapped by position in the world (so any flat surface can wear it, whatever its own texture is stretched to).
let GRIT = null;
function gritTex() {
  if (GRIT) return GRIT;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), id = g.createImageData(S, S), d = id.data;
  let s = 1234567; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const coarse = new Float32Array(64 * 64).map(() => R());                                             // pebbles: a coarser layer under the sand
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, cz = coarse[((y >> 2) & 63) * 64 + ((x >> 2) & 63)], v = R() * 0.62 + cz * 0.38, w = R();
    d[i] = Math.pow(v, 1.15) * 255; d[i + 1] = (w * 0.5 + cz * 0.5) * 255; d[i + 2] = 128; d[i + 3] = 255; }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return (GRIT = t);
}
/** fine = size of the fine grain's tile in metres (a middle size four times larger is laid with it), coarse = of the mottling,
 *  k = strength (0.3 is plain to see, 0.15 subtle) */
export function grit(mat, { fine = 1.2, coarse = 7, k = 0.3 } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGrit = { value: gritTex() }; sh.uniforms.uGritS = { value: new THREE.Vector3(1 / fine, 1 / coarse, k) };
    sh.vertexShader = 'varying vec3 vGritP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGritP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vGritP;\nuniform sampler2D uGrit;\nuniform vec3 uGritS;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float grF = texture2D(uGrit, vGritP.xz * uGritS.x).r, grM = texture2D(uGrit, vGritP.xz * uGritS.x * 0.23 + 0.11).r, grC = texture2D(uGrit, vGritP.zx * uGritS.y + 0.37).g, grV = (grF * 0.4 + grM * 0.35 + grC * 0.25) - 0.5;
  diffuseColor.rgb *= 1.0 + grV * uGritS.z * 2.0;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor - grV * 0.25, 0.05, 1.0);');
  };
  mat.customProgramCacheKey = () => 'grit';
  return mat;
}

// ---- plain painted, rusted or cast surfaces on the island's structures: a flat colour reads as plastic. relief() gives any such material
// a grain it can be seen to have: mottled colour and a fine physical roughness that catches the light, laid by world position on
// whichever of the three axes the surface faces (so boxes, plates and pipes all get it without any texture coordinates).
export function relief(mat, { size = 1.6, k = 0.26, bump = 0.5 } = {}) {
  if (mat.userData.relief) return mat;
  mat.userData.relief = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGrit = { value: gritTex() }; sh.uniforms.uRel = { value: new THREE.Vector3(1 / size, k, bump) };
    sh.vertexShader = 'varying vec3 vRelP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  { vec4 rp = vec4(transformed, 1.0);\n  #ifdef USE_INSTANCING\n  rp = instanceMatrix * rp;\n  #endif\n  vRelP = (modelMatrix * rp).xyz; }');
    sh.fragmentShader = 'varying vec3 vRelP;\nuniform sampler2D uGrit;\nuniform vec3 uRel;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 rlW = abs(normalize(cross(dFdx(vRelP), dFdy(vRelP)))); rlW = rlW * rlW; rlW /= (rlW.x + rlW.y + rlW.z);
  vec3 rlQ = vRelP * uRel.x;
  float rlH = dot(rlW, vec3(texture2D(uGrit, rlQ.zy).r, texture2D(uGrit, rlQ.xz).r, texture2D(uGrit, rlQ.xy).r)) * 0.6
            + dot(rlW, vec3(texture2D(uGrit, rlQ.zy * 0.19 + 0.3).g, texture2D(uGrit, rlQ.xz * 0.19 + 0.3).g, texture2D(uGrit, rlQ.xy * 0.19 + 0.3).g)) * 0.4;
  diffuseColor.rgb *= 1.0 + (rlH - 0.5) * uRel.y * 2.0;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + (0.5 - rlH) * 0.3, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 rlS = dFdx(-vViewPosition), rlT = dFdy(-vViewPosition); float rlX = dFdx(rlH), rlY = dFdy(rlH);       // the grain as real relief: the normal leans down its slope
    vec3 rlR1 = cross(rlT, normal), rlR2 = cross(normal, rlS); float rlD = dot(rlS, rlR1);
    normal = normalize(abs(rlD) * normal - uRel.z * 0.02 * sign(rlD) * (rlX * rlR1 + rlY * rlR2)); }`);
  };
  mat.customProgramCacheKey = () => 'relief';
  return mat;
}

// ---- masonry that has stood in the rain for years. weather() works on any wall material, with or without its own textures: dark
// streaks run down the faces, blotches of green damp spread across them, and the whole surface varies in tone from metre to metre.
// Floors and roofs (anything facing up) only get the change of tone.
export function weather(mat, { k = 1 } = {}) {
  if (mat.userData.weather) return mat; mat.userData.weather = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGrit = { value: gritTex() }; sh.uniforms.uWeaK = { value: k };
    sh.vertexShader = 'varying vec3 vWeaP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  { vec4 wq = vec4(transformed, 1.0);\n  #ifdef USE_INSTANCING\n  wq = instanceMatrix * wq;\n  #endif\n  vWeaP = (modelMatrix * wq).xyz; }');
    sh.fragmentShader = 'varying vec3 vWeaP;\nuniform sampler2D uGrit;\nuniform float uWeaK;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 wA = abs(normalize(cross(dFdx(vWeaP), dFdy(vWeaP)))); float wSide = 1.0 - smoothstep(0.45, 0.8, wA.y), wU = wA.x > wA.z ? vWeaP.z : vWeaP.x;
    float wS = texture2D(uGrit, vec2(wU * 0.21, vWeaP.y * 0.013)).g * 0.6 + texture2D(uGrit, vec2(wU * 0.057 + 0.4, vWeaP.y * 0.021 + 0.3)).g * 0.4;     // columns of stain: each its own width, length and strength
    float wB = texture2D(uGrit, vec2(wU, vWeaP.y) * 0.043 + 0.17).g, wT = texture2D(uGrit, vec2(wU + vWeaP.y * 0.3, vWeaP.y - wU * 0.3) * 0.0125 + 0.6).g;
    vec3 wC = diffuseColor.rgb * (1.0 + (wT - 0.5) * 0.36);
    wC = mix(wC, wC * vec3(0.46, 0.45, 0.42), smoothstep(0.52, 0.74, wS) * 0.6 * wSide * uWeaK);
    wC = mix(wC, wC * vec3(0.6, 0.7, 0.5), smoothstep(0.55, 0.78, wB) * 0.45 * wSide * uWeaK);
    diffuseColor.rgb = wC; }`);
  };
  mat.customProgramCacheKey = () => 'weather';
  return mat;
}
