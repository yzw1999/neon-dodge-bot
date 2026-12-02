// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Neon
// shapes with glow, a starfield, canvas text for the HUD and the panels. Text that holds a
// number is rebuilt only when the number changes, so a frame allocates nothing.
import { COMBO, FIELD, FONT, LIVES, PALETTE, POWER } from './config.js';
import { KIND_COIN, KIND_DART, KIND_METEOR, KIND_POWER, POWER_DOUBLE, POWER_MAGNET, POWER_SHIELD, POWER_SLOW } from './world.js';
import { formatScoreLine } from './scores.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 660, top: 134, line: 34, bottom: 70 };
const HEART_SIZE = 22;
const HEART_GAP = 10;

/** Deterministic starfield: fixed positions so the title backdrop never flickers between runs. */
const STARS = [];
{
  let seed = 1234567;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < 90; index += 1) {
    STARS.push({ x: next() * FIELD.width, y: next() * FIELD.groundY, r: 0.6 + next() * 1.6, phase: next() * Math.PI * 2, speed: 0.6 + next() * 1.8 });
  }
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function drawHeart(context, x, y, size, color) {
  context.beginPath();
  context.moveTo(x + size / 2, y + size * 0.9);
  context.bezierCurveTo(x - size * 0.1, y + size * 0.45, x + size * 0.05, y - size * 0.1, x + size / 2, y + size * 0.22);
  context.bezierCurveTo(x + size * 0.95, y - size * 0.1, x + size * 1.1, y + size * 0.45, x + size / 2, y + size * 0.9);
  context.closePath();
  context.fillStyle = color;
  context.fill();
}

