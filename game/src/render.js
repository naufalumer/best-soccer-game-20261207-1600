// Rendering: pitch, stands and crowd, players, ball, HUD and screens.
// Everything is drawn on one 1280x720 canvas; the page scales it to fit.
// The crowd lives only in the top strip — the bottom strip stays clear for
// the stamina bar and the controls hint.

import { CANVAS, PITCH, CENTER, GOAL, GOAL_MOUTH, BALL_RADIUS, COLORS, TEAMS, PHYS } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Surround.
  ctx.fillStyle = '#274d2e';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // Mowing stripes.
  const stripeW = (PITCH.x1 - PITCH.x0) / 12;
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.pitchA : COLORS.pitchB;
    ctx.fillRect(PITCH.x0 + i * stripeW, PITCH.y0, stripeW + 1, PITCH.y1 - PITCH.y0);
  }
  // Stands: top strip holds the crowd, bottom strip holds the HUD.
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 0, CANVAS.width, PITCH.y0 - 8);
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, PITCH.y1 + 8, CANVAS.width, CANVAS.height - PITCH.y1 - 8);
  ctx.strokeStyle = COLORS.standLine;
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, CANVAS.width, PITCH.y0 - 8);
  ctx.strokeRect(0, PITCH.y1 + 8, CANVAS.width, CANVAS.height - PITCH.y1 - 8);

  // Lines.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x0, PITCH.y0, PITCH.x1 - PITCH.x0, PITCH.y1 - PITCH.y0);
  ctx.beginPath();
  ctx.moveTo(CENTER.x, PITCH.y0);
  ctx.lineTo(CENTER.x, PITCH.y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(PITCH.x0, CENTER.y - 130, 130, 260);
  ctx.strokeRect(PITCH.x1 - 130, CENTER.y - 130, 130, 260);
  ctx.strokeRect(PITCH.x0, CENTER.y - 70, 56, 140);
  ctx.strokeRect(PITCH.x1 - 56, CENTER.y - 70, 56, 140);
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x0, PITCH.y0, 0],
    [PITCH.x1, PITCH.y0, Math.PI / 2],
    [PITCH.x1, PITCH.y1, Math.PI],
    [PITCH.x0, PITCH.y1, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }

  // Goals: white posts and a net box behind each line.
  for (const [gx, dir] of [[PITCH.x0, -1], [PITCH.x1, 1]]) {
    const nx0 = Math.min(gx, gx + dir * GOAL.depth);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      const y = GOAL_MOUTH.top + ((GOAL_MOUTH.bottom - GOAL_MOUTH.top) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(nx0, y);
      ctx.lineTo(nx0 + GOAL.depth, y);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i += 1) {
      const x = nx0 + (GOAL.depth * i) / 3;
      ctx.beginPath();
      ctx.moveTo(x, GOAL_MOUTH.top);
      ctx.lineTo(x, GOAL_MOUTH.bottom);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(nx0, GOAL_MOUTH.top, GOAL.depth, GOAL_MOUTH.bottom - GOAL_MOUTH.top);
  }
}

function drawCrowd(ctx, state, ui) {
  const jumping = state.phase === 'celebrate';
  // ui.animT is a free-running animation clock: the match clock freezes
  // during the goal celebration, so it cannot drive the crowd's jump.
  const t = ui.animT || 0;
  for (const dot of state.crowd) {
    const jump = jumping ? -Math.abs(Math.sin(t * 9 + dot.ph)) * 7 : 0;
    ctx.fillStyle = dot.c;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + jump, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(ctx, state) {
  const controlled = state.players[state.controlledId];
  for (const p of state.players) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: gold ring + name label.
    if (p === controlled && state.phase !== 'over') {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.name, p.x, p.y - 26);
    }
    // Body.
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.face.x * 12, p.y + p.face.y * 12);
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Shadow stays on the ground even while the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 6, 8 - Math.min(4, b.z * 0.06), 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(b.x, by, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, state) {
  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
  }
}

function drawChargeBar(ctx, state) {
  if (!state.charging) return;
  const p = state.players[state.controlledId];
  const frac = state.chargeT / PHYS.chargeTime;
  const w = 44;
  const x = p.x - w / 2;
  const y = p.y - 40;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, 10, 4);
  ctx.fill();
  ctx.fillStyle = frac < 0.5 ? '#7ee787' : frac < 0.85 ? '#f5c542' : '#e5484d';
  roundRect(ctx, x, y, w * frac, 6, 3);
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  const minute = Math.min(90, Math.floor(state.elapsed * 0.5) + 1);
  const label = state.phase === 'over' ? 'FT' : `${minute}'`;
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  roundRect(ctx, CENTER.x - 190, 10, 380, 46, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`CRI  ${state.score[0]} — ${state.score[1]}  AZU`, CENTER.x - 40, 33);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(label, CENTER.x + 158, 33);
  ctx.textBaseline = 'alphabetic';
}

