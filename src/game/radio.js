// The last radio call from the cockpit, heard over the opening crash: three short lines, shown as subtitles and spoken aloud with the
// browser's own speech voice (no recording is shipped). If the browser has no speech voice the subtitles still play.
import { Settings } from './settings.js';

const LINES = [
  [0.5, 'Captain Reyes', 'Mayday, mayday, mayday. Cargo two seven one. We have lost two engines.', 0.75],
  [4.4, 'Captain Reyes', 'We are going down. There is an island ahead. Brace for impact!', 0.75],
  [8.0, 'First Officer', 'Brace! Brace! Brace!', 1.25],
];

/** starts the call; returns a function that stops it (the cinematic was skipped or has ended) */
export function maydayCall(game) {
  const timers = [], synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  let voice = null;
  try { if (synth) { const vs = synth.getVoices().filter((v) => /^en/i.test(v.lang)); voice = vs.find((v) => /male|david|daniel|george|guy|ryan|alex/i.test(v.name)) || vs[0] || null; } } catch (e) { /* no voices */ }
  const vol = Math.max(0, Math.min(1, Number(Settings.get('vol', 0.55)) / 0.55));
  for (const [at, who, text, pitch] of LINES) timers.push(setTimeout(() => {
    if (game.ui && game.ui.sayNow) game.ui.sayNow(text, 3600, who);
    try {
      if (synth && vol > 0) { const u = new SpeechSynthesisUtterance(text); if (voice) u.voice = voice; u.lang = 'en-US'; u.rate = 1.2; u.pitch = pitch; u.volume = Math.min(1, vol); synth.speak(u); }
    } catch (e) { /* speech not available */ }
  }, at * 1000));
  return () => { timers.forEach(clearTimeout); try { if (synth) synth.cancel(); } catch (e) { /* ignore */ } };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The walkie-talkie. Picked up with the compass in the first mission. Overwatch only calls when something is actually close and
// coming for you (or walkers are on you), once per encounter, with a varied, human line, and never more than once every ~20 s.
const DIRS = ['ahead', 'ahead, to your right', 'on your right', 'behind you, right side', 'right behind you', 'behind you, left side', 'on your left', 'ahead, to your left'];
const NAMES = { tiger: 'tiger', bear: 'bear', wolf: 'wolves', elephant: 'elephant', trex: 'rex', raptor: 'raptors' };
const pick = (a) => a[(Math.random() * a.length) | 0];
const RLINES = {
  hunt: [(n, d) => `You feel it before you see it: ${n}, ${d}.`, (n, d) => `A cold pull ${d}. ${n[0].toUpperCase() + n.slice(1)}.`, (n, d) => `The hair on your neck rises. ${n[0].toUpperCase() + n.slice(1)} ${d}, closing.`, (n, d) => `Something hunts you ${d}. ${n[0].toUpperCase() + n.slice(1)}.`],
  pack: [(n, d) => `Many heartbeats ${d}. Wolves.`, (n, d) => `Wolves ${d}. Do not let them circle you.`],
  zomb: [(d) => `The dead are close, ${d}.`, (d) => `No heartbeat, and still it walks. ${d[0].toUpperCase() + d.slice(1)}.`, (d) => `The burned ones, ${d}. Aim for the head.`],
  push: ['Shove it back with Q, then fire.', 'Push it off you, Q, and shoot.'],
};

export function makeRadio(game) {
  const el = typeof document !== 'undefined' ? document.getElementById('radio') : null, txt = el ? el.querySelector('span') : null;
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  let voice = null, voiceEl = null, t = 0, cool = 0, scanT = 0, showT = 0, greeted = false, pushTold = false;
  const seen = new Map();
  // the most natural voice the browser has: neural / "Natural" / Google voices first, the old robotic system voices last
  const pickVoice = () => {
    try {
      if (!synth || voice) return; const vs = synth.getVoices().filter((v) => /^en/i.test(v.lang)); if (!vs.length) return;
      const score = (v) => (/natural|neural|online/i.test(v.name) ? 8 : 0) + (/google/i.test(v.name) ? 5 : 0) + (/aria|jenny|guy|davis|sonia|ryan|libby|samantha|daniel|karen|moira/i.test(v.name) ? 3 : 0) + (/en-(US|GB)/i.test(v.lang) ? 1 : 0) - (/espeak|zira|david|mark|hazel|desktop/i.test(v.name) ? 4 : 0);
      voice = vs.slice().sort((a, b) => score(b) - score(a))[0];
    } catch (e) { /* no voices */ }
  };
  try { if (synth) synth.onvoiceschanged = () => { voice = null; pickVoice(); }; } catch (e) { /* ignore */ }
  const R = {
    has: false,
    /** one radio call: squelch, the line under the subtitles and in the radio chip, spoken when the browser has a voice */
    say(text, ms, clip) {
      if (!R.has) return;
      ms = ms || Math.max(2600, 1300 + text.length * 55);
      if (game.audio && game.audio.sense) game.audio.sense();
      if (el) { txt.textContent = text; el.classList.add('talk'); showT = ms / 1000 + 0.4; }
      // Maya's recorded voice (public/audio/vo/radio_<clip>.mp3); a call with no recording is text and squelch only
      if (false && clip) try { const vol = Math.max(0, Math.min(1, Number(Settings.get('vol', 0.55)) / 0.55)); if (vol > 0) { if (voiceEl) voiceEl.pause(); voiceEl = new Audio('/audio/vo/radio_' + clip + '.mp3'); voiceEl.volume = Math.min(1, vol * 0.95); const pr = voiceEl.play(); if (pr && pr.catch) pr.catch(() => {}); } } catch (e) { /* no audio */ }
      cool = ms / 1000 + 2;
    },
    /** the player now carries the radio; first = play the hello from Overwatch */
    give(first) {
      R.has = true; if (el) el.classList.add('on');
      if (first && !greeted) { greeted = true; setTimeout(() => R.say('Something in the altar wakes in you. You can feel what hunts you, before you see it.', 6000), 600); }
    },
    _dbg() { return { cool: +cool.toFixed(1), t: +t.toFixed(1), scanT: +scanT.toFixed(2), threat: +R.threat.toFixed(2), has: R.has }; },
    reset() { R.has = false; greeted = false; pushTold = false; seen.clear(); if (el) el.classList.remove('on', 'talk'); },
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
      if (hp > 0 && hp < 35 && t - (seen.get('hp') || -1e9) > 75 && !game.dead) { seen.set('hp', t); const h2 = Math.random() < 0.5; R.say(h2 ? 'Your heart is failing you. Bandage up, now. (B bandage, M medkit)' : 'You are badly hurt. Fall back and patch up. (B bandage, M medkit)', 0, h2 ? 'hurt2' : 'hurt1'); return; }
      if (hunt) {
        seen.set(hunt.pack || hunt, t); const d = dirOf(hunt.x, hunt.z);
        let line = hunt.kind === 'wolf' && pack > 1 ? pick(RLINES.pack)(NAMES[hunt.kind], d) : pick(RLINES.hunt)(NAMES[hunt.kind], d);
        if (!pushTold && hunt.kind !== 'elephant' && hunt.kind !== 'trex') { pushTold = true; line += ' ' + pick(RLINES.push); }
        R.say(line, 0, hunt.kind);
      } else if (zn && t - (seen.get('z') || -1e9) > 90) { seen.set('z', t); R.say(pick(RLINES.zomb)(dirOf(zn.x, zn.z)), 0, Math.random() < 0.5 ? 'walkers1' : 'walkers2'); }
    },
  };
  return R;
}
