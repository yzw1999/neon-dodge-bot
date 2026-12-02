// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (start or
// restart, pause, mute) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. Moving the mouse steers the paddle too: the
// pointer's x position is a target the loop chases, and it wins over the keys while the pointer
// is moving.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
/** R on the pause screen: abandon the run and start over. */
export const ACTION_RESTART = 8;
/** N anywhere: toggle the reduced-motion mode (no shake, steady stars). */
export const ACTION_MOTION = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);
const MOTION = new Set(['KeyN']);

/** The standard gamepad mapping's buttons: A, Start, dpad left and right. */
const PAD_A = 0;
const PAD_START = 9;
const PAD_LEFT = 14;
const PAD_RIGHT = 15;
/** How far the left stick must move before it steers, so a resting stick reads nothing. */
const STICK_DEADZONE = 0.35;

export function createInput(target) {
  let left = false;
  let right = false;
  let actions = 0;
  let pointerX = null;
  let pointerFresh = 0;
  // The gamepad's buttons, edge-detected: the last frame's pressed set, so a button held
  // down fires once, and the dpad/stick hold like keys do.
  let padWas = new Set();
  let padLeft = false;
  let padRight = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MOTION.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MOTION;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    pointerX = event.clientX;
    pointerFresh = 30;
  });

  /** The connected gamepad, or null: only a pad the user has used (its standard mapping) steers. */
  function gamepad() {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    for (let index = 0; index < pads.length; index += 1) {
      const pad = pads[index];
      if (pad !== null && pad.connected && pad.mapping === 'standard') return pad;
    }
    return null;
  }

  /** One gamepad frame: dpad and stick steer, A and Start are one-shot actions. */
  function readGamepad() {
    const pad = gamepad();
    if (pad === null) {
      padLeft = false;
      padRight = false;
      padWas = new Set();
      return;
    }
    const isDown = (button) => button !== undefined && (button.pressed || button.value > 0.5);
    if (isDown(pad.buttons[PAD_A]) && !padWas.has(PAD_A)) actions |= ACTION_CONFIRM;
    if (isDown(pad.buttons[PAD_START]) && !padWas.has(PAD_START)) actions |= ACTION_PAUSE;
    const now = new Set();
    for (let index = 0; index < pad.buttons.length; index += 1) {
      if (isDown(pad.buttons[index])) now.add(index);
    }
    padWas = now;
    const axis = pad.axes.length > 0 ? pad.axes[0] : 0;
    padLeft = isDown(pad.buttons[PAD_LEFT]) || axis < -STICK_DEADZONE;
    padRight = isDown(pad.buttons[PAD_RIGHT]) || axis > STICK_DEADZONE;
  }

  return {
    /** -1 for left, 1 for right, 0 for neither or both; keys and the gamepad steer alike. */
    direction() {
      readGamepad();
      const held = (right ? 1 : 0) - (left ? 1 : 0) + (padRight ? 1 : 0) - (padLeft ? 1 : 0);
      return Math.max(-1, Math.min(1, held));
    },
    /** The pointer's client x, or null when the mouse has not moved lately. */
    pointerTarget() {
      if (pointerFresh > 0) {
        pointerFresh -= 1;
        return pointerX;
      }
      return null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
