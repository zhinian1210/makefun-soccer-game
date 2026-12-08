// Keyboard and pointer input. Held keys give a movement vector; one-shot presses (start,
// shoot, pass, pause) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. A mouse click on the pitch shoots the
// ball toward the clicked spot; a click anywhere else confirms (start / restart).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const SHOOT = new Set(['Space']);
const PASS = new Set(['KeyX', 'ShiftLeft', 'ShiftRight']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target, toLogical) {
  const held = new Set();
  let actions = 0;
  let shotAt = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (SHOOT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOOT;
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointerdown', (event) => {
    const point = toLogical ? toLogical(event.clientX, event.clientY) : null;
    if (point) shotAt = point;
    actions |= ACTION_CONFIRM;
  });

  function has(set) {
    for (const code of set) if (held.has(code)) return true;
    return false;
  }

  return {
    /** Movement vector, each component -1, 0 or 1 (diagonals are not normalised here). */
    move() {
      return {
        mx: (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0),
        my: (has(DOWN) ? 1 : 0) - (has(UP) ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last clicked pitch point since the last call, or null. */
    takeShotAt() {
      const taken = shotAt;
      shotAt = null;
      return taken;
    },
  };
}
