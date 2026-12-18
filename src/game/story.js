// Story mode — "The Cursed Island".
// An army transport sent to retake a forgotten military island goes down on approach. One soldier lives.
// 0 the walkie-talkie in the wreck: headquarters writes the mission off -> 1 shelter at the old barracks: the jeep key, the research
// record book, the map and the compass -> 2 the temple: the spirit tells the island's story and sets its condition -> 3 six crystals
// (water, land, soul, fire in three pieces, dark, unified) and the barracks burned -> 4 the portal opens into the past
// -> 5 the research lab -> 6 the helicopter (the Elder Rex) -> 7 the power cell -> 8 the flight computer -> 9 the toolkit and fuel, in the nests
// -> 10 repair -> 11 fly through the portal -> 12 fly away -> 13 done.
import * as THREE from 'three';
import { world, groundH, MAIN } from './world.js';
import { clamp } from './noise.js';
import { pillar } from './ruins_common.js';
import { makePortal } from './portal.js';
import { mergeStatic } from './bake.js';
import { rollCredits } from './credits.js';
import { buildGuide } from './worldfilm.js';
// a tip names a key on a keyboard and a button on a phone
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches && typeof window !== 'undefined' && 'ontouchstart' in window;
const TT = (pc, phone) => (TOUCH ? phone : pc);

const $ = (id) => document.getElementById(id);
const KEY = 'verdant.story.v4', TAU = Math.PI * 2;
const ST = { WAKE: 0, BARRACKS: 1, TEMPLE: 2, SHARDS: 3, LIGHT: 4, DINO: 5, BOSS: 6, CELL: 7, CHIP: 8, PARTS: 9, REPAIR: 10, FLY: 11, ESCAPE: 12, DONE: 13 };
const NC = 6;      // crystals
// What goes through his head at the start of each chapter.
const BRIEF = {
  1: ['Six missions before us. Nobody came back from any of them.', 'Night is coming. That old compound on the hill: walls, a roof. Get there before dark.'],
  2: ['Time machines. Dinosaurs. A temple at the centre of the island.', 'Whatever happened here started at that temple. That is where the map points.'],
  3: ['Six crystals, six guardians. And everything the army built has to burn: the barracks, the watchtowers, the field lab.', 'Water at the lighthouse. Land in the village by the lake. Soul in the graveyard. Fire in three pieces. Dark in the caves. Unified in the jungle.'],
  4: ['The stones are humming. The portal is awake.'],
  5: ['Same hills. Same coastline. But the forest is too thick and too dark, and the air smells of something that has not existed for sixty million years.', 'The lab on the old maps. It is still standing here.'],
  6: ['A helicopter on a pad, whole. And something very large asleep beside it.'],
  7: ['No power in her. The cell was taken to the tar pits. Watch your footing.'],
  8: ['The flight computer is in the raptor nests. To them it is just another egg. They will die for it.'],
  9: ['Fuel, a rotor bearing, a toolkit. Triceratops sit on the fuel drums like eggs; raptors brood over the bearing.', 'And the toolkit is back in my own time, sealed in the mine. Two worlds to cross.'],
  10: ['That is everything. Get it to the helicopter.'],
  11: ['Rotors turning. Through the portal, and out.'],
  12: ['Open sea. Past the barrier, and do not look back.'],
};
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const PAGES = [
  { id: 'hq', title: 'Radio: last transmission', by: 'Military headquarters', text: 'Is anyone there? This is headquarters. Do you copy? ... This is headquarters. That island is cursed. Another failed mission, just like the previous five. We are assuming that everyone on board is dead. Nobody survives that island.' },
  { id: 'letters', title: 'Letters under a bunk', by: 'Pages kept by a soldier of Site 7', text: 'My love, they will not tell us what the scientists are building. Only that we are not to go near the temple after dark. The men are frightened of the village people we moved out. Some of them never left. Kiss the children for me. I will be home before the rains. — D.' },
  { id: 'records', title: 'Research record book', by: 'Site 7 · Chronos programme', text: 'Day 412. The temple stands on a point where time is thin. With the six crystals in resonance the portal holds open, and the other side is this island, sixty-six million years ago. Day 430. We brought the first animal through. Day 441. The command wants more space: the east wall of the temple comes down tomorrow. The villagers say the spirits will not allow it.' },
  { id: 'camp2', title: 'Field Notes — Camp Alpha', by: 'Dr. Elara Voss', text: 'The Chronos programme opened a portal in the old temple into the island as it was, sixty-six million years ago. When the spirits broke it, the temple stones would answer only to six crystals: water, land, soul, fire, dark, and the one that unites them. I will try the lighthouse first.' },
  { id: 'hamlet', title: "Villager's Diary", by: 'Mara of the hamlet', text: 'The soldiers gave us one day to leave. Those who stayed were buried in the gardens, and the land has not forgiven it: at night the ground opens and they climb out. The green stone the elders kept is in the stone house across the lane. Let the land keep it.' },
  { id: 'graves', title: "Gravekeeper's Last Entry", by: 'Old Tomas', text: 'The soul stone lies among the graves, where the oldest dead are buried. The dead do not rest here: they rise pale and silent, and cling to anyone who comes for it. Keep a torch burning; they cannot bear it.' },
  { id: 'plane', title: 'Flight Recorder', by: 'Transport Raven-6, cockpit voice recorder', text: 'Raven-6, descending through four thousand. Island in sight. ... Instruments are going crazy. Compass is spinning. ... It is like hitting a wall, the controls are dead! ... Brace, brace, brace!' },
  { id: 'colonnade', title: 'Carved Tablet: The Fire Crystal', by: 'Unknown', text: 'The fire stone was broken in three: one piece lies in the burning ground below the volcano, one in the stone giant\'s grasp, and one here in the dark, behind a trial of runes that will not wait for the slow.' },
  { id: 'well', title: 'Moonwell Inscription', by: 'Unknown', text: 'What the sun cannot keep, the moon will keep. Those who die on this island are drawn into the dark forest. On the darkest nights the dark itself feels crowded.' },
  { id: 'hut', title: "Hermit's Letter", by: 'The Hermit', text: 'I have seen it at the edge of my lantern light: a tall one, peeking from behind the pines. It only comes when the woods are dark. Keep to open fields and firelight.' },
  { id: 'tower', title: 'Lookout Log', by: 'Ranger Pike', text: 'Wolves took over the lighthouse after the keeper vanished. I counted two. The keeper left a blue stone, cold as sea water, in the lantern room before he disappeared.' },
  { id: 'radio', title: 'Radio Log: Supplies', by: 'Ranger Pike', text: 'Station inventory: six drums of aviation fuel. Four went through the temple with the Chronos team for their helicopter. The bears moved in after we left. Do not go in there unarmed.' },
  { id: 'oldlab', title: 'Field Lab B: night log', by: 'Dr. N. Ivers, Temporal Studies', text: 'Window forty-one held for nine seconds. Through it: rain, though the sky over the island was clear, and a smell like a hot swamp. Something very large moved in the trees on the far side and stopped to look at us. Command wants a ring nine metres across, at the temple. I have asked for a transfer home. It was refused.' },
  { id: 'colossus', title: "The Stone Giant", by: 'Carved on the chest', text: 'A piece of the fire stone rests in the giant\'s palm. Two great bears have made their den beneath it.' },
  { id: 'mine', title: "Foreman's Note", by: 'Foreman Dukes', text: 'Mine sealed. The Chronos team wanted the good toolkit for their helicopter, but nobody would go back down for it: it is still at the first gallery. The men will not speak of what they heard in the tunnels at night.' },
  { id: 'obelisk', title: 'Sky Obelisk', by: 'Unknown', text: 'Six crystals wake the altar. The altar wakes the gateway. The gateway opens on the island as it was, before any of us, and a way out for one who keeps faith with the land.' },
  { id: 'lab', title: 'Terminal: Chronos field lab', by: 'Chronos research team', text: 'Portal closed behind us. Something on the other side broke it: the readings went dark all at once. The field helicopter is grounded on landing zone 2, past the tar pits, and an Elder Rex has made the clearing its own. The helicopter is our only way back.' },
  { id: 'pod', title: "Pilot's Notes", by: 'Lt. Brandt, Chronos flight crew', text: 'The helicopter is still on its skids, but she is dead: no power, no flight computer, a seized rotor and a dry tank. The spare power cell is on the tar pit jetty. The raptors carried the flight computer off to their nests. The last fuel drums and the spare rotor bearing went the same way: they treat anything we leave lying about as eggs. And the toolkit never came through at all. It is still on the other side, in the mine.' },
  { id: 'dig', title: "Paleontologist's Notebook", by: 'Dr. Lindqvist', text: 'The skeleton in pit 3 is an Elder Rex, twice the size of any on record. The guardian is its living kin. It hunts by sound: gunfire carries for miles.' },
  { id: 'obelisks', title: 'Glyph Circle', by: 'Translated', text: 'THE DARK ENERGY SLEEPS BENEATH THE STONES. THE PORTAL IS A WOUND IN THE WORLD, AND IT DRAWS ALL DEAD THINGS TO IT.' },
  { id: 'tarpit', title: 'Tar Pit Warning', by: 'Survey crew', text: 'Three crew lost. The pits do not give back what they take. The helicopter\'s spare power cell is sitting on the jetty in the middle. Walk slowly. Something lives down here.' },
  { id: 'ribs', title: 'Scratched into the bone', by: 'Unknown', text: 'He fell here defending the clearing. The next guardian is stronger. Aim for the head, and keep moving.' },
  { id: 'totems', title: 'Totem Grounds', by: 'Survey crew', text: 'Seven watchers, seven faces. The old tribe carved their gods so they would never be forgotten. All of them face the dark.' },
  { id: 'pillars', title: 'Broken Pillars', by: 'Survey crew', text: 'Once a hall for kings. The pedestal still holds a gift for whoever dares the trek.' },
  { id: 'shrine', title: "Voss's Last Page", by: 'E.V.', text: 'The way back is the helicopter, and the helicopter is guarded. Take back the fuel and the bearing from the nests, fetch the toolkit from our own time, then fly through the portal, and let it carry you out. Do it for the ones who could not.' },
  { id: 'temple', title: 'Inscription of the Gateway', by: 'The temple wall', text: 'This stone stands at the centre of all things. Those who wound it are taken by the guardians of the jungle, the graves, the fire, the water, the air and the land. Nothing crosses the barrier they raised: not in, and not out.' },
];

const SHARDS = [
  { id: 'water', name: 'Water Crystal', col: 0x58c8ff, hint: 'Top of the lighthouse', obj: 'Climb the lighthouse for the Water Crystal — wolves guard it' },
  { id: 'land', name: 'Land Crystal', col: 0x8fe05a, hint: 'A house in the ruined village', obj: 'Search the ruined village by the lake for the Land Crystal — the dead rise there' },
  { id: 'soul', name: 'Soul Crystal', col: 0xe8e8ff, hint: 'The graveyard', obj: 'Take the Soul Crystal from the graveyard crypt — ghosts and the dead keep it' },
  { id: 'fire', name: 'Fire Crystal', col: 0xff6a2a, hint: 'Three fragments: volcano, colossus, colonnade', obj: 'Recover the three fragments of the Fire Crystal' },
  { id: 'dark', name: 'Dark Crystal', col: 0x9a6aff, hint: 'Deep in the caves', obj: 'Enter the caves for the Dark Crystal — three tigers guard it' },
  { id: 'unified', name: 'Unified Crystal', col: 0xfff2b0, hint: 'The darkest part of the jungle', obj: 'Brave the dark jungle for the Unified Crystal — every kind of guardian waits there' },
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// stage -> chapter (the gateway lighting gets its own event card instead)
const CHAPTERS = [['The Crash', 'One survivor.'], ['The Barracks', 'Shelter before dark.'], ['The Spirit', 'The island remembers.'], ['The Six Crystals', 'Keep your word.'], ['The Past', 'Where the giants still live.'], ['The Guardian', 'It hears everything.'], ['The Power Cell', 'The tar keeps what it takes.'], ['The Nests', 'To them it is an egg.'], ['Parts & Fuel', 'They guard it like eggs.'], ['The Repair', 'Make her fly.'], ['The Escape', 'Past the barrier.']];
const CHAPTER_OF = { 0: 0, 1: 1, 2: 2, 3: 3, 5: 4, 6: 5, 7: 6, 8: 7, 9: 8, 10: 9, 11: 10 }, ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const FLAVOR = ['Cold and wet to the touch, as if it had just come out of the sea.', 'It smells of earth after rain.', 'It is warm, like a hand. Something whispers your name.', 'The pieces sing like glass as they join, and the crystal burns without heat.', 'It drinks the light around it.', 'Every colour at once. The ground hums under your feet.'];
const excerpt = (txt) => { const s = txt.match(/[^.!?]+[.!?]+/g) || [txt]; let out = ''; for (const x of s) { if (out && (out + x).length > 150) break; out += x; } return out.trim(); };
const fmtT = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ' h ' : '') + m + ' min'; };

