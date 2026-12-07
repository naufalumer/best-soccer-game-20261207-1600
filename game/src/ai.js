// The AI: every player the human does not control. Teammates spread out and make
// runs when their side has the ball; opponents press the carrier and mark
// goal-side when they do not; goalkeepers hold their line and dive at shots.
// One function per player per step, driven by the ball, not by scripted paths.
import { BALL, GOAL, GOAL_CENTRE_Y, PITCH, PLAYER } from './config.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Where this player wants to be when their team has the ball: pushed up the pitch. */
function attackSpot(player, world) {
  const team = player.team;
  const push = team === 0 ? 130 : -130;
  const ball = world.state.ball;
  let x = player.hx + push;
  let y = player.hy;
  if (player.role === 'FW') {
    x = player.hx + push * 1.7;
    y = clamp(ball.y * 0.5 + GOAL_CENTRE_Y * 0.5, PITCH.y0 + 60, PITCH.y1 - 60);
  } else if (player.role === 'MF') {
    x = clamp(ball.x + (team === 0 ? -90 : 90), PITCH.x0 + 80, PITCH.x1 - 80);
    y = clamp(ball.y * 0.6 + GOAL_CENTRE_Y * 0.4, PITCH.y0 + 60, PITCH.y1 - 60);
  }
  return { x: clamp(x, PITCH.x0 + 30, PITCH.x1 - 30), y: clamp(y, PITCH.y0 + 30, PITCH.y1 - 30) };
}

/** Where this player wants to be when the other team has the ball: goal-side. */
function defendSpot(player, world) {
  const ball = world.state.ball;
  const ownGoalX = player.team === 0 ? PITCH.x0 : PITCH.x1;
  const pull = player.team === 0 ? -90 : 90;
  let x = player.hx + pull * 0.6;
  let y = player.hy;
  if (player.role === 'FW') {
    x = clamp(ball.x + (player.team === 0 ? -160 : 160), PITCH.x0 + 60, PITCH.x1 - 60);
    y = clamp(ball.y, PITCH.y0 + 60, PITCH.y1 - 60);
  } else if (player.role === 'MF') {
    x = clamp((ball.x + ownGoalX) / 2, PITCH.x0 + 80, PITCH.x1 - 80);
    y = clamp(ball.y * 0.5 + GOAL_CENTRE_Y * 0.5, PITCH.y0 + 60, PITCH.y1 - 60);
  }
  return { x: clamp(x, PITCH.x0 + 30, PITCH.x1 - 30), y: clamp(y, PITCH.y0 + 30, PITCH.y1 - 30) };
}

function updateGoalkeeper(player, world, dt) {
  const state = world.state;
  const ball = state.ball;
  const ownGoalX = player.team === 0 ? PITCH.x0 : PITCH.x1;
  const lineX = ownGoalX + (player.team === 0 ? 26 : -26);
  const ballComing = ball.carrier === null && Math.hypot(ball.vx, ball.vy) > 480;
  const towardGoal = ballComing && (player.team === 0 ? ball.vx < 0 : ball.vx > 0);
  const close = Math.abs(ball.x - ownGoalX) < 300;
  let tx;
  let ty;
  let speed = PLAYER.goalkeeperSpeed;
  if (towardGoal && close && player.diveTimer <= 0) {
    // Dive at the shot: meet it where it will cross the line.
    player.diveTimer = 0.9;
    const travel = Math.abs((ownGoalX - ball.x) / (ball.vx || 1));
    tx = lineX;
    ty = clamp(ball.y + ball.vy * travel, GOAL_CENTRE_Y - GOAL.halfHeight - 30, GOAL_CENTRE_Y + GOAL.halfHeight + 30);
    speed = PLAYER.diveSpeed;
  } else {
    if (player.diveTimer > 0) player.diveTimer -= dt;
    tx = lineX;
    ty = clamp(ball.y * 0.55 + GOAL_CENTRE_Y * 0.45, GOAL_CENTRE_Y - 90, GOAL_CENTRE_Y + 90);
  }
  world.movePlayer(player, tx, ty, dt, speed);
}

function updateOutfield(player, world, dt, isAttract) {
  const state = world.state;
  const ball = state.ball;
  const carrier = ball.carrier;
  const myTeamHasIt = carrier !== null && carrier.team === player.team;
  const iAmCarrier = carrier === player;

  if (iAmCarrier) {
    // Dribble at the goal; shoot when close and roughly lined up, pass when
    // pressed hard or when a teammate is clearly freer.
    const goalX = world.goalXFor(player.team);
    const goalDist = Math.hypot(goalX - player.x, GOAL_CENTRE_Y - player.y);
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team === player.team) continue;
      nearestFoe = Math.min(nearestFoe, dist(foe, player));
    }
    if (goalDist < 300 && Math.abs(player.y - GOAL_CENTRE_Y) < 150) {
      world.shootBall(player, 0.45 + world.random() * 0.45, GOAL_CENTRE_Y + (world.random() - 0.5) * 70);
      return;
    }
    if (nearestFoe < 26 && world.random() < 0.09) {
      world.passBall(player);
      return;
    }
    const tx = goalX + (player.team === 0 ? -40 : 40);
    const ty = clamp(player.y + (GOAL_CENTRE_Y - player.y) * 0.15, PITCH.y0 + 40, PITCH.y1 - 40);
    world.movePlayer(player, tx, ty, dt, PLAYER.speed * 0.92);
    return;
  }

  // The nearest two outfielders chase a loose ball; the rest hold shape.
  if (carrier === null) {
    const chasers = state.players
      .filter((p) => p.team === player.team && !p.isGK)
      .sort((a, b) => dist(a, ball) - dist(b, ball));
    if (chasers[0] === player || chasers[1] === player) {
      const speed = Math.hypot(ball.vx, ball.vy) > 200
        ? ball.x + ball.vx * 0.25
        : ball.x;
      world.movePlayer(player, speed, ball.y + ball.vy * 0.25, dt, PLAYER.speed);
      return;
    }
    const spot = myTeamHasIt ? attackSpot(player, world) : defendSpot(player, world);
    world.movePlayer(player, spot.x, spot.y, dt, PLAYER.speed * 0.85);
    return;
  }

  if (myTeamHasIt) {
    const spot = attackSpot(player, world);
    world.movePlayer(player, spot.x, spot.y, dt, PLAYER.speed * 0.9);
    return;
  }

  // Defending: the two nearest press the carrier, the rest stay goal-side.
  const pressers = state.players
    .filter((p) => p.team === player.team && !p.isGK)
    .sort((a, b) => dist(a, carrier) - dist(b, carrier));
  if (pressers[0] === player || pressers[1] === player) {
    const leadX = carrier.x + carrier.vx * 0.15;
    const leadY = carrier.y + carrier.vy * 0.15;
    world.movePlayer(player, leadX, leadY, dt, PLAYER.speed * 1.02);
    return;
  }
  const spot = defendSpot(player, world);
  world.movePlayer(player, spot.x, spot.y, dt, PLAYER.speed * 0.85);
}

/**
 * Drive one player for a step. `isAttract` is true on the title screen, where the
 * human's side is AI too; the caller skips the controlled player otherwise.
 */
export function updateAI(world, player, dt, isAttract) {
  if (player.isGK) updateGoalkeeper(player, world, dt);
  else updateOutfield(player, world, dt, isAttract);
}
