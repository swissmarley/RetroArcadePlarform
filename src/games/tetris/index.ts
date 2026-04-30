import type {
  GameModule, GameInstance, GameHost as GameHostInfo, Services, InputFrame,
} from '../../runtime/GameModule.js';
import { BagRandomizer, type PieceKind } from './pieces.js';
import {
  makeBoard, collides, lockPiece, findFullRows, clearRows, ghostY,
  type Board, type Piece,
} from './board.js';
import { drawScene, fitToCanvas, type Scene } from './render.js';
import { makeAttract } from './attract.js';

const SOFT_DROP_MULT = 20;
const HARD_DROP_BONUS = 2;
const SOFT_DROP_BONUS = 1;
const LOCK_DELAY_MS = 500;
const MAX_LOCK_RESETS = 15;
const CLEAR_FLASH_MS = 350;
const LINE_POINTS = [0, 100, 300, 500, 800];

// DAS: how long to hold left/right before auto-repeat starts (ms), and the repeat rate (ms).
const DAS_DELAY_MS = 160;
const DAS_RATE_MS = 50;

type Phase = 'spawning' | 'falling' | 'locking' | 'clearing' | 'over';

function spawnPiece(kind: PieceKind): Piece {
  // Spawn near top-center: x=3 fits a 4-wide bounding box.
  return { kind, rot: 0, x: 3, y: 0 };
}

function gravityMs(level: number): number {
  return Math.max(50, 800 - (level - 1) * 70);
}

class TetrisInstance implements GameInstance {
  private board: Board = makeBoard();
  private active: Piece | null = null;
  private nextKind: PieceKind;
  private bag = new BagRandomizer();
  private score = 0;
  private lines = 0;
  private level = 1;
  private phase: Phase = 'spawning';
  private gravityAccum = 0;
  private lockTimer = 0;
  private lockResets = 0;
  private clearingRows: number[] = [];
  private clearingTimer = 0;
  private flashOn = false;
  private flashAccum = 0;
  private paused = false;

  // Per-frame edge tracking for shift repeat
  private dasDir: -1 | 0 | 1 = 0;
  private dasTimer = 0;
  private dasFired = false;

  constructor(private host: GameHostInfo, private services: Services) {
    this.nextKind = this.bag.next();
    this.spawn();
    this.services.audio.play('start-game');
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void { /* nothing to clean up */ }

  private spawn(): void {
    const kind = this.nextKind;
    this.nextKind = this.bag.next();
    const p = spawnPiece(kind);
    if (collides(this.board, p)) {
      this.phase = 'over';
      this.active = null;
      this.services.audio.play('gameover');
      this.services.exit('gameover', this.score);
      return;
    }
    this.active = p;
    this.phase = 'falling';
    this.gravityAccum = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
  }

  private tryMove(dx: number, dy: number): boolean {
    if (!this.active) return false;
    const moved = { ...this.active, x: this.active.x + dx, y: this.active.y + dy };
    if (collides(this.board, moved)) return false;
    this.active = moved;
    return true;
  }

  private tryRotate(dir: 1 | -1): boolean {
    if (!this.active) return false;
    const newRot = (((this.active.rot + dir) % 4) + 4) % 4 as 0 | 1 | 2 | 3;
    const candidates: Array<[number, number]> = this.active.kind === 'I'
      ? [[0, 0], [1, 0], [-1, 0], [2, 0], [-2, 0]]
      : [[0, 0], [1, 0], [-1, 0]];
    for (const [dx, dy] of candidates) {
      const trial = { ...this.active, rot: newRot, x: this.active.x + dx, y: this.active.y + dy };
      if (!collides(this.board, trial)) {
        this.active = trial;
        return true;
      }
    }
    return false;
  }

  private isOnGround(): boolean {
    if (!this.active) return false;
    return collides(this.board, { ...this.active, y: this.active.y + 1 });
  }

  private noteSuccessfulMove(): void {
    if (this.phase === 'locking') {
      if (this.lockResets < MAX_LOCK_RESETS) {
        this.lockTimer = LOCK_DELAY_MS;
        this.lockResets++;
      }
      if (!this.isOnGround()) {
        this.phase = 'falling';
        this.lockTimer = 0;
      }
    }
  }

  private hardDrop(): void {
    if (!this.active) return;
    const targetY = ghostY(this.board, this.active);
    const cells = targetY - this.active.y;
    if (cells > 0) this.score += cells * HARD_DROP_BONUS;
    this.active = { ...this.active, y: targetY };
    this.commitLock();
  }

  private commitLock(): void {
    if (!this.active) return;
    lockPiece(this.board, this.active);
    this.services.audio.play('wall-bounce');
    this.active = null;
    const full = findFullRows(this.board);
    if (full.length > 0) {
      this.clearingRows = full;
      this.clearingTimer = CLEAR_FLASH_MS;
      this.flashOn = true;
      this.flashAccum = 0;
      this.phase = 'clearing';
      this.services.audio.play(full.length === 4 ? 'tetris-clear' : 'brick-break');
    } else {
      this.phase = 'spawning';
    }
  }

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused || this.phase === 'over') return;

