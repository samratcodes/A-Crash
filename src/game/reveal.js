// Establishing shots: the first time you come upon a place of the story, the camera leaves you for a few seconds, cranes up and sweeps
// round it with its name on the screen, then gives the view back exactly where it was. Space, Enter or a click skips it.
// Nothing can hurt you while it plays (main.js ignores damage during a film) and for a moment afterwards.
import * as THREE from 'three';

export function makeReveal(game) {
  const { camera, player, groundH } = game;
  const out = { on: false }; let R = null, el = null, tail = 0;
  const V = new THREE.Vector3(), L = new THREE.Vector3();
  const title = (t, s) => {
    if (!el) { el = document.createElement('div'); el.style.cssText = 'position:fixed;left:0;right:0;bottom:17vh;z-index:61;pointer-events:none;text-align:center;opacity:0;transition:opacity .9s ease;font-family:Georgia,"Times New Roman",serif;color:#fff4d8;text-shadow:0 2px 18px #000c,0 0 2px #000';
      el.innerHTML = '<div style="font-size:clamp(22px,3.6vw,46px);letter-spacing:.32em;text-transform:uppercase;padding-left:.32em"></div><div style="width:min(38vw,420px);height:1px;margin:14px auto 12px;background:linear-gradient(90deg,transparent,#e7b75c,transparent)"></div><div style="font:500 clamp(11px,1.15vw,15px)/1.3 system-ui,sans-serif;letter-spacing:.42em;text-transform:uppercase;color:#e7c98a;padding-left:.42em"></div>'; document.body.appendChild(el); }
    el.children[0].textContent = t || ''; el.children[2].textContent = s || ''; el.children[1].style.display = s ? '' : 'none'; el.style.opacity = t ? '1' : '0';
  };
  const skip = (e) => { if (!R || R.t < 0.6) return; if (e.type === 'keydown' && e.code !== 'Space' && e.code !== 'Enter') return; R.t = Math.max(R.t, R.dur - 0.3); };
  addEventListener('keydown', skip); addEventListener('pointerdown', skip);
  /** o: { p: {x, z, y?}, title, sub, dur, d0, d1 (distance), u0, u1 (height above the place), a0 (bearing the camera starts on), sweep (radians), look (metres above the place), fov, onDone } */
  out.play = (o) => {
    if (R || game.cine || game.dead || (player.seated && !o.force)) return false;
    const p = o.p, py = p.y != null ? p.y : groundH(p.x, p.z);
    const a0 = o.a0 != null ? o.a0 : Math.atan2(player.pos.x - p.x, player.pos.z - p.z);
    R = { o, p: { x: p.x, y: py, z: p.z }, a0, t: 0, dur: o.dur || 4.4, keep: { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch, fov: camera.fov } };
    player.cine = true; game.cine = true; document.body.classList.add('cine'); out.on = true;
    const b = document.getElementById('bars'); if (b) b.classList.add('on');
    setTimeout(() => { if (R && R.o === o) title(o.title, o.sub); }, 450);
    return true;
  };
  function end() {
    const k = R.keep, o = R.o; R = null; title('');
    camera.fov = player.baseFov || k.fov; camera.updateProjectionMatrix();
    if (!o.force) { player.pos.set(k.x, k.y, k.z); player.yaw = k.yaw; player.pitch = k.pitch; if (player.vel) player.vel.set(0, 0, 0); }
    player.cine = false; game.cine = false; document.body.classList.remove('cine'); out.on = false; tail = 0.45;
    const b = document.getElementById('bars'); if (b) b.classList.remove('on');
    if (game.health) game.health.inv = Math.max(game.health.inv || 0, 2);
    if (o.onDone) try { o.onDone(); } catch (e) { /* the film is over either way */ }
  }
  out.update = (dt) => {
    if (!R) { if (tail > 0) { tail -= dt; if (game.post) game.post.fade = Math.max(0, tail / 0.45); } return; }
    if (game.dead) { end(); return; }
    const o = R.o; R.t += dt; if (o.live) { R.p.x = o.p.x; R.p.z = o.p.z; if (o.p.y != null) R.p.y = o.p.y; }   // a moving subject (the helicopter)
    const k = Math.min(1, R.t / R.dur), e = k * k * (3 - 2 * k);
    const a = R.a0 + (o.sweep != null ? o.sweep : 0.7) * (e - 0.5), d = (o.d0 || 40) + ((o.d1 || 30) - (o.d0 || 40)) * e, up = (o.u0 != null ? o.u0 : 6) + ((o.u1 != null ? o.u1 : 14) - (o.u0 != null ? o.u0 : 6)) * e;
    V.set(R.p.x + Math.sin(a) * d, 0, R.p.z + Math.cos(a) * d); V.y = Math.max(groundH(V.x, V.z) + 2.2, R.p.y + up);
    // keep the lens clear of the ground between it and the place
    for (let i = 1; i < 6; i++) { const q = i / 6, gx = V.x + (R.p.x - V.x) * q, gz = V.z + (R.p.z - V.z) * q, need = groundH(gx, gz) + 1.5 - (R.p.y + (o.look != null ? o.look : 3)) * q; if (V.y * (1 - q) < need) V.y = need / (1 - q); }
    camera.position.copy(V); L.set(R.p.x, R.p.y + (o.look != null ? o.look : 3), R.p.z); camera.lookAt(L);
    const f = o.fov || 46; if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
    if (game.post) game.post.fade = Math.max(0, 1 - R.t / 0.4, (R.t - (R.dur - 0.4)) / 0.4);
    if (R.t >= R.dur) end();
  };
  return out;
}
