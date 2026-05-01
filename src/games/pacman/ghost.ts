import {
  TILE, type Dir, type TilePos,
  dirVec, oppositeDir, DIR_TIE_ORDER,
} from './entities.js';
import {
  GRID_W, MAZE_VIEW_W, TUNNEL_ROW,
  isWalkableForGhost, isTunnel,
  SCATTER_BLINKY, SCATTER_PINKY, SCATTER_INKY, SCATTER_CLYDE,
  GHOST_HOME, HOUSE_DOOR_TILE, HOUSE_CENTER,
} from './maze.js';

export type GhostName = 'blinky' | 'pinky' | 'inky' | 'clyde';
export type GhostMode = 'scatter' | 'chase' | 'frightened' | 'eaten' | 'inHouse' | 'leavingHouse';

/** Pacman's "ahead" tile with the canonical up-direction overflow bug. */
function aheadTile(pacTile: TilePos, pacDir: Dir, n: number): TilePos {
  const v = dirVec(pacDir);
  let x = pacTile.x + v.x * n;
  let y = pacTile.y + v.y * n;
  if (pacDir === 'up') x -= n; // overflow bug
  return { x, y };
}

export function blinkyTarget(pacTile: TilePos, _pacDir: Dir): TilePos {
  return { x: pacTile.x, y: pacTile.y };
}

export function pinkyTarget(pacTile: TilePos, pacDir: Dir): TilePos {
  return aheadTile(pacTile, pacDir, 4);
}

export function inkyTarget(pacTile: TilePos, pacDir: Dir, blinkyTile: TilePos): TilePos {
  const p = aheadTile(pacTile, pacDir, 2);
  return {
    x: blinkyTile.x + 2 * (p.x - blinkyTile.x),
    y: blinkyTile.y + 2 * (p.y - blinkyTile.y),
  };
}

export function clydeTarget(clydeTile: TilePos, pacTile: TilePos): TilePos {
  const dx = pacTile.x - clydeTile.x, dy = pacTile.y - clydeTile.y;
  if (dx * dx + dy * dy > 64) return { x: pacTile.x, y: pacTile.y };
  return SCATTER_CLYDE;
}

export const SCATTER_TARGETS: Record<GhostName, TilePos> = {
  blinky: SCATTER_BLINKY,
  pinky:  SCATTER_PINKY,
  inky:   SCATTER_INKY,
  clyde:  SCATTER_CLYDE,
};

/**
 * Pick next direction for a ghost at `tile` facing `dir` toward `target`.
 * Excludes the reverse direction and wall tiles. Minimizes squared distance
 * to target; ties broken by DIR_TIE_ORDER (up, left, down, right).
 * If no legal direction exists (shouldn't happen in canonical maze), returns reverse.
 */
export function pickGhostDir(tile: TilePos, dir: Dir, target: TilePos): Dir {
  const reverse = oppositeDir(dir);
  let best: { d: Dir; d2: number } | null = null;
  for (const d of DIR_TIE_ORDER) {
    if (d === reverse) continue;
    const v = dirVec(d);
    const nx = tile.x + v.x, ny = tile.y + v.y;
    if (!isWalkableForGhost(nx, ny)) continue;
    const d2 = (nx - target.x) ** 2 + (ny - target.y) ** 2;
    if (best === null || d2 < best.d2) best = { d, d2 };
  }
  return best ? best.d : reverse;
}

export interface GhostState {
  name: GhostName;
  /** Continuous px position of ghost's center. */
  x: number;
  y: number;
  /** Current tile (derived from px position). */
  tile: TilePos;
  dir: Dir;
  mode: GhostMode;
  nextDir: Dir | null;
  /** Personal dot-counter for house release. */
  dotCounter: number;
}

const HOMES: Record<GhostName, TilePos> = {
  blinky: GHOST_HOME.blinky,
  pinky:  GHOST_HOME.pinky,
  inky:   GHOST_HOME.inky,
  clyde:  GHOST_HOME.clyde,
};

const START_DIR: Record<GhostName, Dir> = {
  blinky: 'left',
  pinky:  'down',
  inky:   'up',
  clyde:  'up',
};

export function makeGhost(name: GhostName): GhostState {
  const home = HOMES[name];
  return {
    name,
    x: home.x * TILE + TILE / 2,
    y: home.y * TILE + TILE / 2,
    tile: { ...home },
    dir: START_DIR[name],
    mode: name === 'blinky' ? 'scatter' : 'inHouse',
    nextDir: null,
    dotCounter: 0,
  };
}

/**
 * Advance a ghost by speedPxPerSec * dtMs.
 *
 * Movement model: ghost moves in a straight line; when it passes through a
 * tile center it picks the next direction using pickGhostDir (chase/scatter)
 * or random (frightened). Direction choice happens one tile ahead of an
 * intersection — approximated here by re-evaluating on every tile-center crossing.
 *
 * Caller is responsible for:
 *   - Setting `dir` to oppositeDir(dir) before calling when a scatter↔chase
 *     transition fires (justReversed).
 *   - Choosing the correct `target` per mode (scatter corner, chase target,
 *     or HOUSE_CENTER when eaten).
 *   - Choosing the correct speed (tunnel, frightened, normal, eaten).
 */
export function stepGhost(
  g: GhostState,
  speedPxPerSec: number,
  dtMs: number,
  target: TilePos,
  rng: () => number,
): GhostState {
  let { x, y, dir, mode } = g;
  const dist = (speedPxPerSec * dtMs) / 1000;

  // Move along current dir.
  const v = dirVec(dir);
  x += v.x * dist;
  y += v.y * dist;

  // Tunnel wrap on row 14.
  const ty = Math.floor(y / TILE);
  if (ty === TUNNEL_ROW) {
    if (x < -TILE / 2) x = MAZE_VIEW_W + TILE / 2;
    else if (x > MAZE_VIEW_W + TILE / 2) x = -TILE / 2;
  }

  // Re-evaluate direction on tile-center crossing.
  const cx = Math.floor(x / TILE) * TILE + TILE / 2;
  const cy = Math.floor(y / TILE) * TILE + TILE / 2;
  const onCenter = Math.abs(x - cx) < dist + 0.5 && Math.abs(y - cy) < dist + 0.5;

  if (onCenter) {
    const tile: TilePos = { x: Math.floor(x / TILE), y: Math.floor(y / TILE) };
    if (mode === 'frightened') {
      const reverse = oppositeDir(dir);
      const candidates: Dir[] = [];
      for (const d of DIR_TIE_ORDER) {
        if (d === reverse) continue;
        const dv = dirVec(d);
        if (isWalkableForGhost(tile.x + dv.x, tile.y + dv.y)) candidates.push(d);
      }
      if (candidates.length > 0) {
        dir = candidates[Math.floor(rng() * candidates.length) % candidates.length]!;
      }
    } else {
      dir = pickGhostDir(tile, dir, target);
    }
  }

  const newTile: TilePos = { x: Math.floor(x / TILE), y: Math.floor(y / TILE) };
  return { ...g, x, y, tile: newTile, dir, mode };
}
