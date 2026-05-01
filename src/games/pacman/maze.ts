import { TILE, type Vec, type TilePos } from './entities.js';

export type TileCode = 'WALL' | 'DOT' | 'PELLET' | 'EMPTY' | 'DOOR' | 'TUNNEL';

export const GRID_W = 28;
export const GRID_H = 31;
export const MAZE_VIEW_W = GRID_W * TILE; // 224
export const MAZE_VIEW_H = GRID_H * TILE; // 248

export const TUNNEL_ROW = 14;

/**
 * Classic Pacman layout. Encoded as 31 strings of 28 chars.
 *   '#' wall
 *   '.' dot
 *   'o' power pellet
 *   ' ' empty corridor (no pellet, e.g. ghost-house front, fruit, tunnel)
 *   '-' ghost-house door
 *   'T' tunnel-row corridor (sides only — for tunnel-speed lookup)
 */
const RAW: readonly string[] = [
  '############################', // 0
  '#............##............#', // 1
  '#.####.#####.##.#####.####.#', // 2
  '#o####.#####.##.#####.####o#', // 3
  '#.####.#####.##.#####.####.#', // 4
  '#............##............#', // 5
  '#.####.##.########.##.####.#', // 6
  '#.####.##.########.##.####.#', // 7
  '#......##....##....##......#', // 8
  '######.##### ## #####.######', // 9
  '     #.##### ## #####.#     ', // 10
  '     #.##          ##.#     ', // 11
  '     #.## ###--### ##.#     ', // 12
  '######.## #      # ##.######', // 13
  'T    ..   #      #   ..    T', // 14  (tunnel row)
  '######.## #      # ##.######', // 15
  '     #.## ######## ##.#     ', // 16
  '     #.##          ##.#     ', // 17
  '     #.## ######## ##.#     ', // 18
  '######.## ######## ##.######', // 19
  '#............##............#', // 20
  '#.####.#####.##.#####.####.#', // 21
  '#.####.#####.##.#####.####.#', // 22
  '#o..##.......  .......##..o#', // 23
  '###.##.##.########.##.##.###', // 24
  '###.##.##.########.##.##.###', // 25
  '#......##....##....##......#', // 26
  '#.##########.##.##########.#', // 27
  '#.##########.##.##########.#', // 28
  '#..........................#', // 29
  '############################', // 30
];

function decode(ch: string): TileCode {
  switch (ch) {
    case '#': return 'WALL';
    case '.': return 'DOT';
    case 'o': return 'PELLET';
    case '-': return 'DOOR';
    case 'T': return 'TUNNEL';
    case ' ': return 'EMPTY';
    default: throw new Error(`unknown tile char: ${ch}`);
  }
}

function loadGrid(): TileCode[][] {
  if (RAW.length !== GRID_H) {
    throw new Error(`RAW has ${RAW.length} rows (expected ${GRID_H})`);
  }
  const rows: TileCode[][] = [];
  for (let y = 0; y < GRID_H; y++) {
    const line = RAW[y]!;
    if (line.length !== GRID_W) {
      throw new Error(`row ${y} has length ${line.length} (expected ${GRID_W})`);
    }
    const row: TileCode[] = [];
    for (let x = 0; x < GRID_W; x++) row.push(decode(line[x]!));
    rows.push(row);
  }
  return rows;
}

const GRID: TileCode[][] = loadGrid();

export function tileAt(x: number, y: number): TileCode {
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return 'WALL';
  return GRID[y]![x]!;
}

export function isWall(x: number, y: number): boolean {
  return tileAt(x, y) === 'WALL';
}
export function isDoor(x: number, y: number): boolean {
  return tileAt(x, y) === 'DOOR';
}
export function isTunnel(x: number, y: number): boolean {
  return tileAt(x, y) === 'TUNNEL';
}
/** Walkable for pac (not wall, not door). */
export function isWalkable(x: number, y: number): boolean {
  const t = tileAt(x, y);
  return t !== 'WALL' && t !== 'DOOR';
}
/** Walkable for ghosts (door is passable). */
export function isWalkableForGhost(x: number, y: number): boolean {
  const t = tileAt(x, y);
  return t !== 'WALL';
}

export function key(x: number, y: number): string { return `${x},${y}`; }

/** Return the set of dot-tile keys present at level start. */
export function initialDots(): Set<string> {
  const out = new Set<string>();
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (GRID[y]![x] === 'DOT') out.add(key(x, y));
    }
  }
  return out;
}

/** Return the set of power-pellet tile keys present at level start. */
export function initialPellets(): Set<string> {
  const out = new Set<string>();
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (GRID[y]![x] === 'PELLET') out.add(key(x, y));
    }
  }
  return out;
}

// Scatter-corner targets (off-map, canonical).
export const SCATTER_BLINKY: TilePos = { x: 25, y: -3 };
export const SCATTER_PINKY:  TilePos = { x: 2,  y: -3 };
export const SCATTER_INKY:   TilePos = { x: 27, y: 31 };
export const SCATTER_CLYDE:  TilePos = { x: 0,  y: 31 };

// Ghost-house geometry.
/** Left tile of the two-tile ghost-house door (x=13 and x=14 are both DOOR tiles). */
export const HOUSE_DOOR_TILE: TilePos = { x: 13, y: 12 };
export const HOUSE_CENTER:    TilePos = { x: 13, y: 14 };
export const GHOST_HOME = {
  blinky: { x: 13, y: 11 } as TilePos,
  pinky:  { x: 13, y: 14 } as TilePos,
  inky:   { x: 11, y: 14 } as TilePos,
  clyde:  { x: 15, y: 14 } as TilePos,
};

/** Pac's spawn tile (centered, just below the maze midline). */
export const PAC_SPAWN: TilePos = { x: 13, y: 23 };

/** Pixel position of a tile center, as Vec. */
export function tileToPx(t: TilePos): Vec {
  return { x: t.x * TILE + TILE / 2, y: t.y * TILE + TILE / 2 };
}
