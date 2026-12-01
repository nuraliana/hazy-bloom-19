// The game's rules and state, with no drawing and no browser in it: the beds, the
// crops growing in them, soil moisture that carries between nights, the watering can,
// the moon-phase season, coins, seeds and harvests. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.

import {
  BEDS, CAN_CAPACITY, CROPS, FIELD, GARDENER, NIGHTS_PER_SEASON, NIGHT_SECONDS,
  PHASES, START_COINS,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_NIGHT = 8;
export const EVENT_SEASON = 16;
export const EVENT_DENIED = 32;

export const PLOT_COUNT = BEDS.cols * BEDS.rows;

function plotXY(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.x + col * (BEDS.w + BEDS.gapX),
    y: BEDS.y + row * (BEDS.h + BEDS.gapY),
    cx: BEDS.x + col * (BEDS.w + BEDS.gapX) + BEDS.w / 2,
    cy: BEDS.y + row * (BEDS.h + BEDS.gapY) + BEDS.h / 2,
  };
}

/** Visible growth stage 0..4: 0 sprout, 1 stem, 2 buds, 3 bloom, 4 ripe and glowing. */
export function stageOf(plot) {
  if (plot.crop < 0) return -1;
  const crop = CROPS[plot.crop];
  if (plot.growth >= crop.days) return 4;
  return Math.min(3, Math.floor((plot.growth / crop.days) * 4));
}

export function isRipe(plot) {
  return plot.crop >= 0 && plot.growth >= CROPS[plot.crop].days;
}

