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

export type Vec2 = { x: number; y: number };

export type LightState = 'off' | 'on' | 'flash';

export interface Ball {
  pos: Vec2;
  vel: Vec2;
  radius: number;
  alive: boolean;
}

export interface Flipper {
  pivot: Vec2;
  side: 'left' | 'right';
  angleRad: number;
  angVel: number;
  restAngleRad: number;
  activeAngleRad: number;
  held: boolean;
}

export interface PopBumper { id: number; pos: Vec2; radius: number; lit: LightState; flashUntilMs: number; }
export interface Slingshot { id: number; a: Vec2; b: Vec2; normal: Vec2; lit: LightState; flashUntilMs: number; }
export interface DropTarget { id: number; a: Vec2; b: Vec2; down: boolean; downUntilNeverReset?: boolean; }
export interface Spinner { id: number; pivot: Vec2; halfLen: number; angleRad: number; angVel: number; }
export interface RolloverLane { id: number; letter: 'B' | 'O' | 'N' | 'U' | 'S'; trigger: { a: Vec2; b: Vec2 }; lit: LightState; }
export interface InlaneTrigger { side: 'left' | 'right'; trigger: { a: Vec2; b: Vec2 }; }
export interface OrbitTrigger { trigger: { a: Vec2; b: Vec2 }; }
export interface SaucerHole { pos: Vec2; radius: number; capturing: boolean; captureUntilMs: number; }

export interface Fixtures {
  staticSegments: { a: Vec2; b: Vec2; restitution: number }[];
  popBumpers: PopBumper[];
  slingshots: Slingshot[];
  dropTargets: DropTarget[];
  spinner: Spinner;
  rolloverLanes: RolloverLane[];
  inlanes: InlaneTrigger[];
  orbit: OrbitTrigger;
  saucer: SaucerHole;
}

export interface PlungerState {
  charging: boolean;
  charge: number;
  ceiling: number;
}

export interface NudgeState {
  history: { tMs: number; magnitude: number }[];
  shakeOffset: Vec2;
  warnUntilMs: number;
  tilted: boolean;
}

export interface BonusState {
  letters: number;
  bankClears: number;
  countingDown: boolean;
  remaining: number;
}

export interface MultiballState {
  locks: number;
  orbitsToNextLock: number;
  active: boolean;
  jackpotLit: boolean;
}

export type GamePhase =
  | { kind: 'ready'; remainingMs: number }
  | { kind: 'inPlay' }
  | { kind: 'bonusCount'; remainingMs: number }
  | { kind: 'gameOver'; remainingMs: number };

export interface GameState {
  score: number;
  highScore: number;
  ball: number;
  multiplier: 1 | 2 | 3 | 5;
  balls: Ball[];
  flippers: { left: Flipper; right: Flipper };
  fixtures: Fixtures;
  plunger: PlungerState;
  nudge: NudgeState;
  bonus: BonusState;
  multiball: MultiballState;
  phase: GamePhase;
  tMs: number;
  rngSeed: number;
  sfxQueue: import('../../runtime/GameModule.js').SfxName[];
}

import { buildFixtures, buildFlippers } from './table.js';

export function createInitialState(highScore: number): GameState {
  const fixtures = buildFixtures();
  const flippers = buildFlippers();
  return {
    score: 0,
    highScore,
    ball: 1,
    multiplier: 1,
    balls: [],
    flippers,
    fixtures,
    plunger: { charging: false, charge: 0, ceiling: 0.95 },
    nudge: { history: [], shakeOffset: { x: 0, y: 0 }, warnUntilMs: 0, tilted: false },
    bonus: { letters: 0, bankClears: 0, countingDown: false, remaining: 0 },
    multiball: { locks: 0, orbitsToNextLock: 3, active: false, jackpotLit: false },
    phase: { kind: 'ready', remainingMs: 1500 },
    tMs: 0,
    rngSeed: 1,
    sfxQueue: [],
  };
}
