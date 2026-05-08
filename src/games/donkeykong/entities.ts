export const TILE = 8;
export const GRID_W = 28; // 224 px
export const GRID_H = 32; // 256 px
export const PLAYFIELD_W = GRID_W * TILE;
export const PLAYFIELD_H = GRID_H * TILE;

// Total render area: playfield + HUD header
export const HUD_H = 32;
export const FULL_W = PLAYFIELD_W;
export const FULL_H = HUD_H + PLAYFIELD_H; // 288

export type Dir = 'left' | 'right';

export interface Vec {
  x: number;
  y: number;
}

export interface TilePos {
  x: number;
  y: number;
}

// ─── Physics constants ──────────────────────────────────────────────────────
export const WALK_SPEED = 60;        // px/s
export const CLIMB_SPEED = 40;       // px/s
export const JUMP_VELOCITY = -150;   // px/s (upward)
export const GRAVITY = 420;          // px/s²
export const MAX_FALL_SPEED = 220;   // px/s
export const DEATH_FALL = 80;        // px fall distance to kill Mario
export const HAMMER_DURATION = 6000; // ms

// Mario hitbox
export const MARIO_HW = 6;  // half-width
export const MARIO_HH = 7;  // half-height (from center/feet)

// Barrel
export const BARREL_ROLL_SPEED = 45;  // px/s on girder
export const BARREL_SIZE = 10;        // width/height

// Fireball
export const FIRE_SPEED = 30;       // px/s
export const FIRE_CLIMB_SPEED = 25; // px/s
export const FIRE_SIZE = 10;

// Ladder alignment tolerance (Mario must be within this px of ladder center-x)
export const LADDER_TOLERANCE = 5;

// ─── Tile math helpers ──────────────────────────────────────────────────────
export function pxToTile(px: number): number {
  return Math.floor(px / TILE);
}

export function tileCenter(tile: number): number {
  return tile * TILE + TILE / 2;
}

export function tileFromPx(px: number): number {
  return pxToTile(px);
}

export function dirSign(d: Dir): number {
  return d === 'right' ? 1 : -1;
}

export function oppositeDir(d: Dir): Dir {
  return d === 'left' ? 'right' : 'left';
}
