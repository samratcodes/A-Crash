// Player settings that live outside a single run: they are shown on the title screen (Settings) and in the pause menu, and are remembered between visits.
// Only values the player changed are stored, so a setting that was never touched keeps the engine default.

const KEY = 'verdant.settings.v1';
let cache = null;
const read = () => { if (cache) return cache; try { cache = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { cache = {}; } return cache; };

export const Settings = {
  get(k, d) { const v = read()[k]; return v === undefined ? d : v; },
  has(k) { return read()[k] !== undefined; },
  set(k, v) { read()[k] = v; try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { /* storage unavailable */ } },
  /** one-off migration of the older single-key settings */
  migrate() {
    try {
      const d = parseFloat(localStorage.getItem('verdant.dist')); if (d >= 350 && d <= 1800 && !Settings.has('dist')) Settings.set('dist', d);
      const h = localStorage.getItem('verdant.hud'); if (h && !Settings.has('hud')) Settings.set('hud', h === 'min' ? 0 : 1);
    } catch (e) { /* ignore */ }
  },
};

/** the rows of the title-screen settings panel (the pause menu has its own markup with the same ids pattern) */
export const ROWS = [
  { k: 'vol', label: 'Volume', min: 0, max: 1, step: 0.02, def: 0.55, fmt: (v) => Math.round(v * 100) + '%' },
  { k: 'mood', label: 'Mode', seg: [['Peaceful', 0], ['Medium', 1], ['Horror', 2]], def: 1 },
  { k: 'music', label: 'Music', seg: [['Off', 0], ['On', 1]], def: 1 },
  { k: 'ambient', label: 'Nature sounds', seg: [['Off', 0], ['On', 1]], def: 0 },
  { k: 'sens', label: 'Mouse sensitivity', min: 0.3, max: 2.5, step: 0.05, def: 1, fmt: (v) => v.toFixed(2) },
  { k: 'fov', label: 'Field of view', min: 55, max: 100, step: 1, def: 72, fmt: (v) => Math.round(v) + '°' },
  { k: 'dist', label: 'Render distance', min: 350, max: 1800, step: 50, def: 1800, fmt: (v) => (v >= 1800 ? 'Max' : v + ' m') },
  { k: 'scale', label: 'Render scale', min: 0.5, max: 2, step: 0.05, def: 1, fmt: (v) => v.toFixed(2) + '×' },
  { k: 'grass', label: 'Grass density', min: 0, max: 1, step: 0.05, def: 1, fmt: (v) => Math.round(v * 100) + '%' },
  { k: 'shadow', label: 'Shadows', seg: [['Off', 0], ['On', 1]], def: 1 },
  { k: 'hud', label: 'HUD', seg: [['Minimal', 0], ['Full', 1]], def: 1 },
  { k: 'horror', label: 'Horror events', seg: [['Off', 0], ['Mild', 0.5], ['Full', 1]], def: 0 },
];
