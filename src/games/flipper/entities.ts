export const CANVAS_W = 640;
export const CANVAS_H = 480;

// Playfield inset (portrait) within the landscape canvas
export const PF_X = 140;
export const PF_Y = 56;
export const PF_W = 360;
export const PF_H = 424;

// DMD strip
export const DMD_H = 56;

// Ball
export const BALL_R = 7;

// Physics tuning
export const GRAVITY = 900;
export const SUBSTEPS_BASE = 4;
export const SUBSTEPS_MAX = 8;
export const V_HIGH = 600;
export const V_ROLL = 30;
export const V_CRADLE = 40;
export const ROLL_FRICTION = 60;
export const AIR_DRAG = 0.0002;

// Flipper geometry
export const FLIPPER_LEN = 50;
export const FLIPPER_THICKNESS = 7;
export const FLIPPER_REST_DEG = 25;
export const FLIPPER_ACTIVE_DEG = 30;
export const FLIPPER_OMEGA = 22;
export const FLIPPER_RESTITUTION = 0.55;
export const FLIPPER_FRICTION = 0.35;

// Bumpers / slingshots
export const POP_RESTITUTION = 0.7;
export const POP_KICK_MAX = 350;
export const POP_KICK_VREF = 500;
export const SLING_KICK_MAX = 280;

// Plunger
export const PLUNGER_CHARGE_MS = 1200;
export const PLUNGER_VMAX = 1100;

// Tilt
export const TILT_WINDOW_MS = 800;
export const TILT_WARN = 220;
export const TILT_TILT = 600;

// Game flow
export const BALLS_PER_GAME = 3;
export const BONUS_BASE = 1000;

export interface GameState {
  score: number;
  highScore: number;
  ball: number;
  multiplier: 1 | 2 | 3 | 5;
  phase: { kind: 'idle' } | { kind: 'gameOver'; remainingMs: number };
}

export function createInitialState(highScore: number): GameState {
  return {
    score: 0,
    highScore,
    ball: 1,
    multiplier: 1,
    phase: { kind: 'idle' },
  };
}
