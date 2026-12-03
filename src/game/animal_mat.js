// Shared rigged, procedurally textured animal material (one program per species).
// Vertex stage: gait / neck / trunk / tail / ear animation driven by uniforms and the per-vertex rig attributes.
// Fragment stage: object-space coat patterns (Holstein patches, tiger stripes, bear / horse fur, wrinkled elephant hide) with
// directional hair streaks, hair-clump and crack bump-mapping, glossy eyes / hooves / noses and fur sheen.
import * as THREE from 'three';

// Per-creature material tables, filled in by creatures/index.js from each creature's file (coat / bump / rough / sheen).
export const BUMP = {};
export const ROUGH = {};
export const SHEEN = {};

export const VERT_COMMON = `#include <common>
attribute vec4 aRig; attribute vec4 aRig2; attribute vec4 aInfo;
uniform float uPh, uAmp, uHeadP, uHeadY, uTrunk, uTail, uEar, uRear, uTimeA;
varying vec3 vObj; varying vec3 vObjN; varying vec4 vInfo; varying float vPart;
vec3 rZ(vec3 d,float a){float c=cos(a),s=sin(a);return vec3(d.x*c-d.y*s,d.x*s+d.y*c,d.z);}
vec3 rY(vec3 d,float a){float c=cos(a),s=sin(a);return vec3(d.x*c+d.z*s,d.y,-d.x*s+d.z*c);}
vec3 rig(vec3 p){
  float part=aRig.x; vec3 pv=aRig.yzw;
  if(part<0.5) return p;
  if(part<4.5){
    float ph = uPh + ((part<1.5||part>3.5)?0.0:0.5);
    float a = sin(ph*6.2832)*uAmp*0.5;
    float sw = max(0.0, cos(ph*6.2832));
    float kw = smoothstep(aRig2.y+0.08, aRig2.y-0.08, p.y);
    vec3 kn = vec3(aRig2.x, aRig2.y, pv.z);
    p = kn + rZ(p-kn, -sw*uAmp*0.85*aRig2.w*kw);
    vec3 d = p - pv;
    if(part<2.5) a += uRear*1.1;
    vec3 r = rZ(d,a); r.y += sw*uAmp*0.035*clamp(-d.y*0.9,0.0,1.0);
    return pv + r;
  }
  vec3 d = p - pv;
  if(part<5.5){ float w = clamp(length(d)/aRig2.z, 0.0, 1.0); w = w*w*(3.0-2.0*w); return pv + rY(rZ(d, uHeadP*w*aRig2.w), uHeadY*w*aRig2.w); }
  if(part<6.5){ float w = clamp(length(d)/aRig2.z, 0.0, 1.0); return pv + rY(rZ(d, uTrunk*w*(0.4+0.6*w)), (uHeadY*0.5 + sin(uTimeA*1.3)*0.08)*w); }
  if(part<7.5){ float w = clamp(length(d)/aRig2.z, 0.0, 1.0); return pv + rY(d, sin(uTimeA*(2.0+uAmp*3.0) - w*2.2)*uTail*(0.25+0.9*w)); }
  return pv + rY(d, uEar*sign(pv.z));
}`;

export const FRAG_COMMON = `#include <common>
uniform float uVar, uSeed, uBump;
varying vec3 vObj; varying vec3 vObjN; varying vec4 vInfo; varying float vPart;
float hsh(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(hsh(i),hsh(i+vec3(1,0,0)),f.x),mix(hsh(i+vec3(0,1,0)),hsh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hsh(i+vec3(0,0,1)),hsh(i+vec3(1,0,1)),f.x),mix(hsh(i+vec3(0,1,1)),hsh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm3(vec3 p){ return vn(p)*0.55 + vn(p*2.07+17.3)*0.3 + vn(p*4.3+5.9)*0.15; }
// noise stretched along a hair direction (angle in the xy plane): thin streaks that follow the fur flow
float hairN(vec3 p, float ang, float f1, float f2){ float c=cos(ang), s=sin(ang); vec3 q=vec3(p.x*c+p.y*s, -p.x*s+p.y*c, p.z); return vn(vec3(q.x*f1, q.y*f2, q.z*f2)); }
vec2 worley(vec3 p){
  vec3 i=floor(p), f=fract(p); float d1=9.0, d2=9.0;
  for(int a=-1;a<2;a++) for(int b=-1;b<2;b++) for(int c=-1;c<2;c++){
    vec3 o=vec3(float(a),float(b),float(c)); vec3 q=i+o; vec3 r=vec3(hsh(q),hsh(q+7.31),hsh(q+13.77));
    float d=length(o+r-f); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d;
  }
  return vec2(d1,d2);
}
vec3 pert(vec3 N, vec3 pos, float h, float k){
  vec3 dpx=dFdx(pos), dpy=dFdy(pos); vec3 r1=cross(dpy,N), r2=cross(N,dpx); float det=dot(dpx,r1);
  vec3 g=sign(det)*(dFdx(h)*r1 + dFdy(h)*r2); return normalize(abs(det)*N - k*g);
}`;