/** Harvest value tonight: the Full Moon (night 5) doubles every harvest. */
export function harvestValue(cropIndex, night) {
  const value = CROPS[cropIndex].value;
  return night === 5 ? value * 2 : value;
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < PLOT_COUNT; index += 1) {
    plots.push({ crop: -1, growth: 0, water: 0 });
  }
  const fireflies = [];
  for (let index = 0; index < 26; index += 1) {
    fireflies.push({
      x: random() * FIELD.width,
      y: 60 + random() * 560,
      phase: random() * Math.PI * 2,
      speed: 0.25 + random() * 0.5,
      size: 1.5 + random() * 2,
    });
  }
  const particles = [];
  for (let index = 0; index < 48; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, ttl: 0, max: 1, kind: 0, size: 2 });
  }

  const state = {
    plots, fireflies, particles,
    day: 1, coins: START_COINS, earned: 0,
    seeds: CROPS.map((c) => c.seed),
    harvest: CROPS.map(() => 0),
    harvestedTotal: 0,
    can: CAN_CAPACITY,
    timeLeft: NIGHT_SECONDS,
    gardener: { x: FIELD.width / 2, y: 620, tx: FIELD.width / 2, ty: 620, watering: 0, facing: 1 },
    selected: 0,
    time: 0,
    over: false,
    message: 'Plant a seed, water it, harvest under the moon.',
    rank: '',
  };

  function reset() {
    for (const plot of plots) {
      plot.crop = -1;
      plot.growth = 0;
      plot.water = 0;
    }
    for (const p of particles) p.active = false;
    state.day = 1;
    state.coins = START_COINS;
    state.earned = 0;
    state.seeds = CROPS.map((c) => c.seed);
    state.harvest = CROPS.map(() => 0);
    state.harvestedTotal = 0;
    state.can = CAN_CAPACITY;
    state.timeLeft = NIGHT_SECONDS;
    state.gardener.x = FIELD.width / 2;
    state.gardener.y = 620;
    state.gardener.tx = FIELD.width / 2;
    state.gardener.ty = 620;
    state.gardener.watering = 0;
    state.selected = 0;
    state.time = 0;
    state.over = false;
    state.rank = '';
    state.message = 'Plant a seed, water it, harvest under the moon.';
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  function burst(x, y, kind, count, spread, up) {
    for (let n = 0; n < count; n += 1) {
      const p = freeParticle();
      if (p === null) return;
      p.active = true;
      p.x = x + (random() - 0.5) * 24;
      p.y = y + (random() - 0.5) * 10;
      p.vx = (random() - 0.5) * spread;
      p.vy = -up * (0.4 + random() * 0.8);
      p.ttl = 0.55 + random() * 0.35;
      p.max = p.ttl;
      p.kind = kind;
      p.size = 2 + random() * 2.5;
    }
  }

  /** The plot whose bed contains logical point (x, y), or -1. */
  function plotAt(x, y) {
    for (let index = 0; index < PLOT_COUNT; index += 1) {
      const b = plotXY(index);
      if (x >= b.x && x <= b.x + BEDS.w && y >= b.y && y <= b.y + BEDS.h) return index;
    }
    return -1;
  }

  /** The plot nearest the gardener, for the keyboard action key. */
  function nearestPlot() {
    const g = state.gardener;
    let best = -1;
    let bestD = Infinity;
    for (let index = 0; index < PLOT_COUNT; index += 1) {
      const b = plotXY(index);
      const dx = b.cx - g.x;
      const dy = b.cy - g.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = index;
      }
    }
    return best;
  }

  function plant(index) {
    const plot = plots[index];
    if (state.over || plot.crop >= 0) return EVENT_DENIED;
    const crop = state.selected;
    if (state.seeds[crop] <= 0) {
      state.message = `No ${CROPS[crop].name} seeds left — buy more with coins.`;
      return EVENT_DENIED;
    }
    state.seeds[crop] -= 1;
    plot.crop = crop;
    plot.growth = 0;
    plot.water = Math.max(plot.water, 0.15);
    const b = plotXY(index);
    burst(b.cx, b.cy + 20, 1, 8, 40, 60);
    state.message = `${CROPS[crop].name} planted — water it tonight to grow.`;
    return EVENT_PLANT;
  }

  function water(index) {
    const plot = plots[index];
    if (state.over || plot.crop < 0) return EVENT_DENIED;
    if (state.can <= 0) {
      state.message = 'The can is empty — it refills at dawn.';
      return EVENT_DENIED;
    }
    if (plot.water >= 0.99) {
      state.message = 'That soil is already soaked.';
      return EVENT_DENIED;
    }
    state.can -= 1;
    plot.water = 1;
    const b = plotXY(index);
    const g = state.gardener;
    g.tx = b.cx;
    g.ty = b.y + BEDS.h + 14;
    g.watering = 0.7;
    burst(b.cx, b.cy - 10, 0, 14, 90, 120);
    state.message = `${CROPS[plot.crop].name} watered — moist soil grows all night.`;
    return EVENT_WATER;
  }

  function harvest(index) {
    const plot = plots[index];
    if (state.over || !isRipe(plot)) return EVENT_DENIED;
    const crop = plot.crop;
    const value = harvestValue(crop, state.day);
    state.coins += value;
    state.earned += value;
    state.harvest[crop] += 1;
    state.harvestedTotal += 1;
    const b = plotXY(index);
    burst(b.cx, b.cy - 10, 2, 16, 110, 140);
    plot.crop = -1;
    plot.growth = 0;
    plot.water = Math.max(0, plot.water - 0.2);
    state.message = state.day === 5
      ? `Full Moon harvest! ${CROPS[crop].name} sold for ${value} coins (doubled).`
      : `${CROPS[crop].name} harvested for ${value} coins.`;
    return EVENT_HARVEST;
  }

  /** Do the right thing for a plot: harvest if ripe, water if thirsty, plant if empty. */
  function actOn(index) {
    const plot = plots[index];
    if (plot.crop >= 0 && isRipe(plot)) return harvest(index);
    if (plot.crop >= 0) return water(index);
    return plant(index);
  }

  function buySeed(crop) {
    if (state.over) return EVENT_DENIED;
    const cost = CROPS[crop].cost;
    if (state.coins < cost) {
      state.message = `A ${CROPS[crop].name} seed costs ${cost} coins — harvest something first.`;
      return EVENT_DENIED;
    }
    state.coins -= cost;
    state.seeds[crop] += 1;
    state.message = `Bought 1 ${CROPS[crop].name} seed for ${cost} coins.`;
    return EVENT_PLANT;
  }

  function phase() {
    return PHASES[state.day - 1];
  }

  /** Close the night: crops grow from the moisture they hold, soil dries a little. */
  function endNight() {
    if (state.over) return EVENT_DENIED;
    const ph = phase();
    for (const plot of plots) {
      if (plot.crop < 0) continue;
      let gain = plot.water >= 0.6 ? 1.0 : plot.water >= 0.3 ? 0.6 : 0.25;
      if (ph.fav === plot.crop) gain *= 1.5;
      if (state.day === 5) gain *= 2;
      plot.growth = Math.min(CROPS[plot.crop].days, plot.growth + gain);
      plot.water = Math.max(0, plot.water - 0.55);
    }
    state.can = CAN_CAPACITY;
    if (state.day >= NIGHTS_PER_SEASON) {
      state.over = true;
      state.rank = state.earned >= 150 ? 'MOON GARDENER' : state.earned >= 90 ? 'GROVE KEEPER' : state.earned >= 40 ? 'SPROUT FRIEND' : 'NIGHT SEEDLING';
      state.message = `Season done — ${state.earned} coins earned. Rank: ${state.rank}.`;
      return EVENT_SEASON;
    }
    state.day += 1;
    state.timeLeft = NIGHT_SECONDS;
    state.message = `Night ${state.day} — ${PHASES[state.day - 1].name}. ${PHASES[state.day - 1].fav >= 0 ? `${CROPS[PHASES[state.day - 1].fav].name} grows faster tonight.` : 'FULL MOON: everything grows double, harvests pay double!'}`;
    return EVENT_NIGHT;
  }

  /**
   * One fixed step. `move` is the keyboard direction {x, y} (-1..1 each); the night
   * clock only runs while the game is being played, never on overlays or staged shots.
   */
  function step(dt, move, playing) {
    state.time += dt;
    const g = state.gardener;
    if (move.x !== 0 || move.y !== 0) {
      g.tx = g.x + move.x * GARDENER.speed * dt * 4;
      g.ty = g.y + move.y * GARDENER.speed * dt * 4;
    }
    const dx = g.tx - g.x;
    const dy = g.ty - g.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      const hop = Math.min(dist, GARDENER.speed * dt);
      g.x += (dx / dist) * hop;
      g.y += (dy / dist) * hop;
      if (Math.abs(dx) > 4) g.facing = dx > 0 ? 1 : -1;
    }
    g.x = Math.min(BEDS.x + BEDS.cols * (BEDS.w + BEDS.gapX), Math.max(BEDS.x - 10, g.x));
    g.y = Math.min(700, Math.max(70, g.y));
    if (g.watering > 0) g.watering = Math.max(0, g.watering - dt);

    for (const p of particles) {
      if (!p.active) continue;
      p.ttl -= dt;
      if (p.ttl <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 0 ? 260 : -30) * dt;
    }

    if (!playing || state.over) return 0;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      return endNight();
    }
    return 0;
  }

  reset();
  return {
    state, reset, step, plotAt, nearestPlot, plotXY, plant, water, harvest, actOn,
    buySeed, endNight, phase, stageOf, isRipe,
  };
}
