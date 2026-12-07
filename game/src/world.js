// World: match state, physics, rules and the fixed-step simulation.
// The human plays the Crimson outfield player nearest the ball (gold ring);
// the goalkeeper is always AI. Screens live in main.js — this module only
// knows the match phases: kickoff, play, celebrate, over.

import {
  PITCH, CENTER, GOAL, GOAL_MOUTH, BALL_RADIUS, MATCH_SECONDS,
  CELEBRATE_SECONDS, KICKOFF_SECONDS, PHYS, TEAMS, STORAGE_KEY, CROWD_COUNT, COLORS,
} from './config.js';
import { makeRng } from './random.js';
import { decide } from './ai.js';

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function readBestGoals() {
  try {
    const v = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  } catch {
    return 0;
  }
}

export function createWorld(seed) {
  const rng = makeRng(seed);

  const state = {
    seed,
    rng,
    dt: 1 / 60,
    phase: 'kickoff', // kickoff | play | celebrate | over
    elapsed: 0,
    score: [0, 0],
    scorers: [], // { team, name, minute }
    goalFlash: -1, // team that just scored, for the banner
    celebrateT: 0,
    kickoffT: KICKOFF_SECONDS,
    kickoffTeam: 0,
    ball: { x: CENTER.x, y: CENTER.y, z: 0, vx: 0, vy: 0, vz: 0, carrier: null, passTarget: null, lastTouch: null },
    players: [],
    controlledId: 4,
    charging: false,
    chargeT: 0,
    runTarget: null, // click-to-run destination for the controlled player
    particles: [], // confetti { x, y, vx, vy, color, life }
    crowd: [],
    bestGoals: readBestGoals(),
  };

  // Crowd dots in the top stand only — the bottom strip holds the HUD.
  for (let i = 0; i < CROWD_COUNT; i += 1) {
    state.crowd.push({
      x: 20 + rng.next() * 1240,
      y: 12 + rng.next() * 62,
      c: rng.pick(COLORS.crowd),
      ph: rng.next() * Math.PI * 2,
    });
  }

  function makePlayers() {
    const list = [];
    TEAMS.forEach((team, ti) => {
      team.players.forEach((def, pi) => {
        list.push({
          id: ti * 5 + pi,
          team: ti,
          name: def.name,
          num: def.num,
          role: def.role,
          x: def.home[0],
          y: def.home[1],
          vx: 0,
          vy: 0,
          home: [def.home[0], def.home[1]],
          stamina: 100,
          face: { x: TEAMS[ti].attackDir, y: 0 },
          pressT: 0, // how long this player has pressed the current carrier
          reactT: PHYS.keeperReactTime,
          saveT: 0, // keeper parry cooldown
          holdT: 0, // keeper hold after a catch
        });
      });
    });
    return list;
  }

  state.players = makePlayers();

  const events = [];
  function emit(type, data) {
    events.push({ type, ...(data || {}) });
  }

  function minute() {
    return Math.min(90, Math.floor(state.elapsed * 0.5) + 1);
  }

  function setupKickoff(team) {
    state.players.forEach((p) => {
      p.x = p.home[0];
      p.y = p.home[1];
      p.vx = 0;
      p.vy = 0;
      p.pressT = 0;
      p.saveT = 0;
      p.holdT = 0;
      p.reactT = PHYS.keeperReactTime;
      p.stamina = 100;
    });
    // The kicking-off forward stands on the centre spot with the ball.
    const fw = state.players[team === 0 ? 4 : 9];
    fw.x = CENTER.x;
    fw.y = CENTER.y;
    state.ball.x = CENTER.x;
    state.ball.y = CENTER.y;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.carrier = fw;
    state.ball.passTarget = null;
    state.ball.lastTouch = fw;
    state.kickoffTeam = team;
    state.kickoffT = KICKOFF_SECONDS;
    state.phase = 'kickoff';
    state.charging = false;
    state.chargeT = 0;
    state.runTarget = null;
    state.controlledId = 4;
  }

  function reset(kickoffTeam = 0) {
    state.elapsed = 0;
    state.score = [0, 0];
    state.scorers = [];
    state.goalFlash = -1;
    state.celebrateT = 0;
    state.particles = [];
    setupKickoff(kickoffTeam);
  }

  function spawnConfetti(goalX) {
    const dir = goalX > CENTER.x ? -1 : 1;
    for (let i = 0; i < 160; i += 1) {
      state.particles.push({
        x: goalX + rng.range(-8, 8),
        y: rng.range(GOAL_MOUTH.top + 6, GOAL_MOUTH.bottom - 6),
        vx: dir * rng.range(40, 260),
        vy: rng.range(-280, -40),
        color: rng.pick(COLORS.confetti),
        life: rng.range(2.0, 3.0),
      });
    }
  }

  function onGoal(scoringTeam) {
    const scorer = state.ball.lastTouch;
    state.score[scoringTeam] += 1;
    state.scorers.push({ team: scoringTeam, name: scorer ? scorer.name : '—', minute: minute() });
    state.goalFlash = scoringTeam;
    state.phase = 'celebrate';
    state.celebrateT = CELEBRATE_SECONDS;
    // The ball freezes where it crossed the line — it must not fly ~600 px
    // past the goal during the 3 s celebration.
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    spawnConfetti(scoringTeam === 0 ? PITCH.x1 : PITCH.x0);
    emit('goal', { team: scoringTeam, scorer: scorer ? scorer.name : null });
  }

  function finish() {
    state.phase = 'over';
    state.charging = false;
    if (state.score[0] > state.bestGoals) {
      state.bestGoals = state.score[0];
      try {
        localStorage.setItem(STORAGE_KEY, String(state.bestGoals));
      } catch { /* storage is a nicety, not a requirement */ }
    }
    emit('whistle', { n: 3 });
  }

  function shootAt(p, targetX, targetY, frac) {
    const dx = targetX - state.ball.x;
    const dy = targetY - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = PHYS.shotMinSpeed + (PHYS.shotMaxSpeed - PHYS.shotMinSpeed) * frac;
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.ball.vz = PHYS.shotRiseMin + (PHYS.shotRiseMax - PHYS.shotRiseMin) * frac;
    state.ball.carrier = null;
    state.ball.passTarget = null;
    state.ball.lastTouch = p;
    state.ball.x += (dx / len) * 12;
    state.ball.y += (dy / len) * 12;
    emit('kick', { power: frac });
  }

  // Shoot toward the opponent goal, aiming at the far corner from where the
  // shooter stands. aimErr nudges the target up/down (AI wobble, or the
  // human's move keys while charging).
  function doShoot(p, frac, aimErr) {
    const oppGoalX = p.team === 0 ? PITCH.x1 : PITCH.x0;
    const beyond = oppGoalX + (p.team === 0 ? 18 : -18);
    let aimY = CENTER.y + (CENTER.y - p.y) * 0.8 + (aimErr || 0);
    aimY = clamp(aimY, GOAL_MOUTH.top + 12, GOAL_MOUTH.bottom - 12);
    shootAt(p, beyond, aimY, frac);
  }

  function doPass(p) {
    const dir = p.team === 0 ? 1 : -1;
    const oppGoalX = p.team === 0 ? PITCH.x1 : PITCH.x0;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== p.team || mate === p) continue;
      const d = dist(p.x, p.y, mate.x, mate.y);
      let nearestFoe = Infinity;
      for (const foe of state.players) {
        if (foe.team === p.team) continue;
        nearestFoe = Math.min(nearestFoe, dist(mate.x, mate.y, foe.x, foe.y));
      }
      const forward = ((mate.x - p.x) * dir) / (PITCH.x1 - PITCH.x0);
      let score = forward * 0.9 + Math.min(nearestFoe, 300) * 0.008 - d * 0.0025;
      if (mate.role === 'GK') score -= 2; // only as a last resort
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return;
    const lead = 0.25;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * PHYS.passSpeed;
    state.ball.vy = (dy / len) * PHYS.passSpeed;
    state.ball.vz = PHYS.passRise;
    state.ball.carrier = null;
    state.ball.passTarget = best;
    state.ball.lastTouch = p;
    emit('kick', { power: 0.3 });
  }

  function trapBall(p) {
    state.ball.carrier = p;
    state.ball.passTarget = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.z = 0;
    if (p.role === 'GK') p.holdT = PHYS.keeperHoldTime;
  }

  function movePlayer(p, mx, my, sprint, maxSpeed, dt) {
    const wantSprint = sprint && p.stamina > 1;
    let speed = maxSpeed;
    if (state.ball.carrier === p) speed *= PHYS.dribbleMult;
    if (wantSprint) speed *= PHYS.sprintMult;
    const tvx = mx * speed;
    const tvy = my * speed;
    const k = Math.min(1, PHYS.accel * dt);
    p.vx += (tvx - p.vx) * k;
    p.vy += (tvy - p.vy) * k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x0 + 12, PITCH.x1 - 12);
    p.y = clamp(p.y, PITCH.y0 + 12, PITCH.y1 - 12);
    if (Math.hypot(p.vx, p.vy) > 20) {
      const len = Math.hypot(p.vx, p.vy);
      p.face.x = p.vx / len;
      p.face.y = p.vy / len;
    }
    if (wantSprint && Math.hypot(mx, my) > 0) {
      p.stamina = Math.max(0, p.stamina - PHYS.sprintDrain * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + PHYS.sprintRegen * dt);
    }
  }

  function updateControlled() {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 0 || p.role === 'GK') continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) state.controlledId = best.id;
  }

  function stepPlay(dt, frame, autoAll) {
    state.elapsed += dt;
    if (state.elapsed >= MATCH_SECONDS) {
      state.elapsed = MATCH_SECONDS;
      finish();
      return;
    }

    updateControlled();
    const controlled = state.players[state.controlledId];

    // ---- Human control (or AI when the whole match is autopilot). ----
    if (!autoAll) {
      if (frame.moveTarget) state.runTarget = frame.moveTarget;
      let mx = frame.move.x;
      let my = frame.move.y;
      if ((mx === 0 && my === 0) && state.runTarget) {
        const dx = state.runTarget.x - controlled.x;
        const dy = state.runTarget.y - controlled.y;
        const d = Math.hypot(dx, dy);
        if (d < 10) {
          state.runTarget = null;
        } else {
          mx = dx / d;
          my = dy / d;
        }
      }
      movePlayer(controlled, mx, my, frame.sprint, PHYS.playerSpeed, dt);
      if (state.ball.carrier === controlled) {
        if (frame.shootHeld) {
          state.charging = true;
          state.chargeT = Math.min(state.chargeT + dt, PHYS.chargeTime);
        }
        if (frame.shootReleased && state.charging) {
          doShoot(controlled, state.chargeT / PHYS.chargeTime, frame.move.y * 50);
          state.charging = false;
          state.chargeT = 0;
        }
        if (frame.passPressed) doPass(controlled);
      } else if (state.charging) {
        state.charging = false;
        state.chargeT = 0;
      }
    }

    // ---- AI for everyone else (everyone, in autopilot). ----
    for (const p of state.players) {
      if (!autoAll && p === controlled) continue;
      // The keeper holds a catch before distributing it.
      if (p.role === 'GK' && state.ball.carrier === p) {
        if (p.holdT > 0) {
          p.holdT -= dt;
          movePlayer(p, 0, 0, false, PHYS.playerSpeed, dt);
          continue;
        }
        doPass(p);
        continue;
      }
      const d = decide(state, p);
      if (d.shootFrac !== null && d.shootFrac !== undefined && state.ball.carrier === p) {
        doShoot(p, d.shootFrac, d.shootAimErr);
        continue;
      }
      if (d.pass && state.ball.carrier === p) {
        doPass(p);
        continue;
      }
      movePlayer(p, d.mx, d.my, d.sprint, d.speed, dt);
    }

    // ---- Keep players from standing inside each other. ----
    for (let i = 0; i < state.players.length; i += 1) {
      for (let j = i + 1; j < state.players.length; j += 1) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 24) {
          const push = (24 - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    // ---- Ball: attached to its carrier, or free physics. ----
    const ball = state.ball;
    if (ball.carrier) {
      const c = ball.carrier;
      ball.x = c.x + c.face.x * 12;
      ball.y = c.y + c.face.y * 12;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      // Steals: an opponent pressed against the carrier wins it.
      for (const foe of state.players) {
        if (foe.team === c.team) continue;
        if (dist(foe.x, foe.y, c.x, c.y) < PHYS.stealRadius) {
          foe.pressT += dt;
          if (foe.pressT >= PHYS.stealTime) {
            foe.pressT = 0;
            ball.carrier = null;
            const ang = rng.next() * Math.PI * 2;
            ball.vx = Math.cos(ang) * 200;
            ball.vy = Math.sin(ang) * 200;
            ball.vz = 80;
            ball.x = c.x + Math.cos(ang) * 16;
            ball.y = c.y + Math.sin(ang) * 16;
            emit('steal', { by: foe.name });
            break;
          }
        } else {
          foe.pressT = Math.max(0, foe.pressT - dt * 2);
        }
      }
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= PHYS.ballGravity * dt;
    if (ball.z < 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 60 ? -ball.vz * 0.35 : 0;
    }
    const damp = Math.exp(-PHYS.ballFriction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    const speed = Math.hypot(ball.vx, ball.vy);

    // ---- Goal lines first, walls everywhere else (futsal boards). ----
    if (ball.x - BALL_RADIUS < PITCH.x0) {
      if (ball.y > GOAL_MOUTH.top && ball.y < GOAL_MOUTH.bottom && ball.z < GOAL.crossbar) {
        onGoal(1); // crossed the left line: Azure scores
        return;
      }
      ball.x = PITCH.x0 + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.6;
    } else if (ball.x + BALL_RADIUS > PITCH.x1) {
      if (ball.y > GOAL_MOUTH.top && ball.y < GOAL_MOUTH.bottom && ball.z < GOAL.crossbar) {
        onGoal(0); // crossed the right line: Crimson scores
        return;
      }
      ball.x = PITCH.x1 - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
    if (ball.y - BALL_RADIUS < PITCH.y0) {
      ball.y = PITCH.y0 + BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * 0.6;
    } else if (ball.y + BALL_RADIUS > PITCH.y1) {
      ball.y = PITCH.y1 - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }

    // ---- Keeper parry: fast ball, close to the keeper, heading at goal.
    // The cooldown ticks down for every keeper every step, including while
    // it is active — otherwise a parry would freeze the keeper forever.
    for (const p of state.players) {
      if (p.role === 'GK') p.saveT = Math.max(0, p.saveT - dt);
    }
    for (const p of state.players) {
      if (p.role !== 'GK' || p.saveT > 0) continue;
      if (speed <= PHYS.trapSpeed) continue;
      const myGoalX = p.team === 0 ? PITCH.x0 : PITCH.x1;
      const headingAtGoal = (p.team === 0 && ball.vx < 0) || (p.team === 1 && ball.vx > 0);
      if (!headingAtGoal) continue;
      if (dist(p.x, p.y, ball.x, ball.y) < PHYS.keeperParryRadius) {
        // Parry it back the way it came, with a sideways spread: reversing
        // the incoming direction guarantees the ball goes upfield, never
        // into the keeper's own net (an angle built off the keeper's
        // position can point goalwards when the ball is beside him).
        const incoming = Math.atan2(ball.vy, ball.vx);
        const out = incoming + Math.PI + (rng.next() - 0.5) * 1.2;
        ball.vx = Math.cos(out) * 320;
        ball.vy = Math.sin(out) * 320;
        ball.vz = 200;
        ball.x = p.x + Math.cos(out) * 26;
        ball.y = p.y + Math.sin(out) * 26;
        p.saveT = PHYS.keeperParryCooldown;
        emit('save', { by: p.name });
      }
    }

    // ---- Trapping and pass reception. ----
    if (ball.passTarget) {
      if (dist(ball.passTarget.x, ball.passTarget.y, ball.x, ball.y) < PHYS.passTrapRadius) {
        trapBall(ball.passTarget);
        return;
      }
      if (speed < 120) ball.passTarget = null; // a dead pass is anyone's ball
    }
    if (speed < PHYS.trapSpeed) {
      let best = null;
      let bestD = PHYS.trapRadius;
      for (const p of state.players) {
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best) {
        trapBall(best);
        return;
      }
    }

    // ---- Fast ball meets a body: it deflects, it does not go through. ----
    if (speed >= PHYS.trapSpeed) {
      for (const p of state.players) {
        if (p.role === 'GK') continue;
        if (ball.passTarget === p) continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < 16 && d > 0.01) {
          const nx = (ball.x - p.x) / d;
          const ny = (ball.y - p.y) / d;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx = (ball.vx - 2 * dot * nx) * 0.55;
            ball.vy = (ball.vy - 2 * dot * ny) * 0.55;
            ball.vz += 60;
            ball.x = p.x + nx * 17;
            ball.y = p.y + ny * 17;
          }
          break;
        }
      }
    }
  }

  function updateParticles(dt) {
    for (const pt of state.particles) {
      pt.vy += 500 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0 && pt.y < PITCH.y1 + 80);
  }

  function step(dt, frame, autoAll) {
    state.dt = dt;
    updateParticles(dt);
    if (state.phase === 'kickoff') {
      state.kickoffT -= dt;
      // Everyone drifts to their formation spot during the countdown.
      for (const p of state.players) {
        const k = Math.min(1, dt * 4);
        p.x += (p.home[0] - p.x) * k;
        p.y += (p.home[1] - p.y) * k;
      }
      const fw = state.players[state.kickoffTeam === 0 ? 4 : 9];
      fw.x = CENTER.x;
      fw.y = CENTER.y;
      state.ball.x = CENTER.x;
      state.ball.y = CENTER.y;
      if (state.kickoffT <= 0) {
        state.phase = 'play';
        emit('whistle', { n: 1 });
      }
      return;
    }
    if (state.phase === 'play') {
      stepPlay(dt, frame, autoAll);
      return;
    }
    if (state.phase === 'celebrate') {
      state.celebrateT -= dt;
      if (state.celebrateT <= 0) {
        // The conceding team kicks off.
        setupKickoff(1 - state.goalFlash);
      }
    }
    // phase 'over': frozen, only confetti still falls.
  }

  function takeEvents() {
    return events.splice(0, events.length);
  }

  setupKickoff(0);

  return { state, step, reset, takeEvents, minute };
}