// species-specific coat code (GLSL), registered from each creature file; it has access to P (seeded object position), mid, flowA, fHi, fMid, h1, h2, shade, diffuseColor, gH
export const COAT = {};

export function makeMaterial(kind, variant = 0, seed = 0) {
  const u = { uPh: { value: 0 }, uAmp: { value: 0 }, uHeadP: { value: 0 }, uHeadY: { value: 0 }, uTrunk: { value: 0 }, uTail: { value: 0 }, uEar: { value: 0 }, uRear: { value: 0 }, uTimeA: { value: 0 }, uVar: { value: variant }, uSeed: { value: seed }, uBump: { value: BUMP[kind] } };
  const opt = { vertexColors: true, roughness: ROUGH[kind], metalness: 0 };
  if (SHEEN[kind]) { opt.sheen = 1; opt.sheenRoughness = 0.55; opt.sheenColor = new THREE.Color(...SHEEN[kind]); }
  const m = new THREE.MeshPhysicalMaterial(opt);
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_COMMON)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(rig(position + normal*0.02) - rig(position));')
      .replace('#include <begin_vertex>', 'vec3 transformed = rig(position); vObj = position; vObjN = normal; vInfo = aInfo; vPart = aRig.x;');
    sh.fragmentShader = '#define SP_' + kind.toUpperCase() + '\n' + sh.fragmentShader.replace('#include <common>', FRAG_COMMON)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float mid = vInfo.x, flowA = vInfo.y;
  float pxs = length(fwidth(vObj));
  float fHi = 1.0 - smoothstep(0.0035, 0.011, pxs), fMid = 1.0 - smoothstep(0.012, 0.05, pxs);
  float gH = 0.0, shade = 1.0;
  vec3 P = vObj + vec3(uSeed*11.7, uSeed*5.3, uSeed*3.1);
  if (mid < 0.5) {
    float h1 = hairN(P, flowA, 9.0, 85.0), h2 = hairN(P+3.3, flowA, 5.0, 26.0);
    float fur = (h1-0.5)*fHi + (h2-0.5)*fMid;
    gH = fur*0.9; shade = 1.0 + fur*0.5;
    ${COAT[kind] || ''}
  } else if (mid < 1.5) {
    float g = vn(vec3(P.x*55.0, P.y*7.0, P.z*55.0)); gH = (g-0.5)*0.8*fMid; shade = 0.9 + 0.2*g;
  } else if (mid > 4.5) {
    float g = hairN(P, flowA, 3.0, 95.0); gH = (g-0.5)*fMid; diffuseColor.rgb *= 0.55 + 0.9*g; shade = 1.0;
  }
  diffuseColor.rgb *= shade * mix(0.64, 1.0, vInfo.w);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  if (mid > 0.5) roughnessFactor = mid < 1.5 ? 0.38 : mid < 2.5 ? 0.05 : mid < 3.5 ? 0.2 : mid < 4.5 ? 0.38 : 0.8;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = pert(normal, -vViewPosition, gH, uBump);`)
      // fur scatters sky light: without this the side away from the sun rendered almost black
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * 3.0 + diffuseColor.rgb * dot(reflectedLight.indirectDiffuse, vec3(0.3333)) * 9.0;');
  };
  m.customProgramCacheKey = () => 'animal3_' + kind;
  return m;
}
