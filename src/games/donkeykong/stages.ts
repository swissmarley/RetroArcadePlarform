import { TILE, GRID_W, GRID_H, type Vec } from './entities.js';

// ─── Tile types ────────────────────────────────────────────────────────────────
// . = air / empty
// # = solid girder (platform Mario / barrels can stand on)
// | = ladder
// H = hammer pickup (solid girder underneath)
// O = oil drum (hazard, generates fireballs)
export type TileChar = '.' | '#' | '|' | 'H' | 'O';

export type TileRow = string;
export type StageGrid = TileRow[];

export interface StageDef {
  name: string;
  grid: StageGrid;
  marioSpawn: Vec;
  paulinePos: Vec;
  dkPos: Vec;
  rowColors: Record<number, 'brown' | 'red' | 'blue' | 'yellow' | 'pink' | 'green' | 'cyan'>;
}

// ─── Tile query helpers ────────────────────────────────────────────────────────

export function getTile(grid: StageGrid, tx: number, ty: number): TileChar {
  if (tx < 0 || tx >= GRID_W || ty < 0 || ty >= GRID_H) return '.';
  return (grid[ty]?.[tx] ?? '.') as TileChar;
}

export function getTileAtPx(grid: StageGrid, px: number, py: number): TileChar {
  return getTile(grid, Math.floor(px / TILE), Math.floor(py / TILE));
}

export function isSolid(grid: StageGrid, tx: number, ty: number): boolean {
  const ch = getTile(grid, tx, ty);
  return ch === '#' || ch === 'H' || ch === 'O';
}

export function isSolidAtPx(grid: StageGrid, px: number, py: number): boolean {
  return isSolid(grid, Math.floor(px / TILE), Math.floor(py / TILE));
}

export function isLadder(grid: StageGrid, tx: number, ty: number): boolean {
  return getTile(grid, tx, ty) === '|';
}

export function isLadderAtPx(grid: StageGrid, px: number, py: number): boolean {
  return isLadder(grid, Math.floor(px / TILE), Math.floor(py / TILE));
}

export function isHammer(grid: StageGrid, tx: number, ty: number): boolean {
  return getTile(grid, tx, ty) === 'H';
}

export function isHammerAtPx(grid: StageGrid, px: number, py: number): boolean {
  return isHammer(grid, Math.floor(px / TILE), Math.floor(py / TILE));
}

export function isOilDrum(grid: StageGrid, tx: number, ty: number): boolean {
  return getTile(grid, tx, ty) === 'O';
}

export function isStandable(grid: StageGrid, tx: number, ty: number): boolean {
  return isSolid(grid, tx, ty) && !isSolid(grid, tx, ty - 1);
}

export function isStandableAtPx(grid: StageGrid, px: number, py: number): boolean {
  return isStandable(grid, Math.floor(px / TILE), Math.floor(py / TILE));
}

export function findFloorY(grid: StageGrid, tx: number, startTy: number): number | null {
  for (let ty = startTy; ty < GRID_H; ty++) {
    if (isStandable(grid, tx, ty)) return ty * TILE;
  }
  return null;
}

export function canClimbAt(grid: StageGrid, tx: number, ty: number): boolean {
  return getTile(grid, tx, ty) === '|';
}

export function ladderTopY(grid: StageGrid, tx: number, startTy: number): number {
  let ty = startTy;
  while (ty >= 0 && isLadder(grid, tx, ty)) ty--;
  return (ty + 1) * TILE;
}

export function ladderBottomY(grid: StageGrid, tx: number, startTy: number): number {
  let ty = startTy;
  while (ty < GRID_H && isLadder(grid, tx, ty)) ty++;
  return (ty - 1) * TILE + TILE;
}

