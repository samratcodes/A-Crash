// Coins and the Overwatch supply drop.
// Coins come from kills (more for bigger animals, a bonus for headshots) and from bike stunts. Press U (or the coin pill) to open the
// supply menu: Overwatch flies a drone over and drops what you paid for at your feet.
import { AMMO, WEAPONS } from './weapons.js';

export const KILL_COINS = { wolf: 12, tiger: 35, bear: 40, elephant: 30, wraith: 10, raptor: 25, trex: 150, trike: 40, steg: 40, cow: 0, horse: 0 };

export function makeShop(game, { weapons, ui, audio, $ }) {
  const S = weapons.S; if (S.coins == null) S.coins = 0;
  const el = $('coinsPanel'), list = $('shopList'), pill = $('pillC'), num = $('cN'), pop = $('coinPop');
  const ITEMS = [
    { id: 'med', name: 'Medkit', note: 'Heals 70 HP', price: 40, can: () => true, give: () => weapons.give('med', true) },
    { id: 'bandage', name: 'Bandages ×2', note: 'Stops bleeding, +25 HP each', price: 15, can: () => true, give: () => { weapons.give('bandage', true); weapons.give('bandage', true); } },
    { id: 'armor', name: 'Body armour', note: 'A fresh vest', price: 60, can: () => true, give: () => weapons.give('armor', true) },
    ...Object.keys(AMMO).map((k) => ({ id: 'ammo_' + k, name: AMMO[k].name + ' rounds ×' + AMMO[k].pick, note: 'For ' + Object.keys(WEAPONS).filter((w) => WEAPONS[w].ammo === k).map((w) => WEAPONS[w].name).join(', '),
      price: { p9: 10, r556: 20, g12: 15, m357: 18, r762: 25, gren: 45 }[k] || 20, ammo: k,
      can: () => Object.keys(WEAPONS).some((w) => WEAPONS[w].ammo === k && S.have[w]) && S.ammo[k] < AMMO[k].cap,
      give: () => { S.ammo[k] = Math.min(AMMO[k].cap, S.ammo[k] + AMMO[k].pick); } })),
    { id: 'launcher', name: 'Grenade launcher', note: 'Kill from far: explosive 40 mm rounds', price: 250, can: () => !S.have.launcher, give: () => weapons.give('launcher', true) },
    { id: 'sniper', name: 'Sniper rifle', note: 'Bolt-action, scoped', price: 200, can: () => !S.have.sniper, give: () => weapons.give('sniper', true) },
    { id: 'shotgun', name: 'Pump shotgun', note: 'Devastating up close', price: 120, can: () => !S.have.shotgun, give: () => weapons.give('shotgun', true) },
    { id: 'rifle', name: 'Assault rifle', note: 'Full-auto 5.56', price: 150, can: () => !S.have.rifle, give: () => weapons.give('rifle', true) },
  ];
  let popT = 0, shown = 0;
  const paint = () => { if (num) num.textContent = S.coins; };
  const render = () => {
    if (!list) return;
    const bag = game.bag; if (bag && bag.makeIcons) bag.makeIcons();
    const pic = (it) => { const k = it.ammo || it.id, src = bag && bag.icon ? bag.icon(k) : ''; return src ? `<img alt="" draggable="false" src="${src}">` : '<i class="noimg"></i>'; };
    list.innerHTML = ITEMS.map((it, i) => { const ok = it.can(), afford = S.coins >= it.price; return `<button data-i="${i}" ${ok && afford ? '' : 'disabled'} class="${ok ? '' : 'na'}" title="${it.name}: ${it.note}">${pic(it)}<span><b>${it.name}</b><small>${ok ? it.note : it.ammo ? (S.ammo[it.ammo] >= AMMO[it.ammo].cap ? 'Pouch full' : 'No gun for this') : 'Already carried'}</small></span><em>${it.price}</em></button>`; }).join('');
    const h = $('shopCoins'); if (h) h.textContent = S.coins;
  };
  const out = {
    get coins() { return S.coins; },
    add(n, why) {
      if (!n) return; const first = !S.coinTip; S.coins += n; paint();
      if (first) { S.coinTip = 1; setTimeout(() => { if (game.radio && game.radio.has) game.radio.say('Nice work, Captain. Every threat you take down and every stunt earns you credit with us. Press U and we will drone you supplies.', 6000); else ui.toast('Coins! Press U to buy supplies from an Overwatch drone.', 4200); }, 1800); }
      if (pop) { shown = popT > 0 ? shown + n : n; pop.textContent = '+' + shown + (why ? '  ' + why : ''); pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on'); popT = 1.6; }
      if (audio.coin) audio.coin();
    },
    open() { if (!el) return; render(); el.classList.add('on'); out.isOpen = true; },
    close() { if (!el) return; el.classList.remove('on'); out.isOpen = false; },
    toggle() { out.isOpen ? out.close() : out.open(); },
    isOpen: false,
    update(dt) { if (popT > 0) popT -= dt; },
    paint,
  };
  if (list) list.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]'); if (!b || b.disabled) return;
    const it = ITEMS[+b.dataset.i]; if (!it.can() || S.coins < it.price) return;
    S.coins -= it.price; it.give(); weapons.markDirty && weapons.markDirty(); paint(); render();
    if (audio.radio) audio.radio(); if (audio.pickup) audio.pickup();
    ui.toast('Overwatch drone drop: ' + it.name, 2200);
  });
  const x = $('shopClose'); if (x) x.addEventListener('click', () => { if (game.resume) game.resume(); else out.close(); });
  if (pill) pill.addEventListener('click', () => { if (out.isOpen) { if (game.resume) game.resume(); else out.close(); } else if (game.openShop) game.openShop(); else out.open(); });
  paint();
  return out;
}
