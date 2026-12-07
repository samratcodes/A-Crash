// Story mode — "Escape from Verdant Isle".
// 0 wake in the wreck, take the compass -> 1 follow it to the dead portal -> 2 collect five Sun Shards, set them on the altar
// -> 3 the portal lights, step through -> 4 find the ruined research lab -> 5 reach the crashed helicopter (kill the Elder Rex)
// -> 6 recover the power cell from the tar pits -> 7 recover the flight computer from the raptor nests
// -> 8 find a toolkit and fuel on Verdant Isle -> 9 repair the helicopter -> 10 fly it through the portal -> 11 fly away from the island -> 12 done.
// Guidance is a single subtitle line (with named speakers), chapter cards, a floating objective marker and the map; nothing else is drawn on the screen.
import * as THREE from 'three';
import { world, groundH, MAIN } from './world.js';
import { clamp } from './noise.js';
import { pillar } from './ruins_common.js';
import { makePortal } from './portal.js';

const $ = (id) => document.getElementById(id);
const KEY = 'verdant.story.v3', TAU = Math.PI * 2;
const ST = { WAKE: 0, TEMPLE: 1, SHARDS: 2, LIGHT: 3, DINO: 4, BOSS: 5, CELL: 6, CHIP: 7, PARTS: 8, REPAIR: 9, FLY: 10, ESCAPE: 11, DONE: 12 };
// Overwatch's side of the story: a search-and-rescue team out of Port Calder flying drones over the island. They brief you at every
// chapter, slowly piece together what Project Gateway was, lose you when you cross into the other world, and fly you home at the end.
const BRIEF = {
  1: ['The needle does not point north. It points inland, and something in your chest pulls the same way.', 'There is a temple on this island. You have never seen it, and you know exactly where it is.'],
  2: ['The altar is warm under your hand. Five hollows in the stone, five pieces missing. You can feel where each one lies.', 'The nearest is in the old cabin.'],
  3: ['The stone hums through your bones. The doorway under the temple is waking.', 'Whatever took the people who built this place, the way out is through it.'],
  4: ['The pull is gone. This is not your island any more. North, a building. Start there.'],
  5: ['A helicopter on a pad, whole. And something very large asleep on top of it.'],
  6: ['No power in her. The cell was taken to the tar pits. Watch your footing.'],
  7: ['The flight computer is in the raptor nests. They hunt in packs. Keep moving, never let them reach your side.'],
  8: ['Back. The pull returns the moment you step through. A toolkit and fuel: the old mine, the ranger station.'],
  9: ['That is everything. Get it to the helicopter.'],
  10: ['Rotors turning. Through the doorway, and home.'],
  11: ['Open sea. Turn east and do not look back.'],
};
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const PAGES = [
  { id: 'camp2', title: 'Field Notes — Camp Alpha', by: 'Dr. Elara Voss', text: 'Project Gateway built a portal in the old temple to study a lost world of dinosaurs. The temple stones only answer to Sun Shards: five of them, hidden across the island. I will try the cabin first.' },
  { id: 'hamlet', title: "Villager's Diary", by: 'Mara of the hamlet', text: 'The lanterns failed one by one. Something walks the forest after dark and stands very still between the trees. We leave at dawn. If you cross the jungle at night: do not stare back at it.' },
  { id: 'graves', title: "Gravekeeper's Last Entry", by: 'Old Tomas', text: 'The dead from the sky do not rest. They rise here, pale and silent, and cling to anyone who carries a piece of the old light. Keep a torch burning; they cannot bear it.' },
  { id: 'plane', title: 'Flight Recorder', by: 'Cockpit voice recorder, Meridian Air 209', text: 'Terrain. Terrain. Pull up. ... Captain, wake up! Where did that island come from? ... There is nothing on the chart. There is nothing on the— ' },
  { id: 'colonnade', title: 'Carved Tablet: The Fifth Fragment', by: 'Unknown', text: 'The Fallen Shard was broken in three and sealed in the old ruins: among the graves, in the stone giant\'s grasp, and behind a trial of runes that will not wait for the slow.' },
  { id: 'well', title: 'Moonwell Inscription', by: 'Unknown', text: 'What the sun cannot keep, the moon will keep. Those who die on this island are drawn into the dark forest. On the darkest nights the dark itself feels crowded.' },
  { id: 'hut', title: "Hermit's Letter", by: 'The Hermit', text: 'I have seen it at the edge of my lantern light: a tall one, peeking from behind the pines. It only comes when the woods are dark. Keep to open fields and firelight.' },
  { id: 'tower', title: 'Lookout Log', by: 'Ranger Pike', text: 'Wolves took over the lighthouse after the keeper vanished. I counted two. The keeper left a glowing stone in the lantern room before he disappeared.' },
  { id: 'radio', title: 'Radio Log: Supplies', by: 'Ranger Pike', text: 'Station inventory: six drums of aviation fuel for the gateway team\'s helicopter. The bears moved in after we left. Do not go in there unarmed.' },
  { id: 'colossus', title: "The Stone Giant", by: 'Carved on the chest', text: 'A piece of the Fallen Shard rests in the giant\'s palm. Two great bears have made their den beneath it.' },
  { id: 'mine', title: "Foreman's Note", by: 'Foreman Hale', text: 'Mine sealed. The toolkit stays in the cart by the shaft. The men will not speak of what they heard in the tunnels at night.' },
  { id: 'obelisk', title: 'Sky Obelisk', by: 'Unknown', text: 'Five shards open the altar. The altar opens the gateway. The gateway leads to the world beyond, and a way home, for those clever enough to bring it back.' },
  { id: 'lab', title: 'Terminal: Project Gateway', by: 'Gateway research team', text: 'We built the portal to study the dinosaurs. When the temple was abandoned the field helicopter went down nearby, guarded by an Elder Rex. The helicopter is our only way back.' },
  { id: 'pod', title: "Pilot's Notes", by: 'Lt. Okafor', text: 'The helicopter is still on its skids, but she is dead: no power, no flight computer, a seized rotor and a dry tank. The spare power cell is on the tar pit jetty. The raptors carried the flight computer off to their nests. Toolkit and fuel are back on the island.' },
  { id: 'dig', title: "Paleontologist's Notebook", by: 'Dr. Lindqvist', text: 'The skeleton in pit 3 is an Elder Rex, twice the size of any on record. The guardian is its living kin. It hunts by sound: gunfire carries for miles.' },
  { id: 'obelisks', title: 'Glyph Circle', by: 'Translated', text: 'THE DARK ENERGY SLEEPS BENEATH THE STONES. THE PORTAL IS A WOUND IN THE WORLD, AND IT DRAWS ALL DEAD THINGS TO IT.' },
  { id: 'tarpit', title: 'Tar Pit Warning', by: 'Survey crew', text: 'Three crew lost. The pits do not give back what they take. The helicopter\'s spare power cell is sitting on the jetty in the middle. Walk slowly. Something lives down here.' },
  { id: 'ribs', title: 'Scratched into the bone', by: 'Unknown', text: 'He fell here defending the clearing. The next guardian is stronger. Aim for the head, and keep moving.' },
  { id: 'totems', title: 'Totem Grounds', by: 'Survey crew', text: 'Seven watchers, seven faces. The old tribe carved their gods so they would never be forgotten. All of them face the dark.' },
  { id: 'pillars', title: 'Broken Pillars', by: 'Survey crew', text: 'Once a hall for kings. The pedestal still holds a gift for whoever dares the trek.' },
  { id: 'shrine', title: "Voss's Last Page", by: 'E.V.', text: 'The way back is the helicopter, and the helicopter is guarded. Bring the toolkit and fuel from the island, then fly through the portal, and let it carry you out. Do it for the ones who could not.' },
  { id: 'temple', title: 'Inscription of the Gateway', by: 'The temple wall', text: 'Those who fall from the sky do not leave the island. They wake as shadows and drift into the dark forest, and on the darkest nights you can feel them in the dark. Only one road leads off the island: light the gateway with five Sun Shards and cross into the other world.' },
];