const POWER_STYLE = [
  { label: 'SHIELD', color: PALETTE.shield },
  { label: 'SLOW', color: PALETTE.slow },
  { label: 'MAGNET', color: PALETTE.magnet },
  { label: 'DOUBLE x2', color: PALETTE.double },
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const coinsLabel = cachedLabel('COINS ');
  const comboLabel = cachedLabel('COMBO x');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  // Set once per frame from fx: with reduce motion on, the shake stills, the starfield
  // holds steady and the danger edge stops pulsing (it stays, dimmer, so the warning holds).
  let reduceMotion = false;

  /** The floating texts, the danger edge, the hit flash and the milestone banner. */
  function drawOverlay(state, fx, screen) {
    if (fx && fx.popups) {
      context.textBaseline = 'middle';
      for (let index = 0; index < fx.popups.length; index += 1) {
        const pop = fx.popups[index];
        context.globalAlpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.5));
        context.font = `bold ${pop.big ? 26 : 18}px ${FONT}`;
        context.fillStyle = pop.color;
        context.textAlign = 'center';
        context.fillText(pop.text, pop.x, pop.y);
      }
      context.globalAlpha = 1;
    }
    // One life left: a soft red edge, pulsing (steady when motion is reduced), so the
    // player reads the danger in the corner of the eye without looking away from the storm.
    if (state.lives === 1 && screen === SCREEN_PLAY) {
      const pulse = reduceMotion ? 0.3 : 0.22 + 0.14 * Math.sin(state.elapsed * 6);
      const edge = context.createRadialGradient(FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.42, FIELD.width / 2, FIELD.height / 2, FIELD.width * 0.74);
      edge.addColorStop(0, 'rgba(255, 77, 109, 0)');
      edge.addColorStop(1, `rgba(255, 77, 109, ${pulse.toFixed(3)})`);
      context.fillStyle = edge;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (fx && fx.flash > 0) {
      context.globalAlpha = Math.min(0.35, fx.flash * 0.3);
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.globalAlpha = 1;
    }
    if (fx && fx.banner && fx.banner.t > 0) {
      context.globalAlpha = Math.min(1, fx.banner.t);
      text(fx.banner.text, FIELD.width / 2, 210, 44, PALETTE.coin, 'center');
      context.globalAlpha = 1;
    }
  }

  /** The local best runs, a slim table on the field's right, clear of the centred panel. */
  function drawScoreTable(scores) {
    const x = FIELD.width - 258;
    let y = 286;
    context.textBaseline = 'top';
    text('BEST RUNS', x + 110, y, 20, PALETTE.player, 'center');
    y += 36;
    for (let index = 0; index < scores.length && index < 5; index += 1) {
      text(formatScoreLine(index, scores[index]), x, y, 16, index === 0 ? PALETTE.coin : PALETTE.muted, 'left');
      y += 28;
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawSky(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (let index = 0; index < STARS.length; index += 1) {
      const star = STARS[index];
      // With reduce motion the starfield holds at one steady brightness instead of twinkling.
      const twinkle = reduceMotion ? 0.7 : 0.35 + 0.65 * Math.abs(Math.sin(state.elapsed * star.speed + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = '#cdd8ff';
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 80; x < FIELD.width; x += 80) {
      context.moveTo(x, FIELD.groundY);
      context.lineTo(x, FIELD.height);
    }
    context.stroke();
    context.fillStyle = PALETTE.player;
    context.globalAlpha = 0.55;
    context.fillRect(0, FIELD.groundY - 2, FIELD.width, 2);
    context.globalAlpha = 1;
  }

  function drawItem(state, item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    if (item.kind === KIND_COIN) {
      const spin = Math.abs(Math.cos(state.elapsed * 4 + item.x * 0.01));
      context.save();
      context.translate(cx, cy);
      context.scale(0.35 + 0.65 * spin, 1);
      context.shadowColor = PALETTE.coin;
      context.shadowBlur = 14;
      context.fillStyle = PALETTE.coin;
      context.beginPath();
      context.arc(0, 0, item.width / 2, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = PALETTE.coinCore;
      context.beginPath();
      context.arc(0, 0, item.width / 4, 0, Math.PI * 2);
      context.fill();
      context.restore();
      return;
    }
    if (item.kind === KIND_POWER) {
      const style = POWER_STYLE[item.power];
      const pulse = 1 + 0.12 * Math.sin(state.elapsed * 6);
      context.save();
      context.translate(cx, cy);
      context.scale(pulse, pulse);
      context.shadowColor = style.color;
      context.shadowBlur = 16;
      context.fillStyle = style.color;
      context.beginPath();
      context.arc(0, 0, item.width / 2, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = '#0a0e24';
      context.font = `bold ${item.power === POWER_DOUBLE ? 13 : 16}px ${FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(item.power === POWER_SHIELD ? 'S' : item.power === POWER_SLOW ? '◐' : item.power === POWER_MAGNET ? 'M' : '×2', 0, 1);
      context.restore();
      return;
    }
    if (item.kind === KIND_DART) {
      context.save();
      context.shadowColor = PALETTE.dart;
      context.shadowBlur = 12;
      context.fillStyle = PALETTE.dart;
      context.beginPath();
      context.moveTo(cx, item.y + item.height);
      context.lineTo(item.x, item.y);
      context.lineTo(item.x + item.width, item.y);
      context.closePath();
      context.fill();
      context.shadowBlur = 0;
      context.restore();
      return;
    }
    if (item.kind === KIND_METEOR) {
      context.save();
      context.shadowColor = PALETTE.meteor;
      context.shadowBlur = 14;
      context.fillStyle = PALETTE.meteor;
      roundRect(context, item.x, item.y, item.width, item.height, 10);
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = '#fff8d6';
      context.fillRect(item.x + 5, item.y + 4, item.width - 10, 8);
      context.restore();
      return;
    }
    context.save();
    context.shadowColor = PALETTE.block;
    context.shadowBlur = 10;
    context.fillStyle = PALETTE.block;
    roundRect(context, item.x, item.y, item.width, item.height, 6);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = PALETTE.blockCore;
    context.fillRect(item.x + 6, item.y + 6, item.width - 12, 8);
    context.restore();
  }

  function drawField(state) {
    drawSky(state);
    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      drawItem(state, item);
    }
    for (let index = 0; index < state.particles.length; index += 1) {
      const spark = state.particles[index];
      if (!spark.active) continue;
      context.globalAlpha = Math.max(0, spark.life / spark.maxLife);
      context.fillStyle = spark.color;
      context.fillRect(spark.x - spark.size / 2, spark.y - spark.size / 2, spark.size, spark.size);
    }
    context.globalAlpha = 1;

    const player = state.player;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      context.save();
      context.shadowColor = PALETTE.player;
      context.shadowBlur = 18;
      context.fillStyle = PALETTE.player;
      roundRect(context, player.x, player.y, player.width, player.height, 8);
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = PALETTE.playerCore;
      roundRect(context, player.x + 8, player.y + 5, player.width - 16, 6, 3);
      context.fill();
      if (state.shield) {
        context.strokeStyle = PALETTE.shield;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(player.x + player.width / 2, player.y + player.height / 2, 44, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left');
    text(coinsLabel(state.coins), 24, 54, 18, PALETTE.coin, 'left');
    const mult = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.coinsPerStep));
    if (state.combo >= COMBO.coinsPerStep) {
      text(comboLabel(mult), 24, 78, 20, PALETTE.double, 'left');
      const step = state.combo % COMBO.coinsPerStep;
      context.fillStyle = PALETTE.grid;
      context.fillRect(24, 104, 120, 6);
      context.fillStyle = PALETTE.double;
      context.fillRect(24, 104, (120 * step) / COMBO.coinsPerStep, 6);
    }
    text(waveLabel(state.level), FIELD.width / 2, 18, 30, PALETTE.text, 'center');
    const firstHeart = FIELD.width - 24 - LIVES * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    text('LIVES', firstHeart - 14, 20, 24, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(context, firstHeart + life * (HEART_SIZE + HEART_GAP), 22, HEART_SIZE, life < state.lives ? PALETTE.danger : PALETTE.grid);
    }
    const active = [];
    if (state.shield) active.push({ label: 'SHIELD', color: PALETTE.shield, seconds: 0 });
    if (state.slowT > 0) active.push({ label: 'SLOW', color: PALETTE.slow, seconds: state.slowT });
    if (state.magnetT > 0) active.push({ label: 'MAGNET', color: PALETTE.magnet, seconds: state.magnetT });
    if (state.doubleT > 0) active.push({ label: 'DOUBLE x2', color: PALETTE.double, seconds: state.doubleT });
    for (let index = 0; index < active.length; index += 1) {
      const pill = active[index];
      const label = pill.seconds > 0 ? `${pill.label} ${Math.ceil(pill.seconds)}s` : pill.label;
      const width = 20 + label.length * 9;
      const x = FIELD.width - 24 - width;
      const y = 56 + index * 30;
      context.fillStyle = pill.color;
      context.globalAlpha = 0.25;
      roundRect(context, x, y, width, 22, 11);
      context.fill();
      context.globalAlpha = 1;
      context.strokeStyle = pill.color;
      context.lineWidth = 1.5;
      roundRect(context, x, y, width, 22, 11);
      context.stroke();
      text(label, x + width / 2, y + 4, 14, pill.color, 'center');
    }
    if (state.waveBanner > 0) {
      context.globalAlpha = Math.min(1, state.waveBanner);
      text(`WAVE ${state.level}`, FIELD.width / 2, FIELD.height / 2 - 120, 64, PALETTE.player, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.globalAlpha = 0.8;
    context.strokeRect(x, y, PANEL.width, height);
    context.globalAlpha = 1;
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.coin, 'center');
  }

  const TITLE_LINES = ['Dodge the storm, catch the coins: arrows, A D, mouse, gamepad.', 'Chain coins for a combo up to x5.', 'Grab orbs: shield, slow, magnet, double.', 'P pause · M mute · N reduce motion · R restarts from pause', ''];
  const PAUSED_LINES = ['The storm will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on.
   *  `fx` is optional: { shake } in pixels, applied as a random offset this frame. */
  function draw(state, screen, best, fx) {
    reduceMotion = !!(fx && fx.reduceMotion);
    const shake = !reduceMotion && fx && fx.shake ? fx.shake : 0;
    const ox = shake ? (Math.random() * 2 - 1) * shake : 0;
    const oy = shake ? (Math.random() * 2 - 1) * shake : 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x + ox * view.scale, view.y + oy * view.scale);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('NEON DODGE', TITLE_LINES, 'Press Space or click to start');
      if (fx && fx.scores && fx.scores.length > 0) drawScoreTable(fx.scores);
      drawOverlay(state, fx, screen);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume, R to restart');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `Coins ${state.coins}   Near misses ${state.nearMisses}   Wave ${state.level}`;
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again');
      if (fx && fx.scores && fx.scores.length > 0) drawScoreTable(fx.scores);
    }
    drawOverlay(state, fx, screen);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
