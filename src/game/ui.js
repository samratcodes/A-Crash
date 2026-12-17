// HUD: compass, clock, minimap, big map, place names, toasts, pause-menu wiring.
import { world, groundH, waterSurface, inLakeBasin, HALF, CELL, W, S, MAIN, DINO } from './world.js';
import { clamp, smoothstep } from './noise.js';
import { Settings } from './settings.js';
import { voKey, voList, VOICED } from './vo.js';

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;

// --------------------------------------------------------------- hillshaded map image
// Relief map: water with a pale shoreline, contour lines every 16 m (heavier every 80 m), strong hillshade, clear forest / meadow / sand / rock / snow colours.
export function buildMapImage() {
  const cv = document.createElement('canvas'); cv.width = cv.height = W;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(W, W), d = img.data, h = world.heights, c = world.ctrl;
  const lakes = world.lakes, wm = new Uint8Array(W * W), wl = new Float32Array(W * W);
  for (let j = 0; j < W; j++) {
    const z = j * CELL - HALF;
    for (let i = 0; i < W; i++) {
      const x = i * CELL - HALF, k = j * W + i, y = h[k];
      let water = y < 0, lv = 0;
      for (const lk of lakes) { if (y < lk.L && Math.hypot(x - lk.x, z - lk.z) < lk.R * 1.7 && inLakeBasin(lk, x, z)) { water = true; lv = lk.L; } }
      wm[k] = water ? 1 : 0; wl[k] = lv;
    }
  }
  const CL = 16;
  for (let j = 0; j < W; j++) {
    const z = j * CELL - HALF;
    for (let i = 0; i < W; i++) {
      const x = i * CELL - HALF, k = j * W + i, y = h[k];
      const il = Math.max(i - 1, 0), ir = Math.min(i + 1, W - 1), ju = Math.min(j + 1, W - 1), jd = Math.max(j - 1, 0);
      const hl = h[j * W + il], hr = h[j * W + ir], hu = h[ju * W + i], hd = h[jd * W + i];
      const nx = (hl - hr) / (2 * CELL), nz = (hd - hu) / (2 * CELL);
      const slope = Math.hypot(nx, nz);
      const lx = -0.5, ly = 0.75, lz = -0.45, ln = Math.hypot(lx, ly, lz);   // light from the north-west
      const nl = Math.hypot(nx, 1, nz);
      let sh = (nx * lx + ly + nz * lz) / (nl * ln); sh = clamp(0.58 + (sh - 0.72) * 2.4, 0.32, 1.25);
      let r, g, b;
      const water = wm[k] === 1;
      const nearWater = wm[j * W + il] + wm[j * W + ir] + wm[ju * W + i] + wm[jd * W + i];
      if (water) {
        const dep = clamp(((wl[k] || 0) - y) / 7, 0, 1);
        r = 74 - 54 * dep; g = 150 - 82 * dep; b = 190 - 58 * dep; sh = 1;
        if (nearWater < 4) { r += (214 - r) * 0.62; g += (238 - g) * 0.62; b += (240 - b) * 0.62; }          // pale shoreline
      } else {
        const F = c[k * 4] / 255, P = c[k * 4 + 2] / 255;
        r = 218; g = 202; b = 152;                                           // sand
        const m = smoothstep(1.2, 3.2, y);
        r += (150 - r) * m; g += (176 - g) * m; b += (92 - b) * m;           // meadow
        r += (60 - r) * F; g += (116 - g) * F; b += (64 - b) * F;            // forest
        const rock = smoothstep(0.55, 1.0, slope) * 0.8 + smoothstep(105, 140, y) * 0.7;
        const rr = clamp(rock, 0, 1); r += (136 - r) * rr; g += (128 - g) * rr; b += (118 - b) * rr;
        const snow = smoothstep(135, 160, y) * (1 - smoothstep(0.7, 1.1, slope) * 0.7);
        r += (244 - r) * snow; g += (246 - g) * snow; b += (250 - b) * snow;
        r += (176 - r) * P * 0.6; g += (146 - g) * P * 0.6; b += (100 - b) * P * 0.6;
        if (nearWater < 4) { r += (238 - r) * 0.38; g += (228 - g) * 0.38; b += (192 - b) * 0.38; }          // wet-sand rim along every coast
        else if (y > 3 && (wm[j * W + ir] + wm[ju * W + i]) === 0) {
          const a = Math.floor(y / CL), a1 = Math.floor(h[j * W + ir] / CL), a2 = Math.floor(h[ju * W + i] / CL);
          if (a !== a1 || a !== a2) { const idx = (Math.max(a, a1, a2) % 5 === 0); const dk = idx ? 0.66 : 0.84; sh *= dk; }
        }
      }
      if (!water) for (const v of world.volcanoes) {
        const vd = Math.hypot(x - v.x, z - v.z); if (vd > v.Rb) continue;
        const ash = smoothstep(v.Rb, v.Rb * 0.45, vd) * 0.85; r += (58 - r) * ash; g += (52 - g) * ash; b += (50 - b) * ash;
        if (vd < v.Rl * 1.3) { const lv = smoothstep(v.Rl * 1.3, v.Rl * 0.6, vd); r += (255 - r) * lv; g += (110 - g) * lv; b += (30 - b) * lv; sh = 1; }
      }
      const o = k * 4; d[o] = clamp(r * sh, 0, 255); d[o + 1] = clamp(g * sh, 0, 255); d[o + 2] = clamp(b * sh, 0, 255); d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // roads
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const [col, lw] of [['rgba(40,28,16,0.75)', 3.4], ['rgba(226,200,150,0.95)', 1.7]]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
    for (const r of world.roads || []) r.forEach(([x, z], i) => { const px = (x + world.HALF) / world.CELL, pz = (z + world.HALF) / world.CELL; if (i) ctx.lineTo(px, pz); else ctx.moveTo(px, pz); });
    ctx.stroke();
  }
  return cv;
}

// --------------------------------------------------------------- map icons: a coloured badge with a small white pictogram
const hexLuma = (h) => { const n = parseInt(h.slice(1), 16); return 0.3 * (n >> 16 & 255) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255); };
const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); };
const GLYPH = {
  house: (c) => poly(c, [[-6, 0.5], [0, -5.5], [6, 0.5], [4.2, 0.5], [4.2, 5.5], [-4.2, 5.5], [-4.2, 0.5]]),
  tent: (c) => poly(c, [[0, -6], [6.5, 5.5], [-6.5, 5.5]]),
  flame: (c) => { c.beginPath(); c.moveTo(0, -6.5); c.bezierCurveTo(3, -2, 5.5, 0, 3.8, 4); c.bezierCurveTo(2.5, 6.2, -2.5, 6.2, -3.8, 4); c.bezierCurveTo(-5.5, 0, -1, -2, 0, -6.5); c.fill(); },
  tower: (c) => { poly(c, [[-2.6, 6], [-1.7, -2.6], [1.7, -2.6], [2.6, 6]]); c.fillRect(-2.6, -5.8, 5.2, 2.6); },
  stones: (c) => { c.fillRect(-6, -1, 3, 7); c.fillRect(-1.5, -5, 3, 11); c.fillRect(3, 0, 3, 6); },
  volc: (c) => { poly(c, [[-7, 6], [-2, -4.5], [2, -4.5], [7, 6]]); c.save(); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-2, -4.5, 4, 2); c.restore(); },
  columns: (c) => { poly(c, [[-6.5, -1.5], [0, -6], [6.5, -1.5]]); c.fillRect(-5, -0.5, 2.3, 6.2); c.fillRect(-1.2, -0.5, 2.4, 6.2); c.fillRect(2.7, -0.5, 2.3, 6.2); },
  cave: (c) => { c.beginPath(); c.arc(0, 1, 6, Math.PI, 0); c.lineTo(6, 6); c.lineTo(-6, 6); c.closePath(); c.fill(); c.save(); c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(0, 2.5, 3, Math.PI, 0); c.lineTo(3, 6); c.lineTo(-3, 6); c.closePath(); c.fill(); c.restore(); },
  ring: (c) => { c.beginPath(); c.arc(0, 0, 5.2, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 1.8, 0, TAU); c.fill(); },
  plane: (c) => poly(c, [[0, -7], [1.4, -2], [7, 1.8], [7, 3.4], [1.4, 1.8], [1.1, 5], [3.2, 6.4], [3.2, 7.4], [0, 6.6], [-3.2, 7.4], [-3.2, 6.4], [-1.1, 5], [-1.4, 1.8], [-7, 3.4], [-7, 1.8], [-1.4, -2]]),
  flask: (c) => poly(c, [[-2, -6.5], [2, -6.5], [2, -1.2], [6.2, 5.8], [-6.2, 5.8], [-2, -1.2]]),
  heli: (c) => { c.beginPath(); c.ellipse(-0.5, 1.5, 4.6, 3.2, 0, 0, TAU); c.fill(); c.fillRect(3.5, 0.6, 5, 1.4); c.beginPath(); c.moveTo(-7, -3.8); c.lineTo(7, -3.8); c.stroke(); c.beginPath(); c.moveTo(-0.5, -3.8); c.lineTo(-0.5, -1.6); c.stroke(); },
  bone: (c) => { c.beginPath(); c.moveTo(-5, -5); c.lineTo(5, 5); c.moveTo(5, -5); c.lineTo(-5, 5); c.stroke(); [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]].forEach((p) => { c.beginPath(); c.arc(p[0], p[1], 1.6, 0, TAU); c.fill(); }); },
  star: (c) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.8 : 6.6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); },
  well: (c) => { c.beginPath(); c.arc(0, 0, 5.4, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 2.4, 0, TAU); c.fill(); },
  obelisk: (c) => poly(c, [[0, -7], [2.8, -4], [2.3, 6], [-2.3, 6], [-2.8, -4]]),
  totem: (c) => { c.fillRect(-2.8, -6.5, 5.6, 3.4); c.fillRect(-2.8, -2.2, 5.6, 3.4); c.fillRect(-2.8, 2.1, 5.6, 3.4); },
  ribs: (c) => { for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(0, 6, 2.6 + k * 2.3, Math.PI, 0); c.stroke(); } },
  tarpit: (c) => { c.beginPath(); c.ellipse(0, 1.5, 6.5, 4, 0, 0, TAU); c.fill(); c.save(); c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(-1.5, 1, 1.2, 0, TAU); c.arc(2, 2.2, 0.9, 0, TAU); c.fill(); c.restore(); },
  pier: (c) => { c.fillRect(-1.2, -6, 2.4, 11); c.fillRect(-5, 2, 10, 2.2); c.fillRect(-5, -2, 10, 2.2); },
  boat: (c) => { poly(c, [[-6.5, 1], [6.5, 1], [4, 6], [-4, 6]]); c.beginPath(); c.moveTo(0, 1); c.lineTo(0, -6); c.stroke(); poly(c, [[0.8, -5.5], [5, -0.5], [0.8, -0.5]]); },
  ramp: (c) => poly(c, [[-6.5, 5.5], [6.5, 5.5], [6.5, -3.5]]),
  car: (c) => { c.fillRect(-6.5, -0.5, 13, 4.6); c.fillRect(-3.6, -3.8, 7.2, 3.6); c.save(); c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(-3.6, 4.4, 1.7, 0, TAU); c.arc(3.6, 4.4, 1.7, 0, TAU); c.fill(); c.restore(); },
  bike: (c) => { c.beginPath(); c.arc(-4, 3, 2.8, 0, TAU); c.arc(4, 3, 2.8, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(-4, 3); c.lineTo(-1, -2.5); c.lineTo(3, -2.5); c.lineTo(4, 3); c.stroke(); },
  egg: (c) => { c.beginPath(); c.ellipse(0, 0.6, 3.8, 5.2, 0, 0, TAU); c.fill(); },
  waves: (c) => { for (let k = -1; k <= 1; k++) { c.beginPath(); for (let x = -6; x <= 6; x += 1.5) c.lineTo(x, k * 3.6 + Math.sin(x * 0.9) * 1.3); c.stroke(); } },
  grave: (c) => { c.fillRect(-1.3, -6.5, 2.6, 13); c.fillRect(-4.3, -3, 8.6, 2.6); },
  radio: (c) => { c.beginPath(); c.moveTo(0, 6); c.lineTo(0, -2); c.stroke(); c.beginPath(); c.arc(0, -2.5, 3, -2.4, -0.74); c.stroke(); c.beginPath(); c.arc(0, -2.5, 5.6, -2.4, -0.74); c.stroke(); c.beginPath(); c.arc(0, -2.5, 1.2, 0, TAU); c.fill(); },
  head: (c) => { c.beginPath(); c.arc(0, -2.8, 3.3, 0, TAU); c.fill(); c.fillRect(-4.5, 1.2, 9, 5); },
  dot: (c) => poly(c, [[0, -5.5], [5.5, 0], [0, 5.5], [-5.5, 0]]),
  pin: (c) => poly(c, [[0, -6.5], [6, 0], [0, 6.5], [-6, 0]]),
};
const GLYPH_OF = { cabin: 'house', homestead: 'house', campfire: 'flame', pier: 'pier', lighthouse: 'tower', stones: 'stones', volc: 'volc', temple: 'columns', cave: 'cave', wreck: 'boat', stunt: 'ramp', dportal: 'ring', dport: 'ring', dcamp: 'tent', dnest: 'egg', dbones: 'bone', dbone: 'bone', dlake: 'waves',
  xcamp2: 'tent', xhamlet: 'house', xhut: 'house', xgraves: 'grave', xplane: 'plane', xcolonnade: 'columns', xwell: 'well', xtower: 'tower', xradio: 'radio', xcolossus: 'head', xmine: 'cave', xobelisk: 'obelisk',
  dlab: 'flask', dshrine: 'star', dpod: 'heli', ddig: 'bone', dobelisks: 'obelisk', dtarpit: 'tarpit', dribs: 'ribs', dtotems: 'totem', dpillars: 'columns' };
