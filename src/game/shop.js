// Coins and the homestead's trades.
// Coins come from kills (more for bigger animals, a bonus for headshots), bike stunts and animals brought to the cattle shed. They are
// spent at the stations in the homestead (homestead.js): each station opens this panel with only its own goods.
import { AMMO, WEAPONS, GOODS_WT } from './weapons.js';

export const KILL_COINS = { wolf: 12, tiger: 35, bear: 40, elephant: 30, wraith: 10, raptor: 25, trex: 150, trike: 40, steg: 40, cow: 0, horse: 0 };

export function makeShop(game, { weapons, ui, audio, $ }) {
  const S = weapons.S; if (S.coins == null) S.coins = 0;
  // what the homestead holds: raw materials, cooked food, how far the house has got, the rope, and what stands in the cattle shed
  if (!S.home) S.home = { wood: 0, meat: 0, hide: 0, food: 0, house: 0, rope: 0, cows: 0, horses: 0 };
  const H = S.home;
  const el = $('coinsPanel'), list = $('shopList'), pill = $('pillC'), num = $('cN'), pop = $('coinPop');
  const heal = (n) => { const h = game.health; if (h) h.hp = Math.min(h.max, h.hp + n); };
  const HOUSE = ['Lay the foundation', 'Raise the walls', 'Put the roof on', 'Furnish it: a bed and a stove'];
  // every station sells only its own trade
  const STATIONS = {
    locker: { title: 'Supply locker', sub: 'Ammunition and firearms. Coins come from what you put down and from the animals you bring in.' },
    armour: { title: 'Armourer’s bench', sub: 'Hides become armour here. Wild animals leave a hide when they fall.' },
    medic: { title: 'Medicine table', sub: 'Dressings and medkits, made up while you wait.' },
    cook: { title: 'Cooking fire', sub: 'Cook the meat you bring back. A ration puts 30 health back: press X to eat one.' },
    build: { title: 'House plot', sub: 'Chop wood at the block, then build here, a stage at a time: six logs a stage, no coin needed. A finished house gives you a bed.' },
  };
  const ITEMS = [
    { at: 'medic', id: 'med', name: 'Medkit', note: 'Heals 70 HP', price: 40, can: () => true, give: () => weapons.give('med', true) },
    { at: 'medic', id: 'bandage', name: 'Bandages ×2', note: 'Stops bleeding, +25 HP each', price: 15, can: () => true, give: () => { weapons.give('bandage', true); weapons.give('bandage', true); } },
    { at: 'medic', id: 'patch', name: 'Patch me up now', note: 'Back to full health on the spot', price: 25, can: () => game.health && game.health.hp < game.health.max - 1, why: 'Already at full health', give: () => heal(999) },
    { at: 'armour', id: 'armor', name: 'Stitch a hide vest', note: 'A fresh vest', price: 15, need: { hide: 2 }, can: () => true, give: () => { weapons.give('armor', true); H.vests = (H.vests || 0) + 1; } },
    { at: 'armour', id: 'armorBuy', name: 'Steel-plate vest', note: 'No hides needed', price: 70, can: () => true, give: () => weapons.give('armor', true) },
    { at: 'armour', id: 'pack', name: 'Bigger pack', note: 'Carry 25 more', price: 30, need: { hide: 3 }, can: () => (S.cap || 110) < 210, why: 'Pack is as big as it gets', give: () => { S.cap = (S.cap || 90) + 25; } },
    { at: 'cook', id: 'roast', name: 'Roast meat', note: 'One ration', price: 0, need: { meat: 1 }, can: () => H.food < 12, why: 'Larder is full', give: () => { H.food += 1; H.cooked = (H.cooked || 0) + 1; } },
    { at: 'cook', id: 'stew', name: 'Big stew', note: 'Three rations', price: 10, need: { meat: 2 }, can: () => H.food < 10, why: 'Larder is full', give: () => { H.food += 3; H.cooked = (H.cooked || 0) + 3; } },
    { at: 'cook', id: 'eat', name: 'Eat by the fire', note: '+30 health now', price: 0, need: { food: 1 }, can: () => game.health && game.health.hp < game.health.max - 1, why: 'Not hungry', give: () => heal(30) },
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
      return `<button data-i="${i}" ${ok && afford ? '' : 'disabled'} class="${ok ? '' : 'na'}" title="${it.name}: ${it.note}">${pic(it)}<span><b>${it.name}</b><small>${small}${ok && (c.length > 1 || !it.price) ? ' · needs ' + c.slice(it.price ? 1 : 0).join(', ') : ''}</small></span><em>${it.price || 'free'}</em></button>`;
    }).join('');
    const hc = $('shopCoins'); if (hc) hc.textContent = S.coins;
  };
  const out = {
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
    eat() { if (H.food <= 0) { ui.toast('No rations. Cook meat at the fire in the homestead.', 2400); return false; } const h = game.health; if (h && h.hp >= h.max - 1) { ui.toast('You are not hungry', 1600); return false; } H.food -= 1; heal(30); if (audio.pickup) audio.pickup(); ui.toast('Ate a ration  +30', 1600); weapons.markDirty && weapons.markDirty(); return true; },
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
