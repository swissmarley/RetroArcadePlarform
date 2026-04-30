import type { AttractHandle } from '../../runtime/GameModule.js';
import type { PieceKind } from './pieces.js';
import {
  makeBoard, collides, lockPiece, findFullRows, clearRows, ghostY,
  type Board, type Piece,
} from './board.js';
import { drawScene, fitToCanvas, type Scene } from './render.js';

// Each entry: which piece, which rotation, target column (x).
// Chosen to gradually fill rows so a clear happens on screen.
const SCRIPT: Array<{ kind: PieceKind; rot: 0 | 1 | 2 | 3; x: number }> = [
  { kind: 'I', rot: 1, x: -2 },  // vertical I against left wall
  { kind: 'I', rot: 1, x: 6 },   // vertical I against right wall
  { kind: 'L', rot: 0, x: 0 },
  { kind: 'J', rot: 0, x: 5 },
  { kind: 'O', rot: 0, x: 3 },
  { kind: 'T', rot: 2, x: 1 },
  { kind: 'S', rot: 0, x: 6 },
  { kind: 'I', rot: 0, x: 3 },
  { kind: 'L', rot: 2, x: 5 },
  { kind: 'J', rot: 2, x: 0 },
  { kind: 'Z', rot: 0, x: 3 },
  { kind: 'O', rot: 0, x: 6 },
];

const FALL_MS = 380;     // time per piece to fall and lock
const PAUSE_MS = 250;    // brief pause after lock
const CLEAR_MS = 300;    // flash duration during line clears

type State = 'falling' | 'pause' | 'clearing' | 'reset';

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  const ctx2d = canvas.getContext('2d');
  if (!ctx2d) throw new Error('attract: 2d ctx unavailable');
  const ctx: CanvasRenderingContext2D = ctx2d;

  let board: Board = makeBoard();
  let scriptIdx = 0;
  let active: Piece | null = null;
  let startY = 0;
  let endY = 0;
  let phaseTimer = 0;
  let state: State = 'falling';
  let clearingRows: number[] = [];
  let flashOn = false;
  let flashAccum = 0;

  function startNextPiece(): void {
    if (scriptIdx >= SCRIPT.length) {
      state = 'reset';
      phaseTimer = 600;
      return;
    }
    const step = SCRIPT[scriptIdx]!;
    const trial: Piece = { kind: step.kind, rot: step.rot, x: step.x, y: 0 };
    // If invalid (would collide at spawn), skip ahead.
    if (collides(board, trial)) { scriptIdx++; startNextPiece(); return; }
    active = trial;
    startY = 0;
    endY = ghostY(board, trial);
    phaseTimer = 0;
    state = 'falling';
  }

  startNextPiece();

  function tick(dt: number): void {
    if (state === 'falling' && active) {
      phaseTimer += dt;
      const t = Math.min(1, phaseTimer / FALL_MS);
      const y = Math.round(startY + (endY - startY) * t);
      active = { ...active, y };
      if (t >= 1) {
        lockPiece(board, active);
        active = null;
        const full = findFullRows(board);
        if (full.length > 0) {
          clearingRows = full;
          phaseTimer = CLEAR_MS;
          flashOn = true;
          flashAccum = 0;
          state = 'clearing';
        } else {
          state = 'pause';
          phaseTimer = PAUSE_MS;
        }
      }
    } else if (state === 'pause') {
      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        scriptIdx++;
        startNextPiece();
      }
    } else if (state === 'clearing') {
      phaseTimer -= dt;
      flashAccum += dt;
      if (flashAccum >= 80) { flashOn = !flashOn; flashAccum = 0; }
      if (phaseTimer <= 0) {
        clearRows(board, clearingRows);
        clearingRows = [];
        state = 'pause';
        phaseTimer = PAUSE_MS;
      }
    } else if (state === 'reset') {
      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        board = makeBoard();
        scriptIdx = 0;
        startNextPiece();
      }
    }
  }

  function render(): void {
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.save();
    fitToCanvas(ctx, cw, ch);
    const scene: Scene = {
      board,
      active,
      ghost: null,
      next: null,
      score: 0,
      lines: 0,
      level: 0,
      ...(state === 'clearing' ? { flashRows: clearingRows, flashOn } : {}),
    };
    drawScene(ctx, scene);
    ctx.restore();
  }

  return {
    tick,
    render: () => render(),
    teardown: () => { /* nothing */ },
  };
}
