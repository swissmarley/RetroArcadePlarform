// ─── Screen dimensions ──────────────────────────────────────────────────────
export const CANVAS_W = 640;
export const CANVAS_H = 480;
export const FULL_W = CANVAS_W;
export const FULL_H = CANVAS_H;

// ─── Street layout ──────────────────────────────────────────────────────────
export const STREET_LEFT = 80;    // left edge of street
export const STREET_RIGHT = 560;  // right edge of street
export const SIDEWALK_W = 60;     // width of sidewalk on each side
export const CURB_Y = 120;        // top of street surface from screen top
export const STREET_BOTTOM = 440; // bottom of street

// Paperboy's fixed screen position (near bottom-center)
export const PB_SCREEN_X = CANVAS_W / 2;
export const PB_SCREEN_Y = STREET_BOTTOM - 30;

// ─── House dimensions ───────────────────────────────────────────────────────
export const HOUSE_W = 64;
export const HOUSE_H = 48;
export const DOORSTEP_W = 16;
export const DOORSTEP_H = 8;

// ─── Scoring ────────────────────────────────────────────────────────────────
export const SCORE_SUBSCRIBER = 250;
export const SCORE_PERFECT = 500;
export const SCORE_NONSUB_HIT = -250;
export const SCORE_NONSUB_WINDOW = -500;
export const EXTRA_LIFE_SCORE = 10_000;

// ─── Papers ─────────────────────────────────────────────────────────────────
export const MAX_PAPERS = 10;

// ─── Progression ────────────────────────────────────────────────────────────
export const BASE_SCROLL_SPEED = 0.12;  // px/ms at difficulty 0, speed 1.0
export const MAX_SCROLL_SPEED = 0.40;
export const SPEED_RAMP_SCORE = 50_000; // score at which max speed reached

// ─── Obstacle types ─────────────────────────────────────────────────────────
export type ObstacleType = 'tire' | 'dog' | 'rcCar' | 'skateboarder' | 'cat';

export interface ObstacleDef {
  type: ObstacleType;
  unlockScore: number;
  speed: number;        // px/ms horizontal movement
  width: number;
  height: number;
}

export const OBSTACLE_DEFS: Record<ObstacleType, ObstacleDef> = {
  // 'tire' is rendered as a manhole — a static road feature with no motion.
  tire:         { type: 'tire',         unlockScore: 0,     speed: 0,    width: 22, height: 22 },
  dog:          { type: 'dog',          unlockScore: 0,     speed: 0.10, width: 24, height: 16 },
  rcCar:        { type: 'rcCar',        unlockScore: 2000,  speed: 0.12, width: 22, height: 14 },
  skateboarder: { type: 'skateboarder', unlockScore: 5000,  speed: 0.14, width: 20, height: 24 },
  cat:          { type: 'cat',          unlockScore: 8000,  speed: 0.16, width: 18, height: 14 },
};

// ─── Obstacle instance ──────────────────────────────────────────────────────
export interface Obstacle {
  type: ObstacleType;
  x: number;         // screen x
  worldY: number;    // world y (positive = further up the street)
  dx: number;        // horizontal speed and direction
  wobblePhase: number; // for zig-zag / bounce patterns
}

// ─── House ──────────────────────────────────────────────────────────────────
export interface House {
  x: number;           // screen x (left edge of house)
  worldY: number;      // world y (0 = just spawned at top)
  side: 'left' | 'right';
  subscriber: boolean;
  delivered: boolean;
  hit: boolean;
  color: string;       // procedurally assigned house color
}

// ─── Paper ──────────────────────────────────────────────────────────────────
export interface Paper {
  worldX: number;    // target X in world space (house center)
  worldY: number;    // target Y in world space (matches house worldY)
  side: 'left' | 'right';
  t: number;         // 0→1 flight progress
}

// ─── Paperboy state ─────────────────────────────────────────────────────────
export interface PaperboyState {
  x: number;       // screen x
  y: number;       // screen y
  speed: number;   // current scroll speed multiplier (0 = stopped, 1 = base, 2 = fast)
  steer: number;   // continuous steering: negative = left, positive = right, 0 = center
  papers: number;  // remaining papers in current bundle
  alive: boolean;
  deathTimer: number; // countdown during death animation
}

export function createPaperboy(): PaperboyState {
  return {
    x: PB_SCREEN_X,
    y: PB_SCREEN_Y,
    speed: 0.8,
    steer: 0,
    papers: MAX_PAPERS,
    alive: true,
    deathTimer: 0,
  };
}

// ─── Street scroll state ────────────────────────────────────────────────────
export interface StreetScroll {
  offset: number;       // cumulative world scroll in px
  houses: House[];
  obstacles: Obstacle[];
  papers: Paper[];
  nextHouseY: number;   // worldY value for next house spawn
  nextObstacleY: number;
  obstacleInterval: number;  // px between obstacle spawns (decreases with score)
}

// ─── Game state ─────────────────────────────────────────────────────────────
export type GamePhase =
  | { kind: 'ready'; remainingMs: number }
  | { kind: 'playing' }
  | { kind: 'dying'; remainingMs: number }
  | { kind: 'over'; remainingMs: number };

export interface GameState {
  phase: GamePhase;
  score: number;
  highScore: number;
  lives: number;
  extraLifeNext: number;  // next score threshold for extra life
  paperboy: PaperboyState;
  street: StreetScroll;
  housesDelivered: number;
  housesTotal: number;
  difficulty: number;     // 0→1, increases with score
  unlockedObstacles: Set<ObstacleType>;
  lastSfx: string | null; // sfx to play this frame (cleared after play)
}

// ─── Timing constants ───────────────────────────────────────────────────────
export const READY_MS = 2000;
export const DEATH_MS = 1000;
export const OVER_MS = 2000;

// ─── Camera projection ──────────────────────────────────────────────────────
// World Y grows as the paperboy bikes forward. Distance ahead of the camera
// is `worldY - offset`: a large positive value means the entity is far ahead
// (drawn near the horizon), zero means it's at the player's screen line, and
// negative means it has been passed and should scroll off the bottom.
export const HORIZON_Y = CURB_Y;          // top of the street area (distant)
export const NEAR_LINE_Y = STREET_BOTTOM - 20; // where d=0 maps to (just above feet)
export const VIEW_RANGE = NEAR_LINE_Y - HORIZON_Y; // 300px of visible road

export function worldYToScreen(worldY: number, offset: number): number {
  return NEAR_LINE_Y - (worldY - offset);
}

// ─── Helpers ────────────────────────────────────────────────────────────────

export function clampSteer(steer: number, speed: number): number {
  // Steering is harder at higher speeds
  const maxSteer = 1.0 + speed * 0.3;
  return Math.max(-maxSteer, Math.min(maxSteer, steer));
}

export function aabbOverlap(
  ax: number, ay: number, aw: number, ah: number,
  bx: number, by: number, bw: number, bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
