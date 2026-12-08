// Saved games. Open World and Story Mode each keep one save slot in localStorage: where you stand, your health, the time and weather,
// everything in your pockets and bag, and which pickups were taken or dropped. (Story progress itself lives in story.js; this adds the rest.)
// The game saves by itself every few seconds, when the menu opens and when the tab is left, so "Continue" on the title screen picks up where you stopped.

const KEYS = { open: 'verdant.save.open.v1', story: 'verdant.save.story.v2' }, STORY_KEY = 'verdant.story.v4', SITES_KEY = 'verdant.sites';
const STAGES = ['The wreck', 'Find the shards', 'Light the beacon', 'Into the dark', 'The lost world', 'The lab', 'Repair', 'Escape'];

export const Saves = {
  read(mode) { try { const s = JSON.parse(localStorage.getItem(KEYS[mode]) || 'null'); return s && s.v === 1 ? s : null; } catch (e) { return null; } },
  write(mode, d) { try { localStorage.setItem(KEYS[mode], JSON.stringify(d)); return true; } catch (e) { return false; } },
  /** old games (before this file existed) only have the story progress key: that still counts as something to continue */
  storyProgress() { try { const s = JSON.parse(localStorage.getItem(STORY_KEY) || 'null'); return s && typeof s.stage === 'number' && (s.intro || s.stage > 0) ? s : null; } catch (e) { return null; } },
  exists(mode) { return !!Saves.read(mode) || (mode === 'story' && !!Saves.storyProgress()); },
  clear(mode) {
    try { localStorage.removeItem(KEYS[mode]); if (mode === 'story') { localStorage.removeItem(STORY_KEY); localStorage.removeItem(SITES_KEY); } } catch (e) { /* ignore */ }
  },
  /** short text for the Continue button */
  describe(mode) {
    const s = Saves.read(mode), sp = mode === 'story' ? Saves.storyProgress() : null;
    if (!s && !sp) return null;
    const out = { when: s ? ago(Date.now() - s.t) : 'earlier', lines: [] };
    if (s && s.sum) { out.lines.push(s.sum.place || 'Somewhere on the island'); out.lines.push(`${clock(s.sum.hours)} · ${s.sum.kills || 0} kills · ${Math.round(s.hp || 0)} HP`); }
    if (mode === 'story' && sp) out.lines.unshift(`Chapter ${Math.min(7, sp.stage) + 1}: ${STAGES[Math.min(STAGES.length - 1, sp.stage)]}`);
    return out;
  },
};
const clock = (h) => String(Math.floor(h || 0)).padStart(2, '0') + ':' + String(Math.floor(((h || 0) % 1) * 60)).padStart(2, '0');
function ago(ms) { const m = Math.round(ms / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); if (h < 24) return h + ' h ago'; return Math.round(h / 24) + ' d ago'; }

export function makeSaver(game, { weapons, pickups, sky, player, health, ui, dimension, getState }) {
  const out = { mode: 'story', every: 12, t: 0, last: 0, enabled: false };
  let lastFoot = null;

  out.snapshot = () => {
    const seat = player.seated, p = seat ? seat.p : player.pos, foot = seat ? (lastFoot || p) : { x: p.x, y: p.y - player.eye, z: p.z };
    if (!seat) lastFoot = foot;
    const items = pickups.items.filter((i) => !i.dropped);
    return {
      v: 1, wv: 2, t: Date.now(), mode: out.mode,
      pos: { x: foot.x, y: foot.y, z: foot.z }, yaw: player.yaw, dim: dimension.dim || 0, hp: health.hp,
      hours: sky.hours, weather: sky.weatherTarget, paused: !!sky.paused,
      w: weapons.snapshot(),
      p: { taken: items.reduce((a, it, i) => { if (it.taken) a.push(i); return a; }, []), drops: pickups.items.filter((i) => i.dropped && !i.taken).map((i) => ({ k: i.kind, x: +i.x.toFixed(2), y: +i.y.toFixed(2), z: +i.z.toFixed(2), d: i.dim || 0 })) },
      sum: { place: ui && ui.lastPlace ? ui.lastPlace : '', hours: sky.hours, kills: weapons.S.kills },
    };
  };
  out.save = () => { if (!out.enabled || game.dead || game.cine) return false; return Saves.write(out.mode, out.snapshot()); };
  /** put a saved game back. Called right after the mode has started (so the story's own set-up has run) */
  out.apply = (d) => {
    if (!d || d.v !== 1) return false;
    try {
      if (d.w) weapons.restore(d.w);
      if (d.p) {
        const items = pickups.items.filter((i) => !i.dropped);
        for (const i of d.p.taken || []) { const it = items[i]; if (it && !it.taken) { it.taken = true; it.g.visible = false; } }
        for (const o of d.p.drops || []) pickups.add(o.k, o.x, o.y, o.z, { dim: o.d || 0, lock: false, dropped: true });
      }
      if (typeof d.hp === 'number') health.hp = Math.max(25, Math.min(health.max, d.hp));
      if (typeof d.hours === 'number') sky.setHours(d.hours);
      if (typeof d.weather === 'number') { sky.setWeather(d.weather); sky.wxT = 80; }
      if (d.paused) sky.paused = true;
      // saves from before the island grew hold a position on the old coastline: wake at the camp instead of in the sea
      const old = d.wv !== 2 && !(d.dim || 0), sp = game.world && game.world.pois.spawn;
      if (d.pos) { if (old && sp) game.tele(sp.x, sp.z, 0, 0); else game.tele(d.pos.x, d.pos.z, d.dim || 0, 0); player.yaw = d.yaw || 0; player.pitch = 0; }
      health.inv = 2;
      return true;
    } catch (e) { console.warn('save apply', e); return false; }
  };
  out.tick = (dt) => { if (!out.enabled || getState() !== 'playing') return; out.t += dt; if (out.t >= out.every) { out.t = 0; out.save(); } };
  return out;
}
