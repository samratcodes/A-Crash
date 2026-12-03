// The Tab screen, laid out like a shooter's inventory: the character with armour and three weapon slots on the left (1 and 2 for guns, 3 for the pocket
// sidearm), the backpack list with USE / DROP in the middle, and what lies on the ground nearby on the right (hover an item and press TAKE).
// Guns can be dragged between the slots, the backpack and the ground. Icons are rendered once from the real 3D models.
import * as THREE from 'three';
import { ORDER, GOODS_WT } from './weapons.js';

const ITEM_TXT = {
  med: ['Medkit', 'Restores 70 health. It takes about five seconds and you must stand still the whole time: moving, shooting or being hit stops it and the medkit is not used up. Key M.'],
  bandage: ['Bandage', 'Restores 25 health. Three seconds, standing still: moving or getting hit cancels it and the bandage is kept. Key B.'],
  armorBag: ['Spare body armour', 'A ballistic vest. Wear it to soak up roughly two thirds of the damage you take, until it is worn out.'],
  relic: ['Golden relic', 'Left behind by the old expedition. Worth keeping. Nothing else on this island shines like it.'],
};
const GUN_TXT = {
  pistol: 'A dependable 9mm sidearm. Light, accurate, easy to carry.',
  rifle: 'Fully automatic 5.56 rifle with a holographic sight. Good at any range up to a couple of hundred metres.',
  smg: 'Compact suppressed 9mm submachine gun. Very fast, short range, shares ammunition with the pistol.',
  shotgun: 'Pump-action 12 gauge. Nine pellets per shot and a heavy shove: devastating up close. Pumps between shots.',
  sniper: 'Bolt-action 7.62 with a variable scope. Hold right-click to look through it. The bullet takes time to arrive and it drops over distance: lead moving targets.',
  revolver: 'Six-shot .357 Magnum. Slow, loud and powerful: one clean hit stops most things that bite.',
  launcher: 'Six-chamber 40mm launcher. Grenades arc, bounce and explode after a moment or on contact. The blast hurts you too: do not fire at your feet.',
};
const SLOT_LABEL = ['PRIMARY', 'PRIMARY', 'SIDEARM'];
const MAN = '<svg viewBox="0 0 120 220" class="man"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><circle cx="60" cy="26" r="15"/><path d="M42 52h36l14 10 6 52-12 4-4-30v22l6 82H78l-8-72h-4l-8 72H44l8-82V82L48 112l-12-4 6-52z"/></g></svg>';
const clk = (h) => String(Math.floor(h) % 24).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');

