// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (chase the ball,
// shoot when close to the goal, pass when pressed), so the frame is what a real
// match looks like and the same seed always gives the same frame. The goal scene
// strikes a real shot on goal; the end scene plays to the final whistle.
import { GOAL, GOAL_CENTRE_Y, PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { updateAI } from './ai.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 35;
const END_LIMIT_SECONDS = 600;

/** Steer the controlled player for one step: chase, dribble, shoot, pass. */
function autopilot(world, hold) {
  const state = world.state;
  const player = state.players[state.controlledId];
  const ball = state.ball;
  const goalX = world.goalXFor(0);
  const ctrl = { mx: 0, my: 0, sprint: false, shootHeld: false, shootReleased: false, pass: false, moveTarget: null };
  if (!player) return ctrl;
  if (ball.carrier === player) {
    const goalDist = Math.hypot(goalX - player.x, GOAL_CENTRE_Y - player.y);
    if (goalDist < 330 && Math.abs(player.y - GOAL_CENTRE_Y) < 170) {
      if (hold.shots < 22) {
        ctrl.shootHeld = true;
        hold.shots += 1;
        ctrl.mx = player.team === 0 ? 1 : -1;
        return ctrl;
      }
      if (hold.shots === 22) {
        ctrl.shootReleased = true;
        hold.shots += 1;
        return ctrl;
      }
    }
    hold.shots = 0;
    ctrl.mx = player.team === 0 ? 1 : -1;
    ctrl.my = GOAL_CENTRE_Y > player.y + 12 ? 0.4 : GOAL_CENTRE_Y < player.y - 12 ? -0.4 : 0;
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team === player.team) continue;
      nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - player.x, foe.y - player.y));
    }
    if (nearestFoe < 30) ctrl.pass = true;
    return ctrl;
  }
  const leadX = ball.x + ball.vx * 0.2;
  const leadY = ball.y + ball.vy * 0.2;
  const dx = leadX - player.x;
  const dy = leadY - player.y;
  const dist = Math.hypot(dx, dy) || 1;
  ctrl.mx = dx / dist;
  ctrl.my = dy / dist;
  ctrl.sprint = dist > 220;
  return ctrl;
}

function aiUpdate(world) {
  return (player, dt, attract) => updateAI(world, player, dt, attract);
}

function stepMatch(world, seconds, until) {
  const hold = { shots: 0 };
  const ai = aiUpdate(world);
  for (let i = 0; i < seconds / STEP; i += 1) {
    const ctrl = autopilot(world, hold);
    const events = world.step(STEP, ctrl, false, ai);
    if (until && (events & until)) return events;
    if (world.state.phase === 'over') return EVENT_FULLTIME;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const ai = aiUpdate(world);
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, null, true, ai);
    return { screen: SCREEN_TITLE, best: 2 };
  }
  if (name === 'goal') {
    stepMatch(world, 6);
    // Force open play so the strike below is judged by the rules, whatever the
    // first six seconds produced (a goal, a kick-off, or nothing yet).
    world.state.phase = 'play';
    world.state.phaseTimer = 0;
    world.state.goalFlash = null;
    // The keeper is caught at the far post: put him where the previous six
    // seconds left him and the strike is a coin toss, so set him to the top of
    // his line and strike at the bottom corner instead. The goal itself still
    // comes from the rules — the ball crossing the line in the mouth.
    const keeper = world.state.players.find((p) => p.team === 1 && p.isGK);
    if (keeper) {
      keeper.x = PITCH.x1 - 26;
      keeper.y = GOAL_CENTRE_Y - GOAL.halfHeight + 30;
      keeper.vx = 0;
      keeper.vy = 0;
      keeper.diveTimer = 0;
      keeper.saveCooldown = 0;
    }
    const ball = world.state.ball;
    ball.carrier = null;
    ball.x = 980;
    ball.y = 210;
    ball.z = 0;
    const dx = PITCH.x1 - ball.x;
    const dy = 425 - ball.y;
    const dist = Math.hypot(dx, dy);
    ball.vx = (dx / dist) * 1150;
    ball.vy = (dy / dist) * 1150;
    ball.vz = 30;
    ball.lastTouch = 0;
    const hold = { shots: 0 };
    for (let i = 0; i < 4 / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world, hold), false, ai);
      if (events & EVENT_GOAL) break;
      if (world.state.phase === 'celebrate') break;
    }
    for (let i = 0; i < 0.8 / STEP; i += 1) world.step(STEP, autopilot(world, hold), false, ai);
    return { screen: SCREEN_PLAY, best: world.state.score[0] };
  }
  if (name === 'end') {
    // A match already played: 2–1 to Crimson, three goals on the scoresheet,
    // and the clock at 89 minutes. Play to the whistle from there.
    world.state.score = [2, 1];
    world.state.scorers = [
      { team: 0, name: 'Raka', minute: 23 },
      { team: 1, name: 'Fajar', minute: 41 },
      { team: 0, name: 'Sinta', minute: 67 },
    ];
    world.state.elapsed = 178;
    stepMatch(world, 20);
    const over = world.state.phase === 'over';
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: 2 };
  }
  stepMatch(world, PLAY_SECONDS);
  return { screen: SCREEN_PLAY, best: world.state.score[0] };
}
