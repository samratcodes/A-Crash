// The credits: who wrote the story and whose work the game is built from. Shown on the title screen (Credits) and rolled at the end of
// the story. The models marked CC BY 4.0 are used under the Creative Commons Attribution 4.0 licence, which asks for exactly this:
// the work, its author, where it came from and the licence (sources in public/models/README.txt).

export const CREDITS = [
  { h: 'The Crash' },
  { t: 'A survival story on a forgotten island' },
  { s: 'Story' },
  { t: 'Based on "The Cursed Island"', by: 'a story by Prashanta' },
  { s: '3D models' },
  { t: 'Paint Horse, Dairy Cow, Kodiak Bear', by: 'vinish.dev · CC BY 4.0' },
  { t: 'Velociraptor, Brachiosaurus, Stegosaurus, Parasaurolophus, Pteranodon', by: 'vinish.dev · CC BY 4.0' },
  { t: 'TYRANNO', by: 'seth the yutyrannus (Sketchfab) · CC BY 4.0' },
  { t: 'Tiger', by: 'Blender Artist (Sketchfab) · CC BY 4.0' },
  { t: 'Elephant', by: 'Rukh3D (Sketchfab) · CC BY 4.0' },
  { t: 'Grey Wolf Rebuilt', by: 'kenchoo, from "Grey Wolf" by Xfdfgd (Sketchfab) · CC BY 4.0' },
  { t: 'Bird', by: 'victory_mirosya (Sketchfab) · CC BY 4.0' },
  { t: 'Obj_Nat_Rock_01', by: 'SaschaHenrichs (Sketchfab) · CC BY 4.0' },
  { t: 'Rock', by: 'zixisun02 (Sketchfab) · CC BY 4.0' },
  { t: 'Male City Zombie', by: 'Rikindle3D · CC0' },
  { t: 'The people of the opening scenes', by: 'Microsoft Rocketbox Avatar Library · MIT' },
  { s: 'Sound' },
  { t: 'Voices', by: 'spoken with Kokoro-82M · Apache 2.0' },
  { t: 'Interface sounds', by: 'Kenney (kenney.nl) · CC0' },
  { t: 'Sound effects include recordings by', by: 'InspectorJ, shadoWisp, Mica Enriquez, Jonathan Shaw, Dave Thwaites, Morgan Purkis, Alan McKinney, Mattias Michael Lahoud, LeMudCrab, Marre unt Nybbe, Wavewire, Beezle, Final Boss, Contra Mundum, Andrew Sung' },
  { t: 'Music, ambience and effects', by: 'made for this game' },
  { s: 'Architecture' },
  { t: 'The temple', by: 'after Pashupatinath and the pagoda temples of Nepal' },
  { s: 'Built with' },
  { t: 'three.js and Next.js' },
  { n: 'CC BY 4.0: creativecommons.org/licenses/by/4.0. Sources of every model: public/models/README.txt.' },
  { e: 'Thank you for playing.' },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** the credits as markup: a title, a strap line, headed sections of entries, a small print line and a last word */
export function creditsHTML() {
  return CREDITS.map((c) => c.h ? `<h3 class="cr-h">${esc(c.h)}</h3>` : c.s ? `<h4 class="cr-s">${esc(c.s)}</h4>` : c.n ? `<p class="cr-n">${esc(c.n)}</p>` : c.e ? `<p class="cr-e">${esc(c.e)}</p>`
    : `<p class="cr-t">${esc(c.t)}${c.by ? `<small>${esc(c.by)}</small>` : ''}</p>`).join('');
}

/** roll the credits over the last frame of the story, slowly, bottom to top, and hold on the last line; Space, Enter, Esc, a click or a
 *  tap skips. Every other key is kept from the game while they roll. Calls done() once. */
export function rollCredits(done) {
  const el = document.getElementById('credRoll'), inner = el && el.querySelector('.cr-inner');
  if (!el || !inner) { if (done) done(); return; }
  inner.innerHTML = creditsHTML(); inner.style.transform = 'translateY(100vh)'; el.classList.remove('hidden'); document.body.classList.add('credits');
  let fin = false, raf = 0;
  const finish = () => { if (fin) return; fin = true; cancelAnimationFrame(raf); removeEventListener('keydown', key, true); el.removeEventListener('pointerdown', finish);
    el.classList.remove('show'); setTimeout(() => { el.classList.add('hidden'); document.body.classList.remove('credits'); inner.style.transform = ''; if (done) done(); }, 900); };
  const key = (e) => { e.stopPropagation(); if (e.code === 'Space' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); if (!e.repeat) finish(); } };
  addEventListener('keydown', key, true); el.addEventListener('pointerdown', finish);
  requestAnimationFrame(() => {
    el.classList.add('show');
    // from just below the screen until the last line sits a little under the middle, then a pause on it
    const H = el.clientHeight, h = inner.scrollHeight, from = H, to = H * 0.56 - h, speed = Math.max(34, H / 15), dur = (from - to) / speed, hold = 3.2; let t0 = 0;
    const step = (now) => { if (fin) return; if (!t0) t0 = now; const t = (now - t0) / 1000, y = from + (to - from) * Math.min(1, t / dur);
      inner.style.transform = `translateY(${y.toFixed(1)}px)`; if (t >= dur + hold) { finish(); return; } raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  });
}
