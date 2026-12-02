// The game's rules and state, with no drawing and no browser in it: the player's paddle, the
// pool of falling things, spawning, collisions, score, lives and waves. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import { BLOCK, COIN, COMBO, DART, FIELD, LEVEL, LIVES, METEOR, NEAR_MISS, PARTICLE_POOL, PLAYER, POOL_SIZE, POWER } from './config.js';

export const KIND_BLOCK = 0;
export const KIND_COIN = 1;
export const KIND_DART = 2;
export const KIND_METEOR = 3;
export const KIND_POWER = 4;

/** Which power-up an orb carries. */
export const POWER_SHIELD = 0;
export const POWER_SLOW = 1;
export const POWER_MAGNET = 2;
export const POWER_DOUBLE = 3;

export const EVENT_HIT = 1;
export const EVENT_COIN = 2;
export const EVENT_OVER = 4;
export const EVENT_POWER = 8;
export const EVENT_CLOSE = 16;
export const EVENT_WAVE = 32;
export const EVENT_SHIELD = 64;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Horizontal gap between two boxes; 0 when they overlap. */
function gapX(a, b) {
  if (a.x + a.width < b.x) return b.x - (a.x + a.width);
  if (b.x + b.width < a.x) return a.x - (b.x + b.width);
  return 0;
}

