import { TILE, type Dir, dirVec, isOpposite, tileFromPx } from './entities.js';
import {
  GRID_W, MAZE_VIEW_W, isWalkable, PAC_SPAWN, TUNNEL_ROW,
} from './maze.js';

export interface PacState {
  /** Continuous px position of pac's center. */
  x: number;
  y: number;
  /** Current movement direction. */
  dir: Dir;
  /** Buffered next direction (applied at first legal turn). */
  wantDir: Dir;
  /** True while pac actually moved this frame. */
  moving: boolean;
}

const CORNER_TOL = 4; // view-units of pre-turn slack at intersections

export function makePac(): PacState {
  return {
    x: PAC_SPAWN.x * TILE + TILE / 2,
    y: PAC_SPAWN.y * TILE + TILE / 2,
    dir: 'left',
    wantDir: 'left',
    moving: false,
  };
}

/**
 * True if pac (center px) can move into the tile in direction `d` from (x,y).
 * Special case: horizontal movement on the tunnel row is always allowed
 * (wrapping is handled after movement).
 */
function canEnter(x: number, y: number, d: Dir): boolean {
  const ty = tileFromPx(y);
  if (ty === TUNNEL_ROW && (d === 'left' || d === 'right')) {
    const nextTx = tileFromPx(x + dirVec(d).x * TILE / 2);
    if (nextTx < 0 || nextTx >= GRID_W) return true;
    // In-bounds tunnel tiles fall through to normal isWalkable check.
  }

  const v = dirVec(d);
  const tx = tileFromPx(x + v.x * TILE / 2);
  const nextTy = tileFromPx(y + v.y * TILE / 2);
  return isWalkable(tx, nextTy);
}

/** True if pac's position is aligned perpendicular to direction `d` within CORNER_TOL. */
function alignedPerp(x: number, y: number, d: Dir): boolean {
  if (d === 'left' || d === 'right') return Math.abs((y % TILE) - TILE / 2) <= CORNER_TOL;
  return Math.abs((x % TILE) - TILE / 2) <= CORNER_TOL;
}

/** Snap perpendicular axis to the tile center. */
function snapPerp(x: number, y: number, d: Dir): { x: number; y: number } {
  if (d === 'left' || d === 'right') {
    const ty = tileFromPx(y);
    return { x, y: ty * TILE + TILE / 2 };
  }
  const tx = tileFromPx(x);
  return { x: tx * TILE + TILE / 2, y };
}

/**
 * Advance pac by speedPxPerSec * dtMs. Returns a new state.
 *
 * Movement model:
 *   1. If wantDir == reverse(dir), apply immediately (pac can U-turn anywhere).
 *   2. Else if wantDir is perpendicular and within CORNER_TOL of intersection
 *      center where wantDir is legal, snap and switch (cornering).
 *   3. Move along dir if legal; otherwise stop (snap to tile center).
 *   4. Tunnel wrap on the tunnel row.
 */
export function stepPac(p: PacState, speedPxPerSec: number, dtMs: number): PacState {
  let { x, y, dir, wantDir } = p;

  // 1. Reverse anywhere.
  if (isOpposite(wantDir, dir) && canEnter(x, y, wantDir)) {
    dir = wantDir;
  } else if (wantDir !== dir) {
    // 2. Cornering: pre-turn within tolerance of intersection.
    if (canEnter(x, y, wantDir) && alignedPerp(x, y, wantDir)) {
      const snapped = snapPerp(x, y, wantDir);
      x = snapped.x; y = snapped.y;
      dir = wantDir;
    }
  }

  // 3. Move along current dir if legal.
  const dist = (speedPxPerSec * dtMs) / 1000;
  let moving = false;
  if (canEnter(x, y, dir)) {
    const v = dirVec(dir);
    x += v.x * dist;
    y += v.y * dist;
    moving = dist > 0;
  } else {
    // Hard wall: snap to tile center on the blocked axis.
    if (dir === 'left' || dir === 'right') {
      x = tileFromPx(x) * TILE + TILE / 2;
    } else {
      y = tileFromPx(y) * TILE + TILE / 2;
    }
  }

  // 4. Tunnel wrap (row 14).
  const ty = tileFromPx(y);
  // Wrap at tunnel row. isTunnel() is not checked here because tileFromPx(x) is
  // out-of-bounds (-1 or 28) at the wrap thresholds, so only ty === TUNNEL_ROW matters.
  if (ty === TUNNEL_ROW) {
    if (x < -TILE / 2) x = MAZE_VIEW_W + TILE / 2;
    else if (x > MAZE_VIEW_W + TILE / 2) x = -TILE / 2;
  }

  return { x, y, dir, wantDir, moving };
}
