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
