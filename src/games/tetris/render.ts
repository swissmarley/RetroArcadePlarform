import { COLORS, SHAPES, type PieceKind } from './pieces.js';
import { BOARD_W, BOARD_H, type Board, type Piece } from './board.js';

export const VIEW_W = 320;
export const VIEW_H = 240;
const CELL = 10;
const PLAY_X = 30;
const PLAY_Y = 20;
const PLAY_W = BOARD_W * CELL;   // 100
const PLAY_H = BOARD_H * CELL;   // 200
const PANEL_X = PLAY_X + PLAY_W + 16; // 146

export interface Scene {
  board: Board;
  active: Piece | null;
  ghost: Piece | null;        // same kind/rot/x as active, y = ghostY
  next: PieceKind | null;
  score: number;
  lines: number;
  level: number;
  flashRows?: number[];       // rows pulsing during 'clearing' phase
  flashOn?: boolean;          // toggles every frame group during clear
  gameOver?: boolean;
}

function drawCell(ctx: CanvasRenderingContext2D, gx: number, gy: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(PLAY_X + gx * CELL, PLAY_Y + gy * CELL, CELL - 1, CELL - 1);
}

function drawCellOutline(ctx: CanvasRenderingContext2D, gx: number, gy: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(PLAY_X + gx * CELL + 0.5, PLAY_Y + gy * CELL + 0.5, CELL - 2, CELL - 2);
}

export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene): void {
  // background
  ctx.fillStyle = '#0a0118';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // playfield border
  ctx.strokeStyle = '#3a1f5e';
  ctx.lineWidth = 1;
  ctx.strokeRect(PLAY_X - 1, PLAY_Y - 1, PLAY_W + 2, PLAY_H + 2);

  // locked cells
  for (let r = 0; r < BOARD_H; r++) {
    for (let c = 0; c < BOARD_W; c++) {
      const k = scene.board[r]![c];
      if (k) drawCell(ctx, c, r, COLORS[k]);
    }
  }

  // flash rows (during line clear)
  if (scene.flashRows && scene.flashRows.length > 0) {
    const color = scene.flashOn ? '#ffffff' : '#000000';
    for (const r of scene.flashRows) {
      ctx.fillStyle = color;
      ctx.fillRect(PLAY_X, PLAY_Y + r * CELL, PLAY_W, CELL - 1);
    }
  }

  // ghost piece (outline only)
  if (scene.ghost && scene.active) {
    ctx.globalAlpha = 0.4;
    for (const [dx, dy] of SHAPES[scene.ghost.kind][scene.ghost.rot]!) {
      drawCellOutline(ctx, scene.ghost.x + dx, scene.ghost.y + dy, COLORS[scene.ghost.kind]);
    }
    ctx.globalAlpha = 1;
  }

  // active piece
  if (scene.active) {
    for (const [dx, dy] of SHAPES[scene.active.kind][scene.active.rot]!) {
      drawCell(ctx, scene.active.x + dx, scene.active.y + dy, COLORS[scene.active.kind]);
    }
  }

  // side panel
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.fillStyle = '#00f0ff';
  ctx.fillText('NEXT', PANEL_X, PLAY_Y + 8);
  ctx.strokeStyle = '#3a1f5e';
  ctx.strokeRect(PANEL_X - 1, PLAY_Y + 14, 4 * CELL + 2, 4 * CELL + 2);
  if (scene.next) {
    for (const [dx, dy] of SHAPES[scene.next][0]!) {
      ctx.fillStyle = COLORS[scene.next];
      ctx.fillRect(PANEL_X + dx * CELL, PLAY_Y + 16 + dy * CELL, CELL - 1, CELL - 1);
    }
  }

  ctx.fillStyle = '#ffe600';
  ctx.fillText('SCORE', PANEL_X, PLAY_Y + 80);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scene.score.toString().padStart(6, '0'), PANEL_X, PLAY_Y + 92);

  ctx.fillStyle = '#ffe600';
  ctx.fillText('LEVEL', PANEL_X, PLAY_Y + 110);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scene.level.toString().padStart(2, '0'), PANEL_X, PLAY_Y + 122);

  ctx.fillStyle = '#ffe600';
  ctx.fillText('LINES', PANEL_X, PLAY_Y + 140);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scene.lines.toString().padStart(3, '0'), PANEL_X, PLAY_Y + 152);

  if (scene.gameOver) {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(PLAY_X, PLAY_Y, PLAY_W, PLAY_H);
    ctx.fillStyle = '#ff2bd6';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText('GAME', PLAY_X + 22, PLAY_Y + PLAY_H / 2 - 6);
    ctx.fillText('OVER', PLAY_X + 22, PLAY_Y + PLAY_H / 2 + 8);
  }
}

export function fitToCanvas(ctx: CanvasRenderingContext2D, canvasW: number, canvasH: number): void {
  // Letterbox: fit VIEW_W × VIEW_H into the canvas preserving aspect.
  const scale = Math.min(canvasW / VIEW_W, canvasH / VIEW_H);
  const ox = (canvasW - VIEW_W * scale) / 2;
  const oy = (canvasH - VIEW_H * scale) / 2;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
}
