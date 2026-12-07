// ?shot= staging: the four dossier screenshots, driven through the real
// rules. Each scene returns { screen, auto, script, ready }:
//   screen  which screen main.js shows for the scene
//   auto    true when every player (including the controlled one) is AI
//   script  a per-frame input function for the controlled player, or null
//   ready   when the scene is set and the driver may take the screenshot
//
// The goal scene stages through a real shot: Sinta charges and strikes at
// the far bottom corner with the keeper first at the far (top) post, and
// the goal, the celebration and the scorer all come from world.step.
// The end scene presets its score, scorers and clock — staging, not faking:
// the full-time whistle itself comes from the same rules in real matches.

import { CENTER, PHYS } from './config.js';

function place(state, name, x, y) {
  const p = state.players.find((q) => q.name === name);
  if (p) {
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
  }
  return p;
}

export function setupShot(world, name) {
  const s = world.state;

  if (name === 'start') {
    // Title over a live match: 0-0 at 3', Sinta on the ball at midfield.
    // Staged at elapsed 4 so the screenshot (~1.5 s later) still shows
    // minute 3. Fajar is staged away from Sinta's spot — he starts on it
    // in the kickoff formation and would press her at once. Sinta is
    // script-driven (slow dribble, never shoots) so no goal can sneak
    // onto the scoreboard behind the title before the shutter falls.
    world.reset(0);
    s.elapsed = 4;
    s.phase = 'play';
    const sinta = place(s, 'Sinta', 560, 360);
    place(s, 'Raka', 720, 360);
    place(s, 'Fajar', 700, 500);
    s.ball.carrier = sinta;
    s.ball.x = 572;
    s.ball.y = CENTER.y;
    const drift = () => ({ move: { x: 0.7, y: 0 }, sprint: false, shootHeld: false, shootReleased: false, passPressed: false, moveTarget: null });
    return {
      screen: 0,
      auto: false,
      script: drift,
      ready: () => s.elapsed >= 4.5,
    };
  }

  if (name === 'play') {
    // Mid-match, 1-1 at 13', Raka on the ball driving at goal. Azure is
    // staged deep in its own half: the driver polls __shotReady ~1.2 s
    // after load, and a presser starting on top of Raka would steal the
    // ball before the screenshot. From 250 px out nobody reaches him in
    // time. Raka is script-driven (steady dribble, never shoots) so the
    // scene cannot turn into a goal celebration before the shutter falls;
    // staged at elapsed 24 so the screenshot still shows minute 13.
    world.reset(0);
    s.score = [1, 1];
    s.scorers = [
      { team: 0, name: 'Raka', minute: 6 },
      { team: 1, name: 'Fajar', minute: 10 },
    ];
    s.elapsed = 24;
    s.phase = 'play';
    const raka = place(s, 'Raka', 620, 300);
    place(s, 'Putra', 980, 140);
    place(s, 'Maya', 980, 580);
    place(s, 'Lestari', 600, 140);
    place(s, 'Fajar', 520, 520);
    s.ball.carrier = raka;
    s.ball.x = 632;
    s.ball.y = 300;
    const drive = () => ({ move: { x: 0.99, y: 0.15 }, sprint: false, shootHeld: false, shootReleased: false, passPressed: false, moveTarget: null });
    return {
      screen: 1,
      auto: false,
      script: drive,
      ready: () => s.ball.carrier === raka && s.elapsed >= 24,
    };
  }

  if (name === 'goal') {
    // GOAL! Sinta at 3': she charges a full-power shot at the far bottom
    // corner while Eko starts at the far (top) post. The Azure outfield
    // is staged deep so nobody can reach her during the charge. Staged
    // at elapsed 4: the charge (0.9 s) plus the flight puts the goal at
    // ~5.1 s, still minute 3 on the banner.
    world.reset(0);
    s.elapsed = 4;
    s.phase = 'play';
    const sinta = place(s, 'Sinta', 1050, 300);
    place(s, 'Eko', 1224, 312);
    place(s, 'Putra', 700, 200);
    place(s, 'Maya', 700, 500);
    place(s, 'Lestari', 850, 430);
    place(s, 'Fajar', 880, 260);
    s.ball.carrier = sinta;
    s.ball.x = 1062;
    s.ball.y = 300;
    let scriptT = 0;
    let released = false;
    const script = (dt) => {
      scriptT += dt;
      const held = scriptT < PHYS.chargeTime && !released;
      let shootReleased = false;
      if (scriptT >= PHYS.chargeTime && !released) {
        released = true;
        shootReleased = true;
      }
      return { move: { x: 0, y: 0 }, sprint: false, shootHeld: held, shootReleased, passPressed: false, moveTarget: null };
    };
    return {
      screen: 1,
      auto: false,
      script,
      ready: () => s.phase === 'celebrate' && s.celebrateT < 2.85,
    };
  }

  if (name === 'end') {
    // Full time, Crimson win 2-1, scorers listed with their minutes.
    // The best-goals record reflects this match too: a staged 2-goal
    // haul is still a haul, and "0 goals" under a 2-1 win reads as a bug.
    world.reset(0);
    s.score = [2, 1];
    s.scorers = [
      { team: 0, name: 'Raka', minute: 23 },
      { team: 1, name: 'Fajar', minute: 41 },
      { team: 0, name: 'Sinta', minute: 67 },
    ];
    s.bestGoals = Math.max(s.bestGoals, s.score[0]);
    s.elapsed = 180;
    s.phase = 'over';
    return {
      screen: 3,
      auto: true,
      script: null,
      ready: () => true,
    };
  }

  throw new Error(`unknown shot scene: ${name}`);
}
