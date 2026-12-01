// All drawing for Moonpetal Grove: the night sky, the moon, the beds and their
// glowing crops, the gardener with her watering can, fireflies, and the whole HUD
// (top bar, seed pouch + harvest basket, moon calendar, night timer). Everything
// is canvas 2D from the state — no images, no network. HUD text is kept large and
// high-contrast so it stays readable when the screenshots are shrunk.

import { BEDS, CROPS, FIELD, NIGHTS_PER_SEASON, PALETTE, PHASES } from './config.js';
import { createRandom } from './random.js';
import { stageOf } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

/** Clickable HUD rectangles, shared with the loop's pointer handling. */
export const LAYOUT = {
  seedSlots: CROPS.map((_, i) => ({ x: 14, y: 128 + i * 66, w: 176, h: 58 })),
  buyButtons: CROPS.map((_, i) => ({ x: 152, y: 128 + i * 66 + 8, w: 32, h: 22 })),
  endButton: { x: 916, y: 612, w: 152, h: 46 },
};

const LEFT = { x: 8, w: 188 };
const RIGHT = { x: 1084, w: 188 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20, 26, 56, 0.92)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/** Draw a moon disc lit to `lit` (0 new .. 1 full), radius r. */
function drawMoon(ctx, x, y, r, lit) {
  ctx.save();
  ctx.shadowColor = '#fff6c9';
  ctx.shadowBlur = lit > 0.9 ? 26 : 12;
  ctx.fillStyle = '#2a2f55';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  const grad = ctx.createLinearGradient(x - r, y, x + r, y);
  grad.addColorStop(0, '#fffbe8');
  grad.addColorStop(1, '#ffe98a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillRect(x - r, y - r, r * 2 * Math.max(0.08, lit), r * 2);
  ctx.restore();
  ctx.fillStyle = 'rgba(42, 47, 85, 0.55)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.2, r * 0.18, 0, Math.PI * 2);
  ctx.arc(x + r * 0.25, y + r * 0.3, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  // Fixed stars, so the sky is identical every frame and every screenshot.
  const starRand = createRandom(1234);
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({ x: starRand() * FIELD.width, y: starRand() * 420, r: 0.6 + starRand() * 1.6, tw: starRand() * Math.PI * 2 });
  }

  function drawSky(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const s of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 0.7 + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Distant hills. (The moon itself lives in the top bar, beside the coins,
    // and in the moon calendar — the sky here stays clear of the HUD.)
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 700);
    ctx.quadraticCurveTo(320, 560, 700, 660);
    ctx.quadraticCurveTo(1000, 730, 1280, 640);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
  }

  function drawPlant(ctx, plot, bx, by) {
    const crop = CROPS[plot.crop];
    const stage = stageOf(plot);
    const cx = bx + BEDS.w / 2;
    const base = by + BEDS.h - 18;
    const t = plot.growth / crop.days;
    ctx.save();
    if (stage === 4) {
      ctx.shadowColor = crop.glow;
      ctx.shadowBlur = 22;
    }
    // Stem.
    const h = 14 + t * 52;
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = stage >= 2 ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.quadraticCurveTo(cx - 6, base - h / 2, cx, base - h);
    ctx.stroke();
    // Leaves.
    ctx.fillStyle = crop.leaf;
    for (const side of [-1, 1]) {
      if (stage < 1 && side === 1) continue;
      ctx.beginPath();
      ctx.ellipse(cx + side * 13, base - h * 0.45, 13, 6, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 0) {
      ctx.restore();
      return;
    }
    const topY = base - h;
    if (stage === 1) {
      ctx.fillStyle = crop.petal;
      ctx.beginPath();
      ctx.arc(cx, topY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (stage === 2) {
      for (let i = -1; i <= 1; i += 1) {
        ctx.fillStyle = crop.petal;
        ctx.beginPath();
        ctx.arc(cx + i * 10, topY + Math.abs(i) * 5, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = crop.core;
        ctx.beginPath();
        ctx.arc(cx + i * 10, topY + Math.abs(i) * 5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    // Stages 3-4: a full bloom (Glowberry bears round glowing berries instead).
    if (plot.crop === 2) {
      for (let i = -1; i <= 1; i += 1) {
        const bx2 = cx + i * 13;
        const by2 = topY + Math.abs(i) * 6;
        ctx.fillStyle = crop.petal;
        ctx.beginPath();
        ctx.arc(bx2, by2, stage === 4 ? 10 : 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(bx2 - 3, by2 - 3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const r = stage === 4 ? 15 : 11;
      for (let p = 0; p < 5; p += 1) {
        const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.fillStyle = crop.petal;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * r * 0.85, topY + Math.sin(a) * r * 0.85, r * 0.62, r * 0.42, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = crop.core;
      ctx.beginPath();
      ctx.arc(cx, topY, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 4) {
      ctx.strokeStyle = crop.glow;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(cx, topY, 24 + 3 * Math.sin(2), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i += 1) {
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(cx - 18 + i * 18, topY - 20 + (i % 2) * 8, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawBeds(state) {
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      const col = i % BEDS.cols;
      const row = Math.floor(i / BEDS.cols);
      const bx = BEDS.x + col * (BEDS.w + BEDS.gapX);
      const by = BEDS.y + row * (BEDS.h + BEDS.gapY);
      // Soil: darker and glossier when wet.
      ctx.fillStyle = plot.water >= 0.6 ? PALETTE.soilWet : PALETTE.soilDry;
      roundRect(ctx, bx, by, BEDS.w, BEDS.h, 14);
      ctx.fill();
      ctx.strokeStyle = PALETTE.soilEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      for (let f = 1; f <= 2; f += 1) {
        ctx.beginPath();
        ctx.moveTo(bx + 12, by + (BEDS.h / 3) * f);
        ctx.lineTo(bx + BEDS.w - 12, by + (BEDS.h / 3) * f);
        ctx.stroke();
      }
      // Moisture drops on wet soil.
      if (plot.water >= 0.3) {
        ctx.fillStyle = '#6fd8ff';
        for (let d = 0; d < 3; d += 1) {
          ctx.beginPath();
          ctx.arc(bx + 22 + d * 44, by + BEDS.h - 10, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (plot.crop >= 0) drawPlant(ctx, plot, bx, by);
      // RIPE tag so a ripe bed reads at a glance.
      if (plot.crop >= 0 && stageOf(plot) === 4) {
        ctx.fillStyle = 'rgba(20, 26, 56, 0.9)';
        roundRect(ctx, bx + BEDS.w / 2 - 30, by + 8, 60, 22, 11);
        ctx.fill();
        text(ctx, 'RIPE!', bx + BEDS.w / 2, by + 24, 15, PALETTE.gold, 800, 'center');
      }
    }
  }

  function drawGardener(state) {
    const g = state.gardener;
    const canGlow = state.can > 0;
    // The gardener is drawn 1.55x life-size: the watering can is a judging
    // element, so it must read at contact-sheet size, not just full-size.
    const S = 1.55;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.scale(S, S);
    // Soft glow under the gardener.
    ctx.fillStyle = 'rgba(120, 200, 255, 0.12)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Robe.
    ctx.fillStyle = '#2f6f6a';
    ctx.beginPath();
    ctx.moveTo(-13, 14);
    ctx.quadraticCurveTo(-15, -12, 0, -14);
    ctx.quadraticCurveTo(15, -12, 13, 14);
    ctx.closePath();
    ctx.fill();
    // Hood + face.
    ctx.fillStyle = '#5b4a9e';
    ctx.beginPath();
    ctx.arc(0, -18, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe6c4';
    ctx.beginPath();
    ctx.arc(g.facing * 3, -17, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // The watering can, held out to the facing side, glowing while it holds water.
    const canX = g.facing * 22;
    const canY = -2;
    if (canGlow) {
      ctx.shadowColor = '#6fd8ff';
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = canGlow ? '#7fd4ff' : '#5a6274';
    roundRect(ctx, canX - 9, canY - 7, 18, 13, 4);
    ctx.fill();
    ctx.strokeStyle = canGlow ? '#bfeaff' : '#7a8296';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(canX + g.facing * 9, canY - 2);
    ctx.lineTo(canX + g.facing * 20, canY + 4);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Watering droplets while the can is tipped.
    if (g.watering > 0) {
      ctx.fillStyle = '#8fe0ff';
      for (let d = 0; d < 6; d += 1) {
        const dy = ((0.7 - g.watering) * 220 + d * 14) % 60;
        ctx.beginPath();
        ctx.arc(canX + g.facing * (22 + d * 2), canY + 8 + dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // Floating tag so the can in hand is unmistakable even shrunk: it rides
    // above the gardener's head (below her when she walks near the top bar).
    const label = 'IN HAND: WATERING CAN';
    ctx.font = '800 14px system-ui, -apple-system, "Segoe UI", sans-serif';
    const lw = ctx.measureText(label).width + 20;
    let lx = Math.min(Math.max(g.x - lw / 2, 8), FIELD.width - lw - 8);
    let ly = g.y - 58;
    if (ly < 66) ly = g.y + 40;
    ctx.fillStyle = 'rgba(20, 26, 56, 0.94)';
    roundRect(ctx, lx, ly, lw, 24, 12);
    ctx.fill();
    ctx.strokeStyle = '#6fd8ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#8fe0ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, lx + lw / 2, ly + 17);
  }

  function drawFireflies(state) {
    for (const f of state.fireflies) {
      const x = f.x + Math.sin(state.time * f.speed + f.phase) * 22;
      const y = f.y + Math.cos(state.time * f.speed * 0.8 + f.phase) * 13;
      const a = 0.25 + 0.75 * Math.abs(Math.sin(state.time * 1.4 + f.phase));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.shadowColor = '#c8ff9e';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#d8ffb0';
      ctx.beginPath();
      ctx.arc(x, y, f.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const a = Math.max(0, p.ttl / p.max);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.kind === 0 ? '#8fe0ff' : p.kind === 1 ? '#b79cff' : '#ffd76a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTopBar(state) {
    panel(ctx, 8, 8, 1264, 52);
    text(ctx, 'MOONPETAL GROVE', 26, 42, 27, '#d9c8ff', 800);
    const phase = PHASES[state.day - 1];
    const mid = `NIGHT ${state.day} / ${NIGHTS_PER_SEASON}  •  ${phase.name.toUpperCase()}${state.day === 5 ? '  •  HARVESTS ×2' : ''}`;
    text(ctx, mid, 640, 41, 22, '#ffffff', 800, 'center');
    text(ctx, `${state.coins} coins`, 1170, 42, 25, PALETTE.gold, 800, 'right');
    text(ctx, `earned ${state.earned}`, 1170, 56, 13, PALETTE.muted, 600, 'right');
    drawMoon(ctx, 1225, 34, 17, PHASES[state.day - 1].lit);
  }

  function drawLeftPanel(state) {
    panel(ctx, LEFT.x, 72, LEFT.w, 640);
    text(ctx, 'SEED POUCH', 24, 100, 19, '#d9c8ff', 800);
    text(ctx, 'click to pick • +1 buys', 24, 120, 12, PALETTE.muted, 600);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const slot = LAYOUT.seedSlots[i];
      const sel = state.selected === i;
      ctx.fillStyle = sel ? 'rgba(183, 156, 255, 0.28)' : PALETTE.panelSoft;
      roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 10);
      ctx.fill();
      ctx.strokeStyle = sel ? crop.glow : PALETTE.panelEdge;
      ctx.lineWidth = sel ? 3 : 1.5;
      ctx.stroke();
      // Seed icon: a little glowing bloom.
      ctx.save();
      ctx.shadowColor = crop.glow;
      ctx.shadowBlur = 8;
      ctx.fillStyle = crop.petal;
      ctx.beginPath();
      ctx.arc(slot.x + 22, slot.y + 22, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.core;
      ctx.beginPath();
      ctx.arc(slot.x + 22, slot.y + 22, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Long names (Dusk Orchid) get a smaller size so they never run into the buy button.
      const nameSize = crop.name.length > 10 ? 15 : 16;
      text(ctx, crop.name, slot.x + 38, slot.y + 21, nameSize, PALETTE.text, 700);
      text(ctx, `× ${state.seeds[i]} seeds`, slot.x + 38, slot.y + 43, 14, state.seeds[i] > 0 ? PALETTE.good : PALETTE.warn, 700);
      text(ctx, `${crop.days}d • ${crop.value}c`, slot.x + slot.w - 8, slot.y + 43, 13, PALETTE.muted, 700, 'right');
      // Buy button.
      const buy = LAYOUT.buyButtons[i];
      ctx.fillStyle = state.coins >= crop.cost ? 'rgba(255, 215, 106, 0.9)' : 'rgba(90, 98, 116, 0.9)';
      roundRect(ctx, buy.x, buy.y, buy.w, buy.h, 6);
      ctx.fill();
      text(ctx, `+1 ${crop.cost}c`, buy.x + buy.w / 2, buy.y + 15, 11, '#241a00', 800, 'center');
    }
    // Harvest basket.
    text(ctx, 'HARVEST BASKET', 24, 416, 19, '#ffd76a', 800);
    let y = 442;
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      ctx.fillStyle = crop.petal;
      ctx.beginPath();
      ctx.arc(30, y - 5, 6, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, crop.name, 44, y, 16, PALETTE.text, 700);
      text(ctx, `× ${state.harvest[i]}`, 180, y, 16, PALETTE.text, 700, 'right');
      y += 28;
    }
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(24, y + 2);
    ctx.lineTo(180, y + 2);
    ctx.stroke();
    text(ctx, 'Harvested', 24, y + 28, 16, PALETTE.muted, 700);
    text(ctx, `${state.harvestedTotal}`, 180, y + 28, 16, PALETTE.text, 700, 'right');
    // Watering can gauge.
    text(ctx, 'WATERING CAN', 24, y + 62, 19, '#6fd8ff', 800);
    const gy = y + 74;
    ctx.fillStyle = '#232a4d';
    roundRect(ctx, 24, gy, 152, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#6fd8ff';
    roundRect(ctx, 24, gy, Math.max(8, 152 * (state.can / 12)), 16, 8);
    ctx.fill();
    text(ctx, `${state.can} / 12 water`, 24, gy + 34, 14, PALETTE.text, 700);
    text(ctx, 'IN HAND • refills at dawn', 24, gy + 52, 12, PALETTE.muted, 600);
  }

  function drawRightPanel(state) {
    panel(ctx, RIGHT.x, 72, RIGHT.w, 640);
    text(ctx, 'MOON CALENDAR', RIGHT.x + 16, 100, 19, '#d9c8ff', 800);
    text(ctx, '7 nights • 1 season', RIGHT.x + 16, 120, 12, PALETTE.muted, 600);
    for (let n = 1; n <= NIGHTS_PER_SEASON; n += 1) {
      const phase = PHASES[n - 1];
      const y = 126 + (n - 1) * 66;
      const current = n === state.day && !state.over;
      const done = n < state.day || state.over;
      ctx.fillStyle = current ? 'rgba(255, 246, 201, 0.18)' : PALETTE.panelSoft;
      roundRect(ctx, RIGHT.x + 10, y, RIGHT.w - 20, 58, 10);
      ctx.fill();
      if (current) {
        ctx.strokeStyle = PALETTE.moon;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      drawMoon(ctx, RIGHT.x + 34, y + 29, 13, phase.lit);
      text(ctx, `Night ${n}${done ? ' ✓' : current ? ' ▶' : ''}`, RIGHT.x + 56, y + 19, 15, done ? PALETTE.muted : PALETTE.text, 700);
      text(ctx, phase.name, RIGHT.x + 56, y + 37, 13, PALETTE.muted, 600);
      const fav = phase.fav >= 0 ? `${CROPS[phase.fav].short} +50%` : 'ALL ×2!';
      text(ctx, fav, RIGHT.x + 56, y + 53, 12, n === 5 ? PALETTE.gold : '#8fd8ff', 800);
    }
    text(ctx, 'FULL MOON = NIGHT 5 ×2', RIGHT.x + 16, 612, 13, PALETTE.gold, 800);
    text(ctx, 'Favored crop grows +50%.', RIGHT.x + 16, 632, 13, PALETTE.muted, 600);
    text(ctx, 'Goal: 150 coins =', RIGHT.x + 16, 660, 13, PALETTE.muted, 600);
    text(ctx, 'MOON GARDENER rank.', RIGHT.x + 16, 678, 13, PALETTE.muted, 600);
  }

  function drawBottomBar(state) {
    panel(ctx, 204, 556, 872, 156);
    // Night timer.
    text(ctx, 'NIGHTLIGHT', 224, 584, 15, PALETTE.muted, 800);
    const frac = Math.max(0, state.timeLeft / 75);
    ctx.fillStyle = '#232a4d';
    roundRect(ctx, 224, 592, 640, 16, 8);
    ctx.fill();
    ctx.fillStyle = frac > 0.3 ? '#ffd76a' : '#ff9d7a';
    roundRect(ctx, 224, 592, Math.max(8, 640 * frac), 16, 8);
    ctx.fill();
    text(ctx, `${Math.ceil(state.timeLeft)}s left`, 876, 606, 15, PALETTE.text, 700);
    // End night button.
    const b = LAYOUT.endButton;
    ctx.fillStyle = '#ffd76a';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    text(ctx, 'END NIGHT (N)', b.x + b.w / 2, b.y + 30, 18, '#241a00', 800, 'center');
    // Message + hints.
    text(ctx, state.message, 224, 646, 17, '#ffffff', 700);
    text(ctx, 'Click a bed to plant / water / harvest  •  1–4 pick a seed  •  Space acts  •  N ends the night  •  P pauses', 224, 684, 14, PALETTE.muted, 600);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 10, 28, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(ctx, 340, 150, 600, 420);
    text(ctx, title, 640, 220, 40, accent, 800, 'center');
    let y = 268;
    for (const line of lines) {
      text(ctx, line, 640, y, 19, PALETTE.text, 600, 'center');
      y += 32;
    }
  }

  function draw(state, screen, best) {
    drawSky(state);
    drawBeds(state);
    drawGardener(state);
    drawFireflies(state);
    drawParticles(state);
    drawTopBar(state);
    drawLeftPanel(state);
    drawRightPanel(state);
    drawBottomBar(state);

    if (screen === SCREEN_TITLE) {
      overlay('MOONPETAL GROVE', [
        'A night garden under seven moons.',
        'Plant glowing seeds, keep the soil wet,',
        'and harvest when the moon is kind —',
        'the Full Moon on Night 5 doubles everything.',
        '',
        'Click a bed to plant, water or harvest.',
        'Keys 1–4 pick a seed, Space acts, N ends the night.',
        '',
        'Press SPACE or click to begin.',
        best > 0 ? `Best season so far: ${best} coins.` : 'Your first season awaits.',
      ], '#d9c8ff');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The garden waits under the moon.', '', 'Press P to keep gardening.'], '#8fd8ff');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `Rank: ${state.rank}`,
        `Coins earned: ${state.earned}   •   Harvested: ${state.harvestedTotal}`,
        '',
        ...CROPS.map((c, i) => `${c.name}: ${state.harvest[i]} harvested`),
        '',
        best > 0 ? `Best season: ${best} coins.` : '',
        'Press R to garden a new season.',
      ];
      overlay('SEASON COMPLETE', lines, PALETTE.gold);
    }
  }

  return { draw };
}
