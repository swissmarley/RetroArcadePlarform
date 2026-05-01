import type {
  GameModule, GameInstance, GameHost as GameHostInfo, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  GRID_W, GRID_H,
  makeSnake, step, randomEmptyCell,
  type Snake, type Direction, type Cell,
} from './board.js';
import {
  layoutForLevel, stepMsForLevel, APPLES_PER_LEVEL,
} from './levels.js';
import {
  POWERUP_DESPAWN_MS, POWERUP_SPAWN_EVERY_APPLES,
  SHRINK_SEGMENTS,
  makeEffects, applyPickup, tickEffects,
  scoreMultiplier, isPhasing, currentStepMsScale, consumeGoldenIfActive,
  rollSpawn,
  type ActiveEffects,
} from './powerups.js';
import { drawScene, fitToCanvas, type Scene, type SpawnedPowerUp } from './render.js';
import { makeAttract } from './attract.js';

const LEVEL_FLASH_MS = 600;

class SnakeInstance implements GameInstance {
  private snake: Snake;
  private pendingDir: Direction;
  private apple: Cell | null = null;
  private level = 1;
  private apples = 0;
  private applesUntilSpawnRoll = POWERUP_SPAWN_EVERY_APPLES;
  private score = 0;
  private obstacles: ReadonlySet<string>;
  private effects: ActiveEffects = makeEffects();
  private powerUp: SpawnedPowerUp | null = null;
  private powerUpMs = 0;
  private stepAccum = 0;
  private flashMs = 0;
  private gameOver = false;
  private paused = false;

  constructor(private host: GameHostInfo, private services: Services) {
    this.obstacles = layoutForLevel(1);
    this.snake = makeSnake(Math.floor(GRID_W / 2), Math.floor(GRID_H / 2));
    this.pendingDir = this.snake.dir;
    this.spawnApple();
    this.services.audio.play('start-game');
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void { /* nothing to clean up */ }

  private spawnApple(): void {
    this.apple = randomEmptyCell(this.snake.segments, this.obstacles, Math.random);
  }

  private rollPowerUp(): void {
    if (this.powerUp !== null) return;
    const kind = rollSpawn(Math.random);
    if (!kind) return;
    const blockers = new Set<string>(this.obstacles);
    if (this.apple) blockers.add(`${this.apple.x},${this.apple.y}`);
    const cell = randomEmptyCell(this.snake.segments, blockers, Math.random);
    if (!cell) return;
    this.powerUp = { kind, cell };
    this.powerUpMs = POWERUP_DESPAWN_MS;
  }

  private handleInput(input: InputFrame): void {
    if (input.pressed.has('up'))    this.pendingDir = 'up';
    if (input.pressed.has('down'))  this.pendingDir = 'down';
    if (input.pressed.has('left'))  this.pendingDir = 'left';
    if (input.pressed.has('right')) this.pendingDir = 'right';
  }

  private advanceLevelIfReady(): void {
    if (this.apples > 0 && this.apples % APPLES_PER_LEVEL === 0) {
      this.level += 1;
      this.obstacles = layoutForLevel(this.level);
      const seg0 = this.snake.segments[0]!;
      if (this.obstacles.has(`${seg0.x},${seg0.y}`)
          || this.snake.segments.some(s => this.obstacles.has(`${s.x},${s.y}`))) {
        const safe = randomEmptyCell([], this.obstacles, Math.random)
                     ?? { x: Math.floor(GRID_W / 2), y: Math.floor(GRID_H / 2) };
        this.snake = makeSnake(safe.x, safe.y);
        this.pendingDir = this.snake.dir;
      }
      if (!this.apple || this.obstacles.has(`${this.apple.x},${this.apple.y}`)) {
        this.spawnApple();
      }
      this.flashMs = LEVEL_FLASH_MS;
      this.services.audio.play('wall-bounce');
    }
  }

  private doStep(): void {
    const trial = step(this.snake, this.pendingDir, false);
    const newHead = trial.segments[0]!;

    if (newHead.x < 0 || newHead.x >= GRID_W || newHead.y < 0 || newHead.y >= GRID_H
        || this.obstacles.has(`${newHead.x},${newHead.y}`)) {
      this.die();
      return;
    }

    const willGrow = !!this.apple
      && newHead.x === this.apple.x && newHead.y === this.apple.y;

    const collideAgainst = willGrow
      ? this.snake.segments
      : this.snake.segments.slice(0, -1);
    if (!isPhasing(this.effects)) {
      for (const s of collideAgainst) {
        if (s.x === newHead.x && s.y === newHead.y) { this.die(); return; }
      }
    }

    if (willGrow) {
      this.apples += 1;
      this.score += 10 * this.level * scoreMultiplier(this.effects);
      this.effects = consumeGoldenIfActive(this.effects);
      this.apple = null;
      this.services.audio.play('brick-break');
      this.applesUntilSpawnRoll -= 1;
      if (this.applesUntilSpawnRoll <= 0) {
        this.applesUntilSpawnRoll = POWERUP_SPAWN_EVERY_APPLES;
        this.rollPowerUp();
      }
      this.advanceLevelIfReady();
      this.spawnApple();
    }

    this.snake = step(this.snake, this.pendingDir, willGrow);

    if (this.powerUp) {
      const p = this.powerUp;
      if (p.cell.x === this.snake.segments[0]!.x && p.cell.y === this.snake.segments[0]!.y) {
        if (p.kind === 'shrink') {
          if (this.snake.segments.length > 3) {
            const trim = Math.min(SHRINK_SEGMENTS, this.snake.segments.length - 3);
            this.snake = { dir: this.snake.dir, segments: this.snake.segments.slice(0, this.snake.segments.length - trim) };
          }
        } else {
          this.effects = applyPickup(this.effects, p.kind);
        }
        this.powerUp = null;
        this.services.audio.play('tetris-clear');
      }
    }
  }

  private die(): void {
    this.gameOver = true;
    this.services.audio.play('gameover');
    this.services.exit('gameover', this.score);
  }

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused || this.gameOver) return;
    if (this.flashMs > 0) this.flashMs = Math.max(0, this.flashMs - dtMs);
    this.effects = tickEffects(this.effects, dtMs);

    if (this.powerUp) {
      this.powerUpMs -= dtMs;
      if (this.powerUpMs <= 0) this.powerUp = null;
    }

    this.handleInput(input);

    const interval = stepMsForLevel(this.level) * currentStepMsScale(this.effects);
    this.stepAccum += dtMs;
    while (this.stepAccum >= interval && !this.gameOver) {
      this.stepAccum -= interval;
      this.doStep();
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    const cw = this.host.canvas.width;
    const ch = this.host.canvas.height;
    ctx.save();
    fitToCanvas(ctx, cw, ch);

    const scene: Scene = {
      snake: this.snake,
      apple: this.apple,
      obstacles: this.obstacles,
      powerUp: this.powerUp,
      effects: this.effects,
      score: this.score,
      level: this.level,
      apples: this.apples,
      levelFlashOn: this.flashMs > 0 && Math.floor(this.flashMs / 100) % 2 === 0,
      gameOver: this.gameOver,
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

const snake: GameModule = {
  meta: { id: 'snake', title: 'SNAKE', paletteHint: ['#ff2bd6', '#00f0ff', '#ffe600'] },
  mount(host, services) {
    return new SnakeInstance(host, services);
  },
  attract(canvas) {
    return makeAttract(canvas);
  },
};

export default snake;
