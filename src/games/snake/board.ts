export const GRID_W = 24;
export const GRID_H = 16;

export type Direction = 'up' | 'down' | 'left' | 'right';
export interface Cell { x: number; y: number; }
export interface Snake { dir: Direction; segments: Cell[]; }

export function makeSnake(headX: number, headY: number): Snake {
  return {
    dir: 'right',
    segments: [
      { x: headX, y: headY },
      { x: headX - 1, y: headY },
      { x: headX - 2, y: headY },
    ],
  };
}

export function opposite(d: Direction): Direction {
  return d === 'up' ? 'down' : d === 'down' ? 'up' : d === 'left' ? 'right' : 'left';
}

const DELTA: Record<Direction, Cell> = {
  up:    { x: 0, y: -1 },
  down:  { x: 0, y:  1 },
  left:  { x: -1, y: 0 },
  right: { x:  1, y: 0 },
};

export function step(s: Snake, requestedDir: Direction, grow: boolean): Snake {
  const dir = requestedDir === opposite(s.dir) ? s.dir : requestedDir;
  const head = s.segments[0]!;
  const d = DELTA[dir];
  const newHead: Cell = { x: head.x + d.x, y: head.y + d.y };
  const segments = grow
    ? [newHead, ...s.segments]
    : [newHead, ...s.segments.slice(0, -1)];
  return { dir, segments };
}

export function cellKey(c: Cell): string { return `${c.x},${c.y}`; }

export function isBlocked(c: Cell, obstacles: ReadonlySet<string>, snakeSegs: ReadonlyArray<Cell>): boolean {
  if (c.x < 0 || c.x >= GRID_W || c.y < 0 || c.y >= GRID_H) return true;
  if (obstacles.has(cellKey(c))) return true;
  for (const s of snakeSegs) if (s.x === c.x && s.y === c.y) return true;
  return false;
}

export function randomEmptyCell(
  snakeSegs: ReadonlyArray<Cell>,
  obstacles: ReadonlySet<string>,
  rng: () => number,
): Cell | null {
  const free: Cell[] = [];
  const occupied = new Set<string>(obstacles);
  for (const s of snakeSegs) occupied.add(cellKey(s));
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (!occupied.has(cellKey({ x, y }))) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(rng() * free.length)]!;
}
