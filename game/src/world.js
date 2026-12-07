// The match itself: players, ball, clock, goals and the rules that decide them.
// Everything here is deterministic given the seed: the same seed and the same
// inputs play the same match. The renderer only reads `state`; the AI lives in
// ai.js and drives every player the human does not control.
import { BALL, GOAL, GOAL_CENTRE_Y, MATCH_SECONDS, MINUTES_PER_SECOND, PITCH, PLAYER, STEP, TEAM } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_WHISTLE = 8;

const CELEBRATE_SECONDS = 3;
const KICKOFF_SECONDS = 1.1;

function makePlayers() {
  const players = [];
  let id = 0;
  for (const [key, team] of [['crimson', TEAM.crimson], ['azure', TEAM.azure]]) {
    for (const def of team.players) {
      players.push({
        id: id++,
        team: key === 'crimson' ? 0 : 1,
        role: def.role,
        name: def.name,
        number: def.number,
        x: def.x,
        y: def.y,
        hx: def.x,
        hy: def.y,
        vx: 0,
        vy: 0,
        face: team.attacks === 1 ? 0 : Math.PI,
        stamina: 100,
        isGK: def.role === 'GK',
        stealBuild: 0,
        stealCooldown: 0,
        saveCooldown: 0,
        holdTimer: 0,
        diveTimer: 0,
        tx: def.x, // AI move target
        ty: def.y,
        speed: PLAYER.speed,
      });
    }
  }
  return players;
}

