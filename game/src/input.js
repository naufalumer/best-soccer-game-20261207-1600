// Keyboard and mouse input, read in the game's 1280x720 logical space.
// WASD or arrows move the controlled player, Space (hold to charge, release to
// shoot) shoots, X or K passes, Shift sprints, P pauses, M mutes. Clicking the
// pitch sets a run-to point; clicking anywhere else confirms (start / rematch).
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let moveTarget = null; // { x, y } in logical space, consumed by takeMoveTarget
  let passPressed = false;
  let shootDown = false; // held
  let shootReleased = false; // edge: released this frame

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (FIELD.width / rect.width),
      y: (event.clientY - rect.top) * (FIELD.height / rect.height),
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') shootDown = true;
    if (event.code === 'KeyX' || event.code === 'KeyK') passPressed = true;
    if (event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') {
      shootDown = false;
      shootReleased = true;
    }
  });
  window.addEventListener('blur', () => {
    keys.clear();
    shootDown = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    moveTarget = toLogical(event);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  return {
    direction,
    sprint() { return keys.has('ShiftLeft') || keys.has('ShiftRight'); },
    shootHeld() { return shootDown; },
    takeShootRelease() {
      const r = shootReleased;
      shootReleased = false;
      return r;
    },
    takePass() {
      const p = passPressed;
      passPressed = false;
      return p;
    },
    takeMoveTarget() {
      const t = moveTarget;
      moveTarget = null;
      return t;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    // Space doubles as confirm on the title / full-time screens.
    confirmHeld() { return shootDown; },
  };
}