const SHARDS = [
  { id: 'cabin', name: 'Hearth Shard', col: 0xffc46a, hint: 'The old cabin', obj: 'Find the shard hidden in the old cabin' },
  { id: 'light', name: 'Beacon Shard', col: 0xfff0b0, hint: 'Top of the lighthouse', obj: 'Climb the lighthouse for the next shard — wolves guard it' },
  { id: 'cave', name: 'Deep Shard', col: 0x9a86ff, hint: 'Deep in the caves', obj: 'Enter the caves — three tigers guard the shard' },
  { id: 'ruins', name: 'Fallen Shard', col: 0xff6a8a, hint: 'Three fragments in the ruins', obj: 'Recover the three fragments hidden in the ruins' },
  { id: 'jungle', name: 'Shadow Shard', col: 0x4cffd0, hint: 'The dark jungle', obj: 'Brave the dark jungle for the final shard' },
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// stage -> chapter (the gateway lighting gets its own event card instead)
const CHAPTERS = [['The Crash', 'Nobody else made it.'], ['The Compass', 'Follow the needle.'], ['The Five Shards', 'Wake the gateway.'], ['The Lost World', 'Where the giants still live.'], ['The Guardian', 'It hears everything.'], ['The Power Cell', 'The tar keeps what it takes.'], ['The Flight Core', 'Raptors guard what they steal.'], ['Parts & Fuel', 'Back across the portal.'], ['The Repair', 'Make her fly.'], ['The Flight', 'One more crossing.'], ['The Escape', "Don't look back."]];
const CHAPTER_OF = { 0: 0, 1: 1, 2: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7, 9: 8, 10: 9, 11: 10 }, ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const FLAVOR = ['Warm to the touch, as if it had been waiting for you.', 'It hums when you hold it up to the light.', 'Cold, and it tugs at the compass needle.', 'The pieces sing like glass as they join.', 'The dark thins around you. Far off, something wails.'];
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
  const st = { stage: 0, compass: false, got: [0, 0, 0, 0, 0], put: [0, 0, 0, 0, 0], frag: [0, 0, 0], pages: [], cell: 0, chip: 0, tool: 0, fuel: 0, templeSeen: false, bossDead: false, repaired: false, t: 0, deaths: 0, intro: false, vars: {} };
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
  const fragSpots = [slots.graves ? off(slots.graves, 1.3, 0.8) : null, slots.colossus ? off(slots.colossus, 0.8, 1.3, 1.1) : null, slots.colonnade ? off(slots.colonnade, 0, 0, 1.1) : null];
  const toolSpot = slots.mine ? off(slots.mine, 1.0, 0.6, 0.7) : null, fuelSpot = slots.radio ? off(slots.radio, 1.0, 0.6, 0.7) : null;
  const cellSpot = slots.tarpitCell ? off(slots.tarpitCell, 0, 0, 0.95) : null;
  const chipSpot = dn.nests ? { x: dn.nests.x, y: groundH(dn.nests.x, dn.nests.z) + 1.25, z: dn.nests.z } : null;
  const aPos = tmp ? tmp.at(2.4, 0, 0) : { x: tp.x, y: 30, z: tp.z };
  const gate = tmp ? tmp.gate : { lit: true, x: tp.x, y: 30, z: tp.z };
  S.spots = { start: startLoc, cabinPos, lightPos, cavePos, jungleSpot, fragSpots, toolSpot, fuelSpot, cellSpot, chipSpot, aPos, gate };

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
  function fuelMesh() { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.18), kitMats.can), c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), kitMats.dark); c.position.set(0.1, 0.3, 0); const hd = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), kitMats.dark); hd.position.set(-0.05, 0.27, 0); g.add(b, c, hd); g.scale.setScalar(1.9); g.userData = { m: g }; return g; }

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
    const p = [cabinPos, lightPos, cavePos, null, jungleSpot][i]; if (!p) return null;
    return thing({ id: d.id, p, col: d.col, size: 1.5, taken: !!(st.got[i] || st.put[i]), take: () => collectShard(i), active: () => st.stage >= ST.SHARDS, vis: 700 });
  });
  const fragT = fragSpots.map((p, i) => p && thing({ id: 'frag' + i, p, col: 0xff6a8a, size: 0.95, beam: 45, bw: 0.22, taken: !!st.frag[i], take: () => collectFrag(i), active: () => st.stage >= ST.SHARDS && (i !== 2 || st.vars.runesDone || st.frag[2]), vis: 420 }));
  const compassT = slots.plane ? thing({ id: 'compass', p: { x: slots.plane.x, y: slots.plane.y + 0.25, z: slots.plane.z }, col: 0xffd070, mesh: compassMesh, beam: 40, bw: 0.2, taken: st.compass, take: () => collectCompass(), active: () => !st.compass, r: 2.1, dy: 3.5, vis: 500 }) : null;
  const cellT = cellSpot && thing({ id: 'cell', p: cellSpot, col: 0x7dffb0, mesh: cellMesh, beam: 55, bw: 0.26, taken: !!st.cell, take: () => collectCell(), active: () => st.stage === ST.CELL && !st.cell, vis: 600, dim: 1 });
  const chipT = chipSpot && thing({ id: 'chip', p: chipSpot, col: 0x6fd8ff, mesh: chipMesh, beam: 55, bw: 0.26, taken: !!st.chip, take: () => collectChip(), active: () => st.stage === ST.CHIP && !st.chip, vis: 600, dim: 1 });
  S.cellT = cellT; S.chipT = chipT;
  const toolT = toolSpot && thing({ id: 'tool', p: toolSpot, col: 0xff7a3a, mesh: toolkitMesh, beam: 55, bw: 0.26, taken: !!st.tool, take: () => collectPart('tool'), active: () => st.stage === ST.PARTS && !st.tool, vis: 600 });
  const fuelT = fuelSpot && thing({ id: 'fuel', p: fuelSpot, col: 0xffd24a, mesh: fuelMesh, beam: 55, bw: 0.26, taken: !!st.fuel, take: () => collectPart('fuel'), active: () => st.stage === ST.PARTS && !st.fuel, vis: 600 });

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
  const PG = PAGES.filter((q) => q.id === 'plane' || q.id === 'temple' || q.id === 'lab' || q.id === 'pod' || slots[q.id]);
  S.pageCount = PG.length;
  const giveJournal = (id) => { if (!st.pages.includes(id)) { st.pages.push(id); save(); } };

  // ---- the altar on top of the temple: five sockets
  const altar = new THREE.Group(); altar.position.set(aPos.x, aPos.y, aPos.z); altar.rotation.y = -tp.yaw; root.add(altar);
  const stoneM = new THREE.MeshStandardMaterial({ color: 0x9c9382, roughness: 0.92 }), darkM = new THREE.MeshStandardMaterial({ color: 0x4a4740, roughness: 0.9 }), goldM = new THREE.MeshStandardMaterial({ color: 0xd8a73a, roughness: 0.3, metalness: 0.85, emissive: 0x2a1a00 });
  const sockets = [];
  { const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; altar.add(m); return m; };
    add(new THREE.CylinderGeometry(1.9, 2.0, 0.28, 24), stoneM, 0, 0.14, 0); add(new THREE.CylinderGeometry(1.45, 1.55, 0.28, 24), stoneM, 0, 0.42, 0);
    add(new THREE.CylinderGeometry(0.42, 0.55, 0.8, 12), darkM, 0, 0.96, 0); add(new THREE.CylinderGeometry(0.58, 0.4, 0.22, 14), goldM, 0, 1.46, 0);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, x = Math.cos(a) * 1.15, z = Math.sin(a) * 1.15; add(new THREE.CylinderGeometry(0.15, 0.19, 0.75, 8), darkM, x, 0.8, z); add(new THREE.TorusGeometry(0.19, 0.03, 6, 14).rotateX(Math.PI / 2), goldM, x, 1.2, z); sockets.push({ x, y: 1.55, z }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(new THREE.BoxGeometry(0.1, 0.02, 0.5), goldM, Math.cos(a) * 1.7, 0.285, Math.sin(a) * 1.7).rotation.y = -a; } }
  { const c = Math.cos(tp.yaw), s = Math.sin(tp.yaw);
    for (const [r, y] of [[1.75, 0.28], [1.3, 0.56]]) structures.floors.push({ x: aPos.x, z: aPos.z, hx: r, hz: r, c, s, y: aPos.y + y, br: r * 1.5 });
    structures.colCircles.push({ x: aPos.x, z: aPos.z, r: 0.62, top: aPos.y + 1.6 }); }
  const altarL = pool.add(0xffc860, 24, 1.5, root, aPos.x, aPos.y + 2.0, aPos.z); altarL.intensity = 0;
  const placedMesh = {}; let altarBeam = null;
  function placeShard(i, animate) {
    const k = sockets[i], g = crystal(SHARDS[i].col, 0.9); g.position.set(k.x, k.y, k.z); altar.add(g); placedMesh[i] = g; if (animate) audio.shard();
  }
  function refreshAltar() { const n = st.put.filter(Boolean).length; altarL.intensity = n * 2.6; }
  for (let i = 0; i < 5; i++) if (st.put[i]) placeShard(i, false);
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
      sayNow('The door stands open. The gateway inside stays sealed until the altar holds all five shards. The first is at the cabin.', 5600, 'nar');
      say('Several goals will show on the map. Press Y to choose which one the marker follows.', 4600, 'tip');
      advance(ST.SHARDS); save();
      setTimeout(() => { if (game.ui) game.ui.say('Wrapped in oilcloth behind the altar: a 40 mm grenade launcher and a box of shells. Now you can hit them from far away (slot ' + (game.weapons.slotOf ? game.weapons.slotOf('launcher') + 1 : 1) + ').', 5200, 'nar'); }, 7000);
    };
    // he puts his shoulder to it. Stone grinds; the seam of the door splits with light, and the light takes everything
    if (audio.templeDoor) audio.templeDoor(); game.shakeT = Math.max(game.shakeT || 0, 0.7);
    let glare = null; try { glare = document.createElement('div'); glare.style.cssText = 'position:fixed;inset:0;z-index:34;pointer-events:none;opacity:0;transition:opacity 1.5s ease-in;background:radial-gradient(circle at 50% 46%,#fffdf2 0%,#fff3c4 34%,#ffd97a 70%,#e9a93a 100%)'; document.body.appendChild(glare); requestAnimationFrame(() => requestAnimationFrame(() => { glare.style.opacity = '1'; })); } catch (e) { /* no DOM */ }
    setTimeout(() => { if (audio.shard) audio.shard(); }, 350);
    const lift = () => { if (!glare) return; const g = glare; glare = null; g.style.transition = 'opacity 1.6s ease-out'; g.style.opacity = '0'; setTimeout(() => g.remove(), 1800); };
    setTimeout(() => {
      if (game.cuts && !game.noCine) { game.cuts.play('temple', { again: true, onDone: () => { lift(); after(); } }); setTimeout(lift, 900); } else { lift(); after(); }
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
  function spawnGuards() {
    if (!game.animals) return;
    if (!st.got[1] && !st.put[1] && lh) ring(2, P.lighthouse.x, P.lighthouse.z, 13, (x, z, a) => { const w = A().spawnGuard('wolf', x, z, { r: 15, leash: 60, hp: 70, scale: 0.84 + Math.random() * 0.08, yaw: a + Math.PI, cfg: { dmg: 8, aggro: 16 } }); w && guards.wolves.push(w); });
    if (!st.got[2] && !st.put[2] && cv) [13, 24, 35].forEach((u, i) => { const q = cv.at(u, i === 1 ? 0.8 : -0.5); const t = A().spawnGuard('tiger', q.x, q.z, { r: 7, leash: 30, hp: 170, scale: 1.22, yaw: 0, y: q.y, cfg: { dmg: 16, run: 9.6, aggro: 22 } }); t && guards.tigers.push(t); });
    if (!st.frag[1] && slots.colossus) ring(2, slots.colossus.x, slots.colossus.z, 10, (x, z, a) => { const b = A().spawnGuard('bear', x, z, { r: 14, leash: 55, hp: 380, scale: 1.12, yaw: a + Math.PI, cfg: { dmg: 36, run: 8.0 } }); b && guards.bears.push(b); });
    if (!st.got[4] && !st.put[4]) {
      ring(2, jungle.x, jungle.z, 22, (x, z, a) => { const b = A().spawnGuard('bear', x, z, { r: 26, leash: 70, hp: 380, scale: 1.08, yaw: a, cfg: { dmg: 36, run: 8.0 } }); b && guards.jungle.push(b); });
      const t = A().spawnGuard('tiger', jungle.x + 14, jungle.z - 10, { r: 30, leash: 75, hp: 300, scale: 1.12, cfg: { dmg: 28, run: 10.4 } }); t && guards.jungle.push(t);
    }
    if (W()) {
      if (!st.got[4] && !st.put[4]) zoneRefs.jungle = W().addZone({ x: jungle.x, z: jungle.z, r: 70 }, 8);
      if (!st.frag[0] && slots.graves) zoneRefs.graves = W().addZone({ x: slots.graves.x, z: slots.graves.z, r: 52 }, 5);
    }
    if (!st.got[4] && !st.put[4]) darkZones.push({ x: jungle.x, z: jungle.z, r: 88, w: 0.95, id: 'jungle' });
    if (game.hauntZones && !st.got[4] && !st.put[4]) game.hauntZones.push({ x: jungle.x, z: jungle.z, r: 90, w: 1, night: 1 });
  }
  function spawnPartsGuards() {
    if (zoneRefs.parts || !game.animals) return; zoneRefs.parts = true;
    if (slots.radio && !st.fuel) {
      ring(3, slots.radio.x, slots.radio.z, 12, (x, z, a) => { const w = A().spawnGuard('wolf', x, z, { r: 14, leash: 70, scale: 0.88, yaw: a + Math.PI }); w && guards.parts.push(w); });
      const b = A().spawnGuard('bear', slots.radio.x - 6, slots.radio.z + 4, { r: 12, leash: 60, hp: 380, scale: 1.15, cfg: { dmg: 36, run: 8.0 } }); b && guards.parts.push(b);
    }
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
  function collectCompass() {
    st.compass = true; audio.page(); game.weapons.give('pistol'); game.weapons.give('ammoP', true); game.weapons.give('ammoP', true); game.weapons.give('bandage', true); game.weapons.give('bandage', true); game.weapons.give('bandage', true); game.weapons.give('med', true); game.weapons.give('med', true); giveJournal('plane'); save();
    say('You find a brass compass from the hold, the air marshal\'s pistol and a first-aid kit.', 3800, 'nar');
    say('Its needle ignores north. It points inland, toward the temple.', 3800, 'think');

    say('A golden marker now shows where to go. Press N for the map.', 4200, 'tip');
    say('Health does not come back by itself: stand still and press B for a bandage or M for a medkit.', 4600, 'tip');
    say('If an animal gets close, time slows as it strikes: press Q to push it back, then shoot.', 4800, 'tip');
    advance(ST.TEMPLE);
  }
  function collectShard(i) {
    st.got[i] = 1; audio.shard(); if (game.cuts) setTimeout(() => game.cuts.play('shard' + i), 4200); const n = st.got.reduce((a, b, k) => a + (b || st.put[k] ? 1 : 0), 0);
    S.manual = null; ui.card('Shard recovered', SHARDS[i].name, `${n} of 5`, 'event'); sayNow(FLAVOR[i], 3800, 'nar');
    if (n >= 5) say('That is all five. The altar at the temple is waiting.', 3400, 'think');
    save(); S.dirty = true;
  }
  function collectFrag(i) {
    st.frag[i] = 1; audio.shard(); const n = st.frag.reduce((a, b) => a + b, 0);
    S.manual = null;
    if (n >= 3) { st.got[3] = 1; if (game.cuts) setTimeout(() => game.cuts.play('shard3'), 5200); const tot = st.got.reduce((a, b, k) => a + (b || st.put[k] ? 1 : 0), 0); setTimeout(() => audio.shard(), 500); ui.card('Shard recovered', SHARDS[3].name, `${tot} of 5`, 'event'); sayNow('The three fragments fuse into one: ' + FLAVOR[3].toLowerCase(), 4000, 'nar'); }
    else { ui.card('Fragment recovered', `${n} of 3`, '', 'event'); sayNow(['Cold dust spills from it as you lift it.', 'It trembles, drawn toward the others.'][n - 1] || 'Another piece.', 3400, 'nar'); }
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
    say('That is everything this side has to give. Now go back through the portal for a toolkit and fuel.', 4400, 'think');
    spawnPartsGuards(); save(); S.dirty = true; advance(ST.PARTS);
  }
  function collectPart(k) {
    st[k] = 1; audio.shard(); const both = st.tool && st.fuel;
    S.manual = null; ui.card(k === 'tool' ? 'Toolkit recovered' : 'Fuel recovered', k === 'tool' ? 'Heavy and oiled' : 'Six drums, one left', both ? 'Everything the helicopter needs' : '', 'event');
    sayNow(k === 'tool' ? 'Hale kept his tools well: sealed, oiled, ready.' : 'Aviation fuel. Enough to get a helicopter somewhere far from here.', 3600, 'nar'); if (both) say('That should be enough. Back through the temple portal.', 4000, 'think');
    save(); S.dirty = true; if (both) advance(ST.REPAIR);
  }
  function collectPage(p) {
    p.taken = true; p.g.visible = false; giveJournal(p.id); audio.page(); const ex1 = excerpt(p.text); say(ex1, Math.max(3800, 1500 + ex1.length * 58), p.by); once('jhint', () => say('Pages are kept in your journal. Press J to read them.', 3200, 'tip')); save();
  }
  function depositShards() {
    let n = 0; for (let i = 0; i < 5; i++) if (st.got[i] && !st.put[i]) { st.got[i] = 0; st.put[i] = 1; placeShard(i, true); n++; }
    if (!n) return false; audio.altarHum(1); refreshAltar(); save(); S.dirty = true;
    const total = st.put.filter(Boolean).length;
    if (total >= 5) lightPortal(); else { ui.card('Altar', `${total} of 5 shards set`, '', 'event'); sayNow(['The first socket glows, faintly.', 'Two lights now. The stone remembers.', 'Three. The air hums.', 'Four. One more.'][total - 1] || '', 3400, 'nar'); }
    return true;
  }
  function lightPortal() {
    advance(ST.LIGHT); gate.lit = true; refreshAltar(); altarBeam = pillar(root, 0xffd070, aPos.x, aPos.y + 1.5, aPos.z, 0.5, 160, 0.12);
    $('flash').style.transition = 'opacity 1.2s'; $('flash').style.opacity = 1; setTimeout(() => { $('flash').style.opacity = 0; }, 350); audio.fanfare && audio.fanfare();
    ui.card('The gateway wakes', '', 'Step into the light', 'event'); sayNow('The altar blazes, and the portal roars to life.', 3600, 'nar'); say('Step into the gateway.', 3000, 'think');
  }
  S.portalLocked = (p) => {
    if (game.heli && game.heli.seated) return true;                          // the helicopter has its own way through
    if (p.id === 'temple' && !gate.lit) return true;
    return false;
  };
  S.onDeath = () => { st.deaths++; save(); };
  S.onBossKill = (a) => {
    if (!a.boss || st.bossDead) return; st.bossDead = true; audio.shard(); save();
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
    audio.fanfare && audio.fanfare(); $('flash').style.transition = 'opacity 2s'; $('flash').style.opacity = 1; setTimeout(() => { $('flash').style.opacity = 0; }, 700);
    ui.setObjective('');
  }
  function showEnding() {
    const rel = game.weapons.S, min = st.t / 60;
    const rank = st.deaths <= 1 && min < 60 ? 'S' : st.deaths <= 4 && min < 100 ? 'A' : 'B';
    $('enS').textContent = 'The Crash'; $('enH').textContent = 'You Escaped';
    $('enP1').textContent = 'The island shrinks behind you until it is a green speck in a silver sea. Somewhere down there, the dark forest goes quiet. The ones who could not leave are, at last, left in peace.';
    $('enP2').textContent = 'Fuel for two hours. Anywhere but here.';
    $('endStats').innerHTML = [['Time', fmtT(st.t)], ['Journal pages', `${st.pages.filter((id) => PG.some((q) => q.id === id)).length}/${PG.length}`], ['Golden relics', `${rel.relics}/${rel.relicsTotal}`], ['Defeats', st.deaths], ['Rank', rank]].map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('');
    $('ending').classList.remove('hidden'); requestAnimationFrame(() => $('ending').classList.add('show'));
  }
  S.showEnding = showEnding;
  S.hideEnding = () => { $('ending').classList.remove('show'); $('ending').classList.add('hidden'); };

  // ------------------------------------------------------------------ objective text + map markers
  const carried = () => st.got.filter(Boolean).length, placed = () => st.put.filter(Boolean).length, nShards = () => carried() + placed();
  function nextShard() { // nearest-order suggestion: the first shard still missing
    for (let i = 0; i < 5; i++) if (!st.got[i] && !st.put[i]) return i; return -1;
  }
  function objective(dim) {
    const heliSeated = heli() && heli().seated;
    switch (st.stage) {
      case ST.WAKE: return 'Search the wrecked plane for anything useful';
      case ST.TEMPLE: return 'Follow the compass to the temple';
      case ST.SHARDS: { const n = nShards(), i = nextShard(); if (i < 0 || n >= 5) return 'Place the shards on the altar atop the temple'; return `${SHARDS[i].obj} (${n}/5)` + (i === 3 ? ` · ${st.frag.reduce((a, b) => a + b, 0)}/3` : ''); }
      case ST.LIGHT: return dim === 1 ? 'Find the old research lab' : 'Step through the glowing portal';
      case ST.DINO: return dim === 0 ? 'Go back through the portal' : 'Find the old research lab';
      case ST.BOSS: return dim === 0 ? 'Return through the portal to the helicopter' : st.bossDead ? 'Inspect the crashed helicopter' : 'Reach the helicopter — the Elder Rex guards it';
      case ST.CELL: return dim === 0 ? 'Return through the portal to the lost world' : 'Take the power cell from the jetty in the Tar Pits';
      case ST.CHIP: return dim === 0 ? 'Return through the portal to the lost world' : 'Recover the flight computer from the Raptor Nests';
      case ST.PARTS: if (dim === 1) return 'Return to Verdant Isle through the portal'; if (!st.tool && !st.fuel) return 'Find a toolkit and aviation fuel on the island'; return st.tool ? 'Find aviation fuel at the Ranger Station' : 'Find the toolkit at the Old Mine';
      case ST.REPAIR: return dim === 0 ? 'Take the supplies back through the temple portal' : 'Repair the helicopter';
      case ST.FLY: return dim === 0 ? 'Go back through the temple portal to the helicopter' : heliSeated ? 'Fly the helicopter into the portal' : 'Board the helicopter';
      case ST.ESCAPE: return 'Fly away from the island';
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
    const viaCave = (o, label) => { const Z = P.cave && P.cave.zones; if (!o || dim || label !== 'Deep Shard' || !Z || !Z.length || !pp) return o; if (Math.hypot(pp.x - o.x, pp.z - o.z) < 7 || Math.hypot(pp.x - Z[0].x, pp.z - Z[0].z) > 90) return o;
      let si = 0, sd = 1e9; Z.forEach((z, i) => { const d = Math.hypot(z.x - o.x, z.z - o.z); if (d < sd) { sd = d; si = i; } });
      let pi = -1, pd = 1e9; Z.forEach((z, i) => { const d = Math.hypot(z.x - pp.x, z.z - pp.z); if (d < z.r + 2 && d < pd) { pd = d; pi = i; } });
      if (pi < 0) return { x: Z[0].x, z: Z[0].z, y: o.y }; const ni = Math.min(si, pi + 2); return ni >= si ? o : { x: Z[ni].x, z: Z[ni].z, y: o.y }; };
    // the ruins' fragments: in the crypt (through its door) and on the giant's chest (up the ramp beside him)
    const viaRuin = (o, label) => { if (!o || dim || !pp) return o; const sl2 = label === 'Fragment 1' ? slots.graves : label === 'Fragment 2' ? slots.colossus : null; if (!sl2) return o;
      const c = Math.cos(sl2.yaw), s2 = Math.sin(sl2.yaw), dx = pp.x - sl2.x, dz = pp.z - sl2.z, lx = dx * c + dz * s2, lz = -dx * s2 + dz * c, W2 = (ax, az) => ({ x: sl2.x + ax * c - az * s2, z: sl2.z + ax * s2 + az * c, y: o.y });
      if (Math.hypot(dx, dz) > 45) return o;
      if (label === 'Fragment 1') { const inside = lx > -6.2 && lx < 0.2 && Math.abs(lz) < 2.6; return inside ? o : (lx > 0.2 && Math.abs(lz) < 2 && lx < 4.5 ? W2(-1, 1.2) : W2(4.6, 0)); }
      const feet = pp.y - (game.player.eye || 1.7); if (feet > (sl2.y || 0) + 3.4) return o; return Math.abs(lz - 4.6) < 1.6 && lx > -9.5 ? W2(0, 4.6) : W2(-11, 4.6); };
    // the research lab: from outside, through its front door
    const viaLab = (o, label) => { const B = world.planD && world.planD.lab; if (!o || label !== 'Research lab' || !B || !pp || !slots.lab) return o; const ph = slots.lab.yaw || 0, c = Math.cos(ph), s2 = Math.sin(ph), dx = pp.x - B.x, dz = pp.z - B.z, lx = dx * c + dz * s2, lz = -dx * s2 + dz * c; if (Math.hypot(dx, dz) > 40 || (Math.abs(lx) < 10.8 && Math.abs(lz) < 5.8)) return o; const W2 = (ax, az) => ({ x: B.x + ax * c - az * s2, z: B.z + ax * s2 + az * c, y: o.y }); return Math.abs(lx) < 1.4 && lz > 5.5 && lz < 9.5 ? W2(0, 3.5) : W2(0, 8.6); };
    // the power cell is at the far end of the jetty: from the shore, the marker leads to where the planks start
    const viaJetty = (o, label) => { const B = world.planD && world.planD.tarpit, sl3 = slots.tarpitCell; if (!o || label !== 'Power cell' || !B || !pp || !sl3) return o; const ph = sl3.yaw || 0, c = Math.cos(ph), s2 = Math.sin(ph), dx = pp.x - B.x, dz = pp.z - B.z, lx = dx * c + dz * s2, lz = -dx * s2 + dz * c; if (Math.hypot(dx, dz) > 45 || (Math.abs(lz + 2) < 1 && lx > -4.4 && lx < 10.6)) return o; return { x: B.x + 11.6 * c - (-2) * s2, z: B.z + 11.6 * s2 + (-2) * c, y: o.y }; };
    const add = (o0, label, primary = true) => { const o = viaJetty(viaLab(viaRuin(viaCave(viaDoor(viaStairs(o0, label), label), label), label), label), label); if (o) T.push({ x: o.x, z: o.z, y: o.y, label, main: true, primary, key: label + '@' + Math.round(o.x) + ',' + Math.round(o.z) }); };
    const dinoPortal = dn.portal, heliS = ruins.heliSite;
    switch (st.stage) {
      case ST.WAKE: add(slots.plane, 'Crashed plane'); break;
      case ST.TEMPLE: add(gate, 'Temple'); break;
      case ST.SHARDS: {
        const n = nShards();
        if (n >= 5 || (carried() && n >= 5)) { add(aPos, 'Altar'); break; }
        const sp = [cabinPos, lightPos, cavePos, null, jungleSpot], nx = nextShard();
        for (let i = 0; i < 5; i++) if (!st.got[i] && !st.put[i]) {
          if (i === 3) { fragSpots.forEach((q, k) => { if (q && !st.frag[k]) add(q, 'Fragment ' + (k + 1), i === nx); }); } else add(sp[i], SHARDS[i].name, i === nx);
        }
        break;
      }
      case ST.LIGHT: case ST.DINO: if (dim === 0) add(gate, 'Portal'); else if (st.stage === ST.LIGHT || st.stage === ST.DINO) add(slots.lab, 'Research lab'); break;
      case ST.BOSS: if (dim === 0) add(gate, 'Portal'); else add(heliS || slots.pod, 'Helicopter'); break;
      case ST.CELL: if (dim === 0) add(gate, 'Portal'); else add(cellSpot, 'Power cell'); break;
      case ST.CHIP: if (dim === 0) add(gate, 'Portal'); else add(chipSpot, 'Flight computer'); break;
      case ST.PARTS: if (dim === 1) add(dinoPortal, 'Portal'); else { if (!st.tool) add(toolSpot, 'Toolkit'); if (!st.fuel) add(fuelSpot, 'Fuel'); } break;
      case ST.REPAIR: if (dim === 0) add(gate, 'Portal'); else add(heliS || slots.pod, 'Helicopter'); break;
      case ST.FLY: if (dim === 0) add(gate, 'Portal'); else if (heli() && heli().seated) add(dinoPortal, 'Portal'); else add(heliS || slots.pod, 'Helicopter'); break;
      default: break;
    }
    S._tg = T;
  }
  S.targets = () => S._tg || [];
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
    let h = `<div class="jh"><div><small>The Crash</small><b>${esc(['The Crash', 'The Compass', 'The Five Shards', 'The Gateway', 'The Lost World', 'The Guardian', 'The Power Cell', 'The Flight Core', 'Parts & Fuel', 'The Repair', 'The Flight', 'The Escape', 'Escaped'][st.stage] || 'Journal')}</b></div><button id="jClose">Close · J</button></div>`;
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
  const NEAR_OK = new Set(['Temple', 'Altar', 'Research lab', 'Helicopter', 'Portal', 'Hearth Shard', 'Crashed plane', 'Power cell', 'Flight computer']);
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
      else if (game.health && game.health.hp < game.health.max * 0.3) once('hurt', () => say('You are badly hurt and you will not recover on your own. Stand still and press M for a medkit or B for a bandage.', 4200, 'warn'));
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
  S.update = (t, dt, pl) => {
    if (!S.enabled) return;
    const dim = game.dimension || 0, px = pl.x, py = pl.y, pz = pl.z, heliSeated = heli() && heli().seated;
    if (!st.vars.done && dt > 0) st.t += dt;
    // collectibles
    for (const T of things) {
      const act = !game.cine && !T.taken && (T.active ? T.active() : true), vis = act && T.dim === dim && (T.p.x - px) ** 2 + (T.p.z - pz) ** 2 < (T.vis || 600) ** 2;
      if (T.g.visible !== vis) T.g.visible = vis; if (!vis) continue;
      const m = T.mesh.userData.m; if (m) m.rotation.y = t * 1.1 + T.ph; if (T.mesh.userData.r) T.mesh.userData.r.rotation.z = t * 0.7; T.mesh.position.y = Math.sin(t * 1.6 + T.ph) * 0.14;
      const dx = T.p.x - px, dz = T.p.z - pz;
      if (dx * dx + dz * dz < T.r * T.r && Math.abs(py - (T.p.y - 0.9)) < T.dy && pl.alive && !heliSeated) { T.taken = true; T.g.visible = false; T.take(); }
    }
    for (const p of pages) {
      if (p.taken) continue; const dx = p.x - px, dz = p.z - pz, d2 = dx * dx + dz * dz, vis = !game.cine && d2 < 260 * 260 && p.dim === dim; if (p.g.visible !== vis) p.g.visible = vis; if (!vis) continue;
      p.m.rotation.y = t * 1.2 + p.ph; p.m.position.y = 0.3 + Math.sin(t * 2 + p.ph) * 0.06;
      if (d2 < 1.8 * 1.8 && Math.abs(py - p.y) < 3.2 && pl.alive && !heliSeated) collectPage(p);
    }
    // altar
    { const dx = aPos.x - px, dz = aPos.z - pz;
      if (dim === 0 && pl.alive && dx * dx + dz * dz < 3.2 * 3.2 && Math.abs(py - aPos.y) < 3 && st.stage >= ST.TEMPLE && st.stage < ST.LIGHT) {
        if (!depositShards() && st.stage === ST.SHARDS && t - (S._hintT || -99) > 30) { S._hintT = t; say(`The altar needs five shards (${placed()}/5 placed).`, 3200, 'think'); }
      }
      for (const k in placedMesh) { const g = placedMesh[k]; g.userData.m.rotation.y = t * 0.9; g.userData.r.rotation.z = t * 0.7; }
      if (altarBeam) altarBeam.material.opacity = 0.08 + 0.06 * (game.nightK || 0) + 0.02 * Math.sin(t * 1.5);
    }
    gate.n = st.put.filter(Boolean).length;
    // temple: the door is shut. Walk up to it and try it (E): it does not move, and the temple shows him why: a short film, narrated,
    // about the island with no people on it, the five shards, and the gateway that opens when the fifth is set in the altar.
    templeNear = false;
    if (dim === 0 && st.stage >= ST.TEMPLE && !st.templeSeen && pl.alive && !templeBusy) {
      const dx = gate.x - px, dz = gate.z - pz, d2 = dx * dx + dz * dz;
      if (d2 < 90 * 90 && !templePrep && game.cuts && game.cuts.prep) { templePrep = true; /* the temple film is shot on the island itself: nothing to build ahead */ }
      // standing on the top step, in front of the shut door
      const dr = sites.temple && sites.temple.door; if (dr) { const ox = px - dr.x, oz = pz - dr.z, u = ox * dr.nx + oz * dr.nz, v = -ox * dr.nz + oz * dr.nx; templeNear = u > 0.1 && u < 3.4 && Math.abs(v) < 2.1 && Math.abs(py - 1.7 - dr.y) < 2.2; }
    }
    // (the E prompt itself is drawn by homestead.js, which owns the prompt line: see doorNear / tryDoor)
    if (false) {
      if (true) {
        sayNow('The portal is dead. Cold stone, and five empty sockets in the altar before it.', 4200, 'nar');
        say('Those who fall from the sky never leave the island. They wake as shadows and drift into the dark forest.', 4800, 'Inscription');
        say('Only one road leads away: light the gateway with five Sun Shards, and cross into the other world.', 4800, 'Inscription');
        say('Five shards: the cabin, the lighthouse, the caves, the ruins, the dark jungle. Start with the cabin.', 4600, 'think');
        say('Several goals will show on the map. Press Y to choose which one the marker follows.', 4600, 'tip');
        advance(ST.SHARDS); save();
      }
    }
    if (dim === 0 && st.stage === ST.WAKE && game.wraiths) { /* quiet at the start */ }
    // entering the lost world
    if (dim === 1) {
      if (st.stage === ST.LIGHT) { advance(ST.DINO); say('The air is heavy and strange. Dark clouds crawl over a sky the colour of a bruise.', 4400, 'nar'); say('This is a world of dinosaurs. The scientists who built the portal were studying it.', 4400, 'nar'); say('Find their research lab. Someone must have left answers.', 3800, 'think'); }
      if (st.stage === ST.DINO && slots.lab && pl.alive) {
        const dx = slots.lab.x - px, dz = slots.lab.z - pz;
        if (dx * dx + dz * dz < 4.2 * 4.2 && Math.abs(py - slots.lab.y) < 4) {
          giveJournal('lab'); audio.page(); advance(ST.BOSS);
          sayNow('Project Gateway: the portal was built to study this world. Then the dinosaurs came through the lab…', 4800, 'sys');
          say('LOG: a field helicopter went down on this island, past the tar pits. It is our only way home.', 4600, 'sys');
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
          sayNow('She is dead. No power, no flight computer, a seized rotor and a dry tank.', 4400, 'Lt. Okafor');
          say('The spare power cell is on the jetty in the Tar Pits. The raptors dragged the flight computer to their nests.', 5000, 'Lt. Okafor');
          say('Then a toolkit and fuel from Verdant Isle. First, the Tar Pits: head for the marker.', 4200, 'think');
        }
      }
      if (pl.alive && st.stage === ST.CELL && slots.tarpitCell && Math.hypot(px - slots.tarpitCell.x, pz - slots.tarpitCell.z) < 60) once('tarpit', () => say('Tar bubbles on both sides of the jetty. Something shiny waits at the far end.', 3800, 'nar'));
      if (pl.alive && st.stage === ST.CHIP && dn.nests && Math.hypot(px - dn.nests.x, pz - dn.nests.z) < 70) once('nests', () => say('Raptors nest here. Their chirping stops as you step closer.', 3800, 'warn'));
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
    if (dim === 0 && st.stage >= ST.CELL && st.stage <= ST.PARTS && !st.vars.pg) { st.vars.pg = 1; spawnPartsGuards(); }
    if (st.stage === ST.PARTS && dim === 1 && st.tool && st.fuel) advance(ST.REPAIR);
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
      if (lh && !st.got[1] && !st.put[1] && Math.hypot(px - P.lighthouse.x, pz - P.lighthouse.z) < 95) once('wolves', () => say('Wolves circle the lighthouse. Fight them off, or find another way up.', 4000, 'think'));
      if (cv && !st.got[2] && !st.put[2] && Math.hypot(px - P.cave.x, pz - P.cave.z) < 60) once('tigers', () => say('Three tigers prowl in the caves. Go in loaded.', 3800, 'warn'));
      if (slots.colossus && !st.frag[1] && Math.hypot(px - slots.colossus.x, pz - slots.colossus.z) < 55) once('bears', () => say('Two bears have made a den under the giant.', 3600, 'think'));
      if (!st.got[4] && !st.put[4] && Math.hypot(px - jungle.x, pz - jungle.z) < 85) once('jungle', () => { say('The trees close in. The light fades. Something is watching.', 4000, 'nar'); say('Press F to switch on your flashlight.', 3400, 'tip'); });
      if (slots.graves && !st.frag[0] && Math.hypot(px - slots.graves.x, pz - slots.graves.z) < 40) once('graves', () => say('Pale shapes stir between the graves.', 3600, 'nar'));
      if (st.stage === ST.PARTS && slots.mine && !st.tool && Math.hypot(px - slots.mine.x, pz - slots.mine.z) < 60) once('mine', () => { say('The mine is dark. Voices echo from the shaft.', 3600, 'nar'); say('Press F for your flashlight.', 3000, 'tip'); });
      if (st.stage === ST.PARTS && slots.radio && !st.fuel && Math.hypot(px - slots.radio.x, pz - slots.radio.z) < 60) once('radio', () => say('Wolves and a bear have taken over the ranger station.', 3600, 'think'));
    }
    if (dim === 0) runeUpdate(dt, pl);
    // darkness over the jungle and the mine
    { let dk = 0; if (dim === 0) for (const z of darkZones) { if ((z.id === 'jungle' && (st.got[4] || st.put[4])) || (z.id === 'mine' && st.tool)) continue; const d = Math.hypot(px - z.x, pz - z.z); dk = Math.max(dk, z.w * (1 - sstep(z.r * 0.45, z.r, d))); }
      darkSm += (dk - darkSm) * (1 - Math.exp(-dt * 1.4)); game.darkAmt = darkSm; }
    if (fin) { fin.t += dt; if (fin.t > 4.5 && !fin.ended) { fin.ended = true; if (game.openEnding) game.openEnding(); } }
    tgT -= dt; if (tgT <= 0 || S.dirty) { tgT = 0.25; S.dirty = false; buildTargets(); ui.setObjective(objective(dim)); }
    guide(dt, pl, dim);
  };
  S.reset = () => {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    if (game.radio) game.radio.reset();
    Object.assign(st, { stage: 0, compass: false, got: [0, 0, 0, 0, 0], put: [0, 0, 0, 0, 0], frag: [0, 0, 0], pages: [], cell: 0, chip: 0, tool: 0, fuel: 0, templeSeen: false, bossDead: false, repaired: false, t: 0, deaths: 0, intro: false, vars: {} });
    save(); try { localStorage.removeItem('verdant.save.story.v1'); localStorage.removeItem('verdant.sites'); } catch (e) { /* ignore */ } { const u = new URL(location.href); u.search = '?mode=story&start=new'; location.href = u.toString(); }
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
  S.begin = () => {
    S.dirty = true; buildTargets(); ui.setObjective(objective(game.dimension || 0));
    if (!st.intro) {
      const afterCrash = () => {
        st.intro = true; save();
        { const tg = slots.plane || planeE || startLoc; game.tele(startLoc.x, startLoc.z, 0, Math.atan2(-(tg.x - startLoc.x), -(tg.z - startLoc.z))); }
        game.sky.setHours(7.4); game.sky.setWeather(0.15); game.sky.wxT = 240;      // a clear, low morning sun: he has to be able to see the mountain
        // no music from the crash until he is on his feet: first the cabin and the people in it, then his eyes open
        const go = () => { if (audio.holdMusic) audio.holdMusic(false); chapterCard(0, 600); say('You were thrown clear. Nobody else was. Search the wreck.', 4800, 'think'); };
        const eyes = () => { wake(); ui.hold = 4.4; if (!game.noCine) firstLook(go); else go(); };
        // The first minute awake, played for you: the wreck ("oh my God"), the volcano beyond, the thought of the compass. Then control.
        const firstLook = (done) => {
          const pl = game.player, vol = world.volcanoes.filter((v) => v.x < 0).sort((p, q) => Math.hypot(p.x - pl.pos.x, p.z - pl.pos.z) - Math.hypot(q.x - pl.pos.x, q.z - pl.pos.z))[0] || world.volcanoes[0];
          const SHOTS = [
            { at: 1.6, x: planeE.x, z: planeE.z, y: groundH(planeE.x, planeE.z) + 2.2, clip: 'wake_a', text: 'Oh my God... oh my God. No... no, no.', ms: 4600 },
            { at: 7.0, x: vol ? vol.x : pl.pos.x + 200, z: vol ? vol.z : pl.pos.z, y: (vol && vol.h ? vol.h : 140) * 0.8, clip: 'wake_b', text: 'What is this place?... Is that... a volcano?', ms: 4400 },
            { at: 12.2, x: planeE.x, z: planeE.z, y: groundH(planeE.x, planeE.z) + 1.4, clip: 'wake_c', text: 'Okay. Think. I need to know which way is which. There has to be a compass in that plane.', ms: 6600 },
          ];
          // the same minute is now SEEN: he lies where he was thrown, pushes himself up, gets to his feet and turns to the mountain. The camera stays
          // outside him until the last beat, when it settles into his eyes and hands over control.
          const SHOTS2 = [{ at: 4.6 }, { at: 10.5 }, { at: 15.4 }]; for (let i = 0; i < 3; i++) SHOTS[i].at = SHOTS2[i].at;
          const p0 = { x: pl.pos.x, z: pl.pos.z }, gy0 = groundH(p0.x, p0.z), toP = Math.atan2(planeE.z - p0.z, planeE.x - p0.x), vx = (vol ? vol.x : p0.x + 200) - p0.x, vz = (vol ? vol.z : p0.z) - p0.z, vd = Math.hypot(vx, vz) || 1;
          const sm = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (a, b, k) => a + (b - a) * k;
          const camAt = (tt) => {
            const ax = -Math.cos(toP), az = -Math.sin(toP), sx = -az, sz = ax;                       // away from the wreck, and to his side
            const fx = Math.cos(toP), fz = Math.sin(toP), rise = sm(3.2, 9.8, tt), dS = mix(4.7, 4.0, sm(0, 10, tt)), dB = mix(2.7, 1.7, sm(0, 10, tt));
            const A = { x: p0.x + sx * dS - fx * dB, y: gy0 + mix(0.7, 1.4, rise), z: p0.z + sz * dS - fz * dB, lx: p0.x - fx * 0.45 * (1 - rise), ly: gy0 + mix(0.3, 1.02, rise), lz: p0.z - fz * 0.45 * (1 - rise) };
            const ux = vx / vd, uz = vz / vd, bd = mix(3.4, 2.8, sm(10.3, 15.6, tt)), B = { x: p0.x - ux * bd - uz * 1.15, y: gy0 + 2.2, z: p0.z - uz * bd + ux * 1.15, lx: p0.x + ux * 60 + uz * 6, ly: gy0 + 2.9, lz: p0.z + uz * 60 - ux * 6 };
            const ey = pl.pos.y, C = { x: p0.x, y: ey, z: p0.z, lx: p0.x + Math.cos(toP) * 30, ly: ey - 4, lz: p0.z + Math.sin(toP) * 30 };
            const k1 = tt >= 10.3 ? 1 : 0, k2 = sm(15.6, 19.0, tt), o = {};
            for (const q of ['x', 'y', 'z', 'lx', 'ly', 'lz']) o[q] = mix(mix(A[q], B[q], k1), C[q], k2);
            o.fov = mix(mix(42, 50, k1), 72, k2); o.fp = k2; return o;
          };
          let t0 = performance.now(), cur = -1, snd = null, ended = false; game.wakeHold = true; pl.active = false; pl.keys && pl.keys.clear(); pl.pitch = -0.5; game.wakePose = 0; game.wakeCam = camAt(0); let rumbled = false; document.body.classList.add('wake'); { const b = $('bars'); b && b.classList.add('on'); }
          const fin = () => { if (ended) return; ended = true; game.wakeHold = false; game.wakeCam = null; game.wakePose = null; game.wakeLook = null; document.body.classList.remove('wake'); { const b = $('bars'); b && b.classList.remove('on'); } if (game.getState && game.getState() === 'playing') pl.active = true; removeEventListener('keydown', skip, true); done(); };
          const skip = (e) => { if (e.code === 'Escape') { if (snd) try { snd.pause(); } catch (e2) { /* ignore */ } fin(); } }; addEventListener('keydown', skip, true);
          let last = t0; const step = (now) => {
            if (ended) return; const tt = typeof window !== 'undefined' && window.__wakeT != null ? window.__wakeT : (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now; pl.active = false; if (pl.keys) pl.keys.clear();
            let k = -1; for (let i = 0; i < SHOTS.length; i++) if (tt >= SHOTS[i].at) k = i;
            if (k !== cur && k >= 0) { cur = k; const s = SHOTS[k]; say(s.text, s.ms, 'think'); try { snd = new Audio('/audio/vo/' + s.clip + '.mp3'); snd.volume = 0.95; const pr = snd.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* no sound */ } }
            if (k >= 0) { const s = SHOTS[k], dx = s.x - pl.pos.x, dz = s.z - pl.pos.z, yw = Math.atan2(-dx, -dz), pt = Math.atan2(s.y - pl.pos.y, Math.hypot(dx, dz)); let dy = yw - pl.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const sp = Math.min(1, dt * 1.7); pl.yaw += dy * sp; pl.pitch += (Math.max(-0.5, Math.min(0.45, pt)) - pl.pitch) * sp; }
            else pl.pitch += (-0.15 - pl.pitch) * Math.min(1, dt * 0.8);                 // lids opening: his eyes come up off the grass
            game.wakePose = tt < 3.2 ? 0 : tt < 5.6 ? 0.4 * sm(3.2, 5.6, tt) : tt < 7.0 ? 0.4 : tt < 8.4 ? 0.4 + 0.32 * sm(7.0, 8.4, tt) : 0.72 + 0.28 * sm(8.4, 10.0, tt);
            { const lk = cur === 1 ? { x: p0.x + vx, z: p0.z + vz } : planeE; game.wakeLook = Math.atan2(-(lk.x - pl.pos.x), -(lk.z - pl.pos.z)); }
            game.wakeCam = camAt(tt);
            if (!rumbled && tt > 12.0) { rumbled = true; game.shakeT = Math.max(game.shakeT || 0, 0.5); if (audio.thunder) audio.thunder(); }      // the mountain answers him
            if (tt > 19.2) return fin(); requestAnimationFrame(step);
          }; requestAnimationFrame(step);
        };
        if (game.cuts && !game.noCine) game.cuts.play('after', { onDone: eyes }); else eyes();
      };
      // a fresh story opens at the airport, then the airliner comes down (Space / Esc skip)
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
  if (st.stage >= ST.PARTS) spawnPartsGuards();
  if (ruins.heliSite && game.heli) { game.heli.install(ruins.heliSite); if (st.repaired || st.stage >= ST.FLY) game.heli.repair(); }
  if (world.dino && game.dinoPortal) S.dinoGate = game.dinoPortal;
  game.story = S; S.complete = () => !!st.vars.done;
  return S;
}
