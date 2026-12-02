// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over. Sound is synthesised in
// audio.js and starts on the first user gesture; a hit shakes the screen for a frame or two.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|power|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { FIELD, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CLOSE, EVENT_COIN, EVENT_HIT, EVENT_OVER, EVENT_POWER, EVENT_SHIELD, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_MOTION, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createPopups } from './popups.js';
import { loadScores, recordScore, topScore } from './scores.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

/** Where the mute and reduce-motion choices are kept between visits (this browser only). */
const MUTE_KEY = 'neon-dodge.muted';
const MOTION_KEY = 'neon-dodge.reduce-motion';

function readFlag(key) {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function saveFlag(key, value) {
  try {
    window.localStorage.setItem(key, value ? '1' : '0');
  } catch {
    // Storage can be off (private windows): the choice then lasts this visit only.
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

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
  const audio = createAudio();
  const popups = createPopups();
  let screen = SCREEN_TITLE;
  let best = topScore();
  let accumulator = 0;
  let last = performance.now();
  let shake = 0;
  // The hit flash (1 fades to 0), the milestone banner, and the score the next banner salutes.
  let flash = 0;
  let banner = null;
  let nextMilestone = 5000;
  // The player's choices, kept between visits: sound off and motion reduced start applied.
  let reduceMotion = readFlag(MOTION_KEY);
  if (readFlag(MUTE_KEY)) audio.toggleMute();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    popups.clear();
    flash = 0;
    banner = null;
    nextMilestone = 5000;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.wave();
    announce(`Playing. ${LIVES} lives.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.over();
    // The run goes into the local top-5 table; the title and this panel show it from now on.
    const placed = recordScore(world.state.score, world.state.coins, world.state.level);
    if (placed.list.length > 0) best = placed.list[0].score;
    announce(placed.rank > 0
      ? `Game over. Score ${world.state.score}. New on the best runs: place ${placed.rank}.`
      : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      saveFlag(MUTE_KEY, muted);
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_MOTION) {
      reduceMotion = !reduceMotion;
      saveFlag(MOTION_KEY, reduceMotion);
      announce(reduceMotion ? 'Reduce motion on: no shake, steady stars.' : 'Reduce motion off.');
    }
    if (actions & ACTION_RESTART && screen === SCREEN_PAUSED) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  /** Keyboard steering, or the mouse when it moved lately: chase the pointer's field x. */
  function steerDirection() {
    const keys = input.direction();
    if (keys !== 0) return keys;
    const target = input.pointerTarget();
    if (target === null) return 0;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const fieldX = (target - rect.left - offsetX) / scale;
    const centre = world.state.player.x + world.state.player.width / 2;
    if (fieldX > centre + 6) return 1;
    if (fieldX < centre - 6) return -1;
    return 0;
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Attract mode: a simple autopilot plays a harmless demo behind the title panel, so
      // the first screen already shows the game moving (nothing can be hit, nothing scores).
      world.step(STEP, autopilot(world.state, 0.55), true);
      return;
    }
    const events = world.step(STEP, steerDirection(), false);
    const player = world.state.player;
    const px = player.x + player.width / 2;
    const py = player.y - 10;
    // What a pickup just paid, combo and double included, for the floating score text.
    const gained = (base) => base * world.multiplier() * (world.state.doubleT > 0 ? 2 : 1);
    if (events & EVENT_COIN) {
      audio.coin(world.state.combo);
      popups.spawn(px, py, `+${gained(10)}`, '#f2c94c');
    }
    if (events & EVENT_POWER) {
      audio.power();
      popups.spawn(px, py, 'POWER UP', '#37f2c3');
    }
    if (events & EVENT_CLOSE) {
      audio.tick();
      popups.spawn(px, py - 16, `+${gained(5)} CLOSE`, '#ffd23e');
    }
    if (events & EVENT_WAVE) audio.wave();
    if (events & EVENT_SHIELD) audio.shield();
    if (events & EVENT_HIT) {
      audio.hit();
      shake = 14;
      flash = 1;
      popups.spawn(px, py, world.state.shield ? 'SHIELD!' : '-1 LIFE', '#ff4d6d');
    }
    // Every 5,000 points earns a short salute, then the next one is armed.
    if (world.state.score >= nextMilestone) {
      banner = { text: `${nextMilestone.toLocaleString('en-US')} POINTS`, t: 1.6 };
      nextMilestone += 5000;
    }
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    shake *= 0.88;
    flash = Math.max(0, flash - 0.06);
    if (banner !== null) {
      banner.t -= STEP;
      if (banner.t <= 0) banner = null;
    }
    popups.step(STEP);
    renderer.draw(world.state, screen, best, {
      shake,
      flash,
      banner,
      reduceMotion,
      popups: popups.list(),
      scores: screen === SCREEN_TITLE || screen === SCREEN_OVER ? loadScores() : null,
    });
  }

  // Leaving the tab pauses a running game rather than letting blocks fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Neon Dodge. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
