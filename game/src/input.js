// Keyboard + pointer input. Held keys are read every frame; edges (a press
// or release) are latched once and must be taken exactly once per frame by
// main.js, which passes cleared copies into the fixed steps — otherwise a
// shot or pass would fire once per step in a slow frame.

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.shootHeld = false;
    // Latched edges, cleared by their take* method.
    this.shootPressedEdge = false;
    this.shootReleasedEdge = false;
    this.passEdge = false;
    this.pauseEdge = false;
    this.muteEdge = false;
    this.clickEdge = false;
    this.clickTarget = null;
    this.onFirstGesture = null; // main.js hooks audio unlock here

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    canvas.addEventListener('pointerdown', (e) => this.onPointer(e));
  }

  onKeyDown(e) {
    if (MOVE_KEYS[e.code] || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    this.keys.add(e.code);
    if (e.code === 'Space') {
      this.shootHeld = true;
      this.shootPressedEdge = true;
    }
    // Both X and K pass, so either hand can reach the key without looking.
    if (e.code === 'KeyX' || e.code === 'KeyK') this.passEdge = true;
    if (e.code === 'KeyP') this.pauseEdge = true;
    if (e.code === 'KeyM') this.muteEdge = true;
    if (this.onFirstGesture) this.onFirstGesture();
  }

  onKeyUp(e) {
    this.keys.delete(e.code);
    if (e.code === 'Space') {
      this.shootHeld = false;
      this.shootReleasedEdge = true;
    }
  }

  onPointer(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
    this.clickTarget = { x, y };
    this.clickEdge = true;
    if (this.onFirstGesture) this.onFirstGesture();
  }

  // Normalised WASD / arrow movement vector for this frame.
  moveVector() {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      const d = MOVE_KEYS[code];
      if (d) {
        x += d[0];
        y += d[1];
      }
    }
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }

  isSprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  takeShootPressed() {
    const v = this.shootPressedEdge;
    this.shootPressedEdge = false;
    return v;
  }

  takeShootRelease() {
    const v = this.shootReleasedEdge;
    this.shootReleasedEdge = false;
    return v;
  }

  takePass() {
    const v = this.passEdge;
    this.passEdge = false;
    return v;
  }

  takePause() {
    const v = this.pauseEdge;
    this.pauseEdge = false;
    return v;
  }

  takeMute() {
    const v = this.muteEdge;
    this.muteEdge = false;
    return v;
  }

  // A click's screen position; the edge is separate so main.js can tell a
  // fresh click (start the match) from a held run-to target (keep running).
  takeClick() {
    const v = this.clickEdge;
    this.clickEdge = false;
    return v;
  }

  takeMoveTarget() {
    const v = this.clickTarget;
    this.clickTarget = null;
    return v;
  }
}