    if (this.phase === 'spawning') {
      this.spawn();
      return;
    }

    if (this.phase === 'clearing') {
      this.clearingTimer -= dtMs;
      this.flashAccum += dtMs;
      if (this.flashAccum >= 80) { this.flashOn = !this.flashOn; this.flashAccum = 0; }
      if (this.clearingTimer <= 0) {
        const cleared = this.clearingRows.length;
        clearRows(this.board, this.clearingRows);
        this.lines += cleared;
        this.score += (LINE_POINTS[cleared] ?? 0) * this.level;
        this.level = 1 + Math.floor(this.lines / 10);
        this.clearingRows = [];
        this.phase = 'spawning';
      }
      return;
    }

    // 'falling' or 'locking' — input + gravity
    this.handleShift(input, dtMs);

    if (input.pressed.has('a')) {
      if (this.tryRotate(1)) { this.services.audio.play('paddle-bounce'); this.noteSuccessfulMove(); }
    }
    if (input.pressed.has('b')) {
      if (this.tryRotate(-1)) { this.services.audio.play('paddle-bounce'); this.noteSuccessfulMove(); }
    }
    if (input.pressed.has('up')) {
      this.hardDrop();
      return;
    }

    const softDropping = input.held.has('down');
    const baseG = gravityMs(this.level);
    const effG = softDropping ? Math.max(15, baseG / SOFT_DROP_MULT) : baseG;
    this.gravityAccum += dtMs;
    while (this.gravityAccum >= effG) {
      this.gravityAccum -= effG;
      if (this.tryMove(0, 1)) {
        if (softDropping) this.score += SOFT_DROP_BONUS;
      } else {
        // touched ground
        if (this.phase === 'falling') {
          this.phase = 'locking';
          this.lockTimer = LOCK_DELAY_MS;
          this.lockResets = 0;
        }
        break;
      }
    }

    if (this.phase === 'locking') {
      this.lockTimer -= dtMs;
      if (this.lockTimer <= 0 || (this.lockResets >= MAX_LOCK_RESETS && this.isOnGround())) {
        this.commitLock();
      }
    }
  }

  private handleShift(input: InputFrame, dtMs: number): void {
    const held = input.held;
    const dir: -1 | 0 | 1 = held.has('left') ? -1 : held.has('right') ? 1 : 0;

    if (dir === 0) {
      this.dasDir = 0;
      this.dasTimer = 0;
      this.dasFired = false;
      return;
    }

    if (dir !== this.dasDir) {
      // direction change → instant move + start DAS
      this.dasDir = dir;
      this.dasTimer = 0;
      this.dasFired = false;
      if (this.tryMove(dir, 0)) { this.services.audio.play('paddle-bounce'); this.noteSuccessfulMove(); }
      return;
    }

    this.dasTimer += dtMs;
    if (!this.dasFired) {
      if (this.dasTimer >= DAS_DELAY_MS) {
        this.dasFired = true;
        this.dasTimer = 0;
        if (this.tryMove(dir, 0)) this.noteSuccessfulMove();
      }
    } else if (this.dasTimer >= DAS_RATE_MS) {
      this.dasTimer = 0;
      if (this.tryMove(dir, 0)) this.noteSuccessfulMove();
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    const cw = this.host.canvas.width;
    const ch = this.host.canvas.height;
    ctx.save();
    fitToCanvas(ctx, cw, ch);

    const scene: Scene = {
      board: this.board,
      active: this.active,
      ghost: this.active ? { ...this.active, y: ghostY(this.board, this.active) } : null,
      next: this.nextKind,
      score: this.score,
      lines: this.lines,
      level: this.level,
      ...(this.phase === 'clearing' ? { flashRows: this.clearingRows, flashOn: this.flashOn } : {}),
      gameOver: this.phase === 'over',
    };
    drawScene(ctx, scene);

    ctx.restore();

    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#00f0ff';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.fillText('PAUSED', cw / 2 - 36, ch / 2);
    }
  }
}

const tetris: GameModule = {
  meta: { id: 'tetris', title: 'TETRIS', paletteHint: ['#00f0ff', '#ff2bd6', '#ffe600'] },
  mount(host, services) {
    return new TetrisInstance(host, services);
  },
  attract(canvas) {
    return makeAttract(canvas);
  },
};

export default tetris;