export function createWorld(random) {
  const state = {
    elapsed: 0,
    phase: 'kickoff',
    phaseTimer: KICKOFF_SECONDS,
    score: [0, 0],
    scorers: [],
    ball: { x: 640, y: 380, z: 0, vx: 0, vy: 0, vz: 0, carrier: null, lastTouch: 0 },
    players: makePlayers(),
    controlledId: 3, // Sinta, Crimson midfield, kicks off
    charge: 0,
    charging: false,
    goalFlash: null,
    crowd: 0.25,
    kickoffTeam: 0,
    bestGoals: 0,
  };

  function controlled() {
    return state.players[state.controlledId];
  }

  function teamOf(player) {
    return player.team === 0 ? TEAM.crimson : TEAM.azure;
  }

  function goalXFor(team) {
    // The goal `team` attacks: Crimson attacks right (x1), Azure attacks left (x0).
    return team === 0 ? PITCH.x1 : PITCH.x0;
  }

  function resetPositions(kickoffTeam) {
    for (const player of state.players) {
      player.x = player.hx;
      player.y = player.hy;
      player.vx = 0;
      player.vy = 0;
      player.stamina = 100;
      player.stealBuild = 0;
      player.stealCooldown = 0;
      player.saveCooldown = 0;
      player.holdTimer = 0;
      player.diveTimer = 0;
      player.face = teamOf(player).attacks === 1 ? 0 : Math.PI;
    }
    const kickers = state.players.filter((p) => p.team === kickoffTeam && !p.isGK);
    const mid = kickers.find((p) => p.role === 'MF');
    const fwd = kickers.find((p) => p.role === 'FW');
    if (mid && fwd) {
      mid.x = 640 - 26;
      mid.y = 380;
      fwd.x = 640 + 26;
      fwd.y = 380;
    }
    state.ball.x = 640;
    state.ball.y = 380;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.carrier = null;
    state.ball.lastTouch = kickoffTeam;
    state.controlledId = kickoffTeam === 0 ? mid.id : state.players.find((p) => p.team === 0 && p.role === 'MF').id;
    state.charge = 0;
    state.charging = false;
  }

  function reset() {
    state.elapsed = 0;
    state.score = [0, 0];
    state.scorers = [];
    state.goalFlash = null;
    state.crowd = 0.25;
    state.kickoffTeam = 0;
    resetPositions(0);
    state.phase = 'kickoff';
    state.phaseTimer = KICKOFF_SECONDS;
  }

  function minute() {
    return Math.min(90, Math.floor(state.elapsed * MINUTES_PER_SECOND) + 1);
  }

  function halfLabel() {
    if (state.phase === 'over') return 'FULL TIME';
    return minute() <= 45 ? '1ST HALF' : '2ND HALF';
  }

  function movePlayer(player, tx, ty, dt, maxSpeed) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      player.vx *= Math.max(0, 1 - 8 * dt);
      player.vy *= Math.max(0, 1 - 8 * dt);
    } else {
      const wantX = (dx / dist) * maxSpeed;
      const wantY = (dy / dist) * maxSpeed;
      player.vx += (wantX - player.vx) * Math.min(1, (PLAYER.accel / maxSpeed) * dt);
      player.vy += (wantY - player.vy) * Math.min(1, (PLAYER.accel / maxSpeed) * dt);
      player.face = Math.atan2(dy, dx);
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(PITCH.x0 - 8, Math.min(PITCH.x1 + 8, player.x));
    player.y = Math.max(PITCH.y0 - 8, Math.min(PITCH.y1 + 8, player.y));
  }

  function looseBall(vx, vy, vz, lastTouch) {
    state.ball.carrier = null;
    state.ball.vx = vx;
    state.ball.vy = vy;
    state.ball.vz = vz;
    state.ball.lastTouch = lastTouch;
  }

  function shootBall(player, charge, aimY) {
    const targetX = goalXFor(player.team);
    const dx = targetX - state.ball.x;
    const dy = (aimY ?? GOAL_CENTRE_Y) - state.ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = BALL.shotMinSpeed + charge * (BALL.shotMaxSpeed - BALL.shotMinSpeed);
    const spread = (random() - 0.5) * 14;
    const ax = dx / dist;
    const ay = dy / dist;
    const px = -ay;
    const py = ax;
    looseBall(
      (ax * speed) + px * spread,
      (ay * speed) + py * spread,
      40 + charge * BALL.shotRise,
      player.team,
    );
    return EVENT_KICK;
  }

  function passBall(player) {
    const mates = state.players.filter((p) => p.team === player.team && p.id !== player.id && !p.isGK);
    if (mates.length === 0) return 0;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const dx = mate.x - player.x;
      const dy = mate.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      const forward = player.team === 0 ? dx / dist : -dx / dist;
      let nearestFoe = Infinity;
      for (const foe of state.players) {
        if (foe.team === player.team) continue;
        nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - mate.x, foe.y - mate.y));
      }
      const score = forward * 60 + Math.min(nearestFoe, 220) * 0.35 - dist * 0.12;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return 0;
    const leadX = best.x + best.vx * 0.22;
    const leadY = best.y + best.vy * 0.22;
    const dx = leadX - state.ball.x;
    const dy = leadY - state.ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    looseBall((dx / dist) * BALL.passSpeed, (dy / dist) * BALL.passSpeed, 0, player.team);
    return EVENT_KICK;
  }

  function scoreGoal(team, scorer) {
    state.score[team] += 1;
    state.scorers.push({ team, name: scorer ? scorer.name : '—', minute: minute() });
    state.goalFlash = { team, scorer: scorer ? scorer.name : '—', minute: minute() };
    state.crowd = 1;
    state.kickoffTeam = 1 - team; // the team that conceded kicks off
    state.phase = 'celebrate';
    state.phaseTimer = CELEBRATE_SECONDS;
    state.charge = 0;
    state.charging = false;
    return EVENT_GOAL;
  }

  function checkGoalAndWalls() {
    const ball = state.ball;
    const inMouth = ball.y > GOAL_CENTRE_Y - GOAL.halfHeight && ball.y < GOAL_CENTRE_Y + GOAL.halfHeight;
    if (ball.x - BALL.radius < PITCH.x0) {
      // The left goal is the one Crimson defends, so a ball crossing it is Azure's goal.
      if (inMouth && ball.z < GOAL.crossbar) {
        const scorer = ball.lastTouch === 1 ? nearestScorer(1) : null;
        return scoreGoal(1, scorer);
      }
      ball.x = PITCH.x0 + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
    } else if (ball.x + BALL.radius > PITCH.x1) {
      // The right goal is the one Azure defends, so a ball crossing it is Crimson's goal.
      if (inMouth && ball.z < GOAL.crossbar) {
        const scorer = ball.lastTouch === 0 ? nearestScorer(0) : null;
        return scoreGoal(0, scorer);
      }
      ball.x = PITCH.x1 - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
    if (ball.y - BALL.radius < PITCH.y0) {
      ball.y = PITCH.y0 + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    } else if (ball.y + BALL.radius > PITCH.y1) {
      ball.y = PITCH.y1 - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    return 0;
  }

  function nearestScorer(team) {
    let best = null;
    let bestDist = Infinity;
    for (const player of state.players) {
      if (player.team !== team || player.isGK) continue;
      const d = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    return best;
  }

  function trySave(dt) {
    // A goalkeeper parries a fast ball heading for their goal that reaches them:
    // slow balls are trapped instead (see tryTrap), so this only answers shots.
    const ball = state.ball;
    if (ball.carrier) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed <= BALL.trapSpeed) return;
    for (const gk of state.players) {
      if (!gk.isGK) continue;
      if (gk.saveCooldown > 0) {
        gk.saveCooldown -= dt;
        continue;
      }
      const towardGoal = gk.team === 0 ? ball.vx < 0 : ball.vx > 0;
      if (!towardGoal) continue;
      const d = Math.hypot(gk.x - ball.x, gk.y - ball.y);
      if (d < 24) {
        gk.saveCooldown = 0.6;
        const out = gk.team === 0 ? 1 : -1;
        const side = (random() - 0.5) * 2;
        looseBall(out * speed * 0.55, side * 320, 130, gk.team);
        return;
      }
    }
  }

  function tryTrap() {
    const ball = state.ball;
    if (ball.carrier) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL.trapSpeed) return;
    let best = null;
    let bestDist = Infinity;
    for (const player of state.players) {
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      const reach = player.isGK ? BALL.controlRadius + 6 : BALL.controlRadius;
      if (d < reach && d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best) {
      ball.carrier = best;
      ball.lastTouch = best.team;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      if (best.isGK) best.holdTimer = 0.7;
    }
  }

  function trySteal(dt) {
    const ball = state.ball;
    const carrier = ball.carrier;
    if (!carrier) return;
    for (const foe of state.players) {
      if (foe.team === carrier.team) continue;
      if (foe.stealCooldown > 0) {
        foe.stealCooldown -= dt;
        continue;
      }
      const d = Math.hypot(foe.x - carrier.x, foe.y - carrier.y);
      if (d < PLAYER.radius + 6) {
        foe.stealBuild += dt;
        if (foe.stealBuild >= PLAYER.stealSeconds) {
          foe.stealBuild = 0;
          foe.stealCooldown = PLAYER.stealCooldown;
          const away = Math.atan2(carrier.y - foe.y, carrier.x - foe.x);
          looseBall(Math.cos(away) * 260, Math.sin(away) * 260, 0, foe.team);
          return;
        }
      } else {
        foe.stealBuild = Math.max(0, foe.stealBuild - dt * 2);
      }
    }
  }

  function updateControlled(dt, ctrl) {
    const player = controlled();
    if (!player) return 0;
    let events = 0;
    const sprinting = ctrl.sprint && player.stamina > PLAYER.staminaMinSprint && (ctrl.mx !== 0 || ctrl.my !== 0);
    if (sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt);
    const maxSpeed = sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
    let tx;
    let ty;
    if (ctrl.mx !== 0 || ctrl.my !== 0) {
      tx = player.x + ctrl.mx * 60;
      ty = player.y + ctrl.my * 60;
      player.tx = tx;
      player.ty = ty;
    } else if (ctrl.moveTarget) {
      tx = ctrl.moveTarget.x;
      ty = ctrl.moveTarget.y;
      player.tx = tx;
      player.ty = ty;
    } else {
      tx = player.tx;
      ty = player.ty;
    }
    movePlayer(player, tx, ty, dt, maxSpeed);
    const carrier = state.ball.carrier === player;
    if (carrier && ctrl.shootHeld) {
      state.charging = true;
      state.charge = Math.min(1, state.charge + dt / 0.7);
    } else if (state.charging && ctrl.shootReleased) {
      const aimY = GOAL_CENTRE_Y + (ctrl.my || 0) * 46;
      events |= shootBall(player, Math.max(0.25, state.charge), aimY);
      state.charging = false;
      state.charge = 0;
    } else if (!ctrl.shootHeld) {
      state.charging = false;
      state.charge = 0;
    }
    if (carrier && ctrl.pass) {
      events |= passBall(player);
      state.charging = false;
      state.charge = 0;
    }
    return events;
  }

  function chooseControlled() {
    // The human plays the outfield teammate nearest the ball; the goalkeeper is
    // always AI. A switch needs a clearly nearer teammate, so the ring does not
    // flicker between two players mid-chase.
    const ball = state.ball;
    let best = null;
    let bestDist = Infinity;
    for (const player of state.players) {
      if (player.team !== 0 || player.isGK) continue;
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (!best) return;
    const current = controlled();
    if (!current) {
      state.controlledId = best.id;
      return;
    }
    const currentDist = Math.hypot(current.x - ball.x, current.y - ball.y);
    const possessionChanged = ball.lastTouch !== 0 && currentDist > 240;
    if (best.id !== current.id && (bestDist < currentDist - 40 || possessionChanged)) {
      state.controlledId = best.id;
      state.charge = 0;
      state.charging = false;
    }
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.carrier) {
      const c = ball.carrier;
      ball.x = c.x + Math.cos(c.face) * 16;
      ball.y = c.y + Math.sin(c.face) * 16;
      ball.z = 0;
      ball.vx = c.vx;
      ball.vy = c.vy;
      return;
    }
    const damp = Math.exp(-BALL.friction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz !== 0) {
      ball.vz -= BALL.gravity * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = Math.abs(ball.vz) > 70 ? -ball.vz * 0.4 : 0;
      }
    }
  }

  function step(dt, ctrl, attract, aiUpdate) {
    let events = 0;
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        events |= EVENT_WHISTLE;
      }
      return events;
    }
    if (state.phase === 'celebrate') {
      state.phaseTimer -= dt;
      state.crowd = Math.max(0.25, state.crowd - dt * 0.15);
      // The ball rests in the net while the crowd celebrates; it does not fly on.
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.ball.vz = 0;
      state.ball.z = 0;
      if (state.phaseTimer <= 0) {
        state.goalFlash = null;
        if (state.elapsed >= MATCH_SECONDS) {
          state.phase = 'over';
          events |= EVENT_FULLTIME | EVENT_WHISTLE;
        } else {
          resetPositions(state.kickoffTeam);
          state.phase = 'kickoff';
          state.phaseTimer = KICKOFF_SECONDS;
        }
      }
      return events;
    }
    if (state.phase === 'over') return events;

    // Play phase.
    state.elapsed += dt;
    state.crowd = Math.max(0.25, state.crowd - dt * 0.05);
    if (attract) {
      chooseControlled();
      for (const player of state.players) aiUpdate(player, dt, true);
    } else {
      if (ctrl) events |= updateControlled(dt, ctrl);
      chooseControlled();
      for (const player of state.players) {
        if (player.id === state.controlledId) continue;
        aiUpdate(player, dt, false);
      }
    }
    stepBall(dt);
    trySave(dt);
    tryTrap();
    trySteal(dt);
    events |= checkGoalAndWalls();
    // Goalkeeper distribution: a keeper who caught the ball rolls it out.
    for (const player of state.players) {
      if (player.isGK && state.ball.carrier === player) {
        player.holdTimer -= dt;
        if (player.holdTimer <= 0) events |= passBall(player);
      }
    }
    if (state.phase === 'play' && state.elapsed >= MATCH_SECONDS) {
      state.phase = 'over';
      events |= EVENT_FULLTIME | EVENT_WHISTLE;
    }
    return events;
  }

  return {
    state,
    random,
    reset,
    resetPositions,
    step,
    minute,
    halfLabel,
    controlled,
    teamOf,
    goalXFor,
    movePlayer,
    shootBall,
    passBall,
    looseBall,
    chooseControlled,
  };
}
