export const VIEW_W = 320;
export const VIEW_H = 240;

export const PLAY_TOP = 18;
export const PLAY_BOTTOM = 232;

export const ROWS = 5;
export const COLS = 8;
export const TOTAL_ALIENS = ROWS * COLS;

export const ALIEN_W = 14;
export const ALIEN_H = 10;
export const ALIEN_GAP_X = 4;
export const ALIEN_GAP_Y = 6;
export const ALIEN_STRIDE_X = ALIEN_W + ALIEN_GAP_X;
export const ALIEN_STRIDE_Y = ALIEN_H + ALIEN_GAP_Y;
export const FORMATION_W = COLS * ALIEN_STRIDE_X - ALIEN_GAP_X;

export const FORMATION_START_X = Math.floor((VIEW_W - FORMATION_W) / 2);
export const FORMATION_START_Y = 32;

export const SHIP_W = 16;
export const SHIP_H = 8;
export const SHIP_Y = PLAY_BOTTOM - SHIP_H - 4;
export const SHIP_SPEED = 110; // px/sec
export const SHIP_X_MIN = 4;
export const SHIP_X_MAX = VIEW_W - 4 - SHIP_W;

export const PLAYER_BULLET_W = 2;
export const PLAYER_BULLET_H = 6;
export const PLAYER_BULLET_SPEED = 260; // px/sec upward

export const ALIEN_BULLET_W = 2;
export const ALIEN_BULLET_H = 6;
export const ALIEN_BULLET_SPEED = 130; // px/sec downward
export const MAX_ALIEN_BULLETS = 3;

export const STEP_X = 4;
export const STEP_DROP = 8;

export const STEP_MS_MAX = 700;
export const STEP_MS_MIN = 70;

export const SHOOT_BASE_CHANCE = 0.012; // per step, per available bullet slot
export const SHOOT_WAVE_BONUS = 0.004;

export const LIVES_START = 3;
export const RESPAWN_MS = 900;
export const HIT_FLASH_MS = 220;
export const WAVE_CLEAR_MS = 900;
export const GAMEOVER_HOLD_MS = 1400;

export const ROW_SCORE: readonly number[] = [30, 20, 20, 10, 10];

export interface Alien {
  /** Column index (0..COLS-1) */
  col: number;
  /** Row index (0..ROWS-1) */
  row: number;
  alive: boolean;
}

export interface Bullet {
  x: number;
  y: number;
}

export interface Formation {
  /** Top-left x of the formation block. */
  x: number;
  /** Top-left y of the formation block. */
  y: number;
  /** +1 = moving right, -1 = moving left. */
  dir: 1 | -1;
}

export function makeFormation(): Formation {
  return { x: FORMATION_START_X, y: FORMATION_START_Y, dir: 1 };
}

export function makeAliens(): Alien[] {
  const out: Alien[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      out.push({ col: c, row: r, alive: true });
    }
  }
  return out;
}

export function alienX(formation: Formation, alien: Alien): number {
  return formation.x + alien.col * ALIEN_STRIDE_X;
}

export function alienY(formation: Formation, alien: Alien): number {
  return formation.y + alien.row * ALIEN_STRIDE_Y;
}

/** ms-per-step decreases as aliens die. */
export function stepIntervalMs(aliveCount: number, wave: number): number {
  if (aliveCount <= 0) return STEP_MS_MIN;
  const t = 1 - aliveCount / TOTAL_ALIENS; // 0..1 as kills mount
  const waveBoost = Math.min(0.4, (wave - 1) * 0.12);
  const lerped = STEP_MS_MAX + (STEP_MS_MIN - STEP_MS_MAX) * (t + waveBoost * (1 - t));
  return Math.max(STEP_MS_MIN, lerped);
}

export function rectsOverlap(
  ax: number, ay: number, aw: number, ah: number,
  bx: number, by: number, bw: number, bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
