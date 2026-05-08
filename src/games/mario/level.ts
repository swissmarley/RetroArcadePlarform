import { TILE, type LevelDef } from './entities.js';
export type { LevelDef };

// Level is 27 tiles tall (432px), width varies per level
const H = 27; // level height in tiles

function makeEmpty(w: number): string[] {
  const rows: string[] = [];
  for (let y = 0; y < H; y++) {
    rows.push(' '.repeat(w));
  }
  return rows;
}

function setTile(grid: string[], x: number, y: number, ch: string): void {
  if (y < 0 || y >= grid.length) return;
  const row = grid[y]!;
  if (x < 0 || x >= row.length) return;
  grid[y] = row.substring(0, x) + ch + row.substring(x + 1);
}

function fillRect(grid: string[], x: number, y: number, w: number, h: number, ch: string): void {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      setTile(grid, x + dx, y + dy, ch);
    }
  }
}

function placeGround(grid: string[], w: number, groundRow: number, gaps: Array<{ x: number; len: number }>): void {
  for (let x = 0; x < w; x++) {
    const inGap = gaps.some(g => x >= g.x && x < g.x + g.len);
    if (!inGap) {
      setTile(grid, x, groundRow, '#');
      setTile(grid, x, groundRow + 1, '#');
    }
  }
}

function placePipe(grid: string[], x: number, groundRow: number, height: number): void {
  for (let h = 0; h < height; h++) {
    setTile(grid, x, groundRow - 1 - h, '{');
    setTile(grid, x + 1, groundRow - 1 - h, '}');
  }
  setTile(grid, x, groundRow - 1 - height, '[');
  setTile(grid, x + 1, groundRow - 1 - height, ']');
}

function placeBlockRow(grid: string[], x: number, y: number, count: number, kind: string): void {
  for (let i = 0; i < count; i++) {
    setTile(grid, x + i, y, kind);
  }
}

function placeStaircase(grid: string[], x: number, groundRow: number, steps: number, dir: 1 | -1 = 1): void {
  for (let i = 0; i < steps; i++) {
    const sx = dir === 1 ? x + i : x - i;
    for (let j = 0; j <= i; j++) {
      setTile(grid, sx, groundRow - 1 - j, '#');
    }
  }
}

// ─── World 1-1: Overworld ───────────────────────────────────────────────────

