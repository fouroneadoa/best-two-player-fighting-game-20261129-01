// Every tuning number and colour in one place. The arena is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.
// Title carries (vN): "EMBER CLASH — Đấu Trường Lửa & Sóng".
export const FIELD = { width: 1280, height: 720, groundY: 612 };
export const STEP = 1 / 60;
export const MAX_HP = 100;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const METER_MAX = 100;
export const SPECIAL_COST = 50;

export const FIGHTERS = {
  pyra: {
    id: 'pyra', name: 'PYRA', title: 'EMBER FOX — HỒ LY LỬA', color: '#ff7a2f',
    dark: '#c33d12', light: '#ffb347', accent: '#ffd23e',
    speed: 300, jumpV: 980, width: 64, height: 128,
    specialName: 'EMBER BOLT', specialColor: '#ff9a3d',
  },
  tempest: {
    id: 'tempest', name: 'TEMPEST', title: 'TIDE CRAB — CUA TRIỀU', color: '#2fb8a6',
    dark: '#0f6f66', light: '#6fe3d0', accent: '#a5f2e4',
    speed: 235, jumpV: 880, width: 92, height: 104,
    specialName: 'TIDE WAVE', specialColor: '#4fd8ff',
  },
};

export const PALETTE = {
  skyTop: '#1a1033', skyMid: '#3d1c4d', skyLow: '#7a2d2d',
  horizon: '#e07840', ground: '#241a20', groundTop: '#3a2a26',
  platform: '#4a3226', platformEdge: '#ff9a3d',
  panel: '#160f1e', panelEdge: '#ff7a2f', text: '#fff6e8', muted: '#c9b8a8',
  hpFull: '#7dff5e', hpMid: '#ffd23e', hpLow: '#ff4d3d',
  meter: '#4fd8ff', timer: '#fff6e8', spark: '#ffe066', ko: '#ff2e2e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'ember-clash.best';
