// The film look: the scene is drawn into a high-range buffer, bright things glow (bloom), and the picture is graded like film
// (filmic tone curve, a little contrast, cool shadows and warm highlights, a vignette, fine grain). One instance per renderer.
// Usage each frame:  post.render(scene, camera, () => extraDrawsIntoTheSameBuffer())   (falls back to a plain render when off).
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// dual-filter blur (Kawase): cheap, wide, smooth
const DOWN = `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; uniform float uThr;
void main(){ vec2 h = uTexel * 0.5; vec3 c = texture2D(tMap, vUv).rgb * 4.0;
  c += texture2D(tMap, vUv - h).rgb + texture2D(tMap, vUv + h).rgb + texture2D(tMap, vUv + vec2(h.x, -h.y)).rgb + texture2D(tMap, vUv - vec2(h.x, -h.y)).rgb; c *= 0.125;
  if (uThr > 0.0) { c = min(c, vec3(3.5)); float l = max(c.r, max(c.g, c.b)), k = clamp((l - uThr) / max(uThr * 0.6, 1e-4), 0.0, 1.0); c *= k * k * (3.0 - 2.0 * k); }
  gl_FragColor = vec4(c, 1.0); }`;
const UP = `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; uniform float uGain;
void main(){ vec2 h = uTexel * 0.5; vec3 c = texture2D(tMap, vUv + vec2(-h.x * 2.0, 0.0)).rgb + texture2D(tMap, vUv + vec2(h.x * 2.0, 0.0)).rgb + texture2D(tMap, vUv + vec2(0.0, h.y * 2.0)).rgb + texture2D(tMap, vUv + vec2(0.0, -h.y * 2.0)).rgb;
  c += (texture2D(tMap, vUv + vec2(-h.x, h.y)).rgb + texture2D(tMap, vUv + h).rgb + texture2D(tMap, vUv + vec2(h.x, -h.y)).rgb + texture2D(tMap, vUv - h).rgb) * 2.0;
  gl_FragColor = vec4(c / 12.0 * uGain, 1.0); }`;
const FINAL = `varying vec2 vUv; uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uBloom, uTime, uSat, uCon, uVig, uGrain, uExp, uFade, uSharp; uniform vec3 uLo, uHi; uniform vec2 uRes;
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main(){
  // edges are steepened before anything else: each pixel is pushed away from the mean of its four neighbours, but never past the
  // darkest or brightest of them, so lines and textures come out crisp with no halo (and a picture drawn below screen size keeps its bite)
  vec2 px = 1.0 / uRes; vec3 c = texture2D(tScene, vUv).rgb;
  vec3 n1 = texture2D(tScene, vUv + vec2(0.0, px.y)).rgb, n2 = texture2D(tScene, vUv - vec2(0.0, px.y)).rgb, n3 = texture2D(tScene, vUv + vec2(px.x, 0.0)).rgb, n4 = texture2D(tScene, vUv - vec2(px.x, 0.0)).rgb;
  c = clamp(c + (c - (n1 + n2 + n3 + n4) * 0.25) * uSharp, min(c, min(min(n1, n2), min(n3, n4))), max(c, max(max(n1, n2), max(n3, n4))));
  c += texture2D(tBloom, vUv).rgb * uBloom;
  c *= uExp;
  #ifdef TONE_MAPPING
    c = toneMapping(c);
  #endif
  c = clamp(c, 0.0, 1.0);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);                                   // saturation
  c = mix(c, c * c * (3.0 - 2.0 * c), uCon);                   // a gentle S-curve
  c *= mix(uLo, uHi, smoothstep(0.0, 0.75, l));                // split tone: shadows one way, highlights the other
  vec2 q = vUv - 0.5; q.x *= mix(1.0, uRes.x / uRes.y, 0.35);
  c *= 1.0 - uVig * smoothstep(0.32, 0.95, length(q) * 1.25);  // vignette
  c *= 1.0 - uFade;
  gl_FragColor = linearToOutputTexel(vec4(max(c, 0.0), 1.0));
  gl_FragColor.rgb += (hash(vUv * uRes + fract(uTime) * 91.7) - 0.5) * uGrain;   // fine film grain, added to the finished picture
}`;

/** the grade for each world: [saturation, contrast, vignette, exposure, shadows tint, highlights tint, bloom] */
export const LOOKS = {   // tuned on laptop graphics (Intel UHD): a light hand, so the grass keeps its colour and the sky does not turn to haze
  day: { sat: 1.1, con: 0.2, vig: 0.18, exp: 1.08, lo: [0.98, 1.0, 1.03], hi: [1.02, 1.0, 0.98], bloom: 0.14 },
  past: { sat: 0.95, con: 0.32, vig: 0.32, exp: 0.92, lo: [0.9, 1.0, 1.04], hi: [1.04, 1.0, 0.93], bloom: 0.26 },
  god: { sat: 1.12, con: 0.3, vig: 0.36, exp: 0.55, lo: [0.88, 0.97, 1.12], hi: [1.07, 1.0, 0.88], bloom: 0.2 },       // the spirit on screen: the day sinks to a storm-blue dusk and the gold burns
  film: { sat: 1.05, con: 0.16, vig: 0.2, exp: 1.1, lo: [0.98, 1.0, 1.03], hi: [1.02, 1.0, 0.98], bloom: 0.16 },      // films: close to the day look, so shade keeps its detail
};