function buildLevel1_1(): LevelDef {
  const w = 210;
  const grid = makeEmpty(w);
  const groundRow = 22; // 5 rows from bottom for ground area

  // Sky gradient and clouds (decorative, handled in render)
  // Ground with gaps
  placeGround(grid, w, groundRow, [
    { x: 68, len: 2 },
    { x: 86, len: 2 },
    { x: 152, len: 2 },
    { x: 158, len: 2 },
  ]);

  // Fill bottom rows below ground
  fillRect(grid, 0, groundRow + 2, w, H - groundRow - 2, '#');

  // Question blocks and bricks - floating rows
  // Row 1: y=14 (floating row)
  placeBlockRow(grid, 20, 15, 1, '?');
  placeBlockRow(grid, 22, 15, 1, 'Q'); // mushroom
  placeBlockRow(grid, 24, 15, 1, '?');

  placeBlockRow(grid, 80, 15, 1, '?');
  placeBlockRow(grid, 84, 15, 1, 'B');
  placeBlockRow(grid, 85, 15, 1, '?');
  placeBlockRow(grid, 86, 15, 1, 'B');

  // Row 2: y=10 (high floating row)
  placeBlockRow(grid, 100, 15, 3, 'B');
  placeBlockRow(grid, 104, 15, 1, 'Q'); // fire flower
  placeBlockRow(grid, 106, 15, 3, 'B');
  placeBlockRow(grid, 110, 15, 1, '?');
  placeBlockRow(grid, 112, 15, 1, '?');

  // Row 3: bricks at y=18
  placeBlockRow(grid, 30, 18, 5, 'B');
  placeBlockRow(grid, 60, 18, 3, 'B');
  placeBlockRow(grid, 120, 18, 4, 'B');
  placeBlockRow(grid, 140, 18, 6, 'B');

  // Hard blocks - small staircase area
  placeBlockRow(grid, 170, 18, 3, 'H');
  placeBlockRow(grid, 170, 15, 3, 'H');
  // 1-up hidden above
  setTile(grid, 171, 10, '1');

  // Pipes
  placePipe(grid, 28, groundRow, 2);
  placePipe(grid, 46, groundRow, 2);
  placePipe(grid, 58, groundRow, 3);
  placePipe(grid, 135, groundRow, 2);
  placePipe(grid, 160, groundRow, 3); // piranha pipe
  setTile(grid, 160, groundRow - 1 - 3, 'P');
  setTile(grid, 161, groundRow - 1 - 3, '}'); // fix pipe top for piranha

  // Staircases
  placeStaircase(grid, 180, groundRow, 4);
  placeStaircase(grid, 188, groundRow, 4, -1);
  fillRect(grid, 184, groundRow - 4, 4, 4, '#');

  // Flagpole area
  fillRect(grid, 200, groundRow - 1, 1, 1, '#');
  setTile(grid, 200, groundRow - 1, 'F');
  for (let fy = groundRow - 12; fy < groundRow - 1; fy++) {
    setTile(grid, 200, fy, 'f');
  }
  setTile(grid, 200, groundRow - 13, 'T');

  // Castle
  const castleX = 205;
  fillRect(grid, castleX, groundRow - 4, 5, 4, 'C');
  setTile(grid, castleX + 1, groundRow - 5, 'C');
  setTile(grid, castleX + 2, groundRow - 5, 'D');
  setTile(grid, castleX + 3, groundRow - 5, 'C');
  fillRect(grid, castleX, groundRow - 7, 5, 2, 'C');

  // Mario spawn
  setTile(grid, 4, groundRow - 1, 'M');

  // Enemies
  setTile(grid, 22, groundRow - 1, 'G');
  setTile(grid, 40, groundRow - 1, 'G');
  setTile(grid, 52, groundRow - 1, 'K');
  setTile(grid, 80, groundRow - 1, 'G');
  setTile(grid, 98, groundRow - 1, 'K');
  setTile(grid, 112, groundRow - 1, 'G');
  setTile(grid, 130, groundRow - 1, 'G');
  setTile(grid, 142, groundRow - 1, 'K');
  setTile(grid, 175, groundRow - 1, 'G');

  return { width: w, height: H, grid, theme: 'overworld', timeLimit: 400 };
}

// ─── World 1-2: Underground ──────────────────────────────────────────────────

