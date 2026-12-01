// Keyboard and pointer input for Moonpetal Grove. Held keys steer the gardener;
// one-shot presses (act, end night, pause, restart, seed select/buy) are queued as
// bit flags and taken once by the loop, so a press between two frames is never lost
// and never counted twice. Pointer clicks are reported as logical-field positions
// (the canvas is a fixed 1280x720 field scaled to the window) with the button area
// they landed in, so the loop can act on the exact bed, seed slot or button clicked.

import { FIELD } from './config.js';

export const ACTION_ACT = 1;
export const ACTION_END_NIGHT = 2;
export const ACTION_PAUSE = 4;
export const ACTION_RESTART = 8;
export const ACTION_CONFIRM = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const ACT = new Set(['Space', 'KeyE']);
const END_NIGHT = new Set(['KeyN']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const CONFIRM = new Set(['Enter']);
const SEEDS = new Map([
  ['Digit1', 0], ['Digit2', 1], ['Digit3', 2], ['Digit4', 3],
  ['Numpad1', 0], ['Numpad2', 1], ['Numpad3', 2], ['Numpad4', 3],
]);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let seedSelect = -1;
  let seedBuy = -1;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (ACT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_ACT;
    } else if (END_NIGHT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_NIGHT;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (SEEDS.has(event.code)) {
      if (!event.repeat) {
        if (event.shiftKey) seedBuy = SEEDS.get(event.code);
        else seedSelect = SEEDS.get(event.code);
      }
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * FIELD.width;
    const y = ((event.clientY - rect.top) / rect.height) * FIELD.height;
    click = { x, y };
    event.preventDefault();
  });

  return {
    /** Keyboard steering direction, each component -1, 0 or 1. */
    move() {
      return {
        x: (right ? 1 : 0) - (left ? 1 : 0),
        y: (down ? 1 : 0) - (up ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Seed slot chosen with 1-4 since the last call, or -1. */
    takeSeedSelect() {
      const taken = seedSelect;
      seedSelect = -1;
      return taken;
    },
    /** Seed slot to buy with Shift+1-4 since the last call, or -1. */
    takeSeedBuy() {
      const taken = seedBuy;
      seedBuy = -1;
      return taken;
    },
    /** Pointer click since the last call, in logical field coordinates, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
