// ─── Dimensions ─────────────────────────────────────────────────────────────
export const CANVAS_W = 640;
export const CANVAS_H = 480;

// Lane layout (bottom to top)
export const HUD_H = 28;
export const HOME_BAY_Y = 28;
export const HOME_BAY_H = 32;
export const ARRIVAL_Y = 60;
export const ARRIVAL_H = 32;
export const RIVER_Y = 92;
export const RIVER_LANE_H = 32;
export const RIVER_LANES = 5;
export const MIDDLE_Y = 252;
export const MIDDLE_H = 32;
export const ROAD_Y = 284;
export const ROAD_LANE_H = 32;
export const ROAD_LANES = 4;
export const START_Y = 412;

export const BAY_W = 84;
export const BAY_SPACING = 105;
export const BAY_START_X = 60;

export const FROG_HOP_DIST = 32;
export const FROG_SIZE = 28;

// ─── Timing ─────────────────────────────────────────────────────────────────
export const READY_MS = 2000;
export const DEATH_MS = 1500;
export const LEVEL_CLEAR_MS = 2000;
export const OVER_MS = 3000;

// ─── Scoring & Lives ────────────────────────────────────────────────────────
export const INITIAL_LIVES = 3;
export const EXTRA_LIFE_SCORE = 20000;
export const INITIAL_TIMER_MS = 60000;
export const MIN_TIMER_MS = 25000;
export const TIMER_DECREASE_PER_LEVEL = 3000;

export const SCORE_HOP = 10;
export const SCORE_BAY = 50;
export const SCORE_ALL_BAYS = 1000;
export const SCORE_LADY_FROG = 200;
export const SCORE_FLY = 200;
export const SCORE_TIME_BONUS = 10;

// ─── Types ──────────────────────────────────────────────────────────────────
export type VehicleType = 'sedan' | 'truck' | 'racer' | 'dozer';
export type RiverObjectType = 'log-short' | 'log-long' | 'turtle' | 'crocodile';
export type HomeBayState = 'empty' | 'filled' | 'fly';

export interface Vehicle {
  type: VehicleType;
  x: number;
  lane: number;
  speed: number;
  width: number;
  color: string;
}

export interface RiverObject {
  type: RiverObjectType;
  x: number;
  lane: number;
  speed: number;
  width: number;
  diving: boolean;
  diveTimer: number;
  diveInterval: number;
  diveDuration: number;
}

export interface HomeBay {
  x: number;
  y: number;
  state: HomeBayState;
  flyTimer: number;
}

export interface Frog {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  hopping: boolean;
  facingDir: 'up' | 'down' | 'left' | 'right';
  onRiverObject: boolean;
  riverObjectIdx: number;
  dead: boolean;
  escortingLady: boolean;
}

export type GamePhase =
  | { kind: 'ready'; remainingMs: number }
  | { kind: 'playing' }
  | { kind: 'dying'; remainingMs: number; cause: string }
  | { kind: 'levelClear'; remainingMs: number }
  | { kind: 'gameOver'; remainingMs: number };

export interface GameState {
  phase: GamePhase;
  score: number;
  highScore: number;
  lives: number;
  level: number;
  extraLifeNext: number;
  frog: Frog;
  vehicles: Vehicle[];
  riverObjects: RiverObject[];
  homeBays: HomeBay[];
  timerMs: number;
  totalTimerMs: number;
  ladyFrogIdx: number;
  flyActive: boolean;
  difficulty: number;
  sfxQueue: string | null;
  hopCooldownMs: number;
}

// ─── Lane Helpers ────────────────────────────────────────────────────────────

export function getLaneY(lane: number, isRoad: boolean): number {
  if (isRoad) return ROAD_Y + lane * ROAD_LANE_H + ROAD_LANE_H / 2;
  return RIVER_Y + lane * RIVER_LANE_H + RIVER_LANE_H / 2;
}

export function getHomeBayX(index: number): number {
  return BAY_START_X + index * BAY_SPACING + BAY_W / 2;
}

export function laneOfY(y: number): { zone: 'river' | 'road' | 'middle' | 'arrival' | 'start' | 'home'; lane: number } | null {
  if (y >= HOME_BAY_Y && y < HOME_BAY_Y + HOME_BAY_H) return { zone: 'home', lane: -1 };
  if (y >= ARRIVAL_Y && y < ARRIVAL_Y + ARRIVAL_H) return { zone: 'arrival', lane: -1 };
  if (y >= RIVER_Y && y < RIVER_Y + RIVER_LANES * RIVER_LANE_H) {
    return { zone: 'river', lane: Math.floor((y - RIVER_Y) / RIVER_LANE_H) };
  }
  if (y >= MIDDLE_Y && y < MIDDLE_Y + MIDDLE_H) return { zone: 'middle', lane: -1 };
  if (y >= ROAD_Y && y < ROAD_Y + ROAD_LANES * ROAD_LANE_H) {
    return { zone: 'road', lane: Math.floor((y - ROAD_Y) / ROAD_LANE_H) };
  }
  if (y >= START_Y) return { zone: 'start', lane: -1 };
  return null;
}

