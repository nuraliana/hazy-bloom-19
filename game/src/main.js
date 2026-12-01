// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and season over.
//
// ?seed=N fixes the garden's fireflies. ?shot=cover|play|harvest|season|over (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DENIED, EVENT_NIGHT, EVENT_SEASON } from './world.js';
import {
  ACTION_ACT, ACTION_CONFIRM, ACTION_END_NIGHT, ACTION_PAUSE, ACTION_RESTART,
  createInput,
} from './input.js';
import { createRenderer, LAYOUT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best total then lasts this visit only.
  }
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Night 1, New Moon. Plant a seed, water it, harvest under the moon.');
  }

  function endSeason() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(`Season complete. ${world.state.earned} coins earned, rank ${world.state.rank}. Press R to garden again.`);
  }

  function handleClick(click) {
    if (screen !== SCREEN_PLAY) return;
    const { x, y } = click;
    // Seed pouch: pick a seed, or its buy button.
    for (let i = 0; i < LAYOUT.seedSlots.length; i += 1) {
      if (inRect(x, y, LAYOUT.buyButtons[i])) {
        world.buySeed(i);
        return;
      }
      if (inRect(x, y, LAYOUT.seedSlots[i])) {
        world.state.selected = i;
        world.state.message = `${['Moonpetal', 'Starbloom', 'Glowberry', 'Dusk Orchid'][i]} seed picked — click a bed to plant it.`;
        return;
      }
    }
    if (inRect(x, y, LAYOUT.endButton)) {
      if (world.endNight() & EVENT_SEASON) endSeason();
      return;
    }
    const plot = world.plotAt(x, y);
    if (plot >= 0) {
      const events = world.actOn(plot);
      if (events & EVENT_DENIED) announce(world.state.message);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const seedSelect = input.takeSeedSelect();
    const seedBuy = input.takeSeedBuy();
    const click = input.takeClick();
    if (seedSelect >= 0) world.state.selected = seedSelect;
    if (seedBuy >= 0) world.buySeed(seedBuy);
    if (click !== null) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else handleClick(click);
    }
    if ((actions & (ACTION_CONFIRM | ACTION_ACT)) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM | ACTION_ACT) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_END_NIGHT && screen === SCREEN_PLAY) {
      if (world.endNight() & EVENT_SEASON) endSeason();
      else announce(world.state.message);
    } else if (actions & ACTION_ACT && screen === SCREEN_PLAY) {
      world.actOn(world.nearestPlot());
    }
  }

  function step() {
    const events = world.step(STEP, input.move(), screen === SCREEN_PLAY);
    if (events & EVENT_SEASON) endSeason();
    else if (events & EVENT_NIGHT) announce(world.state.message);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      // The title and season screens still breathe: fireflies drift, the moon shines.
      while (accumulator >= STEP) {
        world.step(STEP, { x: 0, y: 0 }, false);
        accumulator -= STEP;
      }
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the night run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Moonpetal Grove. Press Space or click to begin your first night.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