/** A round badge with a pictogram, always drawn upright at a fixed pixel size. */
function badge(c, key, x, y, r, col, dim) {
  c.save(); c.translate(x, y); if (dim) c.globalAlpha = 0.6;
  c.fillStyle = col; c.strokeStyle = 'rgba(8,12,10,.9)'; c.lineWidth = Math.max(1.6, r * 0.2);
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
  c.save(); c.scale(r / 10.5, r / 10.5); c.fillStyle = c.strokeStyle = hexLuma(col) > 150 ? '#1a1610' : '#ffffff'; c.lineWidth = 1.9; c.lineCap = 'round'; c.lineJoin = 'round';
  (GLYPH[GLYPH_OF[key]] || GLYPH[key] || GLYPH.dot)(c); c.restore(); c.restore();
}
const fmtDist = (d) => d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 5) * 5 + ' m';

const ICON = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  dawn: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 6v3M4.6 9.6l1.8 1.8M19.4 9.6l-1.8 1.8"/>',
};
const LAKE_NAMES = ['Mirror Lake', 'Fern Lake', 'Hollow Lake'];
const WHO = { think: { cls: 'th', n: '' }, nar: { cls: 'nr', n: '' }, sys: { cls: 'sy', n: 'Gateway terminal' }, warn: { cls: 'wn', n: '' }, track: { cls: 'tk', n: 'Tracking' }, tip: { cls: 'tk', n: 'Tip' } };

