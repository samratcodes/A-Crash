// The risen dead of Verdant Isle. They only wake where the story says (haunted ground, the dark jungle, the old mine).
// They are a fight, not a fright: rotted figures that shamble straight at you, wind up before they claw (time slows and Q shoves them
// over, like any animal), take bullets like anything else and go down for good after a few hits. No freezing, no teleporting, no screams.
import * as THREE from 'three';
import { groundH } from './world.js';
import { buildFigure } from './haunt.js';

const TAU = Math.PI * 2;

// The zombies use a real rigged model (public/models/zombie.glb: "Male City Zombie" by Rikindle3D, CC0) with its own walk, attack,
// hit and death animations. It loads once in the background; until it is in, the old placeholder figure stands in.
let zombieAsset = null;
function loadZombie() {
  if (!zombieAsset) zombieAsset = Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/utils/SkeletonUtils.js')])
    .then(([{ GLTFLoader }, SU]) => new Promise((res, rej) => new GLTFLoader().load('/models/zombie.glb', (g) => res({ gltf: g, clone: SU.clone }), undefined, rej)))
    .catch(() => null);
  return zombieAsset;
}
function attachModel(w, scene, asset) {
  const holder = new THREE.Group(), body = asset.clone(asset.gltf.scene); holder.add(body); holder.visible = false; scene.add(holder);
  body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(body), acts = {};
  for (const c of asset.gltf.animations) acts[c.name] = mixer.clipAction(c);
  for (const n of ['Attack', 'Attack2', 'Attack3', 'Death', 'HitReact']) if (acts[n]) { acts[n].setLoop(THREE.LoopOnce, 1); acts[n].clampWhenFinished = true; }
  const M = { holder, mixer, acts, cur: null, walk: Math.random() < 0.5 ? 'Walk' : 'Walk2', size: 1.0 + Math.random() * 0.1,
    play(name, speed = 1, fade = 0.2) {
      const a = acts[name]; if (!a) return; a.timeScale = speed;
      if (M.cur === a) return;
      a.reset(); a.fadeIn(fade).play(); if (M.cur) M.cur.fadeOut(fade); M.cur = a;
    } };
  holder.scale.setScalar(M.size);
  w.model = M; w.fig.root.visible = false; if (!globalThis.__zWarm && globalThis.__warmObj) { globalThis.__zWarm = 1; globalThis.__warmObj(holder); }
}