function buildLevel1_2(): LevelDef {
  const w = 200;
  const grid = makeEmpty(w);
  const groundRow = 22;

  // Ceiling rows for underground feel
  fillRect(grid, 0, 0, w, 3, '#');

  // Ground with more gaps
  placeGround(grid, w, groundRow, [
    { x: 40, len: 3 },
    { x: 65, len: 2 },
    { x: 90, len: 3 },
    { x: 110, len: 3 },
    { x: 140, len: 2 },
    { x: 170, len: 3 },
  ]);
  fillRect(grid, 0, groundRow + 2, w, H - groundRow - 2, '#');

  // Brick and question blocks
  placeBlockRow(grid, 15, 15, 1, '?');
  placeBlockRow(grid, 17, 15, 1, 'Q');
  placeBlockRow(grid, 19, 15, 1, '?');
  placeBlockRow(grid, 16, 15, 0, ''); // skip

  placeBlockRow(grid, 50, 12, 3, 'B');
  placeBlockRow(grid, 54, 12, 1, '?');

  placeBlockRow(grid, 75, 15, 1, 'Q'); // star
  placeBlockRow(grid, 77, 15, 1, '?');

  placeBlockRow(grid, 100, 15, 4, 'B');
  placeBlockRow(grid, 105, 15, 1, 'Q'); // fire flower

  placeBlockRow(grid, 130, 15, 5, 'B');
  placeBlockRow(grid, 132, 15, 1, '?');

  // Bricks at various heights
  placeBlockRow(grid, 30, 18, 4, 'B');
  placeBlockRow(grid, 80, 18, 3, 'B');
  placeBlockRow(grid, 120, 18, 4, 'B');
  placeBlockRow(grid, 155, 18, 6, 'B');

  // Pipes
  placePipe(grid, 20, groundRow, 2);
  placePipe(grid, 55, groundRow, 3);
  placePipe(grid, 100, groundRow, 2);
  placePipe(grid, 145, groundRow, 3);

  // Staircase at end
  placeStaircase(grid, 180, groundRow, 4);
  placeStaircase(grid, 188, groundRow, 4, -1);
  fillRect(grid, 184, groundRow - 4, 4, 4, '#');

  // Flag + Castle
  fillRect(grid, 196, groundRow - 1, 1, 1, '#');
  setTile(grid, 196, groundRow - 1, 'F');
  for (let fy = groundRow - 12; fy < groundRow - 1; fy++) {
    setTile(grid, 196, fy, 'f');
  }
  setTile(grid, 196, groundRow - 13, 'T');

  // Mario spawn
  setTile(grid, 4, groundRow - 1, 'M');

  // Enemies (buzzy beetles underground)
  setTile(grid, 18, groundRow - 1, 'G');
  setTile(grid, 35, groundRow - 1, 'K');
  setTile(grid, 60, groundRow - 1, 'G');
  setTile(grid, 72, groundRow - 1, 'G');
  setTile(grid, 95, groundRow - 1, 'K');
  setTile(grid, 115, groundRow - 1, 'G');
  setTile(grid, 128, groundRow - 1, 'G');
  setTile(grid, 150, groundRow - 1, 'K');
  setTile(grid, 165, groundRow - 1, 'G');

  return { width: w, height: H, grid, theme: 'underground', timeLimit: 400 };
}

// ─── World 1-3: Overworld (harder) ───────────────────────────────────────────

