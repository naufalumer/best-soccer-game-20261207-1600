// Riverside Cup — Street Soccer: shared constants, palette, teams and pitch.
// Every number the game uses lives here so the other modules stay small and
// the pitch geometry can be reasoned about in one place.

export const CANVAS = { width: 1280, height: 720 };

// The pitch: x0 is Crimson's goal line (they defend the left), x1 is Azure's
// goal line (they defend the right). Crimson attack right, Azure attack left.
export const PITCH = { x0: 44, y0: 84, x1: 1236, y1: 636 };
export const CENTER = { x: 640, y: 360 };

// Goal mouth: centred on y = 360, half-height 64, net depth 26, crossbar 40.
// A ball only counts as a goal while it is below the crossbar height.
//
// Goal credit is by the goal DEFENDED, not the goal attacked: the goal at x1
// is Azure's goal, so a ball crossing x1 is Crimson's goal; a ball crossing
// x0 is Azure's goal. Getting this backwards credits every goal to the
// wrong team, so the check lives on this rule in world.js.
export const GOAL = { halfHeight: 64, depth: 26, crossbar: 40 };
export const GOAL_MOUTH = { top: CENTER.y - GOAL.halfHeight, bottom: CENTER.y + GOAL.halfHeight };
export const BALL_RADIUS = 7;

export const MATCH_SECONDS = 180; // 90 in-game minutes at 2 seconds a minute
export const CELEBRATE_SECONDS = 3;
export const KICKOFF_SECONDS = 1.2;

export const PHYS = {
  playerSpeed: 235,
  sprintMult: 1.35,
  dribbleMult: 0.82,
  accel: 10, // velocity lerp rate per second
  ballFriction: 0.55, // exponential damping per second on a loose ball
  ballGravity: 1400, // px/s^2, pulls the ball's height back to the ground
  trapSpeed: 260, // a loose ball slower than this can be trapped
  trapRadius: 22,
  passTrapRadius: 26,
  stealRadius: 28,
  stealTime: 0.45, // seconds pressed against a carrier to win the ball
  keeperParryRadius: 24,
  keeperCatchRadius: 26,
  keeperDiveSpeed: 320,
  keeperTrackSpeed: 230,
  keeperReactTime: 0.15, // keeper freezes this long before diving at a shot
  keeperShotTrigger: 420, // a fast ball this close to goal wakes the dive
  keeperParryCooldown: 0.8,
  keeperHoldTime: 0.7, // keeper holds a catch this long before distributing
  shotMinSpeed: 550,
  shotMaxSpeed: 1150,
  chargeTime: 0.9, // seconds of holding SPACE for a full-power shot
  shotRiseMin: 160, // vertical speed of a tapped shot
  shotRiseMax: 300, // vertical speed of a full-power shot
  passSpeed: 640,
  passRise: 60,
  sprintDrain: 22, // stamina per second while sprinting
  sprintRegen: 15, // stamina per second while not sprinting
  aiShootRange: 330, // AI carriers shoot inside this distance to goal
  aiShootSpeed: 850,
  aiShootError: 30, // AI aim wobble, px
};

export const COLORS = {
  pitchA: '#3d9b4f',
  pitchB: '#379147',
  line: 'rgba(255,255,255,0.85)',
  stand: '#20242c',
  standLine: '#2c313c',
  gold: '#f5c542',
  ball: '#f8fafc',
  crimson: '#e5484d',
  crimsonDark: '#a92c31',
  azure: '#3e8ef7',
  azureDark: '#2260b8',
  crowd: ['#f5d0a9', '#e8b4b8', '#a9c6f5', '#f5f5f5', '#ffd166', '#c9f5a9'],
  confetti: ['#f5c542', '#e5484d', '#3e8ef7', '#ffffff', '#7ee787', '#ff9f43'],
};

// Original squads. Index 0-4 are Crimson, 5-9 are Azure. The `home` spots are
// the kickoff formation; the goalkeeper never leaves his own half.
export const TEAMS = [
  {
    name: 'Crimson Rovers',
    short: 'CRI',
    color: COLORS.crimson,
    dark: COLORS.crimsonDark,
    attackDir: 1, // attacks the right-hand goal (x1)
    players: [
      { name: 'Agus', num: 1, role: 'GK', home: [92, 360] },
      { name: 'Budi', num: 4, role: 'DF', home: [330, 250] },
      { name: 'Dewi', num: 5, role: 'DF', home: [330, 470] },
      { name: 'Sinta', num: 8, role: 'MF', home: [540, 360] },
      { name: 'Raka', num: 9, role: 'FW', home: [720, 360] },
    ],
  },
  {
    name: 'Azure Athletic',
    short: 'AZU',
    color: COLORS.azure,
    dark: COLORS.azureDark,
    attackDir: -1, // attacks the left-hand goal (x0)
    players: [
      { name: 'Eko', num: 1, role: 'GK', home: [1188, 360] },
      { name: 'Putra', num: 4, role: 'DF', home: [950, 250] },
      { name: 'Maya', num: 5, role: 'DF', home: [950, 470] },
      { name: 'Lestari', num: 8, role: 'MF', home: [740, 360] },
      { name: 'Fajar', num: 9, role: 'FW', home: [560, 360] },
    ],
  },
];

export const STORAGE_KEY = 'riverside-cup.best-goals';
export const CROWD_COUNT = 240;