export function makePost(renderer, opts = {}) {
  const gl2 = renderer.capabilities.isWebGL2 !== false;
  const out = { kick: 0, hurt: 0, on: opts.on !== false && gl2, look: { ...LOOKS.day, lo: [...LOOKS.day.lo], hi: [...LOOKS.day.hi] }, fade: 0, rt: null };
  const N = 5, sz = new THREE.Vector2(); let W = 0, H = 0, mips = [], broken = false;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene();
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(tri, null); quad.frustumCulled = false; sc.add(quad);
  const sm = (fs, u, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const mDown = sm(DOWN, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uThr: { value: 0 } });
  const mUp = sm(UP, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
  const mFin = sm(FINAL, { tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.4 }, uTime: { value: 0 }, uSat: { value: 1 }, uCon: { value: 0.3 }, uVig: { value: 0.3 }, uGrain: { value: 0.013 }, uSharp: { value: 1.1 }, uExp: { value: 1 }, uFade: { value: 0 },
    uLo: { value: new THREE.Vector3(1, 1, 1) }, uHi: { value: new THREE.Vector3(1, 1, 1) }, uRes: { value: new THREE.Vector2(1, 1) } }, { toneMapped: true });
  const mk = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  function size() {
    renderer.getDrawingBufferSize(sz); if (sz.x === W && sz.y === H && out.rt) return;
    W = sz.x; H = sz.y; if (out.rt) out.rt.dispose(); for (const m of mips) m.dispose();
    out.rt = mk(W, H, { depthBuffer: true, samples: opts.samples == null ? 4 : opts.samples });
    mips = []; let w = W, h = H; for (let i = 0; i < N; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); mips.push(mk(w, h)); }
    mFin.uniforms.uRes.value.set(W, H);
  }
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(sc, cam); };
  /** point the renderer at the scene buffer (for shader warm-up: programs are built for the buffer they will be drawn into) */
  out.bind = () => { if (!out.on || broken) return false; size(); renderer.setRenderTarget(out.rt); return true; };
  out.unbind = () => renderer.setRenderTarget(null);
  /** ease the grade toward a named look (LOOKS) */
  out.toward = (name, k = 1) => { const L = LOOKS[name] || LOOKS.day, o = out.look; for (const key of ['sat', 'con', 'vig', 'exp', 'bloom']) o[key] += (L[key] - o[key]) * k; for (let i = 0; i < 3; i++) { o.lo[i] += (L.lo[i] - o.lo[i]) * k; o.hi[i] += (L.hi[i] - o.hi[i]) * k; } };
  out.render = (scene, camera, extra, time = 0) => {
    if (!out.on || broken) { renderer.setRenderTarget(null); renderer.render(scene, camera); if (extra) extra(); return; }
    try {
      size();
      renderer.setRenderTarget(out.rt); renderer.render(scene, camera); if (extra) extra();
      const ac = renderer.autoClear, sa = renderer.shadowMap.autoUpdate, sn = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
      renderer.autoClear = true;
      let src = out.rt; for (let i = 0; i < N; i++) { mDown.uniforms.tMap.value = src.texture; mDown.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); mDown.uniforms.uThr.value = i === 0 ? 1.5 : 0; /* only real light sources glow: one over-bright speck no longer swells into an orb */ pass(mDown, mips[i]); src = mips[i]; }
      renderer.autoClear = false;
      for (let i = N - 1; i > 0; i--) { mUp.uniforms.tMap.value = mips[i].texture; mUp.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height); mUp.uniforms.uGain.value = 1; pass(mUp, mips[i - 1]); }
      renderer.autoClear = true;
      const u = mFin.uniforms, o = out.look; u.tScene.value = out.rt.texture; u.tBloom.value = mips[0].texture; const kk = out.kick, hh = out.hurt;   // kick: a flash of light (a crystal taken, the portal waking); hurt: near death the colour drains and the frame closes in
      u.uBloom.value = o.bloom * (1 + kk * 2.2); u.uTime.value = time; u.uSat.value = o.sat * (1 - 0.65 * hh); u.uCon.value = o.con + 0.2 * hh; u.uVig.value = o.vig + 0.35 * hh; u.uExp.value = o.exp * (1 + kk * 0.55); u.uFade.value = out.fade;
      u.uLo.value.set(o.lo[0], o.lo[1], o.lo[2]); u.uHi.value.set(o.hi[0], o.hi[1], o.hi[2]);
      pass(mFin, null);
      renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sa; renderer.shadowMap.needsUpdate = sn;
    } catch (e) { broken = true; renderer.setRenderTarget(null); renderer.render(scene, camera); if (extra) extra(); }
  };
  return out;
}
