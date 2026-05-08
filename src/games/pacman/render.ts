import { TILE, type Dir } from './entities.js';
import {
  GRID_W, GRID_H, MAZE_VIEW_W, MAZE_VIEW_H,
  isWall, isDoor, key,
} from './maze.js';
import {
  PAC_FRAMES, GHOST_BODY, ghostEyes, GHOST_FRIGHT, FRUIT_SPRITES,
  GHOST_BODY_COLORS, FRIGHT_BODY_COLOR, FRIGHT_FLASH_COLOR, FRIGHT_FACE_COLOR,
  PALETTE, type PacFrame, type GhostBodyFrame,
} from './sprites.js';

const HUD_TOP = 24;
const HUD_BOTTOM = 24;
const FULL_W = MAZE_VIEW_W;
const FULL_H = HUD_TOP + MAZE_VIEW_H + HUD_BOTTOM; // 296

const DOT_COLOR = '#ffb897';

export interface Scene {
  pacX: number;
  pacY: number;
  pacDir: Dir;
  pacFrame: PacFrame;
  pacVisible: boolean;
  ghosts: ReadonlyArray<{
    name: 'blinky' | 'pinky' | 'inky' | 'clyde';
    x: number;
    y: number;
    dir: Dir;
    bodyFrame: GhostBodyFrame;
    rendering: 'normal' | 'frightenedBlue' | 'frightenedFlash' | 'eaten';
    visible: boolean;
  }>;
  dots: ReadonlySet<string>;
  pellets: ReadonlySet<string>;
  pelletBlinkOn: boolean;
  fruit: { x: number; y: number; kind: string } | null;
  score: number;
  highScore: number;
  level: number;
  lives: number;
  fruitHistory: ReadonlyArray<string>;
  overlay: 'none' | 'ready' | 'gameOver' | 'levelClear';
  levelClearWhite: boolean;
  ghostEatPopup: { x: number; y: number; score: number } | null;
}

export function fitToCanvas(ctx: CanvasRenderingContext2D, cw: number, ch: number): void {
  // Clear the full canvas (including any letterbox margins) before applying the
  // fit transform, so transient draws outside the FULL_W×FULL_H game area don't
  // accumulate as artifacts across frames.
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cw, ch);
  const scale = Math.min(cw / FULL_W, ch / FULL_H);
  const dx = Math.floor((cw - FULL_W * scale) / 2);
  const dy = Math.floor((ch - FULL_H * scale) / 2);
  ctx.translate(dx, dy);
  ctx.scale(scale, scale);
  // Clip drawing to the game's logical area so ghost sprites that overflow the
  // maze (e.g. mid tunnel-wrap) don't paint into the letterbox margins.
  ctx.beginPath();
  ctx.rect(0, 0, FULL_W, FULL_H);
  ctx.clip();
}

let mazeBakeBlue: HTMLCanvasElement | null = null;
let mazeBakeWhite: HTMLCanvasElement | null = null;

function bakeMaze(white: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MAZE_VIEW_W;
  c.height = MAZE_VIEW_H;
  const x = c.getContext('2d')!;
  const stroke = white ? '#ffffff' : '#3a3aff';
  const glow   = white ? '#ffffff' : '#1d1de8';
  x.lineWidth = 1;

  x.shadowColor = glow;
  x.shadowBlur = 6;
  x.strokeStyle = glow;
  drawWalls(x);
  x.shadowBlur = 0;
  x.strokeStyle = stroke;
  drawWalls(x);

  x.strokeStyle = '#ffb8de';
  x.beginPath();
  for (let y = 0; y < GRID_H; y++) {
    for (let xx = 0; xx < GRID_W; xx++) {
      if (isDoor(xx, y)) {
        x.moveTo(xx * TILE, y * TILE + TILE / 2);
        x.lineTo(xx * TILE + TILE, y * TILE + TILE / 2);
      }
    }
  }
  x.stroke();
  return c;
}

function drawWalls(x: CanvasRenderingContext2D): void {
  for (let y = 0; y < GRID_H; y++) {
    for (let xx = 0; xx < GRID_W; xx++) {
      if (!isWall(xx, y)) continue;
      const px = xx * TILE, py = y * TILE;
      x.beginPath();
      if (!isWall(xx, y - 1)) { x.moveTo(px, py); x.lineTo(px + TILE, py); }
      if (!isWall(xx, y + 1)) { x.moveTo(px, py + TILE); x.lineTo(px + TILE, py + TILE); }
      if (!isWall(xx - 1, y)) { x.moveTo(px, py); x.lineTo(px, py + TILE); }
      if (!isWall(xx + 1, y)) { x.moveTo(px + TILE, py); x.lineTo(px + TILE, py + TILE); }
      x.stroke();
    }
  }
}

function paletteColor(idx: number, ghost: 'blinky' | 'pinky' | 'inky' | 'clyde' | null): string | null {
  switch (idx) {
    case PALETTE.TRANSPARENT:       return null;
    case PALETTE.YELLOW:            return '#ffe600';
    case PALETTE.WHITE:             return '#ffffff';
    case PALETTE.PUPIL:             return '#0033ff';
    case PALETTE.GHOST_BODY:        return ghost ? GHOST_BODY_COLORS[ghost] : '#ff0000';
    case PALETTE.GHOST_FRIGHT_BODY: return FRIGHT_BODY_COLOR;
    case PALETTE.GHOST_FRIGHT_LIGHT:return FRIGHT_FLASH_COLOR;
    case PALETTE.GHOST_FRIGHT_FACE: return FRIGHT_FACE_COLOR;
    case PALETTE.CHERRY_RED:        return '#ff0000';
    case PALETTE.CHERRY_STEM:       return '#00aa00';
    case PALETTE.STRAW_RED:         return '#ff5050';
    case PALETTE.PEACH:             return '#ffb897';
    case PALETTE.APPLE:             return '#ff2222';
    case PALETTE.GRAPES:            return '#a050ff';
    case PALETTE.GALAXIAN:          return '#ff8000';
    case PALETTE.BELL:              return '#ffe600';
    case PALETTE.KEY:               return '#88ddff';
    default:                        return null;
  }
}

