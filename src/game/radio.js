import { Settings } from './settings.js';
import { voKey, voList } from './vo.js';

// ---------------------------------------------------------------------------------------------------------------------------------
// The sense. It wakes in you at the altar (the chip it shows in is the old walkie-talkie's). It only speaks when something is actually
// close and coming for you (or walkers are on you), once per encounter, with a varied line, and never more than once every ~20 s.
// Every line it can say has its own recording, in the narrator's voice, word for word.
export const DIRS = ['ahead', 'ahead, to your right', 'on your right', 'behind you, right side', 'right behind you', 'behind you, left side', 'on your left', 'ahead, to your left'];
export const NAMES = { tiger: 'tiger', bear: 'bear', wolf: 'wolves', elephant: 'elephant', trex: 'rex', raptor: 'raptors' };
const pick = (a) => a[(Math.random() * a.length) | 0];
/** the words that are spoken of a call: the key hints in brackets are for the eye only */
export const spoken = (t) => String(t || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
/** every line the sense can say, exactly as it says it: each has its own recording (the generator reads this list) */
export function senseLines() {
  const out = new Set();
  for (const d of DIRS) { for (const n of Object.values(NAMES)) for (const f of RLINES.hunt) out.add(f(n, d)); for (const f of RLINES.pack) out.add(f('wolves', d)); for (const f of RLINES.zomb) out.add(f(d)); }
  for (const p of RLINES.push) out.add(p);
  for (const t of [GREET, HURT[0], HURT[1]]) out.add(spoken(t));
  return [...out];
}
const GREET = 'Something in the altar wakes in you. You can feel what hunts you, before you see it.';
const HURT = ['Your heart is failing you. Bandage up, now. (B bandage, M medkit)', 'You are badly hurt. Fall back and patch up. (B bandage, M medkit)'];
export const RLINES = {
  hunt: [(n, d) => `You feel it before you see it: ${n}, ${d}.`, (n, d) => `A cold pull ${d}. ${n[0].toUpperCase() + n.slice(1)}.`, (n, d) => `The hair on your neck rises. ${n[0].toUpperCase() + n.slice(1)} ${d}, closing.`, (n, d) => `Something hunts you ${d}. ${n[0].toUpperCase() + n.slice(1)}.`],
  pack: [(n, d) => `Many heartbeats ${d}. Wolves.`, (n, d) => `Wolves ${d}. Do not let them circle you.`],
  zomb: [(d) => `The dead are close, ${d}.`, (d) => `No heartbeat, and still it walks. ${d[0].toUpperCase() + d.slice(1)}.`, (d) => `The burned ones, ${d}. Aim for the head.`],
  push: ['Shove it back with Q, then fire.', 'Push it off you, Q, and shoot.'],
};

export function makeRadio(game) {
  const el = typeof document !== 'undefined' ? document.getElementById('radio') : null, txt = el ? el.querySelector('span') : null;
  let voiceEl = null, voQ = [], t = 0, cool = 0, scanT = 0, showT = 0, greeted = false, pushTold = false;
  const seen = new Map();
  // the voice of the sense: each part of a call is a recording of exactly those words (vo.js keys), played one after another; while it
  // speaks, any subtitle voice holds where it is and goes on afterwards
  const vol = () => Math.max(0, Math.min(1, Number(Settings.get('vol', 0.55)) / 0.55));
  const next = () => {
    const id = voQ.shift(); if (!id) { voiceEl = null; if (game.ui && game.ui.voHold && R._held) { R._held = false; game.ui.voHold(false); } return; }
    try { const a = new Audio('/audio/vo/' + id + '.mp3'); a.volume = Math.min(1, vol()); voiceEl = a; a.onended = () => setTimeout(next, 140); a.onerror = () => next();
      a.onloadedmetadata = () => { if (isFinite(a.duration)) { showT = Math.max(showT, a.duration + 0.5 + voQ.length * 2.5); cool = Math.max(cool, a.duration + 1.5 + voQ.length * 2.5); } };      // nothing cuts in before it has finished
      const p = a.play(); if (p && p.catch) p.catch(() => next()); } catch (e) { next(); }
  };
  const speak = (parts) => {
    if (voiceEl) { try { voiceEl.onended = voiceEl.onerror = null; voiceEl.pause(); } catch (e) { /* ignore */ } voiceEl = null; }
    voQ = parts.map((x) => voKey(spoken(x))).filter((id) => voList().has(id)); if (!voQ.length || vol() <= 0) { voQ = []; return; }
    if (game.ui && game.ui.voHold && game.ui.voEl && !game.ui.voEl.paused) { R._held = true; game.ui.voHold(true); }
    next();
  };
  const R = {
    has: false,
    /** one radio call: squelch, the line under the subtitles and in the radio chip, spoken when the browser has a voice */
    say(text, ms, parts) {
      if (!R.has) return;
      ms = ms || Math.max(2600, 1300 + text.length * 55);
      if (game.audio && game.audio.sense) game.audio.sense();
      if (el) { txt.textContent = text; el.classList.add('talk'); showT = ms / 1000 + 0.4; }
      speak(Array.isArray(parts) && parts.length ? parts : [text]);
      cool = ms / 1000 + 2;
    },
    /** the player now carries the radio; first = play the hello from Overwatch */
    give(first) {
      R.has = true; if (el) el.classList.add('on');
      if (first && !greeted) { greeted = true; setTimeout(() => R.say(GREET, 6000), 600); }
    },
    _dbg() { return { cool: +cool.toFixed(1), t: +t.toFixed(1), scanT: +scanT.toFixed(2), threat: +R.threat.toFixed(2), has: R.has }; },
    reset() { R.has = false; greeted = false; pushTold = false; seen.clear(); voQ = []; if (voiceEl) { try { voiceEl.onended = voiceEl.onerror = null; voiceEl.pause(); } catch (e) { /* ignore */ } voiceEl = null; } if (el) el.classList.remove('on', 'talk'); },
    /** threat: 0..1, how much danger is on the player right now (ducks the music) */
    threat: 0,
    update(dt, px, pz, lists, zombies) {
      t += dt; cool -= dt;
      if (showT > 0) { showT -= dt; if (showT <= 0 && el) el.classList.remove('talk'); }
      scanT -= dt; if (scanT > 0) return; scanT = 0.5;
      const fwdA = game.player ? game.player.yaw : 0;
      const dirOf = (x, z) => { const a = Math.atan2(-(x - px), -(z - pz)) - fwdA; return DIRS[((Math.round(-a / (Math.PI / 4)) % 8) + 8) % 8]; };
      let hunt = null, hd = 1e9, danger = 0, pack = 0;
      for (const L of lists) for (const a of L) {
        if (a.dead || a.dormant || !a.cfg || !NAMES[a.kind]) continue;
        const d = Math.hypot(a.x - px, a.z - pz); if (d > 60) continue;
        const hunting = a.state === 'chase' || a.state === 'charge' || a.state === 'attack';
        if (!hunting) continue;
        danger = Math.max(danger, 1 - d / 60); if (a.kind === 'wolf') pack++;
        if (d < 40 && d < hd && t - (seen.get(a.pack || a) || -1e9) > 45) { hunt = a; hd = d; }
      }
      let zn = null, zd = 1e9;
      if (zombies) for (const w of zombies) { if (w.dead || !(w.vis > 0.5)) continue; const d = Math.hypot(w.x - px, w.z - pz); if (d < 40) danger = Math.max(danger, 1 - d / 40); if (d < 22 && d < zd) { zd = d; zn = w; } }
      R.threat += (danger - R.threat) * 0.35;
      if (!R.has || cool > 0 || (game.cine)) return;
      const hp = game.health ? game.health.hp : 100;
      if (hp > 0 && hp < 35 && t - (seen.get('hp') || -1e9) > 75 && !game.dead) { seen.set('hp', t); const h2 = Math.random() < 0.5; R.say(HURT[h2 ? 0 : 1], 0); return; }
      if (hunt) {
        seen.set(hunt.pack || hunt, t); const d = dirOf(hunt.x, hunt.z);
        const line = hunt.kind === 'wolf' && pack > 1 ? pick(RLINES.pack)(NAMES[hunt.kind], d) : pick(RLINES.hunt)(NAMES[hunt.kind], d), parts = [line];
        if (!pushTold && hunt.kind !== 'elephant' && hunt.kind !== 'trex') { pushTold = true; parts.push(pick(RLINES.push)); }
        R.say(parts.join(' '), 0, parts);
      } else if (zn && t - (seen.get('z') || -1e9) > 90) { seen.set('z', t); R.say(pick(RLINES.zomb)(dirOf(zn.x, zn.z)), 0); }
    },
  };
  return R;
}
