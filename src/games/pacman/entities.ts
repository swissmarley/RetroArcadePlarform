/** Tile size in view units. The maze view is 28*8 by 31*8 = 224x248. */
export const TILE = 8;

export type Dir = 'up' | 'down' | 'left' | 'right';

/** Continuous pixel-space position. */
export interface Vec { x: number; y: number; }

/** Discrete tile-grid position (integer coords). */
export interface TilePos { x: number; y: number; }

const DIR_VECS: Record<Dir, Vec> = {
  up:    { x:  0, y: -1 },
  down:  { x:  0, y:  1 },
  left:  { x: -1, y:  0 },
  right: { x:  1, y:  0 },
};

export function dirVec(d: Dir): Vec { return DIR_VECS[d]; }

const OPPOSITES: Record<Dir, Dir> = {
  up: 'down', down: 'up', left: 'right', right: 'left',
};

export function oppositeDir(d: Dir): Dir { return OPPOSITES[d]; }
export function isOpposite(a: Dir, b: Dir): boolean { return OPPOSITES[a] === b; }

/** Tile index from a continuous px coord (snapped to floor). */
export function tileFromPx(px: number): number { return Math.floor(px / TILE); }
export function pxFromTile(tile: number): number { return tile * TILE; }
export function tileCenterPx(tile: number): number { return tile * TILE + TILE / 2; }

export function distSq(a: Vec, b: Vec): number {
  const dx = a.x - b.x, dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function manhattan(a: Vec, b: Vec): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** All 4 dirs, in tie-break order (up, left, down, right). */
export const DIR_TIE_ORDER: readonly Dir[] = ['up', 'left', 'down', 'right'];
