// Story cutscenes: letterboxed scenes with painted backdrops, a speaker and a line at a time, in the manner of the mission
// briefings in the old open-world games. Each line is spoken: a recording from /audio/vo/<id>.mp3 if one exists, otherwise the
// browser's voice (see public/audio/vo/README.txt). Space / click / Enter = next line, Esc = skip the scene.
import { Settings } from './settings.js';
import { makeIntro3D, loadPeople } from './intro3d.js';
import { CAST, CUTS } from './cutscript.js';
export { CAST, CUTS };

// ---------------------------------------------------------------- backdrops (drawn, not photographed)
const sky = (id, a, b, c) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs><rect width="1600" height="700" fill="url(#${id})"/>`;
const liner = (x, y, s, rot = 0, col = '#e9edf0') => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-300 0 C-300 -26 -250 -34 -200 -34 L210 -34 C270 -34 310 -16 318 0 C310 14 270 22 210 22 L-200 22 C-250 22 -300 16 -300 0Z" fill="${col}"/><path d="M-300 -2 L-365 -120 L-318 -120 L-232 -34Z" fill="#c9432a"/><path d="M-292 2 L-372 -6 L-372 8 L-262 16Z" fill="${col}"/><path d="M-40 4 L-150 120 L-96 120 L70 10Z" fill="#cfd5da"/><path d="M-200 -8 H250" stroke="#c9432a" stroke-width="7"/><g fill="#1c2a36">${Array.from({ length: 22 }, (_, i) => `<rect x="${-190 + i * 19}" y="-24" width="9" height="10" rx="3"/>`).join('')}<path d="M262 -22 L296 -12 L262 -10Z"/></g><ellipse cx="-30" cy="66" rx="34" ry="13" fill="#9aa3ab"/><ellipse cx="-88" cy="100" rx="30" ry="12" fill="#9aa3ab"/></g>`;
const ART = {
  airport: () => `${sky('a1', '#1b2a4a', '#e58b5a', '#f6d9a0')}<circle cx="1180" cy="430" r="70" fill="#fff1c9" opacity=".9"/><path d="M0 470 L260 440 L520 462 L840 430 L1200 455 L1600 436 V700 H0Z" fill="#2a3348"/><rect y="520" width="1600" height="180" fill="#23262d"/><g fill="#f2c94c">${Array.from({ length: 16 }, (_, i) => `<rect x="${30 + i * 100}" y="640" width="50" height="6"/>`).join('')}</g><g fill="#1a2030"><rect x="60" y="360" width="420" height="170"/><rect x="230" y="250" width="34" height="120"/><path d="M200 250 h94 l-12 -34 h-70z"/></g><g fill="#ffd98a">${Array.from({ length: 12 }, (_, i) => `<rect x="${84 + i * 32}" y="${392 + (i % 2) * 44}" width="18" height="24"/>`).join('')}<rect x="218" y="224" width="58" height="18"/></g>${liner(980, 548, 1.05)}<rect x="560" y="500" width="150" height="16" fill="#3b4254"/><rect x="700" y="498" width="16" height="40" fill="#3b4254"/>`,
  cabin: () => `<rect width="1600" height="700" fill="#141a24"/><path d="M0 60 Q800 -60 1600 60 V150 H0Z" fill="#232c3a"/><rect y="150" width="1600" height="16" fill="#3a475c"/>${Array.from({ length: 7 }, (_, i) => `<rect x="${90 + i * 220}" y="210" width="96" height="130" rx="42" fill="#9fd4ff"/><rect x="${96 + i * 220}" y="216" width="84" height="118" rx="38" fill="#cfeaff"/><path d="M${96 + i * 220} 300 q42 -30 84 0 v34 h-84z" fill="#fff" opacity=".7"/>`).join('')}${Array.from({ length: 8 }, (_, i) => `<g transform="translate(${20 + i * 205} 0)"><rect x="0" y="400" width="150" height="300" rx="26" fill="#2c3f66"/><rect x="18" y="380" width="114" height="70" rx="22" fill="#39507f"/>${i % 3 !== 1 ? `<circle cx="75" cy="372" r="34" fill="${['#c79a78', '#8d5a3b', '#e0b896', '#a8724e'][i % 4]}"/><path d="M41 366 q34 -52 68 0 q-34 -16 -68 0z" fill="${['#2a1c14', '#111', '#6b4a2a', '#333'][i % 4]}"/>` : ''}</g>`).join('')}<rect y="660" width="1600" height="40" fill="#0d1118"/>`,
  cockpit: () => `<rect width="1600" height="700" fill="#0b0e14"/><path d="M120 110 L800 60 L1480 110 L1560 360 H40Z" fill="#12314e"/><path d="M120 110 L800 60 L1480 110 L1560 360 H40Z" fill="none" stroke="#05070a" stroke-width="26"/><path d="M800 60 V360" stroke="#05070a" stroke-width="30"/><path d="M40 320 Q800 250 1560 320 V360 H40Z" fill="#dfe9f2" opacity=".5"/><rect y="360" width="1600" height="340" fill="#161b24"/>${Array.from({ length: 6 }, (_, i) => `<rect x="${150 + i * 225}" y="392" width="170" height="110" rx="8" fill="#06090d"/><circle cx="${235 + i * 225}" cy="447" r="38" fill="none" stroke="${i === 2 ? '#ff5a4a' : '#4fd3a0'}" stroke-width="4"/><path d="M${235 + i * 225} 447 l${26 - i * 6} -22" stroke="#e8f0f6" stroke-width="4"/>`).join('')}<g transform="translate(330 430)"><rect x="-90" y="60" width="180" height="230" rx="30" fill="#24304a"/><circle cx="26" cy="64" r="46" fill="#c79a78" transform="rotate(28 26 64)"/><path d="M-10 40 q36 -50 76 -6 q-40 -10 -76 6z" fill="#3a3a3a"/><rect x="-60" y="100" width="130" height="34" fill="#1a2238"/></g><g transform="translate(1250 430)"><rect x="-90" y="60" width="180" height="230" rx="30" fill="#24304a"/><circle cx="-20" cy="70" r="46" fill="#e0b896" transform="rotate(-24 -20 70)"/><path d="M-56 50 q36 -52 72 0 q-36 -12 -72 0z" fill="#141414"/></g>`,
  dive: () => `${sky('a4', '#0c1220', '#27344c', '#4a5c6c')}<g opacity=".5" fill="#1a2332"><ellipse cx="300" cy="170" rx="360" ry="70"/><ellipse cx="1250" cy="110" rx="420" ry="80"/><ellipse cx="900" cy="300" rx="300" ry="50"/></g><path d="M0 610 L200 540 L420 590 L640 500 L900 580 L1180 490 L1400 560 L1600 520 V700 H0Z" fill="#12281c"/><path d="M0 660 Q800 620 1600 660 V700 H0Z" fill="#0a1a2a"/>${liner(760, 300, 1.0, 24)}<g stroke="#ff8a3a" stroke-width="10" opacity=".9"><path d="M690 350 l-170 -60"/><path d="M700 380 l-230 -40"/></g><circle cx="700" cy="366" r="26" fill="#ffb347"/>`,
  wreck: () => `${sky('a5', '#151a22', '#3a3640', '#7a5a48')}<path d="M0 520 Q400 470 800 500 T1600 480 V700 H0Z" fill="#1c2416"/><g transform="translate(820 500) rotate(-4)"><path d="M-420 0 C-420 -40 -360 -52 -300 -52 L160 -52 L210 -20 L180 34 L-300 34 C-360 34 -420 24 -420 0Z" fill="#3a3d40"/><path d="M-300 -10 H150" stroke="#5a2414" stroke-width="9"/><g fill="#0c0f12">${Array.from({ length: 18 }, (_, i) => `<rect x="${-280 + i * 23}" y="-38" width="11" height="13" rx="3"/>`).join('')}</g><path d="M160 -52 L210 -20 L180 34 L150 0Z" fill="#17191b"/><path d="M-60 30 L-260 150 L-170 150 L60 40Z" fill="#2c2f32"/></g><path d="M1180 470 L1120 330 L1178 330 L1262 440Z" fill="#4a2015"/><g fill="#ff9a3c"><path d="M1000 470 q20 -90 50 -30 q20 -110 60 -10 q30 -60 40 40z"/><path d="M520 520 q14 -60 34 -16 q16 -70 44 16z" opacity=".8"/></g><g fill="#22201f" opacity=".75"><ellipse cx="1080" cy="300" rx="120" ry="70"/><ellipse cx="1160" cy="190" rx="170" ry="90"/><ellipse cx="1290" cy="90" rx="230" ry="100"/></g>`,
};

