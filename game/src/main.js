// Boot + fixed-step loop. Screens: 0 title, 1 match, 3 full time.
// In ?shot= mode the scene stages itself and sets window.__shotReady;
// window.__soccer is the world, so the driver and the playtest can read
// (and, for the clock jump, write) the live state.

import { createWorld } from './world.js';
import { draw } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { setupShot } from './shots.js';

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundBank();
input.onFirstGesture = () => sound.ensure();

let world = createWorld(seed);
let screen = 0;
let paused = false;
let animT = 0;
let shot = null;

if (shotName) {
  shot = setupShot(world, shotName);
  screen = shot.screen;
  window.__shotReady = false;
}

window.__soccer = world;
window.__soccerScreen = () => screen;

function startMatch() {
  world = createWorld((Math.random() * 1e9) | 0);
  window.__soccer = world;
  screen = 1;
  paused = false;
  sound.ensure();
  sound.click();
}

function rematch() {
  startMatch();
}

function drainEvents() {
  for (const ev of world.takeEvents()) {
    if (ev.type === 'goal') {
      sound.cheer();
      sound.horn();
    } else if (ev.type === 'whistle') {
      sound.whistle(ev.n || 1);
    } else if (ev.type === 'kick') {
      sound.kick(0.4 + (ev.power || 0) * 0.6);
    } else if (ev.type === 'save') {
      sound.kick(0.5);
    } else if (ev.type === 'steal') {
      sound.click();
    }
  }
}

// Edge inputs are read ONCE per frame here and passed as cleared copies
// into every fixed step — a shot or pass must fire once per frame, never
// once per step in a slow frame.
function readFrameInput() {
  return {
    move: input.moveVector(),
    sprint: input.isSprinting(),
    shootHeld: input.shootHeld,
    shootReleased: input.takeShootRelease(),
    passPressed: input.takePass(),
    moveTarget: input.takeMoveTarget(),
  };
}

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  animT += dt;

  const shootPressed = input.takeShootPressed();
  const clicked = input.takeClick();
  const frameInput = readFrameInput();

  if (input.takePause() && screen === 1 && !shot) paused = !paused;
  if (input.takeMute()) sound.muted = !sound.muted;

  if (shot) {
    // Shot mode: the scene drives the world; the driver screenshots it.
    const shotInput = shot.script ? shot.script(dt) : {
      move: { x: 0, y: 0 }, sprint: false, shootHeld: false,
      shootReleased: false, passPressed: false, moveTarget: null,
    };
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      world.step(STEP, shotInput, shot.auto);
      acc -= STEP;
      n += 1;
    }
    if (n === 5) acc = 0;
    drainEvents();
    if (!window.__shotReady && shot.ready()) window.__shotReady = true;
  } else if (screen === 0) {
    // Title: an attract match plays behind the panel (AI on both sides).
    if (shootPressed || clicked) {
      startMatch();
    } else {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) {
        world.step(STEP, frameInput, true);
        acc -= STEP;
        n += 1;
      }
      if (n === 5) acc = 0;
      if (world.state.phase === 'over') {
        // Restart the attract match in place: resetting keeps the same
        // world object (and its seeded crowd) instead of swapping the
        // identity window.__soccer points at mid-title.
        world.reset(0);
      }
      drainEvents();
    }
  } else if (screen === 1) {
    if (!paused) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) {
        world.step(STEP, frameInput, false);
        acc -= STEP;
        n += 1;
      }
      if (n === 5) acc = 0;
      drainEvents();
      if (world.state.phase === 'over') screen = 3;
    }
  } else if (screen === 3) {
    if (shootPressed || clicked) rematch();
  }

  draw(ctx, world, screen, {
    paused,
    muted: sound.muted,
    bestGoals: world.state.bestGoals,
    animT,
  });
}

requestAnimationFrame(frame);
