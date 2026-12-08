// Procedural audio (WebAudio) - with an optional slot for YOUR OWN sound file on every sound.
// The always-on background bed (wind, lake water, crickets, birds, owls, the other-world drone) and the soft ambient music pad are OFF
// by default (AMBIENT = 0) and are switched on by the player: Settings > "Ambient music" (audio.setAmbient). What always plays is event
// and place sound: rain, thunder, campfire, volcano, footsteps, animal calls, engines, UI.
import { waterSurface } from './world.js';
let AMBIENT = 0;
let HOLD = 0;      // 1 while the opening and the crash play: the music only starts once the survivor is on his feet
let MUSIC = 1;   // the calm background track (public/audio/calm.mp3): on unless switched off in Settings > Music
import { clamp, mulberry32 } from './noise.js';

const TAU = Math.PI * 2;

// Built-in (generated) ambient layers. These only matter when "Ambient music" is switched on in Settings.
// Set one to false to silence that generated layer for good. Your own files in SOUNDS are not affected by these switches.
const BUILTIN_PAD = false;       // the generated soft chord pad (a low, steady hum). Used only when  music: ''  in SOUNDS. Put a file in `music` for real music.
const BUILTIN_CRICKETS = true;   // the generated night crickets (a high chirping tone that can sound like a buzz). Used only when  crickets: ''  in SOUNDS.

// =====================================================================================================================
//  YOUR SOUNDS  -  type a file name next to any sound below
// =====================================================================================================================
//  1. Put your audio files (.mp3 .wav .ogg .m4a) in the  public/audio/  folder of the Next.js project.
//     Next.js serves public/ from the site root, so  public/audio/roar.mp3  is loaded from  /audio/roar.mp3.
//  2. Type the file name on the line of the sound you want to replace, for example:      roar: 'tiger-roar.mp3',
//  3. Refresh the page.  Leave '' (empty) to keep the built-in generated sound - nothing else changes.
//
//  What you can type as a value:
//     'file.mp3'                              one file
//     ['a.mp3', 'b.mp3', 'c.mp3']             several files - one is picked at random each time (great for footsteps)
//     { file: 'x.mp3', vol: 0.8 }             one file with options
//     [{ file: 'a.mp3', vol: 1 }, 'b.mp3']    a mix of both
//  Options:  vol  = volume multiplier (default 1)       rate = playback speed / pitch (default 1)
//            engines + helicopter also take  minRate / maxRate  = pitch at idle / at full revs.
//  A full address ('https://...' or '/other/folder/x.mp3') is used as it is; everything else is looked up in AUDIO_DIR.
//  LOOPS (the last section) must be seamless loops: the game fades them in and out by itself.
//  If a file cannot be loaded (typo, wrong folder) a warning appears in the browser console and the built-in sound plays.
//  Need a brand-new sound? Add any key here, then call  audio.play('myKey')  (optional 2nd argument: { gain, pan, rate }).
export const AUDIO_DIR = '/audio/';
export const SOUNDS = {
  // ---- animals & dinosaurs (the game asks for these names; the calls get quieter / duller with distance) ----
 moo: 'moo2.mp3',            // cow
  moo2: 'moo1.mp3',           // cow, short (hurt / dying)
  whinny: 'horse1.wav',         // horse
  snort: 'horse2.mp3',          // horse, scared / hurt
  trumpet: 'elephant.wav',        // elephant
  roar: 'tiger.wav',           // tiger
  growl: 'growl.mp3',          // tiger / wolf / bear warning
  bear: 'bear.mp3',           // bear
  howl: 'wolf.mp3',           // wolf
  trex: 'trex.mp3',           // Tyrannosaurus
  raptor: 'raptor.mp3',         // raptor
  brachio: 'brachiosaurus.mp3',        // Brachiosaurus
  trike: 'trike.wav',          // Triceratops
  para: 'para.mp3',           // Parasaurolophus
  steg: 'steg.mp3',           // Stegosaurus

  // ---- the player: footsteps, landing, water, damage ----
  step_grass: 'grass.wav', step_dirt: '', step_sand: 'sand.wav', step_rock: '', step_wood: '', step_water: 'water.mp3',
  land: '',           // landing from a jump (replaces the footstep + thump)
  splash: 'splash.mp3',         // jumping into water
  hurt: '',           // player takes damage
  crash: 'crash.mp3',          // body / vehicle crash
  thud: '',           // heavy hit, big animal or dinosaur stomp, vehicle bump

  // ---- guns (the shot) ----
  gun_pistol: 'pistol.wav', gun_rifle: 'rifle.mp3', gun_smg: 'smg.wav', gun_revolver: 'rev.wav', gun_shotgun: 'shotgun.wav', gun_sniper: 'sniper.mp3', gun_launcher: 'launch.mp3',
  explosion: 'explosion.mp3',      // rocket / grenade / vehicle blast

  // ---- guns (handling) ----
  pump: '',           // shotgun pump
  bolt: '',           // sniper bolt
  cylinder: '',       // revolver cylinder
  magOut: '', magIn: '', shellIn: '', reload: '', dryFire: '', casing: '', scopeIn: '',

  // ---- items & bag ----
  pickup_item: 'pickup.wav', pickup_gun: 'pickup2.wav', pickup_med: 'med.wav',
  bandage: 'bandage.mp3', inject: '', armorOn: 'armor.wav',
  thunk: 'down.wav',          // putting an item down / dull impact
  page: 'page.mp3',           // journal page
  door: '',           // (available for your own use)
  templeDoor: 'temple_door.mp3',   // the temple's stone door: the latch gives, stone grinds on stone, the hinge groans, it comes to rest
  sizzle: 'lava.mp3',         // lava / burning

  // ---- world ----
  thunder: 'thunder.mp3',
  crackle: '',        // one campfire pop - it plays many times a second near a fire, so keep it tiny
  bird: 'bird.mp3', owl: 'owl.mp3',  // only heard when AMBIENT (top of this file) is switched on
  portal: '',         // dinosaur-world portal

  // ---- story, interface and horror ----
  chime: '',          // discovery bell
  shard: '',          // picking up a shard
  fanfare: '',        // the ending
  chapter: '',        // chapter title
  ping: '',           // objective updated
  ring: '',           // waking up dazed
  altarHum: '',
  stinger: 'scare.mp3',        // jump scare
  heartbeat: 'heart.mp3',
  whisper: 'whisper.mp3', shriek: '', snap: '', foot: '', breath: '',   // ghosts and haunting

  // ---- plane-crash intro ----
  planeRoar: '', sputter: '', scrape: '', alarm: '',

  // ---- vehicles ----
  engineStart_car: 'carstart.mp3', engineStart_bike: 'bikestart.mp3', engineStart_truck: 'carstart.mp3',   // key turn / start-up

  // ---- LOOPS (seamless loops; the game sets their volume and, for engines, their pitch) ----
  engine_car: '',     // jeep / car   e.g. { file: 'car-engine.wav', minRate: 0.6, maxRate: 1.8 }
  engine_bike: '',
  engine_truck: '',
  tyre: '',           // tyre squeal / road noise
  rumble: '',         // road rumble
  helicopter: '',     // e.g. { file: 'heli.wav', minRate: 0.85, maxRate: 1.2 }
  rain: '',
  fire: '',           // campfire, louder as you get close
  volcano: 'volcano.mp3',
  lava: 'lava.mp3',
  horror: 'scary.mp3',         // the dread drone that swells when something is hunting you
  wind: 'wind.mp3',           // AMBIENT only
  lake: 'lake.mp3',           // AMBIENT only
  crickets: 'cricket.mp3',       // AMBIENT only
  dimension: 'another.mp3',     // AMBIENT only (dinosaur world air)
  music: 'calm.mp3',          // AMBIENT only: your own ambient music track (a seamless loop); empty = the built-in soft pad
};
// default loudness of each loop before your own `vol` (files are usually much louder than the built-in noise beds)
const LOOP_BASE = { music: 0.2, rain: 0.6, wind: 0.5, lake: 0.5, fire: 0.6, crickets: 0.35, volcano: 0.8, lava: 0.4, dimension: 0.4, helicopter: 0.6, engine_car: 0.5, engine_bike: 0.5, engine_truck: 0.5, tyre: 0.4, rumble: 0.5, horror: 0.5 };
// pitch range of the loops whose pitch follows revs
const LOOP_RATE = { engine_car: [0.6, 1.8], engine_bike: [0.6, 1.8], engine_truck: [0.6, 1.8], helicopter: [0.85, 1.2] };
// chord voices (Hz) of the ambient pad: Cmaj7, Am9, Fmaj7, G6
const CHORDS = [[130.8, 164.8, 196, 246.9], [110, 164.8, 196, 246.9], [87.3, 130.8, 220, 329.6], [98, 146.8, 246.9, 329.6]];
const GUN_KINDS = ['rifle', 'smg', 'revolver', 'shotgun', 'sniper', 'launcher'];
const isUrl = (f) => /^(https?:)?\/\//.test(f) || f.startsWith('/');

