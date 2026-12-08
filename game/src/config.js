// Sunset Strikers — every tuning number and colour in one place. The match is played on a
// fixed 1280x720 logical pitch; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch itself, inside the surround. Goals sit on its left and right edges. */
export const PITCH = { x: 80, y: 96, w: 1120, h: 528 };
export const GOAL = { depth: 26, half: 70 }; // goal-mouth half-height, centred on the pitch

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play; the clock pauses for goal celebrations. */
export const MATCH_SECONDS = 120;
export const CELEBRATE_SECONDS = 2.2;

export const PLAYER = {
  radius: 15,
  speed: 265, // outfield sprint speed, px/s
  gkSpeed: 300,
  accel: 2600, // how fast a player gets up to speed, px/s^2
  controlRadius: 30, // how close the ball must be to be dribbled
  kickCooldown: 0.45,
  passCooldown: 0.35,
};

/** Seconds after a kick-off during which nobody can be tackled. */
export const KICKOFF_GRACE = 1.2;

/** Tackles per second while an opponent is shoulder-to-shoulder with the carrier. */
export const TACKLE_RATE = 0.8;

export const BALL = {
  radius: 9,
  friction: 0.62, // velocity kept per second while rolling (exponential damping)
  stopSpeed: 6,
  shotPower: 840,
  passPower: 620,
  maxSpeed: 1150,
  bounce: 0.55, // how much speed a wall keeps
};

export const AI = {
  /** How close an opponent carrier must be to goal before it tries a shot. */
  shootRange: 340,
  /** How close the human team's autopilot gets before it shoots (closer = fewer, better shots). */
  pilotShootRange: 280,
  shootChance: 1.6, // per second while in range with a sight of goal
  passChance: 0.35, // per second while pressured
  pressureRadius: 95, // a defender this close counts as pressure on the carrier
  chaseRadius: 420, // an outfield AI chases the ball inside this range of it
  gkRushRadius: 150, // the keeper comes off the line inside this range
  /** A keeper diving at a struck shot moves slower than when collecting a loose ball. */
  gkDiveSpeed: 200,
};

export const TEAMS = {
  sun: { name: 'SUNSET', short: 'SUN', colour: '#ff7a1a', dark: '#c85a00', trim: '#ffd23f', attack: 1 },
  riv: { name: 'RIVERSIDE', short: 'RIV', colour: '#2f7fe0', dark: '#1d5cb0', trim: '#bfe0ff', attack: -1 },
};

export const PALETTE = {
  surround: '#0c2b18',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.85)',
  post: '#f5f5f5',
  ball: '#f8f8f2',
  ballMark: '#22242a',
  panel: 'rgba(8, 24, 14, 0.88)',
  panelEdge: 'rgba(255,255,255,0.22)',
  text: '#f4f7f2',
  muted: '#b9c8ba',
  gold: '#ffd23f',
  banner: '#ffd23f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the last result is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-strikers.last-result';
