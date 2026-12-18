// Coins and the homestead's trades.
// Coins come from kills (more for bigger animals, a bonus for headshots), bike stunts and animals brought to the cattle shed. They are
// spent at the stations in the homestead (homestead.js): each station opens this panel with only its own goods.
import { AMMO, WEAPONS, GOODS_WT } from './weapons.js';
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches && typeof window !== 'undefined' && 'ontouchstart' in window;

export const KILL_COINS = { wolf: 12, tiger: 35, bear: 40, elephant: 30, wraith: 10, raptor: 25, trex: 150, trike: 40, steg: 40, cow: 0, horse: 0 };

export function makeShop(game, { weapons, ui, audio, $ }) {
  const S = weapons.S; if (S.coins == null) S.coins = 0;
  // what the homestead holds: raw materials, cooked food, how far the house has got, the rope, and what stands in the cattle shed
  if (!S.home) S.home = { wood: 0, meat: 0, hide: 0, food: 0, house: 0, rope: 0, cows: 0, horses: 0 };
  const H = S.home;
  if (H.stam == null) { H.stam = 80; if (!H.food) H.food = 2; } if (H.cMed == null) { H.cMed = 0; H.cBand = 0; } if (H.nights == null) H.nights = 0;
  const feed = (n) => { H.stam = Math.min(100, H.stam + n); };
  const el = $('coinsPanel'), list = $('shopList'), pill = $('pillC'), num = $('cN'), pop = $('coinPop');
  const heal = (n) => { const h = game.health; if (h) h.hp = Math.min(h.max, h.hp + n); };
  const HOUSE = ['Lay the foundation', 'Raise the walls', 'Put the roof on', 'Furnish it: a bed and a stove'];
  // every station sells only its own trade
  const STATIONS = {
    locker: { title: 'Supply locker', sub: 'Ammunition and firearms. Coins come from what you put down and from the animals you bring in.' },
    armour: { title: 'Armourer’s bench', sub: 'Hides become armour here. Wild animals leave a hide when they fall.' },
    medic: { title: 'Medicine table', sub: 'Dressings and medkits, made up while you wait. The chest under the table keeps what you do not want to carry: put medicine in, take it out when you need it.' },
    cook: { title: 'Cooking fire', sub: 'Cook the meat you bring back. Food is strength, not medicine: a ration fills your stamina (press X to eat one). Well fed you run faster and shove harder; hungry, you are slow and weak.' },
    build: { title: 'House plot', sub: 'Chop wood at the block, then build here, a stage at a time: six logs a stage, no coin needed. A finished house gives you a bed.' },
  };
  const ITEMS = [
    { at: 'medic', id: 'med', name: 'Medkit', note: 'Heals 70 HP', price: 40, can: () => true, give: () => weapons.give('med', true) },
    { at: 'medic', id: 'bandage', name: 'Bandages ×2', note: 'Stops bleeding, +25 HP each', price: 15, can: () => true, give: () => { weapons.give('bandage', true); weapons.give('bandage', true); } },
    { at: 'medic', id: 'patch', name: 'Patch me up now', note: 'Back to full health on the spot', price: 25, can: () => game.health && game.health.hp < game.health.max - 1, why: 'Already at full health', give: () => heal(999) },
    { at: 'medic', id: 'putMed', name: 'Store a medkit', get note() { return 'In the chest: ' + H.cMed + ' · carrying ' + S.med; }, price: 0, can: () => S.med > 0, why: 'You carry no medkits', give: () => { S.med -= 1; H.cMed += 1; } },
    { at: 'medic', id: 'getMed', name: 'Take a medkit', get note() { return 'In the chest: ' + H.cMed + ' · carrying ' + S.med; }, price: 0, can: () => H.cMed > 0 && weapons.canTake('med'), get why() { return H.cMed > 0 ? 'Your bag is too heavy' : 'The chest holds no medkits'; }, give: () => { H.cMed -= 1; weapons.give('med', true); } },
    { at: 'medic', id: 'putBand', name: 'Store a bandage', get note() { return 'In the chest: ' + H.cBand + ' · carrying ' + S.bandage; }, price: 0, can: () => S.bandage > 0, why: 'You carry no bandages', give: () => { S.bandage -= 1; H.cBand += 1; } },
    { at: 'medic', id: 'getBand', name: 'Take a bandage', get note() { return 'In the chest: ' + H.cBand + ' · carrying ' + S.bandage; }, price: 0, can: () => H.cBand > 0 && weapons.canTake('bandage'), get why() { return H.cBand > 0 ? 'Your bag is too heavy' : 'The chest holds no bandages'; }, give: () => { H.cBand -= 1; weapons.give('bandage', true); } },
    { at: 'armour', id: 'armor', name: 'Stitch a hide vest', note: 'A fresh vest', price: 15, need: { hide: 2 }, can: () => true, give: () => { weapons.give('armor', true); H.vests = (H.vests || 0) + 1; } },
    { at: 'armour', id: 'armorBuy', name: 'Steel-plate vest', note: 'No hides needed', price: 70, can: () => true, give: () => weapons.give('armor', true) },
    { at: 'armour', id: 'pack', name: 'Bigger pack', note: 'Carry 25 more', price: 30, need: { hide: 3 }, can: () => (S.cap || 110) < 210, why: 'Pack is as big as it gets', give: () => { S.cap = (S.cap || 90) + 25; } },
    { at: 'cook', id: 'roast', name: 'Roast meat', note: 'One ration', price: 0, need: { meat: 1 }, can: () => H.food < 12, why: 'Larder is full', give: () => { H.food += 1; H.cooked = (H.cooked || 0) + 1; } },
    { at: 'cook', id: 'stew', name: 'Big stew', note: 'Three rations', price: 10, need: { meat: 2 }, can: () => H.food < 10, why: 'Larder is full', give: () => { H.food += 3; H.cooked = (H.cooked || 0) + 3; } },
    { at: 'cook', id: 'eat', name: 'Eat by the fire', note: '+35 stamina now', price: 0, need: { food: 1 }, can: () => H.stam < 97, why: 'Not hungry', give: () => feed(35) },
    { at: 'cook', id: 'tins', name: 'Tinned rations ×2', note: 'Dropped by Overwatch', price: 15, can: () => H.food < 11, why: 'Larder is full', give: () => { H.food += 2; } },
    { at: 'build', id: 'house', get name() { return H.house >= 4 ? 'The house stands' : HOUSE[H.house]; }, get note() { return H.house >= 4 ? 'The house is finished' : 'Stage ' + (H.house + 1) + ' of 4'; }, price: 0, need: { wood: 6 }, can: () => H.house < 4, why: 'Finished. The bed inside is yours', give: () => { H.house += 1; if (out.onBuild) out.onBuild(H.house); } },
    ...Object.keys(AMMO).map((k) => ({ at: 'locker', id: 'ammo_' + k, name: AMMO[k].name + ' rounds ×' + AMMO[k].pick, note: 'For ' + Object.keys(WEAPONS).filter((w) => WEAPONS[w].ammo === k).map((w) => WEAPONS[w].name).join(', '),
      price: { p9: 10, r556: 20, g12: 15, m357: 18, r762: 25, gren: 45 }[k] || 20, ammo: k,
      can: () => Object.keys(WEAPONS).some((w) => WEAPONS[w].ammo === k && S.have[w]) && S.ammo[k] < AMMO[k].cap,
      give: () => { S.ammo[k] = Math.min(AMMO[k].cap, S.ammo[k] + AMMO[k].pick); } })),
    { at: 'locker', id: 'launcher', name: 'Grenade launcher', note: 'Kill from far: explosive 40 mm rounds', price: 250, can: () => !S.have.launcher, give: () => weapons.give('launcher', true) },
    { at: 'locker', id: 'sniper', name: 'Sniper rifle', note: 'Bolt-action, scoped', price: 200, can: () => !S.have.sniper, give: () => weapons.give('sniper', true) },
    { at: 'locker', id: 'shotgun', name: 'Pump shotgun', note: 'Devastating up close', price: 120, can: () => !S.have.shotgun, give: () => weapons.give('shotgun', true) },
    { at: 'locker', id: 'rifle', name: 'Assault rifle', note: 'Full-auto 5.56', price: 150, can: () => !S.have.rifle, give: () => weapons.give('rifle', true) },
  ];
  const RES = { wood: 'wood', meat: 'meat', hide: 'hides', food: 'rations' };
  let popT = 0, shown = 0, painted = -1, station = 'locker';
  const paint = () => { if (num) num.textContent = S.coins; };
  const hasNeed = (it) => !it.need || Object.keys(it.need).every((k) => (H[k] || 0) >= it.need[k]);
  const cost = (it) => [it.price ? it.price + '' : '', ...(it.need ? Object.keys(it.need).map((k) => it.need[k] + ' ' + RES[k]) : [])].filter(Boolean);
  const render = () => {
    if (!list) return;
    const st = STATIONS[station], h3 = el.querySelector('h3'), sub = el.querySelector('.sub'); if (h3) h3.textContent = st.title;
    if (sub) sub.innerHTML = st.sub + `<br><span class="res">Wood <b>${H.wood}</b> · Meat <b>${H.meat}</b> · Hides <b>${H.hide}</b> · Rations <b>${H.food}</b></span>`;
    const bag = game.bag; if (bag && bag.makeIcons) bag.makeIcons();
    const pic = (it) => { const k = it.ammo || (it.id === 'armorBuy' ? 'armor' : it.id), src = bag && bag.icon ? bag.icon(k) : ''; return src ? `<img alt="" draggable="false" src="${src}">` : '<i class="noimg"></i>'; };
    list.innerHTML = ITEMS.map((it, i) => {
      if (it.at !== station) return '';
      const ok = it.can(), afford = S.coins >= it.price && hasNeed(it), c = cost(it);
      const small = ok ? it.note : it.ammo ? (S.ammo[it.ammo] >= AMMO[it.ammo].cap ? 'Pouch full' : 'No gun for this') : (it.why || 'Already carried');
      return `<button data-i="${i}" ${ok && afford ? '' : 'disabled'} class="${ok ? '' : 'na'}" title="${it.name}: ${it.note}">${pic(it)}<span><b>${it.name}</b><small>${small}${ok && c.slice(it.price ? 1 : 0).length ? ' · needs ' + c.slice(it.price ? 1 : 0).join(', ') : ''}</small></span><em>${it.price || 'free'}</em></button>`;
    }).join('');
    const hc = $('shopCoins'); if (hc) hc.textContent = S.coins;
  };
  let stT = 0, stTier = 1, stP = 0;
  const out = {
    /** stamina comes from food: 2 = well fed (70 and up), 1 = fine, 0 = hungry (under 30) */
    stamTier: () => (H.stam >= 70 ? 2 : H.stam < 30 ? 0 : 1), get stam() { return H.stam; },
    /** it burns down with time, twice as fast at a run; called once a frame while the game is live */
    burn(dt, running) {
      H.stam = Math.max(0, H.stam - dt * (running ? 0.13 : 0.055)); { const now = performance.now(); if (now - stP > 350) { stP = now; stT = 0; } }      // the bar repaints on the wall clock, so it keeps up even when game time is slowed
      const tr = out.stamTier(); if (tr !== stTier) { if (tr < stTier) ui.toast(tr === 0 ? 'You are starving: slow on your feet, weak in the arms. Eat a ration (X).' : 'The meal is wearing off. You are back to normal pace.', 3600); else if (tr === 2) ui.toast('Well fed: you run faster and shove harder.', 2600); stTier = tr; }
      if (stT <= 0) { stT = 1; const b = $('stBar'), w = $('stam'); if (b) { b.style.width = H.stam.toFixed(0) + '%'; w.classList.toggle('low', tr === 0); w.classList.toggle('full', tr === 2); }
        const n = $('stNum'), fh = $('foodHint'); if (n) n.textContent = H.stam.toFixed(0);
        if (fh) { const key = H.food + '|' + H.meat + '|' + tr; if (fh.dataset.k !== key) { fh.dataset.k = key; fh.classList.toggle('warn', tr === 0);
          fh.innerHTML = TOUCH ? (H.food > 0 ? 'Tap here to eat a ration <b>' + H.food + '</b>' : H.meat > 0 ? 'Tap here to eat raw meat <b>' + H.meat + '</b>' : 'No food: hunt for meat, cook it at the homestead fire')
            : H.food > 0 ? '<kbd>X</kbd> eat a ration <b>' + H.food + '</b> &nbsp;·&nbsp; <kbd>Tab</kbd> open bag' : H.meat > 0 ? '<kbd>X</kbd> eat raw meat <b>' + H.meat + '</b> &nbsp;·&nbsp; <kbd>Tab</kbd> open bag' : 'No food: hunt for meat, cook it at the homestead fire &nbsp;·&nbsp; <kbd>Tab</kbd> bag'; } } }
    },
    revive() { H.stam = Math.max(H.stam, 65); if (H.food < 1) H.food = 1; stT = 0; stTier = out.stamTier(); weapons.markDirty && weapons.markDirty(); const fh = $('foodHint'); if (fh) fh.dataset.k = ''; },
    get coins() { return S.coins; }, home: H, station: () => station,
    add(n, why) {
      if (!n) return; const first = !S.coinTip; S.coins += n; paint();
      if (first) { S.coinTip = 1; setTimeout(() => ui.toast('Coins. Spend them at the homestead by the cabin: every station there has its own trade.', 5200), 1800); }
      if (pop) { shown = popT > 0 ? shown + n : n; pop.textContent = '+' + shown + (why ? '  ' + why : ''); pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on'); popT = 1.6; }
      if (audio.coin) audio.coin();
    },
    /** raw materials: wood from the chopping block, meat and hides from animals */
    /** add goods to the bag, as many as fit (by weight, and by the stack limit); returns how many went in */
    gain(k, n, quiet) {
      const room = GOODS_WT[k] ? Math.floor((weapons.capacity() - weapons.weight()) / GOODS_WT[k] + 1e-6) : n, lim = (k === 'wood' ? 40 : 30) - (H[k] || 0), m = Math.max(0, Math.min(n, room, lim));
      H[k] = (H[k] || 0) + m; weapons.markDirty && weapons.markDirty();
      if (m < n) ui.toast(room < n && room <= lim ? 'Your bag is too heavy for more ' + RES[k] + ' (' + weapons.weight().toFixed(0) + ' / ' + weapons.capacity() + ' kg)' : 'You cannot carry more ' + RES[k], 2400);
      else if (!quiet) ui.toast('+' + n + ' ' + RES[k], 1500);
      return m;
    },
    eat() { if (H.food <= 0) { if (H.meat > 0 && H.stam < 97) { H.meat -= 1; feed(14); if (audio.pickup) audio.pickup(); ui.toast('Ate raw meat  +14 stamina. Cooked at the homestead fire it gives +35.', 2600); weapons.markDirty && weapons.markDirty(); stT = 0; return true; } ui.toast(H.meat > 0 ? 'You are not hungry' : 'No food. Hunt an animal for meat, then press X, or cook it at the homestead fire.', 3000); return false; } if (H.stam >= 97) { ui.toast('You are not hungry', 1600); return false; } H.food -= 1; feed(35); if (audio.pickup) audio.pickup(); ui.toast('Ate a ration  +35 stamina', 1600); stT = 0; weapons.markDirty && weapons.markDirty(); return true; },
    open(at) { if (!el) return; station = STATIONS[at] ? at : 'locker'; render(); el.classList.add('on'); out.isOpen = true; },
    close() { if (!el) return; el.classList.remove('on'); out.isOpen = false; },
    toggle() { out.isOpen ? out.close() : out.open(station); },
    isOpen: false,
    update(dt) { if (popT > 0) popT -= dt; if (num && painted !== S.coins) { painted = S.coins; paint(); } },      // also after a save is loaded
    paint,
  };
  if (list) list.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]'); if (!b || b.disabled) return;
    const it = ITEMS[+b.dataset.i]; if (!it.can() || S.coins < it.price || !hasNeed(it)) return;
    S.coins -= it.price; if (it.need) for (const k of Object.keys(it.need)) H[k] -= it.need[k];
    const nm = it.name; it.give(); weapons.markDirty && weapons.markDirty(); paint(); render();
    if (weapons.weight() > weapons.capacity() + 1e-6) ui.toast('That put your bag over its limit: you will walk slowly until you drop something', 3600);
    if (audio.pickup) audio.pickup();
    ui.toast(STATIONS[station].title + ': ' + nm, 2200);
  });
  const x = $('shopClose'); if (x) x.addEventListener('click', () => { if (game.resume) game.resume(); else out.close(); });
  if (pill) pill.addEventListener('click', () => { if (out.isOpen) { if (game.resume) game.resume(); else out.close(); } else if (game.openShop) game.openShop(); });
  paint();
  return out;
}