export class Audio {
  constructor() {
    this.ctx = null; this.vol = 0.55; this.ready = false; this.rng = mulberry32(99); this.t = 0;
    this.next = { bird: 3, owl: 14, thunder: 20, crack: 0, amb: 40 };
    this.lastWater = -9; this.wetAmt = 0; this.wetPan = 0; this.vehicle = null; this.eng = null;
    this.samples = {}; this._fl = {};   // your own files: decoded buffers by key / running loop sources
  }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return; }
    const c = this.ctx, R = this.rng;
    this.master = c.createGain(); this.master.gain.value = this.vol;
    // gentle top-end roll-off keeps everything soft
    this.soft = c.createBiquadFilter(); this.soft.type = 'lowpass'; this.soft.frequency.value = 8200; this.soft.Q.value = 0.4;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; // underwater / indoors muffling
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.02; comp.release.value = 0.3;
    this.lp.connect(this.soft); this.soft.connect(comp); comp.connect(this.master); this.master.connect(c.destination);
    // one-shot bus with a soft outdoor reverb
    this.bus = c.createGain(); this.bus.connect(this.lp);
    const rev = c.createConvolver(), irLen = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, irLen, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lpf = 0; for (let i = 0; i < irLen; i++) { const k = i / irLen; lpf += (((R() * 2 - 1) * Math.pow(1 - k, 2.6)) - lpf) * (0.55 - 0.4 * k); d[i] = lpf * 1.6; } }
    rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.3; this.bus.connect(rev); rev.connect(rg); rg.connect(this.lp);
    // seamless noise loops (equal-power crossfaded ends)
    const mk = (secs, fn) => {
      const L = Math.floor(c.sampleRate * secs), F = Math.floor(c.sampleRate * 0.6), b = c.createBuffer(2, L, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const tmp = new Float32Array(L + F); fn(tmp); const d = b.getChannelData(ch);
        for (let i = 0; i < L; i++) d[i] = tmp[i];
        for (let i = 0; i < F; i++) { const w = i / F; d[i] = tmp[i] * Math.sin(w * Math.PI / 2) + tmp[L + i] * Math.cos(w * Math.PI / 2); }
      }
      return b;
    };
    this.white = mk(4, (d) => { for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; });
    this.pink = mk(8, (d) => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < d.length; i++) { const w = R() * 2 - 1; b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; } });
    const loop = (buf, type, f, q, g, dest) => {
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, R() * buf.duration);
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const gn = c.createGain(); gn.gain.value = g; s.connect(fl); fl.connect(gn); gn.connect(dest || this.lp); return { s, fl, gn };
    };
    // FIX 2: this.wind must exist - update() reads this.wind.gn / this.wind.fl every frame (it was commented out, which threw a TypeError each frame)
    this.wind = loop(this.pink, 'lowpass', 520, 0.3, 0);
    this.wind2 = loop(this.pink, 'bandpass', 900, 0.7, 0);
    // calm lake: two steady, low-passed layers panned toward the nearest shore. No modulation at all.
    this.waterPan = c.createStereoPanner ? c.createStereoPanner() : null;
    const wdest = this.waterPan || this.lp; if (this.waterPan) this.waterPan.connect(this.lp);
    this.water = loop(this.pink, 'lowpass', 850, 0.2, 0, wdest);
    this.waterBody = loop(this.pink, 'bandpass', 380, 0.5, 0, wdest);
    this.waterHi = loop(this.white, 'bandpass', 2600, 0.3, 0, wdest);
    this.rain = loop(this.white, 'highpass', 1800, 0.2, 0);
    this.rainLo = loop(this.pink, 'lowpass', 1100, 0.3, 0);
    this.fireLo = loop(this.pink, 'lowpass', 240, 0.4, 0);
    this.volcLo = loop(this.pink, 'lowpass', 70, 0.7, 0); this.volcMid = loop(this.pink, 'bandpass', 180, 0.6, 0);
    this.lavaHi = loop(this.white, 'bandpass', 1900, 0.9, 0);
    this.dimDrone = loop(this.pink, 'lowpass', 140, 0.5, 0); this.dimAir = loop(this.pink, 'bandpass', 620, 0.4, 0);
    // ambient music: a slow, soft pad. Four voices glide between warm chords every ~20 s; silent unless "Ambient music" is on.
    // FIX 1: the breathing LFO now drives a SEPARATE gain stage in series (mb). Before, it was added straight onto the on/off gate (mg.gain),
    // so the gate swung between -0.22 and +0.22 even with AMBIENT = 0 and the pad buzzed constantly. Now mg.gain is a true gate that only update() touches.
    {
      const mg = c.createGain(); mg.gain.value = 0;      // MASTER level: only update() drives this (stays 0 while AMBIENT is off)
      const mb = c.createGain(); mb.gain.value = 0.78;   // breathing stage in SERIES: 0.78 +/- 0.22, can never open the gate by itself
      const mf = c.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 900; mf.Q.value = 0.3;
      mf.connect(mb); mb.connect(mg); mg.connect(this.bus);
      const voices = [0, 1, 2, 3].map((i) => { const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = CHORDS[0][i]; o.detune.value = (i - 1.5) * 6; const og = c.createGain(); og.gain.value = i === 0 ? 0.34 : 0.22; o.connect(og); og.connect(mf); o.start(); return o; });
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 0.22; lfo.connect(lg); lg.connect(mb.gain); lfo.start();   // slow breathing
      this.music = { g: mg, f: mf, voices, chord: 0, next: 0 };
    }
    // crickets: soft amplitude-modulated sines
    this.crick = [];
    for (const f of [4300, 5100, 3900]) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const am = c.createGain(); am.gain.value = 0;
      const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 22 + R() * 12;
      const lg = c.createGain(); lg.gain.value = 0.5; const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.35 + R() * 0.3; const lg2 = c.createGain(); lg2.gain.value = 0.5;
      const sum = c.createGain(); sum.gain.value = 0; lfo.connect(lg); lg.connect(sum.gain); lfo2.connect(lg2); lg2.connect(am.gain);
      const g = c.createGain(); g.gain.value = 0; o.connect(sum); sum.connect(am); am.connect(g); g.connect(this.lp); o.start(); lfo.start(); lfo2.start(); this.crick.push(g);
    }
    // vehicle engine (always running, silent until a vehicle is driven)
    {
      const e = {};
      e.a = c.createOscillator(); e.a.type = 'sawtooth'; e.b = c.createOscillator(); e.b.type = 'square';
      e.f = c.createBiquadFilter(); e.f.type = 'lowpass'; e.f.Q.value = 1.2; e.f.frequency.value = 400;
      e.g = c.createGain(); e.g.gain.value = 0; const gb = c.createGain(); gb.gain.value = 0.35;
      e.a.connect(e.f); e.b.connect(gb); gb.connect(e.f); e.f.connect(e.g); e.g.connect(this.lp); e.a.start(); e.b.start();
      e.tire = loop(this.white, 'bandpass', 1500, 0.8, 0); e.rumble = loop(this.pink, 'lowpass', 160, 0.5, 0);
      this.eng = e;
    }
    // helicopter: a thudding blade-pass (noise gated by a ~11 Hz LFO), a deep turbine drone and a thin whine
    {
      const h = {}; h.chop = loop(this.pink, 'lowpass', 520, 0.8, 0); h.slap = loop(this.white, 'bandpass', 1100, 0.7, 0);
      const lfo = c.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 11; const lg = c.createGain(); lg.gain.value = 0.5; const base = c.createGain(); base.gain.value = 0;
      // amplitude-modulate the chop bus: base gain is the master level, the LFO adds a pulse
      h.chop.gn.disconnect(); h.slap.gn.disconnect(); h.am = c.createGain(); h.am.gain.value = 0.5; lfo.connect(lg); lg.connect(h.am.gain);
      h.chop.gn.connect(h.am); h.slap.gn.connect(h.am); h.out = c.createGain(); h.out.gain.value = 0; h.am.connect(h.out); h.out.connect(this.lp); lfo.start(); h.lfo = lfo;
      h.whine = c.createOscillator(); h.whine.type = 'sawtooth'; h.whine.frequency.value = 300; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = 3; h.wg = c.createGain(); h.wg.gain.value = 0;
      h.whine.connect(wf); wf.connect(h.wg); h.wg.connect(this.lp); h.whine.start(); h.drone = loop(this.pink, 'lowpass', 120, 0.6, 0);
      this.heli = h;
    }
    this.ready = true;
    this._loadSamples();   // your own files (SOUNDS at the top); the built-in sounds play until they have loaded
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  /** Ambient music + nature bed on / off (the levels fade in and out by themselves) */
  setAmbient(on) { AMBIENT = on ? 1 : 0; this.ambient = AMBIENT; }
  /** coins: a small two-note chime */
  coin() { if (!this.ready) return; this._tone(1568, 1568, 0.12, 0.12, 0, 'triangle'); this._tone(2093, 2093, 0.22, 0.11, 0, 'triangle', 0.07); }
  /** the background music track on / off */
  /** the Sight stirring: a soft low swell (no radio any more) */
  sense() { /* silent for now */ }
  setMusic(on) { MUSIC = on ? 1 : 0; }
  holdMusic(on) { HOLD = on ? 1 : 0; }
  /** walkie-talkie squelch: two short blips and a breath of static */
  radio() { if (!this.ready) return; this._tone(1320, 1320, 0.06, 0.07, 0, 'square'); this._tone(990, 990, 0.07, 0.06, 0, 'square', 0.09); this._noise(this.white, 0.22, 'bandpass', 2400, 1.2, 0.035, 0); }
  suspend(s) { if (!this.ctx) return; s ? this.ctx.suspend() : this.ctx.resume(); }

  // ---------------------------------------------------------------- your own sound files (see SOUNDS at the top of this file)
  /** Downloads and decodes every file named in SOUNDS. Runs in the background after start(); anything not loaded (yet) simply uses the built-in sound. */
  async _loadSamples() {
    const cache = new Map();
    const fetchBuf = (file) => {
      if (!cache.has(file)) {
        const url = isUrl(file) ? file : AUDIO_DIR + file;
        cache.set(file, fetch(url).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then((b) => this.ctx.decodeAudioData(b))
          .catch((err) => { console.warn(`[audio] could not load "${url}" (${(err && err.message) || err}) - the built-in sound is used instead`); return null; }));
      }
      return cache.get(file);
    };
    await Promise.all(Object.keys(SOUNDS).map(async (key) => {
      const v = SOUNDS[key], list = (Array.isArray(v) ? v : [v]).map((x) => (typeof x === 'string' ? { file: x } : x)).filter((x) => x && x.file);
      const got = [];
      for (const e of list) {
        const buf = await fetchBuf(e.file); if (!buf) continue;
        const r = LOOP_RATE[key] || [1, 1];
        got.push({ buf, vol: e.vol === undefined ? 1 : e.vol, rate: e.rate === undefined ? 1 : e.rate, lo: e.minRate === undefined ? r[0] : e.minRate, hi: e.maxRate === undefined ? r[1] : e.maxRate });
      }
      if (got.length) this.samples[key] = got;
    }));
  }
  /** One of the loaded files for `key` (random when several), or null. Draws no random numbers unless there is a real choice. */
  _pick(key) { const l = this.samples[key]; if (!l) return null; return l.length === 1 ? l[0] : l[Math.floor(this.rng() * l.length) % l.length]; }
  /** Plays your file for `key` once. Returns false (so the caller falls back to the built-in sound) when no file is set / loaded. */
  _play(key, { gain = 1, pan = 0, rate = 1, lp = 0, delay = 0 } = {}) {
    if (!this.ready) return false;
    const e = this._pick(key); if (!e) return false;
    const c = this.ctx, s = c.createBufferSource(); s.buffer = e.buf; s.playbackRate.value = rate * e.rate;
    const g = c.createGain(); g.gain.value = clamp(gain, 0, 2.5) * e.vol; s.connect(g);
    let out = g; if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; g.connect(f); out = f; }
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; out.connect(p); p.connect(this.bus); } else out.connect(this.bus);
    s.start(c.currentTime + delay);
    return true;
  }
  /** Public: play any entry of SOUNDS by its key (also works for keys you add yourself). Returns true when a file played. */
  play(key, opts) { return this._play(key, opts); }
  /** The always-running looping source for a loop key (created the first time it is needed), or null when no file is set / loaded. */
  _fileLoop(key) {
    let L = this._fl[key]; if (L) return L;
    const e = this._pick(key); if (!e) return null;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = e.buf; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.lp);
    s.start(0, this.rng() * e.buf.duration);
    L = this._fl[key] = { s, g, vol: e.vol * (LOOP_BASE[key] || 0.5), lo: e.lo, hi: e.hi, rate: e.rate };
    s.playbackRate.value = L.rate * L.lo;
    return L;
  }

  // ---------------------------------------------------------------- one-shot building blocks
  _noise(buf, dur, type, f, q, gain, pan = 0, f2, delay = 0) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = buf;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const t = c.currentTime + delay; if (f2) { fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur); }
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner ? c.createStereoPanner() : null; if (p) p.pan.value = pan;
    s.connect(fl); fl.connect(g); if (p) { g.connect(p); p.connect(this.bus); } else g.connect(this.bus);
    s.start(t, this.rng() * 2); s.stop(t + dur + 0.05);
  }
  _tone(f0, f1, dur, gain, pan = 0, type = 'sine', delay = 0) {
    const c = this.ctx, o = c.createOscillator(); o.type = type; const t = c.currentTime + delay;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner ? c.createStereoPanner() : null; if (p) p.pan.value = pan;
    o.connect(g); if (p) { g.connect(p); p.connect(this.bus); } else g.connect(this.bus); o.start(t); o.stop(t + dur + 0.05);
  }
  // A throaty animal voice: sawtooth source through parallel formant filters.
  // pitch: [[t01, hz], ...] key-frames; trem: amplitude flutter [rate, depth]
  _voice({ pitch, dur, gain, pan = 0, formants, vib = [5, 0.02], noise = 0, trem = null, attack = 0.1, dark = 20000 }) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(pitch[0][1], t);
    for (let i = 1; i < pitch.length; i++) o.frequency.linearRampToValueAtTime(pitch[i][1], t + pitch[i][0] * dur);
    const vo = c.createOscillator(); vo.frequency.value = vib[0]; const vg = c.createGain(); vg.gain.value = pitch[0][1] * vib[1]; vo.connect(vg); vg.connect(o.frequency);
    const env = c.createGain(); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(gain, t + attack * dur); env.gain.setValueAtTime(gain, t + dur * 0.55); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (trem) { const to = c.createOscillator(); to.frequency.value = trem[0]; const tg = c.createGain(); tg.gain.value = gain * trem[1]; to.connect(tg); tg.connect(env.gain); to.start(t); to.stop(t + dur + 0.1); }
    const sum = c.createGain(); sum.gain.value = 1 / Math.sqrt(formants.length);
    for (const [f, q] of formants) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; o.connect(b); b.connect(sum); }
    if (noise) { const ns = c.createBufferSource(); ns.buffer = this.pink; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = formants[0][0] * 1.6; nf.Q.value = 0.6; const ng = c.createGain(); ng.gain.value = noise; ns.connect(nf); nf.connect(ng); ng.connect(sum); ns.start(t, this.rng() * 3); ns.stop(t + dur + 0.1); }
    const dk = c.createBiquadFilter(); dk.type = 'lowpass'; dk.frequency.value = dark;
    const p = c.createStereoPanner ? c.createStereoPanner() : null; if (p) p.pan.value = pan;
    sum.connect(env); env.connect(dk); if (p) { dk.connect(p); p.connect(this.bus); } else dk.connect(this.bus);
    o.start(t); vo.start(t); o.stop(t + dur + 0.1); vo.stop(t + dur + 0.1);
  }
  // Animal calls, attenuated by distance (metres) and panned (-1..1)
  call(kind, dist = 8, pan = 0) {
    if (!this.ready) return;
    // (measured in the browser: the bear, the horse and the wolf came out 10 dB under a cow, so they are lifted here)
    const att = ({ whinny: 2.4, roar: 1.3 }[kind] || 1) / Math.pow(1 + dist / 18, 1.15), dark = clamp(5200 / (1 + dist / 35), 700, 5200), j = 0.94 + this.rng() * 0.12;
    if (this._play(kind, { gain: att, pan, rate: j, lp: dark })) return;   // your file for this call
    const g = (v) => v * att;
    switch (kind) {
      case 'moo': this._voice({ pitch: [[0, 96 * j], [0.28, 128 * j], [0.7, 112 * j], [1, 84 * j]], dur: 1.7, gain: g(0.34), pan, formants: [[420, 5], [950, 6]], vib: [4.6, 0.018], noise: 0.05, attack: 0.18, dark }); break;
      case 'whinny': this._voice({ pitch: [[0, 520 * j], [0.18, 960 * j], [0.5, 720 * j], [0.8, 560 * j], [1, 400 * j]], dur: 1.25, gain: g(0.22), pan, formants: [[820, 6], [2100, 8]], vib: [9, 0.035], noise: 0.12, attack: 0.1, dark }); break;
      case 'snort': this._noise(this.white, 0.35, 'bandpass', 900, 0.8, g(0.22), pan); this._noise(this.pink, 0.3, 'lowpass', 500, 0.7, g(0.18), pan, 300, 0.22); break;
      case 'trumpet': this._voice({ pitch: [[0, 300 * j], [0.22, 640 * j], [0.6, 560 * j], [1, 380 * j]], dur: 1.9, gain: g(0.4), pan, formants: [[900, 8], [1900, 10], [3100, 10]], vib: [11, 0.04], trem: [14, 0.35], noise: 0.18, attack: 0.1, dark }); break;
      case 'roar': this._voice({ pitch: [[0, 105 * j], [0.22, 170 * j], [0.7, 115 * j], [1, 78 * j]], dur: 1.7, gain: g(0.55), pan, formants: [[480, 3], [1150, 4], [2300, 5]], vib: [5, 0.03], trem: [27, 0.55], noise: 0.4, attack: 0.07, dark }); break;
      case 'growl': this._voice({ pitch: [[0, 74 * j], [1, 55 * j]], dur: 1.0, gain: g(0.45), pan, formants: [[420, 3], [900, 4]], vib: [6, 0.02], trem: [23, 0.6], noise: 0.5, attack: 0.15, dark }); break;
      case 'bear': this._voice({ pitch: [[0, 78 * j], [0.25, 132 * j], [0.7, 96 * j], [1, 58 * j]], dur: 1.9, gain: g(0.58), pan, formants: [[340, 3], [800, 4], [1700, 5]], vib: [4, 0.03], trem: [18, 0.5], noise: 0.5, attack: 0.08, dark }); break;
      case 'trex': this._voice({ pitch: [[0, 62 * j], [0.18, 120 * j], [0.55, 86 * j], [1, 46 * j]], dur: 2.4, gain: g(0.7), pan, formants: [[300, 3], [720, 4], [1500, 5]], vib: [4, 0.05], trem: [16, 0.6], noise: 0.55, attack: 0.12, dark }); break;
      case 'raptor': this._voice({ pitch: [[0, 780 * j], [0.2, 1500 * j], [0.5, 1100 * j], [1, 620 * j]], dur: 0.7, gain: g(0.3), pan, formants: [[1200, 6], [2600, 8]], vib: [13, 0.06], noise: 0.35, attack: 0.04, dark }); break;
      case 'brachio': this._voice({ pitch: [[0, 58 * j], [0.4, 82 * j], [1, 50 * j]], dur: 3.2, gain: g(0.5), pan, formants: [[200, 4], [520, 5]], vib: [3, 0.03], noise: 0.12, attack: 0.5, dark }); break;
      case 'trike': this._voice({ pitch: [[0, 190 * j], [0.25, 300 * j], [1, 140 * j]], dur: 1.2, gain: g(0.38), pan, formants: [[600, 5], [1400, 6]], vib: [6, 0.04], trem: [10, 0.3], noise: 0.2, attack: 0.1, dark }); break;
      case 'para': this._voice({ pitch: [[0, 210 * j], [0.3, 410 * j], [0.5, 330 * j], [0.8, 440 * j], [1, 250 * j]], dur: 1.6, gain: g(0.34), pan, formants: [[500, 8], [1100, 9], [2200, 10]], vib: [8, 0.03], trem: [9, 0.4], noise: 0.08, attack: 0.15, dark }); break;
      case 'steg': this._voice({ pitch: [[0, 110 * j], [0.5, 150 * j], [1, 95 * j]], dur: 1.1, gain: g(0.3), pan, formants: [[400, 5], [900, 6]], vib: [5, 0.03], noise: 0.25, attack: 0.15, dark }); break;
      case 'howl': this._voice({ pitch: [[0, 330 * j], [0.3, 560 * j], [0.7, 520 * j], [1, 300 * j]], dur: 2.6, gain: g(0.3), pan, formants: [[520, 6], [1100, 8]], vib: [5.5, 0.03], noise: 0.06, attack: 0.3, dark }); break;
      case 'moo2': this._voice({ pitch: [[0, 110 * j], [0.5, 100 * j], [1, 90 * j]], dur: 0.9, gain: g(0.22), pan, formants: [[430, 5], [900, 6]], vib: [5, 0.02], noise: 0.04, attack: 0.2, dark }); break;
    }
  }
  step(surface, k = 1, crouch = false) {
    if (!this.ready) return;
    const v = (0.5 + this.rng() * 0.25) * k * (crouch ? 0.5 : 1) * 0.7, j = 0.9 + this.rng() * 0.2;
    if (this._play('step_' + surface, { gain: Math.min(v * 2, 1.5), rate: j })) return;
    switch (surface) {
      case 'grass': this._noise(this.white, 0.18, 'bandpass', 1900 * j, 0.6, 0.12 * v); this._noise(this.pink, 0.14, 'lowpass', 240, 0.7, 0.2 * v); break;
      case 'dirt': this._noise(this.pink, 0.16, 'lowpass', 800 * j, 0.8, 0.26 * v); this._noise(this.white, 0.07, 'bandpass', 2800, 1, 0.04 * v); break;
      case 'sand': this._noise(this.white, 0.24, 'bandpass', 1300 * j, 0.5, 0.13 * v, 0, 650); break;
      case 'rock': this._noise(this.white, 0.08, 'bandpass', 2200 * j, 1.4, 0.18 * v); this._noise(this.pink, 0.11, 'lowpass', 460, 1, 0.14 * v); break;
      case 'wood': this._tone(140 * j, 85, 0.17, 0.22 * v); this._noise(this.white, 0.06, 'bandpass', 1000 * j, 1.2, 0.09 * v); break;
      case 'water': this._noise(this.white, 0.4, 'bandpass', 1200 * j, 0.8, 0.2 * v, 0, 480); this._noise(this.pink, 0.26, 'lowpass', 380, 0.7, 0.16 * v); break;
    }
  }
  land(speed, surface) { if (!this.ready) return; const k = clamp(speed / 10, 0.3, 1.2); if (this._play('land', { gain: k })) return; this.step(surface, k * 1.5); this._noise(this.pink, 0.2, 'lowpass', 190, 0.8, 0.3 * k); }
  splash(speed) { if (!this.ready) return; const k = clamp(speed / 6, 0.3, 1.2); if (this._play('splash', { gain: k })) return; this._noise(this.white, 0.8, 'bandpass', 1500, 0.6, 0.26 * k, 0, 280); this._noise(this.pink, 0.55, 'lowpass', 460, 0.6, 0.34 * k); }
  bird(pan) {
    if (!this.ready || this._play('bird', { pan })) return;
    const R = this.rng, kind = R(), base = 2100 + R() * 1900, n = 2 + (R() * 3 | 0), g = 0.016 + R() * 0.014;
    if (kind < 0.55) for (let i = 0; i < n; i++) this._tone(base * (1 + 0.2 * R()), base * (1.2 + 0.4 * R()), 0.12 + R() * 0.06, g, pan, 'sine', i * (0.14 + R() * 0.06));
    else if (kind < 0.85) for (let i = 0; i < 3 + (R() * 2 | 0); i++) this._tone(base * 0.9 + i * 70, base * 0.72, 0.08, g * 0.85, pan, 'sine', i * 0.1);
    else { this._tone(base * 0.5, base * 0.82, 0.4, g, pan); this._tone(base * 0.82, base * 0.47, 0.34, g * 0.8, pan, 'sine', 0.42); }
  }
  owl(pan) { if (!this.ready || this._play('owl', { pan })) return; this._tone(420, 385, 0.55, 0.08, pan); this._tone(385, 305, 0.75, 0.07, pan, 'sine', 0.8); }
  thunder() { if (!this.ready || this._play('thunder')) return; this._noise(this.pink, 5, 'lowpass', 320, 0.5, 0.6); this._noise(this.pink, 6.5, 'lowpass', 110, 0.5, 0.55, 0, 55); }
  crackle(k) { if (!this.ready || this._play('crackle', { gain: Math.min(k, 1.5) })) return; const t = this.rng(); this._noise(this.white, 0.015 + t * 0.02, 'bandpass', 1400 + this.rng() * 3200, 2, 0.1 * k, (this.rng() - 0.5) * 0.4); }
  chime() { // soft discovery bell
    if (!this.ready || this._play('chime')) return;
    [[523.3, 0], [659.3, 0.12], [784, 0.24], [1046.5, 0.38]].forEach(([f, d]) => this._tone(f, f * 0.998, 2.4, 0.035, 0, 'sine', d));
  }
  hurt(k = 1) { if (!this.ready) return; if (this._play('hurt', { gain: k })) return; this._noise(this.pink, 0.35, 'lowpass', 300, 0.8, 0.5 * k); this._tone(150, 70, 0.3, 0.18 * k); this._noise(this.white, 0.12, 'bandpass', 1200, 1, 0.06 * k); }
  crash(k = 1) { if (!this.ready) return; if (this._play('crash', { gain: clamp(k, 0.2, 1.4) })) return; k = clamp(k, 0.2, 1.4); this._noise(this.white, 0.3, 'bandpass', 900, 0.7, 0.3 * k); this._noise(this.pink, 0.5, 'lowpass', 160, 0.6, 0.6 * k); this._tone(90, 45, 0.4, 0.3 * k); }
  /** the survivor's effort when he shoves something off him: a short voiced grunt and a breath out */
  grunt() { if (!this.ready) return; this._tone(150, 96, 0.2, 0.5, 0, 'sawtooth'); this._tone(300, 190, 0.16, 0.14, 0, 'triangle'); this._noise(this.pink, 0.22, 'bandpass', 650, 1.2, 0.5); this._noise(this.white, 0.3, 'bandpass', 1800, 0.8, 0.11, 0, undefined, 0.14); }
  thud(k = 1) { if (!this.ready) return; if (this._play('thud', { gain: clamp(k, 0.2, 1.4) })) return; k = clamp(k, 0.2, 1.4); this._noise(this.pink, 0.3, 'lowpass', 190, 0.7, 1.1 * k); this._noise(this.white, 0.1, 'bandpass', 500, 0.8, 0.22 * k); this._tone(95, 48, 0.16, 0.5 * k, 0, 'sine'); }
  // ---- weapons / pickups / portal
  gun(kind = 'pistol') {
    if (!this.ready) return; if (this._play('gun_' + (GUN_KINDS.includes(kind) ? kind : 'pistol'))) return;
    const N = (...a) => this._noise(...a), T = (...a) => this._tone(...a);
    switch (kind) {
      case 'rifle': N(this.white, 0.12, 'bandpass', 1500, 0.7, 0.5); N(this.pink, 0.55, 'lowpass', 520, 0.6, 0.55, 0, 120); T(150, 48, 0.2, 0.28, 0, 'sawtooth'); N(this.pink, 1.4, 'lowpass', 900, 0.5, 0.14, 0, 300, 0.12); break;
      case 'smg': N(this.white, 0.07, 'bandpass', 2600, 0.8, 0.4); N(this.pink, 0.28, 'lowpass', 900, 0.6, 0.36, 0, 220); T(260, 90, 0.09, 0.16, 0, 'sawtooth'); N(this.pink, 0.7, 'lowpass', 1300, 0.5, 0.07, 0, 500, 0.06); break;
      case 'revolver': N(this.white, 0.14, 'bandpass', 1100, 0.6, 0.62); N(this.pink, 0.8, 'lowpass', 380, 0.6, 0.8, 0, 90); T(120, 36, 0.3, 0.4, 0, 'sawtooth'); N(this.pink, 1.9, 'lowpass', 700, 0.5, 0.2, 0, 220, 0.1); break;
      case 'shotgun': N(this.white, 0.2, 'bandpass', 900, 0.6, 0.75); N(this.pink, 0.95, 'lowpass', 300, 0.6, 0.9, 0, 70); T(95, 30, 0.34, 0.5, 0, 'sawtooth'); N(this.pink, 2.2, 'lowpass', 650, 0.5, 0.2, 0, 180, 0.12); break;
      case 'sniper': N(this.white, 0.09, 'highpass', 2200, 0.7, 0.7); N(this.white, 0.3, 'bandpass', 1400, 0.6, 0.55, 0, 400); N(this.pink, 1.1, 'lowpass', 420, 0.6, 0.85, 0, 80); T(180, 40, 0.28, 0.4, 0, 'sawtooth'); N(this.pink, 3.2, 'lowpass', 800, 0.5, 0.22, 0, 160, 0.2); N(this.white, 2.4, 'bandpass', 700, 1.2, 0.07, 0, 300, 0.45); break;
      case 'launcher': N(this.pink, 0.22, 'lowpass', 500, 0.6, 0.7, 0, 140); T(110, 45, 0.24, 0.45, 0, 'sine'); N(this.white, 0.5, 'bandpass', 900, 0.6, 0.25, 0, 3200, 0.05); N(this.pink, 1.2, 'lowpass', 400, 0.6, 0.18, 0, 120, 0.12); break;
      default: N(this.white, 0.08, 'bandpass', 2100, 0.8, 0.38); N(this.pink, 0.32, 'lowpass', 700, 0.6, 0.42, 0, 160); T(200, 70, 0.12, 0.2, 0, 'sawtooth'); N(this.pink, 0.9, 'lowpass', 1100, 0.5, 0.1, 0, 400, 0.08);
    }
  }
  explosion(k = 1, pan = 0) {
    if (!this.ready) return; if (this._play('explosion', { gain: clamp(k, 0.3, 1.5), pan })) return; k = clamp(k, 0.3, 1.5);
    this._noise(this.white, 0.35, 'bandpass', 1100, 0.5, 0.7 * k, pan, 300); this._noise(this.pink, 2.6, 'lowpass', 260, 0.6, 1.0 * k, pan, 50); this._tone(80, 24, 0.9, 0.5 * k, pan, 'sine');
    this._noise(this.pink, 3.6, 'lowpass', 520, 0.5, 0.24 * k, pan, 120, 0.15); this._noise(this.white, 1.6, 'highpass', 3000, 0.5, 0.08 * k, pan, 0, 0.1);
  }
  pump() { if (!this.ready) return; if (this._play('pump')) return; this._noise(this.white, 0.05, 'bandpass', 700, 3, 0.26); this._tone(180, 120, 0.06, 0.08, 0, 'square'); this._noise(this.white, 0.07, 'bandpass', 1100, 3, 0.3, 0, 0, 0.22); this._tone(260, 180, 0.05, 0.08, 0, 'square', 0.22); }
  bolt() { if (!this.ready) return; if (this._play('bolt')) return; this._noise(this.white, 0.05, 'bandpass', 1500, 4, 0.22); this._noise(this.white, 0.05, 'bandpass', 900, 4, 0.2, 0, 0, 0.18); this._noise(this.white, 0.06, 'bandpass', 2000, 4, 0.26, 0, 0, 0.36); this._tone(900, 700, 0.04, 0.06, 0, 'square', 0.37); }
  cylinder() { if (!this.ready) return; if (this._play('cylinder')) return; for (let i = 0; i < 4; i++) this._noise(this.white, 0.02, 'bandpass', 2600 + i * 200, 5, 0.14, 0, 0, i * 0.07); this._noise(this.white, 0.06, 'bandpass', 1200, 3, 0.2, 0, 0, 0.7); }
  magOut() { if (!this.ready) return; if (this._play('magOut')) return; this._noise(this.white, 0.05, 'bandpass', 1200, 3, 0.2); this._tone(300, 200, 0.05, 0.06, 0, 'square'); }
  magIn() { if (!this.ready) return; if (this._play('magIn')) return; this._noise(this.white, 0.05, 'bandpass', 2200, 3, 0.26); this._tone(420, 300, 0.06, 0.1, 0, 'square'); this._noise(this.pink, 0.06, 'lowpass', 600, 1, 0.12); }
  shellIn() { if (!this.ready) return; if (this._play('shellIn')) return; this._noise(this.white, 0.04, 'bandpass', 2400, 4, 0.16); this._tone(520, 380, 0.05, 0.05, 0, 'triangle'); }
  casing(k = 1) { if (!this.ready) return; if (this._play('casing', { gain: k })) return; this._tone(3300 + this.rng() * 900, 2600, 0.07, 0.04 * k, 0, 'triangle'); this._noise(this.white, 0.03, 'bandpass', 4200, 6, 0.04 * k); }
  bandage() { if (!this.ready) return; if (this._play('bandage')) return; this._noise(this.white, 0.35, 'bandpass', 2500, 1.2, 0.12, 0, 900); this._noise(this.white, 0.25, 'bandpass', 3200, 1.2, 0.1, 0, 1200, 0.5); }
  inject() { if (!this.ready) return; if (this._play('inject')) return; this._noise(this.white, 0.05, 'bandpass', 3800, 3, 0.2); this._tone(900, 1400, 0.4, 0.04, 0, 'sine', 0.3); }
  armorOn() { if (!this.ready) return; if (this._play('armorOn')) return; this._noise(this.white, 0.3, 'lowpass', 900, 0.8, 0.22, 0, 300); this._noise(this.pink, 0.25, 'lowpass', 300, 0.8, 0.3, 0, 100, 0.25); this._noise(this.white, 0.05, 'bandpass', 2000, 3, 0.14, 0, 0, 0.55); }
  scopeIn() { if (!this.ready) return; if (this._play('scopeIn')) return; this._noise(this.white, 0.18, 'bandpass', 1800, 1.5, 0.08, 0, 4000); }
  thunk(k = 1) { if (!this.ready) return; if (this._play('thunk', { gain: k })) return; this._noise(this.pink, 0.12, 'lowpass', 320, 0.9, 0.3 * k, 0, 120); this._tone(180, 90, 0.09, 0.1 * k, 0, 'sine'); }
  dryFire() { if (!this.ready) return; if (this._play('dryFire')) return; this._noise(this.white, 0.02, 'bandpass', 3500, 2, 0.16); }
  reload() { if (!this.ready) return; if (this._play('reload')) return; this._noise(this.white, 0.04, 'bandpass', 2600, 3, 0.16); this._noise(this.white, 0.05, 'bandpass', 1800, 3, 0.18, 0, 0, 0.55); this._noise(this.white, 0.03, 'bandpass', 3000, 3, 0.18, 0, 0, 0.95); }
  pickup(kind = 'item') { if (!this.ready) return; if (this._play('pickup_' + (kind === 'med' || kind === 'gun' ? kind : 'item'))) return; if (kind === 'med') { this._tone(520, 520, 0.18, 0.1, 0, 'sine'); this._tone(660, 660, 0.3, 0.1, 0, 'sine', 0.12); this._tone(880, 880, 0.5, 0.09, 0, 'sine', 0.26); } else if (kind === 'gun') { this._noise(this.white, 0.05, 'bandpass', 2200, 3, 0.2); this._tone(330, 330, 0.25, 0.09, 0, 'triangle', 0.08); this._tone(495, 495, 0.4, 0.08, 0, 'triangle', 0.2); } else { this._tone(440, 440, 0.2, 0.09, 0, 'triangle'); this._tone(660, 660, 0.4, 0.09, 0, 'triangle', 0.12); } }
  portal() { if (!this.ready) return; if (this._play('portal')) return; this._tone(110, 880, 1.6, 0.18, 0, 'sine'); this._tone(165, 1320, 1.6, 0.1, 0, 'triangle', 0.05); this._noise(this.pink, 2.2, 'bandpass', 600, 0.4, 0.3, 0, 2400); this._noise(this.white, 1.5, 'highpass', 3000, 0.3, 0.06, 0, 0, 0.3); }
  sizzle() { if (!this.ready) return; if (this._play('sizzle')) return; this._noise(this.white, 0.9, 'bandpass', 2800, 0.6, 0.35, 0, 600); this._noise(this.pink, 1.1, 'lowpass', 260, 0.5, 0.5); this._tone(240, 40, 0.9, 0.2, 0, 'sawtooth'); }
  templeDoor() { if (!this.ready) return; if (this._play('templeDoor', { gain: 1.25 })) return; this.thud(1.4); }
  door() { if (!this.ready) return; if (this._play('door')) return; this._tone(160, 90, 0.2, 0.18); this._noise(this.white, 0.08, 'bandpass', 700, 1.5, 0.08); }
  // ---------------------------------------------------------------- story & horror cues
  fanfare() { // triumphant brass-like swell + timpani for the ending
    if (!this.ready) return; if (this._play('fanfare')) return;
    [[261.6, 0], [329.6, 0.0], [392, 0.0], [523.3, 0.55], [659.3, 0.55], [784, 0.55], [1046.5, 1.1], [1318.5, 1.1], [1568, 1.1]].forEach(([f, d]) => { this._tone(f, f * 0.998, 3.6, 0.06, 0, 'triangle', d); this._tone(f * 2, f * 2, 3.0, 0.018, 0, 'sine', d + 0.03); });
    [0, 0.55, 1.1].forEach((d) => this._noise(this.pink, 0.9, 'lowpass', 130, 0.8, 0.5, 0, 55, d));
    for (let i = 0; i < 9; i++) this._tone(1800 + i * 260, 3200 + i * 300, 1.2, 0.012, (i % 2 ? 1 : -1) * 0.5, 'sine', 1.4 + i * 0.11);
  }
  shard() { // magical pickup shimmer
    if (!this.ready) return; if (this._play('shard')) return;
    [[659.3, 0], [880, 0.09], [1174.7, 0.18], [1568, 0.28], [2093, 0.4]].forEach(([f, d]) => this._tone(f, f * 1.004, 1.6, 0.05, 0, 'sine', d)); this._noise(this.white, 1.2, 'highpass', 5200, 0.7, 0.03, 0, 9000);
  }
  chapter() { // chapter title: low swell under two soft bell notes
    if (!this.ready) return; if (this._play('chapter')) return;
    this._tone(98, 196, 3.4, 0.09, 0, 'sine'); this._tone(147, 294, 3.4, 0.05, 0, 'triangle', 0.15);
    this._noise(this.pink, 3.2, 'lowpass', 520, 0.5, 0.07, 0, 1700);
    [[523.3, 0.6], [783.99, 1.0], [1046.5, 1.5]].forEach(([f, d]) => this._tone(f, f, 2.4, 0.028, 0, 'sine', d));
  }
  ping() { // objective updated: two quick soft notes
    if (!this.ready) return; if (this._play('ping')) return;
    this._tone(880, 880, 0.45, 0.04, 0, 'sine'); this._tone(1318.5, 1318.5, 0.7, 0.032, 0, 'sine', 0.13);
  }
  ring() { // waking up dazed: a thin high ringing that fades, with a slow heartbeat under it
    if (!this.ready) return; if (this._play('ring')) return;
    this._tone(3100, 3060, 4.2, 0.014, 0, 'sine'); this._tone(4650, 4600, 3.4, 0.006, 0, 'sine', 0.2);
    this._tone(64, 38, 0.3, 0.2, 0, 'sine', 0.3); this._tone(58, 34, 0.3, 0.15, 0, 'sine', 0.5); this._tone(64, 38, 0.3, 0.16, 0, 'sine', 1.5); this._tone(58, 34, 0.3, 0.12, 0, 'sine', 1.7);
  }
  altarHum(k = 1) { if (!this.ready) return; if (this._play('altarHum', { gain: k })) return; this._tone(110, 220, 2.2, 0.1 * k, 0, 'sine'); this._tone(165, 330, 2.2, 0.06 * k, 0, 'triangle', 0.1); this._noise(this.pink, 2.2, 'bandpass', 400, 0.6, 0.12 * k, 0, 1400); }
  page() { if (!this.ready) return; if (this._play('page')) return; this._noise(this.white, 0.12, 'bandpass', 3400, 1.2, 0.08); this._noise(this.white, 0.1, 'bandpass', 2600, 1.2, 0.07, 0, 0, 0.1); this._tone(740, 740, 0.6, 0.02, 0, 'sine', 0.05); }
  stinger(k = 1) { // jump scare: dissonant cluster + noise slam
    if (!this.ready) return; if (this._play('stinger', { gain: k })) return;
    this._noise(this.white, 0.5, 'bandpass', 1800, 0.5, 0.55 * k, 0, 400); this._noise(this.pink, 0.9, 'lowpass', 160, 0.7, 0.7 * k);
    [[233, 0], [247, 0], [349, 0], [370, 0.02], [932, 0.03]].forEach(([f, d]) => this._tone(f * 1.0, f * 0.7, 1.1, 0.16 * k, 0, 'sawtooth', d));
  }
  planeRoar(k = 1, pan = 0) { // a big four-engine turboprop in trouble
    if (!this.ready) return; if (this._play('planeRoar', { gain: k, pan })) return; k = clamp(k, 0, 1.5);
    this._noise(this.pink, 0.7, 'lowpass', 360 + 320 * k, 0.8, 0.55 * k, pan); this._tone(74 + this.rng() * 8, 62, 0.7, 0.17 * k, pan, 'sawtooth'); this._tone(112, 96, 0.7, 0.08 * k, pan, 'square');
    this._noise(this.white, 0.5, 'bandpass', 900 + 500 * k, 0.9, 0.09 * k, pan);
  }
  sputter(pan = 0) { if (!this.ready) return; if (this._play('sputter', { pan })) return; this._tone(190, 60, 0.35, 0.22, pan, 'sawtooth'); this._noise(this.pink, 0.4, 'lowpass', 520, 0.8, 0.45, pan); this._tone(300, 120, 0.2, 0.08, pan, 'square', 0.18); }
  scrape(k = 1, pan = 0) { if (!this.ready) return; if (this._play('scrape', { gain: clamp(k, 0.1, 1.5), pan })) return; k = clamp(k, 0.1, 1.5); this._noise(this.white, 0.5, 'bandpass', 700 + this.rng() * 1100, 1.3, 0.3 * k, pan, 300); this._noise(this.pink, 0.55, 'lowpass', 240, 0.8, 0.55 * k, pan); }
  alarm() { if (!this.ready) return; if (this._play('alarm')) return; for (let i = 0; i < 6; i++) this._tone(i % 2 ? 740 : 980, i % 2 ? 740 : 980, 0.18, 0.07, 0, 'square', i * 0.34); }
  shriek(pan = 0, k = 1) { // a ghost's scream: two detuned rising/falling saws with a screaming noise band
    if (!this.ready) return; if (this._play('shriek', { gain: k, pan })) return;
    this._tone(620, 1500, 0.7, 0.15 * k, pan, 'sawtooth'); this._tone(655, 1180, 0.8, 0.12 * k, pan, 'sawtooth', 0.03); this._tone(1310, 760, 0.9, 0.06 * k, pan, 'square', 0.1);
    this._noise(this.white, 0.9, 'bandpass', 2600, 2.2, 0.28 * k, pan, 1300); this._noise(this.pink, 1.0, 'lowpass', 220, 0.8, 0.35 * k, pan);
  }
  whisper(pan = 0, k = 1) { // breathy, formant-like hiss that wavers
    if (!this.ready) return; if (this._play('whisper', { gain: k, pan })) return;
    this._noise(this.white, 1.5, 'bandpass', 1900, 3.2, 0.09 * k, pan, 2500); this._noise(this.white, 1.1, 'bandpass', 3100, 4, 0.06 * k, pan, 2200, 0.35); this._noise(this.pink, 1.4, 'bandpass', 700, 2, 0.05 * k, pan, 500, 0.15);
  }
  heartbeat(k = 1) { if (!this.ready) return; if (this._play('heartbeat', { gain: k })) return; this._tone(64, 38, 0.28, 0.32 * k, 0, 'sine'); this._tone(58, 34, 0.3, 0.24 * k, 0, 'sine', 0.2); }
  snap(pan = 0, k = 1) { if (!this.ready) return; if (this._play('snap', { gain: k, pan })) return; this._noise(this.white, 0.05, 'bandpass', 2800, 1.3, 0.3 * k, pan); this._noise(this.white, 0.04, 'bandpass', 1500, 1.4, 0.2 * k, pan, 0, 0.05); }
  foot(pan = 0, k = 1) { if (!this.ready) return; if (this._play('foot', { gain: k, pan })) return; this._noise(this.pink, 0.14, 'lowpass', 300, 0.9, 0.24 * k, pan, 150); this._noise(this.white, 0.06, 'bandpass', 900, 1.2, 0.07 * k, pan); }
  breath(pan = 0, k = 1) { if (!this.ready) return; if (this._play('breath', { gain: k, pan })) return; this._noise(this.pink, 1.1, 'bandpass', 520, 1.1, 0.16 * k, pan, 880); this._noise(this.pink, 1.2, 'bandpass', 700, 1.1, 0.13 * k, pan, 380, 1.15); }
  /** Slow unsettling drone that swells with the dread level (0..1). Call every frame. */
  /** tension: 0..1, a low drone under everything while predators are closing in (Medium and Horror modes) */
  tension(level) { this._tension = level; }
  horror(level) {
    if (!this.ready) return; level = Math.max(level, this._tension || 0);
    const HF = this._fileLoop('horror');   // your own drone loop
    if (HF) { const tt = this.ctx.currentTime; HF.g.gain.setTargetAtTime(level * level * HF.vol, tt, 0.9); if (this._hr) this._hr.g.gain.setTargetAtTime(0, tt, 0.9); return; }
    if (!this._hr) {
      const c = this.ctx, g = c.createGain(); g.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.connect(g); g.connect(this.bus);
      const mk = (hz, type) => { const o = c.createOscillator(); o.type = type; o.frequency.value = hz; const og = c.createGain(); og.gain.value = 0.5; o.connect(og); og.connect(f); o.start(); return o; };
      const o1 = mk(46, 'sine'), o2 = mk(48.3, 'triangle'), o3 = mk(92.6, 'sine'); const lfo = c.createOscillator(); lfo.frequency.value = 0.09; const lg = c.createGain(); lg.gain.value = 3; lfo.connect(lg); lg.connect(o2.frequency); lfo.start();
      this._hr = { g, f, o1, o2, o3 };
    }
    const t = this.ctx.currentTime; this._hr.g.gain.setTargetAtTime(0.16 * level * level, t, 0.9); this._hr.f.frequency.setTargetAtTime(260 + 520 * level, t, 0.9);
  }
  engineStart(kind) { if (!this.ready) return; if (this._play('engineStart_' + (kind === 'bike' || kind === 'truck' ? kind : 'car'))) return; const t = kind === 'truck'; this._noise(this.pink, t ? 1.3 : 0.9, 'lowpass', t ? 220 : 300, 0.6, t ? 0.3 : 0.2); this._tone(kind === 'bike' ? 70 : t ? 28 : 40, kind === 'bike' ? 120 : t ? 62 : 70, t ? 1.0 : 0.7, t ? 0.14 : 0.1, 0, 'sawtooth'); }

  // ---------------------------------------------------------------- continuous update
  // st: {px,pz,py,yaw,night,day,rain,wind,forest,fireDist,under,speed,indoors,inWater,veh}
  update(dt, st) {
    if (!this.ready || this.ctx.state !== 'running') return;
    this.t += dt;
    const c = this.ctx, now = c.currentTime, set = (p, v, tc = 0.4) => { if (Number.isFinite(v)) p.setTargetAtTime(v, now, tc); };      // a bad frame upstream must not throw here
    // lv(key, level 0..1, fade, rev 0..1): drives YOUR loop file for `key` (rev = pitch position for engines); returns true when a file is
    // in use, in which case the matching built-in layers are held silent
    const lv = (key, level, tc = 0.4, rev) => { const F = this._fileLoop(key); if (!F) return false; set(F.g.gain, level * F.vol, tc); if (rev !== undefined) set(F.s.playbackRate, F.rate * (F.lo + (F.hi - F.lo) * rev), 0.1); return true; };
    const { px, pz, py, yaw = 0, night, day, rain, wind, forest, fireDist, under, speed, indoors, veh } = st;
    set(this.lp.frequency, under ? 650 : (indoors ? 2600 : 20000), 0.15);
    const mute = under ? 0.5 : 1;
    // wind: quiet bed that opens up on high ground and at speed
    const wv = AMBIENT * clamp(0.03 + wind * 0.13 + clamp((py - 40) / 140, 0, 1) * 0.08 + speed * 0.0035 + rain * 0.05, 0, 0.3) * (indoors ? 0.3 : 1) * mute;
    if (lv('wind', wv / 0.3, 0.9)) { set(this.wind.gn.gain, 0, 0.3); set(this.wind2.gn.gain, 0, 0.3); }
    else { set(this.wind.gn.gain, wv, 0.9); set(this.wind2.gn.gain, wv * 0.3 * (0.6 + 0.4 * Math.sin(this.t * 0.21)), 1.2); }
    set(this.wind.fl.frequency, 380 + 160 * (0.5 + 0.5 * Math.sin(this.t * 0.17 + 1.0)) + wind * 160, 1.0);
    // lake / sea: find the nearest water around the player, pan toward it, keep the level steady
    if (this.t - this.lastWater > 0.4) {
      this.lastWater = this.t; let amt = 0, pxs = 0, wsum = 0; const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      for (const r of [4, 9, 17, 30, 50, 80]) for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU + r * 0.7, dx = Math.cos(a), dz = Math.sin(a);
        if (waterSurface(px + dx * r, pz + dz * r) > -1e8) { const w = Math.pow(Math.max(0, 1 - r / 95), 2) * (r < 12 ? 1.4 : 1); amt += w; pxs += w * (dx * rx + dz * rz); wsum += w; }
      }
      this.wetAmt = clamp(amt / 3.2, 0, 1); this.wetPan = wsum > 0 ? clamp(pxs / wsum * 0.8, -0.8, 0.8) : 0;
    }
    const lake = Math.pow(this.wetAmt, 0.85), wg = AMBIENT * (lake * 0.12 + (st.inWater ? 0.05 : 0)) * (indoors ? 0.4 : 1) * mute;
    if (lv('lake', wg / 0.17, 1.1)) { set(this.water.gn.gain, 0, 0.5); set(this.waterBody.gn.gain, 0, 0.5); set(this.waterHi.gn.gain, 0, 0.5); }
    else { set(this.water.gn.gain, wg, 1.1); set(this.waterBody.gn.gain, wg * 0.55, 1.1); set(this.waterHi.gn.gain, wg * 0.045, 1.1); }
    if (this.waterPan) set(this.waterPan.pan, this.wetPan, 0.8);
    // rain
    const rg = clamp((rain - 0.25) / 0.75, 0, 1);
    if (lv('rain', rg * (indoors ? 0.6 : 1) * mute, 1.0)) { set(this.rain.gn.gain, 0, 0.5); set(this.rainLo.gn.gain, 0, 0.5); }
    else { set(this.rain.gn.gain, rg * 0.06 * (indoors ? 0.45 : 1) * mute, 1.0); set(this.rainLo.gn.gain, rg * 0.16 * (indoors ? 0.6 : 1) * mute, 1.0); }
    // campfire
    const fg = clamp(1 - fireDist / 30, 0, 1);
    if (lv('fire', fg * fg * mute, 0.6)) set(this.fireLo.gn.gain, 0, 0.3); else set(this.fireLo.gn.gain, fg * fg * 0.22 * mute, 0.6);
    if (fg > 0.02 && this.t > this.next.crack) { this.crackle(fg * fg * 2.2); this.next.crack = this.t + 0.05 + this.rng() * 0.3 / (0.4 + fg); }
    // crickets
    const cg = AMBIENT * clamp(night * (1 - rain) * 0.5 * (1 - clamp(py / 120, 0, 0.7)), 0, 1);
    if (lv('crickets', cg * mute * (indoors ? 0.4 : 1), 1.5)) this.crick.forEach((g) => set(g.gain, 0, 0.5));
    else this.crick.forEach((g, i) => set(g.gain, (BUILTIN_CRICKETS ? cg * 0.008 : 0) * (i === 0 ? 1 : 0.7) * mute * (indoors ? 0.4 : 1), 1.5));
    // ambient music pad (or your own track)
    {
      const M = this.music;
      if (this.t > M.next) { M.chord = (M.chord + 1) % CHORDS.length; M.voices.forEach((o, i) => set(o.frequency, CHORDS[M.chord][i], 2.6)); M.next = this.t + 18 + this.rng() * 6; }
      set(M.f.frequency, 760 + 260 * Math.sin(this.t * 0.11), 0.5);
      if (lv('music', MUSIC * (1 - HOLD) * (1 - 0.75 * clamp(st.threat || 0, 0, 1)) * (indoors ? 0.8 : 1) * mute, 1.8)) set(M.g.gain, 0, 0.5); else set(M.g.gain, BUILTIN_PAD ? AMBIENT * 0.075 * (indoors ? 0.7 : 1) * mute : 0, 2.5);
    }
    // birds / owls / thunder
    if (!under) {
      if (AMBIENT && this.t > this.next.bird) {
        const act = day * (1 - rain * 0.9) * (0.35 + forest * 0.8) * (1 - 0.75 * (st.dim || 0));
        if (this.rng() < act * 0.8) this.bird((this.rng() - 0.5) * 1.6);
        this.next.bird = this.t + 2.5 + this.rng() * (10 / Math.max(0.2, act));
      }
      if (AMBIENT && this.t > this.next.owl) { if (night > 0.6 && rain < 0.4 && forest > 0.2) this.owl((this.rng() - 0.5) * 1.4); this.next.owl = this.t + 14 + this.rng() * 24; }
      if (rain > 0.8 && this.t > this.next.thunder) { this.thunder(); this.next.thunder = this.t + 16 + this.rng() * 30; } else if (rain < 0.5 && this.t > this.next.thunder) this.next.thunder = this.t + 10;
    }
    // volcano rumble + lava crackle; the dinosaur dimension has its own low drone and thin, humid air
    {
      const vn = clamp(st.volc || 0, 0, 1), vl = vn * vn;
      if (lv('volcano', vl * (indoors ? 0.5 : 1) * mute, 0.8)) { set(this.volcLo.gn.gain, 0, 0.4); set(this.volcMid.gn.gain, 0, 0.4); }
      else { set(this.volcLo.gn.gain, vl * 0.5 * (indoors ? 0.5 : 1) * mute, 0.8); set(this.volcMid.gn.gain, vl * 0.12 * (0.6 + 0.4 * Math.sin(this.t * 0.9)), 0.8); }
      if (lv('lava', clamp((st.lava || 0), 0, 1) * mute, 0.5)) set(this.lavaHi.gn.gain, 0, 0.3); else set(this.lavaHi.gn.gain, clamp((st.lava || 0), 0, 1) * 0.06 * mute, 0.5);
      const dm = st.dim || 0;
      if (lv('dimension', AMBIENT * dm * mute, 1.5)) { set(this.dimDrone.gn.gain, 0, 0.5); set(this.dimAir.gn.gain, 0, 0.5); }
      else { set(this.dimDrone.gn.gain, AMBIENT * dm * 0.1 * mute, 1.5); set(this.dimAir.gn.gain, AMBIENT * dm * 0.03 * (0.7 + 0.3 * Math.sin(this.t * 0.31)) * mute, 1.5); }
    }
    // helicopter rotor
    {
      const h = this.heli, hs = st.heli;
      if (hs) {
        const rp = clamp(hs.rpm, 0, 1), th = clamp(hs.thr, 0, 1.2);
        set(h.lfo.frequency, 5 + 8 * rp, 0.08); set(h.chop.gn.gain, 0.5 + 0.35 * th, 0.1); set(h.slap.gn.gain, 0.05 + 0.2 * th, 0.1); set(h.chop.fl.frequency, 300 + 320 * rp + 160 * th, 0.1);
        const hf = lv('helicopter', rp * (0.34 + 0.12 * th) / 0.46 * (indoors ? 0.6 : 1) * mute, 0.15, rp);   // your rotor loop (pitch follows rotor speed)
        set(h.out.gain, hf ? 0 : rp * (0.34 + 0.12 * th) * (indoors ? 0.6 : 1) * mute, 0.15);
        set(h.whine.frequency, 260 + 520 * rp, 0.1); set(h.wg.gain, hf ? 0 : rp * 0.012 * mute, 0.15); set(h.drone.gn.gain, hf ? 0 : rp * 0.2 * mute, 0.2);
      } else { lv('helicopter', 0, 0.3); set(h.out.gain, 0, 0.3); set(h.wg.gain, 0, 0.3); set(h.drone.gn.gain, 0, 0.3); }
    }
    // vehicle engine + tyres
    const e = this.eng;
    const ek = veh ? (veh.kind === 'bike' ? 'engine_bike' : veh.kind === 'truck' ? 'engine_truck' : 'engine_car') : '';
    for (const k of ['engine_car', 'engine_bike', 'engine_truck']) if (k !== ek) lv(k, 0, 0.12);   // engine loops of vehicles you are not driving stay silent
    if (veh) {
      const j = veh.kind === 'bike', tk = veh.kind === 'truck', rpm = clamp(veh.rpm, 0, 1), th = clamp(veh.throttle, 0, 1);
      const f = j ? 62 + 200 * rpm : tk ? 24 + 62 * rpm : 34 + 78 * rpm;       // the truck is a deep, lumpy V8 rumble
      e.a.frequency.setTargetAtTime(f, now, 0.05); e.b.frequency.setTargetAtTime(f * (j ? 0.5 : 0.5) * (tk ? 1.012 : 1.004), now, 0.05);
      set(e.f.frequency, (j ? 420 : tk ? 190 : 260) + (j ? 1500 : tk ? 700 : 900) * rpm + 450 * th, 0.06);
      const eg = (j ? 0.065 : tk ? 0.085 : 0.07) * (0.5 + 0.7 * th + 0.4 * rpm) * (indoors ? 0.5 : 1) * mute;
      set(e.g.gain, lv(ek, eg / 0.1, 0.1, rpm) ? 0 : eg, 0.1);   // your engine loop (pitch follows rpm) or the built-in engine
      const grip = clamp(veh.slip, 0, 1), sp = clamp(veh.speed / 25, 0, 1);
      const tg = veh.ground ? (grip * 0.16 + sp * 0.025) * mute : 0, rm = veh.ground ? (0.04 + sp * 0.09) * mute : 0.01;
      set(e.tire.gn.gain, lv('tyre', tg / 0.185, 0.1) ? 0 : tg, 0.1); set(e.tire.fl.frequency, 900 + 1400 * grip, 0.2);
      set(e.rumble.gn.gain, lv('rumble', rm / 0.13, 0.2) ? 0 : rm, 0.2);
    } else { set(e.g.gain, 0, 0.12); set(e.tire.gn.gain, 0, 0.1); set(e.rumble.gn.gain, 0, 0.15); lv('tyre', 0, 0.1); lv('rumble', 0, 0.15); }
  }
}