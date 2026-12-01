// /plane - a simple turntable for the cargo plane model (plane_model.js): drag to orbit, scroll to zoom.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildPlane } from './plane_model.js';

export function startPlaneView(host) {
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100%;height:100%;display:block'; host.appendChild(canvas);
  const note = document.createElement('div'); note.textContent = 'Cargo plane · drag to orbit · scroll to zoom';
  note.style.cssText = 'position:absolute;left:18px;bottom:14px;font:600 12px system-ui;letter-spacing:.14em;text-transform:uppercase;color:#ffffffb0;pointer-events:none';
  host.appendChild(note);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fb4d6); scene.fog = new THREE.Fog(0x8fb4d6, 180, 600);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 2000); camera.position.set(34, 12, 40);
  const sun = new THREE.DirectionalLight(0xfff2dc, 3.0); sun.position.set(0.6, 1, 0.5); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x54606a, 1.5));
  const plane = buildPlane(); scene.add(plane.root);
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.target.set(0, 2, -1); controls.autoRotate = true; controls.autoRotateSpeed = 0.9;
  controls.minDistance = 12; controls.maxDistance = 160;
  let raf = 0, last = performance.now(), dead = false;
  const resize = () => { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  window.addEventListener('resize', resize); resize();
  const tick = (now) => {
    if (dead) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const p of plane.props) p.g.rotation.z += p.rate * dt;
    controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  window.__planeView = { plane, camera, controls };
  return () => { dead = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); controls.dispose(); renderer.dispose(); host.replaceChildren(); };
}
