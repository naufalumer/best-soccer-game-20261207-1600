// Everything the eye sees: the pitch with its marked areas, the stands and the
// crowd, the two teams, the ball (with its shadow when a shot rises), the
// scoreboard and clock, and the title, pause, goal and full-time screens.
// All art is procedural canvas; there are no image files.
import { BALL, FIELD, GOAL, GOAL_CENTRE_Y, MATCH_SECONDS, PALETTE, PITCH, TEAM } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const CROWN = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx, time) {
  const { x0, y0, x1, y1 } = PITCH;
  // Mowing stripes.
  const stripes = 10;
  const stripeW = (x1 - x0) / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(x0 + i * stripeW, y0, stripeW + 1, y1 - y0);
  }
  // Border, halfway line, centre circle and spot.
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.beginPath();
  ctx.moveTo((x0 + x1) / 2, y0);
  ctx.lineTo((x0 + x1) / 2, y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots and arcs, corner arcs.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x0 : x1;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), y0 + 110, 150, (y1 - y0) - 220);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), y0 + 200, 62, (y1 - y0) - 400);
    ctx.beginPath();
    ctx.arc(gx + dir * 104, (y0 + y1) / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 104, (y0 + y1) / 2, 58, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    for (const cy of [y0, y1]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 18, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
  // Goals: white posts and a net that sags a little with time.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x0 : x1;
    const dir = side === 0 ? -1 : 1;
    const top = GOAL_CENTRE_Y - GOAL.halfHeight;
    const bottom = GOAL_CENTRE_Y + GOAL.halfHeight;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), top, GOAL.depth, bottom - top);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i += 1) {
      const y = top + ((bottom - top) * i) / 6;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx + dir * GOAL.depth, y + Math.sin(time * 2 + i) * 1.5);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i += 1) {
      const x = gx + (dir * GOAL.depth * i) / 3;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - 3, top - 4, 6, 8);
    ctx.fillRect(gx - 3, bottom - 4, 6, 8);
  }
}

function drawStands(ctx, state, time) {
  const { x0, y0, x1, y1 } = PITCH;
  ctx.fillStyle = PALETTE.standRoof;
  ctx.fillRect(0, 56, FIELD.width, 40);
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, FIELD.width, 56);
  ctx.fillRect(0, y1, FIELD.width, FIELD.height - y1);
  ctx.fillRect(0, y0, x0 - 14, y1 - y0);
  ctx.fillRect(x1 + 14, y0, FIELD.width - x1 - 14, y1 - y0);
  // The crowd: dots that bounce higher the more excited they are.
  const excitement = state.crowd;
  let seat = 0;
  for (let y = 8; y < 52; y += 11) {
    for (let x = 14; x < FIELD.width - 14; x += 13) {
      seat += 1;
      const phase = (seat * 0.7) % (Math.PI * 2);
      const bounce = Math.abs(Math.sin(time * (2 + excitement * 6) + phase)) * excitement * 5;
      ctx.fillStyle = CROWN[seat % CROWN.length];
      ctx.globalAlpha = 0.55 + excitement * 0.45;
      ctx.beginPath();
      ctx.arc(x, y - bounce, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The bottom stand stays clear: it holds the stamina bar and the controls
  // hint, which crowd dots would scribble over.
  ctx.globalAlpha = 1;
  // Boards between the crowd and the pitch.
  ctx.fillStyle = PALETTE.board;
  ctx.fillRect(x0 - 14, y0, 14, y1 - y0);
  ctx.fillRect(x1, y0, 14, y1 - y0);
  ctx.fillRect(x0, y0 - 6, x1 - x0, 6);
  ctx.fillRect(x0, y1, x1 - x0, 6);
}

function drawPlayer(ctx, player, isControlled, time) {
  const team = player.team === 0 ? TEAM.crimson : TEAM.azure;
  const diving = player.diveTimer > 0;
  ctx.save();
  ctx.translate(player.x, player.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 20 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    // Direction arrow above the controlled player.
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(-6, -20);
    ctx.lineTo(6, -20);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt circle, trim ring, number.
  ctx.fillStyle = team.trim;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
  ctx.fill();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(player.face) * 12, Math.sin(player.face) * 12);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), 0, 0.5);
  if (diving) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (isControlled) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(player.name, player.x, player.y - 40);
  }
}

