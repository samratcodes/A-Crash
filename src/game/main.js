import { makeRadio } from './radio.js';
import { makeRain } from './rain.js';
import { makeWorldFilm } from './worldfilm.js';
import { makeTrail } from './trail.js';
import { makeRoads } from './roads.js';
import { makeHomestead } from './homestead.js';
import { loadPeople, person, turn } from './intro3d.js';
import { RIDER, BIKE } from './vehicle_models.js';
import { makeShop, KILL_COINS } from './shop.js';
import { makeCutscenes } from './cutscenes.js';
import * as THREE from 'three';
import { installFog, installGrade, U } from './shaderlib.js';
import { generateWorld, world, groundH, HALF, CELL, W, MAIN } from './world.js';
import { makeTerrainArrays, makeMacroTexture, makeWaterNormals, makeBarks, makeFoliage, makeBuildingTex, TEX } from './textures.js';
import { makeWorldTextures, makeTerrainMaterial, Terrain } from './terrain.js';
import { Sky } from './sky.js';
import { makeWater } from './water.js';
import { LODField } from './lodfield.js';
import { makeTreeMaterials, buildTreeVariants } from './trees.js';
import { makeRockMaterial, buildRockVariants, buildBushVariants, buildFernVariants, buildLogVariants } from './props.js';
import { placeAll } from './placement.js';
import { makeGrass } from './grass.js';
import { buildStructures } from './structures.js';
import { buildSites } from './sites.js';
import { makeKit } from './kit.js';
import { buildMainRuins } from './ruins_main.js';
import { buildDinoRuins } from './ruins_dino.js';
import { FX } from './fx.js';
import { Player, setPlayerTime } from './player.js';
import { Audio } from './audio.js';
import { makeFauna } from './fauna.js';
import { STATUS as CUSTOM_STATUS } from './custom/runtime.js';
import { loadCustomRocks } from './custom/rocks_runtime.js';
import { loadCustomGrass } from './custom/grass_runtime.js';
import { makeAnimals } from './animals.js';
import { makeDinos } from './dinos.js';
import { buildDinoWorld } from './dino_world.js';
import { makeDimension } from './dimension.js';
import { makeWeapons } from './weapons.js';
import { makePickups } from './pickups.js';
import { makeInventory } from './inventory.js';
import { makeVolcanoes } from './volcano.js';
import { makeVehicles } from './vehicles.js';
import { UI } from './ui.js';
import { makeStory } from './story.js';
import { makeWaypoint } from './waypoint.js';
import { makeWraiths } from './wraith.js';
import { makeHeli } from './heli.js';
import { makeDarkFX } from './darkfx.js';
import { makeHaunt } from './haunt.js';
import { ColliderGrid } from './colliders.js';
import { LightPool } from './lights.js';
import { smoothstep, clamp } from './noise.js';
import { makeCrash } from './crash.js';
import { Settings, ROWS } from './settings.js';
import { makePost } from './postfx.js';
import { makeReveal } from './reveal.js';
import { Saves, makeSaver } from './save.js';
import { creditsHTML, rollCredits } from './credits.js';
import { makeTitle } from './title.js';
import { bindUiSounds, hoverSound } from './uisfx.js';

const params = new URLSearchParams(location.search);
const DBG = new Set((params.get('dbg') || '').split(','));
const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches && 'ontouchstart' in window;
const yieldUI = () => new Promise((r) => setTimeout(r, 0));
const __T = (n) => { if (typeof window !== 'undefined') (window.__load = window.__load || []).push([Math.round(performance.now()), 0.92, n]); };
const setProgress = (f, t) => { if (typeof window !== 'undefined') (window.__load = window.__load || []).push([Math.round(performance.now()), +f.toFixed(2), t || '']); $('bar').style.width = (clamp(f, 0, 1) * 100).toFixed(0) + '%'; if (t) $('status').textContent = t; };

// The game ships on a single Low preset (smooth on integrated graphics, phones and tablets).
const Q = { pr: 1, shadow: 1024, range: 45, vegDensity: 0.6, grassNear: 52000, grassMid: 0, flowers: 4500, treeDist: [30, 90, 520], terrainDist: 0.7 };

// ------------------------------------------------------------------ title screen
// A burning aeroplane falls through the dusk behind the menu: Open World / Story Mode (each asks Continue or New Game), Settings, Controls.
Settings.migrate();
let phase = 'idle', enterGame = null, selMode = 'story', startKind = 'new';
try { const m = params.get('mode'); if (m === 'open' || m === 'story') selMode = m; } catch (e) { /* ignore */ }
let titleScene = null; try { titleScene = makeTitle($('titleCv'), { touch: isTouch }); window.__title = titleScene; } catch (e) { console.warn('title scene', e); }
const stopTitle = () => { if (titleScene) { titleScene.dispose(); titleScene = null; } };
if (isTouch) document.querySelectorAll('.pc-only').forEach((n) => n.classList.add('hidden')); else document.querySelectorAll('.touch-only').forEach((n) => n.classList.add('hidden'));
document.body.classList.toggle('touchUI', isTouch);
const PANELS = ['pMode', 'pSettings', 'pControls', 'pCredits'];
function showPanel(id) {
  $('tsub').classList.toggle('hidden', !id); $('tmenu').classList.toggle('hidden', !!id); $('intro').classList.toggle('full', id === 'pSettings' || id === 'pControls' || id === 'pCredits'); if (id) document.querySelector('.tmain').scrollTop = 0; PANELS.forEach((p) => $(p).classList.toggle('hidden', p !== id));
  document.querySelectorAll('#tmenu button').forEach((b) => b.classList.toggle('on', (b.dataset.go === 'settings' && id === 'pSettings') || (b.dataset.go === 'controls' && id === 'pControls') || (b.dataset.go === 'credits' && id === 'pCredits') || (b.dataset.go === selMode && id === 'pMode')));
}
function openMode(m) {
  selMode = m; document.body.dataset.mode = m; armedNew = 0;
  const d = Saves.describe(m);
  $('pmT').textContent = m === 'open' ? 'Open World' : 'Story Mode';
  $('pmD').textContent = m === 'open' ? 'Roam the island and the lost world. You cannot die, every weapon is yours, and you can fly, change the time and the weather.' : 'Survive the crash, restore the light and find a way home. You can be hurt and killed, and nothing heals you but a bandage or a medkit.';
  $('bCont').disabled = !d; $('bCont').classList.toggle('off', !d);
  $('bContS').textContent = d ? d.lines.join('  ·  ') + '  ·  saved ' + d.when : 'No saved game yet';
  $('bNewS').textContent = d ? 'Start again from the beginning. Replaces your saved game.' : 'Start from the beginning';
  $('bNew').firstElementChild.textContent = 'New game'; showPanel('pMode');
}
let armedNew = 0;
{
  const d = document, el = d.documentElement, can = !!(el.requestFullscreen || el.webkitRequestFullscreen), isFull = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
  const btns = [...d.querySelectorAll('#tFull,#bFull')], label = () => btns.forEach((b) => { b.lastChild.textContent = isFull() ? ' Exit full screen' : ' Full screen'; });
  const toggle = () => { try { if (isFull()) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* not allowed here */ } };
  btns.forEach((b) => { if (!can) b.classList.add('hidden'); b.addEventListener('click', toggle); });
  d.addEventListener('fullscreenchange', label); d.addEventListener('webkitfullscreenchange', label);
}
bindUiSounds($('intro'));
// the mode chooser on the title screen works before a game exists: it writes the setting, and a running game picks it up at once
{ const tm = () => { const m = Number(Settings.get('mood', 1)); document.querySelectorAll('#segMoodT button').forEach((b) => { const on = Number(b.dataset.v) === m; b.classList.toggle('on', on); if (on) { const d = $('tmoodD'); if (d) d.textContent = b.title; } }); };
  document.querySelectorAll('#segMoodT button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); Settings.set('mood', Number(b.dataset.v)); tm(); if (window.__game && window.__game.applyMood) window.__game.applyMood(false); })); tm(); }
// the title menu always has one selected item (Story Mode to begin with). Hovering an item or pressing up / down (or W / S) moves the
// selection and it stays there when the pointer leaves; Enter opens whatever is selected. Escape closes a panel.
const menuBtns = [...document.querySelectorAll('#tmenu button')];
const select = (b, sound) => { if (!b || b.classList.contains('sel')) return; menuBtns.forEach((x) => x.classList.toggle('sel', x === b)); if (sound) hoverSound(); };
select(menuBtns.find((b) => b.dataset.go === selMode) || menuBtns[0]);
menuBtns.forEach((b) => { b.addEventListener('pointerenter', () => select(b)); b.addEventListener('focus', () => select(b)); });
addEventListener('keydown', (e) => {
  if (phase !== 'idle' || $('intro').classList.contains('hidden')) return;
  if (e.key === 'Escape' && !$('tsub').classList.contains('hidden')) { showPanel(null); return; }
  if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const onMenu = !$('tmenu').classList.contains('hidden');
  if (e.key === 'Enter' && onMenu) { const b = menuBtns.find((x) => x.classList.contains('sel')); if (b) { e.preventDefault(); b.click(); } return; }
  const dir = e.key === 'ArrowDown' || e.key === 's' || e.key === 'S' ? 1 : e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' ? -1 : 0; if (!dir) return;
  e.preventDefault();
  if (onMenu) { const i = menuBtns.findIndex((x) => x.classList.contains('sel')); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); select(menuBtns[(i + dir + menuBtns.length) % menuBtns.length], true); return; }
  if (!$('pCredits').classList.contains('hidden')) { $('tcRows').scrollBy({ top: dir * 90, behavior: 'smooth' }); return; }
  const list = [...$('tsub').querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null); if (!list.length) return;
  const i = list.indexOf(document.activeElement); list[(i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length)].focus();
});
document.querySelectorAll('#tmenu button').forEach((b) => b.addEventListener('click', () => { if (phase !== 'idle') return; const g = b.dataset.go; if (g === 'open' || g === 'story') openMode(g); else if (g === 'credits') { const r = $('tcRows'); if (r && !r.firstChild) r.innerHTML = creditsHTML(); showPanel('pCredits'); } else showPanel(g === 'settings' ? 'pSettings' : 'pControls'); }));
document.querySelectorAll('#tsub .back').forEach((b) => b.addEventListener('click', () => showPanel(null)));
$('bCont').addEventListener('click', () => { if (!$('bCont').disabled) startLoad('continue'); });
$('bNew').addEventListener('click', () => {
  if (Saves.exists(selMode) && !armedNew) { armedNew = 1; $('bNew').firstElementChild.textContent = 'Click again to erase the saved game'; setTimeout(() => { if (phase === 'idle') { armedNew = 0; $('bNew').firstElementChild.textContent = 'New game'; } }, 3600); return; }
  startLoad('new');
});
// title-screen settings (the same values the pause menu edits)
{
  const host = $('tsRows');
  host.innerHTML = ROWS.map((r) => r.seg
    ? `<div class="row"><label>${r.label}</label><div class="seg" data-k="${r.k}">${r.seg.map(([n, v]) => `<button data-v="${v}">${n}</button>`).join('')}</div></div>`
    : `<div class="row"><label>${r.label}</label><input type="range" data-k="${r.k}" min="${r.min}" max="${r.max}" step="${r.step}"><span class="v"></span></div>`).join('');
  const store = (k, v) => { Settings.set(k, v); if (k === 'horror') { try { localStorage.setItem('verdant.horror', String(v)); } catch (e) { /* ignore */ } } };
  for (const r of ROWS) {
    const cur = Settings.get(r.k, r.def);
    if (r.seg) { const sg = host.querySelector(`.seg[data-k="${r.k}"]`), paint = (v) => sg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Math.abs(parseFloat(b.dataset.v) - v) < 0.01)); paint(cur); sg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { const v = parseFloat(b.dataset.v); store(r.k, v); paint(v); })); }
    else { const inp = host.querySelector(`input[data-k="${r.k}"]`), out = inp.nextElementSibling; inp.value = cur; out.textContent = r.fmt(cur); inp.addEventListener('input', () => { const v = parseFloat(inp.value); store(r.k, v); out.textContent = r.fmt(v); }); }
  }
}
function startLoad(kind) {
  if (phase !== 'idle') return;
  startKind = kind; if (kind === 'new') Saves.clear(selMode);
  document.body.dataset.mode = selMode; phase = 'loading';
  $('tmenuWrap').classList.add('hidden'); $('tload').classList.remove('hidden'); $('tLoadT').textContent = (selMode === 'open' ? 'Open World' : 'Story Mode') + (kind === 'continue' ? ' · continuing' : ' · new game');
  $('go').classList.add('hidden'); document.querySelector('#intro .bar').style.opacity = 1;
  boot().then(async () => {
    await new Promise((r) => setTimeout(r, 30)); if (window.__game && window.__game.preEnter) { $('status').textContent = 'Preparing your gear…'; await new Promise((r) => setTimeout(r, 30)); window.__game.preEnter(); }
    // a new story opens with a film: everything it needs is prepared here, under the loading bar, so that pressing Enter starts it at once
    if (selMode === 'story' && kind === 'new' && window.__game && window.__game.cuts && window.__game.cuts.ready && !window.__game.noCine) { try { $('status').textContent = 'Preparing the opening…'; await Promise.race([window.__game.cuts.ready(), new Promise((r) => setTimeout(r, 45000))]); } catch (e) { /* play anyway */ } }
    phase = 'ready'; $('go').classList.remove('hidden'); $('go').textContent = isTouch ? 'Tap to enter' : 'Enter the island'; $('status').textContent = isTouch ? '' : 'Press Enter or click'; document.querySelector('#intro .bar').style.opacity = 0; if (params.has('auto')) enterGame(); })
    .catch((e) => { console.error(e); $('status').textContent = 'Error: ' + e.message; window.__error = e.message + '\n' + (e.stack || ''); });
}
$('go').addEventListener('click', () => { if (phase === 'ready') enterGame(); });
addEventListener('keydown', (e) => {
  if (phase === 'ready' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); enterGame(); }
  else if (phase === 'idle' && e.code === 'Escape') showPanel(null);
});
if (params.has('auto') || params.has('start')) {
  const s0 = params.get('start'); startKind = s0 === 'new' || s0 === 'continue' ? s0 : (Saves.exists(selMode) ? 'continue' : 'new');
  setTimeout(() => startLoad(startKind), 50);
}