export function createWorld(random) {
  const player = { x: 0, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height, invulnerable: 0 };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_BLOCK, x: 0, y: 0, width: 0, height: 0, speed: 0, vx: 0, power: 0, phase: 0, baseX: 0 });
  }
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, color: '#ffffff', size: 3 });
  }
  const state = {
    player, items, particles,
    score: 0, lives: LIVES, level: 1, elapsed: 0,
    blockTimer: 0, coinTimer: 0, dartTimer: 0, meteorTimer: 0, powerTimer: 0,
    combo: 0, coins: 0, nearMisses: 0,
    shield: false, slowT: 0, magnetT: 0, doubleT: 0, waveBanner: 0,
  };

  /** Points multiplier from the combo: +1 every 3 coins in a row, up to x5. */
  function multiplier() {
    return Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.coinsPerStep));
  }

  function points(base) {
    return base * multiplier() * (state.doubleT > 0 ? 2 : 1);
  }

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.invulnerable = 0;
    for (const item of items) item.active = false;
    for (const spark of particles) spark.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.blockTimer = BLOCK.interval;
    state.coinTimer = COIN.interval;
    state.dartTimer = DART.interval;
    state.meteorTimer = METEOR.interval;
    state.powerTimer = POWER.interval;
    state.combo = 0;
    state.coins = 0;
    state.nearMisses = 0;
    state.shield = false;
    state.slowT = 0;
    state.magnetT = 0;
    state.doubleT = 0;
    state.waveBanner = 0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (let index = 0; index < particles.length && made < count; index += 1) {
      const spark = particles[index];
      if (spark.active) continue;
      const angle = random() * Math.PI * 2;
      const push = speed * (0.4 + random() * 0.6);
      spark.active = true;
      spark.x = x;
      spark.y = y;
      spark.vx = Math.cos(angle) * push;
      spark.vy = Math.sin(angle) * push - speed * 0.3;
      spark.maxLife = 0.35 + random() * 0.35;
      spark.life = spark.maxLife;
      spark.color = color;
      spark.size = 2 + random() * 3;
      made += 1;
    }
  }

  function spawnBlock() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_BLOCK;
    item.width = BLOCK.minWidth + random() * (BLOCK.maxWidth - BLOCK.minWidth);
    item.height = BLOCK.height;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = BLOCK.speed + BLOCK.speedPerLevel * (state.level - 1) + random() * BLOCK.speedJitter;
  }

  function spawnDart() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_DART;
    item.width = DART.width;
    item.height = DART.height;
    item.baseX = random() * (FIELD.width - item.width - DART.drift * 2) + DART.drift;
    item.x = item.baseX;
    item.y = -item.height;
    item.speed = DART.speed + DART.speedPerLevel * (state.level - 1);
    item.phase = random() * Math.PI * 2;
  }

  function spawnMeteor() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_METEOR;
    item.width = METEOR.width;
    item.height = METEOR.height;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = METEOR.speed + METEOR.speedPerLevel * (state.level - 1);
  }

  function spawnCoin() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_COIN;
    item.width = COIN.size;
    item.height = COIN.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = COIN.speed + COIN.speedPerLevel * (state.level - 1);
  }

  function spawnPower() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_POWER;
    item.width = POWER.size;
    item.height = POWER.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = POWER.speed;
    item.power = Math.floor(random() * 4);
  }

  function blockInterval() {
    return Math.max(BLOCK.minInterval, BLOCK.interval * BLOCK.intervalScale ** (state.level - 1));
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right). With `harmless` set (the title
   * screen's backdrop) things fall but nothing touches the player and nothing scores.
   */
  function step(dt, direction, harmless) {
    let events = 0;
    state.elapsed += dt;
    const wave = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    if (wave !== state.level && !harmless) {
      state.level = wave;
      state.waveBanner = 1.6;
      events |= EVENT_WAVE;
    } else {
      state.level = wave;
    }
    if (state.waveBanner > 0) state.waveBanner = Math.max(0, state.waveBanner - dt);
    if (state.slowT > 0) state.slowT = Math.max(0, state.slowT - dt);
    if (state.magnetT > 0) state.magnetT = Math.max(0, state.magnetT - dt);
    if (state.doubleT > 0) state.doubleT = Math.max(0, state.doubleT - dt);

    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    const fall = state.slowT > 0 ? 0.55 : 1;
    state.blockTimer -= dt;
    if (state.blockTimer <= 0) {
      spawnBlock();
      state.blockTimer += blockInterval();
    }
    state.coinTimer -= dt;
    if (state.coinTimer <= 0) {
      spawnCoin();
      state.coinTimer += COIN.interval + random() * COIN.intervalJitter;
    }
    if (state.level >= DART.firstWave) {
      state.dartTimer -= dt;
      if (state.dartTimer <= 0) {
        spawnDart();
        state.dartTimer += DART.interval + random();
      }
    }
    if (state.level >= METEOR.firstWave) {
      state.meteorTimer -= dt;
      if (state.meteorTimer <= 0) {
        spawnMeteor();
        state.meteorTimer += METEOR.interval + random() * 1.5;
      }
    }
    state.powerTimer -= dt;
    if (state.powerTimer <= 0) {
      spawnPower();
      state.powerTimer += POWER.interval + random() * POWER.intervalJitter;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_DART) {
        item.x = Math.min(FIELD.width - item.width, Math.max(0, item.baseX + Math.sin(state.elapsed * 2 + item.phase) * DART.drift));
      } else if (item.kind === KIND_COIN && state.magnetT > 0 && !harmless) {
        const centre = item.x + item.width / 2;
        const target = player.x + player.width / 2;
        const pull = Math.min(Math.abs(target - centre), 320 * dt);
        item.x += target > centre ? pull : -pull;
      }
      item.y += item.speed * fall * dt;
      if (item.y > FIELD.groundY) {
        item.active = false;
        if (!harmless && (item.kind === KIND_BLOCK || item.kind === KIND_DART || item.kind === KIND_METEOR)) {
          state.score += points(item.kind === KIND_METEOR ? METEOR.dodgePoints : BLOCK.dodgePoints);
          if (gapX(item, player) <= NEAR_MISS.distance) {
            state.score += points(NEAR_MISS.points);
            state.nearMisses += 1;
            events |= EVENT_CLOSE;
            burst(player.x + player.width / 2, player.y, '#ffd23e', 8, 160);
          }
        }
        continue;
      }
      if (harmless || !overlaps(item, player)) continue;
      if (item.kind === KIND_COIN) {
        item.active = false;
        state.combo += COMBO.perCoin;
        state.coins += 1;
        state.score += points(COIN.points);
        events |= EVENT_COIN;
        burst(item.x + item.width / 2, item.y + item.height / 2, '#f2c94c', 10, 200);
      } else if (item.kind === KIND_POWER) {
        item.active = false;
        if (item.power === POWER_SHIELD) state.shield = true;
        else if (item.power === POWER_SLOW) state.slowT = POWER.slowSeconds;
        else if (item.power === POWER_MAGNET) state.magnetT = POWER.magnetSeconds;
        else state.doubleT = POWER.doubleSeconds;
        events |= EVENT_POWER;
        burst(item.x + item.width / 2, item.y + item.height / 2, '#37f2c3', 14, 220);
      } else if (player.invulnerable === 0) {
        item.active = false;
        if (state.shield) {
          state.shield = false;
          events |= EVENT_SHIELD;
          burst(player.x + player.width / 2, player.y, '#37f2c3', 16, 260);
        } else {
          state.lives -= 1;
          state.combo = 0;
          player.invulnerable = PLAYER.invulnerable;
          events |= EVENT_HIT;
          burst(player.x + player.width / 2, player.y, '#ff4d6d', 18, 300);
          if (state.lives === 0) {
            events |= EVENT_OVER;
            break;
          }
        }
      }
    }

    for (let index = 0; index < particles.length; index += 1) {
      const spark = particles[index];
      if (!spark.active) continue;
      spark.life -= dt;
      if (spark.life <= 0) {
        spark.active = false;
        continue;
      }
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 420 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step, multiplier };
}
