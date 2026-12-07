// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Riverside Cup is five-a-side street soccer:
// Crimson Rovers attack the right-hand goal, Azure Athletic the left.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch, drawn with a border of stands and boards around it. */
export const PITCH = { x0: 70, y0: 96, x1: 1210, y1: 664 };
export const GOAL = { halfHeight: 60, depth: 26, crossbar: 34 };
export const GOAL_CENTRE_Y = (PITCH.y0 + PITCH.y1) / 2;

/** Real seconds of play in a match; the clock shows 90 minutes for these. */
export const MATCH_SECONDS = 180;
export const MINUTES_PER_SECOND = 90 / MATCH_SECONDS;

export const BALL = {
  radius: 8,
  friction: 0.4, // per second, exponential damping on the ground
  gravity: 520, // pulls a rising shot back down, px/s^2
  trapSpeed: 430, // a ball slower than this can be trapped
  controlRadius: 18,
  passSpeed: 560,
  shotMinSpeed: 620,
  shotMaxSpeed: 1140,
  shotRise: 210, // vertical speed of a fully charged shot
};

export const PLAYER = {
  radius: 13,
  speed: 255,
  sprintSpeed: 340,
  goalkeeperSpeed: 235,
  diveSpeed: 320,
  accel: 2600,
  staminaDrain: 22, // per second while sprinting
  staminaRegen: 15, // per second while not sprinting
  staminaMinSprint: 15,
  stealSeconds: 0.45, // pressed against a carrier this long to win the ball
  stealCooldown: 1.2,
};

export const TEAM = {
  crimson: {
    name: 'Crimson Rovers',
    short: 'CRIMSON',
    shirt: '#e5484d',
    trim: '#7a1d20',
    socks: '#f5f5f5',
    attacks: 1, // attacks the right-hand goal
    players: [
      { role: 'GK', name: 'Agus', number: 1, x: 104, y: 380 },
      { role: 'DF', name: 'Budi', number: 4, x: 300, y: 212 },
      { role: 'DF', name: 'Dewi', number: 5, x: 300, y: 548 },
      { role: 'MF', name: 'Sinta', number: 8, x: 520, y: 380 },
      { role: 'FW', name: 'Raka', number: 9, x: 700, y: 380 },
    ],
  },
  azure: {
    name: 'Azure Athletic',
    short: 'AZURE',
    shirt: '#3b82f6',
    trim: '#173a75',
    socks: '#f5f5f5',
    attacks: -1, // attacks the left-hand goal
    players: [
      { role: 'GK', name: 'Eko', number: 1, x: 1176, y: 380 },
      { role: 'DF', name: 'Putra', number: 4, x: 980, y: 212 },
      { role: 'DF', name: 'Maya', number: 5, x: 980, y: 548 },
      { role: 'MF', name: 'Lestari', number: 8, x: 760, y: 380 },
      { role: 'FW', name: 'Fajar', number: 9, x: 580, y: 380 },
    ],
  },
};

export const PALETTE = {
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  stand: '#232a33',
  standRoof: '#161c23',
  board: '#d8dee6',
  net: 'rgba(255,255,255,0.35)',
  panel: '#10151c',
  panelEdge: '#2b3644',
  text: '#f2f5f7',
  muted: '#9aa7b4',
  gold: '#f2c94c',
  ball: '#f8f8f2',
  shadow: 'rgba(0,0,0,0.30)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'riverside-cup.best-goals';
