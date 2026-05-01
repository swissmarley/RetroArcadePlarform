import { GRID_W, GRID_H, type Cell, type Snake } from './board.js';
import type { PowerUpKind, ActiveEffects } from './powerups.js';

export const VIEW_W = 320;
export const VIEW_H = 240;

const CELL = 9;
const PLAY_X = 8;
const PLAY_Y = 24;
const PLAY_W = GRID_W * CELL;
const PLAY_H = GRID_H * CELL;
const PANEL_X = PLAY_X + PLAY_W + 8;

const COLOR_BG = '#0a0014';
const COLOR_GRID = '#1a0a2a';
const COLOR_BODY = '#ff2bd6';
const COLOR_HEAD = '#ff8df0';
const COLOR_APPLE = '#00f0ff';
const COLOR_OBST = '#3b1f6b';
const COLOR_TEXT = '#ffe600';
const COLOR_HUD = '#00f0ff';

const POWERUP_COLOR: Record<PowerUpKind, string> = {
  golden: '#ffe600',
  slow:   '#7fffff',
  shrink: '#ff2bd6',
  phase:  '#50fa7b',
  boost:  '#ff5f4d',
};

const POWERUP_GLYPH: Record<PowerUpKind, string> = {
  golden: 'G',
  slow:   'S',
  shrink: 'X',
  phase:  'P',
  boost:  'B',
};

export interface SpawnedPowerUp {
  kind: PowerUpKind;
  cell: Cell;
}

export interface Scene {
  snake: Snake;
  apple: Cell | null;
  obstacles: ReadonlySet<string>;
  powerUp: SpawnedPowerUp | null;
  effects: ActiveEffects;
  score: number;
  level: number;
  apples: number;
  levelFlashOn?: boolean;
  gameOver?: boolean;
}

export function fitToCanvas(ctx: CanvasRenderingContext2D, cw: number, ch: number): void {
  const scale = Math.min(cw / VIEW_W, ch / VIEW_H);
  const ox = (cw - VIEW_W * scale) / 2;
  const oy = (ch - VIEW_H * scale) / 2;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
}

export function drawScene(ctx: CanvasRenderingContext2D, s: Scene): void {
  ctx.fillStyle = COLOR_BG;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Play-field background tint so the arena reads as a distinct area
  ctx.fillStyle = '#140026';
  ctx.fillRect(PLAY_X, PLAY_Y, PLAY_W, PLAY_H);

  // Neon double border — outer cyan glow, inner magenta line
  ctx.strokeStyle = COLOR_APPLE; // cyan
  ctx.lineWidth = 2;
  ctx.strokeRect(PLAY_X - 2, PLAY_Y - 2, PLAY_W + 4, PLAY_H + 4);
  ctx.strokeStyle = COLOR_BODY; // magenta
  ctx.lineWidth = 1;
  ctx.strokeRect(PLAY_X - 0.5, PLAY_Y - 0.5, PLAY_W + 1, PLAY_H + 1);

  ctx.fillStyle = COLOR_OBST;
  for (const k of s.obstacles) {
    const [xs, ys] = k.split(',');
    const x = Number(xs); const y = Number(ys);
    ctx.fillRect(PLAY_X + x * CELL, PLAY_Y + y * CELL, CELL - 1, CELL - 1);
  }

  if (s.apple) {
    ctx.fillStyle = COLOR_APPLE;
    ctx.fillRect(PLAY_X + s.apple.x * CELL + 1, PLAY_Y + s.apple.y * CELL + 1, CELL - 3, CELL - 3);
  }

  if (s.powerUp) {
    ctx.fillStyle = POWERUP_COLOR[s.powerUp.kind];
    ctx.fillRect(PLAY_X + s.powerUp.cell.x * CELL, PLAY_Y + s.powerUp.cell.y * CELL, CELL - 1, CELL - 1);
    ctx.fillStyle = '#0a0014';
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.fillText(POWERUP_GLYPH[s.powerUp.kind],
      PLAY_X + s.powerUp.cell.x * CELL + 2,
      PLAY_Y + s.powerUp.cell.y * CELL + 7);
  }

  const segs = s.snake.segments;
  for (let i = segs.length - 1; i >= 0; i--) {
    const seg = segs[i]!;
    ctx.fillStyle = i === 0 ? COLOR_HEAD : COLOR_BODY;
    ctx.fillRect(PLAY_X + seg.x * CELL, PLAY_Y + seg.y * CELL, CELL - 1, CELL - 1);
  }
  if (segs.length > 0) {
    const h = segs[0]!;
    ctx.fillStyle = '#0a0014';
    ctx.fillRect(PLAY_X + h.x * CELL + 2, PLAY_Y + h.y * CELL + 2, 1, 1);
    ctx.fillRect(PLAY_X + h.x * CELL + 5, PLAY_Y + h.y * CELL + 2, 1, 1);
  }

  ctx.fillStyle = COLOR_TEXT;
  ctx.font = '10px "Press Start 2P", monospace';
  ctx.fillText('SNAKE', PLAY_X, 16);

  ctx.fillStyle = COLOR_HUD;
  ctx.font = '6px "Press Start 2P", monospace';
  let py = PLAY_Y + 4;
  const line = (label: string, val: string | number) => {
    ctx.fillText(label, PANEL_X, py);
    ctx.fillText(String(val), PANEL_X, py + 8);
    py += 22;
  };
  line('SCORE', s.score);
  line('LEVEL', s.level);
  line('APPLES', s.apples);

  ctx.fillText('FX', PANEL_X, py);
  py += 10;
  const drawFx = (kind: PowerUpKind, ms: number, durMs: number) => {
    if (ms <= 0) return;
    ctx.fillStyle = POWERUP_COLOR[kind];
    ctx.fillRect(PANEL_X, py, 8, 8);
    ctx.fillStyle = '#0a0014';
    ctx.fillText(POWERUP_GLYPH[kind], PANEL_X + 1, py + 6);
    ctx.fillStyle = POWERUP_COLOR[kind];
    const w = Math.max(0, Math.round(20 * (ms / durMs)));
    ctx.fillRect(PANEL_X + 12, py + 2, w, 4);
    py += 12;
    ctx.fillStyle = COLOR_HUD;
  };
  drawFx('slow',  s.effects.slowMs,  5000);
  drawFx('phase', s.effects.phaseMs, 3000);
  drawFx('boost', s.effects.boostMs, 4000);
  if (s.effects.goldenPending) {
    ctx.fillStyle = POWERUP_COLOR.golden;
    ctx.fillRect(PANEL_X, py, 8, 8);
    ctx.fillStyle = '#0a0014';
    ctx.fillText('G', PANEL_X + 1, py + 6);
    ctx.fillStyle = COLOR_HUD;
  }

  if (s.levelFlashOn) {
    ctx.fillStyle = 'rgba(255, 230, 0, 0.25)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = COLOR_TEXT;
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillText(`LEVEL ${s.level}`, VIEW_W / 2 - 50, VIEW_H / 2);
  }

  if (s.gameOver) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ff2bd6';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillText('GAME OVER', VIEW_W / 2 - 60, VIEW_H / 2);
  }
}
