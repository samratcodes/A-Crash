// Interface sounds for the title screen: an airy swish when the pointer (or keyboard focus) lands on a button and a mechanical click when one
// is chosen. The samples are recorded game UI sounds from Kenney's "Interface Sounds" pack (CC0, see public/audio/ui/LICENSE.txt).
// It has its own small AudioContext because the game's audio engine only starts once a game is loaded.
// Browsers keep audio silent until the first click / key press on the page, so the very first hover before any click makes no sound.
import { Settings } from './settings.js';

const DIR = '/audio/ui/', FILES = { hover: 'hover.wav', select: 'select.wav', thunk: 'thunk.wav', back: 'back.wav' };
let ctx = null, out = null, lastHover = 0, loading = false;
const buf = {};
const vol = () => { const v = Number(Settings.get('vol', 0.55)); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) / 0.55 : 1; };

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { ctx = new AC(); out = ctx.createGain(); out.connect(ctx.destination); } catch (e) { ctx = null; return null; }
  if (!loading) {
    loading = true;
    for (const [k, f] of Object.entries(FILES)) fetch(DIR + f).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej))).then((d) => { buf[k] = d; }).catch((e) => console.warn('ui sound', f, e && e.message));
  }
  return ctx;
}
function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); }

function play(k, gain, rate = 1, delay = 0) {
  if (!ctx || ctx.state !== 'running' || !buf[k]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = gain * vol();
  s.connect(g); g.connect(out); s.start(ctx.currentTime + delay);
}

export function hoverSound() {
  if (!ensure()) return;
  const now = performance.now(); if (now - lastHover < 70) return; lastHover = now;
  play('hover', 0.34, 0.8 + Math.random() * 0.1);
}
export function selectSound(back = false) {
  if (!ensure()) return; unlock();
  if (back) { play('back', 0.6, 0.95); return; }
  play('select', 0.75, 1); play('thunk', 0.55, 0.9, 0.004);
}

/** wire the sounds to every button inside `root` (event delegation, so buttons added later are covered too) */
export function bindUiSounds(root, selector = 'button') {
  if (!root) return;
  let cur = null;
  const pick = (e) => { const b = e.target && e.target.closest ? e.target.closest(selector) : null; return b && root.contains(b) && !b.disabled && !b.classList.contains('off') ? b : null; };
  root.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; const b = pick(e); if (b === cur) return; cur = b; if (b) hoverSound(); });
  root.addEventListener('pointerleave', () => { cur = null; });
  root.addEventListener('focusin', (e) => { const b = pick(e); if (b && b.matches(':focus-visible')) hoverSound(); });
  root.addEventListener('click', (e) => { const b = pick(e); if (b) selectSound(b.classList.contains('back')); });
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { passive: true });
  ensure();
}
