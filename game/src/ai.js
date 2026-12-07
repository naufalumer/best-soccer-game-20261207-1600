// AI for every player the human is not controlling: teammates spread and
// make runs, opponents press the carrier and mark goal-side, and the keeper
// holds his line tracking the ball and dives at shots.
//
// decide(state, p) returns what the player wants this step:
//   { mx, my }  normalised move direction (0,0 to stand still)
//   sprint      whether to sprint (stamina still applies in world.js)
//   speed       max speed this step (keepers dive faster than they track)
//   shootFrac   null, or 0..1 charge fraction to shoot with right now
//   shootAimErr aim wobble in px, applied by world.js
//   pass        whether to pass to the best-placed teammate right now

import { PITCH, CENTER, GOAL_MOUTH, PHYS } from './config.js';

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function toward(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return { mx: 0, my: 0 };
  return { mx: dx / len, my: dy / len };
}

function idle() {
  return { mx: 0, my: 0, sprint: false, speed: PHYS.playerSpeed, shootFrac: null, shootAimErr: 0, pass: false };
}

export function decide(state, p) {
  const ball = state.ball;
  const myGoalX = p.team === 0 ? PITCH.x0 : PITCH.x1;
  const oppGoalX = p.team === 0 ? PITCH.x1 : PITCH.x0;
  const dir = p.team === 0 ? 1 : -1; // attack direction along x
  const out = idle();

  // ---- Goalkeeper: hold the line, track the ball, dive at shots. ----
  if (p.role === 'GK') {
    const lineX = myGoalX + (p.team === 0 ? 20 : -20);
    // Track the ball's height with a half-hearted follow, clamped near the
    // middle: a keeper glued to the ball's line is unbeatable, and one glued
    // to the centre never saves anything.
    let targetY = CENTER.y + (ball.y - CENTER.y) * 0.45;
    targetY = Math.max(CENTER.y - 70, Math.min(CENTER.y + 70, targetY));
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const ballToGoal = Math.abs(ball.x - myGoalX);
    const incoming = !ball.carrier && ballSpeed > 600 && ballToGoal < PHYS.keeperShotTrigger
      && Math.sign(ball.vx) === -dir; // moving toward the goal I defend
    if (incoming) {
      if (p.reactT > 0) {
        // Frozen for a beat: a keeper who reacts instantly saves everything.
        // state.dt is the fixed step world.js is running, so this counts
        // down in real step time rather than assuming a frame rate.
        p.reactT -= state.dt || 1 / 60;
        out.mx = 0;
        out.my = 0;
        return out;
      }
      // Dive at where the ball will cross the line, not where it is now.
      const t = ball.vx !== 0 ? (myGoalX - ball.x) / ball.vx : 0;
      const crossY = ball.y + ball.vy * Math.max(0, t);
      out.speed = PHYS.keeperDiveSpeed;
      const mv = toward(p, { x: lineX, y: Math.max(GOAL_MOUTH.top - 6, Math.min(GOAL_MOUTH.bottom + 6, crossY)) });
      out.mx = mv.mx;
      out.my = mv.my;
      return out;
    }
    p.reactT = PHYS.keeperReactTime;
    // Slow loose ball near my goal: come and claim it.
    if (!ball.carrier && ballSpeed < PHYS.trapSpeed && dist(p, ball) < 130) {
      out.speed = PHYS.keeperTrackSpeed;
      const mv = toward(p, ball);
      out.mx = mv.mx;
      out.my = mv.my;
      return out;
    }
    out.speed = PHYS.keeperTrackSpeed;
    const mv = toward(p, { x: lineX, y: targetY });
    // Ease in: do not jitter when already on the spot.
    if (Math.abs(p.y - targetY) < 4 && Math.abs(p.x - lineX) < 4) {
      out.mx = 0;
      out.my = 0;
    } else {
      out.mx = mv.mx;
      out.my = mv.my;
    }
    return out;
  }

  const carrier = ball.carrier;
  const myTeamHasBall = carrier && carrier.team === p.team;
  const mates = state.players.filter((q) => q.team === p.team && q !== p);
  const foes = state.players.filter((q) => q.team !== p.team);

  // ---- I have the ball: dribble at goal, shoot in range, pass if pressed.
  if (carrier === p) {
    const goalDist = Math.hypot(oppGoalX - p.x, CENTER.y - p.y);
    if (goalDist < PHYS.aiShootRange) {
      out.shootFrac = 0.55;
      out.shootAimErr = (state.rng.next() - 0.5) * 2 * PHYS.aiShootError;
      return out;
    }
    const nearestFoe = foes.reduce((best, q) => (dist(q, p) < dist(best, p) ? q : best), foes[0]);
    if (nearestFoe && dist(nearestFoe, p) < 34) {
      out.pass = true;
      return out;
    }
    // Dribble at the goal with a gentle weave so the run reads as a run.
    const weave = Math.sin(state.elapsed * 1.3 + p.id * 1.7) * 46;
    const mv = toward(p, { x: oppGoalX - dir * 30, y: CENTER.y + weave });
    out.mx = mv.mx;
    out.my = mv.my;
    out.sprint = dist(p, { x: oppGoalX, y: CENTER.y }) < 420;
    return out;
  }

  // ---- My team has the ball: spread out and make runs ahead of it.
  if (myTeamHasBall) {
    const spot = {
      x: p.home[0] + dir * 150,
      y: p.home[1] + (carrier.y > CENTER.y ? -70 : 70) * (p.role === 'DF' ? 0.4 : 1),
    };
    const mv = toward(p, spot);
    if (dist(p, spot) > 26) {
      out.mx = mv.mx;
      out.my = mv.my;
    }
    return out;
  }

  // ---- Loose ball: the nearest outfield player chases it.
  if (!carrier) {
    const chasers = state.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a, ball) - dist(b, ball));
    if (chasers[0] === p) {
      const mv = toward(p, ball);
      out.mx = mv.mx;
      out.my = mv.my;
      out.sprint = dist(p, ball) > 200;
      return out;
    }
    // Everyone else drops goal-side of their mark.
    const mark = { x: (myGoalX + p.home[0]) / 2, y: p.home[1] };
    const mv = toward(p, mark);
    if (dist(p, mark) > 20) {
      out.mx = mv.mx;
      out.my = mv.my;
    }
    return out;
  }

  // ---- Defending: the nearest two press the carrier, the rest mark.
  const pressers = state.players
    .filter((q) => q.team === p.team && q.role !== 'GK')
    .sort((a, b) => dist(a, carrier) - dist(b, carrier));
  if (pressers[0] === p || pressers[1] === p) {
    const mv = toward(p, carrier);
    out.mx = mv.mx;
    out.my = mv.my;
    out.sprint = dist(p, carrier) > 120;
    return out;
  }
  // Mark goal-side: stand between my goal and the nearest opposing attacker.
  const attackers = foes.filter((q) => q.role !== 'GK').sort((a, b) => dist(a, { x: myGoalX, y: CENTER.y }) - dist(b, { x: myGoalX, y: CENTER.y }));
  const markTarget = attackers[0] || carrier;
  const spot = {
    x: myGoalX + (markTarget.x - myGoalX) * 0.55,
    y: CENTER.y + (markTarget.y - CENTER.y) * 0.55,
  };
  const mv = toward(p, spot);
  if (dist(p, spot) > 18) {
    out.mx = mv.mx;
    out.my = mv.my;
  }
  return out;
}
