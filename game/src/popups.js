// Floating score texts: the little "+20" that rises off the paddle when a coin lands, the
// gold near-miss bonus, the power-up's name. A fixed pool, allocated once at boot, like the
// world's spark particles; step() ages them, the renderer draws what is alive. Nothing here
// knows about the canvas, and nothing allocates after createPopups returns.

const POOL_SIZE = 32;
/** How long a popup lives, in seconds, and how far it rises. */
const LIFETIME = 0.9;
const RISE = 46;

export function createPopups() {
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, x: 0, y: 0, vx: 0, vy: -RISE, text: '', color: '#ffffff', life: 0, maxLife: LIFETIME });
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    // Every slot busy: the oldest goes, so a burst of pickups never stalls the pool.
    let oldest = items[0];
    for (let index = 1; index < items.length; index += 1) {
      if (items[index].life < oldest.life) oldest = items[index];
    }
    return oldest;
  }

  return {
    /** Raise one text from (x, y): a score gain, a power-up's name, a combo note. */
    spawn(x, y, text, color) {
      const item = freeItem();
      item.active = true;
      item.x = x;
      item.y = y;
      item.vx = (Math.random() * 2 - 1) * 24;
      item.vy = -RISE - Math.random() * 26;
      item.text = text;
      item.color = color;
      item.maxLife = LIFETIME;
      item.life = LIFETIME;
    },
    /** Age every popup one fixed step; the dead deactivate themselves. */
    step(dt) {
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        if (!item.active) continue;
        item.life -= dt;
        if (item.life <= 0) {
          item.active = false;
          continue;
        }
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.vy += 30 * dt;
      }
    },
    /** Hide every popup at once (a new run starts from a clean field). */
    clear() {
      for (let index = 0; index < items.length; index += 1) items[index].active = false;
    },
    /** The live popups, for the renderer to draw. */
    list() {
      return items.filter((item) => item.active);
    },
  };
}
