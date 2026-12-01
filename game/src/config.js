// Moonpetal Grove — every tuning number, crop, colour and layout value in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One night (day) lasts this long in real seconds before it ends on its own. */
export const NIGHT_SECONDS = 75;

/** Beds: 6 columns by 3 rows. */
export const BEDS = { cols: 6, rows: 3, x: 214, y: 84, w: 138, h: 142, gapX: 8, gapY: 10 };

/** Watering-can capacity: waterings per night before the can runs dry (refilled at dawn). */
export const CAN_CAPACITY = 12;

/** A season is one moon cycle: 7 nights. After night 7 the season report appears. */
export const NIGHTS_PER_SEASON = 7;

/** Coins the gardener starts with. */
export const START_COINS = 20;

/** Free Moonpetal seed gifted at each dawn, a little moonlight kindness. */
export const DAWN_GIFT = 0;

/** Moon phases across the season, with the crop each night favours. */
export const PHASES = [
  { name: 'New Moon', fav: 0, lit: 0.05 },
  { name: 'Crescent', fav: 1, lit: 0.3 },
  { name: 'First Quarter', fav: 2, lit: 0.5 },
  { name: 'Gibbous', fav: 3, lit: 0.75 },
  { name: 'Full Moon', fav: -1, lit: 1.0 },
  { name: 'Gibbous', fav: 1, lit: 0.75 },
  { name: 'Last Quarter', fav: 2, lit: 0.5 },
];

/**
 * The four moonpetal crops. days = watered nights to ripen; value = coins on harvest;
 * cost = coins per seed. Short payoffs vs long payoffs is the core choice: Moonpetal
 * turns over fast for little, Dusk Orchid takes most of the season but pays best —
 * and the Full Moon (night 5) doubles every harvest, so timing matters.
 */
export const CROPS = [
  { name: 'Moonpetal', short: 'MOON', days: 2, value: 6, cost: 2, petal: '#c9b8ff', core: '#fff7d6', leaf: '#7ddba3', glow: '#b79cff', seed: 6 },
  { name: 'Starbloom', short: 'STAR', days: 3, value: 14, cost: 5, petal: '#8fd8ff', core: '#fff3a0', leaf: '#6fd3a7', glow: '#7cc8ff', seed: 4 },
  { name: 'Glowberry', short: 'GLOW', days: 4, value: 26, cost: 9, petal: '#ff9ad5', core: '#ffe9f6', leaf: '#8fd07a', glow: '#ff7fd0', seed: 3 },
  { name: 'Dusk Orchid', short: 'DUSK', days: 5, value: 45, cost: 15, petal: '#ffb347', core: '#fff1c4', leaf: '#9dbb6a', glow: '#ffa14d', seed: 2 },
];

export const GARDENER = { speed: 420, radius: 16 };

export const PALETTE = {
  skyTop: '#0b1030',
  skyMid: '#1a2350',
  skyLow: '#2c2a5e',
  hill: '#141a38',
  hillFar: '#1b2148',
  panel: '#141a38',
  panelEdge: '#3a4480',
  panelSoft: '#1d2547',
  soil: '#3a2a4d',
  soilDry: '#4a3550',
  soilWet: '#2c1f3d',
  soilEdge: '#6b4a86',
  text: '#f4f1ff',
  muted: '#aab3e0',
  gold: '#ffd76a',
  moon: '#fff6c9',
  water: '#6fd8ff',
  good: '#8dffb0',
  warn: '#ff9d7a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best season total is kept between visits (this browser only). */
export const BEST_KEY = 'moonpetal-grove.best';