export function makeInventory(game, { weapons, pickups, ui, audio, $ }) {
  const el = $('bag'), S = weapons.S, W = weapons.WEAPONS, A = weapons.AMMO;
  let sel = null, shown = false, icons = null, drag = null;

  // ---------------------------------------------------------------- icons
  function buildIcons() {
    const r = game.renderer, out = {}; if (!r) return out;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xdfeaff, 0x40352a, 1.3)); const sun = new THREE.DirectionalLight(0xfff0d8, 2.8); sun.position.set(2, 3, 2.4); sc.add(sun);
    const fill = new THREE.DirectionalLight(0x9db8ff, 0.9); fill.position.set(-2, 1, -1); sc.add(fill); if (weapons.vm.environment) { sc.environment = weapons.vm.environment; sc.environmentIntensity = 0.6; }
    const WPX = 288, HPX = 162, rt = new THREE.WebGLRenderTarget(WPX, HPX, { samples: 4, colorSpace: THREE.SRGBColorSpace }), buf = new Uint8Array(WPX * HPX * 4), cv = document.createElement('canvas'); cv.width = WPX; cv.height = HPX; const cx = cv.getContext('2d'), img = cx.createImageData(WPX, HPX);
    const oldT = r.getRenderTarget(), oldC = new THREE.Color(); r.getClearColor(oldC); const oldA = r.getClearAlpha(), oldAuto = r.autoClear, oldSM = r.shadowMap.autoUpdate;
    const snap = (obj, side) => {
      sc.add(obj); obj.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), asp = WPX / HPX;
      let cam;
      if (side) { const hw = Math.max(sz.z / 2, sz.y / 2 * asp) * 1.18; cam = new THREE.OrthographicCamera(-hw, hw, hw / asp, -hw / asp, 0.1, 20); cam.position.set(c.x + 6, c.y + 1.4, c.z + 0.9); }
      else { const hw = Math.max(sz.x, sz.z, sz.y * 1.2, 0.3) * 0.82; cam = new THREE.OrthographicCamera(-hw * asp / 1.0 * 0.62, hw * asp / 1.0 * 0.62, hw * 0.62, -hw * 0.62, 0.1, 20); cam.position.set(c.x + 2.6, c.y + 2.2, c.z + 3.2); }
      cam.lookAt(c); cam.updateProjectionMatrix();
      r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.autoClear = true; r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, WPX, HPX, buf);
      for (let y = 0; y < HPX; y++) img.data.set(buf.subarray((HPX - 1 - y) * WPX * 4, (HPX - y) * WPX * 4), y * WPX * 4);
      cx.putImageData(img, 0, 0); sc.remove(obj); return cv.toDataURL('image/png');
    };
    try {
      for (const k of ORDER) {
        const g = weapons.models[k].clone(true), kill = []; g.traverse((o) => { if (o.userData && (o.userData.isHand) || o.visible === false) kill.push(o); }); kill.forEach((o) => o.removeFromParent());
        g.visible = true; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); out[k] = snap(g, true);
      }
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 });
      const MM = pickups.models; const mk = (kind, key) => { if (MM[kind]) { const m = new THREE.Mesh(MM[kind], mat); out[key || kind] = snap(m, false); } };
      for (const a in A) mk(A[a].pk, a); mk('med'); mk('bandage'); mk('armor'); mk('relic');
      // the homestead's goods: drawn flat, like a supply sticker
      const draw = (key, fn) => { const c = document.createElement('canvas'); c.width = WPX; c.height = HPX; const g = c.getContext('2d'); g.translate(WPX / 2, HPX / 2); fn(g); out[key] = c.toDataURL('image/png'); };
      const log = (g, x, y, r) => { g.fillStyle = '#6b4526'; g.fillRect(x - 60, y - r, 60, r * 2); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fillStyle = '#d9b07a'; g.fill(); g.strokeStyle = '#8d6538'; g.lineWidth = 3; for (const k of [0.62, 0.3]) { g.beginPath(); g.arc(x, y, r * k, 0, 6.3); g.stroke(); } };
      draw('wood', (g) => { log(g, 30, 22, 26); log(g, 58, 22, 26); log(g, 44, -18, 26); });
      draw('meat', (g) => { g.fillStyle = '#efe6d6'; g.fillRect(14, -8, 62, 16); g.beginPath(); g.arc(78, -10, 11, 0, 6.3); g.arc(78, 10, 11, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(-16, 0, 52, 40, -0.3, 0, 6.3); g.fillStyle = '#b5363a'; g.fill(); g.beginPath(); g.ellipse(-22, -4, 30, 20, -0.3, 0, 6.3); g.fillStyle = '#d65a5c'; g.fill(); });
      draw('hide', (g) => { g.beginPath(); g.moveTo(-70, -30); g.quadraticCurveTo(-40, -60, 0, -44); g.quadraticCurveTo(40, -62, 72, -28); g.quadraticCurveTo(58, 0, 74, 34); g.quadraticCurveTo(30, 58, 0, 44); g.quadraticCurveTo(-36, 62, -72, 34); g.quadraticCurveTo(-56, 0, -70, -30); g.fillStyle = '#9a6b3f'; g.fill(); g.strokeStyle = '#5d3d20'; g.lineWidth = 3; g.stroke(); });
      draw('food', (g) => { g.fillStyle = '#7a5a2e'; g.beginPath(); g.roundRect(-62, -30, 124, 60, 10); g.fill(); g.fillStyle = '#d8c38f'; g.fillRect(-62, -8, 124, 16); g.fillStyle = '#3b2a14'; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.fillText('RATION', 0, 5); });
    } catch (e) { console.warn('icons', e); }
    r.setRenderTarget(oldT); r.setClearColor(oldC, oldA); r.autoClear = oldAuto; r.shadowMap.autoUpdate = oldSM; rt.dispose();
    return out;
  }
  const ico = (k, c = '') => (icons && icons[k]) ? `<img class="${c}" alt="" draggable="false" src="${icons[k]}">` : `<img class="${c}" alt="" draggable="false">`;
  const AMMO_ICON = (kind) => { for (const a in A) if (A[a].pk === kind) return a; return kind; };
  const slotOf = (k) => S.slots.indexOf(k);

  // ---------------------------------------------------------------- content
  const gunLine = (k) => { const w = W[k]; return `${S.mag[k]} / ${S.ammo[w.ammo]}<span> ${A[w.ammo].name}</span>`; };
  function supplies() {
    const L = [];
    for (const a in A) if (S.ammo[a] > 0) L.push({ id: 'ammo:' + a, kind: 'ammo', a, name: A[a].name + ' ammo', n: S.ammo[a], icon: a, sub: `Fits ${ORDER.filter((k) => W[k].ammo === a).map((k) => W[k].name).join(', ')}` });
    if (S.med) L.push({ id: 'med', kind: 'med', name: 'Medkit', n: S.med, icon: 'med', sub: 'Heals 70 · 5 s · M' });
    if (S.bandage) L.push({ id: 'bandage', kind: 'bandage', name: 'Bandage', n: S.bandage, icon: 'bandage', sub: 'Heals 25 · 3 s · B' });
    if (S.armorBag) L.push({ id: 'armorBag', kind: 'armorBag', name: 'Body armour', n: S.armorBag, icon: 'armor', sub: 'Spare vest' });
    if (S.relics) L.push({ id: 'relic', kind: 'relic', name: 'Golden relic', n: S.relics, icon: 'relic', sub: 'Collectible' });
    const H = S.home || {}, GN = { wood: ['Firewood', 'For the house plot · ' + GOODS_WT.wood + ' kg each'], meat: ['Raw meat', 'Cook it at the homestead fire · ' + GOODS_WT.meat + ' kg each'], hide: ['Animal hide', 'Sell it at the locker · ' + GOODS_WT.hide + ' kg each'], food: ['Cooked ration', 'Heals 30 · X · ' + GOODS_WT.food + ' kg each'] };
    for (const k in GN) if (H[k] > 0) L.push({ id: 'good:' + k, kind: 'good', g: k, name: GN[k][0], n: H[k], icon: k, sub: GN[k][1] });
    return L;
  }
  function gunDetail(k) {
    const w = W[k], i = slotOf(k), cur = S.cur === k, spare = S.ammo[w.ammo], side = weapons.isSide(k);
    const where = i >= 0 ? `Slot ${i + 1}` : 'Backpack';
    const btn = (a, t, c = '', dis = false) => `<button class="btn ${c}" data-act="${a}" data-id="${k}" ${dis ? 'disabled' : ''}>${t}</button>`;
    const acts = i >= 0
      ? btn('equip', cur ? 'Holster' : 'Equip', 'p') + btn('reload', 'Reload', '', !(cur && S.mag[k] < w.mag && spare > 0)) + (i < 2 ? btn('stow', 'Move to backpack') : '') + btn('drop', 'Drop', '', i === 2 && false)
      : btn('equip', 'Equip', 'p') + (side ? btn('slot2', 'Put in pocket (3)') : btn('slot0', 'Slot 1') + btn('slot1', 'Slot 2')) + btn('drop', 'Drop');
    return `<div class="det">${ico(k)}<div class="dtx"><div class="nm">${w.name} <em>${where}</em></div><div class="ds">${GUN_TXT[k]}</div>
      <div class="st"><span>Class <b>${w.cls}</b></span><span>Ammo <b>${A[w.ammo].name}</b></span><span>Damage <b>${w.pellets ? w.pellets + '×' + w.dmg : w.dmg}</b></span><span>Magazine <b>${S.mag[k]}/${w.mag}</b></span><span>Range <b>${w.range} m</b></span><span>Reserve <b>${spare}</b></span></div>
      <div class="acts">${acts}</div></div></div>`;
  }
  function detail() {
    if (!sel) return '<div class="none">Select a weapon or an item to see what it does. Drag guns onto the slots on the left to arrange them.</div>';
    const open = game.mode === 'open';
    if (sel.startsWith('g:')) { const k = sel.slice(2); return S.have[k] ? gunDetail(k) : '<div class="none">You do not have this weapon.</div>'; }
    if (sel.startsWith('gr:')) { const it = el._near && el._near[+sel.slice(3)]; if (!it) return '<div class="none">Nothing selected.</div>'; const T = pickups.TYPES[it.kind]; return `<div class="det">${ico(it.kind === 'relic' ? 'relic' : AMMO_ICON(it.kind))}<div class="dtx"><div class="nm">${T.name} <em>On the ground</em></div><div class="ds">${T.msg || ''}</div><div class="acts"><button class="btn p" data-act="take" data-id="${sel.slice(3)}">Take</button></div></div></div>`; }
    if (sel === 'armor:worn') return `<div class="det">${ico('armor')}<div class="dtx"><div class="nm">Body armour <em>Worn</em></div><div class="ds">Condition ${Math.round(S.armor)}%. It absorbs about two thirds of the damage from each hit until it wears out.</div><div class="acts"><button class="btn" data-act="takeoff">Take off</button></div></div></div>`;
    const it = supplies().find((q) => q.id === sel); if (!it) return '<div class="none">Select a weapon or an item to see what it does.</div>';
    if (it.kind === 'ammo') {
      const users = ORDER.filter((k) => W[k].ammo === it.a).map((k) => W[k].name).join(', '), cur = S.cur && W[S.cur].ammo === it.a;
      return `<div class="det">${ico(it.a)}<div class="dtx"><div class="nm">${it.name} <em>×${it.n}</em></div><div class="ds">Fits: ${users}.${open ? '' : ' Reloading moves rounds from here into the gun.'}</div>
        <div class="acts"><button class="btn p" data-act="reload" data-id="${S.cur || ''}" ${cur && S.mag[S.cur] < W[S.cur].mag ? '' : 'disabled'}>Reload equipped gun</button><button class="btn" data-act="dropitem" data-id="${it.a}">Drop ${A[it.a].pick}</button></div></div></div>`;
    }
    const [nm, ds] = ITEM_TXT[it.kind];
    const use = it.kind === 'med' ? `<button class="btn p" data-act="use" data-id="med">Use (M)</button>` : it.kind === 'bandage' ? `<button class="btn p" data-act="use" data-id="bandage">Use (B)</button>` : it.kind === 'armorBag' ? `<button class="btn p" data-act="use" data-id="armor">Wear</button>` : '';
    const drop = it.kind === 'relic' ? '' : `<button class="btn" data-act="dropitem" data-id="${it.kind}">Drop</button>`;
    return `<div class="det">${ico(it.icon)}<div class="dtx"><div class="nm">${nm} ${it.n > 1 ? '<em>×' + it.n + '</em>' : ''}</div><div class="ds">${ds}</div><div class="acts">${use}${drop}</div></div></div>`;
  }

  function slotCard(i) {
    const k = S.slots[i], cur = k && S.cur === k, w = k && W[k];
    const head = `<div class="sh"><b>${i + 1}</b><span>${SLOT_LABEL[i]}</span>${cur ? '<em>IN HANDS</em>' : ''}</div>`;
    if (!k) return `<div class="slot empty" data-drop="slot:${i}" data-slot="${i}">${head}<div class="se">${i === 2 ? 'No sidearm in your pocket. Drag a pistol or revolver here.' : 'Empty. Drag a gun here.'}</div></div>`;
    return `<div class="slot ${cur ? 'cur' : ''} ${sel === 'g:' + k ? 'sel' : ''}" data-id="g:${k}" data-drag="g:${k}" data-drop="slot:${i}" data-slot="${i}" draggable="true">${head}
      <div class="sb">${ico(k)}<div class="sn"><div class="n">${w.name}</div><small>${gunLine(k)}</small><small class="m">${weapons.FIRE_MODE ? weapons.FIRE_MODE[k] || '' : ''}</small></div></div>
      <div class="sa"><button data-act="equip" data-id="${k}">${cur ? 'HOLSTER' : 'EQUIP'}</button>${i < 2 ? `<button data-act="stow" data-id="${k}">STOW</button>` : ''}<button data-act="drop" data-id="${k}">DROP</button></div></div>`;
  }

  function render() {
    const open = game.mode === 'open', hp = game.health, sky = game.sky, p = game.player.pos;
    // top bar: the world clock plays the part of the match timer
    const hrs = sky ? sky.hours : 12, night = hrs < 5.5 || hrs > 20;
    $('bgS1').innerHTML = `<b>${S.kills}</b> kills`; $('bgS2').innerHTML = S.relicsTotal ? `<b>${S.relics}/${S.relicsTotal}</b> relics` : '';
    $('bgClk').textContent = clk(hrs); $('bgZoneBar').style.width = (hrs / 24 * 100).toFixed(1) + '%'; $('bgZoneT').textContent = (open ? 'OPEN WORLD · ' : 'STORY · ') + (night ? 'NIGHT' : hrs < 8 ? 'MORNING' : hrs < 17 ? 'DAY' : 'EVENING');
    // left column
    const hpp = hp ? hp.hp / hp.max : 1, col = hpp > 0.6 ? '#7be08a' : hpp > 0.3 ? '#f2c14e' : '#ee5a4a';
    $('bChar').innerHTML = `<div class="portrait" style="color:${col}">${MAN}${S.armor > 0 ? '<i class="vest"></i>' : ''}</div>
      <div class="vit"><div class="hpn" style="color:${col}">${open ? '∞' : Math.ceil(hp ? hp.hp : 100)}<small>HP</small></div><div class="vbar"><i style="width:${open ? 100 : hpp * 100}%;background:${col}"></i></div>
      <div class="arm ${S.armor > 0 ? 'sel' : ''}" ${S.armor > 0 ? 'data-id="armor:worn"' : ''}>${ico('armor')}<div><b>Body armour</b><small>${S.armor > 0 ? Math.round(S.armor) + '% condition' : S.armorBag ? 'Not worn: spare vest in the bag' : 'None'}</small></div>${S.armor > 0 ? '<button data-act="takeoff">TAKE OFF</button>' : S.armorBag ? '<button data-act="use" data-id="armor">WEAR</button>' : ''}</div></div>`;
    $('bSlots').innerHTML = [0, 1, 2].map(slotCard).join('');
    $('bQuick').innerHTML = `<button class="q ${S.med ? '' : 'none'} ${S.using && S.using.kind === 'med' ? 'use' : ''}" data-act="use" data-id="med">${ico('med')}<b>Medkit</b><kbd>M</kbd><i>${S.med}</i></button><button class="q ${S.bandage ? '' : 'none'}" data-act="use" data-id="bandage">${ico('bandage')}<b>Bandage</b><kbd>B</kbd><i>${S.bandage}</i></button>`;
    // middle column: weight, the backpack list
    const wgt = weapons.weight(), cap = weapons.capacity(), unl = cap > 5000;
    $('bWeight').textContent = unl ? `${wgt.toFixed(1)} kg` : `${wgt.toFixed(1)} / ${cap} kg`; const f = unl ? 4 : Math.min(100, wgt / cap * 100); $('bCapBar').style.width = f + '%'; $('bCapBar').classList.toggle('full', f > 90);
    const rows = [];
    for (const k of S.stash) rows.push(`<div class="brow ${sel === 'g:' + k ? 'sel' : ''}" data-id="g:${k}" data-drag="g:${k}" draggable="true">${ico(k)}<div class="rn"><b>${W[k].name}</b><small>${W[k].cls} · ${gunLine(k)}</small></div><div class="rb"><button data-act="equip" data-id="${k}">EQUIP</button><button data-act="drop" data-id="${k}">DROP</button></div></div>`);
    for (const q of supplies()) {
      if (q.kind === 'good') { rows.push(`<div class="brow ${sel === q.id ? 'sel' : ''}" data-id="${q.id}">${ico(q.icon)}<div class="rn"><b>${q.name}</b><small>${q.sub}</small></div><span class="cnt">×${q.n}</span><div class="rb">${q.g === 'food' ? `<button data-act="eat" data-id="food">EAT</button>` : ''}<button data-act="dropgood" data-id="${q.g}">DROP</button></div></div>`); continue; }
      const use = q.kind === 'med' ? `<button data-act="use" data-id="med">USE</button>` : q.kind === 'bandage' ? `<button data-act="use" data-id="bandage">USE</button>` : q.kind === 'armorBag' ? `<button data-act="use" data-id="armor">WEAR</button>` : '';
      const dr = q.kind === 'relic' ? '' : `<button data-act="dropitem" data-id="${q.kind === 'ammo' ? q.a : q.kind}">DROP</button>`;
      rows.push(`<div class="brow ${sel === q.id ? 'sel' : ''}" data-id="${q.id}" ${q.kind === 'relic' ? '' : `data-drag="item:${q.kind === 'ammo' ? q.a : q.kind}" draggable="true"`}>${ico(q.icon)}<div class="rn"><b>${q.name}</b><small>${q.sub}</small></div><span class="cnt">×${q.n}</span><div class="rb">${use}${dr}</div></div>`);
    }
    $('bList').innerHTML = rows.length ? rows.join('') : '<div class="none">The backpack is empty. Pick up supplies as you explore.</div>';
    if (game.story && game.story.st && game.mode === 'story') {
      const st = game.story.st, got = st.got.filter(Boolean).length + st.put.filter(Boolean).length, SH = ['#ffc46a', '#fff0b0', '#9a86ff', '#ff6a8a', '#4cffd0'];
      const chips = [[st.compass, 'Compass', '#ffd070'], [got > 0, `Sun shards ${got}/5`, SH[Math.max(0, got - 1)] || '#ffd070'], [st.cell, 'Power cell', '#7dffb0'], [st.chip, 'Flight computer', '#6fd8ff'], [st.tool, 'Toolkit', '#ff7a3a'], [st.fuel, 'Aviation fuel', '#ffd24a'], [st.pages.length > 0, `Journal pages ${st.pages.length}/${game.story.pageCount || '?'}`, '#d9c28a']];
      $('bgStory').innerHTML = chips.map(([on, t, c]) => `<span class="${on ? '' : 'off'}" style="--c:${c}"><i></i>${t}</span>`).join('');
    }
    $('bDetail').innerHTML = detail();
    // right column: the ground
    const near = pickups.nearby(p.x, p.z, p.y - game.player.eye, 4.2); el._near = near;
    $('bNearN').textContent = near.length ? near.length + ' item' + (near.length > 1 ? 's' : '') : '';
    $('bGround').innerHTML = near.length ? near.map((it, i) => { const T = pickups.TYPES[it.kind]; return `<div class="tile ${sel === 'gr:' + i ? 'sel' : ''}" data-id="gr:${i}" data-drag="gr:${i}" draggable="true">${ico(it.kind === 'relic' ? 'relic' : AMMO_ICON(it.kind))}<span class="tn">${T.name}</span><div class="tip"><b>${T.name}</b><button data-act="take" data-id="${i}">TAKE</button></div></div>`; }).join('') : '<div class="none">Nothing here. Step next to an item to see it.</div>';
    $('bTakeAll').classList.toggle('hidden', near.length < 2);
  }

  // ---------------------------------------------------------------- actions
  const freeSlotFor = (k) => { if (weapons.isSide(k)) return 2; const e = S.slots.slice(0, 2).indexOf(null); if (e >= 0) return e; const h = S.cur ? slotOf(S.cur) : -1; return h >= 0 && h < 2 ? h : 0; };
  function dropOne(key) { const p = game.player.pos, fy = p.y - game.player.eye, k = weapons.take(key); if (k) { pickups.drop(k, p.x, fy, p.z); audio.thunk(0.55); return true; } return false; }
  function act(a, id) {
    if (a === 'equip') { if (S.cur === id) weapons.holster(); else { if (slotOf(id) < 0 && !weapons.setSlot(id, freeSlotFor(id))) { render(); return; } weapons.equip(id); } audio.pickup('gun'); }
    else if (a === 'slot0' || a === 'slot1' || a === 'slot2') { weapons.setSlot(id, +a[4]); audio.pickup('gun'); }
    else if (a === 'stow') { weapons.stow(id); audio.pickup('gun'); }
    else if (a === 'reload') { if (id) { if (S.cur !== id) weapons.equip(id, true); close(); weapons.reload(); return; } }
    else if (a === 'use') { close(); setTimeout(() => weapons.useItem(id, game), 40); return; }
    else if (a === 'takeoff') { if (S.armor > 0) { S.armor = 0; S.armorBag++; weapons.touch(); } }
    else if (a === 'drop') { if (dropOne(id)) ui.toast(W[id].name + ' dropped', 1800, true); }
    else if (a === 'dropitem') dropOne(id);
    else if (a === 'dropgood') { const H = S.home; if (H && H[id] > 0) { H[id] -= 1; weapons.touch(); audio.thunk(0.5); } }
    else if (a === 'eat') { if (game.shop && game.shop.eat) game.shop.eat(); }
    else if (a === 'take') takeGround(+id);
    render();
  }
  function takeGround(i) { const it = el._near && el._near[i]; if (!it) return; const why = weapons.whyNot(it.kind); if (!why) { pickups.take(it); sel = null; } else ui.toast(why === 'pouch' ? 'Your pouch for that ammunition is full' : 'Too heavy: drop or use something first', 2000, true); }

  // ---------------------------------------------------------------- clicking and dragging
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (b && !b.disabled) { e.stopPropagation(); act(b.dataset.act, b.dataset.id); return; }
    if (e.target.closest('#bTakeAll')) { const n = (el._near || []).slice(); for (let i = n.length - 1; i >= 0; i--) { const it = n[i]; if (it && !it.taken && weapons.canTake(it.kind)) pickups.take(it); } sel = null; render(); return; }
    const t = e.target.closest('[data-id]'); if (t && !t.dataset.act) { sel = t.dataset.id; render(); }
  });
  el.addEventListener('dblclick', (e) => {
    if (e.target.closest('[data-act]')) return; const t = e.target.closest('[data-id]'); if (!t) return; const id = t.dataset.id;
    if (id.startsWith('g:')) act('equip', id.slice(2)); else if (id === 'med' || id === 'bandage') act('use', id); else if (id === 'armorBag') act('use', 'armor'); else if (id.startsWith('gr:')) act('take', id.slice(3));
  });
  $('bagX').addEventListener('click', () => close());
  const allowed = (src, dst) => {
    if (!src || !dst) return false; const [t, v] = src.split(':'), [dt, dv] = dst.split(':');
    if (dt === 'slot') return t === 'g' && ((+dv === 2) === weapons.isSide(v));
    if (dst === 'bag') return (t === 'g' && slotOf(v) >= 0 && slotOf(v) < 2) || t === 'gr';
    if (dst === 'ground') return t === 'g' || t === 'item';
    return false;
  };
  el.addEventListener('dragstart', (e) => { const t = e.target.closest('[data-drag]'); if (!t) return; drag = t.dataset.drag; try { e.dataTransfer.setData('text/plain', drag); e.dataTransfer.effectAllowed = 'move'; } catch (er) { /* ignore */ } el.classList.add('dragging'); });
  el.addEventListener('dragend', () => { drag = null; el.classList.remove('dragging'); el.querySelectorAll('.over').forEach((n) => n.classList.remove('over')); });
  el.addEventListener('dragover', (e) => { const z = e.target.closest('[data-drop]'); el.querySelectorAll('.over').forEach((n) => n !== z && n.classList.remove('over')); if (z && allowed(drag, z.dataset.drop)) { e.preventDefault(); z.classList.add('over'); } });
  el.addEventListener('drop', (e) => {
    const z = e.target.closest('[data-drop]'); if (!z || !allowed(drag, z.dataset.drop)) return; e.preventDefault();
    const [t, v] = drag.split(':'), [dt, dv] = z.dataset.drop.split(':');
    if (dt === 'slot') { weapons.setSlot(v, +dv); audio.pickup('gun'); }
    else if (z.dataset.drop === 'bag') { if (t === 'g') weapons.stow(v); else if (t === 'gr') takeGround(+v); }
    else if (z.dataset.drop === 'ground') dropOne(v);
    drag = null; el.classList.remove('dragging'); render();
  });

  let closeFn = null;
  function close() { if (closeFn) closeFn(); }
  return {
    get shown() { return shown; },
    onClose(fn) { closeFn = fn; },
    makeIcons() { if (!icons) { icons = buildIcons(); weapons.touch(); } },
    icon(k) { return icons ? icons[k] || '' : ''; },
    open() { if (!icons) icons = buildIcons(); if (!sel && S.cur) sel = 'g:' + S.cur; shown = true; render(); el.classList.remove('hidden'); },
    hide() { shown = false; el.classList.add('hidden'); },
    render, select(id) { sel = id; },
  };
}