function blit(
  ctx: CanvasRenderingContext2D,
  grid: number[][],
  cx: number, cy: number,
  rotation: number,
  ghost: 'blinky' | 'pinky' | 'inky' | 'clyde' | null,
): void {
  const N = grid.length;
  ctx.save();
  ctx.translate(cx, cy);
  if (rotation !== 0) ctx.rotate(rotation);
  ctx.translate(-N / 2, -N / 2);
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < N; y++) {
    for (let xx = 0; xx < N; xx++) {
      const c = paletteColor(grid[y]![xx]!, ghost);
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(xx, y, 1, 1);
    }
  }
  ctx.restore();
}

const DIR_ROT: Record<Dir, number> = {
  right: 0,
  down:  Math.PI / 2,
  left:  Math.PI,
  up:    -Math.PI / 2,
};

export function drawScene(ctx: CanvasRenderingContext2D, s: Scene): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, FULL_W, FULL_H);

  if (!mazeBakeBlue)  mazeBakeBlue  = bakeMaze(false);
  if (!mazeBakeWhite) mazeBakeWhite = bakeMaze(true);
  const baked = s.overlay === 'levelClear' && s.levelClearWhite ? mazeBakeWhite : mazeBakeBlue;
  ctx.drawImage(baked, 0, HUD_TOP);

  ctx.save();
  ctx.translate(0, HUD_TOP);

  // Dots.
  ctx.fillStyle = DOT_COLOR;
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (s.dots.has(key(x, y))) {
        ctx.fillRect(x * TILE + TILE / 2 - 1, y * TILE + TILE / 2 - 1, 2, 2);
      }
    }
  }

  // Pellets.
  if (s.pelletBlinkOn) {
    ctx.fillStyle = DOT_COLOR;
    for (const k of s.pellets) {
      const [xs, ys] = k.split(',');
      const px = Number(xs) * TILE + TILE / 2;
      const py = Number(ys) * TILE + TILE / 2;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fruit.
  if (s.fruit) {
    const grid = FRUIT_SPRITES[s.fruit.kind] ?? FRUIT_SPRITES['cherry']!;
    blit(ctx, grid, s.fruit.x, s.fruit.y, 0, null);
  }

  // Pac.
  if (s.pacVisible) {
    const grid = PAC_FRAMES[s.pacFrame];
    blit(ctx, grid, s.pacX, s.pacY, DIR_ROT[s.pacDir], null);
  }

  // Ghosts.
  for (const g of s.ghosts) {
    if (!g.visible) continue;
    if (g.rendering === 'eaten') {
      blit(ctx, ghostEyes(g.dir), g.x, g.y, 0, null);
    } else if (g.rendering === 'frightenedBlue') {
      blit(ctx, GHOST_FRIGHT.normal, g.x, g.y, 0, null);
    } else if (g.rendering === 'frightenedFlash') {
      blit(ctx, GHOST_FRIGHT.flash, g.x, g.y, 0, null);
    } else {
      blit(ctx, GHOST_BODY[g.bodyFrame], g.x, g.y, 0, g.name);
      blit(ctx, ghostEyes(g.dir), g.x, g.y, 0, null);
    }
  }

  // Ghost-eat score popup.
  if (s.ghostEatPopup) {
    ctx.fillStyle = '#00ffff';
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.fillText(String(s.ghostEatPopup.score), s.ghostEatPopup.x - 10, s.ghostEatPopup.y);
  }

  // Overlays.
  ctx.font = '8px "Press Start 2P", monospace';
  if (s.overlay === 'ready') {
    ctx.fillStyle = '#ffe600';
    ctx.fillText('READY!', MAZE_VIEW_W / 2 - 24, 17 * TILE);
  } else if (s.overlay === 'gameOver') {
    ctx.fillStyle = '#ff0000';
    ctx.fillText('GAME OVER', MAZE_VIEW_W / 2 - 36, 17 * TILE);
  }

  ctx.restore();

  // Top HUD.
  ctx.fillStyle = '#ffffff';
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.fillText('1UP', 16, 8);
  ctx.fillText(String(s.score).padStart(6, '0'), 16, 18);
  ctx.fillText('HIGH SCORE', 80, 8);
  ctx.fillText(String(s.highScore).padStart(6, '0'), 88, 18);

  // Bottom HUD: lives + fruit history.
  ctx.save();
  ctx.translate(0, HUD_TOP + MAZE_VIEW_H);
  for (let i = 0; i < Math.max(0, s.lives - 1); i++) {
    blit(ctx, PAC_FRAMES.open, 12 + i * 16, 12, Math.PI, null);
  }
  for (let i = 0; i < s.fruitHistory.length; i++) {
    const k = s.fruitHistory[s.fruitHistory.length - 1 - i]!;
    const grid = FRUIT_SPRITES[k] ?? FRUIT_SPRITES['cherry']!;
    blit(ctx, grid, FULL_W - 12 - i * 16, 12, 0, null);
  }
  ctx.restore();
}