// ─── Vehicle Definitions ────────────────────────────────────────────────────

export interface VehicleDef {
  type: VehicleType;
  width: number;
  color: string;
  roofColor: string;
}

export const VEHICLE_DEFS: Record<VehicleType, VehicleDef> = {
  sedan:    { type: 'sedan',    width: 48, color: '#C62828', roofColor: '#EF5350' },
  truck:    { type: 'truck',    width: 64, color: '#E65100', roofColor: '#FF9800' },
  racer:    { type: 'racer',    width: 44, color: '#FFD600', roofColor: '#FFEA00' },
  dozer:    { type: 'dozer',    width: 46, color: '#FFD600', roofColor: '#FF8F00' },
};

// ─── River Object Definitions ───────────────────────────────────────────────

export interface RiverObjectDef {
  type: RiverObjectType;
  width: number;
  dives: boolean;
}

export const RIVER_DEFS: Record<RiverObjectType, RiverObjectDef> = {
  'log-short':  { type: 'log-short',  width: 72, dives: false },
  'log-long':   { type: 'log-long',   width: 120, dives: false },
  turtle:       { type: 'turtle',      width: 30, dives: true },
  crocodile:    { type: 'crocodile',   width: 100, dives: false },
};

// ─── Factory Functions ──────────────────────────────────────────────────────

export function createFrog(): Frog {
  return {
    x: CANVAS_W / 2,
    y: START_Y + 20,
    targetX: CANVAS_W / 2,
    targetY: START_Y + 20,
    hopping: false,
    facingDir: 'up',
    onRiverObject: false,
    riverObjectIdx: -1,
    dead: false,
    escortingLady: false,
  };
}

export function createHomeBays(): HomeBay[] {
  const bays: HomeBay[] = [];
  for (let i = 0; i < 5; i++) {
    bays.push({
      x: getHomeBayX(i),
      y: HOME_BAY_Y + HOME_BAY_H / 2,
      state: 'empty',
      flyTimer: 0,
    });
  }
  return bays;
}

export function createVehicles(level: number): Vehicle[] {
  const vehicles: Vehicle[] = [];
  const types: [VehicleType, string][] = [
    ['sedan', '#1565C0'],
    ['truck', '#E65100'],
    ['racer', '#FFD600'],
    ['dozer', '#FF6F00'],
  ];

  for (let lane = 0; lane < ROAD_LANES; lane++) {
    const [type, color] = types[lane]!;
    const def = VEHICLE_DEFS[type];
    const dir = lane % 2 === 0 ? 1 : -1;
    const baseSpeed = 0.05 + lane * 0.015;
    const speed = dir * (baseSpeed + level * 0.005);
    const count = type === 'truck' ? 1 : 2;
    for (let i = 0; i < count; i++) {
      vehicles.push({
        type,
        x: (CANVAS_W / count) * i + Math.random() * 40,
        lane,
        speed,
        width: def.width,
        color: i === 0 ? def.color : color,
      });
    }
  }
  return vehicles;
}

export function createRiverObjects(level: number): RiverObject[] {
  const objects: RiverObject[] = [];
  const laneConfigs: [RiverObjectType, number, number][] = [
    ['log-long',   1,  0.03],
    ['turtle',    -1,  0.025],
    ['log-short',  1,  0.04],
    ['log-long',  -1,  0.035],
    ['turtle',     1,  0.028],
  ];

  for (let lane = 0; lane < RIVER_LANES; lane++) {
    const [type, dir, baseSpeed] = laneConfigs[lane]!;
    const def = RIVER_DEFS[type];
    const speed = dir * (baseSpeed + level * 0.003);
    const count = type === 'log-short' ? 2 : type === 'crocodile' ? 1 : 2;

    const actualType = (lane === 2 && level >= 3) ? 'crocodile' : type;
    const actualDef = RIVER_DEFS[actualType];

    for (let i = 0; i < count; i++) {
      objects.push({
        type: actualType,
        x: (CANVAS_W / count) * i + Math.random() * 60,
        lane,
        speed,
        width: actualDef.width,
        diving: false,
        diveTimer: Math.random() * 3000,
        diveInterval: 3000 - level * 200,
        diveDuration: 1500,
      });
    }
  }
  return objects;
}

export function createInitialState(highScore: number): GameState {
  return {
    phase: { kind: 'ready', remainingMs: READY_MS },
    score: 0,
    highScore,
    lives: INITIAL_LIVES,
    level: 1,
    extraLifeNext: EXTRA_LIFE_SCORE,
    frog: createFrog(),
    vehicles: createVehicles(1),
    riverObjects: createRiverObjects(1),
    homeBays: createHomeBays(),
    timerMs: INITIAL_TIMER_MS,
    totalTimerMs: INITIAL_TIMER_MS,
    ladyFrogIdx: -1,
    flyActive: false,
    difficulty: 0,
    sfxQueue: null,
    hopCooldownMs: 0,
  };
}
