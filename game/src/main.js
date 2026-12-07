// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_WHISTLE } from './world.js';
import { updateAI } from './ai.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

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
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.click();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Crimson Rovers against Azure Athletic. Ninety minutes on the clock.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score[0] > best) {
      best = world.state.score[0];
      saveBest(best);
    }
    const [home, away] = world.state.score;
    announce(`Full time. Crimson ${home}, Azure ${away}. Best ${best} goals in a match.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // Space starts the match and restarts it; a click on the pitch does too.
    // The click is only consumed here on the title / full-time screens — during
    // play it belongs to the movement control, which reads it below.
    let confirm = (actions & ACTION_CONFIRM) !== 0 || input.confirmHeld();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (input.takeMoveTarget() !== null) confirm = true;
    }
    if (confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
  }

  function step(ctrl) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, true, (player, dt, attract) => updateAI(world, player, dt, attract));
      return;
    }
    const events = world.step(STEP, ctrl, false, (player, dt, attract) => updateAI(world, player, dt, attract));
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_WHISTLE) audio.whistle(events & EVENT_FULLTIME ? 3 : 1);
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.horn();
      const flash = world.state.goalFlash;
      announce(`Goal! ${flash ? flash.scorer : ''} scores. Crimson ${world.state.score[0]}, Azure ${world.state.score[1]}.`);
    }
    if (events & EVENT_FULLTIME) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      // Read the edge-triggered inputs once per frame; only the first step of
      // the frame sees them, so a shot or a pass never fires twice.
      const dir = input.direction();
      const ctrl = {
        mx: dir.x,
        my: dir.y,
        sprint: input.sprint(),
        shootHeld: input.shootHeld(),
        shootReleased: input.takeShootRelease(),
        pass: input.takePass(),
        moveTarget: input.takeMoveTarget(),
      };
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const c = first
          ? ctrl
          : { mx: ctrl.mx, my: ctrl.my, sprint: ctrl.sprint, shootHeld: ctrl.shootHeld, shootReleased: false, pass: false, moveTarget: null };
        first = false;
        step(c);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A debug handle for the playtest driver: read the match, never the network.
  window.__soccer = world;
  window.__soccerScreen = () => screen;

  announce('Riverside Cup street soccer. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

// A debug handle for the playtest driver, in shot mode too: read the match.
window.__soccer = world;
window.__soccerScreen = () => SCREEN_TITLE;

if (shot) runShot(shot);
else runGame();