// ---------------------------------------------------------------- the player
export function makeCutscenes(game) {
  const $ = (id) => document.getElementById(id);
  const el = $('cut'), art = $('cutArt'), who = $('cutWho'), txt = $('cutTxt'), port = $('cutPort');
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  let voices = [], run = null, seen = null; const stage = makeIntro3D();
  const loadVoices = () => { try { voices = synth ? synth.getVoices().filter((v) => /^en/i.test(v.lang)) : []; } catch (e) { voices = []; } };
  loadVoices(); try { if (synth) synth.addEventListener('voiceschanged', loadVoices); } catch (e) { /* ignore */ }
  const score = (v) => (/natural|neural|online/i.test(v.name) ? 8 : 0) + (/google/i.test(v.name) ? 5 : 0) - (/espeak|desktop/i.test(v.name) ? 4 : 0);
  // a different voice per character where the browser has several
  const voiceFor = (key) => { if (!voices.length) return null; const sorted = voices.slice().sort((a, b) => score(b) - score(a)), fem = sorted.filter((v) => /female|aria|jenny|sonia|libby|samantha|karen|moira|zira|susan|hazel|google us english/i.test(v.name)), mal = sorted.filter((v) => !fem.includes(v)); const wantF = key === 'maya' || key === 'gate' || key === 'crew' || key === 'voss'; const pool = (wantF ? fem : mal).length ? (wantF ? fem : mal) : sorted; const idx = { maya: 0, gate: 1, crew: 2, voss: 1, alex: 0, nar: 1, fo: 2, gpws: 0 }[key] || 0; return pool[idx % pool.length]; };
  const vol = () => Math.max(0, Math.min(1, Number(Settings.get('vol', 0.55)) / 0.55));
  let audioEl = null; const recorded = new Set();      // ids listed in /audio/vo/index.json have a real recording
  try { fetch('/audio/vo/index.json').then((r) => (r.ok ? r.json() : [])).then((a) => { for (const k of a || []) recorded.add(String(k)); }).catch(() => {}); } catch (e) { /* offline */ }
  const hush = () => { try { if (synth) synth.cancel(); } catch (e) { /* ignore */ } if (audioEl) { audioEl.onended = audioEl.onerror = null; audioEl.pause(); audioEl = null; } };
  function speak(id, line, done) {
    hush(); let fired = false; const fin = () => { if (!fired && !C.manual) { fired = true; done(); } };
    const read = line.ms || (line.who === 'cap' ? 2400 : 1600 + line.text.length * 70);
    if (!recorded.has(id) || vol() <= 0) return C.manual ? 0 : setTimeout(fin, read);
    try { const a = new Audio('/audio/vo/' + id + '.mp3'); a.volume = Math.min(1, vol()); audioEl = a; a.onended = () => setTimeout(fin, 320); a.onloadedmetadata = () => { const f = game.worldFilm; if (f && f.on && f.stretch && audioEl === a) f.stretch(a.duration + 0.32); }; a.onerror = () => setTimeout(fin, read); const p = a.play(); if (p && p.catch) p.catch(() => setTimeout(fin, read)); } catch (e) { return setTimeout(fin, read); }
    return C.manual ? 0 : setTimeout(fin, 15000);          // never hangs on a file that does not play
  }
  // while the title is up: fetch the character models, then build and warm every scene of the opening so it plays without a hitch
  const ALLART = ['airport']; let warm = null; const warmUp = () => warm || (warm = (() => { const T0 = performance.now(); return loadPeople().then(() => { window.__peopleMs = Math.round(performance.now() - T0); return stage.prepare(ALLART); }).catch(() => {}); })());
  // ...and, still under the title, draw the crash film's views of the island once, so that cost is not paid after Start
  let readyP = null; const allReady = () => readyP || (readyP = warmUp().then(() => new Promise((r) => setTimeout(r, 50))).then(() => { try { if (game.crash && game.crash.prewarm) { const e = game.world && game.world.extras && game.world.extras.find((q) => q.kind === 'plane'); if (e) game.crash.prewarm(e); } } catch (e2) { /* optional */ } }).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
  setTimeout(() => { try { allReady(); } catch (e) { /* later */ } }, 400);
  const C = {
    /** resolves when the opening film and the crash can play without loading anything more */
    ready: () => allReady(),
    /** build and pre-draw film scenes ahead of time (the temple film, as you walk up to the temple) */
    prep: (keys) => { try { return stage.prepare(keys); } catch (e) { return Promise.resolve(); } },
    active: false,
    /** play CUTS[id] (once per save unless again = true); resolves when it ends or is skipped */
    play(id, { again = false, onDone, before } = {}) {
      const scenes = CUTS[id] && CUTS[id].length ? CUTS[id] : null; seen = seen || (game.story && game.story.st ? (game.story.st.cuts || (game.story.st.cuts = {})) : {});
      if (!scenes || !el || (!again && seen[id]) || C.active) { if (onDone) onDone(); return false; }
      seen[id] = 1; if (game.story && game.story.save) game.story.save();
      C.active = true; if (game.holdForCut) game.holdForCut(true);
      el.classList.add('on'); let si = 0, li = -1, timer = 0, amb = null, ambK = null, over = false;
      const ambient = (k) => { if (over && k) return; if (k === ambK) return; ambK = k; if (amb) { const a = amb; amb = null; let v = a.volume; const iv = setInterval(() => { v -= 0.06; if (v <= 0) { clearInterval(iv); a.pause(); } else a.volume = v; }, 60); } if (k && vol() > 0) { try { amb = new Audio('/audio/' + k + '.mp3'); amb.loop = true; amb.volume = Math.min(1, vol() * 0.8); const pr = amb.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { amb = null; } } };
      const end = () => { over = true; game.filmOn = false; if (game.worldFilm && game.worldFilm.on) game.worldFilm.end(); el.classList.remove('world'); clearTimeout(timer); hush(); ambient(null); el.classList.remove('wait'); { const bl = document.createElement('div'); bl.style.cssText = 'position:fixed;inset:0;background:#000;z-index:59;pointer-events:none'; document.body.appendChild(bl); const an = bl.animate ? bl.animate([{ opacity: 1 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], { duration: 900 }) : null; if (an) an.onfinish = () => bl.remove(); else setTimeout(() => bl.remove(), 600); } stage.hide(); art.innerHTML = ''; window.removeEventListener('keydown', key, true); el.removeEventListener('click', next); el.classList.remove('on', 'art'); C.active = false; run = null; if (game.holdForCut) game.holdForCut(false); if (onDone) onDone(); };
      const show = () => {
        if (over) return;
        const sc = scenes[si], ln = sc.lines[li], c = CAST[ln.who] || CAST.nar; ambient(ln.amb || sc.amb || null);
        if ((li === 0 || (sc.art && stage.has(sc.art))) && art.animate) art.animate([{ opacity: 0 }, { opacity: 1 }], { duration: li === 0 ? 700 : 380, easing: 'ease-out' });      // each new camera comes up out of black
        game.filmOn = !!(sc.art && stage.has(sc.art));
        if (sc.world && game.worldFilm) { stage.hide(); art.innerHTML = ''; el.classList.remove('art'); el.classList.add('world'); game.worldFilm.shot(li); }
        if (sc.art && stage.has(sc.art)) { el.classList.add('art'); if (!stage.show(sc.art, li, art) && ART[sc.art]) art.innerHTML = `<svg viewBox="0 0 1600 700" preserveAspectRatio="xMidYMid slice">${ART[sc.art]()}</svg>`; }      // a real 3D scene, one camera move per line
        else if (li === 0) { stage.hide(); if (sc.art && ART[sc.art]) { art.innerHTML = `<svg viewBox="0 0 1600 700" preserveAspectRatio="xMidYMid slice">${ART[sc.art]()}</svg>`; el.classList.add('art'); } else { art.innerHTML = ''; el.classList.remove('art'); } }
        who.textContent = c.name; who.style.color = c.col; port.style.background = c.name ? c.col : 'transparent'; port.textContent = c.name ? c.name.replace(/^(Captain|Dr\.|Overwatch ·|First Officer|Major|Co-pilot|Lt\.|Sergeant) /, '').trim()[0] : ''; el.classList.toggle('radio', !!c.radio); el.classList.toggle('narr', !c.name); el.classList.toggle('cap', ln.who === 'cap');
        txt.textContent = ln.text; txt.classList.remove('in'); void txt.offsetWidth; txt.classList.add('in');
        if (c.radio && game.audio && game.audio.radio) game.audio.radio();
        clearTimeout(timer); timer = speak(`${id}_${scenes.slice(0, si).reduce((n, s) => n + s.lines.length, 0) + li + 1}`, ln, next);
      };
      function next() { if (!run || si >= scenes.length) return; clearTimeout(timer); li++; if (li >= scenes[si].lines.length) { si++; li = 0; } if (si >= scenes.length) return end(); show(); }
      function key(e) { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); next(); } }
      window.addEventListener('keydown', key, true); el.addEventListener('click', next);
      run = { end };
      // scenes with 3D art wait (briefly) for the character models
      if (scenes.some((q) => q.world) && game.worldFilm) game.worldFilm.begin();
      if (scenes.some((q) => q.art)) { txt.textContent = ''; who.textContent = ''; el.classList.add('wait'); game.filmOn = true; txt.textContent = 'Loading…'; const mk = (n) => { (window.__marks = window.__marks || []).push([n, Math.round(performance.now())]); }; mk('play'); Promise.race([warmUp(), new Promise((r) => setTimeout(r, 20000))]).then(() => { mk('warm'); return new Promise((r) => setTimeout(() => { mk('t60'); try { if (before) before(); } catch (e) { /* optional */ } mk('before'); r(); }, 60)); }).then(() => { next(); mk('next'); setTimeout(() => el.classList.remove('wait'), 400); }); } else next();      // black, not the island, while the models arrive
      return true;
    },
    stop() { if (run) run.end(); },
  };
  return C;
}
