// Small interface sounds for the title screen: a soft tick when the pointer (or keyboard focus) lands on a button, a low confirm when one is chosen.
// It has its own tiny AudioContext because the game's audio engine only starts once a game is loaded.
// Browsers keep audio silent until the first click / key press on the page, so the very first hover before any click makes no sound.
import { Settings } from './settings.js';

let ctx = null, out = null, lastHover = 0;
const vol = () => { const v = Number(Settings.get('vol', 0.55)); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) / 0.55 : 1; };

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { ctx = new AC(); out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination); } catch (e) { ctx = null; }
  return ctx;
}
function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); }

function tone(type, f0, f1, dur, gain, delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * vol()), t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}

export function hoverSound() {
  const c = ensure(); if (!c || c.state !== 'running') return;
  const now = performance.now(); if (now - lastHover < 45) return; lastHover = now;
  tone('triangle', 1250, 820, 0.055, 0.05); tone('sine', 2500, 1900, 0.03, 0.018);
}
export function selectSound() {
  const c = ensure(); if (!c) return; unlock();
  tone('sine', 196, 147, 0.2, 0.16); tone('triangle', 587, 880, 0.12, 0.05, 0.015);
}

/** wire the sounds to every button inside `root` (event delegation, so buttons added later are covered too) */
export function bindUiSounds(root, selector = 'button') {
  if (!root) return;
  let cur = null;
  const pick = (e) => { const b = e.target && e.target.closest ? e.target.closest(selector) : null; return b && root.contains(b) && !b.disabled && !b.classList.contains('off') ? b : null; };
  root.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; const b = pick(e); if (b === cur) return; cur = b; if (b) hoverSound(); });
  root.addEventListener('pointerleave', () => { cur = null; });
  root.addEventListener('focusin', (e) => { const b = pick(e); if (b && b.matches(':focus-visible')) hoverSound(); });
  root.addEventListener('click', (e) => { if (pick(e)) selectSound(); });
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { passive: true });
}