export class UI {
  constructor(game) {
    this.g = game; this.hud = $('hud'); this.toastEl = $('toast'); this.placeEl = $('place'); this.feedEl = $('feed');
    this.compass = $('compass').firstElementChild.getContext('2d');
    this.mini = $('mini').firstElementChild.getContext('2d');
    this.big = $('bigmap').firstElementChild;
    this.mapImg = buildMapImage();
    this.full = false; this.subEl = $('sub'); this.subSpan = this.subEl.firstElementChild; this.subQ = []; voList(); this.subCur = null; this.subT = 0; this.hold = 0; this.objNew = false; this.cardEl = $('card'); this.barsEl = $('bars'); this.span = 300; this.obj = ''; this.objAge = 0; this.tToast = 0; this.tPlace = 0; this.lastPlace = ''; this.placeCool = 0; this.icon = ''; this.fr = 0; this.tipsT = 0;
    this.pois = [
      { k: 'cabin', n: 'Cabin', c: '#e7a14f', p: world.pois.cabin },
      { k: 'campfire', n: 'Campfire', c: '#ff7a2e', p: world.pois.campfire },
      { k: 'pier', n: 'Pier', c: '#c9b79a', p: world.pois.pier },
      { k: 'lighthouse', n: 'Lighthouse', c: '#e8463a', p: world.pois.lighthouse },
    ];
    if (world.homestead) this.pois.push({ k: 'homestead', n: 'Homestead', c: '#e2b23c', p: world.homestead });
    // explorable sites (temple, cave, ruins): shown on the map once found
    this.sites = ((game.sites && game.sites.items) || []).concat((game.dinoWorld && game.dinoWorld.items) || [], (game.ruins && game.ruins.items) || []);
    const SITECOL = { temple: '#e0b866', cave: '#a89cff', wreck: '#78cfe0', stunt: '#ff6e3f', dportal: '#7dffb0', dcamp: '#e7a14f', dnest: '#ff8a6a', dbones: '#e8e0c8' };
    this.sitePois = this.sites.map((s) => ({ k: s.id, n: s.name, c: SITECOL[s.id] || '#d6d29a', p: { x: s.x, z: s.z }, r: s.r, site: true, dim: s.id[0] === 'd' ? 1 : 0 }));
    this.found = new Set();
    try { (JSON.parse(localStorage.getItem('verdant.sites') || '[]') || []).forEach((k) => this.found.add(k)); } catch (e) { /* storage unavailable */ }
    // markers for the volcanoes and the dinosaur island landmarks
    const dn = world.dino, VCOL = '#ff5a2a';
    this.pois.push(...world.volcanoes.map((v) => ({ k: 'volc', n: v.tag === 'dino' ? 'Ashfall Volcano' : 'Mount Cinder', c: VCOL, p: { x: v.x, z: v.z }, dim: v.tag === 'dino' ? 1 : 0 })));
    if (dn.portal) this.pois.push({ k: 'dport', n: 'Portal Home', c: '#7dffb0', p: dn.portal, dim: 1 }, { k: 'dcamp', n: 'Research Station', c: '#e7a14f', p: dn.camp, dim: 1 }, { k: 'dnest', n: 'Raptor Nests', c: '#ff8a6a', p: dn.nests, dim: 1 }, { k: 'dbone', n: 'Fossil Hill', c: '#e8e0c8', p: dn.bones, dim: 1 }, { k: 'dlake', n: 'Watering Hole', c: '#78cfe0', p: dn.lake, dim: 1 });
    this.dim = 0;
    this.bigOpen = false;
    this._hits = [];
    const canvasPt = (e) => { const r = this.big.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * this.big.width, (e.clientY - r.top) / r.height * this.big.height, r]; };
    this.big.addEventListener('click', (e) => {       // click a goal to track it
      const [x, y] = canvasPt(e); let best = null, bd = 44;
      for (const h of this._hits) { const d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; best = h; } }
      if (best && this.g.story.track) { this.g.story.track(best.key); this.updatePanel(); this.drawBig(); }
    });
    this.big.addEventListener('dblclick', (e) => {    // double-click anywhere to teleport (Open World only)
      if (this.g.mode !== 'open') return;
      const r = this.big.getBoundingClientRect();
      const c = this.dim ? DINO : MAIN, x = ((e.clientX - r.left) / r.width - 0.5) * (c.R * 2 + 240) + c.x, z = ((e.clientY - r.top) / r.height - 0.5) * (c.R * 2 + 240) + c.z;
      if (Math.hypot(x - c.x, z - c.z) < c.R + 60) { if (this.g.vehicles) this.g.vehicles.exit(true); this.g.player.teleport(x, z); this.toggleMap(false); this.toast('Teleported'); this.g.resume && this.g.resume(); }
    });
    $('mapObj').addEventListener('click', (e) => { const li = e.target.closest && e.target.closest('li'); if (li && this.g.story.track) { this.g.story.track(li.dataset.k); this.updatePanel(); this.drawBig(); } });
  }
  // ---- GTA-style subtitles: spoken lines are queued; the current objective sits on the same line whenever nobody is speaking.
  // `who` styles a line: 'think' (inner voice), 'nar' (narrator), 'sys' (terminal), 'warn', 'track', or any speaker name for a recorded voice.
  say(text, ms, who) { if (!text) return; this.subQ.push({ text, who, ms: ms || Math.max(2600, 1400 + text.length * 62) }); this.voFetch(text, who); }
  sayNow(text, ms, who) { this.subQ.length = 0; this.subCur = null; this.voStop(); this.say(text, ms, who); }
  /** a queued line's recording starts loading as soon as it is queued, so it plays on time and whole when its turn comes */
  voFetch(text, who) {
    if (!text || !VOICED(who) || typeof Audio === 'undefined') return null; const id = voKey(text); if (!voList().has(id)) return null;
    const C = this.voCache || (this.voCache = new Map()); if (C.has(id)) return C.get(id);
    try { const a = new Audio(); a.preload = 'auto'; a.src = '/audio/vo/' + id + '.mp3'; C.set(id, a); if (C.size > 12) C.delete(C.keys().next().value); return a; } catch (e) { return null; }
  }
  /** the recorded voice of a line, when there is one (vo.js); the line then stays up until it has been spoken to the end */
  voPlay(line) {
    this.voStop(); if (!line || !line.text || !VOICED(line.who)) return;
    const id = voKey(line.text); if (!voList().has(id)) return;
    const vol = clamp(Number(Settings.get('vol', 0.55)) / 0.55, 0, 1); if (vol <= 0) return;
    try { const a = (this.voCache && this.voCache.get(id)) || this.voFetch(line.text, line.who) || new Audio('/audio/vo/' + id + '.mp3'); if (this.voCache) this.voCache.delete(id);
      a.volume = Math.min(1, vol); a.currentTime = 0; this.voEl = a; a.__bad = false; line.vo = a;
      const fit = () => { if (this.subCur === line && isFinite(a.duration)) this.subT = Math.max(this.subT, a.duration + 0.4); };
      if (a.readyState >= 1) fit(); else a.onloadedmetadata = fit;
      a.onerror = () => { a.__bad = true; };
      const p = a.play(); if (p && p.catch) p.catch(() => { a.__bad = true; }); } catch (e) { /* no audio */ }
  }
  voStop() { if (this.voEl) { try { this.voEl.pause(); } catch (e) { /* ignore */ } this.voEl = null; } }
  /** the pause menu holds the voice where it is, and lets it go on afterwards */
  voHold(on) { const a = this.voEl; if (!a) return; try { if (on) { if (!a.paused && !a.ended) { a.pause(); this.voHeld = a; } } else if (this.voHeld === a) { this.voHeld = null; const p = a.play(); if (p && p.catch) p.catch(() => {}); } } catch (e) { /* ignore */ } }
  tip(text, ms, who) { if (!text) return; this.subQ.unshift({ text, who, ms: ms || 2200 }); }   // jumps the queue without dropping it
  beat(ms) { this.subQ.push({ text: '', ms }); }                                    // a silent pause between lines
  setObjective(t) {
    if (t === this.obj) return;
    const had = !!this.obj; this.obj = t || ''; this.objAge = 0; this.objNew = !!t;
    if (t && had && this.g.audio && this.g.audio.ping) this.g.audio.ping();
  }
  setFull(v) { this.full = !!v; this.hud.classList.toggle('full', this.full); }
  /** Title / milestone card. kind 'chapter' (big, letterboxed) or 'event' (smaller, upper third). */
  card(kicker, title, sub, kind = 'event') {
    const el = this.cardEl, q = (i) => el.children[i];
    q(0).textContent = kicker || ''; q(1).textContent = title || ''; q(2).textContent = sub || '';
    q(0).style.display = kicker ? '' : 'none'; q(2).style.display = sub ? '' : 'none';
    el.className = ''; void el.offsetWidth; el.className = kind;
    const dur = kind === 'chapter' ? 5600 : 3900; clearTimeout(this.tCard); this.tCard = setTimeout(() => { el.className = ''; }, dur);
    this.hold = Math.max(this.hold || 0, kind === 'chapter' ? 2.9 : 0.5);
    if (kind === 'chapter') { this.barsEl.classList.add('on'); clearTimeout(this.tBars); this.tBars = setTimeout(() => this.barsEl.classList.remove('on'), dur - 700); }
  }
  subtitleTick(dt) {
    const el = this.subEl;
    // while a film plays (its own voices, and the subtitles hidden) or the game is paused, spoken lines wait: nothing is talked over or missed
    const hush = !!(this.g.cine || (this.g.getState && this.g.getState() === 'paused'));
    if (hush !== !!this.hushed) { this.hushed = hush; this.voHold(hush); }
    if (!hush) {
      if (this.subCur) { this.subT -= dt; const a = this.subCur.vo, talking = a && a === this.voEl && !a.ended && !a.__bad && this.subT > -12;
        if (this.subT <= 0 && !talking) { this.subCur = null; this.subGap = 0.35; } }
      if (!this.subCur && this.hold > 0) this.hold -= dt;
      else if (!this.subCur && this.subQ.length) { if ((this.subGap = (this.subGap || 0) - dt) <= 0) { this.subCur = this.subQ.shift(); this.subT = this.subCur.ms / 1000; this.voPlay(this.subCur); } }
    }
    let txt = '', cls = '', key = '';
    if (this.subCur) {
      txt = this.subCur.text; const w = this.subCur.who;
      cls = txt ? 'on say ' + (WHO[w] ? WHO[w].cls : w ? 'sp' : '') : '';
      key = (w || '') + '|' + txt;
    } else if (this.obj && !(this.hold > 0)) {
      this.objAge += dt; txt = this.obj; key = '|' + txt;
      cls = 'on obj' + (this.objAge > 12 ? ' dim' : '') + (this.objNew && this.objAge < 3 ? ' new' : '');
    }
    if (key !== this.subShown) {
      this.subShown = key;
      if (txt) { const w = this.subCur && this.subCur.who, label = w ? (WHO[w] ? WHO[w].n : w) : ''; this.subSpan.textContent = ''; if (label) { const b = document.createElement('b'); b.textContent = label; this.subSpan.appendChild(b); } this.subSpan.appendChild(document.createTextNode(txt)); }
    }
    if (cls !== this.subCls) { this.subCls = cls; el.className = cls; }
  }
  toast(msg, ms = 2400, force) {
    if (!msg) return;
    if (!this.full && !force) return;
    this.toastEl.classList.toggle('f', !!force);
    this.toastEl.textContent = msg; this.toastEl.classList.add('show'); clearTimeout(this.tToast);
    this.tToast = setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }
  /** a line in the kill feed on the left of the screen: "You  ✕  Tiger" */
  feed(who, what, kind = 'kill') {
    const el = this.feedEl; if (!el) return;
    const d = document.createElement('div'); d.className = 'f-' + kind;
    const a = document.createElement('b'), i = document.createElement('i'), b = document.createElement('span'); a.textContent = who; b.textContent = what; d.append(a, i, b); el.appendChild(d);
    while (el.children.length > 4) el.firstChild.remove();
    setTimeout(() => d.classList.add('out'), 5200); setTimeout(() => d.remove(), 5900);
  }
  showPlace(name) {
    if (!this.full) return;
    this.placeEl.textContent = name; this.placeEl.classList.add('show'); clearTimeout(this.tPlace);
    this.tPlace = setTimeout(() => this.placeEl.classList.remove('show'), 4200);
  }
  toggleMap(on) {
    this.bigOpen = on === undefined ? !this.bigOpen : on;
    $('bigmap').classList.toggle('hidden', !this.bigOpen);
    if (this.bigOpen) { this.updatePanel(); this.drawBig(); }
  }
  placeName(p) {
    const x = p.x, z = p.z, pi = world.pois, hh = groundH(x, z);
    if (this.dim === 1) {
      for (const s of this.sites) if (s.id[0] === 'd' && Math.hypot(x - s.x, z - s.z) < s.r * 1.05) return s.name;
      const v = world.dino.volcano; if (Math.hypot(x - v.x, z - v.z) < v.Rb * 0.9) return 'Ashfall Volcano';
      const l = world.dino.lake; if (Math.hypot(x - l.x, z - l.z) < l.R * 1.5 && hh < l.L + 0.6) return 'Watering Hole';
      if (hh < 0.4) return 'Primeval Sea'; if (hh < 2.4) return 'Black Sand Beach'; if (hh > 60) return 'Fossil Ridge';
      const i2 = clamp(Math.round((x + HALF) / CELL), 0, W - 1), j2 = clamp(Math.round((z + HALF) / CELL), 0, W - 1);
      return world.ctrl[(j2 * W + i2) * 4] > 130 ? 'Fern Jungle' : 'Cycad Plains';
    }
    for (const s of this.sites) if (s.id[0] !== 'd' && Math.hypot(x - s.x, z - s.z) < s.r * 1.05) return s.name;
    { const v = world.volcanoes[0]; if (Math.hypot(x - v.x, z - v.z) < v.Rb * 0.9) return 'Mount Cinder'; }
    if (Math.hypot(x - pi.cabin.x, z - pi.cabin.z) < 30) return 'Hearthwood Cabin';
    if (Math.hypot(x - pi.lighthouse.x, z - pi.lighthouse.z) < 50) return 'Ember Point Lighthouse';
    for (let i = 0; i < world.lakes.length; i++) { const l = world.lakes[i]; if (Math.hypot(x - l.x, z - l.z) < l.R * 1.5 && hh < l.L + 0.6) return LAKE_NAMES[i % 3]; }
    if (hh < 0.4) return Math.hypot(x - MAIN.x, z - MAIN.z) > MAIN.R + 40 ? 'Open Sea' : 'Shoreline';
    if (hh < 2.4) return 'Sandy Shore';
    if (hh > 150) return 'Summit Ridge';
    if (hh > 100) return 'The Highlands';
    const i = clamp(Math.round((x + HALF) / CELL), 0, W - 1), j = clamp(Math.round((z + HALF) / CELL), 0, W - 1);
    return world.ctrl[(j * W + i) * 4] > 130 ? 'Verdant Woods' : 'Open Meadow';
  }

  // ---------------------------------------------------------------- per-frame
  update(dt, st) {
    const { player, sky } = this.g;
    this.fr++;
    // clock
    const hrs = sky.hours, hh = Math.floor(hrs), mm = Math.floor((hrs - hh) * 60);
    if (this.fr % 6 === 0) {
      $('clockT').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      const e = sky.state.e || 0, w = sky.weather;
      $('clockW').textContent = w > 0.7 ? 'Rain' : w > 0.3 ? 'Overcast' : (e < -0.05 ? 'Clear night' : e < 0.2 ? (hrs < 12 ? 'Sunrise' : 'Sunset') : 'Clear');
      const ic = e < -0.04 ? 'moon' : e < 0.2 ? 'dawn' : 'sun';
      if (ic !== this.icon) { this.icon = ic; $('clockIcon').innerHTML = ICON[ic]; }
    }
    // place names
    this.placeCool -= dt;
    if (this.fr % 20 === 0 && this.placeCool <= 0) {
      const n = this.placeName(player.pos);
      if (n !== this.lastPlace) { this.lastPlace = n; this.showPlace(n); this.placeCool = 6; }
    }
    if (this.fr % 10 === 0 && !this.g.dead) this.checkSites(player.pos);
    this.tipsT += dt; if (this.tipsT > 28) $('tips').style.opacity = 0;
    this.subtitleTick(dt); if (this.full) this.drawCompass(); this.drawMini(); if (this.bigOpen && this.fr % 4 === 0) this.drawBig();
    $('uw').style.opacity = player.underwater ? 1 : 0;
  }
  checkSites(p) {
    for (const s of this.sitePois) {
      if (this.found.has(s.k) || (s.dim || 0) !== this.dim) continue;
      if (Math.hypot(p.x - s.p.x, p.z - s.p.z) < s.r) {
        this.found.add(s.k); try { localStorage.setItem('verdant.sites', JSON.stringify([...this.found])); } catch (e) { /* ignore */ }
        if (this.full) this.toast('Discovered: ' + s.n + '  ·  ' + this.found.size + ' of ' + this.sitePois.length + ' sites', 4200); this.showPlace(s.n); this.placeCool = 8; this.lastPlace = s.n;
        this.full && this.g.audio && this.g.audio.chime();
      }
    }
  }
  markers(big) {
    const out = this.pois.filter((m) => (m.dim || 0) === this.dim && !(big === false && m.k === 'dlake'));
    for (const s of this.sitePois) {
      if ((s.dim || 0) !== this.dim) continue;
      if (this.found.has(s.k)) out.push(s);
      else if (big && s.k !== 'cave') out.push({ ...s, n: '?', c: '#8a8f94', unk: true });
    }
    const qs = this.g.story && this.g.story.targets(); if (qs) { const tr = this.g.story.tracked && this.g.story.tracked(); for (const q of qs) out.push({ k: 'quest', n: q.label, c: q.side ? '#7fd8ff' : '#ffd24a', p: { x: q.x, z: q.z }, quest: true, side: !!q.side, key: q.key, main: !!q.main, tracked: !!tr && tr.key === q.key }); }
    const V = this.g.vehicles;
    if (V) for (const v of V.list) if (!v.occupied && (v.p.x > 0 ? 1 : 0) === this.dim) out.push({ k: 'veh', vk: v.kind, n: v.name, c: v.kind === 'jeep' ? '#ff5a3c' : v.kind === 'truck' ? '#3da5ff' : '#ffb02e', p: v.p, veh: true });
    return out;
  }
  drawCompass() {
    const c = this.compass, w = 1040, h = 68, yaw = this.g.player.yaw;
    c.clearRect(0, 0, w, h); c.shadowColor = 'rgba(0,0,0,.85)'; c.shadowBlur = 6;
    const bearing = ((-yaw % TAU) + TAU) % TAU, ppd = 6.2;      // px per degree
    const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let a = -90; a <= 90; a += 5) {
      let deg = Math.round(bearing * 180 / Math.PI / 5) * 5 + a; const x = w / 2 + (deg - bearing * 180 / Math.PI) * ppd;
      const dd = ((deg % 360) + 360) % 360, major = dd % 45 === 0, fade = 1 - Math.pow(Math.abs(x - w / 2) / (ppd * 90), 3);
      c.globalAlpha = Math.max(0.08, fade);
      c.strokeStyle = major ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.55)'; c.lineWidth = major ? 3 : 2;
      c.beginPath(); c.moveTo(x, 64); c.lineTo(x, major ? 50 : 56); c.stroke();
      if (major) { c.fillStyle = dd % 90 === 0 ? '#f1c27d' : '#fff'; c.font = dd % 90 === 0 ? '700 30px system-ui' : '600 22px system-ui'; c.fillText(labels[dd], x, 38); }
      else if (dd % 15 === 0) { c.fillStyle = 'rgba(255,255,255,.7)'; c.font = '600 19px system-ui'; c.fillText(String(dd), x, 38); }
    }
    c.globalAlpha = 1;
    // the heading in a small tab at the centre, like a shooter's compass
    { const deg = Math.round(bearing * 180 / Math.PI) % 360, bw = 84, bh = 26, bx = w / 2 - bw / 2;
      c.shadowBlur = 0; c.fillStyle = 'rgba(8,14,12,.82)'; c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(bx, 1); c.lineTo(bx + bw, 1); c.lineTo(bx + bw, bh - 6); c.lineTo(w / 2 + 8, bh - 6); c.lineTo(w / 2, bh + 3); c.lineTo(w / 2 - 8, bh - 6); c.lineTo(bx, bh - 6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = '700 19px system-ui'; c.fillText(String(deg).padStart(3, '0'), w / 2, 12); }
    c.shadowBlur = 6;
    const qs = this.g.story && this.g.story.targets(), trk = this.g.story && this.g.story.tracked && this.g.story.tracked();
    for (const q of qs || []) {
      const p = this.g.player.pos, br = Math.atan2(q.x - p.x, -(q.z - p.z)) * 180 / Math.PI; let rel = br - bearing * 180 / Math.PI; rel = ((rel + 540) % 360) - 180;
      const cl = Math.max(-82, Math.min(82, rel)), x = w / 2 + cl * ppd, edge = Math.abs(rel) > 82;
      c.shadowBlur = 8; c.shadowColor = '#000'; c.fillStyle = q.side ? '#7fd8ff' : '#ffd24a'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.globalAlpha = edge ? 0.7 : 1;
      const sc = trk && trk.key === q.key ? 1.35 : 1; c.beginPath(); c.moveTo(x, 55 - 11 * sc); c.lineTo(x + 11 * sc, 55); c.lineTo(x, 55 + 11 * sc); c.lineTo(x - 11 * sc, 55); c.closePath(); c.fill(); c.stroke(); c.globalAlpha = 1;
      if (trk && trk.key === q.key) { const dd = Math.hypot(q.x - p.x, q.z - p.z); c.font = '700 15px system-ui'; c.fillStyle = '#fff'; c.shadowBlur = 6; c.fillText((dd >= 1000 ? (dd / 1000).toFixed(1) + ' km' : Math.round(dd / 5) * 5 + ' m') + (q.label ? '  ·  ' + q.label : ''), Math.max(90, Math.min(w - 90, x)), 84); }
    }
  }
  drawMini() {
    if (this.fr % 2) return;
    const g = this.g, player = g.player, c = this.mini, sz = 440, cx = sz / 2, px = player.pos.x, pz = player.pos.z, yaw = player.yaw, t = performance.now() / 1000;
    // the view zooms out by itself when you move fast, so the goal stays in sight from a jeep or a helicopter
    const want = 300 + clamp((player.speed || 0) - 7, 0, 45) * 9;
    this.span += (want - this.span) * 0.05;
    const span = this.span, k = sz / span, cs = Math.cos(yaw), sn = Math.sin(yaw), rim = cx - 4;
    const scr = (x, z) => { const dx = x - px, dz = z - pz; return [cx + k * (dx * cs - dz * sn), cx + k * (dx * sn + dz * cs)]; };
    c.save(); c.clearRect(0, 0, sz, sz);
    c.beginPath(); c.roundRect(4, 4, sz - 8, sz - 8, 18); c.clip();
    c.fillStyle = '#1d3a4a'; c.fillRect(0, 0, sz, sz);
    c.save(); c.translate(cx, cx); c.rotate(yaw); c.scale(k, k); c.translate(-px, -pz);
    c.imageSmoothingEnabled = true; c.drawImage(this.mapImg, -HALF, -HALF, S, S); c.restore();
    { const vg = c.createRadialGradient(cx, cx, rim * 0.62, cx, cx, rim); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.26)'); c.fillStyle = vg; c.fillRect(0, 0, sz, sz); }
    // range rings
    c.setLineDash([6, 8]); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.26)'; c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '600 16px system-ui'; c.textAlign = 'center';
    for (const rm of [100, 250]) { const rr = rm * k; if (rr < rim - 18) { c.beginPath(); c.arc(cx, cx, rr, 0, TAU); c.stroke(); c.fillText(rm + ' m', cx + rr * 0.707, cx - rr * 0.707 - 3); } }
    c.setLineDash([]);
    // where you are looking
    { const gr = c.createRadialGradient(cx, cx, 0, cx, cx, rim); gr.addColorStop(0, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(cx, cx); c.arc(cx, cx, rim, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); c.closePath(); c.fill(); }
    const place = (x, y) => { const dx = x - cx, dy = y - cx, m = Math.max(Math.abs(dx), Math.abs(dy)), lim = cx - 28; if (m <= lim) return [x, y, false, 0]; const q = lim / m; return [cx + dx * q, cx + dy * q, true, Math.atan2(dy, dx)]; };
    const diamond = (x, y, r, col) => { c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.78, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.78, y); c.closePath(); c.fill(); c.stroke(); };
    const chevron = (x, y, a, col) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.strokeStyle = '#000a'; c.lineWidth = 2; c.beginPath(); c.moveTo(20, 0); c.lineTo(9, -9); c.lineTo(9, 9); c.closePath(); c.fill(); c.stroke(); c.restore(); };
    const quests = []; let tracked = null;
    for (const m of this.markers(false)) {
      const [x, y] = scr(m.p.x, m.p.z);
      if (m.quest) { if (m.tracked) tracked = { m, x, y }; else quests.push({ m, x, y }); continue; }
      if (Math.max(Math.abs(x - cx), Math.abs(y - cx)) > rim - 16) continue;           // landmarks only when inside the frame
      badge(c, m.veh ? (m.vk === 'bike' ? 'bike' : 'car') : m.k, x, y, m.veh ? 13 : 16, m.c, false);
    }
    if (tracked) {          // dotted line from you to the goal
      const [x, y] = place(tracked.x, tracked.y);
      c.setLineDash([11, 9]); c.lineWidth = 3.4; c.strokeStyle = 'rgba(255,214,90,.9)'; c.beginPath(); c.moveTo(cx, cx); c.lineTo(x, y); c.stroke(); c.setLineDash([]);
    }
    for (const q of quests) { const [x, y, edge, a] = place(q.x, q.y); diamond(x, y, edge ? 11 : 14, q.m.c); if (edge) chevron(x, y, a, q.m.c); }
    if (tracked) {
      const [x, y, edge, a] = place(tracked.x, tracked.y), col = tracked.m.c, ph = (t * 1.1) % 1;
      c.strokeStyle = col; c.lineWidth = 3; c.globalAlpha = 1 - ph; c.beginPath(); c.arc(x, y, 18 + 22 * ph, 0, TAU); c.stroke(); c.globalAlpha = 1;
      diamond(x, y, 20, col); if (edge) chevron(x, y, a, col);
      const dist = Math.hypot(tracked.m.p.x - px, tracked.m.p.z - pz), txt = fmtDist(dist), ly = edge ? y + (y < cx ? 36 : -30) : y + 38;
      c.font = '700 27px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(txt, clamp(x, 56, sz - 56), ly); c.fillStyle = '#fff3c0'; c.fillText(txt, clamp(x, 56, sz - 56), ly);
    }
    // you
    c.save(); c.translate(cx, cx); c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.75)'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, -17); c.lineTo(12, 13); c.lineTo(0, 7); c.lineTo(-12, 13); c.closePath(); c.stroke(); c.fill(); c.restore();
    // compass letters
    c.textAlign = 'center'; c.textBaseline = 'middle';
    [['N', 0, -1, '#ffd890', 28], ['E', 1, 0, '#fff', 22], ['S', 0, 1, '#fff', 22], ['W', -1, 0, '#fff', 22]].forEach(([l, wx, wz, col, fs]) => {
      const x = cx + (rim - 16) * (wx * cs - wz * sn), y = cx + (rim - 16) * (wx * sn + wz * cs);
      c.font = '700 ' + fs + 'px system-ui'; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(l, x, y); c.fillStyle = col; c.globalAlpha = l === 'N' ? 1 : 0.7; c.fillText(l, x, y); c.globalAlpha = 1;
    });
    c.restore();
    c.save(); c.lineWidth = 8; c.strokeStyle = 'rgba(10,16,12,.94)'; c.beginPath(); c.roundRect(4, 4, sz - 8, sz - 8, 18); c.stroke(); c.lineWidth = 2; c.strokeStyle = 'rgba(243,228,190,.6)'; c.beginPath(); c.roundRect(9, 9, sz - 18, sz - 18, 14); c.stroke(); c.restore();
    const alt = Math.max(0, player.pos.y - player.eye);
    $('miniInfo').textContent = `${Math.round(alt)} m  ·  ${Math.round(player.speed * 3.6)} km/h`;
  }
  drawBig() {
    const g = this.g, c = this.big.getContext('2d'), n = this.big.width, p = g.player, C = this.dim ? DINO : MAIN, span = C.R * 2 + 240, k = n / span, ox = C.x - span / 2, oz = C.z - span / 2;
    const HX = (x) => (x - ox) * k, HZ = (z) => (z - oz) * k, t = performance.now() / 1000;
    c.clearRect(0, 0, n, n); c.fillStyle = '#1d3a4a'; c.fillRect(0, 0, n, n);
    { const sx = (ox + HALF) / CELL, sz = (oz + HALF) / CELL, sw = span / CELL; c.imageSmoothingEnabled = true; c.drawImage(this.mapImg, sx, sz, sw, sw, 0, 0, n, n); }
    { const vg = c.createRadialGradient(n / 2, n / 2, n * 0.4, n / 2, n / 2, n * 0.74); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = vg; c.fillRect(0, 0, n, n); }
    // reference grid (A-H across, 1-8 down)
    c.strokeStyle = 'rgba(255,255,255,.17)'; c.lineWidth = 1.5; c.font = '700 22px system-ui'; c.textBaseline = 'middle'; c.textAlign = 'center';
    for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * n / 8, 0); c.lineTo(i * n / 8, n); c.moveTo(0, i * n / 8); c.lineTo(n, i * n / 8); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.8)'; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 4;
    for (let i = 0; i < 8; i++) { const q = (i + 0.5) * n / 8, L = String.fromCharCode(65 + i); c.strokeText(L, q, 18); c.fillText(L, q, 18); c.strokeText(String(i + 1), 16, q); c.fillText(String(i + 1), 16, q); }
    // scale bar
    { const bw = 200 * k, bx = 34, by = n - 38; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(bx - 10, by - 24, bw + 20, 46); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx, by - 6); c.lineTo(bx, by + 6); c.moveTo(bx, by); c.lineTo(bx + bw, by); c.moveTo(bx + bw, by - 6); c.lineTo(bx + bw, by + 6); c.stroke(); c.fillStyle = '#fff'; c.font = '600 20px system-ui'; c.textAlign = 'center'; c.fillText('200 m', bx + bw / 2, by - 13); }
    world.lakes.forEach((l, i) => { if ((l.dino ? 1 : 0) !== this.dim || l.dino) return; const x = HX(l.x), y = HZ(l.z); c.font = 'italic 600 21px Georgia'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#0a2a3acc'; c.strokeText(LAKE_NAMES[i % 3], x, y + 46); c.fillStyle = '#d7f0ff'; c.fillText(LAKE_NAMES[i % 3], x, y + 46); });
    // markers: badges first (low priority underneath), then non-overlapping labels in priority order
    const items = this.markers(true).filter((m) => m.k !== 'campfire').map((m) => ({ m, x: HX(m.p.x), y: HZ(m.p.z), pri: m.tracked ? 0 : m.quest ? 1 : m.site ? 2 : m.unk ? 5 : m.veh ? 6 : 3 }));
    this._hits = items.filter((q) => q.m.quest).map((q) => ({ x: q.x, y: q.y, key: q.m.key }));
    const tr = items.find((q) => q.m.tracked), px = HX(p.pos.x), pz = HZ(p.pos.z);
    if (tr) { c.setLineDash([16, 12]); c.lineWidth = 4.5; c.strokeStyle = 'rgba(255,214,90,.92)'; c.beginPath(); c.moveTo(px, pz); c.lineTo(tr.x, tr.y); c.stroke(); c.setLineDash([]); }
    const R = (q) => q.m.quest ? (q.m.tracked ? 22 : 17) : q.m.veh ? 13 : q.m.unk ? 13 : 19;
    for (const q of [...items].sort((a, b) => b.pri - a.pri)) {
      const { m, x, y } = q;
      if (m.quest) {
        if (m.tracked) { const ph = (t * 1.1) % 1; c.strokeStyle = m.c; c.lineWidth = 3.5; c.globalAlpha = 1 - ph; c.beginPath(); c.arc(x, y, 24 + 34 * ph, 0, TAU); c.stroke(); c.globalAlpha = 1; }
        const r = R(q); c.fillStyle = m.c; c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.78, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.78, y); c.closePath(); c.fill(); c.stroke(); continue;
      }
      if (m.unk) { c.fillStyle = '#8a8f94'; c.strokeStyle = 'rgba(8,12,10,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 13, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = '700 18px system-ui'; c.textAlign = 'center'; c.fillText('?', x, y + 1); continue; }
      badge(c, m.veh ? (m.vk === 'bike' ? 'bike' : 'car') : m.k, x, y, R(q), m.c, false);
    }
    const placed = items.map((q) => ({ x: q.x - R(q), y: q.y - R(q), w: R(q) * 2, h: R(q) * 2 }));
    const hit = (r) => placed.some((o) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y);
    c.textBaseline = 'middle';
    for (const q of [...items].sort((a, b) => a.pri - b.pri)) {
      const { m, x, y } = q; if (m.veh || m.unk) continue;
      let txt = (m.quest ? '★ ' : '') + m.n; if (m.tracked) txt += '  ·  ' + fmtDist(Math.hypot(m.p.x - p.pos.x, m.p.z - p.pos.z));
      c.font = (m.quest ? '700 ' : '600 ') + (m.tracked ? 25 : 22) + 'px system-ui'; const w = c.measureText(txt).width + 6, h = 28, r = R(q);
      const cands = [[x + r + 8, y - h / 2], [x - r - 8 - w, y - h / 2], [x - w / 2, y - r - 6 - h], [x - w / 2, y + r + 6]];
      let pos = cands.find((cd) => cd[0] > 4 && cd[0] + w < n - 4 && !hit({ x: cd[0], y: cd[1], w, h }));
      if (!pos) { if (!m.quest) continue; pos = cands[0]; }
      placed.push({ x: pos[0], y: pos[1], w, h });
      c.textAlign = 'left'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.82)'; c.strokeText(txt, pos[0] + 3, pos[1] + h / 2); c.fillStyle = m.tracked ? '#fff3c0' : m.quest ? m.c : '#fff'; c.fillText(txt, pos[0] + 3, pos[1] + h / 2);
    }
    // you: heading cone and arrow
    c.save(); c.translate(px, pz); c.rotate(-p.yaw);
    { const gr = c.createRadialGradient(0, 0, 0, 0, 0, 120); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 120, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); c.closePath(); c.fill(); }
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(0, -19); c.lineTo(13, 14); c.lineTo(0, 7); c.lineTo(-13, 14); c.closePath(); c.stroke(); c.fill(); c.restore();
    c.fillStyle = '#ffd890'; c.strokeStyle = 'rgba(0,0,0,.8)'; c.lineWidth = 5; c.font = '700 32px system-ui'; c.textAlign = 'center'; c.strokeText('N', n / 2, 52); c.fillText('N', n / 2, 52);
  }
  /** Goal list beside the big map: the objective text and every tracked-able goal with its distance. */
  updatePanel() {
    const S = this.g.story, el = $('mapObj'); if (!S || !el) return;
    const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const tr = S.tracked && S.tracked(), T = (S.targets() || []).slice(), p = this.g.player.pos;
    T.forEach((q) => { q._d = Math.hypot(q.x - p.x, q.z - p.z); });
    T.sort((a, b) => ((tr && b.key === tr.key) - (tr && a.key === tr.key)) || ((b.main ? 1 : 0) - (a.main ? 1 : 0)) || a._d - b._d);
    let h = '<h4>Objective</h4><p>' + esc(this.obj || 'Explore the island') + '</p>';
    if (T.length) { h += '<h4>Goals – click to track</h4><ul>'; for (const q of T) h += '<li data-k="' + esc(q.key) + '" class="' + (tr && tr.key === q.key ? 'on' : '') + '"><i style="background:' + (q.side ? '#7fd8ff' : '#ffd24a') + '"></i><span>' + esc(q.label) + '</span><small>' + fmtDist(q._d) + '</small></li>'; h += '</ul>'; }
    el.innerHTML = h;
  }
}