function buildLevel1_3(): LevelDef {
  const w = 220;
  const grid = makeEmpty(w);
  const groundRow = 22;

  placeGround(grid, w, groundRow, [
    { x: 45, len: 3 },
    { x: 70, len: 3 },
    { x: 95, len: 2 },
    { x: 120, len: 3 },
    { x: 145, len: 3 },
    { x: 165, len: 2 },
    { x: 185, len: 3 },
  ]);
  fillRect(grid, 0, groundRow + 2, w, H - groundRow - 2, '#');

  // Floating blocks - more complex arrangement
  placeBlockRow(grid, 20, 15, 1, '?');
  placeBlockRow(grid, 22, 15, 1, 'Q'); // mushroom
  placeBlockRow(grid, 25, 15, 3, 'B');
  placeBlockRow(grid, 29, 15, 1, 'Q'); // star

  placeBlockRow(grid, 55, 15, 2, '?');
  placeBlockRow(grid, 60, 15, 5, 'B');

  placeBlockRow(grid, 80, 15, 3, 'B');
  placeBlockRow(grid, 84, 15, 1, '?');

  placeBlockRow(grid, 105, 15, 2, 'Q'); // fire flower + 1-up
  placeBlockRow(grid, 108, 15, 3, '?');

  placeBlockRow(grid, 135, 15, 4, 'B');
  placeBlockRow(grid, 140, 15, 1, 'Q');

  placeBlockRow(grid, 160, 18, 5, 'B');
  placeBlockRow(grid, 175, 15, 3, 'B');

  // Pipes (more of them)
  placePipe(grid, 30, groundRow, 2);
  placePipe(grid, 50, groundRow, 3);
  placePipe(grid, 75, groundRow, 2);
  placePipe(grid, 115, groundRow, 2);
  placePipe(grid, 138, groundRow, 3);
  placePipe(grid, 175, groundRow, 2);

  // Piranha pipe
  placePipe(grid, 90, groundRow, 3);
  setTile(grid, 90, groundRow - 1 - 3, 'P');
  setTile(grid, 91, groundRow - 1 - 3, '}');

  // End sequence
  placeStaircase(grid, 190, groundRow, 5);
  placeStaircase(grid, 200, groundRow, 5, -1);
  fillRect(grid, 195, groundRow - 5, 5, 5, '#');

  // Flag
  fillRect(grid, 210, groundRow - 1, 1, 1, '#');
  setTile(grid, 210, groundRow - 1, 'F');
  for (let fy = groundRow - 12; fy < groundRow - 1; fy++) {
    setTile(grid, 210, fy, 'f');
  }
  setTile(grid, 210, groundRow - 13, 'T');

  // Castle
  const cx = 215;
  fillRect(grid, cx, groundRow - 4, 5, 4, 'C');
  setTile(grid, cx + 1, groundRow - 5, 'C');
  setTile(grid, cx + 2, groundRow - 5, 'D');
  setTile(grid, cx + 3, groundRow - 5, 'C');
  fillRect(grid, cx, groundRow - 7, 5, 2, 'C');

  // Platforms
  fillRect(grid, 65, groundRow - 5, 3, 1, '=');

  // Spawn
  setTile(grid, 4, groundRow - 1, 'M');

  // Enemies (harder mix)
  setTile(grid, 20, groundRow - 1, 'G');
  setTile(grid, 40, groundRow - 1, 'K');
  setTile(grid, 58, groundRow - 1, 'G');
  setTile(grid, 65, groundRow - 1, 'R'); // red koopa
  setTile(grid, 82, groundRow - 1, 'G');
  setTile(grid, 100, groundRow - 1, 'K');
  setTile(grid, 110, groundRow - 1, 'G');
  setTile(grid, 128, groundRow - 1, 'R');
  setTile(grid, 140, groundRow - 1, 'G');
  setTile(grid, 155, groundRow - 1, 'K');
  setTile(grid, 170, groundRow - 1, 'G');
  setTile(grid, 185, groundRow - 1, 'G');

  return { width: w, height: H, grid, theme: 'overworld', timeLimit: 380 };
}

// ─── World 1-4: Castle ──────────────────────────────────────────────────────

function buildLevel1_4(): LevelDef {
  const w = 210;
  const grid = makeEmpty(w);
  const groundRow = 22;

  // Castle theme - stone ceiling/floor
  fillRect(grid, 0, 0, w, 2, 'C');
  fillRect(grid, 0, groundRow + 2, w, H - groundRow - 2, 'C');

  placeGround(grid, w, groundRow, [
    { x: 50, len: 3 },
    { x: 80, len: 3 },
    { x: 110, len: 2 },
    { x: 140, len: 3 },
  ]);

  // Lava pits under gaps
  for (const gap of [{ x: 50, len: 3 }, { x: 80, len: 3 }, { x: 110, len: 2 }, { x: 140, len: 3 }]) {
    fillRect(grid, gap.x, groundRow, gap.len, 2, 'L');
  }

  // Blocks in castle
  placeBlockRow(grid, 20, 15, 1, '?');
  placeBlockRow(grid, 25, 15, 2, 'B');
  placeBlockRow(grid, 35, 15, 1, 'Q'); // star

  placeBlockRow(grid, 60, 15, 3, 'B');
  placeBlockRow(grid, 64, 15, 1, 'Q'); // fire flower

  placeBlockRow(grid, 90, 15, 4, 'B');
  placeBlockRow(grid, 95, 15, 1, '?');

  placeBlockRow(grid, 120, 18, 3, 'B');
  placeBlockRow(grid, 130, 15, 3, 'B');

  // Hard blocks
  placeBlockRow(grid, 150, 15, 3, 'H');
  placeBlockRow(grid, 155, 18, 2, 'H');

  // Bridge before Bowser
  fillRect(grid, 170, groundRow - 1, 15, 1, '_');

  // Bowser area
  fillRect(grid, 185, groundRow - 1, 3, 1, '#');

  // Axe
  setTile(grid, 190, groundRow - 1, 'A');

  // Past Bowser - castle exit
  fillRect(grid, 193, groundRow - 1, 1, 1, '#');
  setTile(grid, 193, groundRow - 1, 'F');
  for (let fy = groundRow - 8; fy < groundRow - 1; fy++) {
    setTile(grid, 193, fy, 'f');
  }
  setTile(grid, 193, groundRow - 9, 'T');

  // Toadstool
  setTile(grid, 200, groundRow - 1, 'Z');

  // Mario spawn
  setTile(grid, 4, groundRow - 1, 'M');

  // Enemies
  setTile(grid, 15, groundRow - 1, 'G');
  setTile(grid, 30, groundRow - 1, 'K');
  setTile(grid, 55, groundRow - 1, 'G');
  setTile(grid, 70, groundRow - 1, 'G');
  setTile(grid, 95, groundRow - 1, 'K');
  setTile(grid, 115, groundRow - 1, 'G');
  setTile(grid, 135, groundRow - 1, 'G');
  setTile(grid, 160, groundRow - 1, 'K');

  // Fire bars (handled as special entities in render)
  setTile(grid, 40, 15, '*');
  setTile(grid, 100, 15, '*');
  setTile(grid, 155, 15, '*');

  // Bowser spawn
  setTile(grid, 187, groundRow - 1, 'X');

  return { width: w, height: H, grid, theme: 'castle', timeLimit: 350 };
}