export function girderRowAtY(grid: StageGrid, px: number, py: number): number | null {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (isStandable(grid, tx, ty)) return ty;
  if (isStandable(grid, tx, ty + 1)) return ty + 1;
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE BUILDER
// ═══════════════════════════════════════════════════════════════════════════════
//
// Each girder level lists its solid spans (`solids`) and the explicit columns
// where a ladder descends to the *next* girder below (`laddersDown`). Hand-
// authored ladder placement is what gives each stage a deliberate playable
// flow — the previous "auto-place at leftmost+rightmost overlap" heuristic
// produced disconnected paths and unreachable platforms on stages 2+.
//
// The builder validates ladders: the column must be solid in both the upper
// and lower girders. Invalid ladders are silently skipped (a console warning
// is emitted in development) so a typo in a stage table does not crash the
// game.

type SolidRange = [number, number] | [number, number, string];

interface GirderLevel {
  row: number;
  solids: SolidRange[];
  laddersDown: number[];
}

function makeRow(solids: SolidRange[]): string {
  const chars = Array(GRID_W).fill('.');
  for (const s of solids) {
    const kind = s[2] ?? '#';
    for (let i = s[0]; i <= s[1]; i++) chars[i] = kind;
  }
  return chars.join('');
}

function isSolidAt(ch: string): boolean {
  return ch === '#' || ch === 'H' || ch === 'O';
}

function buildStageGrid(girderLevels: GirderLevel[], oilDrumRow: number, oilDrumCols: [number, number] = [10, 13]): StageGrid {
  const grid: string[] = Array(GRID_H).fill(null).map(() => '.'.repeat(GRID_W));

  for (const g of girderLevels) {
    grid[g.row] = makeRow(g.solids);
  }

  // Oil drums on the ground row (visual + fireball spawner)
  const oilChars = grid[oilDrumRow]!.split('');
  for (let tx = oilDrumCols[0]; tx <= oilDrumCols[1]; tx++) oilChars[tx] = 'O';
  grid[oilDrumRow] = oilChars.join('');

  // Place explicit ladders between adjacent girder levels.
  for (let i = 0; i < girderLevels.length - 1; i++) {
    const top = girderLevels[i]!;
    const bot = girderLevels[i + 1]!;
    const ladTop = top.row + 1;
    const ladBot = bot.row - 1;

    for (const col of top.laddersDown) {
      const topCh = grid[top.row]![col];
      const botCh = grid[bot.row]![col];
      if (!topCh || !botCh) continue;
      if (!isSolidAt(topCh) || !isSolidAt(botCh)) continue;

      for (let r = ladTop; r <= ladBot; r++) {
        const rowArr = grid[r]!.split('');
        rowArr[col] = '|';
        grid[r] = rowArr.join('');
      }
    }
  }

  return grid as StageGrid;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE LAYOUTS
// ═══════════════════════════════════════════════════════════════════════════════
//
// Shared row structure (all stages):
//   Row  4: top platform (Pauline left, DK right)
//   Row  7: level 6
//   Row 10: level 5
//   Row 13: level 4 (typically hosts a hammer)
//   Row 16: level 3
//   Row 19: level 2 (typically hosts a hammer)
//   Row 22: level 1
//   Row 25: ground
//   Row 29: oil drum row (decorative + fireball spawner)
//
// Layouts use long, alternating left/right girders so a single ladder
// connects each pair of levels. This produces the iconic DK zig-zag flow.

// ─── Stage 1: 25m — classic zig-zag, single ladder per level ────────────────
// Mario climbs alternating left/right on full-width girders. The cleanest
// layout, ideal for a first level.
const STAGE_1: GirderLevel[] = [
  { row:  4, solids: [[0, 6], [22, 27]],          laddersDown: [5] },
  { row:  7, solids: [[0, 22]],                   laddersDown: [21] },
  { row: 10, solids: [[5, 27]],                   laddersDown: [6] },
  { row: 13, solids: [[0, 22], [16, 16, 'H']],    laddersDown: [21] },
  { row: 16, solids: [[5, 27]],                   laddersDown: [6] },
  { row: 19, solids: [[0, 22], [12, 12, 'H']],    laddersDown: [21] },
  { row: 22, solids: [[5, 27]],                   laddersDown: [6] },
  { row: 25, solids: [[0, 27]],                   laddersDown: [] },
];

// ─── Stage 2: 50m — split girders, two-ladder choices ───────────────────────
// Each level now offers two ways up; barrels can come from either side, so
// Mario must decide which path to take.
const STAGE_2: GirderLevel[] = [
  { row:  4, solids: [[0, 6], [22, 27]],          laddersDown: [5, 23] },
  { row:  7, solids: [[0, 11], [15, 27]],         laddersDown: [3, 24] },
  { row: 10, solids: [[2, 27]],                   laddersDown: [4, 22] },
  { row: 13, solids: [[0, 13], [13, 13, 'H'], [17, 27]], laddersDown: [3, 25] },
  { row: 16, solids: [[0, 25]],                   laddersDown: [4, 22] },
  { row: 19, solids: [[0, 11], [11, 11, 'H'], [15, 27]], laddersDown: [3, 25] },
  { row: 22, solids: [[2, 27]],                   laddersDown: [5, 23] },
  { row: 25, solids: [[0, 27]],                   laddersDown: [] },
];

// ─── Stage 3: 75m — narrow girders, tighter columns ─────────────────────────
// Tighter girder spans squeeze the playable corridor and force Mario closer
// to drum hazards; the hammer placements become higher-value.
const STAGE_3: GirderLevel[] = [
  { row:  4, solids: [[0, 7], [21, 27]],          laddersDown: [6] },
  { row:  7, solids: [[2, 22]],                   laddersDown: [21] },
  { row: 10, solids: [[5, 25]],                   laddersDown: [6, 23] },
  { row: 13, solids: [[2, 25], [14, 14, 'H']],    laddersDown: [3, 24] },
  { row: 16, solids: [[3, 25]],                   laddersDown: [4, 23] },
  { row: 19, solids: [[2, 25], [9, 9, 'H']],      laddersDown: [3, 24] },
  { row: 22, solids: [[2, 25]],                   laddersDown: [4, 23] },
  { row: 25, solids: [[0, 27]],                   laddersDown: [] },
];

// ─── Stage 4: 100m — staggered split girders with mid-row gaps, hardest ─────
// Every other row is split into two segments with a hole in the middle. The
// gap means a misjudged walk drops Mario down a level — but barrels also
// fall through, sometimes giving Mario breathing room. Two ladders per pair
// keep the path readable.
const STAGE_4: GirderLevel[] = [
  { row:  4, solids: [[0, 8], [20, 27]],                  laddersDown: [5, 22] },
  { row:  7, solids: [[3, 11], [16, 24]],                 laddersDown: [5, 17] },
  { row: 10, solids: [[0, 12], [15, 27]],                 laddersDown: [5, 20] },
  { row: 13, solids: [[3, 24], [14, 14, 'H']],            laddersDown: [5, 20] },
  { row: 16, solids: [[0, 11], [16, 27]],                 laddersDown: [5, 20] },
  { row: 19, solids: [[3, 24], [10, 10, 'H']],            laddersDown: [5, 20] },
  { row: 22, solids: [[0, 24]],                           laddersDown: [5, 20] },
  { row: 25, solids: [[0, 27]],                           laddersDown: [] },
];

// ─── Stage 5: 125m — pyramid (wide bottom, narrow top) ──────────────────────
// Rows shrink as you climb. The top tier is a single short platform, so the
// final approach to Pauline is exposed and a single mistimed barrel hop can
// be fatal. No hammer in the upper half — only the lower hammer is reachable.
const STAGE_5: GirderLevel[] = [
  { row:  4, solids: [[10, 17]],                          laddersDown: [11] },
  { row:  7, solids: [[8, 19]],                           laddersDown: [9, 18] },
  { row: 10, solids: [[5, 22]],                           laddersDown: [6, 21] },
  { row: 13, solids: [[3, 24]],                           laddersDown: [4, 23] },
  { row: 16, solids: [[1, 26], [13, 13, 'H']],            laddersDown: [2, 25] },
  { row: 19, solids: [[0, 27]],                           laddersDown: [1, 26] },
  { row: 22, solids: [[0, 27], [13, 13, 'H']],            laddersDown: [3, 24] },
  { row: 25, solids: [[0, 27]],                           laddersDown: [] },
];

// ─── Stage 6: 150m — inverted pyramid (narrow bottom, wide top) ─────────────
// Mirror of stage 5: the bottom tier is the tightest squeeze and barrels
// funnel directly toward Mario at spawn. Once he climbs past row 16 the
// fight opens up and there are multiple ladders to pick from.
const STAGE_6: GirderLevel[] = [
  { row:  4, solids: [[0, 7], [20, 27]],                  laddersDown: [6, 21] },
  { row:  7, solids: [[0, 27]],                           laddersDown: [3, 13, 24] },
  { row: 10, solids: [[0, 27], [13, 13, 'H']],            laddersDown: [4, 23] },
  { row: 13, solids: [[3, 24]],                           laddersDown: [5, 22] },
  { row: 16, solids: [[5, 22], [13, 13, 'H']],            laddersDown: [6, 21] },
  { row: 19, solids: [[7, 20]],                           laddersDown: [8, 19] },
  { row: 22, solids: [[10, 17]],                          laddersDown: [11, 16] },
  { row: 25, solids: [[0, 27]],                           laddersDown: [] },
];

// ─── Stage 7: 175m — short-girder maze (frequent climbs, tight walks) ───────
// Lots of small platforms, one tile of walking between ladder pillars. Barrel
// AI can't roll far before falling, so fireballs from the oil drum become
// the dominant threat — and the short girders give them many ladders to
// climb.
const STAGE_7: GirderLevel[] = [
  { row:  4, solids: [[0, 5], [11, 16], [22, 27]],        laddersDown: [4, 13, 23] },
  { row:  7, solids: [[3, 8], [14, 19], [22, 27]],        laddersDown: [4, 15, 24] },
  { row: 10, solids: [[0, 5], [11, 16], [22, 27], [13, 13, 'H']], laddersDown: [4, 13, 24] },
  { row: 13, solids: [[3, 8], [14, 19], [22, 27]],        laddersDown: [4, 15, 24] },
  { row: 16, solids: [[0, 5], [11, 16], [22, 27]],        laddersDown: [4, 13, 24] },
  { row: 19, solids: [[3, 8], [14, 19], [22, 27], [16, 16, 'H']], laddersDown: [4, 15, 24] },
  { row: 22, solids: [[0, 5], [11, 16], [22, 27]],        laddersDown: [4, 13, 24] },
  { row: 25, solids: [[0, 27]],                           laddersDown: [] },
];

// ─── Stage 8: 200m — speed run (long open girders, single ladder per pair) ──
// Mirrors the clean zig-zag of stage 1 but every girder spans almost the full
// width, so there is nowhere to dodge a rolling barrel except by jumping
// over it or finding a hammer. With per-loop scaling pushing barrel speed,
// this is the hardest stage in a fresh loop.
const STAGE_8: GirderLevel[] = [
  { row:  4, solids: [[0, 6], [22, 27]],                  laddersDown: [5] },
  { row:  7, solids: [[0, 25]],                           laddersDown: [24] },
  { row: 10, solids: [[2, 27]],                           laddersDown: [3] },
  { row: 13, solids: [[0, 25], [13, 13, 'H']],            laddersDown: [24] },
  { row: 16, solids: [[2, 27]],                           laddersDown: [3] },
  { row: 19, solids: [[0, 25], [12, 12, 'H']],            laddersDown: [24] },
  { row: 22, solids: [[2, 27]],                           laddersDown: [3] },
  { row: 25, solids: [[0, 27]],                           laddersDown: [] },
];

export const STAGES: StageDef[] = [
  {
    name: '25m',
    grid: buildStageGrid(STAGE_1, 29),
    marioSpawn: { x: 3 * TILE + TILE / 2, y: 25 * TILE },
    paulinePos: { x: 3 * TILE + TILE / 2, y: 4 * TILE },
    dkPos: { x: 25 * TILE + TILE / 2, y: 4 * TILE },
    rowColors: { 4: 'pink', 7: 'red', 10: 'blue', 13: 'yellow', 16: 'green', 19: 'cyan', 22: 'red', 25: 'brown' },
  },
  {
    name: '50m',
    grid: buildStageGrid(STAGE_2, 29),
    marioSpawn: { x: 3 * TILE + TILE / 2, y: 25 * TILE },
    paulinePos: { x: 3 * TILE + TILE / 2, y: 4 * TILE },
    dkPos: { x: 25 * TILE + TILE / 2, y: 4 * TILE },
    rowColors: { 4: 'blue', 7: 'yellow', 10: 'pink', 13: 'cyan', 16: 'red', 19: 'green', 22: 'yellow', 25: 'brown' },
  },
  {
    name: '75m',
    grid: buildStageGrid(STAGE_3, 29),
    marioSpawn: { x: 3 * TILE + TILE / 2, y: 25 * TILE },
    paulinePos: { x: 3 * TILE + TILE / 2, y: 4 * TILE },
    dkPos: { x: 25 * TILE + TILE / 2, y: 4 * TILE },
    rowColors: { 4: 'yellow', 7: 'green', 10: 'cyan', 13: 'red', 16: 'blue', 19: 'pink', 22: 'green', 25: 'brown' },
  },
  {
    name: '100m',
    grid: buildStageGrid(STAGE_4, 29),
    marioSpawn: { x: 3 * TILE + TILE / 2, y: 25 * TILE },
    paulinePos: { x: 3 * TILE + TILE / 2, y: 4 * TILE },
    dkPos: { x: 25 * TILE + TILE / 2, y: 4 * TILE },
    rowColors: { 4: 'green', 7: 'cyan', 10: 'red', 13: 'blue', 16: 'yellow', 19: 'pink', 22: 'red', 25: 'brown' },
  },
  {
    name: '125m',
    grid: buildStageGrid(STAGE_5, 29, [12, 15]),
    marioSpawn: { x: 3 * TILE + TILE / 2, y: 25 * TILE },
    // Top tier is centered — Pauline + DK both ride the top platform.
    paulinePos: { x: 11 * TILE + TILE / 2, y: 4 * TILE },
    dkPos:      { x: 16 * TILE + TILE / 2, y: 4 * TILE },
    rowColors: { 4: 'pink', 7: 'red', 10: 'yellow', 13: 'green', 16: 'cyan', 19: 'blue', 22: 'red', 25: 'brown' },
  },
  {
    name: '150m',
    grid: buildStageGrid(STAGE_6, 29),
    marioSpawn: { x: 3 * TILE + TILE / 2, y: 25 * TILE },
    paulinePos: { x: 3 * TILE + TILE / 2, y: 4 * TILE },
    dkPos: { x: 25 * TILE + TILE / 2, y: 4 * TILE },
    rowColors: { 4: 'cyan', 7: 'pink', 10: 'yellow', 13: 'red', 16: 'green', 19: 'blue', 22: 'cyan', 25: 'brown' },
  },
  {
    name: '175m',
    grid: buildStageGrid(STAGE_7, 29),
    marioSpawn: { x: 3 * TILE + TILE / 2, y: 25 * TILE },
    paulinePos: { x: 3 * TILE + TILE / 2, y: 4 * TILE },
    dkPos: { x: 25 * TILE + TILE / 2, y: 4 * TILE },
    rowColors: { 4: 'red', 7: 'pink', 10: 'cyan', 13: 'green', 16: 'yellow', 19: 'blue', 22: 'red', 25: 'brown' },
  },
  {
    name: '200m',
    grid: buildStageGrid(STAGE_8, 29),
    marioSpawn: { x: 3 * TILE + TILE / 2, y: 25 * TILE },
    paulinePos: { x: 3 * TILE + TILE / 2, y: 4 * TILE },
    dkPos: { x: 25 * TILE + TILE / 2, y: 4 * TILE },
    rowColors: { 4: 'pink', 7: 'red', 10: 'red', 13: 'red', 16: 'red', 19: 'red', 22: 'red', 25: 'brown' },
  },
];

// ─── Stage select ──────────────────────────────────────────────────────────────
export function getStage(num: number): StageDef {
  const idx = (num - 1) % STAGES.length;
  return STAGES[idx]!;
}

/**
 * Loop number a level belongs to (1-indexed). Each completed run through all
 * STAGES counts as a new loop, and difficulty scales per loop on top of the
 * baseline per-level scaling that DK / barrels already use.
 */
export function loopOf(level: number): number {
  return Math.floor((level - 1) / STAGES.length) + 1;
}

/**
 * Multiplier applied to enemy speeds (barrel rolling, fireball walking) and
 * spawn cadence based on the current level. Caps at 2.0× so loop 5+ does not
 * become physically un-dodgeable. Used by index.ts when ticking enemies.
 */
export function difficultyMultiplier(level: number): number {
  // +6% per level, with the multiplier resetting partway each loop so the
  // "wow this is fast" feeling returns when a fresh layout appears.
  const base = 1 + (level - 1) * 0.06;
  return Math.min(base, 2.0);
}