function drawHud(ctx, state, ui) {
  // Stamina bar, bottom-left.
  const p = state.players[state.controlledId];
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, 20, 668, 220, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SPRINT', 30, 690);
  ctx.fillStyle = '#2c313c';
  roundRect(ctx, 92, 678, 132, 10, 5);
  ctx.fill();
  ctx.fillStyle = p.stamina > 30 ? '#7ee787' : '#f5c542';
  roundRect(ctx, 92, 678, 132 * (p.stamina / 100), 10, 5);
  ctx.fill();
  // Controls hint, bottom-centre.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · SPACE hold to shoot, release to strike · X pass · SHIFT sprint · P pause · M mute', CENTER.x, 690);
  if (ui.muted) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('MUTED', CANVAS.width - 24, 690);
  }
}

function drawGoalBanner(ctx, state) {
  if (state.phase !== 'celebrate') return;
  const scorer = state.scorers[state.scorers.length - 1];
  const minute = scorer ? scorer.minute : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, CANVAS.width, 120);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL!', CENTER.x, 305);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${scorer ? scorer.name : ''} · ${minute}'  —  CRI ${state.score[0]} : ${state.score[1]} AZU`, CENTER.x, 345);
}

function drawTitle(ctx, state, ui) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FIVE-A-SIDE · STREET SOCCER', CENTER.x, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('RIVERSIDE CUP', CENTER.x, 265);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Crimson Rovers  vs  Azure Athletic', CENTER.x, 310);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 20px system-ui, sans-serif';
  // Same free-running clock as the crowd: the title blinks even before the
  // match clock has started.
  const blink = Math.floor((ui.animT || 0) * 2) % 2 === 0;
  if (blink) ctx.fillText('CLICK OR PRESS SPACE TO KICK OFF', CENTER.x, 385);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · hold SPACE to charge a shot, release to strike · X passes', CENTER.x, 440);
  ctx.fillText('SHIFT sprints (stamina) · click the pitch to run there · P pauses · M mutes', CENTER.x, 465);
  ctx.fillText('90 minutes on the clock · first to the final whistle wins the cup', CENTER.x, 505);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,14,20,0.6)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', CENTER.x, CENTER.y);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to resume', CENTER.x, CENTER.y + 40);
}

function drawFullTime(ctx, state, ui) {
  ctx.fillStyle = 'rgba(10,14,20,0.78)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FULL TIME', CENTER.x, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  const winner = state.score[0] > state.score[1] ? 'Crimson Rovers win the cup!'
    : state.score[1] > state.score[0] ? 'Azure Athletic win the cup!' : 'Honours even — a draw!';
  ctx.fillText(`CRI ${state.score[0]} — ${state.score[1]} AZU`, CENTER.x, 255);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(winner, CENTER.x, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px system-ui, sans-serif';
  const line = state.scorers.length === 0
    ? 'No goals — a goalless stalemate under the riverside lights.'
    : state.scorers.map((s) => `${s.name} ${s.minute}'`).join('  ·  ');
  ctx.fillText(line, CENTER.x, 350);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Best Crimson haul in a match: ${ui.bestGoals} goal${ui.bestGoals === 1 ? '' : 's'}`, CENTER.x, 395);
  // The match clock is frozen at full time, so the prompt blinks on the
  // same free-running clock as the title screen.
  const blink = Math.floor((ui.animT || 0) * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('PRESS SPACE FOR A REMATCH', CENTER.x, 460);
  }
}

export function draw(ctx, world, screen, ui) {
  const state = world.state;
  drawPitch(ctx);
  drawCrowd(ctx, state, ui);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawChargeBar(ctx, state);
  drawScoreboard(ctx, state);
  drawGoalBanner(ctx, state);
  if (screen === 1 || screen === 3) drawHud(ctx, state, ui);
  if (screen === 0) drawTitle(ctx, state, ui);
  if (screen === 3) drawFullTime(ctx, state, ui);
  if (ui.paused && screen === 1) drawPaused(ctx);
}