export function makeStory(game, ctx) {
  const { scene, pool, audio, structures, sites, ruins } = ctx, ui = game.ui, S = { stage: 0, ST };
  const dn = world.dino, P = world.pois, tp = P.temple, tmp = sites.temple, lh = structures.lighthouse, cv = sites.cave, cab = P.cabin;
  const ex = (k) => world.extras.find((e) => e.kind === k);
  const say = (t, ms, who) => ui.say(t, ms, who), sayNow = (t, ms, who) => ui.sayNow(t, ms, who);
  const lines = (a, ms, who) => a.forEach((t) => ui.say(t, ms, who));
  const fmtD = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 5) * 5 + ' m');

  // ------------------------------------------------------------------ state + persistence
  const fresh = () => ({ stage: 0, compass: false, radio: false, candle: 0, key: 0, book: 0, can: 0, jeep: 0, razed: 0, got: [0, 0, 0, 0, 0, 0], put: [0, 0, 0, 0, 0, 0], frag: [0, 0, 0], pages: [], cell: 0, chip: 0, tool: 0, fuel: 0, rotor: 0, templeSeen: false, bossDead: false, repaired: false, t: 0, deaths: 0, intro: false, vars: {} });
  const st = fresh();
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s.stage === 'number') Object.assign(st, s); } catch (e) { /* storage unavailable */ } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } }
  load(); S.st = st; S.save = save; S.gate = () => gate; S.getThings = () => things; S.getSlots = () => slots; S.ruins = ruins;
  const hint = new Set(); const once = (k, fn) => { if (hint.has(k)) return; hint.add(k); fn(); };

  // ------------------------------------------------------------------ locations
  const L = (e, lx, lz) => { const c = Math.cos(e.yaw), s = Math.sin(e.yaw); return { x: e.x + lx * c - lz * s, z: e.z + lx * s + lz * c }; };
  const planeE = ex('plane'), slots = ruins.slots; S.wreck = planeE;
  const startLoc = planeE ? L(planeE, 17, 8) : { x: cab.x, z: cab.z };
  const cabinL = (lx, lz) => { const c = Math.cos(cab.yaw), s = Math.sin(cab.yaw); return { x: cab.x + lx * c - lz * s, z: cab.z + lx * s + lz * c }; };
  const cabinPos = (() => { const q = cabinL(-1.1, 1.3); return { x: q.x, z: q.z, y: cab.y + 0.36 + 1.15 }; })();
  const lightPos = (() => { const q = lh ? lh.at(3.35, lh.tEnd + 4.3, 0.12) : { x: P.lighthouse.x, z: P.lighthouse.z, y: groundH(P.lighthouse.x, P.lighthouse.z) + 30 }; return { x: q.x, y: q.y + 0.5, z: q.z }; })();
  const cavePos = (() => { const q = cv ? cv.at(35.9, 0) : { x: P.cave.x, z: P.cave.z, y: groundH(P.cave.x, P.cave.z) }; return { x: q.x, y: q.y + 0.8, z: q.z }; })();
  // the dark jungle: planned together with the rest of the route (see world.js)
  // The site itself is a cleared glade, but the last shard must lie deep inside the forest: take the densest, flattest, tree-ringed pocket around the glade.
  const deepForest = (c0) => {
    const G = game.grid; if (!G || !G.countTrees) return null; let best = null, bs = -1;
    const free = (x, z) => { const n = G.nearest(x, z, 3); return !n || n.d > 1.7; };
    const ok = (x, z) => { const h = groundH(x, z); if (h < 6 || Math.hypot(x - MAIN.x, z - MAIN.z) > MAIN.R - 40) return false; for (const c of world.clearZones) if (Math.hypot(x - c.x, z - c.z) < c.r + 5) return false; return true; };
    for (let r = 50; r <= 96; r += 5) for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2 + r * 0.37, x0 = c0.x + Math.cos(a) * r, z0 = c0.z + Math.sin(a) * r;
      if (!ok(x0, z0)) continue;
      const sl = Math.abs(groundH(x0 + 5, z0) - groundH(x0 - 5, z0)) + Math.abs(groundH(x0, z0 + 5) - groundH(x0, z0 - 5)); if (sl > 7) continue;
      let sc = G.countTrees(x0, z0, 12) + G.countTrees(x0, z0, 6) * 2 - r * 0.04;
      if (sc <= bs) continue;
      // nudge onto a spot between the trunks that a person can actually reach
      let px = x0, pz = z0, found = false;
      for (let t = 0; t < 30 && !found; t++) { const b = t * 2.4, d = t * 0.3; px = x0 + Math.cos(b) * d; pz = z0 + Math.sin(b) * d; if (free(px, pz) && ok(px, pz)) found = true; }
      if (found) { bs = sc; best = { x: px, z: pz }; }
    }
    return best;
  };
  const jungleSite = { x: P.jungle.x, z: P.jungle.z };
  const jungle = (() => { const q = P.jungleDeep || deepForest(jungleSite) || jungleSite; return { x: q.x, z: q.z, y: groundH(q.x, q.z) }; })();
  S.jungleDeep = { x: jungle.x, z: jungle.z, trees: game.grid && game.grid.countTrees ? game.grid.countTrees(jungle.x, jungle.z, 12) : 0 };
  const jungleSpot = { x: jungle.x, y: jungle.y + 1.0, z: jungle.z };
  const off = (p, dx, dz, dy = 0.9) => ({ x: p.x + dx, y: p.y + dy, z: p.z + dz });
  // the Fire Crystal's first piece lies on the volcano's flank, on a spur of rock between two lava rivers
  const volc = world.volcanoes.slice().sort((p, q) => Math.hypot(p.x - MAIN.x, p.z - MAIN.z) - Math.hypot(q.x - MAIN.x, q.z - MAIN.z))[0];
  const firePos = (() => {
    if (!volc) return null; const F = volc.flows || []; let best = null;
    const ok = (x, z) => { const h = groundH(x, z); return h > 4 && Math.hypot(x - volc.x, z - volc.z) > volc.Rl + 14; };
    for (const f of F) { if (!f || f.length < 4) continue; const k = Math.floor(f.length * 0.45), a = f[k], b = f[Math.min(f.length - 1, k + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
      for (const sd of [1, -1]) { const x = a[0] - dz / L * 7 * sd, z = a[1] + dx / L * 7 * sd; if (ok(x, z)) { best = { x, z }; break; } } if (best) break; }
    if (!best) { const a = Math.atan2(MAIN.z - volc.z, MAIN.x - volc.x); best = { x: volc.x + Math.cos(a) * (volc.Rr + 12), z: volc.z + Math.sin(a) * (volc.Rr + 12) }; }
    return { x: best.x, y: groundH(best.x, best.z) + 1.1, z: best.z };
  })();
  const fragSpots = [firePos, slots.colossus ? off(slots.colossus, 0.8, 1.3, 1.1) : null, slots.colonnade ? off(slots.colonnade, 0, 0, 1.1) : null];
  const landPos = slots.hamlet_land ? { x: slots.hamlet_land.x, y: slots.hamlet_land.y, z: slots.hamlet_land.z } : slots.hamlet ? off(slots.hamlet, 0, 0, 0.6) : (() => { const q = cabinL(-1.1, 1.3); return { x: q.x, z: q.z, y: cab.y + 1.5 }; })();
  const soulPos = slots.graves ? off(slots.graves, 1.3, 0.8) : null;
  const BK = (k) => slots['barracks_' + k] || null, bkE = ex('barracks');
  // the toolkit and the fuel are in the past, in two nesting grounds: the dinosaurs guard them like their eggs
  // the toolkit in the raptor hatchery, the fuel among the horned nests (world.js); the raptor nests stand in if a ground is ever missing
  const hatchAt = dn.hatch || (dn.nests && { x: dn.nests.x + 14, z: dn.nests.z + 10 }), hornAt = dn.horn || (dn.nests && { x: dn.nests.x - 16, z: dn.nests.z - 12 });
  // what the helicopter still needs after the cell and the computer (the story: 'the required equipment was in the overworld... some of the
  // parts lay among dinosaurs that took them for eggs'): the toolkit never left the present, it is sealed in the old mine; the fuel drums
  // and the rotor bearing are in the past, in the two nesting grounds
  const nestSpot = (q, up) => (q ? { x: q.x, y: groundH(q.x, q.z) + up, z: q.z } : null);
  const toolDim = slots.mine ? 0 : 1, toolSpot = slots.mine ? off(slots.mine, 1.0, 0.6, 0.7) : (hatchAt ? nestSpot({ x: hatchAt.x + 9, z: hatchAt.z + 5 }, 0.7) : null);
  const fuelSpot = nestSpot(hornAt, 0.88), rotorSpot = nestSpot(hatchAt, 0.68);   // in the store nests, among the eggs (dino_world.js)
  const cellSpot = slots.tarpitCell ? off(slots.tarpitCell, 0, 0, 0.95) : null;
  const chipSpot = dn.nests ? { x: dn.nests.x, y: groundH(dn.nests.x, dn.nests.z) + 1.25, z: dn.nests.z } : null;
  const aPos = tmp ? tmp.at(2.4, 0, 0) : { x: tp.x, y: 30, z: tp.z };
  const spiritAt = tmp ? tmp.at(2.4, 0, 2.7) : { x: tp.x + 3.6, y: 30, z: tp.z }; let spirit = null;
  const gate = tmp ? tmp.gate : { lit: true, x: tp.x, y: 30, z: tp.z };
  const crystalPos = [lightPos, landPos, soulPos, null, cavePos, jungleSpot];
  S.spots = { start: startLoc, cabinPos, lightPos, landPos, soulPos, firePos, cavePos, jungleSpot, fragSpots, toolSpot, fuelSpot, rotorSpot, cellSpot, chipSpot, aPos, gate, barracks: slots.barracks };

  // ------------------------------------------------------------------ world objects
  const root = new THREE.Group(); scene.add(root);
  const crystalGeo = new THREE.OctahedronGeometry(0.28, 0).scale(0.8, 1.5, 0.8), ringGeo = new THREE.TorusGeometry(0.5, 0.025, 6, 28);
  function crystal(col, size = 1) {
    const g = new THREE.Group(), m = new THREE.Mesh(crystalGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6, roughness: 0.15, metalness: 0.2 })); m.scale.setScalar(size); g.add(m);
    const core = new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: 0xffffff })); core.scale.setScalar(size * 0.45); g.add(core);
    const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); r.scale.setScalar(size); r.rotation.x = Math.PI / 2; g.add(r);
    g.userData = { m, r }; return g;
  }
  const brass = new THREE.MeshStandardMaterial({ color: 0xc99a3c, roughness: 0.3, metalness: 0.9 });
  function compassMesh() {
    const g = new THREE.Group(); g.userData = {};
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 28), brass), face = new THREE.Mesh(new THREE.CircleGeometry(0.15, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf1e6c8, roughness: 0.7, emissive: 0x2a2010, emissiveIntensity: 0.4 })); face.position.y = 0.027;
    const needle = new THREE.Group(), n1 = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.13, 6).rotateX(Math.PI / 2).translate(0, 0, -0.065), new THREE.MeshBasicMaterial({ color: 0xff3a2a })), n2 = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.13, 6).rotateX(-Math.PI / 2).translate(0, 0, 0.065), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    needle.add(n1, n2); needle.position.y = 0.05; const lid = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.015, 6, 28).rotateX(Math.PI / 2), brass); lid.position.y = 0.025;
    g.add(body, face, needle, lid); g.scale.setScalar(2.6); g.userData.m = needle; return g;
  }
  const kitMats = { box: new THREE.MeshStandardMaterial({ color: 0xc43a22, roughness: 0.55, metalness: 0.4 }), can: new THREE.MeshStandardMaterial({ color: 0xc8a62a, roughness: 0.5, metalness: 0.35 }), dark: new THREE.MeshStandardMaterial({ color: 0x2b2b2c, roughness: 0.5, metalness: 0.7 }) };
  function toolkitMesh() { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.3), kitMats.box), h = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 14, Math.PI), kitMats.dark); h.position.y = 0.15; const l = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.04, 0.32), kitMats.dark); l.position.y = 0.02; g.add(b, h, l); g.scale.setScalar(1.7); g.userData = { m: g }; return g; }
  const cellMats = { body: new THREE.MeshStandardMaterial({ color: 0x2c3a36, roughness: 0.4, metalness: 0.7 }), glow: new THREE.MeshBasicMaterial({ color: 0x7dffb0 }), blue: new THREE.MeshBasicMaterial({ color: 0x6fd8ff }), board: new THREE.MeshStandardMaterial({ color: 0x1c4a3a, roughness: 0.5, metalness: 0.3 }) };
  function cellMesh() { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.55, 14), cellMats.body), t = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12), cellMats.glow); t.position.y = 0.31; const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 6, 16).rotateX(Math.PI / 2), cellMats.glow); r1.position.y = 0.12; const r2 = r1.clone(); r2.position.y = -0.14; g.add(b, t, r1, r2); g.scale.setScalar(1.9); g.userData = { m: g }; return g; }
  function chipMesh() { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.36), cellMats.board), c = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.2), cellMats.blue); c.position.y = 0.06; for (let i = -2; i <= 2; i++) { const pn = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.07), cellMats.glow); pn.position.set(i * 0.09, 0.04, 0.2); g.add(pn); } g.add(b, c); g.scale.setScalar(2.1); g.userData = { m: g }; return g; }
  // the last fuel: two small drums strapped together, still sealed (a ring at each end, a bung on top, the strap round both)
  function fuelMesh() {
    const g = new THREE.Group(), dG = new THREE.CylinderGeometry(0.2, 0.2, 0.62, 16), rG = new THREE.TorusGeometry(0.2, 0.018, 5, 18).rotateX(Math.PI / 2), bG = new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8);
    for (const x of [-0.21, 0.21]) { const d = new THREE.Mesh(dG, kitMats.can); d.position.x = x; g.add(d); for (const y of [-0.3, 0, 0.3]) { const r = new THREE.Mesh(rG, kitMats.dark); r.position.set(x, y, 0); g.add(r); } const b = new THREE.Mesh(bG, kitMats.dark); b.position.set(x + 0.08, 0.33, 0.05); g.add(b); }
    const st = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 4, 28), kitMats.dark); st.rotation.x = Math.PI / 2; st.scale.set(0.43, 0.22, 1); st.position.y = 0.12; g.add(st);
    g.scale.setScalar(1.5); g.userData = { m: g }; return g;
  }

  const smallMats = { olive: new THREE.MeshStandardMaterial({ color: 0x4b5536, roughness: 0.7, metalness: 0.2 }), black: new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.6, metalness: 0.3 }), paper: new THREE.MeshStandardMaterial({ color: 0xeee2c4, roughness: 0.95 }), wax: new THREE.MeshStandardMaterial({ color: 0xf2e8d0, roughness: 0.8, emissive: 0x3a2a10, emissiveIntensity: 0.3 }), flame: new THREE.MeshBasicMaterial({ color: 0xffc060 }), leather: new THREE.MeshStandardMaterial({ color: 0x5a2f1c, roughness: 0.8 }), gold: brass };
  const M = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  function walkieMesh() { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(0.16, 0.36, 0.07), smallMats.olive), M(new THREE.CylinderGeometry(0.012, 0.016, 0.3, 6), smallMats.black, 0.045, 0.32, 0), M(new THREE.BoxGeometry(0.11, 0.09, 0.01), smallMats.black, 0, 0.06, 0.04), M(new THREE.BoxGeometry(0.03, 0.03, 0.01), new THREE.MeshBasicMaterial({ color: 0x9fe08a }), -0.04, 0.15, 0.04)); g.scale.setScalar(2.2); g.userData = {}; return g; }
  function candleMesh() { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.035, 0.04, 0.12, 10), smallMats.wax, 0, 0.06, 0), M(new THREE.CylinderGeometry(0.08, 0.08, 0.015, 12), brass, 0, 0, 0)); g.scale.setScalar(1.6); g.userData = {}; return g; }
  function lettersMesh() { const g = new THREE.Group(); for (let k = 0; k < 3; k++) { const m = M(new THREE.BoxGeometry(0.22, 0.004, 0.3), smallMats.paper, k * 0.03, k * 0.006, -k * 0.02); m.rotation.y = k * 0.2; g.add(m); } g.scale.setScalar(1.6); g.userData = {}; return g; }
  function keyMesh() { const g = new THREE.Group(); g.add(M(new THREE.TorusGeometry(0.04, 0.012, 6, 12), brass, -0.08, 0, 0), M(new THREE.BoxGeometry(0.14, 0.018, 0.018), brass, 0.02, 0, 0), M(new THREE.BoxGeometry(0.02, 0.04, 0.018), brass, 0.08, -0.02, 0), M(new THREE.BoxGeometry(0.06, 0.04, 0.01), smallMats.leather, -0.16, 0, 0)); g.scale.setScalar(2.4); g.userData = {}; return g; }
  function bookMesh() { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(0.26, 0.06, 0.34), smallMats.leather), M(new THREE.BoxGeometry(0.24, 0.05, 0.32), smallMats.paper, 0.012, 0, 0), M(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), brass, 0.32, -0.02, 0.05)); g.scale.setScalar(1.7); g.userData = {}; return g; }
  function jerryMesh() { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(0.34, 0.46, 0.16), smallMats.olive), M(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 8), smallMats.black, 0.1, 0.27, 0), M(new THREE.BoxGeometry(0.2, 0.04, 0.05), smallMats.black, -0.04, 0.26, 0)); g.scale.setScalar(1.5); g.userData = {}; return g; }

  // collectibles: one loop spins, culls and picks them all up
  const things = [];
  function thing(o) {
    const g = new THREE.Group(); g.position.set(o.p.x, o.p.y, o.p.z);
    const mesh = o.mesh ? o.mesh() : crystal(o.col, o.size || 1.5); g.add(mesh);
    const beam = o.beam === 0 ? null : pillar(g, o.col, 0, -0.5, 0, o.bw || 0.35, o.beam || 70, 0.16);
    const Lt = o.light === false ? null : pool.add(o.col, 22, 1.5, g, 0, 0.3, 0); if (Lt) Lt.intensity = 3.5;
    root.add(g); g.visible = false;
    const T = { r: 2.3, dy: 4, dim: 0, ...o, g, mesh, beam, Lt, taken: !!o.taken, ph: Math.random() * 6 }; things.push(T); return T;
  }
  S.thing = thing; S.crystal = crystal;

  // ---- shards and fragments
  const shardT = SHARDS.map((d, i) => {
    const p = crystalPos[i]; if (!p) return null;
    return thing({ id: d.id, p, col: d.col, size: 1.5, taken: !!(st.got[i] || st.put[i]), take: () => collectShard(i), active: () => st.stage >= ST.SHARDS, vis: 700 });
  });
  const fragT = fragSpots.map((p, i) => p && thing({ id: 'frag' + i, p, col: 0xff6a8a, size: 0.95, beam: 45, bw: 0.22, taken: !!st.frag[i], take: () => collectFrag(i), active: () => st.stage >= ST.SHARDS && (i !== 2 || st.vars.runesDone || st.frag[2]), vis: 420 }));
  const compassT = slots.plane ? thing({ id: 'radio', p: { x: slots.plane.x, y: slots.plane.y + 0.25, z: slots.plane.z }, col: 0x9fe08a, mesh: walkieMesh, beam: 40, bw: 0.2, taken: st.radio, take: () => collectRadio(), active: () => !st.radio, r: 2.1, dy: 3.5, vis: 500 }) : null;
  // the barracks: a candle stub, the letters, the jeep key, the record book (with the map and the compass), a jerrycan in the garage
  const bkT = {};
  if (BK('candle')) bkT.candle = thing({ id: 'candle', p: off(BK('candle'), 0, 0, 0.35), col: 0xffd38a, mesh: candleMesh, beam: 0, light: false, size: 1, taken: !!st.candle, take: () => bkTake('candle'), active: () => st.stage >= ST.BARRACKS && !st.candle, r: 1.9, dy: 2.4, vis: 60 });
  if (BK('letters')) bkT.letters = thing({ id: 'letters', p: off(BK('letters'), 0, 0, 0.3), col: 0xf2e4c0, mesh: lettersMesh, beam: 6, bw: 0.12, light: false, taken: st.pages.includes('letters'), take: () => bkTake('letters'), active: () => st.stage >= ST.BARRACKS && !st.pages.includes('letters'), r: 1.9, dy: 2.4, vis: 60 });
  if (BK('key')) bkT.key = thing({ id: 'key', p: off(BK('key'), 0, 0, 0.35), col: 0xffd070, mesh: keyMesh, beam: 6, bw: 0.12, light: false, taken: !!st.key, take: () => bkTake('key'), active: () => st.stage >= ST.BARRACKS && !st.key, r: 1.9, dy: 2.4, vis: 60 });
  if (slots.barracks) bkT.book = thing({ id: 'book', p: off(slots.barracks, 0, 0, 0.35), col: 0xc9a8ff, mesh: bookMesh, beam: 10, bw: 0.14, taken: !!st.book, take: () => bkTake('book'), active: () => st.stage >= ST.BARRACKS && !st.book, r: 1.9, dy: 2.2, vis: 120 });
  if (BK('can')) bkT.can = thing({ id: 'can', p: off(BK('can'), 0, 0, 0.3), col: 0x8fb04a, mesh: jerryMesh, beam: 8, bw: 0.14, light: false, taken: !!st.can, take: () => bkTake('can'), active: () => st.stage >= ST.BARRACKS && !st.can, r: 2.0, dy: 2.4, vis: 80 });
  const cellT = cellSpot && thing({ id: 'cell', p: cellSpot, col: 0x7dffb0, mesh: cellMesh, beam: 55, bw: 0.26, taken: !!st.cell, take: () => collectCell(), active: () => st.stage === ST.CELL && !st.cell, vis: 600, dim: 1 });
  const chipT = chipSpot && thing({ id: 'chip', p: chipSpot, col: 0x6fd8ff, mesh: chipMesh, beam: 55, bw: 0.26, taken: !!st.chip, take: () => collectChip(), active: () => st.stage === ST.CHIP && !st.chip, vis: 600, dim: 1 });
  S.cellT = cellT; S.chipT = chipT;
  const toolT = toolSpot && thing({ id: 'tool', p: toolSpot, col: 0xff7a3a, mesh: toolkitMesh, beam: 55, bw: 0.26, taken: !!st.tool, take: () => collectPart('tool'), active: () => st.stage === ST.PARTS && !st.tool, vis: 600, dim: toolDim });
  // the main rotor's bearing: a steel ring in its race, the size of a dinner plate
  function rotorMesh() { const g = new THREE.Group(), o = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 10, 24), kitMats.dark), n = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 20), kitMats.box), balls = new THREE.Group();
    for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.25, metalness: 0.9 })); b.position.set(Math.cos(k / 8 * TAU) * 0.155, Math.sin(k / 8 * TAU) * 0.155, 0); balls.add(b); }
    g.add(o, n, balls); g.rotation.x = 0.5; const w = new THREE.Group(); w.add(g); w.scale.setScalar(1.7); w.userData = { m: w }; return w; }
  const rotorT = rotorSpot && thing({ id: 'rotor', p: rotorSpot, col: 0x9fd0ff, mesh: rotorMesh, beam: 55, bw: 0.26, taken: !!st.rotor, take: () => collectPart('rotor'), active: () => st.stage === ST.PARTS && !st.rotor, vis: 600, dim: 1 });
  const fuelT = fuelSpot && thing({ id: 'fuel', p: fuelSpot, col: 0xffd24a, mesh: fuelMesh, beam: 55, bw: 0.26, taken: !!st.fuel, take: () => collectPart('fuel'), active: () => st.stage === ST.PARTS && !st.fuel, vis: 600, dim: 1 });

  // ---- lore pages on the tables and tablets the ruin builders reserved
  const pageGeo = new THREE.BoxGeometry(0.42, 0.015, 0.3), pageMat = new THREE.MeshStandardMaterial({ color: 0xeadcb6, roughness: 0.9, emissive: 0x3a2d12, emissiveIntensity: 0.6 }), pageGlow = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const pageBeam = new THREE.CylinderGeometry(0.16, 0.3, 14, 8, 1, true).translate(0, 7, 0);
  const pages = [];
  for (const Pg of PAGES) {
    const sl = slots[Pg.id]; if (!sl || Pg.id === 'plane' || Pg.id === 'lab' || Pg.id === 'pod') continue;
    const g = new THREE.Group(); g.position.set(sl.x, sl.y, sl.z); const m = new THREE.Mesh(pageGeo, pageMat); m.position.y = 0.2; m.rotation.set(0.25, 0.4, 0.1); g.add(m);
    const b = new THREE.Mesh(pageBeam, pageGlow); b.frustumCulled = false; g.add(b); g.visible = false; root.add(g);
    pages.push({ ...Pg, x: sl.x, y: sl.y, z: sl.z, g, m, taken: st.pages.includes(Pg.id), ph: Math.random() * 6, dim: sl.x > 0 ? 1 : 0 });
  }
  const PG = PAGES.filter((q) => q.id === 'plane' || q.id === 'hq' || q.id === 'letters' || q.id === 'records' || q.id === 'temple' || q.id === 'lab' || q.id === 'pod' || slots[q.id]);
  S.pageCount = PG.length; S.getPages = () => pages;
  const giveJournal = (id) => { if (!st.pages.includes(id)) { st.pages.push(id); save(); } };

  // ---- the altar on top of the temple: six sockets
  const altar = new THREE.Group(); altar.position.set(aPos.x, aPos.y, aPos.z); altar.rotation.y = -tp.yaw; root.add(altar);
  const stoneM = new THREE.MeshStandardMaterial({ color: 0x9c9382, roughness: 0.92 }), darkM = new THREE.MeshStandardMaterial({ color: 0x4a4740, roughness: 0.9 }), goldM = new THREE.MeshStandardMaterial({ color: 0xd8a73a, roughness: 0.3, metalness: 0.85, emissive: 0x2a1a00 });
  const sockets = [];
  { const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; altar.add(m); return m; };
    add(new THREE.CylinderGeometry(1.9, 2.0, 0.28, 24), stoneM, 0, 0.14, 0); add(new THREE.CylinderGeometry(1.45, 1.55, 0.28, 24), stoneM, 0, 0.42, 0);
    add(new THREE.CylinderGeometry(0.42, 0.55, 0.8, 12), darkM, 0, 0.96, 0); add(new THREE.CylinderGeometry(0.58, 0.4, 0.22, 14), goldM, 0, 1.46, 0);
    for (let i = 0; i < NC; i++) { const a = i / NC * TAU + 0.3, x = Math.cos(a) * 1.15, z = Math.sin(a) * 1.15; add(new THREE.CylinderGeometry(0.15, 0.19, 0.75, 8), darkM, x, 0.8, z); add(new THREE.TorusGeometry(0.19, 0.03, 6, 14).rotateX(Math.PI / 2), goldM, x, 1.2, z); sockets.push({ x, y: 1.55, z }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(new THREE.BoxGeometry(0.1, 0.02, 0.5), goldM, Math.cos(a) * 1.7, 0.285, Math.sin(a) * 1.7).rotation.y = -a; } }
  mergeStatic(altar);      // twenty-two pieces of stone and gold: three meshes (the crystals set on it later stay their own)
  { const c = Math.cos(tp.yaw), s = Math.sin(tp.yaw);
    for (const [r, y] of [[1.75, 0.28], [1.3, 0.56]]) structures.floors.push({ x: aPos.x, z: aPos.z, hx: r, hz: r, c, s, y: aPos.y + y, br: r * 1.5 });
    structures.colCircles.push({ x: aPos.x, z: aPos.z, r: 0.62, top: aPos.y + 1.6 }); }
  const altarL = pool.add(0xffc860, 24, 1.5, root, aPos.x, aPos.y + 2.0, aPos.z); altarL.intensity = 0;
  const placedMesh = {}; let altarBeam = null;
  function placeShard(i, animate) {
    const k = sockets[i], g = crystal(SHARDS[i].col, 0.9); g.position.set(k.x, k.y, k.z); altar.add(g); placedMesh[i] = g; if (animate) audio.shard();
  }
  function refreshAltar() { const n = st.put.filter(Boolean).length; altarL.intensity = n * 2.6; }
  for (let i = 0; i < NC; i++) if (st.put[i]) placeShard(i, false);
  refreshAltar();
  gate.lit = st.stage >= ST.LIGHT;           // the portal sleeps until the altar is full
  gate.n = st.put.filter(Boolean).length;
  let templeNear = false, templeBusy = false, templePrep = false, templeMine = false;
  if (sites.temple && sites.temple.door) sites.temple.door.set(!(game.mode === 'story' && !st.templeSeen), true);
  S.doorNear = () => templeNear && !templeBusy && !st.templeSeen; S.tryDoor = () => templeDoor();
  const templeDoor = () => {
    if (!templeNear || templeBusy || st.templeSeen) return; templeBusy = true; templeNear = false;
    const after = () => {
      templeBusy = false; st.templeSeen = true; if (sites.temple && sites.temple.door) sites.temple.door.set(true); giveJournal('temple'); audio.page(); save && save();
      if (!game.weapons.S.have.launcher) { game.weapons.give('launcher', true); game.weapons.give('ammoG', true); game.weapons.give('ammoG', true); }
      sayNow('You gave your word. Six crystals for the altar, and the soldiers\' house burned to the ground.', 5200, 'think');
      say(TT('Several goals will show on the map. Press Y to choose which one the marker follows.', 'Several goals will show on the map. Tap the little map to choose which one the marker follows.'), 4600, 'tip');
      advance(ST.SHARDS); save();
      setTimeout(() => { if (game.ui) game.ui.say('Left at the foot of the altar, wrapped in oilcloth: a 40 mm grenade launcher and a box of shells. A gift, or a warning. Now you can hit them from far away.', 6200, 'nar'); game.ui.say('Grenade launcher: weapon slot ' + (game.weapons.slotOf ? game.weapons.slotOf('launcher') + 1 : 1) + '.', 2600, 'tip'); }, 7000);
    };
    // he puts his shoulder to it. Stone grinds; the seam of the door splits with light, and the light takes everything
    if (audio.templeDoor) audio.templeDoor(); game.shakeT = Math.max(game.shakeT || 0, 0.7);
    let glare = null; try { glare = document.createElement('div'); glare.style.cssText = 'position:fixed;inset:0;z-index:34;pointer-events:none;opacity:0;transition:opacity 1.5s ease-in;background:radial-gradient(circle at 50% 46%,#fffdf2 0%,#fff3c4 34%,#ffd97a 70%,#e9a93a 100%)'; document.body.appendChild(glare); requestAnimationFrame(() => requestAnimationFrame(() => { glare.style.opacity = '1'; })); } catch (e) { /* no DOM */ }
    setTimeout(() => { if (audio.shard) audio.shard(); }, 350);
    const lift = () => { if (!glare) return; const g = glare; glare = null; g.style.transition = 'opacity 1.6s ease-out'; g.style.opacity = '0'; setTimeout(() => g.remove(), 1800); };
    setTimeout(() => {
      if (game.cuts && !game.noCine) { game.cuts.play('spirit', { again: true, onDone: () => { lift(); after(); } }); setTimeout(lift, 900); } else { lift(); after(); }
    }, 1900);
  };

  // ---- the escape portal (appears next to the crashed plane)
  let escP = null;
  function buildEscapePortal() {
    if (escP || !planeE) return escP;
    // somewhere flat near the wreck, opening toward a stretch of open air the helicopter can actually fly out over (ideally the sea)
    const py0 = groundH(planeE.x, planeE.z); let best = null;
    for (const rr of [38, 52, 66]) for (let k = 0; k < 24; k++) {
      const a = k / 24 * TAU, x = planeE.x + Math.cos(a) * rr, z = planeE.z + Math.sin(a) * rr, y = groundH(x, z); if (y < 3) continue;
      const sl = Math.hypot(groundH(x + 4, z) - groundH(x - 4, z), groundH(x, z + 4) - groundH(x, z - 4)) / 8;
      for (let q = 0; q < 24; q++) {
        const hh = q / 24 * TAU, c = Math.cos(hh), s = Math.sin(hh); let clear = 1e9, sea = 0;
        for (let d = 12; d <= 360; d += 8) { const gy = groundH(x + c * d, z + s * d); clear = Math.min(clear, y + 10 + 0.07 * d - gy); if (gy < 0.5 && d > 60) sea = 1; }
        const sc = Math.min(clear, 40) + sea * 18 - sl * 60 - Math.abs(y - py0) * 0.15 - rr * 0.1;
        if (!best || sc > best.sc) best = { x, z, y, a, h: hh, sc };
      }
    }
    best = best || { x: planeE.x + 40, z: planeE.z, y: groundH(planeE.x + 40, planeE.z), a: 0, h: 0 };
    const h = best.h;
    const pt = makePortal({ radius: 2.7, stone: darkM, colA: 0x1d8a4d, colB: 0xc8ff6a }); pt.group.position.set(best.x, best.y + 8.6, best.z); pt.group.rotation.y = Math.PI / 2 - h; pt.group.scale.setScalar(0.01); root.add(pt.group);
    const Lp = pool.add(0xa6ff7a, 80, 1.3, root, best.x, best.y + 8, best.z); Lp.intensity = 0;
    escP = { pt, Lp, x: best.x, z: best.z, y: best.y, h, k: 0 }; S.escP = escP; return escP;
  }

  // ------------------------------------------------------------------ guards and challenges
  const A = () => game.animals, W = () => game.wraiths;
  const guards = { wolves: [], tigers: [], bears: [], jungle: [], parts: [] };
  const darkZones = [], zoneRefs = {};
  function ring(n, cx, cz, r0, fn) { for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.4, rr = r0 * (0.8 + 0.4 * ((i * 37) % 7) / 7); fn(cx + Math.cos(a) * rr, cz + Math.sin(a) * rr, a, i); } }
  const has = (i) => !!(st.got[i] || st.put[i]);
  function spawnGuards() {
    if (!game.animals) return;
    // Water: wolves round the lighthouse
    if (!has(0) && lh) ring(4, P.lighthouse.x, P.lighthouse.z, 15, (x, z, a) => { const w = A().spawnGuard('wolf', x, z, { r: 15, leash: 60, hp: 70, scale: 0.84 + Math.random() * 0.08, yaw: a + Math.PI, cfg: { dmg: 8, aggro: 16 } }); w && guards.wolves.push(w); });
    // Dark: three tigers down the cave
    if (!has(4) && cv) [13, 24, 35].forEach((u, i) => { const q = cv.at(u, i === 1 ? 0.8 : -0.5); const t = A().spawnGuard('tiger', q.x, q.z, { r: 7, leash: 30, hp: 170, scale: 1.22, yaw: 0, y: q.y, cfg: { dmg: 16, run: 9.6, aggro: 22 } }); t && guards.tigers.push(t); });
    // Fire, second piece: bears under the colossus
    if (!st.frag[1] && !has(3) && slots.colossus) ring(2, slots.colossus.x, slots.colossus.z, 10, (x, z, a) => { const b = A().spawnGuard('bear', x, z, { r: 14, leash: 55, hp: 380, scale: 1.12, yaw: a + Math.PI, cfg: { dmg: 36, run: 8.0 } }); b && guards.bears.push(b); });
    // Unified: almost everything the island has
    if (!has(5)) {
      ring(2, jungle.x, jungle.z, 22, (x, z, a) => { const b = A().spawnGuard('bear', x, z, { r: 26, leash: 70, hp: 380, scale: 1.08, yaw: a, cfg: { dmg: 36, run: 8.0 } }); b && guards.jungle.push(b); });
      const t = A().spawnGuard('tiger', jungle.x + 14, jungle.z - 10, { r: 30, leash: 75, hp: 300, scale: 1.12, cfg: { dmg: 28, run: 10.4 } }); t && guards.jungle.push(t);
      ring(3, jungle.x - 8, jungle.z + 12, 9, (x, z, a) => { const w = A().spawnGuard('wolf', x, z, { r: 20, leash: 70, scale: 0.9, yaw: a }); w && guards.jungle.push(w); });
    }
    // The colonnade is silent ('no ordinary enemies'), and the graveyard and the village belong to the dead: wild hunters that
    // happen to live there are sent off, so each place is guarded by what the story says guards it.
    if (A().remove) for (const q of [slots.colonnade, slots.graves, slots.hamlet]) { if (!q) continue;
      for (const a of A().list) if (!a.dead && !a.guard && /^(tiger|bear|wolf)$/.test(a.kind) && Math.hypot(a.x - q.x, a.z - q.z) < 110) A().remove(a); }
    if (W()) {
      if (!has(5)) zoneRefs.jungle = W().addZone({ x: jungle.x, z: jungle.z, r: 70 }, 8);
      if (!has(2) && slots.graves) zoneRefs.graves = W().addZone({ x: slots.graves.x, z: slots.graves.z, r: 52 }, 6);
      if (!has(1) && slots.hamlet) zoneRefs.hamlet = W().addZone({ x: slots.hamlet.x, z: slots.hamlet.z, r: 48 }, 6);         // the dead of the village come up out of the soil
    }
    if (!has(5)) darkZones.push({ x: jungle.x, z: jungle.z, r: 88, w: 0.95, id: 'jungle' });
    if (slots.colonnade && !st.frag[2] && !has(3)) darkZones.push({ x: slots.colonnade.x, z: slots.colonnade.z, r: 60, w: 0.85, id: 'colonnade' });
    if (game.hauntZones && !has(5)) game.hauntZones.push({ x: jungle.x, z: jungle.z, r: 90, w: 1, night: 1 });
    if (game.hauntZones && !has(2) && slots.graves) game.hauntZones.push({ x: slots.graves.x, z: slots.graves.z, r: 55, w: 1, night: 0 });      // ghosts at the graves, day or night
    if (game.hauntZones && slots.colonnade && !st.frag[2] && !has(3)) game.hauntZones.push({ x: slots.colonnade.x, z: slots.colonnade.z, r: 60, w: 0.9, night: 0 });
  }
  function spawnPartsGuards() {
    if (zoneRefs.parts || !game.animals) return; zoneRefs.parts = true;
    if (slots.mine && !st.tool && W()) { zoneRefs.mine = W().addZone({ x: slots.mine.x, z: slots.mine.z, r: 50 }, 6); darkZones.push({ x: slots.mine.x, z: slots.mine.z, r: 60, w: 0.8, id: 'mine' }); if (game.hauntZones) game.hauntZones.push({ x: slots.mine.x, z: slots.mine.z, r: 60, w: 0.9, night: 1 }); }
  }
  // timed rune trial at the colonnade: touch three rune stones before the time runs out
  const runes = []; let runeT = 0, runeState = 0, runeCool = 0;           // 0 idle, 1 running
  if (slots.colonnade) for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU + 0.6, r = 17 + (i === 1 ? 2 : 0), p = { x: slots.colonnade.x + Math.cos(a) * r, z: slots.colonnade.z + Math.sin(a) * r }; p.y = groundH(p.x, p.z) + 1.5;
    runes.push(thing({ id: 'rune' + i, p, col: 0x66e0ff, size: 0.9, beam: 28, bw: 0.18, light: false, taken: false, r: 2.0, dy: 3.5, vis: 160, active: () => runeState === 1, take: () => { runes[i].taken = true; audio.shard(); const n = runes.filter((q) => q.taken).length; if (n >= 3) runesDone(); else sayNow(`Rune ${n} of 3. Hurry!`, 1800, 'warn'); } }));
  }
  S.runes = runes;
  function runesDone() { runeState = 0; st.vars.runesDone = true; sayNow('The runes flare, and the last fragment appears among the pillars.', 3600, 'nar'); audio.shard(); save(); }
  function runeUpdate(dt, pl) {
    if (!slots.colonnade || st.frag[2] || st.vars.runesDone || st.stage < ST.SHARDS) return;
    const d = Math.hypot(pl.x - slots.colonnade.x, pl.z - slots.colonnade.z);
    if (runeState === 0) {
      runeCool -= dt;
      if (d < 22 && runeCool <= 0 && pl.alive && (game.dimension || 0) === 0) { runeState = 1; runeT = 42; for (const r of runes) r.taken = false; sayNow('Ancient runes awaken around the colonnade. Touch all three before they fade: 40 seconds!', 4200, 'warn'); audio.altarHum && audio.altarHum(1); }
    } else {
      runeT -= dt; const t2 = Math.ceil(runeT);
      if (runeT <= 0) { runeState = 0; runeCool = 14; sayNow('The runes fade. Step away and try again.', 3200, 'think'); }
      else if (t2 !== runeUpdate.last && (t2 === 20 || t2 === 10 || t2 === 5)) { runeUpdate.last = t2; sayNow(t2 + ' seconds left', 1400, 'warn'); }
    }
  }

  // ------------------------------------------------------------------ progress
  function chapterCard(stage, delay = 0) {
    const i = CHAPTER_OF[stage], c = CHAPTERS[i]; if (!c) return;
    const go = () => { ui.card('Chapter ' + ROMAN[i], c[0], c[1], 'chapter'); audio.chapter && audio.chapter(); };
    if (delay) setTimeout(go, delay); else go();
  }
  function brief(to) { const L = BRIEF[to]; if (!L) return; L.forEach((line, i) => setTimeout(() => { if (st.stage === to) say(line, Math.max(4600, 1600 + line.length * 62), 'think'); }, (to === 1 ? 7000 : 5000) + i * 8500)); if (to === ST.SHARDS && game.radio && !game.radio.has) setTimeout(() => game.radio.give(true), 2500); }
  function advance(to) { if (to > st.stage) { st.stage = to; S.manual = null; save(); S.dirty = true; chapterCard(to); brief(to); } }
  S.advance = advance;
  // a fade to black with a caption (`mid` runs while the screen is dark, `done` once it has lifted)
  function timeSkip(text, mid, done) {
    let el = null; try { el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:58;pointer-events:none;opacity:0;transition:opacity 1.2s ease-in;background:#000;display:flex;align-items:center;justify-content:center;color:#efe6cf;font:500 15px/1 system-ui,sans-serif;letter-spacing:.5em;text-transform:uppercase'; el.textContent = text; document.body.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = '1'; })); } catch (e) { el = null; }
    setTimeout(() => { try { mid && mid(); } catch (e) { console.warn(e); } }, 1500);
    setTimeout(() => { if (el) { el.style.transition = 'opacity 1.6s ease-out'; el.style.opacity = '0'; } }, 3000);
    setTimeout(() => { if (el) el.remove(); try { done && done(); } catch (e) { console.warn(e); } }, 4300);
  }
  // the walkie-talkie: headquarters can be heard, but cannot hear him
  function collectRadio() {
    st.radio = true; audio.page(); giveJournal('plane'); save(); S.manual = null;
    const HQ = 'HQ · radio', me = 'think', C = [];
    const q = (ms, f) => C.push([ms, f]);
    q(400, () => sayNow('Under a buckled seat: a field radio. The light on it is still green.', 3800, 'nar'));
    q(4600, () => { if (audio.sense) audio.sense(); say('…kshhh… Is anyone there? This is headquarters. Do you copy?', 4600, HQ); });
    q(9600, () => say('Headquarters, this is Captain Rana! I am alive! Do you read me? Over!', 4400, me));
    q(14400, () => say('…Raven-six, this is headquarters. Do you copy? Raven-six, respond.', 4400, HQ));
    q(19200, () => say('I hear you! Can you hear me? Headquarters! …Nothing. They cannot hear me.', 4400, me));
    q(24000, () => { if (audio.sense) audio.sense(); say('…This is headquarters. That island is cursed. Another failed mission, just like the previous five.', 5200, HQ); });
    q(29600, () => say('We are assuming everyone on board is dead. Nobody survives that island. …kshhh…', 4800, HQ));
    q(34800, () => { giveJournal('hq'); say('Six missions. Six. And they have already written us off.', 4200, me); });
    // he sits in the wreck with the radio until the afternoon is nearly gone: a short fade, and the light is low and gold when it lifts
    // (only once the last words of the call have been shown, so nothing is cut off by the fade)
    const whenQuiet = (f, n = 0) => { if (n < 60 && ui && ((ui.subQ && ui.subQ.length) || ui.subCur)) setTimeout(() => whenQuiet(f, n + 1), 300); else f(); };
    q(39600, () => whenQuiet(() => timeSkip('Hours later', () => { game.sky.setHours(17.1); game.sky.setWeather(0.1); }, () => {
      if (st.stage > ST.BARRACKS) return;
      say('The sun is going down. I need walls and a roof before dark. There was a compound on the hill as we came in.', 5200, me); advance(ST.BARRACKS); S.dirty = true;
      say('A golden marker shows where to go.', 4200, 'tip'); say(TT('Health does not come back by itself: press B for a bandage or M for a medkit.', 'Health does not come back by itself: tap B for a bandage or M for a medkit, beside your health bar.'), 4600, 'tip'); say(TT('If an animal gets close, time slows as it strikes: press Q to push it back, then shoot.', 'If an animal gets close, time slows as it strikes: tap PUSH to shove it back, then shoot.'), 4800, 'tip');
    })));
    for (const [ms, f] of C) setTimeout(() => { if (st.stage <= ST.BARRACKS) f(); }, ms);
  }
  // the barracks, piece by piece
  function bkTake(k) {
    audio.page(); S.manual = null; S.dirty = true;
    if (k === 'candle') { st.candle = 1; const p = BK('candle'); if (p) { const L = pool.add(0xffb060, 9, 1.5, root, p.x, p.y + 0.5, p.z); L.intensity = 2.6; bkT.candleL = L; } sayNow('A stub of candle and a box of matches. The flame is small, but the room comes alive: bunks, posters, photographs.', 4800, 'nar'); say('Dinosaurs and time machines on the walls of an army barracks. Family pictures. They left in a hurry.', 4600, 'think'); }
    else if (k === 'letters') { giveJournal('letters'); sayNow('Letters, folded small and pushed under a mattress. Pages so old they come apart in your fingers.', 4400, 'nar'); say(TT('Press J to read them in your journal.', 'Tap your goal at the top of the screen to read them in your journal.'), 3000, 'tip'); }
    else if (k === 'key') { st.key = 1; ui.card('Jeep key', 'Site 7 motor pool', st.can ? 'The jeep in the garage will run' : 'The jeep needs fuel', 'event'); sayNow('A key on a leather tag: MOTOR POOL — JEEP 2.', 3600, 'nar'); if (!st.can) say('There were jerrycans in the garage. Maybe one still has something in it.', 4200, 'think'); }
    else if (k === 'can') { st.can = 1; sayNow('A jerrycan, half full. It sloshes. Enough to get an old jeep moving.', 3800, 'nar'); if (!st.key) say('Now I just need the key.', 3000, 'think'); }
    else if (k === 'book') {
      st.book = 1; st.compass = true; giveJournal('records'); save();
      ui.card('Research record book', 'Site 7 · Chronos programme', 'A map of the island and a compass', 'event');
      sayNow('A research record book, a survey map of the island and a brass compass, all on the same desk.', 4600, 'nar');
      say('A machine that travels through time. A portal. Dinosaurs brought from the past. This was not an ordinary research station.', 5200, 'think');
      say('The map marks an ancient temple at the centre of the island. Everything they wrote leads back to it.', 4800, 'think'); say(TT('You have a map and a compass now: press N for the map.', 'You have a map and a compass now: the map is in the pause menu.'), 4200, 'tip');
      setTimeout(() => { if (st.stage === ST.BARRACKS) advance(ST.TEMPLE); }, 6000);
    }
    if (st.key && st.can && !st.jeep) { st.jeep = 1; setTimeout(() => say('Key and fuel. The jeep in the garage will run now: Enter to get in.', 4200, 'tip'), 2500); }
    save();
  }
  // the spirit's condition: every trace of the army goes. The barracks burns from the fuel drums in its garage; the three broken
  // watchtowers and the empty field lab are set alight where they stand (ruins_army.js builds their burnt remains).
  const ARMY = ruins.army || [], burntOf = () => st.burnt || (st.burnt = {});
  const armyLeft = () => ARMY.filter((a) => !burntOf()[a.id]), cleared = () => !!st.razed && armyLeft().length === 0;
  let burning = null;
  function applyArmy(a) { a.g.userData.hide = true; a.g.visible = false; a.burnt.visible = true; for (const [k, o] of a.cols || []) { if (k === 'floor') o.y = -1e9; else if (k === 'ramp') o.y0 = o.y1 = -1e9; else { o.top = -1e9; o.bot = 1e9; } } }
  const armyNear = () => { if (burning || st.stage !== ST.SHARDS || (game.dimension || 0) !== 0) return null; const pl = game.player.pos; return armyLeft().find((a) => Math.hypot(pl.x - a.x, pl.z - a.z) < a.r + 2) || null; };
  function armyTick(dt) {
    if (!burning) return; burning.t += dt; const a = burning.a;
    if (burning.t > 5.5) {
      burning = null; burntOf()[a.id] = 1; applyArmy(a); save(); S.dirty = true; game.shakeT = Math.max(game.shakeT || 0, 0.6); if (game.post) game.post.kick = 0.8;
      const left = armyLeft().length + (st.razed ? 0 : 1);
      ui.card(a.kind === 'wtower' ? 'The watchtower burns' : 'Field Lab B burns', 'Site 7', left ? `${left} of the army's works still standing` : 'Every trace is gone', 'event');
      sayNow(a.kind === 'wtower' ? 'The legs go, and the tower folds into its own fire.' : 'The roof comes down on the blackboard, the benches, all of it.', 4000, 'nar');
      if (!left) say('That is the last of it. Nothing of the army is left standing on this island.', 4400, 'think');
    }
  }
  let razeT = -1;
  const drums = BK('drums');
  const drumsNear = () => {
    if (!drums || st.razed || razeT >= 0 || st.stage !== ST.SHARDS || (game.dimension || 0) !== 0) return null;
    const pl = game.player.pos; if (Math.hypot(pl.x - drums.x, pl.z - drums.z) > 3.2 || Math.abs(pl.y - game.player.eye - (drums.y - 1.1)) > 2) return null;
    return game.vehicles && game.vehicles.list.some((v) => v.bk && !v.occupied && Math.hypot(v.p.x - drums.x, v.p.z - drums.z) < 9) ? 'Light the fuel (take the jeep out first?)' : 'Light the fuel drums';
  };
  S.useNear = () => { const d = drumsNear(); if (d) return d; const a = armyNear(); return a ? (a.kind === 'wtower' ? 'Set fire to the watchtower' : 'Set fire to Field Lab B') : null; };
  S.use = () => {
    if (!drumsNear()) { const a = armyNear(); if (!a) return; burning = { a, t: 0 }; a.burnt.visible = true; audio.page();
      sayNow(a.kind === 'wtower' ? 'Dry timber and old rope. It takes the flame at once.' : 'Old paper, spilled solvent, forty filing drawers. It takes the flame at once.', 3600, 'nar'); return; }
    razeT = 0; audio.page(); sayNow('You open the drums and run a trail of fuel to the door. One match.', 3400, 'nar'); say('Get clear. Now!', 2400, 'warn'); };
  function razeTick(dt) {
    if (razeT < 0 || st.razed) return; razeT += dt;
    if (razeT > 7) {
      st.razed = 1; razeT = -1; save(); S.dirty = true; S.manual = null;
      const B = ruins.barracks, W2 = game.weapons;
      if (W2 && W2.blast && drums) { W2.blast(drums.x, drums.y - 1, drums.z, 9, 160); setTimeout(() => { const c = B && B.centre; if (c) W2.blast(c[0], (B.gA || drums.y) + 1.5, c[1], 11, 120); }, 900); setTimeout(() => { const c = B && B.centre; if (c) W2.blast(c[0] + 3, (B.gA || drums.y) + 3.5, c[1] - 2, 8, 60); }, 1900); }
      game.shakeT = Math.max(game.shakeT || 0, 1.0);
      setTimeout(applyRazed, 1000);
      for (const v of (game.vehicles ? game.vehicles.list : [])) if (v.bk && !v.occupied && drums && Math.hypot(v.p.x - drums.x, v.p.z - drums.z) < 9) v.wrecked = true;
      ui.card('The barracks burns', 'Site 7', 'You kept your word', 'event');
      setTimeout(() => { sayNow('The roof goes in with a roar. Equations, maps, posters, the record of everything they did here: all of it burning.', 5000, 'nar'); say(armyLeft().length ? 'The barracks is gone. But the watchtowers and the field lab still stand. Every trace, the spirit said.' : 'One part of the promise kept. Now the crystals.', 4400, 'think'); }, 2600);
    }
  }
  function applyRazed() {
    const B = ruins.barracks; if (!B || !st.razed) return;
    B.upper.visible = false; B.burnt.visible = true;
    // the burnt floors and walls go with the meshes: nothing left up there to stand on or to bump into
    for (const [k, o] of B.cols || []) { if (k === 'floor') o.y = -1e9; else if (k === 'ramp') o.y0 = o.y1 = -1e9; else { o.top = -1e9; o.bot = 1e9; } }
  }
  S.applyRazed = applyRazed; S.army = () => ARMY; S.spirit = () => spirit;
  function collectShard(i) {
    if (game.post) game.post.kick = 1;
    st.got[i] = 1; audio.shard(); if (game.cuts) setTimeout(() => game.cuts.play('shard' + i), 4200); const n = st.got.reduce((a, b, k) => a + (b || st.put[k] ? 1 : 0), 0);
    S.manual = null; ui.card('Crystal recovered', SHARDS[i].name, `${n} of ${NC}`, 'event'); sayNow(FLAVOR[i], 3800, 'nar');
    if (n >= NC) say(cleared() ? 'All six. The altar at the temple is waiting.' : st.razed ? 'All six. But the watchtowers and the field lab still stand, and the spirit said every trace.' : 'All six. But the spirit will not open the way while the barracks still stands.', 3800, 'think');
    save(); S.dirty = true;
  }
  function collectFrag(i) {
    if (game.post) game.post.kick = 0.7;
    st.frag[i] = 1; audio.shard(); const n = st.frag.reduce((a, b) => a + b, 0);
    S.manual = null;
    if (n >= 3) { st.got[3] = 1; if (game.cuts) setTimeout(() => game.cuts.play('shard3'), 5200); const tot = st.got.reduce((a, b, k) => a + (b || st.put[k] ? 1 : 0), 0); setTimeout(() => audio.shard(), 500); ui.card('Crystal recovered', SHARDS[3].name, `${tot} of ${NC}`, 'event'); sayNow('The three fragments fuse into one: ' + FLAVOR[3].toLowerCase(), 4000, 'nar'); }
    else { ui.card('Fragment recovered', `${n} of 3`, '', 'event'); sayNow(['It glows like a coal and does not burn your hand.', 'It trembles, drawn toward the others.'][n - 1] || 'Another piece.', 3400, 'nar'); }
    save(); S.dirty = true;
  }
  function collectCell() {
    st.cell = 1; audio.shard(); S.manual = null; ui.card('Power cell recovered', 'Still warm', 'The helicopter has power again', 'event');
    sayNow('The cell hums in your hands. Behind you, the tar bubbles harder.', 3600, 'nar');
    if (game.dinos && game.dinos.ambush) { game.dinos.ambush(cellSpot.x, cellSpot.z, 3); say('Raptors! They were waiting in the reeds. Run, or fight!', 3600, 'warn'); }
    say('Next: the flight computer. The raptors took it to their nests, east of here.', 4200, 'think');
    save(); S.dirty = true; advance(ST.CHIP);
  }
  function collectChip() {
    st.chip = 1; audio.shard(); S.manual = null; ui.card('Flight computer recovered', 'Scratched, but it still boots', 'Back to the portal', 'event');
    sayNow('The flight computer lies in the heart of the nest, cracked but intact.', 3800, 'nar');
    say('Three things left. The fuel drums and the rotor bearing were dragged off to the nesting grounds. And the toolkit never came through: it is still in my own time, sealed in the old mine.', 6400, 'think');
    spawnPartsGuards(); save(); S.dirty = true; advance(ST.PARTS);
  }
  function collectPart(k) {
    st[k] = 1; audio.shard(); const all = st.tool && st.fuel && st.rotor, left = [!st.tool && 'the toolkit', !st.fuel && 'the fuel', !st.rotor && 'the rotor bearing'].filter(Boolean);
    const C = { tool: ['Toolkit recovered', 'Out of the sealed mine'], fuel: ['Fuel recovered', 'Two drums, still sealed'], rotor: ['Rotor bearing recovered', 'Out of the hatchery'] }[k];
    S.manual = null; ui.card(C[0], C[1], all ? 'Everything the helicopter needs' : '', 'event');
    sayNow({ tool: 'The expedition\'s toolkit, under years of dust. Sealed, oiled, complete.', fuel: 'Aviation fuel. They were sitting on it like eggs.', rotor: 'A rotor bearing, warm from the eggs around it. The grease is still good.' }[k], 3600, 'nar');
    if (all) say('That is everything. Back to the helicopter.', 4000, 'think'); else if (left.length === 1) say({ 'the toolkit': 'Only the toolkit now. Back through the portal, to the mine.', 'the fuel': 'Only the fuel now. The horned ones have it.', 'the rotor bearing': 'Only the rotor bearing now. The hatchery.' }[left[0]], 3800, 'think');
    if (k === 'tool') { const z = darkZones.findIndex((q) => q.id === 'mine'); if (z >= 0) darkZones.splice(z, 1); }
    save(); S.dirty = true; if (all && (game.dimension || 0) === 1) advance(ST.REPAIR);
  }
  function collectPage(p) {
    p.taken = true; p.g.visible = false; giveJournal(p.id); audio.page(); const ex1 = excerpt(p.text); say(ex1, Math.max(3800, 1500 + ex1.length * 58), p.by); once('jhint', () => say(TT('Pages are kept in your journal. Press J to read them.', 'Pages are kept in your journal. Tap your goal at the top of the screen to read them.'), 3200, 'tip')); save();
  }
  // The crystals go in one by one, in their order: water, land, soul, fire, dark, and last the one that binds them.
  let putT = 0;
  function depositShards(dt = 0) {
    if (!cleared()) { if (carried() && performance.now() - (S._razeHint || -1e9) > 20000) { S._razeHint = performance.now(); sayNow(st.razed ? 'The stone stays cold under your hand. Every trace, the spirit said: the watchtowers and the field lab still stand.' : 'The stone stays cold under your hand. The spirit\'s condition first: the soldiers\' house must burn.', 4600, 'think'); } return false; }
    const i = st.put.indexOf(0); if (i < 0) return false;
    if (!st.got[i]) { if (carried() && performance.now() - (S._ordHint || -1e9) > 15000) { S._ordHint = performance.now(); sayNow(['The sockets wake in order. Water comes first.', 'The sockets wake in order. Land comes next.', 'The sockets wake in order. Soul comes next.', 'The sockets wake in order. Fire comes next.', 'The sockets wake in order. Dark comes next.', 'The sockets wake in order. The last one binds the rest.'][i], 3800, 'think'); } return false; }
    if ((putT -= dt) > 0) return true;
    putT = 1.7; st.got[i] = 0; st.put[i] = 1; placeShard(i, true); if (game.post) game.post.kick = 0.7;
    audio.altarHum(1); refreshAltar(); save(); S.dirty = true;
    const total = st.put.filter(Boolean).length;
    if (total >= NC) setTimeout(lightPortal, 1500); else { ui.card('Altar', `${SHARDS[i].name} set · ${total} of ${NC}`, '', 'event'); sayNow(['The first socket glows, faintly.', 'Two lights now. The stone remembers.', 'Three. The air hums.', 'Four. The ground answers.', 'Five. One more.'][total - 1] || '', 3400, 'nar'); }
    return true;
  }
  function lightPortal() {
    if (game.post) game.post.kick = 1.6;
    advance(ST.LIGHT); gate.lit = true; refreshAltar(); altarBeam = pillar(root, 0xffd070, aPos.x, aPos.y + 1.5, aPos.z, 0.5, 160, 0.12);
    $('flash').style.transition = 'opacity 1.2s'; $('flash').style.opacity = 1; setTimeout(() => { $('flash').style.opacity = 0; }, 350); audio.fanfare && audio.fanfare();
    if (game.reveal && !game.noCine) setTimeout(() => game.reveal.play({ p: { x: gate.x != null ? gate.x : aPos.x, z: gate.z != null ? gate.z : aPos.z }, title: 'The Portal Wakes', sub: 'Into the past', d0: 16, d1: 30, u0: 3, u1: 12, look: 4, sweep: 1.6, dur: 6.5 }), 900);
    ui.card('The portal wakes', '', 'Into the past', 'event'); sayNow('One by one the crystals answer. The altar blazes, and the dead portal roars back to life.', 4200, 'nar'); say('It does not lead home. The spirit said it opens on the island as it was. Into the past, then.', 4600, 'think');
  }
  S.portalLocked = (p) => {
    if (game.heli && game.heli.seated) return true;                          // the helicopter has its own way through
    if (p.id === 'temple' && !gate.lit) return true;
    return false;
  };
  S.onDeath = () => { st.deaths++; save(); };
  S.onBossKill = (a) => {
    if (!a.boss || st.bossDead) return; st.bossDead = true; audio.shard(); save();
    if (game.reveal && !game.noCine && isFinite(a.x)) setTimeout(() => game.reveal.play({ p: { x: a.x, z: a.z }, title: 'The Guardian Falls', sub: 'Elder Rex', d0: 16, d1: 26, u0: 3, u1: 10, look: 2.5, sweep: 1.4, dur: 5.5 }), 700);
    ui.card('The guardian falls', 'Elder Rex', '', 'event'); sayNow('The Elder Rex crashes to the ground. The clearing falls silent.', 3800, 'nar'); say('The helicopter is yours, if you can fix it. Go and inspect the wreck.', 3600, 'think'); S.manual = null; S.dirty = true;
  };
  S.onWraithKill = () => { st.vars.wk = (st.vars.wk || 0) + 1; };
  S.onKill = () => {};

  // ---- helicopter
  const heli = () => game.heli;
  function repairHeli() {
    if (st.repaired || !heli()) return; st.repaired = true; st.vars.repairT = 0; save();
    sayNow('You get to work on the rotor, the tank and the engine…', 3000, 'nar');
  }
  let jumpArmed = false;
  function heliJump() {
    if (jumpArmed || !game.dim.go) return; jumpArmed = true; const e = buildEscapePortal(); if (!e) { jumpArmed = false; return; }
    const h = heli();
    game.dim.go(() => {
      // fully black: the helicopter hangs in the air facing the new portal, which opens toward the sea behind it
      const fx = e.x + Math.cos(e.h) * 50, fz = e.z + Math.sin(e.h) * 50, hh = e.h + Math.PI;
      game.setWorld(0, fx, fz); h.setState(fx, Math.max(groundH(fx, fz), e.y) + 14, fz, hh, 0); game.player.yaw = -hh - Math.PI / 2; game.player.pitch = -0.08;
      e.k = 0.01; jumpArmed = false; st.vars.escaped = true; advance(ST.ESCAPE); save();
      sayNow('A new portal tears open beside the crash site. You are through.', 3600, 'nar'); say('Turn around and fly out over the sea. Don\'t look back.', 3800, 'think');
    });
  }
  S.heli = { repairHeli };

  // ------------------------------------------------------------------ the ending
  let fin = null;
  function finish() {
    if (fin) return; st.vars.done = true; advance(ST.DONE); save(); fin = { t: 0, ended: false };
    // the last shot: the helicopter clear of the barrier, the island falling away behind it
    { const h = heli(); if (game.reveal && !game.noCine && h && h.p && game.reveal.play({ p: h.p, live: true, force: true, title: 'Beyond the Barrier', sub: 'Captain Alex Rana · the only survivor', d0: 16, d1: 75, u0: 2, u1: 24, look: 0, sweep: 1.3, dur: 7.5 })) fin.wait = 7.8; }
    sayNow('Headquarters, this is Captain Rana, Raven-six. Do you copy? I am alive.', 4200, 'think'); setTimeout(() => say('…Raven-six? …We read you. My God, we read you.', 4200, 'HQ · radio'), 2000);
    audio.fanfare && audio.fanfare(); $('flash').style.transition = 'opacity 2s'; $('flash').style.opacity = 1; setTimeout(() => { $('flash').style.opacity = 0; }, 700);
    ui.setObjective('');
  }
  function showEnding() {
    const rel = game.weapons.S, min = st.t / 60;
    const rank = st.deaths <= 1 && min < 60 ? 'S' : st.deaths <= 4 && min < 100 ? 'A' : 'B';
    $('enS').textContent = 'The Cursed Island'; $('enH').textContent = 'You Escaped';
    $('enP1').textContent = 'Past the barrier the radio crackles back to life. "Headquarters, this is Captain Rana, Raven-six. I am alive." A long silence. Then: "…Raven-six? My God. We read you." Behind you the island shrinks to a green speck in a silver sea, as it was before anyone came: the barracks ash, the portal asleep, the guardians at peace.';
    $('enP2').textContent = 'Seven missions were sent to that island. One man came back.';
    $('endStats').innerHTML = [['Time', fmtT(st.t)], ['Journal pages', `${st.pages.filter((id) => PG.some((q) => q.id === id)).length}/${PG.length}`], ['Golden relics', `${rel.relics}/${rel.relicsTotal}`], ['Defeats', st.deaths], ['Rank', rank]].map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('');
    // the credits roll over the last frame first, then the screen with the numbers
    rollCredits(() => { $('ending').classList.remove('hidden'); requestAnimationFrame(() => $('ending').classList.add('show')); });
  }
  S.showEnding = showEnding;
  S.hideEnding = () => { $('ending').classList.remove('show'); $('ending').classList.add('hidden'); };

  // ------------------------------------------------------------------ objective text + map markers
  const carried = () => st.got.filter(Boolean).length, placed = () => st.put.filter(Boolean).length, nShards = () => carried() + placed();
  function nextShard() { // nearest-order suggestion: the first crystal still missing
    for (let i = 0; i < NC; i++) if (!st.got[i] && !st.put[i]) return i; return -1;
  }
  function bkObjective() {
    const B = slots.barracks, pl = game.player.pos;
    if (!B || !bkE || Math.hypot(pl.x - bkE.x, pl.z - bkE.z) > 40) return 'Find shelter: the old military compound';
    if (!st.candle) return 'Search the sleeping quarters';
    if (!st.key || !st.pages.includes('letters')) return 'Search the bunks in the sleeping quarters';
    if (!st.book) return 'Climb the iron stair to the room upstairs';
    return 'Read what they left behind';
  }
  function objective(dim) {
    const heliSeated = heli() && heli().seated;
    switch (st.stage) {
      case ST.WAKE: return st.radio ? 'Listen' : 'Search the wreck for anything useful';
      case ST.BARRACKS: return bkObjective();
      case ST.TEMPLE: return 'Follow the map and compass to the ancient temple';
      case ST.SHARDS: { const n = nShards(), i = nextShard(); const left = armyLeft().length; if (i < 0 || n >= NC) return cleared() ? 'Place the crystals on the altar, one by one, in their order' : !st.razed ? 'Burn the barracks: light the fuel drums in the garage' : `Burn what the army left standing: the watchtowers and the field lab (${left} left)`; return `${SHARDS[i].obj} (${n}/${NC})` + (i === 3 ? ` · ${st.frag.reduce((a, b) => a + b, 0)}/3` : '') + (cleared() ? '' : !st.razed ? ' · the barracks must burn' : ` · ${left} army ${left === 1 ? 'structure' : 'structures'} still to burn`); }
      case ST.LIGHT: return dim === 1 ? 'Find the research lab' : 'Step through the portal into the past';
      case ST.DINO: return dim === 0 ? 'Go back through the portal' : 'Find the old research lab';
      case ST.BOSS: return dim === 0 ? 'Return through the portal to the helicopter' : st.bossDead ? 'Inspect the helicopter on the landing pad' : 'Reach the helicopter — the Elder Rex guards it';
      case ST.CELL: return dim === 0 ? 'Return through the portal to the lost world' : 'Take the power cell from the jetty in the Tar Pits';
      case ST.CHIP: return dim === 0 ? 'Return through the portal to the lost world' : 'Recover the flight computer from the Raptor Nests';
      case ST.PARTS: {
        const past = [!st.fuel && 'the fuel drums from the Horned Nesting Ground', !st.rotor && 'the rotor bearing from the Raptor Hatchery'].filter(Boolean), needTool = !st.tool && toolDim === 0;
        if (dim === 0) return needTool ? 'Take the toolkit from the sealed mine' : past.length ? 'Go back through the temple portal: the nests still hold what you need' : 'Go back through the temple portal to the helicopter';
        if (toolDim === 1 && !st.tool) past.unshift('the toolkit from the hatchery');
        if (past.length === 2 && !needTool) return 'Take the fuel and the rotor bearing from the nests: the dinosaurs guard them like eggs';
        if (past.length) return 'Take ' + past[0] + (past.length > 1 ? ', then ' + past[1].split(' from ')[0] : '');
        return needTool ? 'Return through the portal: the toolkit is in the sealed mine, in your own time' : 'Back to the helicopter'; }
      case ST.REPAIR: return dim === 0 ? 'Go back through the temple portal to the helicopter' : 'Repair the helicopter';
      case ST.FLY: return dim === 0 ? 'Go back through the temple portal to the helicopter' : heliSeated ? 'Fly the helicopter into the portal' : 'Board the helicopter';
      case ST.ESCAPE: return 'Fly out over the sea, past the barrier';
      default: return '';
    }
  }
  function buildTargets() {
    const dim = game.dimension || 0, T = [], tmS = sites && sites.temple, pp = game.player && game.player.pos;
    // under the temple's walls the marker leads to the foot of the stairs, not straight at the stone
    const viaStairs = (o, label) => { if (!o || dim || !tmS || !tmS.stairFoot || !pp || !/^(Temple|Altar|Portal)$/.test(label)) return o; const P0 = world.pois && world.pois.temple, feet = pp.y - (game.player.eye || 1.7); if (!P0 || feet > tmS.top - 2.5 || Math.hypot(pp.x - P0.x, pp.z - P0.z) > 75) return o; const sf = tmS.stairFoot(); return Math.hypot(pp.x - sf.x, pp.z - sf.z) > 3.5 ? sf : o; };
    // the cabin's shard is inside: from outside, the marker leads to the door
    const viaDoor = (o, label) => { if (!o || dim || label !== 'Hearth Shard' || !pp || typeof cabinL !== 'function' || !cab) return o; const c = Math.cos(cab.yaw), s2 = Math.sin(cab.yaw), dx = pp.x - cab.x, dz = pp.z - cab.z, lx = dx * c + dz * s2, lz = -dx * s2 + dz * c; if (Math.abs(lx) < 2.9 && Math.abs(lz) < 3.6) return o; if (Math.hypot(dx, dz) > 30) return o; const q = cabinL(4.4, 0); return Math.hypot(pp.x - q.x, pp.z - q.z) > 1.2 ? { x: q.x, z: q.z, y: o.y } : o; };
    // the deep shard is down the cave: outside, the marker leads to the mouth; inside, from one bend of the tunnel to the next
    const viaCave = (o, label) => { const Z = P.cave && P.cave.zones; if (!o || dim || label !== 'Dark Crystal' || !Z || !Z.length || !pp) return o; if (Math.hypot(pp.x - o.x, pp.z - o.z) < 7 || Math.hypot(pp.x - Z[0].x, pp.z - Z[0].z) > 90) return o;
      let si = 0, sd = 1e9; Z.forEach((z, i) => { const d = Math.hypot(z.x - o.x, z.z - o.z); if (d < sd) { sd = d; si = i; } });
      let pi = -1, pd = 1e9; Z.forEach((z, i) => { const d = Math.hypot(z.x - pp.x, z.z - pp.z); if (d < z.r + 2 && d < pd) { pd = d; pi = i; } });
      if (pi < 0) return { x: Z[0].x, z: Z[0].z, y: o.y }; const ni = Math.min(si, pi + 2); return ni >= si ? o : { x: Z[ni].x, z: Z[ni].z, y: o.y }; };
    // the ruins' fragments: in the crypt (through its door) and on the giant's chest (up the ramp beside him)
    const viaRuin = (o, label) => { if (!o || dim || !pp) return o; const sl2 = label === 'Soul Crystal' ? slots.graves : label === 'Fire fragment 2' ? slots.colossus : null; if (!sl2) return o;
      const c = Math.cos(sl2.yaw), s2 = Math.sin(sl2.yaw), dx = pp.x - sl2.x, dz = pp.z - sl2.z, lx = dx * c + dz * s2, lz = -dx * s2 + dz * c, W2 = (ax, az) => ({ x: sl2.x + ax * c - az * s2, z: sl2.z + ax * s2 + az * c, y: o.y });
      if (Math.hypot(dx, dz) > 45) return o;
      if (label === 'Soul Crystal') { const inside = lx > -6.2 && lx < 0.2 && Math.abs(lz) < 2.6; return inside ? o : (lx > 0.2 && Math.abs(lz) < 2 && lx < 4.5 ? W2(-1, 1.2) : W2(4.6, 0)); }
      const feet = pp.y - (game.player.eye || 1.7); if (feet > (sl2.y || 0) + 3.4) return o; return Math.abs(lz - 4.6) < 1.6 && lx > -9.5 ? W2(0, 4.6) : W2(-11, 4.6); };
    // the research lab: from outside, through its front door
    const viaLab = (o, label) => { const B = world.planD && world.planD.lab; if (!o || label !== 'Research lab' || !B || !pp || !slots.lab) return o; const ph = slots.lab.yaw || 0, c = Math.cos(ph), s2 = Math.sin(ph), dx = pp.x - B.x, dz = pp.z - B.z, lx = dx * c + dz * s2, lz = -dx * s2 + dz * c; if (Math.hypot(dx, dz) > 40 || (Math.abs(lx) < 10.8 && Math.abs(lz) < 5.8)) return o; const W2 = (ax, az) => ({ x: B.x + ax * c - az * s2, z: B.z + ax * s2 + az * c, y: o.y }); return Math.abs(lx) < 1.4 && lz > 5.5 && lz < 9.5 ? W2(0, 3.5) : W2(0, 8.6); };
    // the power cell is at the far end of the jetty: from the shore, the marker leads to where the planks start
    const viaJetty = (o, label) => { const B = world.planD && world.planD.tarpit, sl3 = slots.tarpitCell; if (!o || label !== 'Power cell' || !B || !pp || !sl3) return o; const ph = sl3.yaw || 0, c = Math.cos(ph), s2 = Math.sin(ph), dx = pp.x - B.x, dz = pp.z - B.z, lx = dx * c + dz * s2, lz = -dx * s2 + dz * c; if (Math.hypot(dx, dz) > 45 || (Math.abs(lz + 2) < 1 && lx > -4.4 && lx < 10.6)) return o; return { x: B.x + 11.6 * c - (-2) * s2, z: B.z + 11.6 * s2 + (-2) * c, y: o.y }; };
    const add = (o0, label, primary = true) => { const o = viaJetty(viaLab(viaRuin(viaCave(viaDoor(viaStairs(o0, label), label), label), label), label), label); if (o) T.push({ x: o.x, z: o.z, y: o.y, label, main: true, primary, key: label + '@' + Math.round(o.x) + ',' + Math.round(o.z) }); };
    const dinoPortal = dn.portal, heliS = ruins.heliSite;
    switch (st.stage) {
      case ST.WAKE: if (!st.radio) add(slots.plane, 'Crashed plane'); break;
      case ST.BARRACKS: {
        const B = slots.barracks, pl = game.player.pos;
        if (!B || !bkE) { add(gate, 'Temple'); break; }
        if (Math.hypot(pl.x - bkE.x, pl.z - bkE.z) > 40) { add(BK('gate') || B, 'Barracks'); break; }
        if (!st.candle) add(BK('candle') ? { ...BK('candle'), y: BK('candle').y } : B, 'Candle');
        else { if (!st.key) add(BK('key'), 'Jeep key'); if (!st.pages.includes('letters')) add(BK('letters'), 'Letters', false); if (!st.book) add(B, 'Upstairs', !st.key ? false : true); }
        if (!st.can) add(BK('can'), 'Jerrycan', false);
        break;
      }
      case ST.TEMPLE: add(gate, 'Temple'); break;
      case ST.SHARDS: {
        const n = nShards();
        if (!st.razed && drums) add(drums, 'Fuel drums', n >= NC);
        for (const a of armyLeft()) add({ x: a.x, y: a.y + 2, z: a.z }, a.kind === 'wtower' ? 'Watchtower' : 'Field lab', n >= NC && !!st.razed);
        if (n >= NC) { if (cleared()) add(aPos, 'Altar'); break; }
        const nx = nextShard();
        for (let i = 0; i < NC; i++) if (!st.got[i] && !st.put[i]) {
          if (i === 3) { fragSpots.forEach((q, k) => { if (q && !st.frag[k]) add(q, 'Fire fragment ' + (k + 1), i === nx); }); } else add(crystalPos[i], SHARDS[i].name, i === nx);
        }
        break;
      }
      case ST.LIGHT: case ST.DINO: if (dim === 0) add(gate, 'Portal'); else if (st.stage === ST.LIGHT || st.stage === ST.DINO) add(slots.lab, 'Research lab'); break;
      case ST.BOSS: if (dim === 0) add(gate, 'Portal'); else add(heliS || slots.pod, 'Helicopter'); break;
      case ST.CELL: if (dim === 0) add(gate, 'Portal'); else add(cellSpot, 'Power cell'); break;
      case ST.CHIP: if (dim === 0) add(gate, 'Portal'); else add(chipSpot, 'Flight computer'); break;
      case ST.PARTS: { const inPast = (!st.fuel || !st.rotor || (toolDim === 1 && !st.tool));
        if (dim === 0) { if (!st.tool && toolDim === 0) add(toolSpot, 'Toolkit'); else add(gate, 'Portal'); }
        else { if (!st.tool && toolDim === 1) add(toolSpot, 'Toolkit'); if (!st.fuel) add(fuelSpot, 'Fuel'); if (!st.rotor) add(rotorSpot, 'Rotor bearing'); if (!inPast) add(st.tool ? (heliS || slots.pod) : dinoPortal, st.tool ? 'Helicopter' : 'Portal'); }
        break; }
      case ST.REPAIR: if (dim === 0) add(gate, 'Portal'); else add(heliS || slots.pod, 'Helicopter'); break;
      case ST.FLY: if (dim === 0) add(gate, 'Portal'); else if (heli() && heli().seated) add(dinoPortal, 'Portal'); else add(heliS || slots.pod, 'Helicopter'); break;
      // the way out: a mark over the open sea, past the barrier, straight out from the island along the way the helicopter is going
      case ST.ESCAPE: if (dim === 0) { const h = heli(), q = h && h.p ? h.p : pp; if (q) { const dx = q.x - MAIN.x, dz = q.z - MAIN.z, l = Math.hypot(dx, dz) || 1, R = MAIN.R + 200; add({ x: MAIN.x + dx / l * R, z: MAIN.z + dz / l * R, y: 40 }, 'Open sea'); } } break;
      default: break;
    }
    S._tg = T;
  }
  S.targets = () => S._tg || []; S.buildTargets = () => buildTargets(); S.objective = (d) => objective(d || 0);
  // the goal the beacon, the map and the compass emphasise: the player's own pick (Y / map click), else the nearest main-story goal
  S.manual = null;
  S.tracked = () => {
    const T = S._tg; if (!T || !T.length) return null;
    if (S.manual) { const f = T.find((q) => q.key === S.manual); if (f) return f; S.manual = null; }
    const pl = game.player.pos; let best = null, bd = 1e18, last = null;
    for (const q of T) { if (!q.main || !q.primary) continue; const d = (q.x - pl.x) ** 2 + (q.z - pl.z) ** 2; if (q.key === S._lastKey) last = { q, d }; if (d < bd) { bd = d; best = q; } }
    if (!best) for (const q of T) { const d = (q.x - pl.x) ** 2 + (q.z - pl.z) ** 2; if (d < bd) { bd = d; best = q; } }
    if (last && best && last.q !== best && last.d < bd * 1.5) best = last.q;       // no flip-flopping between two near-equal goals
    if (best) S._lastKey = best.key; return best;
  };
  S.track = (key) => {
    S.manual = key; const q = S.tracked(); if (!q) return null; S.idle = 0;
    const pl = game.player.pos; ui.tip(q.label + '  \u00b7  ' + fmtD(Math.hypot(q.x - pl.x, q.z - pl.z)), 2400, 'track'); if (game.audio && game.audio.ping) game.audio.ping();
    return q;
  };
  S.cycle = () => {
    const T = S._tg || []; if (T.length < 2) { ui.tip(T.length ? 'That is your only goal right now.' : 'There is nothing to track right now.', 2400, 'tip'); return null; }
    const i = T.indexOf(S.tracked()); return S.track(T[(i + 1) % T.length].key);
  };

  // ------------------------------------------------------------------ journal
  function renderJournal() {
    const dim = game.dimension || 0, obj = objective(dim) || 'Explore freely';
    let h = `<div class="jh"><div><small>The Cursed Island</small><b>${esc(['The Crash', 'The Barracks', 'The Temple', 'The Six Crystals', 'The Portal', 'The Past', 'The Guardian', 'The Power Cell', 'The Nests', 'Parts & Fuel', 'The Repair', 'The Flight', 'The Escape', 'Escaped'][st.stage] || 'Journal')}</b></div><button id="jClose">Close · J</button></div>`;
    h += `<p class="jo"><em>Objective</em> ${esc(obj)}</p>`;
    h += `<div class="js">${SHARDS.map((d, i) => { const g = st.got[i] || st.put[i], p = st.put[i]; const extra = i === 3 && !g ? ` (${st.frag.reduce((a, b) => a + b, 0)}/3)` : ''; return `<span class="${g ? 'on' : ''}" style="--c:#${d.col.toString(16).padStart(6, '0')}"><i></i>${d.name}<small>${g ? (p ? 'on the altar' : 'carried') : esc(d.hint) + extra}</small></span>`; }).join('')}</div>`;
    h += `<h3>Journal pages · ${st.pages.filter((id) => PG.some((q) => q.id === id)).length}/${PG.length}</h3><div class="jp">`;
    for (const p of PG) { const f = st.pages.includes(p.id); h += f ? `<article><small>${esc(p.by)}</small><b>${esc(p.title)}</b><p>${esc(p.text)}</p></article>` : `<article class="lock"><small>?</small><b>Undiscovered page</b><p>Somewhere on the islands…</p></article>`; }
    h += '</div>';
    $('jBody').innerHTML = h; const b = $('jClose'); if (b) b.addEventListener('click', () => game.closeOverlay && game.closeOverlay());
  }
  S.renderJournal = renderJournal;

  // ------------------------------------------------------------------ guidance: arrival cues, ambient narration, a nudge when you wander
  let idle = 0, bestD = 1e9, hintN = 0, lastObj = '', nearKey = '', dinoT = 0;
  const NEAR_OK = new Set(['Temple', 'Altar', 'Research lab', 'Helicopter', 'Portal', 'Barracks', 'Crashed plane', 'Power cell', 'Flight computer', 'Land Crystal', 'Fuel drums']);
  const NEAR = ['Almost there.', 'This should be the place.', 'Stay sharp. It is close.', 'Something glimmers nearby.'];
  const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  function hintLine(tg, d, pl) {
    const dir = DIRS[Math.round(Math.atan2(tg.x - pl.x, -(tg.z - pl.z)) / (Math.PI / 4) + 8) % 8], dd = fmtD(d), n = hintN++;
    return [`Your goal is about ${dd} to the ${dir}. Follow the golden marker.`, `Head ${dir}. The map (N) shows the way too.`, st.compass && st.stage <= ST.SHARDS ? `The compass needle strains ${dir}. ${dd} to go.` : `${dd} to the ${dir}. Keep the marker in sight.`, `Still ${dd} out, to the ${dir}.`][n % 4];
  }
  function guide(dt, pl, dim) {
    const quiet = !ui.subCur && !ui.subQ.length && !(ui.hold > 0) && !game.dead;
    const tg = S.tracked();
    if (ui.obj !== lastObj) { lastObj = ui.obj; idle = 0; bestD = 1e9; hintN = 0; }
    if (tg && pl.alive) {
      const d = Math.hypot(tg.x - pl.x, tg.z - pl.z); idle += dt; S.idle = idle;
      if (d < bestD - 25) { bestD = d; idle = 0; }
      if (d < 55 && tg.main && tg.primary && nearKey !== tg.key && NEAR_OK.has(tg.label)) { nearKey = tg.key; if (quiet) say(NEAR[(Math.random() * NEAR.length) | 0], 2600, 'think'); }
      if (idle > 85 && d > 45 && quiet) { say(hintLine(tg, d, pl), 4400, 'think'); idle = hintN >= 3 ? -70 : 50; }
    }
    // first-time ambient beats
    if (pl.alive && quiet && st.stage >= ST.TEMPLE) {
      const sk = game.sky, e = sk && sk.state ? sk.state.e || 0 : 1;
      if (dim === 0 && e < -0.02 && sk.hours > 12) once('dusk', () => say('Night is coming. The forest is worse in the dark. Stay near the light.', 4400, 'think'));
      else if (dim === 0 && sk && sk.weather > 0.75) once('rain', () => say('Rain drums on the canopy. It almost drowns out the silence.', 3800, 'nar'));
      else if (game.health && game.health.hp < game.health.max * 0.3) once('hurt', () => say(TT('You are badly hurt and you will not recover on your own. Stand still and press M for a medkit or B for a bandage.', 'You are badly hurt and you will not recover on your own. Stand still and tap M for a medkit or B for a bandage.'), 4200, 'warn'));
    }
    if (dim === 1 && st.stage >= ST.DINO && pl.alive) { dinoT += dt; if (dinoT > 40 && quiet) once('dinoSteps', () => say('The ground trembles. Something very large is moving nearby.', 4200, 'nar')); }
  }

  // ------------------------------------------------------------------ per-frame
  let tgT = 0, darkSm = 0, labCool = 0;
  S.enabled = true;
  S.setEnabled = (on) => {
    S.enabled = on;
    if (!on) { gate.lit = true; S._tg = []; for (const T of things) T.g.visible = false; for (const p of pages) p.g.visible = false; game.darkAmt = 0; ui.setObjective(''); game.heli && game.heli.repair && game.heli.repair(); }
    else { gate.lit = st.stage >= ST.LIGHT; S.dirty = true; }
  };
  // ---- establishing shots (reveal.js): the first sight of each place of the story, once per save
  const vol0 = (world.volcanoes || []).filter((v) => v.x < 0)[0], volP = (world.volcanoes || []).filter((v) => v.x > 0)[0];
  const SHOTS_AT = [
    // [id, world, place, trigger radius, title, line under it, camera: distance from..to, height from..to, look height, earliest stage]
    ['barracks', 0, bkE, 62, 'The Ruined Barracks', 'Site 7 garrison', 58, 40, 9, 20, 3, 0],
    ['temple', 0, P.temple, 75, 'The Ancient Temple', 'The centre point of the universe', 70, 46, 8, 26, 6, 0],
    ['lighthouse', 0, lh && P.lighthouse, 70, 'The Lighthouse', 'Water crystal', 60, 44, 10, 34, 14, ST.SHARDS],
    ['hamlet', 0, slots.hamlet, 70, 'The Ruined Village', 'Land crystal', 70, 48, 10, 26, 2, ST.SHARDS],
    ['graves', 0, slots.graves, 62, 'The Graveyard', 'Soul crystal', 52, 36, 6, 18, 2, ST.SHARDS],
    ['volcano', 0, vol0, vol0 ? vol0.Rb + 40 : 0, 'The Volcano', 'Fire crystal · first fragment', 230, 170, 40, 110, 50, ST.SHARDS],
    ['colossus', 0, slots.colossus, 62, 'The Fallen Colossus', 'Fire crystal · second fragment', 54, 38, 8, 22, 5, ST.SHARDS],
    ['colonnade', 0, slots.colonnade, 62, 'The Sunken Colonnade', 'Fire crystal · last fragment', 54, 38, 7, 20, 3, ST.SHARDS],
    ['cave', 0, P.cave, 55, 'The Cave', 'Dark crystal', 50, 34, 8, 18, 3, ST.SHARDS],
    ['jungle', 0, jungle, 80, 'The Darkest Jungle', 'Unified crystal', 66, 44, 14, 30, 3, ST.SHARDS],
    ['mine', 0, slots.mine, 55, 'The Sealed Mine', 'The toolkit', 46, 30, 6, 16, 2, ST.PARTS],
    ['past', 1, dn.portal, 60, 'The Past', 'The same island, long before', 40, 90, 10, 60, 6, ST.DINO],
    ['lab', 1, slots.lab, 66, 'Chronos Research Lab', 'Still running', 58, 40, 8, 20, 3, ST.DINO],
    ['pad', 1, ruins.heliSite || slots.pod, 60, 'The Helicopter Pad', 'The last way out', 50, 32, 7, 16, 2, ST.DINO],
    ['hatch', 1, dn.hatch, 62, 'Raptor Hatchery', 'Rotor bearing', 48, 34, 9, 20, 1, ST.PARTS],
    ['horn', 1, dn.horn, 70, 'Horned Nesting Ground', 'Fuel', 56, 40, 10, 22, 1, ST.PARTS],
  ].filter((q) => q[2]);
  let shotCool = 4;
  function shotsTick(dt, dim, px, pz) {
    if (!game.reveal || game.noCine || game.cine || game.dead || game.player.seated || !st.radio) return;
    if ((shotCool -= dt) > 0) return; shotCool = 0.4;
    const seen = st.vars.rv || (st.vars.rv = {});
    for (const [id, w, p, r, title, sub, d0, d1, u0, u1, look, from] of SHOTS_AT) {
      if (w !== dim || seen[id] || st.stage < from || Math.hypot(px - p.x, pz - p.z) > r) continue;
      seen[id] = 1; save();
      // not in the middle of a fight: the place is simply marked as seen
      const hot = (L) => (L || []).some((a) => !a.dead && !a.dormant && (a.state === 'chase' || a.state === 'attack' || a.state === 'charge') && Math.hypot(a.x - px, a.z - pz) < 45);
      if (hot(game.animals && game.animals.list) || hot(game.dinos && game.dinos.list)) return;
      if (game.reveal.play({ p: { x: p.x, z: p.z }, title, sub, d0, d1, u0, u1, look, dur: id === 'past' || id === 'volcano' ? 6 : 4.6 })) shotCool = 8;
      return;
    }
  }
  S.update = (t, dt, pl) => {
    if (!S.enabled) return;
    const dim = game.dimension || 0, px = pl.x, py = pl.y, pz = pl.z, heliSeated = heli() && heli().seated;
    shotsTick(dt, dim, px, pz);
    if (!st.vars.done && dt > 0) st.t += dt;
    // collectibles
    for (const T of things) {
      const act = !game.cine && !game.wakeHold && !T.taken && (T.active ? T.active() : true), vis = act && T.dim === dim && (T.p.x - px) ** 2 + (T.p.z - pz) ** 2 < (T.vis || 600) ** 2;
      if (T.g.visible !== vis) T.g.visible = vis; if (!vis) continue;
      const m = T.mesh.userData.m; if (m) m.rotation.y = t * 1.1 + T.ph; if (T.mesh.userData.r) T.mesh.userData.r.rotation.z = t * 0.7; T.mesh.position.y = Math.sin(t * 1.6 + T.ph) * 0.14;
      const dx = T.p.x - px, dz = T.p.z - pz;
      if (dx * dx + dz * dz < T.r * T.r && Math.abs(py - (T.p.y - 0.9)) < T.dy && pl.alive && !heliSeated) { T.taken = true; T.g.visible = false; T.take(); }
    }
    for (const p of pages) {
      if (p.taken) continue; const dx = p.x - px, dz = p.z - pz, d2 = dx * dx + dz * dz, vis = !game.cine && !game.wakeHold && d2 < 260 * 260 && p.dim === dim; if (p.g.visible !== vis) p.g.visible = vis; if (!vis) continue;
      p.m.rotation.y = t * 1.2 + p.ph; p.m.position.y = 0.3 + Math.sin(t * 2 + p.ph) * 0.06;
      if (d2 < 1.8 * 1.8 && Math.abs(py - p.y) < 3.2 && pl.alive && !heliSeated) collectPage(p);
    }
    // the spirit waits by the altar from the agreement until the gate wakes ('The spirit was waiting')
    { const show = dim === 0 && st.stage === ST.SHARDS && !game.cine && !(game.worldFilm && game.worldFilm.on), sd = Math.hypot(spiritAt.x - px, spiritAt.z - pz);
      if (show && !spirit && sd < 140) { try { spirit = buildGuide(); spirit.root.position.set(spiritAt.x, spiritAt.y + (spirit.floatY || 0.55), spiritAt.z); root.add(spirit.root); } catch (e) { spirit = { root: new THREE.Group(), update() {} }; } }
      if (spirit) { spirit.root.visible = show && sd < 160;
        if (spirit.root.visible) { spirit.update(t, 1); spirit.root.position.y = spiritAt.y + (spirit.floatY || 0.55) + Math.sin(t * 0.8) * 0.08; spirit.root.rotation.y = Math.atan2(px - spiritAt.x, pz - spiritAt.z);
          if (sd < 14 && pl.alive) { const SP = 'The spirit';
            if (nShards() >= NC && cleared()) once('spAll', () => say('You kept your word, soldier. Set them in their order: water, land, soul, fire, dark, and last the one that binds them.', 7000, SP));
            else if (nShards() >= NC) once('spTrace', () => say('You carry all six. But what they built still stands on my island. Every trace, soldier.', 5600, SP));
            else if (nShards() >= 1) once('spWait', () => say('Six stones, and every trace of them gone. Then the gate will wake. I will be here.', 5600, SP)); } } } }
    // altar
    { const dx = aPos.x - px, dz = aPos.z - pz;
      if (dim === 0 && pl.alive && dx * dx + dz * dz < 3.2 * 3.2 && Math.abs(py - aPos.y) < 3 && st.stage >= ST.TEMPLE && st.stage < ST.LIGHT) {
        if (!depositShards(dt) && st.stage === ST.SHARDS && cleared() && !carried() && t - (S._hintT || -99) > 30) { S._hintT = t; say(`The altar needs all six crystals (${placed()} of ${NC} set).`, 3200, 'think'); }
      }
      for (const k in placedMesh) { const g = placedMesh[k]; g.userData.m.rotation.y = t * 0.9; g.userData.r.rotation.z = t * 0.7; }
      if (altarBeam) altarBeam.material.opacity = 0.08 + 0.06 * (game.nightK || 0) + 0.02 * Math.sin(t * 1.5);
    }
    gate.n = st.put.filter(Boolean).length;
    // temple: the door is shut. Walk up to it and try it (E): it does not move, and the temple shows him why: a short film, narrated,
    // then the spirit in the doorway (the 'spirit' film): who he is, what happened here, and the agreement.
    templeNear = false;
    if (dim === 0 && st.stage >= ST.TEMPLE && !st.templeSeen && pl.alive && !templeBusy) {
      const dx = gate.x - px, dz = gate.z - pz, d2 = dx * dx + dz * dz;
      if (d2 < 90 * 90 && !templePrep && game.cuts && game.cuts.prep) { templePrep = true; /* the temple film is shot on the island itself: nothing to build ahead */ }
      // standing on the top step, in front of the shut door
      const dr = sites.temple && sites.temple.door; if (dr) { const ox = px - dr.x, oz = pz - dr.z, u = ox * dr.nx + oz * dr.nz, v = -ox * dr.nz + oz * dr.nx; templeNear = u > 0.1 && u < 3.4 && Math.abs(v) < 2.1 && Math.abs(py - 1.7 - dr.y) < 2.2; }
    }
    // (the E prompt itself is drawn by homestead.js, which owns the prompt line: see doorNear / tryDoor)
    if (dim === 0 && st.stage === ST.WAKE && game.wraiths) { /* quiet at the start */ }
    // entering the lost world
    if (dim === 1) {
      if (st.stage === ST.LIGHT) { advance(ST.DINO); say('The air is heavy and strange. Dark clouds crawl over a sky the colour of a bruise.', 4400, 'nar'); say('This is a world of dinosaurs. The scientists who built the portal were studying it.', 4400, 'nar'); say('Find their research lab. Someone must have left answers.', 3800, 'think'); }
      if (st.stage === ST.DINO && slots.lab && pl.alive) {
        const dx = slots.lab.x - px, dz = slots.lab.z - pz;
        if (dx * dx + dz * dz < 4.2 * 4.2 && Math.abs(py - slots.lab.y) < 4) {
          giveJournal('lab'); audio.page(); advance(ST.BOSS);
          sayNow('Chronos field lab: they came through to study this world, and then the portal closed behind them.', 4800, 'sys');
          say('LOG: the field helicopter is grounded at landing zone 2, past the tar pits. It is our only way home.', 4600, 'sys');
          say('It is guarded by a giant, the Elder Rex, and a pack of raptors. Anything that sees you will hunt you.', 5000, 'warn');
          say('Gunfire carries for miles. If the rex hears it, it will come. If you lose it, it goes back to the helicopter.', 5000, 'think');
          save();
        }
      }
      // at the helicopter after the rex has fallen
      if (st.stage === ST.BOSS && st.bossDead && ruins.heliSite) {
        const hs = ruins.heliSite, dx = hs.x - px, dz = hs.z - pz;
        if (dx * dx + dz * dz < 10 * 10) {
          giveJournal('pod'); advance(ST.CELL); save();
          sayNow('She is dead. No power, no flight computer, a seized rotor and a dry tank.', 4400, "Pilot's log");
          say('The spare power cell is on the jetty in the Tar Pits. The raptors dragged the flight computer to their nests.', 5000, "Pilot's log");
          say('And a toolkit and fuel: the stores went missing in the raptor attack. First, the Tar Pits: head for the marker.', 4200, 'think');
        }
      }
      if (pl.alive && st.stage === ST.CELL && slots.tarpitCell && Math.hypot(px - slots.tarpitCell.x, pz - slots.tarpitCell.z) < 60) once('tarpit', () => say('Tar bubbles on both sides of the jetty. Something shiny waits at the far end.', 3800, 'nar'));
      if (pl.alive && st.stage === ST.CHIP && dn.nests && Math.hypot(px - dn.nests.x, pz - dn.nests.z) < 70) once('nests', () => say('Raptors nest here. Their chirping stops as you step closer.', 3800, 'warn'));
      if (pl.alive && st.stage === ST.PARTS && dn.hatch && !st.rotor && Math.hypot(px - dn.hatch.x, pz - dn.hatch.z) < 60) once('hatch', () => { say('Eggs, dozens of them. And in the middle of the hatchery, in a nest of its own, a ring of bright steel: the rotor bearing.', 4400, 'nar'); say('The mothers will not be far.', 2600, 'warn'); });
      if (pl.alive && st.stage === ST.PARTS && dn.horn && !st.fuel && Math.hypot(px - dn.horn.x, pz - dn.horn.z) < 70) once('horn', () => say('Two triceratops, sitting on the fuel drums as if they were eggs. Step into that clearing and they will charge.', 4600, 'warn'));
      // repairing
      if (st.stage === ST.REPAIR && heli() && heli().mode === 'wreck' && ruins.heliSite) {
        const hs = ruins.heliSite, dx = hs.x - px, dz = hs.z - pz;
        if (dx * dx + dz * dz < 9 * 9 && pl.alive && !st.vars.repairT && !st.repaired) repairHeli();
      }
      if (st.repaired && st.stage === ST.REPAIR) {
        st.vars.repairT = (st.vars.repairT || 0) + dt;
        if (st.vars.repairT > 2.5 && !st.vars.r1) { st.vars.r1 = 1; say('Rotor bearings freed. Fuel line reconnected…', 2600, 'think'); }
        if (st.vars.repairT > 7) { heli().repair(); audio.fanfare && audio.fanfare(); advance(ST.FLY); ui.card('Helicopter repaired', '', 'She will fly', 'event'); sayNow('The engine catches. The rotor turns.', 3400, 'nar'); say('Board the helicopter (E) and fly through the portal.', 4000, 'tip'); }
      }
    }
    if (dim === 0 && st.stage === ST.BOSS && !st.vars.backHome) { /* nothing special */ }
    if (st.stage === ST.PARTS && dim === 1 && st.tool && st.fuel && st.rotor) advance(ST.REPAIR);
    if (dim === 0 && st.stage === ST.REPAIR && !st.vars.repNote) { /* stay */ }
    // flying
    if (heliSeated && dim === 1 && st.stage === ST.FLY && dn.portal) {
      const pt = dn.portal, h = heli(), d = Math.hypot(h.p.x - pt.x, h.p.z - pt.z);
      const k = sstep(140, 40, d); if (S.dinoGate) S.dinoGate.group.scale.setScalar(1 + 2.2 * k);
      if (d < 22 && Math.abs(h.p.y - (pt.y + 3.3)) < 20) heliJump();
      else if (d < 70 && h.p.y - pt.y < 45) { const k2 = (1 - d / 70) * 6 * Math.min(0.05, dt); h.p.x += (pt.x - h.p.x) / d * k2; h.p.z += (pt.z - h.p.z) / d * k2; }   // close in, the portal draws the craft in
      if (!st.vars.flyTip && h.alt > 3) { st.vars.flyTip = true; once('fly', () => say('The portal is back where you came in. Follow the green glow.', 3600, 'think')); }
    } else if (S.dinoGate && dim === 1 && S.dinoGate.group.scale.x > 1.01) S.dinoGate.group.scale.setScalar(Math.max(1, S.dinoGate.group.scale.x - dt * 1.5));
    // the escape portal grows in, then the island is left behind
    if (escP) {
      if (dim === 0 && escP.k > 0 && escP.k < 1) { escP.k = Math.min(1, escP.k + dt * 0.45); escP.pt.group.scale.setScalar(Math.max(0.01, 3.2 * escP.k * escP.k * (3 - 2 * escP.k))); escP.Lp.intensity = 6 * escP.k; }
      escP.pt.update(t, game.nightK || 0, 800);
      if (st.stage === ST.ESCAPE && dim === 0 && heliSeated) {
        const h = heli(), d = Math.hypot(h.p.x - MAIN.x, h.p.z - MAIN.z);
        if (d > MAIN.R + 170 && h.alt > 12) finish();
        else if (d > MAIN.R + 60 && !st.vars.farNote) { st.vars.farNote = true; say('Keep going. The open sea is ahead.', 3200, 'think'); }
      }
    }
    // guards: first sight of a lair
    if (dim === 0 && pl.alive) {
      const near = (o, r) => o && Math.hypot(px - o.x, pz - o.z) < r;
      if (st.stage >= ST.CELL && st.stage <= ST.PARTS && !st.tool) spawnPartsGuards();
      if (st.stage === ST.PARTS && !st.tool && toolDim === 0 && near(slots.mine, 55)) once('mine', () => { say('The mine. Boards over the mouth, torn away from the inside.', 3800, 'nar'); say('The dead miners never left. Get the toolkit and get out.', 3400, 'warn'); });
      if (st.stage === ST.BARRACKS && bkE && near(bkE, 45)) once('bkArrive', () => { sayNow('A broken fence. Barbed wire hanging off the posts. A watchtower by the gate, and someone still up there, watching. Nothing but bones.', 5200, 'nar'); say('Two trucks and a jeep, burnt out by the gate. Four buildings. Whatever happened here, it happened fast.', 4800, 'think'); say('The sleeping quarters are open. It is getting dark in there: find a light.', 4200, 'think'); });
      if (st.stage === ST.BARRACKS && st.book === 0 && st.key && BK('stairs') && near(BK('stairs'), 8)) once('bkStairs', () => say('An iron stair, rusted through in places, up the outside wall. Carefully.', 3400, 'think'));
      if (st.stage === ST.BARRACKS && near(BK('upper'), 6) && !st.book) once('bkUpper', () => { sayNow('This is no barracks room. Equations on a whiteboard. Drawings of time machines, crystals, maps. A chemistry bench, a radio desk, broken glass everywhere.', 5400, 'nar'); });
      if (lh && !has(0) && near(P.lighthouse, 95)) once('wolves', () => say('Wolves circle the lighthouse. The Water Crystal is at the top.', 4000, 'think'));
      if (slots.hamlet && !has(1) && near(slots.hamlet, 70)) once('village', () => { say('The village. Around ten houses, empty for years.', 3600, 'nar'); say('The ground is moving. They are coming up out of the soil.', 3800, 'warn'); });
      if (slots.graves && !has(2) && near(slots.graves, 45)) once('graves', () => say('Pale shapes drift between the graves. The Soul Crystal is in the crypt.', 3800, 'nar'));
      if (firePos && !st.frag[0] && !has(3) && near(firePos, 90)) once('lava', () => say('Rivers of lava down the mountain. The fragment is on the rock between them. One wrong step and it is over.', 4600, 'warn'));
      if (slots.colossus && !st.frag[1] && !has(3) && near(slots.colossus, 55)) once('bears', () => say('Bears have made a den under the fallen giant.', 3600, 'think'));
      if (slots.colonnade && !st.frag[2] && !has(3) && near(slots.colonnade, 55)) once('colonnade', () => say('Nothing moves in the colonnade. That is worse.', 3400, 'nar'));
      if (cv && !has(4) && near(P.cave, 60)) once('tigers', () => say('Three tigers prowl in the caves. Go in loaded.', 3800, 'warn'));
      if (!has(5) && near(jungle, 85)) once('jungle', () => { say('The trees close in. The light fades. Everything on this island seems to be waiting in here.', 4200, 'nar'); say(TT('Press F to switch on your torch.', 'Tap LIGHT to switch on your torch.'), 3400, 'tip'); });
      if (st.stage === ST.SHARDS && !st.razed && nShards() >= 1 && bkE && near(bkE, 40)) once('bkBurn', () => say('The barracks. The spirit wants it gone. There were fuel drums in the garage.', 4200, 'think'));
    }
    razeTick(dt); armyTick(dt);
    if (dim === 0) runeUpdate(dt, pl);
    // darkness over the jungle and the mine
    { let dk = 0; if (dim === 0) for (const z of darkZones) { if ((z.id === 'jungle' && has(5)) || (z.id === 'colonnade' && (st.frag[2] || has(3))) || (z.id === 'mine' && st.tool)) continue; const d = Math.hypot(px - z.x, pz - z.z); dk = Math.max(dk, z.w * (1 - sstep(z.r * 0.45, z.r, d))); }
      darkSm += (dk - darkSm) * (1 - Math.exp(-dt * 1.4)); game.darkAmt = darkSm; }
    if (fin) { fin.t += dt; if (fin.t > (fin.wait || 4.5) && !fin.ended) { fin.ended = true; if (game.openEnding) game.openEnding(); } }
    tgT -= dt; if (tgT <= 0 || S.dirty) { tgT = 0.25; S.dirty = false; buildTargets(); ui.setObjective(objective(dim)); }
    guide(dt, pl, dim);
  };
  S.reset = () => {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    if (game.radio) game.radio.reset();
    Object.assign(st, fresh());
    save(); try { localStorage.removeItem('verdant.save.story.v2'); localStorage.removeItem('verdant.sites'); } catch (e) { /* ignore */ } { const u = new URL(location.href); u.search = '?mode=story&start=new'; location.href = u.toString(); }
  };
  S.respawnSpot = () => {
    if (game.dimension === 1) return { dim: 1, x: dn.spawn ? dn.spawn.x : dn.portal.x, z: dn.spawn ? dn.spawn.z : dn.portal.z };
    return null;
  };
  // the player wakes up in the wreck on a fresh game; a saved game continues near where the story left off
  // waking up in the wreck: black, a ringing in the ears, the picture swimming into focus
  function wake() {
    const l = $('lids');
    if (l) { l.classList.remove('go'); void l.offsetWidth; l.classList.add('go'); setTimeout(() => l.classList.remove('go'), 4700); }
    audio.ring && audio.ring();
  }
  // what he had on him: the rifle, the pistol, a little ammunition, bandages and a torch
  function giveKit() {
    if (st.vars.kit) return; st.vars.kit = 1; const Wp = game.weapons;
    Wp.give('rifle', true); Wp.give('ammoR', true); Wp.give('pistol', true); Wp.give('ammoP', true); Wp.give('bandage', true); Wp.give('bandage', true); Wp.give('bandage', true); save();
  }
  // the jeep in the barracks garage: no key and no fuel until he finds both
  { const jp = BK('jeep'); const V = game.vehicles;
    if (jp && V && game.mode === 'story') { const v = V.list.find((q) => q.kind === 'jeep'); if (v) { v.bk = true; V.park(v, jp.x, jp.z, jp.h); } }
    if (V) V.lock = (v) => { if (game.mode !== 'story' || !v.bk) return null; if (v.wrecked) return 'Burnt out. It will never run again.'; if (st.jeep) return null; return !st.key && !st.can ? 'No key, and the tank is dry' : !st.key ? 'It needs a key' : 'The tank is dry'; };
  }
  if (game.mode === 'story') { applyRazed(); for (const a of ARMY) if (burntOf()[a.id]) applyArmy(a); }
  S.begin = () => {
    if (st.intro && st.radio && st.stage === ST.WAKE) advance(ST.BARRACKS);      // reloaded in the middle of the headquarters call
    S.dirty = true; buildTargets(); ui.setObjective(objective(game.dimension || 0));
    if (!st.intro) {
      const afterCrash = () => {
        st.intro = true; save();
        { const tg = slots.plane || planeE || startLoc; game.tele(startLoc.x, startLoc.z, 0, Math.atan2(-(tg.x - startLoc.x), -(tg.z - startLoc.z))); }
        game.sky.setHours(8.15); game.sky.setWeather(0.12); game.sky.wxT = 240;      // a clear morning, the sun well up
        // no music from the crash until he is on his feet
        const go = () => { if (audio.holdMusic) audio.holdMusic(false); chapterCard(0, 600); giveKit(); say('Rifle, pistol, a few magazines, bandages, a torch. That is everything I have.', 4600, 'think'); say('The radio. If anything in that wreck still works, I need it.', 4200, 'think'); };
        const eyes = () => { wake(); ui.hold = 4.4; if (game.health) game.health.hp = Math.min(game.health.hp, 70);   /* he comes out of the crash hurt: the bandages in his pack are for this */ if (!game.noCine) firstLook(go); else go(); };
        // Waking, seen through his own eyes and kept short: the sky, then up onto his feet and the wreck still burning. One line, then control.
        const firstLook = (done) => {
          const pl = game.player, p0 = { x: pl.pos.x, z: pl.pos.z }, gy0 = groundH(p0.x, p0.z), toP = Math.atan2(planeE.z - p0.z, planeE.x - p0.x), END = 8.6;
          const sm = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (a, b, k) => a + (b - a) * k;
          const LINE = { at: 3.6, clip: 'wake_a', text: "They're dead... All of them.", ms: 3400 };
          const camAt = (tt) => {
            const ey = pl.pos.y, rise = sm(1.8, 5.2, tt), y = mix(gy0 + 0.3, ey, rise) + Math.sin(tt * 1.9) * 0.02 * rise * (1 - sm(6, END, tt));
            const pP = Math.atan2(groundH(planeE.x, planeE.z) + 2.0 - y, Math.hypot(planeE.x - p0.x, planeE.z - p0.z) || 1), up = sm(0.5, 3.6, tt);
            const yaw = toP + 0.5 * (1 - up) + Math.sin(tt * 0.7) * 0.012 * (1 - sm(6, END, tt)), pit = mix(0.5, pP, up) - 0.14 * Math.sin(Math.PI * sm(1.8, 5.2, tt)), cp = Math.cos(pit);
            return { x: p0.x, y, z: p0.z, lx: p0.x + Math.cos(yaw) * cp * 30, ly: y + Math.sin(pit) * 30, lz: p0.z + Math.sin(yaw) * cp * 30, fov: mix(62, 72, sm(6.4, END, tt)), fp: 1 };
          };
          let t0 = performance.now(), said = false, snd = null, ended = false; game.wakeHold = true; pl.active = false; pl.keys && pl.keys.clear(); pl.pitch = -0.5; game.wakePose = 0; game.wakeCam = camAt(0); document.body.classList.add('wake'); { const b = $('bars'); b && b.classList.add('on'); }
          // his eyes: the lids part, fall shut once more, then open, and the world swims into focus
          const cv = document.getElementById('view'), lids = [0, 1].map((k) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:-6vw;right:-6vw;height:58vh;background:#000;z-index:9;pointer-events:none;' + (k ? 'bottom:0;border-radius:50% 50% 0 0 / 16% 16% 0 0' : 'top:0;border-radius:0 0 50% 50% / 0 0 16% 16%'); document.body.appendChild(d); return d; });
          const eyes2 = (tt) => { const open = tt < 0.5 ? 0 : tt < 1.3 ? 0.36 * sm(0.5, 1.3, tt) : tt < 1.9 ? mix(0.36, 0.04, sm(1.3, 1.9, tt)) : mix(0.04, 1, sm(1.9, 3.3, tt)), h = 58 * (1 - open); lids[0].style.height = lids[1].style.height = h.toFixed(2) + 'vh'; lids[0].style.display = lids[1].style.display = open >= 0.999 ? 'none' : '';
            const b = 9 * (1 - sm(0.9, 4.6, tt)); if (cv) cv.style.filter = b > 0.15 ? 'blur(' + b.toFixed(1) + 'px)' : ''; };
          eyes2(0);
          const fin = () => { if (ended) return; ended = true; lids.forEach((d) => d.remove()); if (cv) cv.style.filter = ''; game.wakeHold = false; game.wakeCam = null; game.wakePose = null; game.wakeLook = null; document.body.classList.remove('wake'); { const b = $('bars'); b && b.classList.remove('on'); } if (game.getState && game.getState() === 'playing') pl.active = true; removeEventListener('keydown', skip, true); done(); };
          const skip = (e) => { if (e.code === 'Escape') { if (snd) try { snd.pause(); } catch (e2) { /* ignore */ } fin(); } }; addEventListener('keydown', skip, true);
          let last = t0; const step = (now) => {
            if (ended) return; const tt = typeof window !== 'undefined' && window.__wakeT != null ? window.__wakeT : (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now; pl.active = false; if (pl.keys) pl.keys.clear();
            if (!said && tt >= LINE.at) { said = true; say(LINE.text, LINE.ms, 'think'); try { snd = new Audio('/audio/vo/' + LINE.clip + '.mp3'); snd.volume = 0.95; const pr = snd.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* no sound */ } }
            // his own view is turned to where the film leaves it (the wreck), so nothing jumps when control comes back
            { const dx = planeE.x - pl.pos.x, dz = planeE.z - pl.pos.z, yw = Math.atan2(-dx, -dz), pt = Math.atan2(groundH(planeE.x, planeE.z) + 2.0 - pl.pos.y, Math.hypot(dx, dz)); let dy = yw - pl.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const sp = Math.min(1, dt * 2.4); pl.yaw += dy * sp; pl.pitch += (Math.max(-0.5, Math.min(0.45, pt)) - pl.pitch) * sp; }
            game.wakePose = tt < 1.8 ? 0 : tt < 3.0 ? 0.4 * sm(1.8, 3.0, tt) : tt < 4.2 ? 0.4 + 0.32 * sm(3.0, 4.2, tt) : 0.72 + 0.28 * sm(4.2, 5.2, tt);
            game.wakeLook = Math.atan2(-(planeE.x - pl.pos.x), -(planeE.z - pl.pos.z));
            game.wakeCam = camAt(tt); eyes2(tt);
            if (tt > END) return fin(); requestAnimationFrame(step);
          }; requestAnimationFrame(step);
        };
        eyes();
      };
      // a fresh story opens at the air base, then the transport comes down (Space / Esc skip)
      const crash = () => { if (game.crash && planeE && !game.noCine) game.crash.play({ site: planeE, startLoc, onDone: afterCrash }); else afterCrash(); };
      if (audio.holdMusic) audio.holdMusic(true);
      if (game.cuts && !game.noCine) game.cuts.play('intro', { onDone: crash, before: () => { if (game.crash && game.crash.prewarm && planeE) game.crash.prewarm(planeE); } }); else crash();
    } else {
      chapterCard(st.stage, 900);
    }
    if (st.intro && st.stage >= ST.DINO && !(game.dimension === 1)) {
      // continuing a saved game: go to where it matters
      if (st.stage >= ST.LIGHT && st.stage <= ST.REPAIR) { const q = tmp ? tmp.stairFoot() : null; if (q) game.tele(q.x, q.z, 0, 0); }
    }
  };
  if (st.bossDead && game.dinos && game.dinos.boss) { game.dinos.removeBoss(game.dinos.boss); }
  spawnGuards();
  // (the toolkit and fuel are guarded by the dinosaurs on their nests: dinos.js)
  if (ruins.heliSite && game.heli) { game.heli.install(ruins.heliSite); if (st.repaired || st.stage >= ST.FLY) game.heli.repair(); }
  if (world.dino && game.dinoPortal) S.dinoGate = game.dinoPortal;
  game.story = S; S.complete = () => !!st.vars.done;
  return S;
}