function drawBall(ctx, ball) {
  const groundY = ball.y;
  const lift = ball.z;
  // Shadow stays on the ground; the ball rises above it on a shot.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x, groundY + 6, 9 - Math.min(4, lift * 0.02), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = groundY - lift;
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.arc(ball.x, y, BALL.radius + 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(ball.x, y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.arc(ball.x - 2, y - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 4, y + 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 1, y - 5, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, state, time) {
  if (state.phase !== 'celebrate') return;
  const progress = 1 - state.phaseTimer / 3;
  for (let i = 0; i < 90; i += 1) {
    const seed = i * 37.7;
    const x = (seed * 13.3) % FIELD.width;
    const fall = (progress * 420 + (seed % 200)) % 720;
    const sway = Math.sin(time * 3 + seed) * 18;
    ctx.fillStyle = CROWN[i % CROWN.length];
    ctx.globalAlpha = 0.9;
    ctx.fillRect(x + sway, fall - 40, 6, 9);
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, state, screen) {
  const cx = FIELD.width / 2;
  ctx.save();
  // Scoreboard pill.
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 210, 8, 420, 44, 12);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAM.crimson.shirt;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('CRIMSON', cx - 128, 31);
  ctx.fillStyle = TEAM.azure.shirt;
  ctx.fillText('AZURE', cx + 128, 31);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, cx, 31);
  // Clock pill.
  ctx.fillStyle = '#0a0e13';
  roundRect(ctx, cx - 52, 56, 104, 30, 9);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  const minute = Math.min(90, Math.floor(state.elapsed * (90 / MATCH_SECONDS)) + 1);
  const shown = screen === SCREEN_OVER ? "90'" : `${minute}'`;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(shown, cx, 72);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(state.phase === 'over' ? 'FULL TIME' : minute <= 45 ? '1ST HALF' : '2ND HALF', cx + 92, 72);
  ctx.restore();
}

function drawHud(ctx, state, screen, time) {
  const controlled = state.players[state.controlledId];
  if (screen === SCREEN_PLAY && controlled && !controlled.isGK) {
    // Stamina bar, bottom left, and the controls hint, bottom right.
    ctx.fillStyle = 'rgba(10,14,19,0.75)';
    roundRect(ctx, 14, FIELD.height - 34, 220, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#3a4756';
    roundRect(ctx, 66, FIELD.height - 27, 156, 8, 4);
    ctx.fill();
    ctx.fillStyle = controlled.stamina > 30 ? '#7dd87d' : PALETTE.gold;
    roundRect(ctx, 66, FIELD.height - 27, 156 * (controlled.stamina / 100), 8, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPRINT', 22, FIELD.height - 23);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · SPACE hold to shoot · X pass · SHIFT sprint · P pause · M mute', FIELD.width - 14, FIELD.height - 23);
    // Shot charge bar above the controlled player.
    if (state.charging) {
      const w = 54;
      ctx.fillStyle = 'rgba(10,14,19,0.8)';
      roundRect(ctx, controlled.x - w / 2, controlled.y - 58, w, 9, 4);
      ctx.fill();
      ctx.fillStyle = state.charge > 0.66 ? '#ef476f' : state.charge > 0.33 ? PALETTE.gold : '#7dd87d';
      roundRect(ctx, controlled.x - w / 2 + 1, controlled.y - 57, (w - 2) * state.charge, 7, 3);
      ctx.fill();
    }
  }
  // Goal banner.
  if (state.phase === 'celebrate' && state.goalFlash) {
    const flash = state.goalFlash;
    const team = flash.team === 0 ? TEAM.crimson : TEAM.azure;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (3 - state.phaseTimer) * 2);
    ctx.fillStyle = 'rgba(10,14,19,0.72)';
    ctx.fillRect(0, 250, FIELD.width, 130);
    ctx.textAlign = 'center';
    ctx.fillStyle = team.shirt;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('GOAL!', FIELD.width / 2, 310);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${flash.scorer} · ${team.short} · ${flash.minute}'`, FIELD.width / 2, 352);
    ctx.restore();
  }
  // Kick-off countdown.
  if (state.phase === 'kickoff' && screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(10,14,19,0.6)';
    ctx.fillRect(0, 330, FIELD.width, 60);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK-OFF', FIELD.width / 2, 361);
  }
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(8,12,16,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('RIVERSIDE CUP · FIVE-A-SIDE', FIELD.width / 2, 168);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('STREET SOCCER', FIELD.width / 2, 248);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = TEAM.crimson.shirt;
  ctx.fillText('CRIMSON ROVERS', FIELD.width / 2 - 190, 312);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('vs', FIELD.width / 2, 312);
  ctx.fillStyle = TEAM.azure.shirt;
  ctx.fillText('AZURE ATHLETIC', FIELD.width / 2 + 190, 312);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('First to the final whistle wins. Pass, press, shoot — and mind your stamina.', FIELD.width / 2, 368);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('WASD / arrows to move · hold SPACE to charge a shot, release to shoot · X to pass', FIELD.width / 2, 402);
  ctx.fillText('SHIFT to sprint · P to pause · M to mute', FIELD.width / 2, 428);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press SPACE or click to kick off', FIELD.width / 2, 492);
  if (best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Your best match: ${best} goal${best === 1 ? '' : 's'} scored`, FIELD.width / 2, 528);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,16,0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', FIELD.width / 2, 350);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Press P or SPACE to play on', FIELD.width / 2, 392);
}

function drawFullTime(ctx, state, best) {
  ctx.fillStyle = 'rgba(8,12,16,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const [home, away] = state.score;
  const result = home > away ? 'CRIMSON ROVERS WIN' : home < away ? 'AZURE ATHLETIC WIN' : 'A DRAW AT RIVERSIDE';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('FULL TIME · RIVERSIDE CUP', FIELD.width / 2, 150);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 66px system-ui, sans-serif';
  ctx.fillText(result, FIELD.width / 2, 224);
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillStyle = TEAM.crimson.shirt;
  ctx.fillText(String(home), FIELD.width / 2 - 90, 320);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('–', FIELD.width / 2, 320);
  ctx.fillStyle = TEAM.azure.shirt;
  ctx.fillText(String(away), FIELD.width / 2 + 90, 320);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  if (state.scorers.length === 0) {
    ctx.fillText('No goals — a goalless stalemate under the lights.', FIELD.width / 2, 386);
  } else {
    const lines = state.scorers.map((s) => `${s.name} ${s.minute}' (${s.team === 0 ? 'CRI' : 'AZU'})`);
    ctx.fillText(`Goals: ${lines.join(' · ')}`, FIELD.width / 2, 386);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Your best match: ${best} goal${best === 1 ? '' : 's'} scored`, FIELD.width / 2, 424);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press SPACE for a rematch', FIELD.width / 2, 492);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let time = 0;

  function draw(state, screen, best) {
    time += 1 / 60;
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#1d2b1f';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawStands(ctx, state, time);
    drawPitch(ctx, time);
    // Players, furthest up the pitch first so nearer ones overlap.
    const ordered = [...state.players].sort((a, b) => a.y - b.y);
    for (const player of ordered) {
      drawPlayer(ctx, player, screen === SCREEN_PLAY && player.id === state.controlledId, time);
    }
    drawBall(ctx, state.ball);
    drawConfetti(ctx, state, time);
    drawScoreboard(ctx, state, screen);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, state, screen, time);
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
    if (screen === SCREEN_PAUSED) drawPaused(ctx);
    if (screen === SCREEN_OVER) drawFullTime(ctx, state, best);
  }

  return { draw };
}
