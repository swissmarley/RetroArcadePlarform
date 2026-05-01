// src/games/pacman/sprites.ts

export type PacFrame = 'closed' | 'half' | 'open';
export type GhostBodyFrame = 0 | 1;

/** Palette indices used by sprites. 0 = transparent. */
export const PALETTE = {
  TRANSPARENT: 0,
  YELLOW: 1,
  WHITE: 2,
  PUPIL: 3,
  GHOST_BODY: 4,
  GHOST_FRIGHT_BODY: 5,
  GHOST_FRIGHT_LIGHT: 6,
  GHOST_FRIGHT_FACE: 7,
  CHERRY_RED: 8,
  CHERRY_STEM: 9,
  STRAW_RED: 10,
  PEACH: 11,
  APPLE: 12,
  GRAPES: 13,
  GALAXIAN: 14,
  BELL: 15,
  KEY: 16,
} as const;

function rightFacing(frame: PacFrame): number[][] {
  const N = 14;
  const r = N / 2;
  const grid: number[][] = Array.from({ length: N }, () => Array(N).fill(0));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - r, dy = y + 0.5 - r;
      if (dx * dx + dy * dy <= r * r) grid[y]![x] = PALETTE.YELLOW;
    }
  }
  if (frame === 'closed') return grid;
  const halfAngle = frame === 'half' ? Math.PI * 25 / 180 : Math.PI * 55 / 180;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - r, dy = y + 0.5 - r;
      if (dx <= 0) continue;
      const a = Math.atan2(dy, dx);
      if (Math.abs(a) < halfAngle) grid[y]![x] = PALETTE.TRANSPARENT;
    }
  }
  return grid;
}

export const PAC_FRAMES: Record<PacFrame, number[][]> = {
  closed: rightFacing('closed'),
  half:   rightFacing('half'),
  open:   rightFacing('open'),
};

function buildGhostBody(frame: GhostBodyFrame): number[][] {
  const N = 14;
  const grid: number[][] = Array.from({ length: N }, () => Array(N).fill(0));
  const r = N / 2;
  for (let y = 0; y < r; y++) {
    for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - r, dy = y + 0.5 - r;
      if (dx * dx + dy * dy <= r * r) grid[y]![x] = PALETTE.GHOST_BODY;
    }
  }
  for (let y = Math.floor(r); y < N - 2; y++) {
    for (let x = 0; x < N; x++) grid[y]![x] = PALETTE.GHOST_BODY;
  }
  const skirt = N - 2;
  for (let x = 0; x < N; x++) {
    const tooth = Math.floor((x + (frame === 0 ? 0 : 2)) / 3) % 2 === 0;
    grid[skirt]![x] = tooth ? PALETTE.GHOST_BODY : PALETTE.TRANSPARENT;
    grid[skirt + 1]![x] = tooth ? PALETTE.GHOST_BODY : PALETTE.TRANSPARENT;
  }
  return grid;
}

export const GHOST_BODY: Record<GhostBodyFrame, number[][]> = {
  0: buildGhostBody(0),
  1: buildGhostBody(1),
};

export function ghostEyes(dir: 'up' | 'down' | 'left' | 'right'): number[][] {
  const N = 14;
  const grid: number[][] = Array.from({ length: N }, () => Array(N).fill(0));
  const eyeRow = 4;
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = 0; dx < 3; dx++) {
      grid[eyeRow + dy]![3 + dx] = PALETTE.WHITE;
      grid[eyeRow + dy]![8 + dx] = PALETTE.WHITE;
    }
  }
  let ox = 0, oy = 0;
  if (dir === 'left')  ox = -1;
  if (dir === 'right') ox = 1;
  if (dir === 'up')    oy = -1;
  if (dir === 'down')  oy = 1;
  grid[eyeRow + 1 + oy]![3 + 1 + ox] = PALETTE.PUPIL;
  grid[eyeRow + 1 + oy]![8 + 1 + ox] = PALETTE.PUPIL;
  return grid;
}

function buildFright(flash: boolean): number[][] {
  const N = 14;
  const body = flash ? PALETTE.GHOST_FRIGHT_LIGHT : PALETTE.GHOST_FRIGHT_BODY;
  const face = PALETTE.GHOST_FRIGHT_FACE;
  const grid: number[][] = Array.from({ length: N }, () => Array(N).fill(0));
  const r = N / 2;
  for (let y = 0; y < r; y++) {
    for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - r, dy = y + 0.5 - r;
      if (dx * dx + dy * dy <= r * r) grid[y]![x] = body;
    }
  }
  for (let y = Math.floor(r); y < N - 2; y++) {
    for (let x = 0; x < N; x++) grid[y]![x] = body;
  }
  grid[5]![4] = face;
  grid[5]![9] = face;
  for (let x = 2; x < N - 2; x++) {
    grid[9]![x] = (x % 2 === 0) ? face : PALETTE.TRANSPARENT;
  }
  return grid;
}

export const GHOST_FRIGHT: Record<'normal' | 'flash', number[][]> = {
  normal: buildFright(false),
  flash:  buildFright(true),
};

function simpleFruit(color: number): number[][] {
  const N = 14;
  const r = 5;
  const grid: number[][] = Array.from({ length: N }, () => Array(N).fill(0));
  const cx = N / 2, cy = N / 2 + 1;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r) grid[y]![x] = color;
    }
  }
  grid[2]![Math.floor(cx)] = PALETTE.CHERRY_STEM;
  grid[3]![Math.floor(cx)] = PALETTE.CHERRY_STEM;
  return grid;
}

export const FRUIT_SPRITES: Record<string, number[][]> = {
  cherry:     simpleFruit(PALETTE.CHERRY_RED),
  strawberry: simpleFruit(PALETTE.STRAW_RED),
  peach:      simpleFruit(PALETTE.PEACH),
  apple:      simpleFruit(PALETTE.APPLE),
  grapes:     simpleFruit(PALETTE.GRAPES),
  galaxian:   simpleFruit(PALETTE.GALAXIAN),
  bell:       simpleFruit(PALETTE.BELL),
  key:        simpleFruit(PALETTE.KEY),
};

export const GHOST_BODY_COLORS: Record<'blinky' | 'pinky' | 'inky' | 'clyde', string> = {
  blinky: '#ff0000',
  pinky:  '#ffb8de',
  inky:   '#00ffff',
  clyde:  '#ffb852',
};

export const FRIGHT_BODY_COLOR  = '#2121de';
export const FRIGHT_FLASH_COLOR = '#ffffff';
export const FRIGHT_FACE_COLOR  = '#ffb897';
