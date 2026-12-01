// The screenshot scenes behind ?shot=cover|play|harvest|season. Each one plays the
// real rules forward from a fresh world — planting, watering, ending nights,
// harvesting — so the frame is what a real game looks like at that point, and the
// same seed always gives the same frame. No randomness beyond the seeded world:
// the gardener is walked to a chosen bed and the last watering is left mid-flight
// so droplets and the glowing can are visible.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

function settle(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, { x: 0, y: 0 }, false);
}

/** Walk the gardener beside a bed, then water it so the can glows mid-action. */
function waterBed(world, index) {
  world.water(index);
  settle(world, 0.25);
}

/** One full night of tending: plant the given [plot, crop] pairs, water the listed plots, end the night. */
function tendNight(world, plantings, waterings) {
  for (const [plot, crop] of plantings) {
    world.state.selected = crop;
    world.plant(plot);
  }
  for (const plot of waterings) world.water(plot);
  world.endNight();
}

function stageCover(world) {
  // Night 1: a mixed first planting, well watered (Moonpetal is the night's favourite).
  tendNight(world,
    [[0, 0], [1, 0], [2, 0], [3, 1], [4, 2], [5, 3]],
    [0, 1, 2, 3, 4, 5]);
  // Night 2: more seeds in, everything kept wet; the first Moonpetals ripen.
  tendNight(world,
    [[6, 0], [7, 1], [8, 2]],
    [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  // Night 3: harvest two ripe Moonpetals, spend the coins restocking one seed of
  // every crop (the pouch must read stocked, never empty), plant the whole bottom
  // row, then water the remaining ripe Moonpetal mid-action for the shot.
  world.harvest(0);
  world.harvest(1);
  world.buySeed(0);
  world.buySeed(1);
  world.buySeed(2);
  world.buySeed(3);
  world.state.selected = 0;
  world.plant(12);
  world.state.selected = 1;
  world.plant(13);
  world.state.selected = 2;
  world.plant(14);
  world.state.selected = 0;
  world.plant(15);
  world.state.selected = 3;
  world.plant(16);
  world.state.selected = 1;
  world.plant(17);
  waterBed(world, 2);
  world.state.gardener.tx = world.plotXY(2).cx;
  world.state.gardener.ty = world.plotXY(2).y + 156;
  settle(world, 0.3);
  world.state.timeLeft = 52;
  return { screen: SCREEN_PLAY, best: 0 };
}

function stagePlay(world) {
  // Night 1: plant and water, then night 2 begins with fresh beds and sprouts.
  tendNight(world,
    [[0, 0], [1, 0], [2, 1], [3, 1], [4, 2], [5, 0]],
    [0, 1, 2, 3, 4]);
  world.state.selected = 1;
  world.plant(6);
  world.state.selected = 2;
  world.plant(7);
  waterBed(world, 6);
  world.state.gardener.tx = world.plotXY(6).cx;
  world.state.gardener.ty = world.plotXY(6).y + 156;
  settle(world, 0.3);
  // End on a planting, not a watering, so the status line differs from the others.
  world.state.selected = 0;
  world.plant(8);
  world.state.timeLeft = 63;
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageHarvest(world) {
  // Play through to the Full Moon (night 5): plant early, water every night,
  // and leave a field of ripe, glowing crops ready to pick.
  tendNight(world,
    [[0, 0], [1, 0], [2, 1], [3, 1], [4, 2], [5, 3]],
    [0, 1, 2, 3, 4, 5]);
  tendNight(world,
    [[6, 0], [7, 1], [8, 2], [9, 0]],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  tendNight(world, [], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  // Night 4: restock Starbloom seeds first, then plant the last two beds.
  world.buySeed(1);
  world.buySeed(1);
  tendNight(world, [[10, 0], [11, 1]], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  // Night 5, Full Moon: water mid-action, then harvest two ripe Moonpetals for
  // the basket — the doubled Full Moon message is the status line.
  world.water(5);
  waterBed(world, 4);
  world.state.gardener.tx = world.plotXY(4).cx;
  world.state.gardener.ty = world.plotXY(4).y + 156;
  settle(world, 0.3);
  world.harvest(0);
  world.harvest(1);
  world.state.timeLeft = 34;
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageSeason(world) {
  // Play through to the last night: a mature grove, a nearly-full calendar,
  // and the gardener watering the final Dusk Orchids.
  tendNight(world,
    [[0, 0], [1, 0], [2, 1], [3, 1], [4, 2], [5, 2], [6, 3], [7, 3]],
    [0, 1, 2, 3, 4, 5, 6, 7]);
  tendNight(world,
    [[8, 0], [9, 1], [10, 2], [11, 0]],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  tendNight(world, [], [3, 4, 5, 6, 7, 8, 9, 10]);
  tendNight(world, [[0, 0], [1, 2]], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  tendNight(world, [], [3, 4, 5, 6, 7, 8, 9, 10, 11]);
  tendNight(world, [[12, 0], [13, 1], [14, 2]], [3, 4, 5, 6, 7, 12, 13, 14]);
  // Night 7: harvest the ripe Moonpetals, restock the pouch so no seed reads
  // empty on the last night, then water the orchids one last time.
  world.harvest(8);
  world.harvest(11);
  world.buySeed(1);
  world.buySeed(2);
  world.buySeed(3);
  world.water(6);
  waterBed(world, 7);
  world.state.gardener.tx = world.plotXY(7).cx;
  world.state.gardener.ty = world.plotXY(7).y + 156;
  settle(world, 0.3);
  world.state.timeLeft = 18;
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageOver(world) {
  // A full season played out, for the season report screen.
  stageSeason(world);
  world.endNight();
  return { screen: SCREEN_OVER, best: world.state.earned };
}

/**
 * Set `world` to the named scene (cover, play, harvest, season or over; any other
 * name is cover) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') return stagePlay(world);
  if (name === 'harvest') return stageHarvest(world);
  if (name === 'season') return stageSeason(world);
  if (name === 'over') return stageOver(world);
  return stageCover(world);
}
