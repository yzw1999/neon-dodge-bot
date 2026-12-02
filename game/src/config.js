// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 72,
  height: 24,
  speed: 620,
  invulnerable: 1.5,
};

export const LIVES = 3;

export const BLOCK = {
  minWidth: 40,
  maxWidth: 110,
  height: 36,
  speed: 240,
  speedPerLevel: 30,
  speedJitter: 90,
  interval: 0.55,
  intervalScale: 0.88,
  minInterval: 0.14,
  dodgePoints: 1,
};

/** Dart: a magenta triangle that falls while drifting sideways in a sine wobble. */
export const DART = {
  width: 46,
  height: 30,
  speed: 300,
  speedPerLevel: 34,
  drift: 170,
  interval: 3.2,
  firstWave: 2,
};

/** Meteor: a fast, narrow streak. Little warning, big dodge points. */
export const METEOR = {
  width: 20,
  height: 52,
  speed: 520,
  speedPerLevel: 40,
  interval: 4.5,
  firstWave: 3,
  dodgePoints: 5,
};

export const COIN = {
  size: 24,
  speed: 190,
  speedPerLevel: 14,
  interval: 1.4,
  intervalJitter: 0.8,
  points: 10,
};

/** Power-up orb: shield (one free hit), slow (falling things at half speed), magnet
 *  (coins fly to the paddle), double (all points x2). One orb at a time, on a timer. */
export const POWER = {
  size: 30,
  speed: 170,
  interval: 13,
  intervalJitter: 4,
  slowSeconds: 5,
  magnetSeconds: 6,
  doubleSeconds: 8,
};

/** Combo: coins in a row without taking a hit raise the multiplier, up to x5. */
export const COMBO = { perCoin: 1, coinsPerStep: 3, maxMultiplier: 5 };

/** Near miss: a threat that lands within this many pixels of the paddle pays bonus points. */
export const NEAR_MISS = { distance: 64, points: 5 };

/** Seconds of play per wave, and the last wave: speeds and spawn rates stop growing there. */
export const LEVEL = { seconds: 12, max: 12 };

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 96;

/** How many spark particles can exist at once; the pool is allocated once, at boot. */
export const PARTICLE_POOL = 160;

export const PALETTE = {
  backdrop: '#070a18',
  skyTop: '#131a3a',
  skyBottom: '#0a0e24',
  ground: '#141a30',
  grid: '#232c52',
  player: '#2ee6ff',
  playerCore: '#e8fbff',
  block: '#ff4d6d',
  blockCore: '#8f0f2b',
  dart: '#ff4de1',
  meteor: '#ffd23e',
  coin: '#f2c94c',
  coinCore: '#fff3c4',
  shield: '#37f2c3',
  slow: '#5aa2ff',
  magnet: '#c07bff',
  double: '#7dff5a',
  panel: '#171d33',
  panelEdge: '#2ee6ff',
  text: '#eef1f5',
  muted: '#9aa5c4',
  danger: '#ff4d6d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-dodge.best';