// ─── Level lookup ─────────────────────────────────────────────────────────────

const LEVEL_BUILDERS: Array<() => LevelDef> = [
  buildLevel1_1,
  buildLevel1_2,
  buildLevel1_3,
  buildLevel1_4,
];

export function getLevelDef(stageNum: number): { world: number; level: number; def: LevelDef } {
  const idx = (stageNum - 1) % LEVEL_BUILDERS.length;
  const builder = LEVEL_BUILDERS[idx]!;
  // Cycle worlds: each 4 stages = one world
  const world = Math.floor((stageNum - 1) / LEVEL_BUILDERS.length) + 1;
  const level = ((stageNum - 1) % LEVEL_BUILDERS.length) + 1;
  return { world, level, def: builder() };
}

// Tile helpers
export function isSolid(ch: string): boolean {
  return ch === '#' || ch === 'B' || ch === '?' || ch === 'Q' ||
    ch === 'H' || ch === 'E' || ch === '[' || ch === ']' ||
    ch === '{' || ch === '}' || ch === 'P' || ch === 'C' ||
    ch === '=' || ch === 'f' || ch === '1' || ch === 's' || ch === 'U';
}

export function isBreakable(ch: string): boolean {
  return ch === 'B';
}

export function isBumpable(ch: string): boolean {
  return ch === '?' || ch === 'Q' || ch === 'U' || ch === 'f' || ch === 's' || ch === '1';
}

export function isPipe(ch: string): boolean {
  return ch === '[' || ch === ']' || ch === '{' || ch === '}' || ch === 'P';
}

export function isLavaGap(ch: string): boolean {
  return ch === 'L';
}

export function itemInBlock(ch: string): string | null {
  if (ch === '?' || ch === 'Q' || ch === 'U' || ch === 'f' || ch === 's' || ch === '1') {
    return ch;
  }
  return null;
}

export function blockItemKind(ch: string): 'coin' | 'mushroom' | 'fire-flower' | 'star' | 'one-up' {
  switch (ch) {
    case '?': return 'coin';
    case 'Q':
    case 'U': return 'mushroom';
    case 'f': return 'fire-flower';
    case 's': return 'star';
    case '1': return 'one-up';
    default: return 'coin';
  }
}

export function getTileAt(grid: string[], tx: number, ty: number): string {
  if (ty < 0 || ty >= grid.length) return ' ';
  const row = grid[ty]!;
  if (tx < 0 || tx >= row.length) return ' ';
  return row[tx]!;
}

export function setTileAt(grid: string[], tx: number, ty: number, ch: string): void {
  setTile(grid, tx, ty, ch);
}
