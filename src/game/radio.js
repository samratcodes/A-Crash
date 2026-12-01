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
// The walkie-talkie. Picked up with the compass in the first mission; "Overwatch" has drones over the island and calls out danger
// before it reaches you: predators the drones can see, anything that starts hunting you, the walking dead, and the all-clear after.
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const NAMES = { tiger: 'a tiger', bear: 'a bear', wolf: 'wolves', elephant: 'an elephant', trex: 'a Tyrannosaurus', raptor: 'raptors' };
const ADVICE = { tiger: 'Do not run. Keep your weapon up.', bear: 'Give it room.', wolf: 'They come as a pack. Keep your back to something.', elephant: 'Stay well clear of it.', trex: 'Get out of the open, now.', raptor: 'Keep moving and watch your sides.' };

export function makeRadio(game) {
  const el = typeof document !== 'undefined' ? document.getElementById('radio') : null, txt = el ? el.querySelector('span') : null;
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  let voice = null, t = 0, cool = 0, scanT = 0, showT = 0, dangerT = 0, hadDanger = false, greeted = false;
  const seen = new Map();
  const pickVoice = () => { try { if (synth && !voice) { const vs = synth.getVoices().filter((v) => /^en/i.test(v.lang)); voice = vs.find((v) => /female|zira|samantha|aria|jenny|karen|susan|google us english/i.test(v.name)) || vs[0] || null; } } catch (e) { /* no voices */ } };
  const R = {
    has: false,
    /** one radio call: squelch, the words on screen and in the radio chip, and spoken aloud when the browser has a voice */
    say(text, ms) {
      if (!R.has) return;
      ms = ms || Math.max(3200, 1500 + text.length * 58);
      if (game.audio && game.audio.radio) game.audio.radio();
      if (game.ui && game.ui.say) game.ui.say(text, ms, 'Overwatch');
      if (el) { txt.textContent = text; el.classList.add('talk'); showT = ms / 1000 + 0.6; }
      try {
        pickVoice(); const vol = Math.max(0, Math.min(1, Number(Settings.get('vol', 0.55)) / 0.55));
        if (synth && vol > 0) { const u = new SpeechSynthesisUtterance(text); if (voice) u.voice = voice; u.lang = 'en-US'; u.rate = 1.12; u.pitch = 0.95; u.volume = Math.min(1, vol * 0.9); synth.speak(u); }
      } catch (e) { /* speech not available */ }
      cool = ms / 1000 + 4;
    },
    /** the player now carries the radio; first = play the hello from Overwatch */
    give(first) {
      R.has = true; if (el) el.classList.add('on');
      if (first && !greeted) { greeted = true; setTimeout(() => { R.say('Hey Captain, this is Overwatch. We have drones in the air near you.', 4600); setTimeout(() => R.say('We will call it in whenever danger gets close. Keep this radio on you.', 4400), 5200); }, 600); }
    },
    reset() { R.has = false; greeted = false; seen.clear(); hadDanger = false; if (el) el.classList.remove('on', 'talk'); },
    /** threat: 0..1, how much danger is on the player right now (used to duck the music) */
    threat: 0,
    update(dt, px, pz, lists, zombies) {
      t += dt; cool -= dt;
      if (showT > 0) { showT -= dt; if (showT <= 0 && el) el.classList.remove('talk'); }
      scanT -= dt; if (scanT > 0) return; scanT = 0.6;
      const dirOf = (x, z) => DIRS[Math.round((Math.atan2(x - px, -(z - pz)) / (Math.PI * 2) * 8 + 8)) % 8];
      let hunt = null, hd = 1e9, spot = null, sd = 1e9, danger = 0;
      for (const L of lists) for (const a of L) {
        if (a.dead || a.dormant || !a.cfg || !NAMES[a.kind]) continue;
        const d = Math.hypot(a.x - px, a.z - pz); if (d > 80) continue;
        const hunting = a.state === 'chase' || a.state === 'charge' || a.state === 'attack';
        if (hunting) { danger = Math.max(danger, 1 - d / 60); if (d < hd && (t - (seen.get(a) || -1e9) > 30 || !a._rHunt)) { hunt = a; hd = d; } }
        else { a._rHunt = false; if (d < 70) danger = Math.max(danger, 0.35 * (1 - d / 70)); if (d < sd && d > 14 && t - (seen.get(a) || -1e9) > 120) { spot = a; sd = d; } }
      }
      let zn = null, zd = 1e9;
      if (zombies) for (const w of zombies) { if (w.dead || !(w.vis > 0.3)) continue; const d = Math.hypot(w.x - px, w.z - pz); if (d < 45) danger = Math.max(danger, 1 - d / 45); if (d < 40 && d < zd) { zd = d; zn = w; } }
      R.threat += (danger - R.threat) * 0.35;
      if (danger > 0.3) { dangerT = 0; hadDanger = true; } else dangerT += 0.6;
      if (!R.has || cool > 0) return;
      const m = (d) => Math.max(10, Math.round(d / 10) * 10);
      if (hunt) { seen.set(hunt, t); hunt._rHunt = true; const n = NAMES[hunt.kind]; R.say(`Captain, ${n} coming at you from the ${dirOf(hunt.x, hunt.z)}! ${hunt.kind === 'elephant' || hunt.kind === 'trex' ? 'Run!' : 'Press Q to shove it back, then shoot.'}`); }
      else if (zn && t - (seen.get('z') || -1e9) > 50) { seen.set('z', t); R.say(`Captain, walkers closing from the ${dirOf(zn.x, zn.z)}. Aim for the head.`); }
      else if (spot) { seen.set(spot, t); if (spot.pack) for (const o of spot.pack) seen.set(o, t); R.say(`Captain, drone has ${NAMES[spot.kind]} ${m(sd)} metres to your ${dirOf(spot.x, spot.z)}. ${ADVICE[spot.kind] || ''}`); }
      else if (hadDanger && dangerT > 7) { hadDanger = false; R.say('You are clear, Captain. Nothing moving near you.', 3200); }
    },
  };
  return R;
}