export function makeWraiths(game) {
  const { scene, player, audio } = game;
  const list = [], zones = [];
  const out = { list, zones, kills: 0, onKill: null, onAttack: null, active: 0, nearest: 1e9 };
  const rnd = Math.random;

  function make() {
    const fig = buildFigure(); fig.root.scale.setScalar(0.96 + rnd() * 0.14); scene.add(fig.root);
    fig.mat.emissive.setHex(0x0d1708); fig.mat.color.setHex(0x46553a);
    const w = { kind: 'wraith', cfg: { name: 'Zombie' }, mass: 1, kx: 0, kz: 0, fig, x: 0, z: 0, y: 0, hp: 70, max: 70, dead: true, vis: 0, cd: 0, respawn: rnd() * 6, home: null, ph: rnd() * 9, hurt: 0, boss: false, hitS: [] };
    w.hitSpheres = (o) => { if (w.dead || w.vis < 0.3) return; if (w.model) { const s = w.model.size, lie = 1 - 0.75 * (w.fallA || 0); o.push([w.x, w.y + 0.62 * s * lie, w.z, 0.42 * s, 0], [w.x, w.y + 1.18 * s * lie, w.z, 0.36 * s, 0], [w.x, w.y + 1.64 * s * lie, w.z, 0.2 * s, 1]); return; } const s = fig.root.scale.y; o.push([w.x, w.y + 1.1 * s, w.z, 0.62 * s, 0], [w.x, w.y + 2.4 * s, w.z, 0.32 * s, 1]); };
    w.height = 1.9;
    loadZombie().then((asset) => { if (asset) attachModel(w, scene, asset); });
    w.damage = (dmg) => { if (w.dead) return; w.hp -= dmg; w.hurt = 0.3; if (w.hp <= 0) dissolve(w, true); else if (w.model && !(w.wind > 0)) { w.model.cur = null; w.model.play('HitReact', 2.4, 0.08); w.stagger = 0.55; } };
    w.push = (vx, vz) => { w.kx += vx; w.kz += vz; };
    list.push(w); return w;
  }
  function dissolve(w, killed) {
    w.dead = true; w.respawn = killed ? 26 + rnd() * 16 : 5 + rnd() * 5;   // hp is refilled when it rises again, so the kill still counts w.kx = w.kz = 0; w.downT = 0; w.fallA = 0; w.wind = 0;
    w.corpse = killed && w.model ? 7 : 0; if (w.corpse) { w.model.cur = null; w.model.play('Death', 1.5, 0.1); }
    if (killed) { out.kills++; audio.snap((rnd() - 0.5), 0.5); if (out.onKill) out.onKill(w); }
  }
  function placeNear(w, z) {
    const px = player.pos.x, pz = player.pos.z;
    for (let k = 0; k < 14; k++) {
      const behind = rnd() < 0.2, a = behind ? Math.atan2(Math.cos(player.yaw), Math.sin(player.yaw)) + (rnd() - 0.5) * 2.4 : rnd() * TAU, r = 24 + rnd() * 14, x = px + Math.cos(a) * r, zz = pz + Math.sin(a) * r;
      if (Math.hypot(x - z.x, zz - z.z) > z.r) continue;
      w.x = x; w.z = zz; w.y = groundH(x, zz); return true;
    }
    return false;
  }
  /** a haunted patch of ground: n wraiths wake whenever the player is within zone.r of its centre */
  out.addZone = (zn, n = 3) => { const z = { ...zn, n, ws: [] }; for (let i = 0; i < n; i++) { const w = make(); w.home = z; z.ws.push(w); } zones.push(z); return z; };
  out.clearZone = (z) => { for (const w of z.ws) { w.dead = true; w.respawn = 1e9; w.corpse = 0; w.fig.set(0); if (w.model) w.model.holder.visible = false; } z.off = true; };
  out.reset = () => { for (const w of list) { w.dead = true; w.respawn = 2 + rnd() * 4; w.corpse = 0; w.fig.set(0); if (w.model) w.model.holder.visible = false; } };
  out.targets = () => list;

  out.update = (dt, st) => {
    const px = player.pos.x, pz = player.pos.z, f0 = -Math.sin(player.yaw), f1 = -Math.cos(player.yaw), dim = game.dimension || 0;
    let near = 1e9, act = 0;
    for (const z of zones) {
      const inside = !z.off && !dim && st.alive && Math.hypot(px - z.x, pz - z.z) < z.r;
      z.inside = inside; let up = 0; for (const w of z.ws) if (!w.dead) up++;          // no more than four on their feet at once
      for (const w of z.ws) {
        if (w.dead) {
          if (w.model) { const M = w.model; if (w.corpse > 0) { w.corpse -= dt; M.mixer.update(dt); M.holder.position.y = w.y - Math.max(0, 1.5 - w.corpse) * 0.5; if (w.corpse <= 0) M.holder.visible = false; continue; } M.holder.visible = false; w.vis = 0; }
          else { w.vis = Math.max(0, w.vis - dt * 2); if (w.vis <= 0.01) w.fig.set(0); else w.fig.set(w.vis * 0.85); }
          if (inside && (w.respawn -= dt) <= 0 && up < (z.cap || 4) && placeNear(w, z)) { up++; w.dead = false; w.hp = w.max; w.vis = 0; w.cd = 1.5; }
          continue;
        }
        act++;
        if (!inside) { w.vis = Math.max(0, w.vis - dt * 0.8); if (w.model) { w.model.holder.position.y = w.y - (1 - w.vis) * 2.0; if (w.vis <= 0.02) w.model.holder.visible = false; } else w.fig.set(w.vis * 0.85); if (w.vis <= 0.02) { w.dead = true; w.respawn = 3; } continue; }
        const dx = px - w.x, dz = pz - w.z, d = Math.hypot(dx, dz) || 1, dot = (dx * f0 + dz * f1) / d;
        near = Math.min(near, d);
        w.vis = Math.min(1, w.vis + dt * 1.6); w.cd -= dt; w.hurt = Math.max(0, w.hurt - dt);
        // shoved: it slides back, goes over on its back, lies there a moment and gets up again
        if (w.kx || w.kz) { w.x += w.kx * dt; w.z += w.kz * dt; const f = Math.pow(0.04, dt); w.kx *= f; w.kz *= f; if (Math.hypot(w.kx, w.kz) < 0.25) w.kx = w.kz = 0; }
        w.downT = (w.downT || 0) - dt; const down = w.downT > 0, lying = w.downT > 0.5;
        w.fallA = (w.fallA || 0) + ((lying ? 1 : 0) - (w.fallA || 0)) * Math.min(1, dt * (lying ? 9 : 5));
        // a shambling walk straight at you: slow, a little quicker at night and once it is close
        w.stagger = (w.stagger || 0) - dt;
        const rising = w.model && w.vis < 0.95, speed = down || rising || w.stagger > 0 ? 0 : (1.9 + 0.8 * (st.night || 0)) * (d < 7 ? 1.35 : 1) * (out.speedK || 1);
        if (!down && d > 1.6) { w.x += dx / d * speed * dt; w.z += dz / d * speed * dt; }
        w.y += (groundH(w.x, w.z) - w.y) * Math.min(1, dt * 8);
        // it winds up before it claws: that is the moment time slows and a shove knocks it over
        if (!down && d < 2.3 && w.cd <= 0 && !(w.wind > 0) && st.alive) { w.wind = 0.5; if (out.onAttack) out.onAttack(w); }
        if (w.wind > 0) { if (down) w.wind = 0; else if ((w.wind -= dt) <= 0) { w.cd = 1.6; if (d < 2.7 && game.hurt) { game.hurt(9, w.x, w.z, 'wraith'); if (audio.thud) audio.thud(0.6); } } }
        if ((w.groan = (w.groan == null ? rnd() * 4 : w.groan) - dt) <= 0 && d < 32) { w.groan = 4 + rnd() * 5; audio.call('growl', d, -(dx * -f1 + dz * f0) / d); }
        if (w.model) {
          // the real model: it claws its way up out of the ground, shambles at you, swings, staggers when shot and topples when shoved
          const M = w.model, rise = Math.min(1, w.vis);
          M.holder.visible = true; M.holder.position.set(w.x, w.y - (1 - rise) * 2.0, w.z);
          M.holder.rotation.set(-(w.fallA || 0) * 1.45, Math.atan2(dx, dz), 0, 'YXZ');
          if (w.wind > 0) M.play(w.atk || (w.atk = ['Attack', 'Attack2', 'Attack3'][(rnd() * 3) | 0]), 2.6, 0.1);
          else if (down) { M.play('Idle2', 0.4, 0.15); w.atk = null; }
          else if (w.stagger > 0) { /* HitReact is playing */ }
          else if (w.cd > 1.1) { /* let the swing finish */ }
          else if (d > 1.6 && speed > 0) { M.play(M.walk, M.walk === 'Walk2' ? 0.9 : 1.5, 0.25); w.atk = null; }
          else { M.play('Idle', 1, 0.3); w.atk = null; }
          M.mixer.update(dt);
          continue;
        }
        const sway = Math.sin(st.t * 2.4 + w.ph);
        w.fig.root.position.set(w.x, w.y + 0.05 + Math.abs(sway) * 0.05 - w.fallA * 0.2, w.z);
        w.fig.root.rotation.set(0.16 + (w.wind > 0 ? 0.3 : 0) - w.fallA * 1.45, Math.atan2(dx, dz) + sway * 0.08, sway * 0.06);
        w.fig.root.scale.setScalar(w.sc || (w.sc = 1.0 + rnd() * 0.18));
        w.fig.set(Math.min(1, w.vis * 1.6) * (w.hurt > 0 ? 0.55 + 0.45 * Math.abs(Math.sin(st.t * 40)) : 1));
      }
    }
    out.nearest = near; out.active = act;
  };
  return out;
}
