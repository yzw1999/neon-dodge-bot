// The screenshot scenes behind ?shot=start|play|power|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot (look
// ahead each way the paddle could move, keep clear of threats, chase the lowest coin when that
// is safe), so the frame is what a short game really looks like and the same seed always gives
// the same frame. The power scene stops mid-game with a shield up, double points running and a
// combo going, so one screenshot shows the power-ups at work.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_BLOCK, KIND_COIN, KIND_DART, KIND_METEOR, KIND_POWER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const POWER_SECONDS = 21;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks each way it could move: the play scene's pilot
 * looks well ahead and keeps all its lives; the end scene's looks only a moment ahead, so it is
 * caught out once the blocks speed up, as a hurried player is.
 */
const HORIZON_PLAY = 0.7;
const HORIZON_END = 0.25;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
/** Extra room, each side, it keeps between the paddle and a threat. */
const MARGIN = 10;

/** Blocks, darts and meteors are threats; coins and orbs are worth chasing. */
function isThreat(kind) {
  return kind === KIND_BLOCK || kind === KIND_DART || kind === KIND_METEOR;
}

/** Seconds until moving in `direction` (-1, 0, 1) runs the paddle into a threat; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || !isThreat(item.kind)) continue;
      const y = item.y + item.speed * t;
      if (y + item.height > player.y && y < player.y + player.height && item.x < x + player.width + MARGIN && item.x + item.width > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest coin or orb (or the centre); else the one that is hit last. */
export function autopilot(state, horizon) {
  const player = state.player;
  let target_item = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active) continue;
    if (item.kind !== KIND_COIN && item.kind !== KIND_POWER) continue;
    if (target_item === null || item.y > target_item.y) target_item = item;
  }
  const target = target_item === null ? FIELD.width / 2 : target_item.x + target_item.width / 2;
  const centre = player.x + player.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let index = 0; index < DIRECTIONS.length && bestTime !== Infinity; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return best;
}

function playFor(world, seconds, horizon) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, horizon), false) & EVENT_OVER) return true;
  }
  return world.state.lives === 0;
}

/**
 * Set `world` to the named scene (start, play, power or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'power' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'power') {
    playFor(world, POWER_SECONDS, HORIZON_PLAY);
    // Freeze the moment with the good stuff showing: shield up, double points running,
    // a combo going, and a fresh orb falling in. The paddle is never caught mid-blink
    // (it hides on alternate tenths of a second while invulnerable) and no wave banner
    // covers the HUD.
    world.state.shield = true;
    world.state.doubleT = 6;
    world.state.combo = 9;
    world.state.score += 120;
    world.state.player.invulnerable = 0;
    world.state.waveBanner = 0;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  const over = playFor(world, limit, horizon);
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