// ------------------------------------------------------------------ boot
// The island is the same whatever you choose on the title screen, so it is generated while the title is up (about a third of the old
// loading bar). Whoever asks first starts it; boot() simply waits for the same promise.
let worldP = null;
const worldReady = () => worldP || (worldP = generateWorld((f, t) => setProgress(f * 0.3, t)));
if (typeof window !== 'undefined' && !params.has('nowarm')) setTimeout(() => { if (!worldP) worldReady().catch((e) => console.warn('world prewarm', e)); }, 900);

async function boot() {
  installFog(); installGrade();
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let userPR = Math.min(window.devicePixelRatio || 1, parseFloat(params.get('pr') || Q.pr)), autoScale = 1;
  const applyPR = () => { renderer.setPixelRatio(Math.max(0.4, userPR * autoScale)); renderer.setSize(innerWidth, innerHeight, false); };
  applyPR();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // the film look (postfx.js): bloom and grading. Off with ?nopost or the menu's 'Film look' switch.
  const post = makePost(renderer, { on: !params.has('nopost') && !(Settings.has('fx') && Settings.get('fx') === 0) });
  const warmIn = (fn) => { const b = post.bind(); try { return fn(); } finally { if (b) post.unbind(); } };   // shaders are built for the buffer they are drawn into
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;   // the shadow map is refreshed by the frame loop (every other frame at walking speed)
  TEX.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.12, 7000);

  await worldReady();
  makeWorldTextures();
  const arrays = await makeTerrainArrays((f, t) => setProgress(0.3 + f * 0.12, t));
  const macro = makeMacroTexture(); const waterN = makeWaterNormals();
  const terrainMat = makeTerrainMaterial({ albedo: arrays.albedo, normal: arrays.normal, macro });
  const sky = new Sky(scene, renderer); sky.setShadowRange(Q.range, Q.shadow);
  const terrain = new Terrain(scene, terrainMat, Q);
  const water = makeWater(scene, waterN);

  setProgress(0.45, 'Growing trees'); await yieldUI();
  const barks = makeBarks(), foliage = makeFoliage();
  const treeMats = makeTreeMaterials(barks, foliage);
  const { defs: treeDefs, meta: treeMeta } = buildTreeVariants(renderer, barks, foliage, treeMats, Q.treeDist);
  const rockMat = makeRockMaterial(arrays, macro);
  const place = await placeAll(treeMeta, Q, (f, t) => setProgress(0.5 + f * 0.25, t));
  setProgress(0.78, 'Placing vegetation'); await yieldUI();
  const fields = [];
  const mkField = (name, defs, data) => { const f = new LODField(scene, defs, name); f.setInstances(data); fields.push(f); return f; };
  mkField('trees', treeDefs, place.trees);
  const rockField = mkField('rocks', buildRockVariants(rockMat), place.rocks);
  loadCustomRocks(rockMat).then((defs) => { if (defs) { rockField.defs = defs; rockField.setInstances(place.rocks); } }).catch((e) => console.warn('[custom model] rocks:', e));
  mkField('bushes', buildBushVariants(foliage), place.bushes);
  mkField('ferns', buildFernVariants(foliage), place.ferns);
  mkField('logs', buildLogVariants(treeMats.wood.spruce), place.logs);
  const grass = makeGrass(scene, macro, Q);
  loadCustomGrass().then((c) => { if (c) grass.useModel(c); }).catch((e) => console.warn('[custom model] grass:', e));
  setProgress(0.86, 'Building the cabin'); await yieldUI();
  const pool = new LightPool(scene, 4);
  const grid = new ColliderGrid(place.colliders);
  const bt = makeBuildingTex();
  const structures = buildStructures(scene, { bt, barks, rockMat, pool });
  const sites = buildSites(scene, { bt, pool, S: structures });
  const volcano = makeVolcanoes(scene, { pool });
  const dinoWorld = buildDinoWorld(scene, { pool, S: structures, sites });
  const kit = makeKit(scene, { pool, S: structures, sites, bt });
  const rA = buildMainRuins(kit, world.extras.filter((e) => e.dim === 0)), rB = buildDinoRuins(kit, world.extras.filter((e) => e.dim === 1));
  const ruins = { items: rA.items.concat(rB.items), loot: rA.loot.concat(rB.loot), slots: { ...rA.slots, ...rB.slots }, shrineArena: rB.shrineArena, heliSite: rB.heliSite, barracks: rA.barracks, army: rA.army || [], update(t, st) { rA.update(t, st); rB.update(t, st); } };
  const fauna = makeFauna(scene);
  setProgress(0.92, 'Drawing the map'); await yieldUI();

  const sp = world.pois.spawn, cab = world.pois.cabin;
  const player = new Player({ camera, canvas, scene, structures, grid, pos: new THREE.Vector3(sp.x, groundH(sp.x, sp.z) + 1.7, sp.z), yaw: -sp.yaw - Math.PI / 2 });
  __T('player');
  const audio = new Audio();
  __T('audio');
  const animals = makeAnimals(scene, { grid, structures, audio, camera });
  __T('animals');
  const dinos = makeDinos(scene, { grid, structures, audio, camera, volcano });
  __T('dinos');
  const creatures = { circles: animals.circles.concat(dinos.circles), list: animals.list.concat(dinos.list) };
  player.creatures = [animals.list, dinos.list];   // the live lists: story guards are added to them after start-up
  // ---- close combat: the moment an animal winds up to strike, time slows (once every few seconds) and Q shoves it back, which breaks the
  // attack and leaves it staggered and open to a shot. Very heavy animals (elephant, the big dinosaurs) cannot be shoved.
  const combat = { slowT: 0, slowCd: 0, pushCd: 0, scale: 1, target: null, bar: null, barT: 0, hsT: 0 };
  let weapons_onHit = null, howlCool = 0; const _hp = new THREE.Vector3();
  const facing = (a, maxD, cosMin) => { const dx = a.x - player.pos.x, dz = a.z - player.pos.z, d = Math.hypot(dx, dz); if (d > maxD) return false; if (d < 1.6) return true; return (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / d > cosMin; };
  const onAttack = (a) => { if (game.dead || game.cine || player.seated || state !== 'playing') return; combat.target = a; if (combat.slowCd <= 0) { combat.slowT = 0.7; combat.slowCd = 14; } };
  animals.onSlam = (a, pw) => { if (state !== 'playing') return; const d = Math.hypot(a.x - player.pos.x, a.z - player.pos.z); if (d > 16) return; const k = pw * (1 - d / 16); game.shakeT = Math.max(game.shakeT || 0, 0.5 * k); audio.thud(0.5 + 0.7 * k); const fx = a.x + Math.cos(a.h) * 1.4, fz = a.z + Math.sin(a.h) * 1.4; if (weapons.impact) weapons.impact(fx, groundH(fx, fz) + 0.1, fz, 1.2 + pw); };
  animals.onRoar = (a) => { if (state !== 'playing') return; const d = Math.hypot(a.x - player.pos.x, a.z - player.pos.z); if (d < 18) game.shakeT = Math.max(game.shakeT || 0, 0.3 * (1 - d / 18)); };
  animals.onAttack = onAttack; dinos.onAttack = onAttack; dinos.onSlam = animals.onSlam;
  function shove() {
    if (game.dead || game.cine || player.seated || player.mount || combat.pushCd > 0) return;
    // at the temple door the same push goes into the stone
    if (game.mode === 'story' && story.doorNear && story.doorNear()) { combat.pushCd = 1.6; if (weapons.shove) weapons.shove(); story.tryDoor(); return; }
    let best = null, bd = 1e9;
    // a shove is body contact: the animal has to be within arm's reach, in front of you
    for (const a of (dimension.dim ? dinos.list : animals.list.concat(wraiths.list))) { if (a.dead || a.dormant || !a.push || a.ridden) continue; const d = Math.hypot(a.x - player.pos.x, a.z - player.pos.z); const reach = (a === combat.target && combat.slowT > 0 ? 5.6 : 3.1) + (a.radius || (a.cfg && a.cfg.r) || 0);   // while time is slowed you step into the animal that is striking: the prompt never lies
      if (d < bd && facing(a, reach, 0.3)) { bd = d; best = a; } }
    combat.pushCd = 0.9; if (weapons.shove) weapons.shove(); if (audio.grunt) audio.grunt();
    if (!best) { ui.toast('Nothing close enough to push'); return; }
    // the hit lands as the arms reach full stretch, not the instant the key goes down
    setTimeout(() => {
      if (best.dead || game.dead) return;
      const dx = best.x - player.pos.x, dz = best.z - player.pos.z, d = Math.hypot(dx, dz) || 1, m = best.mass || 1, nx = dx / d, nz = dz / d;
      const hy = (best.y != null ? best.y : groundH(best.x, best.z)) + 0.9, hx = player.pos.x + nx * Math.min(d, 1.1), hz = player.pos.z + nz * Math.min(d, 1.1);
      if (weapons.impact) { weapons.impact(hx, hy, hz, 1.5); weapons.impact(best.x, hy - 0.8, best.z, 2.2); }
      player.roll = (player.roll || 0) + 0.04; game.shakeT = Math.max(game.shakeT || 0, 0.45);
      if (m > 5) {                                            // an elephant does not move: you do
        player.vel.x -= nx * 6; player.vel.z -= nz * 6; audio.thud(1.3); ui.toast('Too heavy. You bounce off it: move!'); return;
      }
      // a cow or a horse is five hundred kilos: it does not go down, it shies and trots off
      if (best.cfg && best.cfg.kind === 'tame') { best.push(nx * 5 * Math.sqrt(m), nz * 5 * Math.sqrt(m)); best.state = 'flee'; best.st = 3; best.tx = best.x + nx * 22; best.tz = best.z + nz * 22; player.vel.x -= nx * 3.2; player.vel.z -= nz * 3.2; audio.thud(1.1); if (audio.call) audio.call(best.kind === 'cow' ? 'moo' : 'whinny', 3, 0); ui.toast(best.kind === 'cow' ? 'The cow shies away.' : 'The horse shies away.'); combat.pushCd = 1.2; return; }
      const lunging = best.state === 'attack' || best.state === 'charge' || (best.leap || 0) > 0;
      const heavy = m > 2.2 || (shop.stamTier() < 2 && m > 1.3 && !lunging);      // a big cat goes over only if you are strong or you catch it mid-spring                                 // a bear staggers back a step and loses its swing; lighter animals go down
      const pk = [0.6, 1, 1.35][shop.stamTier()]; best.push(nx * (heavy ? 8 : 16) * Math.sqrt(m) * pk, nz * (heavy ? 8 : 16) * Math.sqrt(m) * pk); if (best.cfg && best.cfg.stamina) best.stam = best.cfg.stamina;
      if (best.state === 'attack' || best.state === 'chase' || best.state === 'charge') { best.state = 'chase'; best.windup = 0; best.hitDone = true; best.rear = 0; }
      best.speed = 0; best.leap = 0; best.hop = 0;
      if (heavy) { best.cd = Math.max(best.cd || 0, 1.8); best.wary = 1.4; }
      else { best.cd = Math.max(best.cd || 0, 3.2 * pk); best.downT = 1.9 * pk; best.wary = 2.6; best.spin = (Math.random() < 0.5 ? -1 : 1) * (lunging ? 1.6 : 0.7); }    // it rolls as it slides, lies there, gets up slowly and circles before it tries again
      player.vel.x -= nx * 2.6; player.vel.z -= nz * 2.6;       // and you feel it too: the shove pushes you back half a step
      audio.thud(1.6); if (audio.call && best.cfg) setTimeout(() => audio.call(best.cfg.warn || 'growl', 3, 0), 90);
      combat.pushCd = 1.6; combat.slowT = Math.max(combat.slowT, 0.5); ui.toast(pk < 1 ? 'A weak shove: you are starving. Eat (X).' : heavy ? 'It staggers. Shoot!' : pk > 1 ? 'Thrown down hard. Shoot!' : 'Knocked down. Shoot!');
    }, 130);
  }
  const game = { pool, grid, groundH, structures, sites, renderer, scene, camera, sky, terrain, water, world, fields, grass, place, fauna, player, audio, animals, dinos, volcano, dinoWorld, ruins, pos: player.pos, dead: false, dimension: 0, mode: selMode };
  game.post = post;
  window.__game = game; game.world = world; game.customStatus = CUSTOM_STATUS; game.sites = sites; game.structures = structures;
  const vehicles = makeVehicles(scene, { pool, structures, grid, audio, camera, player, animals: creatures, game }); game.vehicles = vehicles; vehicles.onCoins = (n, why) => game.shop && game.shop.add(n, why);
  __T('vehicles');
  const ui = new UI(game); game.ui = ui; const radio = makeRadio(game); game.radio = radio; game.audio = audio; game.shove = shove; game.combat = combat;
  __T('ui');
  // a hit shows the animal's health above it for a few seconds; a head hit slows time for a beat and calls it
  weapons_onHit = (e, head, killed) => { lastHead = !!head; combat.bar = e; combat.barT = 4; if (head) { combat.hsT = killed ? 0.75 : 0.4; const el = $('hsBanner'); if (el) { el.textContent = killed ? 'HEADSHOT KILL' : 'HEADSHOT'; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); } } };
  player.onToast = (m) => ui.toast(m);
  const weapons = makeWeapons(scene, camera, { audio, pool, player, toast: (m, ms, f) => ui.toast(m, ms, f), $ }); game.weapons = weapons; weapons.onHit = (e, head, killed) => weapons_onHit && weapons_onHit(e, head, killed);
  __T('weapons');
  const wraiths = makeWraiths(game); game.wraiths = wraiths;
  __T('wraiths');
  const tgtCache = [];
  weapons.targets = () => { if (dimension.dim) return dinos.list; tgtCache.length = 0; for (const a of animals.list) tgtCache.push(a); for (const w of wraiths.list) tgtCache.push(w); return tgtCache; };
  let lastHead = false;
  weapons.onKill = (e) => { if (homestead.onKill) homestead.onKill(e.kind); if (LOOT[e.kind]) { shop.gain('meat', LOOT[e.kind][0], true); shop.gain('hide', LOOT[e.kind][1], true); setTimeout(() => ui.toast('+' + LOOT[e.kind][0] + ' meat, +' + LOOT[e.kind][1] + ' hide', 2200), 1700); } if (shop) { const c = (KILL_COINS[e.kind] != null ? KILL_COINS[e.kind] : 15) + (lastHead ? 5 : 0); const nightX = (game.nightK || 0) > 0.6 && !dimension.dim ? 2 : 1; if (c) shop.add(c * nightX, nightX > 1 ? 'night kill ×2' : lastHead ? 'headshot' : '');
      { const S2 = weapons.S, gw = S2.cur && weapons.WEAPONS[S2.cur]; if (gw && gw.ammo && weapons.AMMO && weapons.AMMO[gw.ammo]) { const n = Math.max(1, Math.round(gw.mag * 0.3)); S2.ammo[gw.ammo] = Math.min(weapons.AMMO[gw.ammo].cap, S2.ammo[gw.ammo] + n); weapons.markDirty && weapons.markDirty(); setTimeout(() => ui.toast('+' + n + ' ' + weapons.AMMO[gw.ammo].name + ' rounds', 1500), 900); } } } const nm = e.cfg && e.cfg.name ? e.cfg.name : e.kind[0].toUpperCase() + e.kind.slice(1); const gun = weapons.S.cur && weapons.WEAPONS[weapons.S.cur]; ui.feed('You', nm + (gun ? '  ·  ' + gun.name : '')); ui.toast(nm + ' down', 1600); story.onKill(e); };
  weapons.onShot = () => { if (dimension.dim) dinos.gunshot(player.pos.x, player.pos.z); };
  const pickups = makePickups(scene, { weapons, audio, toast: (m, ms) => ui.toast(m, ms), structures, sites, ruins, onTake: (it) => { if (it.kind !== 'egg') return; if (game.shop && game.shop.add) game.shop.add(40, 'a dinosaur egg'); const n = dinos.rouse ? dinos.rouse(it.x, it.z) : 0; game.shakeT = Math.max(game.shakeT || 0, 0.2); ui.toast(n ? 'You took an egg. Something heard that. RUN!' : 'You took an egg. The nest is quiet... for now.', 3200); } }); game.pickups = pickups;
  __T('pickups');
  const shop = makeShop(game, { weapons, ui, audio, $ }); game.shop = shop;
  __T('shop');
  game.mainIsland = MAIN;
  const homestead = makeHomestead(scene, { world, groundH, player, animals, weapons, shop, ui, audio, structures, game, $ }); game.homestead = homestead;
  __T('homestead');
  game.sleep = () => { sky.setHours(7); };
  // a model that finishes loading after the game has started gets its shaders built and its textures sent to the graphics card at once,
  // off-screen, so the first time a bear or a tiger walks into view the game does not stall
  globalThis.__warmObj = (root) => { try { root.traverse((n) => { if (!n.isMesh) return; for (const m of [].concat(n.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap']) if (m && m[k]) renderer.initTexture(m[k]); }); warmIn(() => { if (renderer.compileAsync) renderer.compileAsync(root, camera, scene).catch(() => {}); else renderer.compile(root, camera, scene); }); } catch (e) { /* it will compile when first seen instead */ } };
  // ---- night: after dark the dead do not keep to their graveyards. They rise wherever you are, more of them each night you have
  // lived through, and only a roof stops them: the cabin, the lighthouse, or the house you built. Overwatch calls it at dusk.
  const nightZone = wraiths.addZone({ x: 0, z: 0, r: 80, night: true }, 7); nightZone.off = true;
  const NH = { wasNight: false, told: 0 };
  function nightHunt(dt) {
    const nk = game.nightK || 0, H2 = shop.home, peace = !game.mood, safe = indoorsNow() || (homestead.indoors && homestead.indoors()) || !!heli.seated;
    if (nk > 0.25 && !NH.wasNight && !dimension.dim) { NH.wasNight = true; H2.nights = (H2.nights || 0) + 1; if (!peace) radio.say('The sun is going down. After dark the dead walk the whole island. Get under a roof, or keep your back to a wall.', 7000); }
    if (nk < 0.05 && NH.wasNight) { NH.wasNight = false; NH.shel = false; NH.hT = 45;
      const sv = game.mode === 'story' && game.story && game.story.st, day = sv ? (sv.vars.day = (sv.vars.day || 1) + 1) : 0;
      if (!peace && !dimension.dim) radio.say(day ? ['', '', 'Day two. The mountain grumbled all night. It is waking.', 'Day three. The tremors are closer together. Find those crystals.', 'Day four. Ash on the wind. That mountain will not wait.', 'Day five. It is going to blow. Get off this island.'][Math.min(day, 5)] : 'Sunrise. You made it through night ' + (H2.nights || 1) + '.', 6500); }
    const stv = game.mode === 'story' && game.story && game.story.st && game.story.st.stage >= 3 && game.story.st.stage < 13 ? game.story.st : null;
    // ---- the mountain is waking: every dawn Overwatch counts another day, and the ground shakes a little more often
    if (stv && !dimension.dim) {
      const day = stv.vars.day || 1; NH.quake = (NH.quake == null ? 70 : NH.quake) - dt;
      if (NH.quake <= 0) { NH.quake = Math.max(28, 150 - day * 26) * (0.7 + Math.random() * 0.6); NH.rumble = 2.2 + Math.min(2, day * 0.4); if (audio.thunder) audio.thunder(); if (day >= 3 && Math.random() < 0.5) ui.toast('The ground shudders. The mountain is getting worse.', 2600); }
      if (NH.rumble > 0) { NH.rumble -= dt; game.shakeT = Math.max(game.shakeT || 0, Math.min(0.5, 0.1 + day * 0.035) * Math.min(1, NH.rumble)); }
    }
    const horror = game.mood === 2, storm = horror && sky.weather > 0.55;
    const on = (nk > (horror ? 0.35 : 0.6) || storm) && !peace && !dimension.dim && !safe && !game.cine;
    if (horror && !dimension.dim && !game.cine && (nk > 0.2 || storm)) { NH.moan = (NH.moan == null ? 6 : NH.moan) - dt; if (NH.moan <= 0) { NH.moan = 7 + Math.random() * 13; audio.call(Math.random() < 0.7 ? 'growl' : 'roar', 22 + Math.random() * 30, Math.random() * 2 - 1); } }      // nothing to see yet. Only to hear
    // ---- the Night Hunter: one great cat, half again the size of the others, that comes for you after dark and is gone by sunrise. Kill it once and it never returns.
    { const a = NH.hunter;
      if (a && NH.hunterOut) {
        if (a.dead) { NH.hunterOut = false; if (stv) { stv.vars.hunterDead = 1; game.story.save && game.story.save(); } shop.add(150, 'the Night Hunter'); radio.say('It is down. Whatever that thing was, it will not hunt again.', 6000); }
        else if (nk < 0.3 || dimension.dim || !stv) { animals.remove(a); NH.hunterOut = false; }
        else { a.guard.x = player.pos.x; a.guard.z = player.pos.z; NH.push = (NH.push || 0) - dt;      // it does not wait to be noticed: every so often it comes in again
          if (on && NH.push <= 0 && (a.state === 'idle' || a.state === 'roam' || a.state === 'alert' || a.state === 'rest')) { NH.push = 26; a.state = 'chase'; a.stam = 14; a.cd = 0; a.warned = false; } }
      } else if (stv && !stv.vars.hunterDead && on && nk > 0.6 && (stv.vars.day || 1) >= (horror ? 1 : 2)) {
        NH.hT = (NH.hT == null ? 45 : NH.hT) - dt;
        if (NH.hT <= 0) {
          NH.hT = 1e9; const bx = player.pos.x + Math.sin(player.yaw) * 58, bz = player.pos.z + Math.cos(player.yaw) * 58;
          if (groundH(bx, bz) > 1.5) {
            const O = { r: 30, leash: 500, hp: horror ? 720 : 520, scale: horror ? 1.65 : 1.45, cfg: { dmg: 30, run: 10.8, aggro: 34, detect: 110, lose: 240, stamina: 14 } };
            if (!a) NH.hunter = animals.spawnGuard('tiger', bx, bz, O);
            else { a.dead = false; a.deadT = 0; a.fall = 0; a.buckle = 0; a.sink = 0; a.hp = a.max; a.x = bx; a.z = bz; a.circ.x = bx; a.circ.z = bz; a.state = 'idle'; a.st = 1; a.cd = 0; a.mesh.visible = true; a.guard = { x: bx, z: bz, r: 30, leash: 500 }; }
            if (NH.hunter) { NH.hunterOut = true; NH.hunter.hungry = 1e9; if (!stv.vars.hunterSeen) { stv.vars.hunterSeen = 1; radio.say('Something big is moving behind you. Bigger than the others. It only comes out at night.', 7000); } else ui.toast('You are being hunted again.', 3000); }
          } else NH.hT = 8;
        }
      }
    }
    nightZone.x = player.pos.x; nightZone.z = player.pos.z; nightZone.cap = horror ? 7 : Math.min(7, 2 + (H2.nights || 1)); nightZone.off = !on;
    if (nk > 0.6 && safe && !NH.shel && !peace) { NH.shel = true; ui.toast('Under a roof. They cannot reach you in here: wait for morning, or sleep.', 4200); } else if (!safe) NH.shel = false;
  }
  const LOOT = { wolf: [1, 1], tiger: [2, 1], bear: [3, 1], elephant: [4, 1], cow: [3, 1], horse: [2, 1], raptor: [2, 1], trike: [4, 1], steg: [4, 1], trex: [6, 2] };
  game.combat = combat;
  const bag = makeInventory(game, { weapons, pickups, ui, audio, $ }); game.bag = bag; weapons.icon = (k) => bag.icon(k);
  __T('bag');
  const dimension = makeDimension(game); game.dim = dimension;
  __T('dimension');
  const hauntZones = world.extras.filter((e) => e.kind === 'graves' || e.kind === 'hamlet' || e.kind === 'well').map((e) => ({ x: e.x, z: e.z, r: e.kind === 'graves' ? 44 : 34, w: e.kind === 'graves' ? 0.6 : 0.2, night: 1 })); game.hauntZones = hauntZones;
  const heli = makeHeli(game); game.heli = heli; game.dinoPortal = dinoWorld.portal ? dinoWorld.portal.fx : null;
  __T('heli');
  // moving between places (and worlds) in one call: used by the story and the respawn
  const fadeFx = $('fade');
  game.setWorld = (dim, x, z) => { if (dimension.dim !== dim) dimension.setDim(dim, true); game.forceTerrain = 1; for (const f of fields) f.update(x, z, true); };
  game.tele = (x, z, dim, yaw) => { vehicles.exit(true); heli.exit(true); game.setWorld(dim || 0, x, z); player.teleport(x, z, yaw || 0); player.pitch = 0; player.vel.set(0, 0, 0); };
  const waypoint = makeWaypoint(game); game.waypoint = waypoint;
  __T('waypoint');
  game.crash = makeCrash(game); if (DBG.has('nocine')) game.noCine = true;
  __T('crash');
  const story = makeStory(game, { scene, pool, audio, structures, sites, ruins, volcano, toast: (m, ms) => ui.toast(m, ms) });
  __T('story');
  const worldFilm = makeWorldFilm(game); game.worldFilm = worldFilm;
  const reveal = makeReveal(game); game.reveal = reveal;
  const haunt = makeHaunt(game); game.haunt = haunt;
  __T('haunt');
  // glows that add light (beams over pickups and pages, rings, lighthouse cones) look the same whichever face is drawn first, yet a
  // two-sided see-through material is drawn twice a frame, back faces then front. One pass is enough for these.
  const onePass = () => { scene.traverse((o) => { const m = o.material; if (!m || Array.isArray(m)) return; if (m.transparent && m.side === THREE.DoubleSide && m.blending === THREE.AdditiveBlending && m.depthWrite === false) m.forceSinglePass = true; }); };
  onePass(); setTimeout(onePass, 9000);
  dinos.onKilled = (a) => story.onBossKill(a);
  wraiths.onKill = (w) => story.onWraithKill(w); wraiths.onAttack = onAttack;
  const darkfx = makeDarkFX(scene);
  __T('darkfx');
  sky.onLightning = (k) => { audio.thunder && audio.thunder(k); };
  dimension.onSwitch = () => { if (ui.subQ) ui.subQ.length = 0; game.forceTerrain = 1; for (const f of fields) f.update(player.pos.x, player.pos.z, true); weapons.touch(); };
  // ---- health: wild animals hurt, and only a medkit (M) or a bandage (B) brings it back: nothing regenerates by itself. Mauled to death = waking up at the cabin
  const health = { hp: 100, max: 100, since: 99, inv: 0, deadT: 0, flash: 0 };
  game.health = health;
  game.heal = (n) => { health.hp = Math.min(health.max, health.hp + n); health.since = 0; };
  const saver = makeSaver(game, { weapons, pickups, sky, player, health, ui, dimension, getState: () => state }); game.saver = saver;
  __T('saver');
  const DEATH = { tiger: 'Mauled by a tiger', bear: 'Mauled by a bear', elephant: 'Trampled by an elephant', lava: 'You fell into the volcano', trex: 'Eaten by a Tyrannosaurus', raptor: 'Torn apart by raptors', trike: 'Gored by a Triceratops', steg: 'Struck by a Stegosaurus', wolf: 'Torn apart by wolves', wraith: 'The dark took you', blast: 'Blown up by a grenade' };
  // how hard each creature throws the player when it connects (m/s)
  const KB = { wolf: 2.5, tiger: 5, bear: 9, elephant: 24, trex: 32, raptor: 3.5, trike: 22, steg: 19, wraith: 1.5, blast: 16 };   // a bite staggers you; only the giants and blasts throw you
  function hurtPlayer(dmg, ax, az, kind, how) {
    if (game.dead || game.cine || health.inv > 0 || state !== 'playing') return;
    if (heli.seated && heli.alt > 4) return;               // nothing on the ground can reach a helicopter in the air
    const inVeh = !!player.seated, god = game.mode === 'open', kb = KB[kind] || 11;
    weapons.cancelUse();
    const dx = player.pos.x - ax, dz = player.pos.z - az, d = Math.hypot(dx, dz) || 1;
    if (god) { health.inv = 0.6; health.flash = Math.max(health.flash, 0.25); audio.thud(0.7); }
    else {
      if (inVeh) dmg *= 0.55;
      if (kind !== 'fall' && kind !== 'blast') dmg *= (game.diff ? game.diff.dmg : 1);
      dmg = weapons.absorb(dmg);
      health.hp = Math.max(0, health.hp - dmg); health.since = 0; health.inv = how ? 0.45 : 0.9; health.flash = 1;
      audio.hurt(clamp(dmg / 30, 0.35, 1.2));
    }
    if (inVeh) vehicles.knock(ax, az, kb * 0.65);
    else {
      const k = kind === 'blast' ? 1 : 1.0; player.vel.x += dx / d * kb * k; player.vel.z += dz / d * kb * k; if (kb > 12) { player.vel.y = Math.max(player.vel.y, 4.2 + kb * 0.14); player.grounded = false; } player.stun = kb > 12 ? 0.4 + kb * 0.012 : 0.12;
      player.pitch = clamp(player.pitch + (kb > 12 ? 0.05 + kb * 0.004 : 0.015), -1.5, 1.5); game.shakeT = Math.max(game.shakeT || 0, 0.35 + kb * 0.01);
      if (how && !player.mount) {                         // a beast's blow is felt: the view is wrenched to the side it came from, and a pounce or a slam puts you on the ground
        const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw), side = (ax - player.pos.x) * rx + (az - player.pos.z) * rz > 0 ? 1 : -1, sw = how === 'swipeR' ? -1 : how === 'swipeL' ? 1 : -side;
        player.roll = (player.roll || 0) + sw * (how === 'slam' ? 0.3 : how === 'pounce' ? 0.26 : how === 'bite' ? 0.12 : 0.22);
        if ((how === 'slam' || how === 'pounce') && game.mood) { player.knockD = how === 'slam' ? 1.15 : kind === 'raptor' || kind === 'wolf' ? 0.75 : 1.3; player.knockT = player.knockD; player.knockS = sw; player.stun = Math.max(player.stun || 0, 0.75); }
        game.shakeT = Math.max(game.shakeT || 0, how === 'slam' ? 0.75 : how === 'pounce' ? 0.6 : 0.45); combat.slowT = Math.max(combat.slowT, how === 'bite' ? 0.2 : 0.4);
      }
    }
    if (!god && health.hp <= 0) die(kind);
  }
  function die(kind) {
    story.onDeath(); haunt.hide();
    game.dead = true; health.deadT = 0; $('deadT').textContent = DEATH[kind] || 'You were hurt too badly';
    $('dead').classList.add('show'); player.keys.clear(); vehicles.exit(true); heli.exit(true); audio.hurt(1.5); weapons.setTrigger(false);
  }
  function respawn() {
    game.dead = false; health.hp = health.max; health.inv = 2; health.hinted = false; $('dead').classList.remove('show');
    shop.revive();       // you come round rested: stamina back to a working level and at least one ration in the bag, so death never leaves you starving with no way to eat
    const rs = story.respawnSpot();
    if (rs) { game.tele(rs.x, rs.z, rs.dim, 0); wraiths.reset(); animals.calm(); ui.say('You come to, a little way from where you fell.', 3200, 'nar'); weapons.onDeath(); return; }
    if (dimension.dim) { dimension.setDim(0, true); game.forceTerrain = 1; for (const f of fields) f.update(cab.x, cab.z, true); }
    const x = cab.x + Math.cos(cab.yaw) * 9, z = cab.z + Math.sin(cab.yaw) * 9;
    player.teleport(x, z, Math.atan2(-(cab.x - x), -(cab.z - z))); player.pitch = 0; player.vel.set(0, 0, 0); animals.calm(); wraiths.reset();
    ui.say('You wake up beside the old cabin. Keep your distance from the wild animals.', 3600, 'nar'); weapons.onDeath();
  }
  animals.hurt = hurtPlayer; dinos.hurt = hurtPlayer; game.hurt = hurtPlayer;
  dinos.onAlert = (a) => { if (alertCool > 0) return; const m = a.kind === 'trex' ? 'A Tyrannosaurus has spotted you. RUN!' : a.kind === 'raptor' ? 'Raptors! They hunt in packs. Keep moving!' : ''; if (m) { alertCool = 7; ui.toast(m, 3600); } };
  let alertCool = 0;
  const ALERT = { tiger: 'A tiger has spotted you. Back away or run!', bear: 'A bear rears up. Do not go any closer!', elephant: 'An elephant trumpets a warning. Keep your distance!' };
  animals.onAlert = (a) => {
    if (a.kind === 'wolf' && howlCool <= 0) { howlCool = 12; audio.call('howl', 6, 0); ui.toast('Wolves! They have your scent — get ready.', 3600); }   // you hear the pack before it reaches you
    if (alertCool > 0 || !ALERT[a.kind]) return; alertCool = 7; ui.toast(ALERT[a.kind], 3600);
  };
  player.onStep = (s, k, c) => audio.step(s, k, c);
  player.onLand = (v, s) => audio.land(v, s);
  player.onSplash = (v) => audio.splash(v);
  player.onLockChange = (locked) => { if (!locked && state === 'playing') pause(); else if (locked && state === 'playing') document.documentElement.style.cursor = 'none'; };
  let lockWarned = false;
  const framed = (() => { try { return window.self !== window.top; } catch (_) { return true; } })();
  const lockMsg = framed
    ? 'Mouse capture is blocked in this preview. Move the cursor out of the centre ring to turn, or open the game file in Chrome for full mouse look.'
    : 'Your browser did not allow mouse capture. Click the game to retry, or move the cursor out of the centre ring to turn.';
  player.onLockFail = () => {
    if (state === 'playing') document.documentElement.style.cursor = 'crosshair';
    if (lockWarned) return; lockWarned = true;
    ui.sayNow(lockMsg, 9000);
  };
  player.onTap = () => { if (state !== 'playing') return; weapons.setTrigger(true); setTimeout(() => weapons.setTrigger(false), 95); };

  // ------------------------------------------------------------------ state machine
  let state = 'ready'; game.getState = () => state;
  // build the island's shaders in the background while the title is up (parallel compile where the browser has it), so pressing Start does not freeze
  try { warmIn(() => { if (renderer.compileAsync) renderer.compileAsync(scene, camera).catch(() => {}); }); } catch (e) { /* older three */ }
  const hideHUD = () => $('hud').classList.toggle('off');
  // Story: mortal, no flying, a fixed clock, supplies are used by hand from the bag, and the quest drives everything.
  // Open World: immortal, fly + time + weather + teleport, a full loadout, no objectives.
  function applyMode(m) {
    const open = m === 'open'; game.mode = m; document.body.dataset.mode = m;
    player.canFly = open; if (!open && player.mode === 'fly') player.setMode('walk');
    weapons.autoEquip = open; weapons.god = open;
    story.setEnabled(!open); $('mSub').textContent = open ? 'Open World · immortal, free to roam' : 'Story Mode · The Crash';
    if (open) { health.hp = health.max; ui.setObjective(''); }
  }
  game.applyMode = applyMode;
  function enter() {
    (window.__marks = window.__marks || []).push(['enter', Math.round(performance.now())]); phase = 'entered'; stopTitle(); (window.__marks).push(['titleStopped', Math.round(performance.now())]);
    $('intro').style.display = 'none'; $('hud').classList.remove('off'); $('touch').classList.toggle('hidden', !isTouch);
    const T0 = performance.now(); applyMode(selMode); const T1 = performance.now();
    bag.makeIcons(); weapons.touch(); const T2 = performance.now(); setTimeout(() => { window.__enterMs = Object.assign(window.__enterMs || {}, { mode: Math.round(T1 - T0), icons: Math.round(T2 - T1), firstFrame: Math.round(performance.now() - T2) }); }, 0);
    audio.start(); state = 'playing'; player.active = true; if (!isTouch) player.requestLock();
    const sv = startKind === 'continue' ? Saves.read(selMode) : null;
    const Tb = performance.now();
    if (selMode === 'story') { story.begin(); window.__enterMs = Object.assign(window.__enterMs || {}, { begin: Math.round(performance.now() - Tb) }); }
    else {
      sky.setHours(10); sky.setWeather(0); if (!sv) weapons.giveAll(); if (heli.repair) heli.repair();
      ui.toast('Open World: you cannot die. G fly · Tab bag · N map · T / [ ] time · K rain', 6000, true);
    }
    if (sv && saver.apply(sv)) ui.toast('Saved game loaded', 2400, true);
    saver.mode = selMode; saver.enabled = true; saver.t = 0;
    document.documentElement.style.cursor = 'none'; ui.tipsT = 0; (window.__marks).push(['enterEnd', Math.round(performance.now())]); requestAnimationFrame(() => (window.__marks).push(['raf1', Math.round(performance.now())]));
  }
  enterGame = enter;
  // the slow one-off parts of entering (item pictures, the weapon models' first draw) can be done ahead, under the loading bar
  game.preEnter = () => { try { const T = performance.now(); bag.makeIcons(); weapons.touch(); window.__preEnterMs = Math.round(performance.now() - T); } catch (e) { /* done on entering instead */ } };
  function syncMenu() {
    { const n = $('lockNote'); const on = !isTouch && player.dragMode && !player.locked; n.style.display = on ? 'block' : 'none'; if (on) n.textContent = lockMsg + ' Arrow keys, or holding the button and dragging, also turn.'; }
    $('sTime').value = sky.hours; $('vTime').textContent = fmtH(sky.hours);
    $('sSens').value = player.sens; $('vSens').textContent = player.sens.toFixed(2);
    $('sFov').value = player.baseFov; $('vFov').textContent = Math.round(player.baseFov) + '°';
    $('sVol').value = audio.vol; $('vVol').textContent = Math.round(audio.vol * 100) + '%';
    $('sDist').value = renderDist; $('vDist').textContent = renderDist >= 1800 ? 'Max' : renderDist + ' m';
    $('sScale').value = userPR; $('vScale').textContent = userPR.toFixed(2) + '×';
    $('sGrass').value = grass.shared.uDensity.value; $('vGrass').textContent = Math.round(grass.shared.uDensity.value * 100) + '%';
    seg('segSpeed', sky.paused ? 0 : Math.round(sky.speed * 60)); seg('segWeather', sky.weatherTarget < 0.3 ? 0 : sky.weatherTarget < 0.8 ? 0.55 : 1); seg('segShadow', sky.shadows === false ? 0 : 1); seg('segFx', post.on ? 1 : 0); seg('segHud', ui.full ? 1 : 0); seg('segHorror', haunt.level); seg('segMusic', Settings.get('music', 1)); seg('segMood', Settings.get('mood', 1)); seg('segAmbient', audio.ambient ? 1 : 0);
  }
  // render distance: far terrain chunks and vegetation are dropped and the fog thickens to hide the edge
  let renderDist = 1800;
  { const d = Settings.get('dist', 1800); if (d >= 350 && d <= 1800) renderDist = d; }
  function setDist(R) {
    renderDist = R; terrain.setFar(R); for (const f of fields) f.setMaxDist(R); sky.rdFog = R >= 1800 ? 1 : Math.pow(1800 / R, 1.5); game.forceTerrain = 1;
    Settings.set('dist', R);
  }
  game.setDist = setDist; if (renderDist < 1800) setDist(renderDist);
  function seg(id, v) { document.querySelectorAll('#' + id + ' button').forEach((b) => b.classList.toggle('on', Math.abs(parseFloat(b.dataset.v) - v) < 0.01)); }
  const fmtH = (h) => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  function pause() {
    if (state !== 'playing') return;
    state = 'paused'; player.active = false; player.keys.clear(); document.documentElement.style.cursor = '';
    if (document.pointerLockElement) document.exitPointerLock();
    syncMenu(); $('menu').classList.remove('hidden'); audio.suspend(true); if (ui.voHold) ui.voHold(true); saver.save();
  }
  function resume() {
    if (state === 'playing') return;
    if (state === 'map') { shop.close(); ui.toggleMap(false); $('journal').classList.add('hidden'); story.hideEnding(); bag.hide(); }
    state = 'playing'; player.active = true; $('menu').classList.add('hidden'); audio.suspend(false); if (ui.voHold) ui.voHold(false); document.documentElement.style.cursor = 'none';
    if (!isTouch) player.requestLock();
  }
  game.resume = resume; game.enter = enter; game.pause = pause;
  // in the story he has no map and no compass until he finds them on the control-room desk
  const noMap = () => game.mode === 'story' && story && story.st && !story.st.compass;
  function openMap() { if (state !== 'playing') return; if (noMap()) { ui.sayNow('No map. No compass. Not yet.', 2600, 'think'); return; } state = 'map'; player.active = false; player.keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); document.documentElement.style.cursor = ''; ui.toggleMap(true); }
  function openJournal() { if (state !== 'playing') return; state = 'map'; player.active = false; player.keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); document.documentElement.style.cursor = ''; story.renderJournal(); $('journal').classList.remove('hidden'); }
  function openShop(at) { if (state !== 'playing' || game.dead) return; at = at || homestead.near(); if (!at) { ui.toast('Nothing to trade out here. The stations are in the homestead by the cabin.', 3400); return; } state = 'map'; player.active = false; player.keys.clear(); weapons.setTrigger(false); weapons.setAim(false); if (document.pointerLockElement) document.exitPointerLock(); document.documentElement.style.cursor = ''; shop.open(at); }
  game.openShop = openShop; game.resume = () => resume();
  // a cutscene freezes play exactly like the map does, and gives control back when it ends
  game.holdForCut = (on) => { if (on) { if (state === 'playing') { state = 'map'; player.active = false; player.keys.clear(); weapons.setTrigger(false); weapons.setAim(false); if (document.pointerLockElement) document.exitPointerLock(); } } else if (state === 'map' && !shop.isOpen && !bag.shown) resume(); };
  const cuts = makeCutscenes(game); game.cuts = cuts;
  __T('cuts');
  function openBag() { if (state !== 'playing' || game.dead) return; state = 'map'; player.active = false; player.keys.clear(); weapons.setTrigger(false); weapons.setAim(false); if (document.pointerLockElement) document.exitPointerLock(); document.documentElement.style.cursor = ''; bag.open(); }
  bag.onClose(() => { if (state === 'map') resume(); });
  game.closeOverlay = resume; game.openBag = openBag;
  let endingPending = false;
  game.openEnding = () => { endingPending = true; };
  let shotUrl = null;
  function showShot() {
    post.render(scene, camera, null, 0);
    canvas.toBlob((b) => { if (!b) return; if (shotUrl) URL.revokeObjectURL(shotUrl); shotUrl = URL.createObjectURL(b); $('shotImg').src = shotUrl; $('shot').classList.remove('hidden'); }, 'image/png');
  }
  function closeShot() {
    $('shot').classList.add('hidden'); $('shotImg').removeAttribute('src'); if (shotUrl) { URL.revokeObjectURL(shotUrl); shotUrl = null; }
    if (state === 'map') resume();
  }
  function photo() { if (state === 'playing') { state = 'map'; player.active = false; player.keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); document.documentElement.style.cursor = ''; } showShot(); }
  $('shot').addEventListener('click', closeShot);
  canvas.addEventListener('click', () => { if (state === 'playing' && !player.locked && !isTouch) player.requestLock(); });
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.code;
    if (!$('shot').classList.contains('hidden')) { if (k === 'Escape' || k === 'KeyP') closeShot(); return; }
    if (k === 'Escape') { if (state === 'playing') pause(); else if (state === 'paused') resume(); else if (state === 'map') resume(); return; }
    if (k === 'Tab') { e.preventDefault(); if (state === 'playing') openBag(); else if (state === 'map' && bag.shown) resume(); return; }
    if (cuts.active) return;
    if (k === 'KeyU') { if (state === 'playing') openShop(); else if (state === 'map' && shop.isOpen) resume(); return; }
    if (state === 'map') { if (bag.shown) { if (k.startsWith('Digit')) { weapons.key(k, game); bag.render(); } return; } if (k === 'KeyN' || k === 'KeyJ') resume(); return; }
    if (state === 'paused') return;
    if (state !== 'playing') return;
    if (!game.dead && !(player.seated && k === 'KeyR')) weapons.key(k, game);
    if (k === 'KeyN') openMap();
    else if (k === 'KeyT' && game.mode === 'open') { sky.paused = !sky.paused; ui.toast(sky.paused ? 'Time frozen' : 'Time flowing'); }
    else if (k === 'BracketLeft' && game.mode === 'open') { sky.setHours(sky.hours - 1); ui.toast('Time ' + fmtH(sky.hours)); }
    else if (k === 'BracketRight' && game.mode === 'open') { sky.setHours(sky.hours + 1); ui.toast('Time ' + fmtH(sky.hours)); }
    else if (k === 'KeyK' && !player.seated && game.mode === 'open') { sky.setWeather(sky.weatherTarget < 0.5 ? 1 : 0); ui.toast(sky.weatherTarget > 0.5 ? 'Rain rolling in…' : 'Skies clearing…'); }
    else if (k === 'KeyH') hideHUD();
    else if (k === 'KeyP') photo();
    else if (k === 'KeyQ' && !player.seated) shove();
    else if (k === 'KeyJ' && game.mode === 'story') openJournal();
    else if (k === 'KeyY' && game.mode === 'story') story.cycle();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  __T('keys');
  addEventListener('pagehide', () => saver.save());
  // firing: left mouse (pointer locked) or the on-screen FIRE button
  addEventListener('mousedown', (e) => {
    if (state !== 'playing' || isTouch) return;
    if (e.button === 0 && player.locked) weapons.setTrigger(true);
    else if (e.button === 2 && (player.locked || e.target === canvas)) { if (player.locked) weapons.setAim(true); else weapons.setTrigger(true); }
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) weapons.setTrigger(false); else if (e.button === 2) { weapons.setAim(false); if (!player.locked) weapons.setTrigger(false); } });
  addEventListener('wheel', (e) => { if (state === 'playing' && player.locked && !player.seated && !game.dead && weapons.has()) weapons.cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });
  canvas.addEventListener('contextmenu', (e) => { if (state === 'playing') e.preventDefault(); });
  { const tf = $('tFire'); tf.addEventListener('pointerdown', (e) => { e.preventDefault(); weapons.setTrigger(true); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) tf.addEventListener(ev, () => weapons.setTrigger(false)); }

  // touch / click shortcuts on the HUD: weapon cards, medkit and bandage chips, the bag button
  $('slots').addEventListener('click', (e) => { const i = [...$('slots').children].indexOf(e.target.closest('i')); if (i >= 0 && state === 'playing' && !game.dead) weapons.key('Digit' + (i + 1), game); });
  $('supM').addEventListener('click', () => { if (state === 'playing' && !game.dead) weapons.key('KeyM', game); });
  $('supB').addEventListener('click', () => { if (state === 'playing' && !game.dead) weapons.key('KeyB', game); });
  $('tBag').addEventListener('click', () => { if (state === 'playing') openBag(); });

  // menu wiring
  const on = (id, fn) => $(id).addEventListener('input', (e) => fn(parseFloat(e.target.value)));
  on('sTime', (v) => { sky.setHours(v); $('vTime').textContent = fmtH(v); });
  on('sSens', (v) => { Settings.set('sens', v); player.sens = v; $('vSens').textContent = v.toFixed(2); });
  on('sFov', (v) => { Settings.set('fov', v); player.baseFov = v; $('vFov').textContent = Math.round(v) + '°'; });
  on('sVol', (v) => { Settings.set('vol', v); audio.setVolume(v); $('vVol').textContent = Math.round(v * 100) + '%'; });
  on('sDist', (v) => { setDist(v); $('vDist').textContent = v >= 1800 ? 'Max' : v + ' m'; });
  on('sScale', (v) => { Settings.set('scale', v); userPR = v; applyPR(); $('vScale').textContent = v.toFixed(2) + '×'; });
  on('sGrass', (v) => { Settings.set('grass', v); grass.shared.uDensity.value = v; $('vGrass').textContent = Math.round(v * 100) + '%'; });
  const segOn = (id, fn) => document.querySelectorAll('#' + id + ' button').forEach((b) => b.addEventListener('click', () => { fn(parseFloat(b.dataset.v)); seg(id, parseFloat(b.dataset.v)); }));
  segOn('segSpeed', (v) => { sky.paused = v === 0; if (v) sky.speed = v / 60; });
  segOn('segWeather', (v) => { sky.setWeather(v); });
  segOn('segShadow', (v) => { Settings.set('shadow', v); sky.shadows = v === 1; });
  segOn('segFx', (v) => { Settings.set('fx', v); post.on = v === 1; });
  segOn('segHud', (v) => { ui.setFull(v === 1); Settings.set('hud', v); });
  segOn('segAmbient', (v) => { Settings.set('ambient', v); audio.setAmbient(v === 1); ui.toast(v ? 'Nature sounds on' : 'Nature sounds off'); });
  // Mode: Peaceful = bright, calm music, nothing scary. Medium = music plus a tense drone when predators close in.
  // Horror = no music at all, darker light and thicker haze, nature sounds, the drone, and the haunt events.
  const applyMood = (say) => {
    const m = Number(Settings.get('mood', 1)); game.mood = m;
    // the three modes are not only a mix of sound: each one changes how hard you are hit, how far the animals notice you, how they press an attack, how much it rains and what walks at night
    const D = game.diff = [{ name: 'Peace', dmg: 0.55, sense: 0.5, fury: 0, rain: 0.35, wSpeed: 0.85 }, { name: 'Normal', dmg: 1, sense: 1, fury: 1, rain: 1, wSpeed: 1 }, { name: 'Horror', dmg: 1.35, sense: 1.35, fury: 2, rain: 2.8, wSpeed: 1.28 }][m] || { dmg: 1, sense: 1, fury: 1, rain: 1, wSpeed: 1 };
    animals.sense = dinos.sense = D.sense; animals.fury = dinos.fury = D.fury; sky.moodRain = D.rain; wraiths.speedK = D.wSpeed; document.body.dataset.mood = m;
    if (say && m === 2 && sky.weatherTarget < 0.3) sky.setWeather(0.85);
    for (const id of ['segMood', 'segMoodT']) document.querySelectorAll('#' + id + ' button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === m));
    { const b = document.querySelector('#segMoodT button[data-v="' + m + '"]'), dd = document.getElementById('tmoodD'); if (b && dd) dd.textContent = b.title; }
    audio.setMusic(m < 2 && Settings.get('music', 1) === 1); audio.setAmbient(m === 2 || Settings.get('ambient', 0) === 1);
    sky.moodExpo = m === 0 ? 1.1 : m === 2 ? 0.66 : 1; sky.moodFog = m === 2 ? 1.7 : 1;
    haunt.setLevel(m === 2 ? 1 : m === 0 ? 0 : Number(Settings.get('horror', 0)));
    if (say) ui.toast(['Peace: calm music, clear skies, animals keep their distance and hit softly. Nothing walks at night.', 'Normal: music, real danger. Predators press their attacks and the dead walk after dark.', 'Horror: no music. Storms, thick dark, the dead come faster and earlier, and everything hits harder. Listen.'][m] || '', 4200);
  };
  game.applyMood = applyMood;
  segOn('segMood', (v) => { Settings.set('mood', v); applyMood(true); });
  segOn('segMusic', (v) => { Settings.set('music', v); applyMood(false); ui.toast(v ? 'Music on' : 'Music off'); });
  applyMood(false);
  audio.setAmbient(Settings.get('ambient', 0) === 1);
  ui.setFull(Settings.get('hud', 1) === 1);
  // settings the player picked earlier (title screen or pause menu)
  if (Settings.has('vol')) audio.setVolume(Settings.get('vol'));
  if (Settings.has('sens')) player.sens = Settings.get('sens');
  if (Settings.has('fov')) player.baseFov = Settings.get('fov');
  if (Settings.has('scale')) { userPR = Settings.get('scale'); applyPR(); }
  if (Settings.has('grass')) grass.shared.uDensity.value = Settings.get('grass');
  if (Settings.has('shadow')) sky.shadows = Settings.get('shadow') === 1;
  if (Settings.has('horror')) haunt.setLevel(Settings.get('horror')); applyMood(false);
  $('bResume').addEventListener('click', resume); $('bResumeTop').addEventListener('click', resume);
  $('bBag').addEventListener('click', () => { resume(); setTimeout(openBag, 30); });
  $('bMode').addEventListener('click', () => { saver.save(); const u = new URL(location.href); u.search = ''; location.href = u.toString(); });
  segOn('segHorror', (v) => { Settings.set('horror', v); haunt.setLevel(v); ui.toast(v ? 'Horror events: ' + (v < 1 ? 'mild' : 'full') : 'Horror events off'); });
  $('bJournal').addEventListener('click', () => { resume(); setTimeout(openJournal, 30); });
  $('bMap').addEventListener('click', () => { resume(); setTimeout(openMap, 30); });
  { let armed = 0; $('bStory').addEventListener('click', (e) => { if (!armed) { armed = 1; e.target.textContent = 'Click again to confirm'; setTimeout(() => { armed = 0; e.target.textContent = 'Restart story'; }, 3500); } else { armed = 0; e.target.textContent = 'Restart story'; story.reset(); resume(); ui.toast('Story restarted'); } }); }
  $('quest').addEventListener('click', () => { if (state === 'playing' && game.mode === 'story') openJournal(); });
  $('eKeep').addEventListener('click', () => resume());
  $('eAgain').addEventListener('click', () => { story.reset(); resume(); });
  $('eCred').addEventListener('click', () => rollCredits());
  $('bPhoto').addEventListener('click', showShot);
  $('bTele').addEventListener('click', () => {
    const x = cab.x + Math.cos(cab.yaw) * 9, z = cab.z + Math.sin(cab.yaw) * 9;
    vehicles.exit(true); if (dimension.dim) { dimension.setDim(0, true); game.forceTerrain = 1; for (const f of fields) f.update(x, z, true); } player.teleport(x, z, Math.atan2(-(cab.x - x), -(cab.z - z))); player.pitch = 0; resume();
  });
  if (isTouch) { $('mini').style.pointerEvents = 'auto'; $('mini').addEventListener('click', () => { if (state === 'playing') story.cycle(); }); }   // touch: tap the minimap to switch the tracked goal
  if (isTouch) { // touch: tap the clock for the menu
    $('clock').style.pointerEvents = 'auto'; $('clock').addEventListener('click', pause);
    // on a phone the clock is hidden to make room: a pause button in the corner does the same
    $('tMenu').addEventListener('pointerdown', (e) => { e.preventDefault(); if (state === 'playing') pause(); });
    // the torch (T / F on a keyboard)
    $('tTorch').addEventListener('pointerdown', (e) => { e.preventDefault(); if (state !== 'playing' || game.dead || player.seated) return; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', key: 'f' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF', key: 'f' })); });
    // the use prompt (push the door, board the helicopter, ride, chop ...): tapping it presses the key it names; held for as long as the finger stays
    { const pr = $('prompt'); pr.style.pointerEvents = 'auto'; let held = null;
      const release = () => { if (held) { dispatchEvent(new KeyboardEvent('keyup', { code: held, key: held === 'Enter' ? 'Enter' : held.slice(3).toLowerCase() })); held = null; } };
      pr.addEventListener('pointerdown', (e) => { e.preventDefault(); if (state !== 'playing' || pr.classList.contains('hidden')) return; release(); const k = pr.dataset.key || 'E'; held = k === 'Q' ? 'KeyQ' : /enter/i.test(k) ? 'Enter' : 'KeyE';
        dispatchEvent(new KeyboardEvent('keydown', { code: held, key: held === 'Enter' ? 'Enter' : held.slice(3).toLowerCase() })); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) pr.addEventListener(ev, release); }
    // push back an animal that is on you (Q on a keyboard)
    $('tPush').addEventListener('pointerdown', (e) => { e.preventDefault(); if (state === 'playing') shove(); });
    // the food line under the stamina bar: tap it to eat
    { const fh = $('foodHint'); if (fh) { fh.style.pointerEvents = 'auto'; fh.addEventListener('click', () => { if (state === 'playing' && !game.dead && game.shop && game.shop.eat) game.shop.eat(); }); } }
  }

  addEventListener('resize', () => { applyPR(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

  // ------------------------------------------------------------------ frame
  const teal = new THREE.Color(0.03, 0.2, 0.22);
  let wet = 0, perfT = 0, perfN = 0, caveAmt = 0;
  __T('pre-rain')
  const envV = { night: 0, day: 1, wet: 0 }, rainFx = makeRain(scene), trail = makeTrail(scene, groundH), roads = makeRoads(scene, world, groundH, [story.wreck && { x: story.wreck.x, z: story.wreck.z, r: 70 }]); game.roads = roads;
  __T('rain-trail-roads');
  // ---- the survivor's body, seen in third-person view: the same model as the opening, walking when you walk
  // Two copies of him: the whole body, which is what third-person view shows and what casts his shadow on the ground in first
  // person too (drawn into the shadow map only), and a headless, armless one that first person sees when you look down at
  // your chest, legs and feet (the gun's own arms are the arms).
  const _seat = new THREE.Vector3(), _hip = new THREE.Vector3();
  const _bq = new THREE.Quaternion(), _ry90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), _bf = new THREE.Vector3(), _bl = new THREE.Vector3(), _tg = new THREE.Vector3(), _a0 = new THREE.Vector3(), _a1 = new THREE.Vector3(), _aq = new THREE.Quaternion(), _apq = new THREE.Quaternion();
  /** swing a bone (about its own joint) so that the end of its chain points at a spot in the world */
  function aimBone(bone, end, tgt) { if (!bone || !end) return; bone.getWorldPosition(_a0); end.getWorldPosition(_a1).sub(_a0).normalize(); _hip.copy(tgt).sub(_a0).normalize(); _aq.setFromUnitVectors(_a1, _hip); bone.parent.getWorldQuaternion(_apq); bone.quaternion.premultiply(_apq).premultiply(_aq).premultiply(_apq.invert()); bone.updateMatrixWorld(true); }
  const avatar = { g: null, v: null, rigs: [], ph: 0, mode: '' }; player.groundAt = groundH; game.avatar = avatar;
  const BONES = ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'Spine', 'Neck'];
  const rigOf = (g) => { const B = g.userData.B, base = {}; for (const k of BONES) if (B[k]) base[k] = B[k].quaternion.clone(); return { g, B, base }; };
  loadPeople(['male_adult_01']).then(() => {
    const g = person('male_adult_01', { pose: 'stand', soldier: 'a' }), v = person('male_adult_01', { pose: 'stand', soldier: 'a' });      // Rana, in uniform if (!g) return;
    g.visible = false; g.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.frustumCulled = false; n.userData.mat = n.material; n.userData.ghost = [].concat(n.material).map((m) => { const c = m.clone(); c.colorWrite = false; c.depthFunc = THREE.NeverDepth; return c; }); if (!Array.isArray(n.material)) n.userData.ghost = n.userData.ghost[0]; } });
    scene.add(g); avatar.g = g; avatar.rigs.push(rigOf(g));
    // a skinned body does not reach the shadow map here, so his shadow comes from plain capsules hung on his bones (drawn into
    // the shadow map only): it walks, rides and turns with him
    { const B = g.userData.B, ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthFunc: THREE.NeverDepth }), wp = (k) => B[k] && B[k].getWorldPosition(new THREE.Vector3()), Y = new THREE.Vector3(0, 1, 0);
      g.position.set(0, 0, 0); g.updateMatrixWorld(true);
      const seg = (k0, a, b, r) => { if (!a || !b || !B[k0]) return; const d = b.clone().sub(a), L = d.length(); const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.02, L - r), 3, 8), ghost); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, d.normalize()); m.castShadow = true; m.frustumCulled = false; m.layers.set(3); scene.add(m); m.updateMatrixWorld(true); B[k0].attach(m); };
      const head = wp('Head'); seg('Spine', wp('Hips'), wp('Neck'), 0.2); seg('Neck', wp('Neck'), head, 0.06); if (head) seg('Head', head, head.clone().add(new THREE.Vector3(0, 0.22, 0)), 0.13);
      for (const sd of ['Left', 'Right']) { seg(sd + 'Arm', wp(sd + 'Arm'), wp(sd + 'ForeArm'), 0.055); seg(sd + 'ForeArm', wp(sd + 'ForeArm'), wp(sd + 'Hand'), 0.045); seg(sd + 'UpLeg', wp(sd + 'UpLeg'), wp(sd + 'Leg'), 0.1); seg(sd + 'Leg', wp(sd + 'Leg'), wp(sd + 'Foot'), 0.075); const f = wp(sd + 'Foot'); if (f) seg(sd + 'Foot', f, f.clone().add(new THREE.Vector3(0, -0.06, 0.16)), 0.045); }
      g.traverse((n) => { if (n.isSkinnedMesh) n.castShadow = false; });
      sky.sun.shadow.camera.layers.enable(3); }      // the capsules live on layer 3, which only the sun's shadow pass sees: thirteen draws a frame saved
    if (v) { v.visible = false; const VB = v.userData.B; for (const k of ['Head', 'Neck', 'LeftArm', 'RightArm']) if (VB[k]) VB[k].scale.setScalar(0.001); v.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.receiveShadow = true; n.frustumCulled = false; } }); scene.add(v); avatar.v = v; avatar.rigs.push(rigOf(v)); }
    // he loads after the island's shaders were built: build his now, quietly, so the first look at him (the wake) does not stall the frame
    globalThis.__warmObj(g); if (v) globalThis.__warmObj(v);
  });
  function updateAvatar(dt) {
    weapons.hideView = (player.thirdK || 0) > 0.5 || !!game.cine || !!game.filmOn || !!game.wakeHold;
    const g = avatar.g; if (!g) return;
    const bikeV = player.seated && player.seated.kind === 'bike' && vehicles.thirdCam() ? player.seated : null;
    const carV = player.seated && (player.seated.kind === 'jeep' || player.seated.kind === 'truck') && player.seated.driver && vehicles.thirdCam() ? player.seated : null;
    const on = (!player.seated || bikeV || carV) && !game.cine && !game.filmOn && state !== 'ready' && player.mode !== 'fly' && player.mode !== 'swim' && !(player.thirdK > 0.02 && player.thirdK < 0.5) && !game.dead;
    const third = (player.thirdK || 0) > 0.5 || !!bikeV || !!carV || (!!game.wakeCam && !(game.wakeCam.fp > 0.93)), mode = !on ? 'off' : third ? 'third' : 'first';
    if (mode !== avatar.mode) { avatar.mode = mode; g.visible = mode !== 'off'; g.traverse((n) => { if (n.isMesh && n.userData.mat) { n.material = mode === 'first' ? n.userData.ghost : n.userData.mat; n.visible = mode !== 'first'; } }); }      // (in first person the body itself draws nothing at all: it is not drawn; its shadow comes from the capsules)
    const look = mode === 'first' && (player.crouch || 0) < 0.15 && !player.mount;      // the body you see when you look down
    if (avatar.v) avatar.v.visible = look;
    if (mode === 'off') return;
    const sp = Math.hypot(player.vel.x, player.vel.z), run = clamp(sp / 6.5, 0, 1); avatar.ph += dt * (5 + sp * 1.1) * (sp > 0.3 ? 1 : 0);
    const rid = player.mount;
    for (const R of avatar.rigs) {
      const G = R.g, B = R.B; if (!G.visible) continue; const back = G === avatar.v ? 0.24 : 0;
      G.position.set(player.pos.x - (rid ? Math.cos(rid.h) * 0.32 : 0) + Math.sin(player.yaw) * back, player.pos.y - player.eye + (rid ? 0.86 : 0), player.pos.z - (rid ? Math.sin(rid.h) * 0.32 : 0) + Math.cos(player.yaw) * back); G.rotation.set(0, rid ? -rid.h + Math.PI / 2 : player.yaw + Math.PI, 0); G.updateMatrixWorld(true);
      for (const k in R.base) B[k].quaternion.copy(R.base[k]);
      if (game.wakePose != null && game.wakeCam) {
        // waking in the grass: on his back, then sitting up, then a crouch, then on his feet. Four poses, blended.
        const k = game.wakePose, K = [[-0.84, 0, 0.12, -1.45, 0.15, 0.25], [-0.8, -1.25, 0.3, -0.32, -0.1, 0.5], [-0.31, -1.8, 1.5, 0.5, -0.4, -0.5], [0, 0, 0, 0, 0, 0]], T = [0, 0.4, 0.72, 1];
        let i = 0; while (i < 2 && k > T[i + 1]) i++; const u0 = clamp((k - T[i]) / (T[i + 1] - T[i]), 0, 1), u = u0 * u0 * (3 - 2 * u0), P = K[i].map((v, j) => v + (K[i + 1][j] - v) * u);
        if (k < 0.98) P[3] += Math.sin(performance.now() / 1000 * 2.3) * 0.022 * (1 - k); G.position.y += P[0]; G.updateMatrixWorld(true); G.getWorldQuaternion(_bq); _bl.set(1, 0, 0).applyQuaternion(_bq);
        turn(B.Spine, _bl.x, _bl.y, _bl.z, P[3]); if (B.Neck) turn(B.Neck, _bl.x, _bl.y, _bl.z, P[4]);
        for (const [side, sg] of [['Left', 1], ['Right', -1]]) { turn(B[side + 'UpLeg'], _bl.x, _bl.y, _bl.z, P[1] * (sg > 0 ? 1 : 0.93)); turn(B[side + 'Leg'], _bl.x, _bl.y, _bl.z, P[2] * (sg > 0 ? 1 : 0.9)); turn(B[side + 'Arm'], _bl.x, _bl.y, _bl.z, P[5]); turn(B[side + 'ForeArm'], _bl.x, _bl.y, _bl.z, P[5] * 0.5); }
        if (game.wakeLook != null && k > 0.3) { let dy = game.wakeLook - player.yaw; dy = clamp(Math.atan2(Math.sin(dy), Math.cos(dy)), -1.1, 1.1) * clamp((k - 0.3) / 0.3, 0, 1); avatar.lookS = (avatar.lookS || 0) + (dy - (avatar.lookS || 0)) * Math.min(1, dt * 2.2); if (B.Neck) turn(B.Neck, 0, 1, 0, avatar.lookS * 0.55); if (B.Head) turn(B.Head, 0, 1, 0, avatar.lookS * 0.3); turn(B.Spine, 0, 1, 0, avatar.lookS * 0.15); }
        G.updateMatrixWorld(true); continue;
      }
      if (carV) {
        // at the wheel of the jeep or the truck: the same man, sat where the stand-in driver was modelled, arms out to the wheel
        const F = carV.grp, bb = carV.driver.geometry.boundingBox; F.updateWorldMatrix(true, false);
        F.getWorldQuaternion(_bq); G.quaternion.copy(_bq).multiply(_ry90); F.getWorldPosition(G.position); G.updateMatrixWorld(true);
        _bf.set(1, 0, 0).applyQuaternion(_bq); _bl.set(0, 0, -1).applyQuaternion(_bq);
        turn(B.Spine, _bl.x, _bl.y, _bl.z, 0.06);
        for (const [side, sg] of [['Left', 1], ['Right', -1]]) { turn(B[side + 'UpLeg'], _bl.x, _bl.y, _bl.z, -1.42); turn(B[side + 'UpLeg'], _bf.x, _bf.y, _bf.z, sg * 0.1); turn(B[side + 'Leg'], _bl.x, _bl.y, _bl.z, 1.05); turn(B[side + 'Arm'], _bl.x, _bl.y, _bl.z, -1.0); turn(B[side + 'Arm'], 0, 1, 0, sg * -0.18); turn(B[side + 'ForeArm'], _bl.x, _bl.y, _bl.z, -0.45); }
        G.updateMatrixWorld(true);
        _seat.set((bb.min.x + bb.max.x) / 2 - 0.08, bb.min.y + 0.14, (bb.min.z + bb.max.z) / 2); F.localToWorld(_seat); B.Hips.getWorldPosition(_hip); G.position.add(_seat).sub(_hip); G.updateMatrixWorld(true);
        continue;
      }
      if (bikeV) {
        // on the dirt bike: the same man, hips on the seat, hands on the grips, boots on the pegs, leaning with the bike
        const F = bikeV.rider || bikeV.grp, SG = bikeV.steerG || bikeV.grp; bikeV.grp.updateWorldMatrix(true, true);
        F.getWorldQuaternion(_bq); G.quaternion.copy(_bq).multiply(_ry90); F.getWorldPosition(G.position); G.updateMatrixWorld(true);
        _bf.set(1, 0, 0).applyQuaternion(_bq); _bl.set(0, 0, -1).applyQuaternion(_bq);
        turn(B.Spine, _bl.x, _bl.y, _bl.z, 0.5); if (B.Neck) turn(B.Neck, _bl.x, _bl.y, _bl.z, -0.4);
        for (const [side, sg] of [['Left', 1], ['Right', -1]]) { turn(B[side + 'UpLeg'], _bl.x, _bl.y, _bl.z, -1.15); turn(B[side + 'UpLeg'], _bf.x, _bf.y, _bf.z, sg * 0.22); turn(B[side + 'Leg'], _bl.x, _bl.y, _bl.z, 1.5); turn(B[side + 'Arm'], _bl.x, _bl.y, _bl.z, -0.9); turn(B[side + 'ForeArm'], _bl.x, _bl.y, _bl.z, -0.35); }
        G.updateMatrixWorld(true);
        _seat.set(bikeV.rider ? -0.08 : RIDER.hip[0], bikeV.rider ? 0.03 : RIDER.hip[1] + 0.03, 0); F.localToWorld(_seat); B.Hips.getWorldPosition(_hip); G.position.add(_seat).sub(_hip); G.updateMatrixWorld(true);
        for (const [side, s] of [['Left', -1], ['Right', 1]]) {
          const o = bikeV.steerG ? 0 : 1; _tg.set(RIDER.grip[0] + RIDER.wrist[0] + o * BIKE.steerPivot[0], RIDER.grip[1] + RIDER.wrist[1] + o * BIKE.steerPivot[1], s * RIDER.grip[2]); SG.localToWorld(_tg);
          for (let it = 0; it < 5; it++) { aimBone(B[side + 'ForeArm'], B[side + 'Hand'], _tg); aimBone(B[side + 'Arm'], B[side + 'Hand'], _tg); }
          _tg.set(RIDER.peg[0] + RIDER.ankle[0], RIDER.peg[1] + RIDER.ankle[1], s * RIDER.peg[2]); bikeV.grp.localToWorld(_tg);
          for (let it = 0; it < 5; it++) { aimBone(B[side + 'Leg'], B[side + 'Foot'], _tg); aimBone(B[side + 'UpLeg'], B[side + 'Foot'], _tg); }
        }
        continue;
      }
      if (rid) {
        // in the saddle: knees out round the barrel, hands on the reins; at a gallop he crouches over the neck like a jockey
        const fx = Math.cos(rid.h), fz = Math.sin(rid.h), lx = fz, lz = -fx, pace = clamp(((rid.speed || 0) - 6) / 7, 0, 1);
        const SP = [0.08, 0.55, -0.35]; turn(B.Spine, lx, 0, lz, SP[0] + SP[1] * pace); if (B.Neck) turn(B.Neck, lx, 0, lz, SP[2] * pace);
        for (const [side, sg] of [['Left', 1], ['Right', -1]]) { turn(B[side + 'UpLeg'], lx, 0, lz, -1.05 - 0.25 * pace); turn(B[side + 'UpLeg'], fx, 0, fz, sg * 0.5); turn(B[side + 'Leg'], lx, 0, lz, 1.15 + 0.35 * pace); const AP = [-0.32, 0.12, -0.12, -0.95, 0.25]; turn(B[side + 'Arm'], lx, 0, lz, AP[0] + AP[1] * pace); turn(B[side + 'Arm'], fx, 0, fz, sg * AP[2]); turn(B[side + 'ForeArm'], lx, 0, lz, AP[3] + AP[4] * pace); }
        G.rotation.set(0, -rid.h + Math.PI / 2, 0); G.updateMatrixWorld(true);
        // seated on the horse's own back: its spine bone (it rises and falls with the stride), else the top of its body
        let seat = null; if (rid.model && rid.model.root) { if (rid._spine === undefined) { rid._spine = null; rid.model.root.traverse((n) => { if (!rid._spine && n.isBone && /^spine$/i.test(n.name)) rid._spine = n; }); } if (rid._spine && rid.model.root.visible) seat = rid._spine.getWorldPosition(_seat); }
        if (seat) { seat.y += 0.4; if (rid.mesh) { const my = rid.mesh.position.y, off = seat.y - my; rid._so = rid._so == null ? off : rid._so + (off - rid._so) * 0.22; seat.y = my + rid._so; } }      // the rider follows the horse's back, but not every jolt of it
        else seat = _seat.set(rid.x - fx * 0.32, (rid.mesh ? rid.mesh.position.y : player.pos.y - player.eye) + 1.75, rid.z - fz * 0.32);
        const hip = B.Hips.getWorldPosition(_hip); G.position.x += seat.x - hip.x - fx * 0.05; G.position.y += seat.y - hip.y; G.position.z += seat.z - hip.z - fz * 0.05;
        G.updateMatrixWorld(true); continue;
      }
      const sw = Math.sin(avatar.ph) * (0.25 + 0.5 * run) * (sp > 0.3 ? 1 : 0), ax = Math.cos(player.yaw), az = -Math.sin(player.yaw);      // the body's own left-right axis in the world
      turn(B.LeftUpLeg, ax, 0, az, sw); turn(B.RightUpLeg, ax, 0, az, -sw); turn(B.LeftLeg, ax, 0, az, -Math.max(0, -Math.sin(avatar.ph + 0.6)) * (0.5 + 0.6 * run) * (sp > 0.3 ? 1 : 0)); turn(B.RightLeg, ax, 0, az, -Math.max(0, Math.sin(avatar.ph + 0.6)) * (0.5 + 0.6 * run) * (sp > 0.3 ? 1 : 0));
      turn(B.LeftArm, ax, 0, az, -sw * 0.8); turn(B.RightArm, ax, 0, az, sw * 0.8); turn(B.LeftForeArm, ax, 0, az, 0.25 + 0.5 * run); turn(B.RightForeArm, ax, 0, az, 0.25 + 0.5 * run); turn(B.Spine, ax, 0, az, 0.12 * run);
      G.position.y += Math.abs(Math.sin(avatar.ph)) * 0.04 * run;
    }
  }
  // ---- the temple's light: a column you can see from anywhere on the island. Dull red while the gateway is sealed, white-gold once all five shards are home.
  const beam = new THREE.Group(); { const mk = (r, o) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, 520, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xff8a4a, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.add(mk(1.1, 0.34), mk(3.4, 0.1)); beam.visible = false; scene.add(beam); }

  const cone = { cull: false, fx: 1, fz: 0, yaw: 0, half: 3 }, camDir = new THREE.Vector3(); let fieldI = 0, shadowTick = 0;
  const cabI = cab;
  function indoorsNow() {
    const c = Math.cos(cabI.yaw), s = Math.sin(cabI.yaw), dx = player.pos.x - cabI.x, dz = player.pos.z - cabI.z;
    const lx = dx * c + dz * s, lz = -dx * s + dz * c;
    if (Math.abs(lx) < 2.7 && Math.abs(lz) < 3.4 && player.pos.y - groundH(cabI.x, cabI.z) < 3.2) return true;
    if (dimension.dim) return false;
    // the lighthouse tower and the cabin of the wreck keep the rain out too
    const lh = world.pois && world.pois.lighthouse; if (lh && Math.hypot(player.pos.x - lh.x, player.pos.z - lh.z) < 2.8 && player.pos.y - lh.y < 30) return true;
    const wk = story && story.wreck; if (wk && wk.yaw != null) { const c2 = Math.cos(wk.yaw), s2 = Math.sin(wk.yaw), ex = player.pos.x - wk.x, ez = player.pos.z - wk.z, ax = ex * c2 + ez * s2, az = -ex * s2 + ez * c2, ey = player.pos.y - wk.y; if (ax > -10.4 && ax < 11.5 && Math.abs(az) < 1.95 && ey > 1.5 && ey < 4.8) return true; }
    return false;
  }
  function frame(dt, force) {
    if (state === 'playing' && !game.dead && !player.seated && (weapons.aimK || 0) > 0.6) {
      const ex = player.pos.x, ey = player.pos.y, ez = player.pos.z, fx = -Math.sin(player.yaw) * Math.cos(player.pitch), fy = Math.sin(player.pitch), fz = -Math.cos(player.yaw) * Math.cos(player.pitch);
      let best = null, bc = Math.cos(7 * Math.PI / 180), bx = 0, by = 0, bz = 0;
      for (const a of (dimension.dim ? dinos.list : animals.list.concat(wraiths.list))) {
        if (a.dead || a.dormant || a.vis === 0) continue;
        const tx = a.x - ex, tz = a.z - ez; if (Math.abs(tx) + Math.abs(tz) > 110) continue;
        const ty = a.y + (a.kind === 'wraith' ? 1.5 : (a.height || (a.radius || 1) * 1.2) * 0.6 * (a.height ? (a.scale || 1) : 1)) - ey, l = Math.hypot(tx, ty, tz) || 1, c = (tx * fx + ty * fy + tz * fz) / l;
        if (c > bc) { bc = c; best = a; bx = tx; by = ty; bz = tz; }
      }
      if (best) { const k = Math.min(1, dt * 5.5); let dy = Math.atan2(-bx, -bz) - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); player.yaw += dy * k; player.pitch += (Math.atan2(by, Math.hypot(bx, bz)) - player.pitch) * k; if (combat.bar !== best || combat.barT < 1) { combat.bar = best; combat.barT = 1.2; } }
    }
    combat.slowT -= dt; combat.slowCd -= dt; combat.pushCd -= dt; combat.hsT -= dt; combat.barT -= dt; howlCool -= dt;
    { const el = $('ehp'), a = combat.bar; let show = false;                                   // health bar above the animal that was last hit
      if (el && a && combat.barT > 0 && !a.dead && a.max) {
        _hp.set(a.x, a.y + ((a.height || (a.radius || 1) * 1.7) * (a.height ? (a.scale || 1) : 1)) + 0.55, a.z).project(camera);
        if (_hp.z < 1 && Math.abs(_hp.x) < 1.05 && Math.abs(_hp.y) < 1.05) { show = true; el.style.transform = `translate(${((_hp.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((-_hp.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; el.firstElementChild.style.width = Math.max(0, Math.min(100, a.hp / a.max * 100)).toFixed(1) + '%'; }
      }
      if (el && show !== combat.barOn) { combat.barOn = show; el.classList.toggle('on', show); } }
    { const near = combat.target && !combat.target.dead && Math.hypot(combat.target.x - player.pos.x, combat.target.z - player.pos.z) < 9, on = ((combat.slowT > 0 && near) || combat.hsT > 0) && !game.dead && state === 'playing';
      combat.scale += ((on ? 0.62 : 1) - combat.scale) * Math.min(1, dt * (on ? 14 : 6));
      if (on !== combat.on) { combat.on = on; document.body.classList.toggle('slowmo', on); }
      const push = on && combat.slowT > 0 && near; if (push !== combat.push) { combat.push = push; document.body.classList.toggle('strike', push); } }      // the push hint only when something is striking at you, not for a headshot's slow beat
    const sdt = state === 'playing' || worldFilm.on ? dt * combat.scale : 0;
    U.uTime.value += sdt; setPlayerTime(U.uTime.value);
    const psdt = game.dead ? 0 : sdt;
    player.update(psdt);
    if (psdt > 0 && !player.seated && player._collideCreatures) player._collideCreatures(player.pos);   // an animal that walks into you stops at your body too
    if (game.cine || game.crash.linger) game.crash.update(sdt);
    if (worldFilm.on) worldFilm.update(dt);
    reveal.update(dt);
    vehicles.update(psdt, U.uTime.value, envV);        // after the player so a driven camera is final before the sky, water and terrain follow it
    heli.update(psdt, U.uTime.value);
    homestead.update(psdt, U.uTime.value);
    const pos = player.pos, camPos = camera.position;
    if (game.wakeCam && state === 'playing') { const W = game.wakeCam; camPos.set(W.x, W.y, W.z); camera.lookAt(W.lx, W.ly, W.lz); if (Math.abs(camera.fov - W.fov) > 0.05) { camera.fov = W.fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); game.wakeFov = true; }
    else if (game.wakeFov) { game.wakeFov = false; camera.fov = player.fov || player.baseFov || 72; camera.updateProjectionMatrix(); }
    dimension.update(dt, state === 'playing');
    if (dinos.shake > 0.0004 && dimension.dim) camPos.y += Math.sin(U.uTime.value * 63) * dinos.shake;
    { const sk = Math.max(weapons.shake || 0, game.shakeT || 0); if (sk > 0.004) { camPos.x += (Math.random() - 0.5) * sk * 0.5; camPos.y += (Math.random() - 0.5) * sk * 0.5; } game.shakeT = Math.max(0, (game.shakeT || 0) - dt * 1.5); }
    if (haunt.shake > 0.002) { camPos.x += (Math.random() - 0.5) * haunt.shake; camPos.y += (Math.random() - 0.5) * haunt.shake; }
    U.uPlayer.value.copy(pos);
    const t = U.uTime.value, wth = sky.weather;
    U.uWind.value.set(0.82, 0.38, 0.28 + 0.55 * wth + 0.12 * Math.sin(t * 0.13) + 0.06 * Math.sin(t * 0.71));
    sky.under = player.underwater;
    if (game.forceCave != null) caveAmt = game.forceCave;
    caveAmt += (sites.caveAmount(pos.x, pos.y - player.eye, pos.z) - caveAmt) * Math.min(1, (sdt || 0.016) * 4); sky.cave = Math.max(caveAmt, (game.darkAmt || 0) * 0.5);
    FX.pxScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    sky.update(sdt, camera, pos);
    const e = sky.state.e || 0;
    const night = 1 - smoothstep(-0.12, 0.02, e), day = smoothstep(0.02, 0.22, e);
    if (player.underwater) { sky.scene.fog.color.copy(teal).multiplyScalar(0.25 + 0.75 * day); }
    wet += (clamp((wth - 0.5) * 2, 0, 1) - wet) * Math.min(1, sdt * (wth > 0.5 ? 0.15 : 0.03)); U.uWet.value = wet;
    const a = U.uAmbient.value;
    structures.update(t, { night, amb: [a.x, a.y, a.z] });
    sites.update(t, { night }); dinoWorld.update(t, { night }); ruins.update(t, { night, x: pos.x, z: pos.z, cx: camPos.x, cz: camPos.z });
    { const am = [a.x, a.y, a.z]; volcano.update(t, night, am); }
    pool.update(camPos, sdt || 0.016);
    { const fz = force || game.forceTerrain; game.forceTerrain = 0; terrain.update(pos, fz ? 999 : 4); }
    {   // vegetation: rebuild at most one LOD field per frame, and only for what the camera can actually see
      camera.getWorldDirection(camDir); const hl = Math.hypot(camDir.x, camDir.z) || 1;
      const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.6;
      cone.cull = Math.abs(camDir.y) < 0.92 && half < 2.5 && !DBG.has('nocull'); cone.fx = camDir.x / hl; cone.fz = camDir.z / hl; cone.yaw = Math.atan2(camDir.z, camDir.x); cone.half = half;
      if (force) { for (const f of fields) f.update(pos.x, pos.z, true); }
      else for (let k = 0; k < fields.length; k++) { const f = fields[(fieldI + k) % fields.length]; if (f.needs(pos.x, pos.z, cone)) { f.update(pos.x, pos.z, false, cone); fieldI = (fieldI + k + 1) % fields.length; break; } }
    }
    water.update(camera, sky);
    const indoors = indoorsNow() || caveAmt > 0.6 || (homestead.indoors && homestead.indoors());
    envV.night = night; envV.day = day; envV.wet = wet;
    fauna.update(t, sdt, camera, { day, night, weather: wth, indoors, speed: player.speed, quiet: game.crash.active });
    {
      const sv = player.seated, tgt = sv ? { x: sv.p.x, z: sv.p.z, y: sv.p.y, speed: sv.speed, crouch: 0, inVehicle: true, vx: sv.v.x, vz: sv.v.z } : { x: pos.x, z: pos.z, y: pos.y, speed: player.speed, crouch: player.crouch, inVehicle: false, vx: player.vel.x, vz: player.vel.z };
      alertCool -= sdt;
      if (dimension.dim) dinos.update(t, sdt, tgt, { dead: game.dead, indoors }); else { animals.update(t, sdt, tgt, { dead: game.dead, indoors }); wraiths.update(sdt, { alive: !game.dead, night, t }); }
      if (psdt > 0 && !player.seated) player._collideCreatures(player.pos);   // and again once they have moved, so nothing ends the frame inside you
      if (!radio.has && (game.mode === 'open' || (story.st && story.st.stage >= 3))) radio.give(false);      // the Sight: woken at the temple altar
      radio.update(dt, pos.x, pos.z, dimension.dim ? [dinos.list] : [animals.list], dimension.dim ? null : wraiths.list);
      darkfx.update(t, camPos, dimension.mix != null ? dimension.mix : (dimension.dim ? 1 : 0), pos);
      { const sp = player.seated ? player.seated.p : pos, fy = player.seated ? sp.y : pos.y - player.eye; pickups.update(t, sdt, { x: sp.x, y: fy, z: sp.z, alive: !game.dead, cine: !!game.cine || !!game.wakeHold }); game.nightK = night; story.update(t, sdt, { x: sp.x, y: fy, z: sp.z, alive: !game.dead });
        haunt.update(sdt, t, { night, weather: wth, caveAmt, seated: !!player.seated, dead: game.dead, dim: dimension.dim, paused: state !== 'playing', zones: dimension.dim ? null : hauntZones, boss: false });
        if (endingPending && state === 'playing') { endingPending = false; state = 'map'; player.active = false; player.keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); document.documentElement.style.cursor = ''; story.showEnding(); }
        if (!game.dead && state === 'playing') {
          const lv = volcano.inLava(sp.x, sp.z, fy);
          if (game.mode === 'open') { if ((lv || volcano.onRiver(sp.x, sp.z, fy)) && !player.seated) { player.vel.y = Math.max(player.vel.y, 9); player.grounded = false; if (U.uTime.value - (game.sizT || 0) > 1.2) { game.sizT = U.uTime.value; audio.sizzle(); ui.toast('The lava throws you back: you cannot die in Open World', 1800); } } }
          else if (lv) { health.hp = 0; health.flash = 1; audio.sizzle(); die('lava'); }
          else if (volcano.onRiver(sp.x, sp.z, fy)) { health.hp = Math.max(0, health.hp - 55 * sdt); health.since = 0; health.flash = Math.max(health.flash, 0.7); if (U.uTime.value - (game.sizT || 0) > 0.9) { game.sizT = U.uTime.value; audio.sizzle(); ui.toast('Lava! Get off the lava flow!', 1200); } if (health.hp <= 0) die('lava'); } } }
      health.inv = Math.max(0, health.inv - sdt); health.since += sdt;
      health.flash = Math.max(0, health.flash - sdt * 1.8);
      $('hurt').style.opacity = clamp(health.flash * 0.9 + (health.hp < 35 ? (35 - health.hp) / 35 * 0.45 : 0), 0, 1);
      { const f = health.hp / health.max, hpEl = $('hp'); hpEl.classList.toggle('low', f < 0.3); hpEl.classList.toggle('hurt', health.flash > 0.3); $('hpBar').style.width = (f * 100).toFixed(1) + '%'; const n = Math.ceil(health.hp); if (n !== health.shown) { health.shown = n; $('hpNum').textContent = n; }
        if (game.mode === 'story' && !health.hinted && f < 0.6 && !game.dead) { health.hinted = true; ui.toast(isTouch ? 'Health does not come back by itself. Stand still and tap B for a bandage or M for a medkit.' : 'Health does not come back by itself. Stand still and press B for a bandage or M for a medkit.', 5200, true); } }
      if (game.dead) { health.deadT += dt; if (health.deadT > 3.6) respawn(); }
    }
    $('rainfx').style.opacity = indoors ? 0 : clamp((wth - 0.5) * 1.4, 0, 0.6);
    updateAvatar(dt); shop.update(dt);
    if (state === 'playing' && !game.dead && !game.cine) { shop.burn(dt, !player.seated && !player.mount && player.speed > 5); player.stamRun = [0.82, 1, 1.14][shop.stamTier()]; nightHunt(dt); }
    { const over = weapons.weight() > weapons.capacity() + 1e-6; player.loadMul = over ? 0.62 : 1; if (over && !game.overT && state === 'playing') { game.overT = 1; ui.toast('Your bag is over its limit (' + weapons.weight().toFixed(0) + ' / ' + weapons.capacity() + ' kg): you walk slowly and cannot run. Press Tab to drop something.', 5200); } else if (!over) game.overT = 0; }
    { const gt = game.mode === 'story' && !dimension.dim && story.gate ? story.gate() : null; beam.visible = !!gt && !game.cine && !game.wakeHold; if (gt) { const open = story.st && story.st.put && story.st.put.every((q) => q); beam.position.set(gt.x, gt.y + 258, gt.z); const pu = 0.85 + 0.15 * Math.sin(t * (open ? 3 : 1.3)); beam.children[0].material.opacity = (open ? 0.6 : 0.34) * pu; beam.children[1].material.opacity = (open ? 0.2 : 0.1) * pu; const c = open ? 0xfff2c8 : 0xff8a4a; beam.children[0].material.color.setHex(c); beam.children[1].material.color.setHex(c); } }
    trail.update(dt, player, state === 'playing' && !game.cine && !game.wakeHold && !game.dead && game.mode === 'story' && story.tracked ? story.tracked() : null);
    roads.update(player.pos.x, player.pos.z);
    rainFx.update(dt, camera, indoors || dimension.dim || game.cine ? 0 : clamp((wth - 0.3) / 0.5, 0, 1), envV.night || 0); player.night = dimension.dim ? 0 : (envV.night || 0);
    // story: the torch is in his hand, not automatic. When it gets dark and it is off, say so (T), and say it again now and then until he lights it
    if (game.mode === 'story') { player.manualTorch = true; const darkNow = player.night > 0.45 && !indoors; if (darkNow && !player.flash && !game.cine && !game.dead && !player.seated) { game.torchT = (game.torchT || 0) - dt; if (game.torchT <= 0) { game.torchT = 25; ui.toast(isTouch ? 'It is dark  ·  tap LIGHT to switch your torch on' : 'It is dark  ·  press T to switch your torch on', 5200, true); } } else if (!darkNow) game.torchT = 0; }
    if (state === 'playing') {
      const i = Math.round((pos.x + HALF) / CELL), j = Math.round((pos.z + HALF) / CELL);
      const forest = world.ctrl[(clamp(j, 0, W - 1) * W + clamp(i, 0, W - 1)) * 4] / 255;
      const fp = world.pois.campfire;
      audio.tension(game.mood ? Math.min(1, radio.threat * (game.mood === 2 ? 1.1 : 0.85)) : 0); audio.update(dt, { threat: radio.threat, px: pos.x, pz: pos.z, py: pos.y, yaw: player.yaw, veh: game.vehicleAudio || null, heli: game.heliAudio || null, night, day, rain: wth, wind: 0.3 + 0.4 * wth, forest, fireDist: Math.hypot(pos.x - fp.x, pos.z - fp.z), under: player.underwater, speed: player.speed, indoors, inWater: player.depth > 0.3, volc: volcano.nearness(pos.x, pos.z), lava: Math.pow(volcano.nearness(pos.x, pos.z), 2), dim: dimension.mix });
    }
    ui.update(dt, {});
    waypoint.update(dt, t, state === 'playing' && !game.dead && game.mode === 'story');
    weapons.update(dt, t, { active: state === 'playing' && !player.seated && !game.dead, speed: player.speed, moving: state === 'playing' && player.moveInput(), game, vehicleHud: !!player.seated });
    saver.tick(dt);
    if (isTouch) $('tFire').classList.toggle('hidden', !(state === 'playing' && !player.seated && weapons.has()));
    if (isTouch) {
      const pr = $('prompt'); if (!pr.classList.contains('hidden')) { const b = pr.querySelector('b'); if (b && b.textContent !== 'TAP') { pr.dataset.key = b.textContent.trim(); b.textContent = 'TAP'; } }
      const lit = player.manualTorch ? player.flash : ((player.night || 0) > 0.45 ? !player.flashOff : player.flash), tt = $('tTorch');
      tt.classList.toggle('hidden', !(state === 'playing' && !player.seated && !game.dead && (Math.max(player.night || 0, game.darkAmt || 0, caveAmt || 0) > 0.3 || lit))); tt.classList.toggle('on', !!lit);
      const ct = combat.target, close = ct && !ct.dead && Math.hypot(ct.x - player.pos.x, ct.z - player.pos.z) < 7;
      $('tPush').classList.toggle('hidden', !(state === 'playing' && !game.dead && !player.seated && !player.mount && (combat.slowT > 0 || close)));
    }
    if (game.skipRender) return;
    { const sh = sky.sun.shadow, fast = player.seated || player.speed > 7 || force; shadowTick++; renderer.shadowMap.needsUpdate = !sh.map || fast || DBG.has('noshthr') || (shadowTick & 1) === 0; }
    { const nm = noMap(); if (nm !== game._nm) { game._nm = nm; document.body.classList.toggle('nomap', nm); } }
    post.toward(game.godLook ? 'god' : game.dimension ? 'past' : game.cine ? 'film' : 'day', Math.min(1, dt * (game.godLook ? 2.5 : 1.2)));
    post.kick *= Math.exp(-dt * 2.2); { const want = game.dead ? 1 : clamp(1 - health.hp / (health.max * 0.3), 0, 1); post.hurt += (want - post.hurt) * Math.min(1, dt * 3); }
    // Hidden things (sleeping animals with all their bones, far terrain, unused props) do not have their matrices recomputed:
    // three.js would walk every one of them each frame. They are caught up the frame they are shown again.
    mwScan(scene, 0);
    const _r0 = performance.now();
    post.render(scene, camera, () => weapons.render(renderer), t);
    prof.render += performance.now() - _r0;
  }
  const prof = game.prof = { frame: 0, render: 0, n: 0 };
  function mwScan(o, d) { const ch = o.children; for (let i = 0; i < ch.length; i++) { const c = ch[i], k = c.children.length; if (k === 0) continue; const want = c.visible || k < 4 || !!c.isCamera || !!c.isLight; if (c.matrixWorldAutoUpdate !== want) c.matrixWorldAutoUpdate = want; if (want && d < 3) mwScan(c, d + 1); } }
  game.frame = frame;
  game.setCam = (x, y, z, yw, pt) => { player.pos.set(x, y, z); player.yaw = yw; player.pitch = pt; player.vel.set(0, 0, 0); };
  game.setTime = (h) => { sky.setHours(h); sky.paused = true; };
  // warm up (compiles shaders, builds terrain around the spawn)
  terrain.update(player.pos, 999, true);
  for (let i = 0; i < 2; i++) { for (const f of fields) f.update(player.pos.x, player.pos.z, true); frame(0, true); }
  // compile every shader now, including the lost world and distant ruins (hidden at the moment), so nothing stalls the first time it appears
  __T('pre-shaders');
  setProgress(0.97, 'Preparing shaders'); await yieldUI();
  if (!params.has('nopre')) {
    const hid = []; scene.traverse((o) => { if (!o.visible) hid.push(o); }); hid.forEach((o) => { o.visible = true; });
    try { await warmIn(() => (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera)))); } catch (e) { console.warn('compile', e); }
    hid.forEach((o) => { o.visible = false; });
  }
  window.__ready = true;
  console.log('instances', 'trees', place.trees.length / 6, 'rocks', place.rocks.length / 6);

  // ------------------------------------------------------------------ main loop (+ adaptive resolution)
  // Resizing the canvas wipes its drawing buffer, so it must happen BEFORE a frame is drawn, never after it
  // (resizing right after render() presented one blank frame each time: that was the flicker every few seconds).
  // Steps are quantised, going back up needs several calm seconds, and a step that bounces straight back down
  // sets a ceiling so the resolution settles instead of hunting between two sizes.
  let last = performance.now(), prWant = autoScale, calmT = 0, clk = 0, lastUp = -99, ceilS = 1, ceilT = 0;
  // Above 1: on a 125 % or 150 % laptop panel the picture is only truly sharp when it is drawn at the screen's own size. That is tried
  // one step at a time once the game is holding its full frame rate, and given up straight away if it costs frames.
  const topS = Math.max(1, Math.min(1.5, window.devicePixelRatio || 1) / userPR); let hiCeil = topS, hiT = 0, hiCalm = 0;
  game.perf = { get scale() { return autoScale; }, set: (s) => { prWant = s; } };
  // ---- heavy props far away are not drawn. The wrecked plane alone is half a million triangles; from across the island it is a speck, and it
  // was being drawn every frame. Each site group (the scene's "x…" groups) with a big triangle count gets a distance past which it is hidden.
  const farCull = { list: [], t: 0, scanT: 0, scans: 0 };
  const triCount = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh && m.geometry) { const g = m.geometry; n += ((g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) / 3) * (m.isInstancedMesh ? m.count : 1); } }); return n; };
  const scanHeavy = () => { for (const top of scene.children) { if (!top.isGroup) continue; for (const o of top.children) { if (o.userData.fc || !o.isGroup || !/^x/.test(o.name || '')) continue; const n = triCount(o); if (n < 60000) { if (farCull.scans > 6) o.userData.fc = 1; continue; } o.userData.fc = 1; const sph = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()); if (!(sph.radius > 0) || sph.radius > 160) continue; farCull.list.push({ o, c: sph.center.clone(), r: sph.radius, hid: false }); } } farCull.scans++; };
  const farCullTick = (dt) => { farCull.t -= dt; farCull.scanT -= dt; if (farCull.scanT <= 0 && farCull.scans < 14) { farCull.scanT = 5; scanHeavy(); } if (farCull.t > 0) return; farCull.t = 0.3;
    const cp = camera.position, lim = 250 + (game.cine || game.filmOn ? 1e6 : 0);
    for (const f of farCull.list) { const far = cp.distanceTo(f.c) - f.r > (f.hid ? lim - 25 : lim); if (far && !f.hid && f.o.visible) { f.o.visible = false; f.hid = true; } else if (!far && f.hid) { if (!f.o.userData.hide) f.o.visible = true; f.hid = false; } } };      // (a building the story has hidden stays hidden)
  game.farCull = farCull;
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (game.filmOn) { last = now; return; }                    // an opening scene fills the screen: the island is not simulated or drawn behind it
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    if (window.__manual || state === 'ready') return;
    if (prWant !== autoScale) { autoScale = prWant; applyPR(); }
    if (state === 'playing') farCullTick(dt);
    { const _f0 = performance.now(); frame(dt, false); prof.frame += performance.now() - _f0; prof.n++; }
    perfT += dt; perfN++; clk += dt;
    if (perfT > 2 && state === 'playing') {
      const ms = perfT / perfN * 1000, win = perfT; perfT = 0; perfN = 0;
      if (ms > 150) { /* the tab is in the background and the browser is holding frames back: no reason to lose sharpness */ }
      else if (autoScale > 1 && ms > 19.6) { prWant = Math.max(1, autoScale - 0.125); hiCeil = prWant; hiT = clk; hiCalm = 0; }      // the extra pixels cost frames: back a step, and stay there
      else if (autoScale >= 1 && autoScale < hiCeil && ms < 17.6) { hiCalm += win; if (hiCalm >= 8) { prWant = Math.min(hiCeil, autoScale + 0.125); hiCalm = 0; } }
      else if (ms > 31 && autoScale > 0.6) {   // resolution is only given up below ~30 fps: a sharp picture at 30 beats a blurred one at 35
        prWant = Math.max(0.6, Math.round((autoScale - (ms > 50 ? 0.2 : 0.1)) * 10) / 10); calmT = 0; ceilT = clk;
        if (clk - lastUp < 25) ceilS = prWant;
      } else if (ms < 24 && autoScale < ceilS) {
        calmT += win;
        if (calmT >= 6) { prWant = Math.min(ceilS, Math.round((autoScale + 0.1) * 10) / 10); calmT = 0; lastUp = clk; }
      } else calmT = 0;
      if (ceilS < 1 && clk - ceilT > 75) { ceilS = Math.min(1, ceilS + 0.1); ceilT = clk; }
      if (hiCeil < topS && clk - hiT > 240) { hiCeil = Math.min(topS, hiCeil + 0.125); hiT = clk; }
    }
  };
  requestAnimationFrame(loop);
}
